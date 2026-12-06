"use client";

import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowLeftIcon,
  ArrowUpRightIcon,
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

      {/* Ambient moving accent glow */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0.65 }}
        animate={{ opacity: [0.65, 1, 0.65] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        style={{
          background:
            "radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 55%)",
        }}
      />

      <div className="relative z-10 w-full max-w-xl space-y-6">
        {/* Top brand link (hidden during kill switch) */}
        {!isKillSwitch && (
          <motion.div
            className="flex justify-center"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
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
          </motion.div>
        )}

        {/* Primary 404 Card */}
        <motion.section
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="theme-card border border-[var(--border-strong)] bg-[var(--bg-card)]/95 p-7 sm:p-10 shadow-2xl shadow-black/40 backdrop-blur-xs"
        >
          <div className="flex flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1, duration: 0.35 }}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-secondary)]"
            >
              <motion.span
                className="inline-flex"
                animate={{ rotate: [0, 18, -14, 0] }}
                transition={{
                  duration: 5.5,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                <CompassIcon size={13} className="text-[var(--accent-ink)]" />
              </motion.span>
              Error 404
            </motion.div>

            <motion.p
              aria-hidden="true"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: [0, -5, 0] }}
              transition={{
                opacity: { delay: 0.15, duration: 0.4 },
                y: {
                  delay: 0.4,
                  duration: 4.2,
                  repeat: Infinity,
                  ease: "easeInOut",
                },
              }}
              className="mt-4 font-mono text-7xl sm:text-8xl font-bold leading-none tracking-[-0.05em] text-[var(--text-primary)] tabular-nums"
            >
              404
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.35 }}
              className="mt-4 text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]"
            >
              {isKillSwitch
                ? "Page currently unavailable"
                : "We couldn’t find that page"}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.26, duration: 0.35 }}
              className="mt-2.5 max-w-md text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]"
            >
              {isKillSwitch
                ? "This address is unavailable right now. Please check back later."
                : "The game or link you are trying to find is not here, check for the misspelling in the word or check from our game category below"}
            </motion.p>

            {!isKillSwitch && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.32, duration: 0.35 }}
                className="mt-7 flex flex-wrap items-center justify-center gap-2.5"
              >
                <Link
                  href="/"
                  className="inline-flex h-10 items-center justify-center gap-2 theme-control bg-[var(--btn-primary-bg)] px-5 text-xs sm:text-sm font-semibold text-[var(--btn-primary-text)] transition-all hover:opacity-90 active:scale-[0.98]"
                >
                  <HouseIcon size={15} weight="bold" />
                  Back to home
                </Link>
                <Link
                  href="/games"
                  className="inline-flex h-10 items-center justify-center gap-2 theme-control border border-[var(--border-strong)] bg-[var(--bg-page)] px-5 text-xs sm:text-sm font-medium text-[var(--text-primary)] transition-all hover:border-[var(--accent)] active:scale-[0.98]"
                >
                  <GameControllerIcon size={15} />
                  Browse all games
                </Link>
              </motion.div>
            )}
          </div>

          {/* Quick-jump to active games (hidden during kill switch) */}
          {!isKillSwitch && quickCategories.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.38, duration: 0.4 }}
              className="mt-8 border-t border-[var(--border-hairline)] pt-6"
            >
              <p className="text-center text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Popular Top-Up Categories
              </p>
              <nav
                aria-label="Popular game categories"
                className="mt-3 flex flex-wrap items-center justify-center gap-2"
              >
                {quickCategories.map((cat, idx) => (
                  <motion.div
                    key={cat.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.42 + idx * 0.04, duration: 0.28 }}
                  >
                    <Link
                      href={`/games/${encodeURIComponent(cat.id)}`}
                      className="inline-flex h-8 items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-all hover:-translate-y-0.5 hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                    >
                      {cat.name.trim()}
                    </Link>
                  </motion.div>
                ))}
              </nav>
            </motion.div>
          )}
        </motion.section>

        {/* Bottom Return Link + Developer Credit */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.48, duration: 0.35 }}
          className="flex flex-col items-center gap-3 text-center"
        >
          {!isKillSwitch && (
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
          )}

          <p className="text-[11px] text-[var(--text-muted)]">
            Developed by{" "}
            <a
              href="https://pujan-joshi.com.np"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[var(--text-secondary)] underline decoration-[var(--border-strong)] underline-offset-4 transition-colors hover:text-[var(--accent-ink)] hover:decoration-[var(--accent-ink)]"
            >
              Pujan Joshi
              <ArrowUpRightIcon size={11} />
            </a>
          </p>
        </motion.div>
      </div>
    </main>
  );
}
