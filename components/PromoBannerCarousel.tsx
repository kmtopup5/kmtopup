"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CrownIcon,
  DiamondIcon,
  FireIcon,
  LightningIcon,
  StarIcon,
} from "@phosphor-icons/react";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import {
  getDefaultProContent,
  getPromotionFontFamily,
  getPromotionTextClasses,
} from "@/lib/promotions";
import type { Promotion } from "@/lib/types";

interface ProPresetBannerSlideProps {
  promo: Promotion;
  brandName?: string;
  compact?: boolean;
  onSlideClick?: (targetCat: string) => void;
}

function splitBannerTitle(
  title: string,
  fallbackTop: string,
  fallbackAccent: string
) {
  const clean = title.trim();
  if (!clean) return { top: fallbackTop, accent: fallbackAccent };
  const words = clean.split(/\s+/);
  if (words.length === 1) return { top: clean, accent: "" };
  if (words.length >= 3 && clean.toLowerCase().endsWith("top up")) {
    return {
      top: words.slice(0, -2).join(" "),
      accent: words.slice(-2).join(" "),
    };
  }
  if (words.length >= 3 && clean.toLowerCase().endsWith("access pass")) {
    return {
      top: words.slice(0, -2).join(" "),
      accent: words.slice(-2).join(" "),
    };
  }
  return {
    top: words.slice(0, -1).join(" "),
    accent: words[words.length - 1],
  };
}

const TAG_BG_PALETTE = [
  "#16a34a",
  "#7c3aed",
  "#dc2626",
  "rgba(255,255,255,0.16)",
  "#0284c7",
  "#d97706",
];

