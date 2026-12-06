"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BellIcon,
  CheckIcon,
  ListIcon,
  TrashIcon,
  XIcon,
} from "@phosphor-icons/react";
import { BrandMark } from "@/components/BrandMark";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import { useStore } from "@/components/StoreProvider";
import { StatusBadge } from "@/components/StatusBadge";
import { formatRelativeTime } from "@/lib/storage";

interface NavbarProps {
  onSelectOrderTrack?: (orderId: string) => void;
}

export function Navbar({ onSelectOrderTrack }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const homeHref = pathname?.startsWith("/store") ? "/store" : "/";
  const isHomeLike = pathname === "/" || pathname === "/store";
  const isGamesIndex = pathname === "/games";
  const isSpecificGamePage = Boolean(pathname?.startsWith("/games/"));
  const isGamesRoute = isGamesIndex || isSpecificGamePage;

  const sectionHref = (sectionId: "products" | "track" | "support") =>
    isHomeLike ? `#${sectionId}` : `${homeHref}#${sectionId}`;

  const topUpHref = isSpecificGamePage
    ? "#packages-heading"
    : isGamesIndex
      ? "#games-catalog"
      : sectionHref("products");

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    targetId: string | null
  ) => {
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (el && el.getClientRects().length > 0) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const navItems: Array<{
    href: string;
    label: string;
    inPageId: string | null;
    isActive?: boolean;
  }> = [
    {
      href: sectionHref("products"),
      label: "Products",
      inPageId: isHomeLike ? "products" : null,
    },
    {
      href: "/games",
      label: "Games",
      inPageId: null,
      isActive: isGamesRoute,
    },
    {
      href: sectionHref("track"),
      label: "Track order",
      inPageId: isHomeLike ? "track" : null,
    },
    {
      href: sectionHref("support"),
      label: "Support",
      inPageId: isHomeLike ? "support" : null,
    },
  ];
  const {
    nowMs,
    settings,
    notifications,
    unreadCount,
    markNotificationsRead,
    clearNotifications,
  } = useStore();
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadCount > 0) {
      markNotificationsRead();
    }
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/92 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href={homeHref}
          className="flex items-center gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded-lg"
        >
          <BrandMark
            logoUrl={settings.logoUrl}
            brandName={settings.brandName}
          />
          <span className="text-base font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
            {settings.brandName}
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-normal text-[var(--text-secondary)]"
        >
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={(e) => handleAnchorClick(e, item.inPageId)}
              aria-current={item.isActive ? "page" : undefined}
              className={`whitespace-nowrap transition-colors duration-150 hover:text-[var(--text-primary)] ${
                item.isActive ? "font-medium text-[var(--text-primary)]" : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <PwaInstallButton
            variant="compact"
            brandName={settings.brandName}
          />
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={toggleNotifications}
              aria-label="Order notifications"
              className="relative flex h-9 w-9 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition-colors duration-150 hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] active:scale-[0.98]"
            >
              <BellIcon size={17} />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded bg-[var(--accent)] px-1 font-mono text-[10px] font-medium text-white tabular-nums">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 theme-card border border-[var(--border-strong)] bg-[var(--bg-card)] p-4 shadow-xl shadow-black/30">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                  <div>
                    <h3 className="text-sm font-medium text-[var(--text-primary)]">
                      Order updates
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Status changes for your orders
                    </p>
                  </div>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearNotifications}
                      className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                    >
                      <TrashIcon size={14} />
                      Clear
                    </button>
                  )}
                </div>

                <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                  {notifications.length === 0 ? (
                    <div className="theme-inner border border-dashed border-[var(--border-hairline)] py-8 text-center">
                      <CheckIcon
                        size={18}
                        className="mx-auto mb-2 text-[var(--text-muted)]"
                      />
                      <p className="text-sm text-[var(--text-secondary)]">
                        No updates yet
                      </p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Order status alerts appear here after checkout
                      </p>
                    </div>
                  ) : (
                    notifications.map((notif) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          if (isHomeLike) {
                            onSelectOrderTrack?.(notif.orderId);
                            const trackEl = document.getElementById("track");
                            if (trackEl && trackEl.getClientRects().length > 0) {
                              trackEl.scrollIntoView({ behavior: "smooth" });
                            } else {
                              window.location.hash = "track";
                            }
                          } else {
                            router.push(
                              `${homeHref}?track=${encodeURIComponent(notif.orderId)}#track`
                            );
                          }
                        }}
                        className="w-full theme-inner border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-3 text-left transition-colors duration-150 hover:border-[var(--border-strong)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-medium text-[var(--accent-ink)] tabular-nums">
                            {notif.orderId}
                          </span>
                          <StatusBadge status={notif.status} compact />
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {notif.message}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-[var(--text-muted)]">
                          {formatRelativeTime(notif.timestamp, nowMs)}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <Link
            href={topUpHref}
            onClick={(e) =>
              handleAnchorClick(
                e,
                isSpecificGamePage
                  ? "packages-heading"
                  : isGamesIndex
                    ? "games-catalog"
                    : isHomeLike
                      ? "products"
                      : null
              )
            }
            className="hidden sm:inline-flex h-9 items-center justify-center whitespace-nowrap theme-control bg-[var(--btn-primary-bg)] px-4 text-sm font-medium text-[var(--btn-primary-text)] transition-opacity duration-150 hover:opacity-90 active:scale-[0.98]"
          >
            Top up
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="flex h-9 w-9 items-center justify-center theme-control border border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)] md:hidden"
          >
            {mobileMenuOpen ? <XIcon size={18} /> : <ListIcon size={18} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1 text-sm">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={(e) => {
                  setMobileMenuOpen(false);
                  handleAnchorClick(e, item.inPageId);
                }}
                aria-current={item.isActive ? "page" : undefined}
                className={`theme-control px-3 py-2 transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] ${
                  item.isActive
                    ? "bg-[var(--bg-raised)] font-medium text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <p className="mt-2 border-t border-[var(--border-hairline)] px-3 pt-2 text-xs text-[var(--text-muted)]">
              {settings.supportHours}
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
