"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  LightningIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  WhatsappLogoIcon,
} from "@phosphor-icons/react";
import { BrandMark } from "@/components/BrandMark";
import { Navbar } from "@/components/Navbar";

const OrderModal = dynamic(
  () => import("@/components/OrderModal").then((m) => m.OrderModal),
  { ssr: false }
);
import { resolveCmsMediaUrl } from "@/lib/githubCms";
import { resolvePackageCurrencyImage } from "@/lib/promotions";
import { formatNpr } from "@/lib/storage";
import type {
  ProductCategory,
  PublicStoreConfig,
  TopUpPackage,
} from "@/lib/types";

interface CategoryPageClientProps {
  category: ProductCategory;
  items: TopUpPackage[];
  otherCategories: Array<{
    id: string;
    name: string;
    count: number;
    minPrice: number;
  }>;
  coverImage: string;
  config: Partial<PublicStoreConfig>;
}

export function CategoryPageClient({
  category,
  items,
  otherCategories,
  coverImage,
  config,
}: CategoryPageClientProps) {
  const [selectedPkg, setSelectedPkg] = useState<TopUpPackage | null>(null);
  const brandName = config.brandName?.trim() || "KM TOPUP";
  const supportHours = config.supportHours?.trim() || "7:00 AM – 11:00 PM NPT";
  const whatsappClean = (config.whatsappNumber || "").replace(/[^\d]/g, "");
  const cleanCatName = category.name.trim().replace(/\s+/g, " ");
  const minPrice =
    items.length > 0 ? Math.min(...items.map((p) => p.priceNpr)) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
      <Navbar />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-8">
        {/* Semantic Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]"
        >
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeftIcon size={13} />
            {brandName}
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href="/games"
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Games
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[var(--text-primary)] font-medium">
            {cleanCatName}
          </span>
        </nav>

        {/* Category Hero Header */}
        <article className="space-y-8">
          <header className="theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveCmsMediaUrl(coverImage, { width: 256, quality: 75 })}
              alt={`${cleanCatName} top-up in Nepal`}
              width={112}
              height={112}
              fetchPriority="high"
              decoding="async"
              className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-2xl object-cover border border-[var(--border-strong)] bg-[var(--bg-deep)]"
            />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/35 bg-[var(--accent)]/12 px-2.5 py-0.5 font-semibold text-[var(--accent-ink)]">
                  <LightningIcon size={12} weight="fill" />
                  Nepal (NPR)
                </span>
                <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-0.5 text-[var(--text-secondary)]">
                  {items.length} {items.length === 1 ? "package" : "packages"}
                </span>
                {minPrice !== null && (
                  <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-0.5 font-mono text-[var(--price-accent)]">
                    From {formatNpr(minPrice)}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {cleanCatName} Top-Up in Nepal
              </h1>
              <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)] max-w-2xl">
                Order {cleanCatName} directly in Nepali Rupees (NPR) on{" "}
                {brandName}. Pay via Fonepay QR using eSewa, Khalti, ConnectIPS,
                or mobile banking. No game password required for UID top-ups.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1">
                  <QrCodeIcon size={13} className="text-[var(--price-accent)]" />
                  eSewa · Khalti · Fonepay QR
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheckIcon size={13} className="text-[#4cc38a]" />
                  Verified Delivery
                </span>
                <span className="inline-flex items-center gap-1">
                  <ClockIcon size={13} className="text-[var(--accent-ink)]" />
                  Support: {supportHours}
                </span>
              </div>
            </div>
          </header>

          {/* Packages Price List Grid */}
          <section aria-labelledby="packages-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="packages-heading"
                className="scroll-mt-20 text-base sm:text-lg font-semibold text-[var(--text-primary)]"
              >
                {cleanCatName} Price List (NPR)
              </h2>
              <span className="text-xs text-[var(--text-muted)]">
                Select any package to place an order
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {items.map((pkg) => {
                const thumb =
                  resolvePackageCurrencyImage(pkg, category) || coverImage;
                const cleanPkgName = pkg.name.trim().replace(/\s+/g, " ");
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={!pkg.inStock}
                    onClick={() => setSelectedPkg(pkg)}
                    className="group flex flex-col justify-between gap-3 theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-left transition-all hover:border-[var(--accent)] disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveCmsMediaUrl(thumb)}
                        alt={`${cleanPkgName} — ${cleanCatName} (${formatNpr(pkg.priceNpr)})`}
                        className="h-11 w-11 shrink-0 rounded-lg object-cover border border-[var(--border-hairline)] bg-[var(--bg-deep)]"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                          {cleanPkgName}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                          {pkg.deliveryTime}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
                      <span className="font-mono text-sm sm:text-base font-bold text-[var(--price-accent)] tabular-nums">
                        {formatNpr(pkg.priceNpr)}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium ${
                          pkg.inStock
                            ? "bg-[#4cc38a]/15 text-[#4cc38a]"
                            : "bg-[#e5484d]/15 text-[#e5484d]"
                        }`}
                      >
                        <CheckCircleIcon size={11} weight="fill" />
                        {pkg.inStock ? "Order now" : "Out of stock"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* How to Order & Support Info */}
          <section
            aria-labelledby="how-to-order-heading"
            className="theme-card border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 sm:p-6 space-y-3"
          >
            <h2
              id="how-to-order-heading"
              className="text-sm sm:text-base font-semibold text-[var(--text-primary)]"
            >
              How to Buy {cleanCatName} on {brandName}
            </h2>
            <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-[var(--text-secondary)]">
              <li className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
                <strong className="block text-[var(--text-primary)] mb-1">
                  1. Choose a package
                </strong>
                Pick your preferred {cleanCatName} pack from the NPR price list
                above.
              </li>
              <li className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
                <strong className="block text-[var(--text-primary)] mb-1">
                  2. Enter account details
                </strong>
                Provide your Player ID (or subscription email) and WhatsApp
                number for updates.
              </li>
              <li className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
                <strong className="block text-[var(--text-primary)] mb-1">
                  3. Pay via Fonepay QR
                </strong>
                Scan the Fonepay QR using eSewa, Khalti, ConnectIPS, or Nepal
                mobile banking.
              </li>
              <li className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
                <strong className="block text-[var(--text-primary)] mb-1">
                  4. Upload receipt &amp; track
                </strong>
                Submit your transaction reference and receipt screenshot, then
                track live delivery on {brandName}.
              </li>
            </ol>

            {whatsappClean && (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-[var(--text-muted)]">
                  Need help before ordering? Support hours: {supportHours}
                </span>
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 theme-control border border-[#4cc38a]/40 bg-[#4cc38a]/12 px-3 text-xs font-medium text-[#4cc38a] hover:bg-[#4cc38a]/20"
                >
                  <WhatsappLogoIcon size={14} weight="fill" />
                  WhatsApp Support
                </a>
              </div>
            )}
          </section>

          {/* Internal Links to Other Game Categories */}
          {otherCategories.length > 0 && (
            <section aria-labelledby="other-games-heading" className="space-y-3">
              <h2
                id="other-games-heading"
                className="text-sm sm:text-base font-semibold text-[var(--text-primary)]"
              >
                Other Games &amp; Subscriptions on {brandName}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {otherCategories.map((other) => (
                  <Link
                    key={other.id}
                    href={`/games/${encodeURIComponent(other.id)}`}
                    className="theme-inner border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-3 transition-colors hover:border-[var(--accent)]"
                  >
                    <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
                      {other.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)] font-mono">
                      {other.count} packs · From {formatNpr(other.minPrice)}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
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

      {selectedPkg && (
        <OrderModal
          selectedPackage={selectedPkg}
          initialShowPriceList
          onClose={() => setSelectedPkg(null)}
          onOrderCreated={() => {
            // handled inside OrderModal confirmation view
          }}
        />
      )}
    </div>
  );
}