export function ProPresetBannerSlide({
  promo,
  brandName = "KM TOPUP",
  compact = false,
  onSlideClick,
}: ProPresetBannerSlideProps) {
  const preset = promo.preset || "membership";
  const defaults = getDefaultProContent(preset);
  const pro = { ...defaults, ...(promo.proContent || {}) };
  const accent = pro.accentColor || defaults.accentColor || "#f59e0b";

  const heightCls = compact
    ? "min-h-[195px] sm:min-h-[220px]"
    : "min-h-[225px] sm:min-h-[268px]";
  const fontFamily = getPromotionFontFamily(promo.textFont);
  const textScale = getPromotionTextClasses(promo.textSize, "pro", compact);
  const fontStyle = fontFamily ? { fontFamily } : undefined;

  const customBg = promo.desktopImage
    ? resolveCmsMediaUrl(promo.desktopImage)
    : "";
  const hasCta = Boolean(promo.ctaLabel?.trim() && promo.ctaUrl?.trim());
  const externalCta = Boolean(
    promo.ctaUrl && /^https?:\/\//i.test(promo.ctaUrl.trim())
  );

  const defaultCat =
    promo.targetCategory ||
    (preset === "diamond-topup" ? "free-fire-diamonds" : "passes-memberships");

  const handleClick = () => {
    if (onSlideClick) onSlideClick(defaultCat);
  };

  const renderCustomBg = () =>
    customBg ? (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={customBg}
        alt={promo.title || "Promotion banner"}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
      />
    ) : null;

  const renderCta = () =>
    hasCta ? (
      <div className="pt-1">
        <a
          href={promo.ctaUrl}
          target={externalCta ? "_blank" : undefined}
          rel={externalCta ? "noopener noreferrer" : undefined}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-xs hover:bg-white/25"
        >
          {promo.ctaLabel}
          <ArrowRightIcon size={12} />
        </a>
      </div>
    ) : null;

  // 1. BADGES & GEM DESIGN ("diamond-topup")
  if (preset === "diamond-topup") {
    const { top, accent: accentWord } = splitBannerTitle(
      promo.title,
      "Diamond",
      "Top Up"
    );
    const tags =
      pro.highlightTags && pro.highlightTags.length > 0
        ? pro.highlightTags.filter((t) => t.trim())
        : defaults.highlightTags || [];

    return (
      <div
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleClick();
          }
        }}
        className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
        style={{
          background: `radial-gradient(circle at 78% 45%, color-mix(in srgb, ${accent} 26%, transparent), transparent 55%), radial-gradient(circle at 15% 20%, color-mix(in srgb, ${accent} 16%, transparent), transparent 50%)`,
        }}
      >
        {renderCustomBg()}
        <div className="relative z-10 md:col-span-7 space-y-2.5" style={fontStyle}>
          {promo.badgeLabel?.trim() && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#090d1a]"
              style={{ backgroundColor: accent }}
            >
              <FireIcon size={12} weight="fill" />
              {promo.badgeLabel}
            </span>
          )}
          <h2
            className={`${textScale.title} font-extrabold tracking-tight text-white whitespace-pre-line`}
          >
            {top}
            {accentWord && (
              <span className="block" style={{ color: accent }}>
                {accentWord}
              </span>
            )}
          </h2>
          {promo.description?.trim() && (
            <p
              className={`${textScale.description} text-white/80 whitespace-pre-line`}
            >
              {promo.description}
            </p>
          )}
          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {tags.map((tag, idx) => (
                <span
                  key={`${tag}-${idx}`}
                  className="rounded px-2 py-0.5 text-[10px] font-bold text-white"
                  style={{
                    backgroundColor: TAG_BG_PALETTE[idx % TAG_BG_PALETTE.length],
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
          {pro.footerNote?.trim() && (
            <p className="text-[11px] text-white/75">
              {pro.footerNote} ·{" "}
              <span className="font-semibold" style={{ color: accent }}>
                {brandName}
              </span>
            </p>
          )}
          {renderCta()}
        </div>

        <div className="relative z-10 hidden md:flex md:col-span-5 items-center justify-center">
          <div className="relative flex h-40 w-44 items-center justify-center">
            <div
              className="h-24 w-24 rotate-45 rounded-xl shadow-2xl flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${accent}, color-mix(in srgb, ${accent} 60%, #ea580c))`,
                boxShadow: `0 20px 40px -12px color-mix(in srgb, ${accent} 35%, transparent)`,
              }}
            >
              <div className="h-9 w-9 rounded-sm bg-white/85" />
            </div>
            <div
              className="absolute right-1 top-2 h-11 w-11 rotate-45 rounded-lg opacity-60"
              style={{ backgroundColor: accent }}
            />
            <div
              className="absolute bottom-2 right-5 h-7 w-7 rotate-45 rounded-md opacity-75"
              style={{ backgroundColor: accent }}
            />
          </div>
        </div>
      </div>
    );
  }

  // 2. MILESTONE GRID DESIGN ("level-up")
  if (preset === "level-up") {
    const { top, accent: accentWord } = splitBannerTitle(
      promo.title,
      "Level Up",
      "Pass"
    );
    const tiers =
      pro.tierItems && pro.tierItems.length > 0
        ? pro.tierItems
        : defaults.tierItems || [];
    const gridCols =
      tiers.length <= 2
        ? "grid-cols-2"
        : tiers.length === 3
          ? "grid-cols-3"
          : "grid-cols-4";

    return (
      <div
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleClick();
          }
        }}
        className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
        style={{
          background: `radial-gradient(circle at 75% 40%, color-mix(in srgb, ${accent} 24%, transparent), transparent 55%), radial-gradient(circle at 20% 80%, color-mix(in srgb, ${accent} 16%, transparent), transparent 50%)`,
        }}
      >
        {renderCustomBg()}
        <div className="relative z-10 md:col-span-5 space-y-2.5" style={fontStyle}>
          {promo.badgeLabel?.trim() && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#090d1a]"
              style={{ backgroundColor: accent }}
            >
              <StarIcon size={12} weight="fill" />
              {promo.badgeLabel}
            </span>
          )}
          <h2
            className={`${textScale.title} font-extrabold tracking-tight text-white whitespace-pre-line`}
          >
            {top}
            {accentWord && (
              <span className="block" style={{ color: accent }}>
                {accentWord}
              </span>
            )}
          </h2>
          {promo.description?.trim() && (
            <p
              className={`${textScale.description} text-white/80 whitespace-pre-line`}
            >
              {promo.description}
            </p>
          )}
          <p className="text-[11px] text-white/75">
            {pro.footerNote?.trim() || "Nepal (NPR) · Fast UID Verification"} ·{" "}
            <span className="font-semibold" style={{ color: accent }}>
              {brandName}
            </span>
          </p>
          {renderCta()}
        </div>

        <div className="relative z-10 hidden md:block md:col-span-7">
          <div className="mx-auto max-w-md space-y-2.5">
            <div className={`grid ${gridCols} gap-2`}>
              {tiers.slice(0, 4).map((tier, idx) => (
                <div
                  key={`${tier.top}-${idx}`}
                  className="overflow-hidden rounded-lg border bg-[#121629]/90 text-center"
                  style={{
                    borderColor: `color-mix(in srgb, ${accent} 42%, transparent)`,
                  }}
                >
                  <div
                    className="py-1 px-1 text-[10px] font-bold text-[#090d1a] truncate"
                    style={{ backgroundColor: accent }}
                  >
                    {tier.top || `Tier ${idx + 1}`}
                  </div>
                  <div className="py-2.5 px-1">
                    <DiamondIcon
                      size={16}
                      weight="fill"
                      className="mx-auto text-[#38bdf8]"
                    />
                    <p className="mt-1 font-mono text-sm font-bold text-white tabular-nums truncate">
                      {tier.main}
                    </p>
                    {tier.sub && (
                      <p className="text-[9px] text-white/75 truncate">
                        {tier.sub}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {pro.tierTotalText?.trim() && (
              <div
                className="flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-extrabold text-[#090d1a]"
                style={{ backgroundColor: accent }}
              >
                <CrownIcon size={14} weight="fill" />
                {pro.tierTotalText}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. PLAN / DURATION CARDS DESIGN ("evo-pass")
  if (preset === "evo-pass") {
    const { top, accent: accentWord } = splitBannerTitle(
      promo.title,
      "EVO & VIP",
      "Access Pass"
    );
    const cards =
      pro.cardItems && pro.cardItems.length > 0
        ? pro.cardItems
        : defaults.cardItems || [];
    const gridCols =
      cards.length <= 2
        ? "grid-cols-2"
        : cards.length === 4
          ? "grid-cols-4"
          : "grid-cols-3";

    return (
      <div
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleClick();
          }
        }}
        className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
        style={{
          background: `radial-gradient(circle at 75% 45%, color-mix(in srgb, ${accent} 24%, transparent), transparent 55%), radial-gradient(circle at 15% 70%, color-mix(in srgb, ${accent} 16%, transparent), transparent 50%)`,
        }}
      >
        {renderCustomBg()}
        <div className="relative z-10 md:col-span-6 space-y-2.5" style={fontStyle}>
          {promo.badgeLabel?.trim() && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#041811]"
              style={{ backgroundColor: accent }}
            >
              <LightningIcon size={12} weight="fill" />
              {promo.badgeLabel}
            </span>
          )}
          <h2
            className={`${textScale.title} font-extrabold tracking-tight text-white whitespace-pre-line`}
          >
            {top}
            {accentWord && (
              <span className="block" style={{ color: accent }}>
                {accentWord}
              </span>
            )}
          </h2>
          {promo.description?.trim() && (
            <p
              className={`${textScale.description} text-white/80 whitespace-pre-line`}
            >
              {promo.description}
            </p>
          )}
          <p className="text-[11px] text-white/75">
            {pro.footerNote?.trim() || "Verified via Fonepay QR"} ·{" "}
            <span className="font-semibold" style={{ color: accent }}>
              {brandName}
            </span>
          </p>
          {renderCta()}
        </div>

        <div className="relative z-10 hidden md:block md:col-span-6">
          <div className={`mx-auto grid max-w-sm ${gridCols} gap-2.5`}>
            {cards.slice(0, 4).map((card, idx) => (
              <div
                key={`${card.top}-${idx}`}
                className="rounded-xl border bg-[#0c1626]/90 p-3.5 text-left"
                style={{
                  borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
                }}
              >
                <p className="font-mono text-2xl font-extrabold text-white tabular-nums truncate">
                  {card.top}
                </p>
                <p
                  className="text-xs font-bold truncate"
                  style={{ color: accent }}
                >
                  {card.main}
                </p>
                {card.sub && (
                  <p className="mt-1 text-[10px] text-white/75 truncate">
                    {card.sub}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. TABLE CARD DESIGN ("membership")
  const { top, accent: accentWord } = splitBannerTitle(
    promo.title,
    "Membership",
    "Nepal"
  );
  const rows =
    pro.tableRows && pro.tableRows.length > 0
      ? pro.tableRows
      : defaults.tableRows || [];

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      className={`relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-5 px-5 py-6 sm:px-10 sm:py-7 cursor-pointer ${heightCls}`}
      style={{
        background: `radial-gradient(circle at 80% 30%, rgba(99,102,241,0.22), transparent 55%), radial-gradient(circle at 18% 80%, color-mix(in srgb, ${accent} 18%, transparent), transparent 55%)`,
      }}
    >
      {renderCustomBg()}
      <div className="relative z-10 md:col-span-6 space-y-2.5" style={fontStyle}>
        {promo.badgeLabel?.trim() && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3b5bdb] px-3 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white">
            <DiamondIcon size={12} weight="fill" />
            {promo.badgeLabel}
          </span>
        )}
        <h2
          className={`${textScale.title} font-extrabold tracking-tight text-white whitespace-pre-line`}
        >
          {top}
          {accentWord && (
            <span className="block" style={{ color: accent }}>
              {accentWord}
            </span>
          )}
        </h2>
        {promo.description?.trim() && (
          <p
            className={`${textScale.description} text-white/80 whitespace-pre-line`}
          >
            {promo.description}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-white/75">
          <span>{pro.footerNote?.trim() || "Direct UID Top-Up · Nepal"}</span>
          <span>·</span>
          <span className="font-semibold" style={{ color: accent }}>
            {brandName}
          </span>
        </div>
        {renderCta()}
      </div>

      <div className="relative z-10 hidden md:block md:col-span-6">
        <div
          className="mx-auto max-w-sm overflow-hidden rounded-xl border bg-[#121933]/90 shadow-xl"
          style={{
            borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
          }}
        >
          <div
            className="px-4 py-1.5 text-center text-xs font-extrabold uppercase tracking-wider text-[#090d1a]"
            style={{ backgroundColor: accent }}
          >
            {pro.tableHeader?.trim() || "Featured Plans"}
          </div>
          <div className="divide-y divide-white/10 p-3 space-y-1.5">
            {rows.slice(0, 5).map((row, idx) => (
              <div
                key={`${row.label}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">
                    {row.label}
                  </p>
                  {row.sublabel && (
                    <p className="text-[10px] text-white/75 truncate">
                      {row.sublabel}
                    </p>
                  )}
                </div>
                <span
                  className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-bold tabular-nums"
                  style={{ color: accent }}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface PromoBannerCarouselProps {
  banners: Promotion[];
  brandName?: string;
  compact?: boolean;
  onSelectCategory?: (categoryId: string) => void;
  renderCustomSlide?: (promo: Promotion) => React.ReactNode;
}

export function PromoBannerCarousel({
  banners,
  brandName = "KM TOPUP",
  compact = false,
  onSelectCategory,
  renderCustomSlide,
}: PromoBannerCarouselProps) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);

  const count = banners.length;

  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % count);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [paused, count]);

  if (count === 0) return null;

  const safeActive = active % count;
  const currentPromo = banners[safeActive] || banners[0];

  const goPrev = () => setActive((prev) => (prev - 1 + count) % count);
  const goNext = () => setActive((prev) => (prev + 1) % count);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    didSwipeRef.current = false;
    setPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    setPaused(false);
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;

    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      if (dx < 0) {
        goNext();
      } else {
        goPrev();
      }
      window.setTimeout(() => {
        didSwipeRef.current = false;
      }, 250);
    }
  };

  const handleSlideClick = (targetCat: string) => {
    if (didSwipeRef.current) return;
    if (onSelectCategory) {
      onSelectCategory(targetCat);
    } else {
      document
        .getElementById("products")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartRef.current = null;
        setPaused(false);
      }}
      className="relative overflow-hidden theme-card border border-[var(--border-strong)] bg-[#0b1020] select-none touch-pan-y"
    >
      {/* Subtle architectural grid overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      {currentPromo.preset ? (
        <ProPresetBannerSlide
          key={currentPromo.id}
          promo={currentPromo}
          brandName={brandName}
          compact={compact}
          onSlideClick={handleSlideClick}
        />
      ) : renderCustomSlide ? (
        <div key={currentPromo.id} className="relative z-10">
          {renderCustomSlide(currentPromo)}
        </div>
      ) : null}

      {/* Left / Right Carousel Arrows (hidden on mobile, only when 2+ active banners) */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Previous banner"
            className="hidden sm:flex absolute left-2.5 top-1/2 z-20 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/85 backdrop-blur-xs transition-colors hover:bg-black/75"
          >
            <CaretLeftIcon size={15} weight="bold" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Next banner"
            className="hidden sm:flex absolute right-2.5 top-1/2 z-20 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/85 backdrop-blur-xs transition-colors hover:bg-black/75"
          >
            <CaretRightIcon size={15} weight="bold" />
          </button>

          {/* Bottom Dots (placed outside clickable slide to prevent overlapping interactive targets) */}
          <div className="relative z-20 flex items-center justify-center gap-1 pb-2 pt-0.5">
            {banners.map((banner, idx) => (
              <button
                key={banner.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActive(idx);
                }}
                aria-label={`Go to banner ${idx + 1}: ${banner.title}`}
                aria-current={safeActive === idx ? "true" : undefined}
                className="group/dot flex h-7 min-w-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
              >
                <span
                  aria-hidden="true"
                  className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                    safeActive === idx
                      ? "w-5 bg-[#f59e0b]"
                      : "w-1.5 bg-white/40 group-hover/dot:bg-white/75"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
