import { ImageResponse } from "next/og";
import sharp from "sharp";
import { getActivePromotions, getDefaultProContent } from "@/lib/promotions";
import { readCmsBinaryFile } from "@/lib/serverCmsMedia";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { Promotion, PublicStoreConfig } from "@/lib/types";

const OG_W = 1200;
const OG_H = 630;

async function toPngDataUrl(
  repoPath: string,
  width: number,
  height: number,
  fit: "cover" | "contain" = "cover"
): Promise<string | null> {
  try {
    const file = await readCmsBinaryFile(repoPath);
    if (!file) return null;
    const png = await sharp(file.buffer)
      .resize(width, height, {
        fit,
        background: { r: 11, g: 16, b: 32, alpha: 0 },
      })
      .png({ compressionLevel: 7 })
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

function normalizeImageRepoPath(raw?: string): string | null {
  const cleaned = raw?.trim();
  if (!cleaned) return null;
  if (cleaned.startsWith("/images/")) return `public${cleaned}`;
  if (cleaned.startsWith("public/images/")) return cleaned;
  return null;
}

/**
 * Dynamic 1200x630 OpenGraph social link preview built with Next.js ImageResponse
 * (bundled fonts — zero missing-font tofu boxes on Vercel serverless).
 * Automatically showcases the active Admin promotion (Pro Banner table/grid/cards
 * or custom promotion) alongside the live brand logo and payment methods.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedPromoId = searchParams.get("promo")?.trim() || "";

  let brandName = "KM TOPUP";
  let heroSubtitle =
    "Direct game currency, passes & digital subscriptions in Nepal (NPR).";
  let logoPath = "public/images/brand-logo.webp";
  let heroPath = "public/images/hero-freefire.webp";
  let activePromo: Promotion | null = null;

  try {
    const [cfgRes, promosRes] = await Promise.all([
      readCmsJsonFile<Partial<PublicStoreConfig>>(
        "public/data/store-config.json"
      ),
      readCmsJsonFile<Promotion[]>("public/data/promotions.json"),
    ]);

    const cfg = cfgRes.data;
    if (cfg?.brandName?.trim()) brandName = cfg.brandName.trim();
    if (cfg?.heroSubtitle?.trim()) heroSubtitle = cfg.heroSubtitle.trim();
    const cfgLogo = normalizeImageRepoPath(cfg?.logoUrl);
    if (cfgLogo) logoPath = cfgLogo;
    const cfgHero = normalizeImageRepoPath(cfg?.heroImageUrl);
    if (cfgHero) heroPath = cfgHero;

    const promoList = Array.isArray(promosRes.data) ? promosRes.data : [];
    if (requestedPromoId) {
      activePromo =
        promoList.find((p) => p.id === requestedPromoId) || null;
    }
    if (!activePromo && promoList.length > 0) {
      const live = getActivePromotions(promoList, null);
      activePromo = live.fullBanners[0] || live.halfBanners[0] || null;
    }
  } catch {
    // use defaults
  }

  const promoImgPath = normalizeImageRepoPath(activePromo?.desktopImage);

  const [logoDataUrl, cardImageDataUrl] = await Promise.all([
    toPngDataUrl(logoPath, 96, 96, "contain").then(
      (u) => u || toPngDataUrl("public/images/brand-logo.webp", 96, 96, "contain")
    ),
    promoImgPath
      ? toPngDataUrl(promoImgPath, 500, 440, "cover")
      : toPngDataUrl(heroPath, 500, 440, "cover").then(
          (u) =>
            u || toPngDataUrl("public/images/hero-freefire.webp", 500, 440, "cover")
        ),
  ]);

  const preset = activePromo?.preset;
  const proDefaults = preset ? getDefaultProContent(preset) : null;
  const pro = preset
    ? { ...proDefaults, ...(activePromo?.proContent || {}) }
    : null;
  const accent = pro?.accentColor || "#f59e0b";

  const headline = (activePromo?.title?.trim() || brandName).slice(0, 64);
  const badgeText = (
    activePromo?.badgeLabel?.trim() ||
    (activePromo ? "LIVE OFFER · NEPAL" : "DIRECT TOP-UP · NEPAL")
  ).slice(0, 36);

  const rawDescription = (
    activePromo?.description?.trim() || heroSubtitle
  ).slice(0, 180);
  const descLines = rawDescription
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 3);

  const tags =
    preset === "diamond-topup" && pro?.highlightTags?.length
      ? pro.highlightTags.slice(0, 4)
      : ["eSewa", "Khalti", "Fonepay QR"];

  const tagColors = ["#16a34a", "#7c3aed", "#dc2626", "#0284c7"];

  const hasProRightVisual = Boolean(
    preset === "membership" || preset === "level-up" || preset === "evo-pass"
  );

  const image = new ImageResponse(
    (
      <div
        style={{
          width: `${OG_W}px`,
          height: `${OG_H}px`,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#0b1020",
          backgroundImage:
            "radial-gradient(circle at 82% 28%, rgba(245, 158, 11, 0.20), transparent 52%), radial-gradient(circle at 12% 88%, rgba(16, 185, 129, 0.16), transparent 52%)",
          padding: "56px 64px",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        {/* Left Column: Brand + Promotion Headline + Description + Payment Pills */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "610px",
            height: "100%",
          }}
        >
          {/* Brand Header */}
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            {logoDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={logoDataUrl}
                alt={brandName}
                width={68}
                height={68}
                style={{
                  borderRadius: "16px",
                  border: "2px solid rgba(255,255,255,0.16)",
                  backgroundColor: "#11182c",
                  objectFit: "contain",
                }}
              />
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div
                style={{
                  display: "flex",
                  fontSize: "26px",
                  fontWeight: 800,
                  letterSpacing: "-0.02em",
                  color: "#ffffff",
                }}
              >
                {brandName}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "15px",
                  fontWeight: 600,
                  color: "#94a3b8",
                }}
              >
                Nepal Top-Up &amp; Digital Subscriptions (NPR)
              </div>
            </div>
          </div>

          {/* Promotion Headline & Description */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              marginTop: "12px",
            }}
          >
            <div style={{ display: "flex" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: accent,
                  color: "#090d1a",
                  borderRadius: "999px",
                  padding: "8px 18px",
                  fontSize: "15px",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                {badgeText}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: headline.length > 26 ? "46px" : "58px",
                fontWeight: 800,
                lineHeight: 1.08,
                letterSpacing: "-0.025em",
                color: "#ffffff",
              }}
            >
              {headline}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              {descLines.map((line, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    fontSize: "22px",
                    lineHeight: 1.38,
                    color: "#cbd5e1",
                  }}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Payment / Feature Pills */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {tags.map((tag, idx) => (
              <div
                key={`${tag}-${idx}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: tagColors[idx % tagColors.length],
                  color: "#ffffff",
                  borderRadius: "8px",
                  padding: "7px 14px",
                  fontSize: "15px",
                  fontWeight: 700,
                }}
              >
                {tag}
              </div>
            ))}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                border: "1px solid rgba(255,255,255,0.22)",
                backgroundColor: "rgba(255,255,255,0.06)",
                color: "#e2e8f0",
                borderRadius: "8px",
                padding: "7px 14px",
                fontSize: "15px",
                fontWeight: 600,
              }}
            >
              NPR · Fast Delivery
            </div>
          </div>
        </div>

        {/* Right Column: Matching Pro Banner Card OR Framed Custom Promo / Hero Image */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            width: "430px",
            height: "100%",
          }}
        >
          {hasProRightVisual && preset === "membership" && pro ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                borderRadius: "20px",
                overflow: "hidden",
                border: `2px solid ${accent}`,
                backgroundColor: "#121933",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  backgroundColor: accent,
                  color: "#090d1a",
                  padding: "14px 20px",
                  fontSize: "18px",
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                {pro.tableHeader || "Featured Plans"}
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  padding: "18px",
                  gap: "12px",
                }}
              >
                {(pro.tableRows || []).slice(0, 4).map((row, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      backgroundColor: "rgba(255,255,255,0.05)",
                      borderRadius: "12px",
                      padding: "14px 16px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          fontSize: "18px",
                          fontWeight: 700,
                          color: "#ffffff",
                        }}
                      >
                        {row.label}
                      </div>
                      {row.sublabel ? (
                        <div
                          style={{
                            display: "flex",
                            fontSize: "13px",
                            color: "#94a3b8",
                          }}
                        >
                          {row.sublabel}
                        </div>
                      ) : null}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        fontSize: "19px",
                        fontWeight: 800,
                        color: accent,
                      }}
                    >
                      {row.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : hasProRightVisual && preset === "level-up" && pro ? (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                gap: "14px",
              }}
            >
              <div style={{ display: "flex", gap: "10px", width: "100%" }}>
                {(pro.tierItems || []).slice(0, 4).map((tier, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      flex: 1,
                      borderRadius: "14px",
                      overflow: "hidden",
                      border: `2px solid ${accent}`,
                      backgroundColor: "#141a2e",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "center",
                        backgroundColor: accent,
                        color: "#090d1a",
                        padding: "8px 6px",
                        fontSize: "13px",
                        fontWeight: 800,
                      }}
                    >
                      {tier.top}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        padding: "20px 6px",
                        gap: "6px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          fontSize: "24px",
                          fontWeight: 800,
                          color: "#ffffff",
                        }}
                      >
                        {tier.main}
                      </div>
                      {tier.sub ? (
                        <div
                          style={{
                            display: "flex",
                            fontSize: "12px",
                            color: "#94a3b8",
                          }}
                        >
                          {tier.sub}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
              {pro.tierTotalText ? (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    backgroundColor: accent,
                    color: "#090d1a",
                    borderRadius: "12px",
                    padding: "14px 18px",
                    fontSize: "17px",
                    fontWeight: 800,
                  }}
                >
                  {pro.tierTotalText}
                </div>
              ) : null}
            </div>
          ) : hasProRightVisual && preset === "evo-pass" && pro ? (
            <div style={{ display: "flex", gap: "12px", width: "100%" }}>
              {(pro.cardItems || []).slice(0, 3).map((card, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    borderRadius: "18px",
                    border: `2px solid ${accent}`,
                    backgroundColor: "#0c1828",
                    padding: "24px 16px",
                    gap: "6px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      fontSize: "40px",
                      fontWeight: 800,
                      color: "#ffffff",
                    }}
                  >
                    {card.top}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      fontSize: "18px",
                      fontWeight: 800,
                      color: accent,
                    }}
                  >
                    {card.main}
                  </div>
                  {card.sub ? (
                    <div
                      style={{
                        display: "flex",
                        fontSize: "14px",
                        color: "#94a3b8",
                        marginTop: "6px",
                      }}
                    >
                      {card.sub}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ) : cardImageDataUrl ? (
            <div
              style={{
                display: "flex",
                width: "430px",
                height: "430px",
                borderRadius: "24px",
                overflow: "hidden",
                border: "2px solid rgba(255,255,255,0.16)",
                backgroundColor: "#11182c",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cardImageDataUrl}
                alt={headline}
                width={430}
                height={430}
                style={{
                  width: "430px",
                  height: "430px",
                  objectFit: "cover",
                }}
              />
            </div>
          ) : null}
        </div>
      </div>
    ),
    {
      width: OG_W,
      height: OG_H,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );

  return image;
}
