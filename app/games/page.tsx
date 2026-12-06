import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, CaretRightIcon, LightningIcon } from "@phosphor-icons/react/ssr";
import { BrandMark } from "@/components/BrandMark";
import { JsonLd } from "@/components/JsonLd";
import { Navbar } from "@/components/Navbar";
import { NotFoundView } from "@/components/NotFoundView";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
} from "@/lib/catalog";
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import {
  resolveCategoryCoverImage,
  sortCategoriesForDisplay,
} from "@/lib/promotions";
import { buildGamesIndexSchemas, getSiteOrigin } from "@/lib/seo";
import { readCmsJsonFile } from "@/lib/serverGithub";
import { formatNpr } from "@/lib/storage";
import type {
  ProductCategory,
  PublicStoreConfig,
  TopUpPackage,
} from "@/lib/types";

const ORIGIN = getSiteOrigin();

export const metadata: Metadata = {
  title: "All Games & Top-Up Categories in Nepal (NPR)",
  description:
    "Browse all game top-up categories, Free Fire Diamonds, Weekly & Monthly Memberships, PUBG Mobile UC, Mobile Legends Diamonds, Valorant VP, UniPin vouchers, and digital subscriptions in Nepal (NPR) on KM TOPUP.",
  alternates: {
    canonical: `${ORIGIN}/games`,
  },
  openGraph: {
    type: "website",
    locale: "en_NP",
    url: `${ORIGIN}/games`,
    siteName: "KM TOPUP",
    title: "All Games & Top-Up Categories in Nepal (NPR) | KM TOPUP",
    description:
      "Direct game currency, passes, vouchers, and digital subscriptions in Nepal (NPR) with fast Fonepay QR verification.",
    images: [
      {
        url: "/api/cms/og?v=2",
        width: 1200,
        height: 630,
        alt: "KM TOPUP — All Games & Top-Up Categories in Nepal",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "All Games & Top-Up Categories in Nepal (NPR) | KM TOPUP",
    description:
      "Browse all game currency & subscription categories in NPR on KM TOPUP.",
    images: ["/api/cms/og?v=2"],
  },
};

async function GamesIndexGate() {
  let categories: ProductCategory[] = DEFAULT_CATEGORIES;
  let packages: TopUpPackage[] = DEFAULT_PACKAGES;
  let config: Partial<PublicStoreConfig> = DEFAULT_SETTINGS;

  try {
    const [catsRes, pkgsRes, cfgRes] = await Promise.all([
      readCmsJsonFile<ProductCategory[]>("public/data/categories.json"),
      readCmsJsonFile<TopUpPackage[]>("public/data/catalog.json"),
      readCmsJsonFile<Partial<PublicStoreConfig>>(
        "public/data/store-config.json"
      ),
    ]);
    if (Array.isArray(catsRes.data) && catsRes.data.length > 0) {
      categories = catsRes.data;
    }
    if (Array.isArray(pkgsRes.data) && pkgsRes.data.length > 0) {
      packages = pkgsRes.data;
    }
    if (cfgRes.data) {
      config = { ...DEFAULT_SETTINGS, ...cfgRes.data };
    }
  } catch {
    // fall back to bundled defaults
  }

  if (config.siteKillSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  const brandName = config.brandName?.trim() || "KM TOPUP";
  const supportHours = config.supportHours?.trim() || "7:00 AM – 11:00 PM NPT";

  const gameCards = sortCategoriesForDisplay(categories)
    .map((cat) => {
      const items = packages.filter((p) => p.category === cat.id);
      if (items.length === 0) return null;
      const inStock = items.filter((p) => p.inStock);
      const priced = inStock.length > 0 ? inStock : items;
      return {
        id: cat.id,
        name: cat.name.trim().replace(/\s+/g, " "),
        coverImage: resolveCategoryCoverImage(cat, items),
        count: items.length,
        minPrice: Math.min(...priced.map((p) => p.priceNpr)),
        deliveryTime: items[0]?.deliveryTime || "5–10 mins",
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const schemas = buildGamesIndexSchemas(categories, packages, config);

  return (
    <>
      {schemas.map((schema, idx) => (
        <JsonLd key={idx} data={schema} />
      ))}

      <div className="min-h-screen flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
        <Navbar />

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-8">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-xs text-[var(--text-muted)]"
          >
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeftIcon size={13} />
              {brandName}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[var(--text-primary)]">Games</span>
          </nav>

          <header className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/12 px-3 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
              <LightningIcon size={12} weight="fill" />
              {gameCards.length} Active Categories · Nepal (NPR)
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              All Games &amp; Top-Up Categories
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
              Select any game, membership, gift voucher, or digital subscription
              below to view live NPR pricing and order with Fonepay QR, eSewa,
              or Khalti verification.
            </p>
          </header>

          <section
            id="games-catalog"
            aria-label="Game categories list"
            className="scroll-mt-20"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {gameCards.map((game) => (
                <Link
                  key={game.id}
                  href={`/games/${encodeURIComponent(game.id)}`}
                  className="group flex flex-col overflow-hidden theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] transition-all hover:border-[var(--accent)]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--bg-deep)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveCmsMediaUrl(game.coverImage)}
                      alt={`${game.name} top-up in Nepal`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-xs">
                      {game.count} {game.count === 1 ? "pack" : "packs"}
                    </span>
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-[10px] text-white/90 backdrop-blur-xs">
                      <LightningIcon
                        size={10}
                        weight="fill"
                        className="text-[var(--price-accent)]"
                      />
                      {game.deliveryTime}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                    <div>
                      <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] line-clamp-1">
                        {game.name}
                      </h2>
                      <p className="mt-1 font-mono text-xs sm:text-sm font-bold text-[var(--price-accent)] tabular-nums">
                        From {formatNpr(game.minPrice)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent-ink)]">
                      View price list
                      <CaretRightIcon size={11} weight="bold" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </main>

        <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-deep)] py-6 mt-8">
          <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 text-xs text-[var(--text-muted)]">
            <Link
              href="/"
              className="flex items-center gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <BrandMark
                logoUrl={config.logoUrl}
                brandName={brandName}
                size="sm"
              />
              <span className="font-medium text-[var(--text-primary)]">
                {brandName}
              </span>
            </Link>
            <p>
              Direct game currency &amp; digital subscriptions in Nepal (NPR) ·{" "}
              {supportHours}
            </p>
          </div>
        </footer>
      </div>
    </>
  );
}

export default function GamesIndexPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}
    >
      <GamesIndexGate />
    </Suspense>
  );
}
