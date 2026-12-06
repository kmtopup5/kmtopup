"use client";

import Link from "next/link";
import {
  ArrowLeftIcon,
  CompassIcon,
  GameControllerIcon,
  HouseIcon,
} from "@phosphor-icons/react";
import { BrandMark } from "@/components/BrandMark";
import { useStore } from "@/components/StoreProvider";
import { sortCategoriesForDisplay } from "@/lib/promotions";

interface NotFoundViewProps {
  isKillSwitch?: boolean;
}

export function NotFoundView({ isKillSwitch = false }: NotFoundViewProps) {
  const { settings, categories, packages } = useStore();
  const brandName = settings.brandName?.trim() || "KM TOPUP";

  const quickCategories = !isKillSwitch
    ? sortCategoriesForDisplay(categories)
        .filter((cat) => packages.some((p) => p.category === cat.id))
        .slice(0, 6)
    : [];

  return (
    <main className="relative min-h-[100dvh] flex flex-col items-center justify-center overflow-hidden bg-[var(--bg-page)] px-4 py-14 text-[var(--text-primary)]">
      {/* Subtle architectural grid texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "36px 36px",
        }}
      />

      {/* Subtle corner accent vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 55%)",
        }}
      />

      <div className="relative z-10 w-full max-w-xl space-y-6">
        {/* Top brand link (hidden during kill switch) */}
        {!isKillSwitch && (
          <div className="flex justify-center">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-4 py-1.5 text-xs font-semibold text-[var(--text-primary)] backdrop-blur-xs transition-colors hover:border-[var(--border-strong)]"
            >
              <BrandMark
                logoUrl={settings.logoUrl}
                brandName={brandName}
                size="sm"
              />
              <span>{brandName}</span>
            </Link>
          </div>
        )}

        {/* Primary 404 Card */}
        <section className="theme-card border border-[var(--border-strong)] bg-[var(--bg-card)]/95 p-7 sm:p-10 shadow-2xl shadow-black/40 backdrop-blur-xs">
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]">
              <CompassIcon size={13} className="text-[var(--accent-ink)]" />
              Error 404
            </div>

            <p
              aria-hidden="true"
              className="mt-4 font-mono text-7xl sm:text-8xl font-bold leading-none tracking-[-0.05em] text-[var(--text-primary)] tabular-nums"
            >
              404
            </p>

            <h1 className="mt-4 text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {isKillSwitch
                ? "Page currently unavailable"
                : "We couldn’t find that page"}
            </h1>

            <p className="mt-2.5 max-w-md text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]">
              {isKillSwitch
                ? "This address is unavailable right now. Please check back later."
                : "The link may be outdated, misspelled, or moved. Head back to the storefront or pick a game category below."}
            </p>

            {!isKillSwitch && (
              <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
                <Link
                  href="/"
                  className="inline-flex h-10 items-center justify-center gap-2 theme-control bg-[var(--btn-primary-bg)] px-5 text-xs sm:text-sm font-semibold text-[var(--btn-primary-text)] transition-opacity hover:opacity-90"
                >
                  <HouseIcon size={15} weight="bold" />
                  Back to home
                </Link>
                <Link
                  href="/games"
                  className="inline-flex h-10 items-center justify-center gap-2 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-5 text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                >
                  <GameControllerIcon size={15} />
                  Browse all games
                </Link>
              </div>
            )}
          </div>

          {/* Quick-jump to active games (hidden during kill switch) */}
          {!isKillSwitch && quickCategories.length > 0 && (
            <div className="mt-8 border-t border-[var(--border-hairline)] pt-6">
              <p className="text-center text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Popular Top-Up Categories
              </p>
              <nav
                aria-label="Popular game categories"
                className="mt-3 flex flex-wrap items-center justify-center gap-2"
              >
                {quickCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/games/${encodeURIComponent(cat.id)}`}
                    className="inline-flex h-8 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                  >
                    {cat.name.trim()}
                  </Link>
                ))}
              </nav>
            </div>
          )}
        </section>

        {!isKillSwitch && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  window.history.back();
                } else {
                  window.location.assign("/");
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
            >
              <ArrowLeftIcon size={13} />
              Return to previous page
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
