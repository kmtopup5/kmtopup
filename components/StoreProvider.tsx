"use client";

import React, {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { AppToaster, toast } from "@/components/Toaster";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
  SEED_ORDERS,
} from "@/lib/catalog";
import { resolveCmsMediaUrl, syncStoreViaServerApi } from "@/lib/githubCms";
import {
  applyOrderButtonStates,
  clearNotifications as clearStoredNotifications,
  createOrder as createStoredOrder,
  deleteOrder as deleteStoredOrder,
  discardUnsavedChanges as discardStoredUnsavedChanges,
  getCategories,
  getDirtyAreas,
  getLastRemoteSyncAt,
  getMyOrderIds,
  getNotifications,
  getOrders,
  getPackages,
  getPromotions,
  getSavedSnapshot,
  getSettings,
  hasPendingRemoteSync,
  importDatabaseBackup,
  markAllNotificationsRead as markStoredNotificationsRead,
  markRemoteSyncedNow,
  saveCategories as saveStoredCategories,
  saveOrders as saveStoredOrders,
  savePackages as saveStoredPackages,
  savePromotions as saveStoredPromotions,
  saveSavedSnapshot,
  saveSettings as saveStoredSettings,
  STORE_SYNC_EVENT,
  updateOrderGmailDelivery as updateStoredOrderGmailDelivery,
  updateOrderStatus as updateStoredOrderStatus,
  type CmsSnapshot,
  type CreateOrderInput,
  type DirtyArea,
} from "@/lib/storage";
import type {
  CustomerNotification,
  GmailDeliveryStatus,
  Order,
  OrderStatus,
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  ServerCmsStatus,
  SessionUser,
  StorefrontOrderItem,
  StoreSettings,
  ThemeFont,
  TopUpPackage,
} from "@/lib/types";

const FONT_VAR_MAP: Record<ThemeFont, string> = {
  geist: "var(--font-geist-sans)",
  outfit: "var(--font-outfit)",
  jakarta: "var(--font-jakarta)",
  space: "var(--font-space)",
};

interface StoreContextValue {
  hydrated: boolean;
  authChecked: boolean;
  nowMs: number | null;
  packages: TopUpPackage[];
  categories: ProductCategory[];
  promotions: Promotion[];
  orders: Order[];
  settings: StoreSettings;
  notifications: CustomerNotification[];
  myOrderIds: string[];
  sessionUser: SessionUser | null;
  cmsStatus: ServerCmsStatus | null;
  hasPendingSync: boolean;
  dirtyAreas: DirtyArea[];
  lastSyncedAt: number;
  lastSyncError: string | null;
  syncingNow: boolean;
  unreadCount: number;
  placeOrder: (input: CreateOrderInput) => { order: Order; saved: boolean };
  setOrderStatus: (
    orderId: string,
    status: OrderStatus,
    note?: string
  ) => Order | null;
  setOrderGmailDelivery: (
    orderId: string,
    status: GmailDeliveryStatus
  ) => Order | null;
  removeOrder: (orderId: string) => void;
  updatePackages: (next: TopUpPackage[], markPending?: boolean) => void;
  updateCategories: (next: ProductCategory[], markPending?: boolean) => void;
  updatePromotions: (next: Promotion[], markPending?: boolean) => void;
  updateSettings: (next: StoreSettings, markPending?: boolean) => void;
  discardChanges: () => CmsSnapshot | null;
  saveChanges: (override?: {
    packages?: TopUpPackage[];
    categories?: ProductCategory[];
    promotions?: Promotion[];
    settings?: StoreSettings;
    forceSync?: boolean;
  }) => Promise<{ syncedRemote: boolean; message: string; error?: string }>;
  markNotificationsRead: () => void;
  clearNotifications: () => void;
  loginAdmin: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  refreshSession: () => Promise<void>;
  refreshOrders: (forceFresh?: boolean) => Promise<void>;
  importBackup: (raw: string) => { ok: boolean; error?: string };
}

const StoreContext = createContext<StoreContextValue | null>(null);

function PathnameObserver({
  onRouteChange,
}: {
  onRouteChange: (isAdmin: boolean) => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    onRouteChange(Boolean(pathname?.startsWith("/ad-min")));
  }, [pathname, onRouteChange]);
  return null;
}

export interface InitialCmsData {
  packages: TopUpPackage[];
  categories: ProductCategory[];
  promotions: Promotion[];
  settings: StoreSettings;
}

export function StoreProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: InitialCmsData;
}) {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [packages, setPackages] = useState<TopUpPackage[]>(
    () => initialData?.packages ?? DEFAULT_PACKAGES
  );
  const [categories, setCategories] = useState<ProductCategory[]>(
    () => initialData?.categories ?? DEFAULT_CATEGORIES
  );
  const [promotions, setPromotions] = useState<Promotion[]>(
    () => initialData?.promotions ?? []
  );
  const [orders, setOrders] = useState<Order[]>(SEED_ORDERS);
  const [settings, setSettings] = useState<StoreSettings>(
    () => initialData?.settings ?? DEFAULT_SETTINGS
  );
  const [notifications, setNotifications] = useState<CustomerNotification[]>(
    []
  );
  const [myOrderIds, setMyOrderIds] = useState<string[]>([]);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [cmsStatus, setCmsStatus] = useState<ServerCmsStatus | null>(null);
  const [hasPendingSync, setHasPendingSync] = useState(false);
  const [dirtyAreas, setDirtyAreas] = useState<DirtyArea[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [lastSyncError, setLastSyncError] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  const syncInFlightRef = useRef(false);
  const initialDataRef = useRef(initialData);
  const initialLogoRef = useRef(
    (initialData?.settings?.logoUrl ?? DEFAULT_SETTINGS.logoUrl ?? "").trim()
  );
  const manifestTouchedRef = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const syncFromStorage = useCallback(() => {
    const nextPackages = getPackages();
    const nextCategories = getCategories();
    const nextPromotions = getPromotions();
    const nextSettings = getSettings();
    setPackages(nextPackages);
    setCategories(nextCategories);
    setPromotions(nextPromotions);
    setOrders(getOrders());
    setSettings(nextSettings);
    setNotifications(getNotifications());
    setMyOrderIds(getMyOrderIds());
    const nextDirty = getDirtyAreas({
      packages: nextPackages,
      categories: nextCategories,
      promotions: nextPromotions,
      settings: nextSettings,
    });
    setDirtyAreas(nextDirty);
    setHasPendingSync(hasPendingRemoteSync());
    setLastSyncedAt(getLastRemoteSyncAt());
    setNowMs(Date.now());
    setHydrated(true);
  }, []);

  // Apply live theme tokens to <html> only when they actually differ from current DOM
  useEffect(() => {
    const theme = settings.theme || DEFAULT_THEME;
    const root = document.documentElement;
    if (root.dataset.theme !== theme.mode) {
      root.dataset.theme = theme.mode;
    }
    const shouldBeDark = theme.mode !== "light";
    if (root.classList.contains("dark") !== shouldBeDark) {
      root.classList.toggle("dark", shouldBeDark);
    }
    if (root.dataset.radius !== theme.radius) {
      root.dataset.radius = theme.radius;
    }
    if (root.dataset.density !== theme.density) {
      root.dataset.density = theme.density;
    }
    if (root.style.getPropertyValue("--accent") !== theme.accent) {
      root.style.setProperty("--accent", theme.accent);
    }
    const nextFont = FONT_VAR_MAP[theme.font] || FONT_VAR_MAP.geist;
    if (root.style.getPropertyValue("--font-active") !== nextFont) {
      root.style.setProperty("--font-active", nextFont);
    }
  }, [settings.theme]);

  // Strictly keep the active Web App Manifest matched to the current route so
  // visiting Admin never leaves the Admin manifest attached to the Customer Storefront.
  useEffect(() => {
    if (typeof document === "undefined" || isAdminRoute === null) return;
    if (!isAdminRoute && !manifestTouchedRef.current) return;
    manifestTouchedRef.current = true;
    const expectedHref = isAdminRoute
      ? "/api/cms/admin-manifest"
      : "/manifest.webmanifest";
    const existing = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]'
    );
    if (existing && existing.getAttribute("href") === expectedHref) return;
    document
      .querySelectorAll<HTMLLinkElement>('link[rel="manifest"]')
      .forEach((node) => node.remove());
    const el = document.createElement("link");
    el.rel = "manifest";
    el.href = expectedHref;
    document.head.appendChild(el);
  }, [isAdminRoute]);

  // Dynamically sync browser tab favicon & Apple touch icon whenever Admin changes the logo
  useEffect(() => {
    if (typeof document === "undefined") return;
    const rawLogo = settings.logoUrl?.trim() || "";
    // Skip mutating SSR-rendered <link rel="icon"> tags on initial storefront mount
    if (rawLogo === initialLogoRef.current && lastSyncedAt === 0) return;
    const cacheKey = `${encodeURIComponent(rawLogo)}-${lastSyncedAt || "live"}`;
    const isDataUrl = rawLogo.startsWith("data:image/");

    const iconHref = isDataUrl
      ? rawLogo
      : `/api/cms/icon?size=64&v=${cacheKey}`;
    const appleHref = isDataUrl
      ? rawLogo
      : `/api/cms/icon?size=180&v=${cacheKey}`;

    const replaceLinks = (rel: string, href: string, type?: string) => {
      document
        .querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`)
        .forEach((node) => node.remove());
      const el = document.createElement("link");
      el.rel = rel;
      if (type) el.type = type;
      el.href = href;
      document.head.appendChild(el);
    };

    const mimeType = isDataUrl ? undefined : "image/png";
    replaceLinks("icon", iconHref, mimeType);
    replaceLinks("shortcut icon", iconHref, mimeType);
    replaceLinks("apple-touch-icon", appleHref);
  }, [settings.logoUrl, lastSyncedAt]);

  const flushRemoteSync = useCallback(
    async (opts?: {
      keepalive?: boolean;
      packages?: TopUpPackage[];
      categories?: ProductCategory[];
      promotions?: Promotion[];
      settings?: StoreSettings;
    }): Promise<{ ok: boolean; error?: string; changedFilesCount?: number }> => {
      if (syncInFlightRef.current) {
        return { ok: false, error: "Sync already in progress." };
      }
      syncInFlightRef.current = true;
      if (!opts?.keepalive) setSyncingNow(true);

      try {
        const currentPackages = opts?.packages ?? getPackages();
        const currentCategories = opts?.categories ?? getCategories();
        const currentPromotions = opts?.promotions ?? getPromotions();
        const currentSettings = opts?.settings ?? getSettings();

        const res = await syncStoreViaServerApi(
          currentPackages,
          currentCategories,
          currentSettings,
          currentPromotions,
          { keepalive: opts?.keepalive }
        );

        if (res.ok && !res.skipped) {
          const finalPackages = res.publishedPackages ?? currentPackages;
          const finalCategories = res.publishedCategories ?? currentCategories;
          const finalPromotions = res.publishedPromotions ?? currentPromotions;
          const finalSettings = res.publishedConfig ?? currentSettings;

          saveStoredPackages(finalPackages, false);
          saveStoredCategories(finalCategories, false);
          saveStoredPromotions(finalPromotions, false);
          saveStoredSettings(finalSettings, false);

          markRemoteSyncedNow({
            packages: finalPackages,
            categories: finalCategories,
            promotions: finalPromotions,
            settings: finalSettings,
          });
          setLastSyncError(null);
          syncFromStorage();
          return { ok: true, changedFilesCount: res.changedFilesCount };
        }
        return { ok: false, error: "Remote sync is not configured on server." };
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Remote sync failed.";
        setLastSyncError(msg);
        return { ok: false, error: msg };
      } finally {
        syncInFlightRef.current = false;
        if (!opts?.keepalive) setSyncingNow(false);
      }
    },
    [syncFromStorage]
  );

  const orderMutationSeqRef = useRef(0);
  const refreshOrders = useCallback(async (forceFresh = false) => {
    const seqAtStart = orderMutationSeqRef.current;
    try {
      const url = forceFresh ? "/api/orders?fresh=1" : "/api/orders";
      const res = await fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as { orders?: Order[] };
      if (
        Array.isArray(data.orders) &&
        orderMutationSeqRef.current === seqAtStart
      ) {
        const reconciled = applyOrderButtonStates(data.orders, {
          reconcileWithServer: true,
        });
        saveStoredOrders(reconciled);
        setOrders(reconciled);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  const sessionUserRef = useRef<SessionUser | null>(null);
  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: SessionUser | null;
          cmsStatus?: ServerCmsStatus | null;
          kicked?: boolean;
        };
        const authedUser = data.authenticated ? data.user || null : null;
        const status = data.authenticated ? data.cmsStatus || null : null;
        const wasSignedIn = Boolean(sessionUserRef.current);
        sessionUserRef.current = authedUser;
        setSessionUser(authedUser);
        setCmsStatus(status);
        if (authedUser) {
          void refreshOrders();
        }
        if (wasSignedIn && !authedUser && data.kicked) {
          toast.danger("Session ended", {
            description:
              "You were signed out because your password or account changed on another device.",
          });
        }
      } else {
        sessionUserRef.current = null;
        setSessionUser(null);
        setCmsStatus(null);
      }
    } catch {
      sessionUserRef.current = null;
      setSessionUser(null);
      setCmsStatus(null);
    } finally {
      setAuthChecked(true);
    }
  }, [refreshOrders]);

  // Isolate Admin session & Admin orders strictly to /ad-min/* routes
  useEffect(() => {
    if (isAdminRoute === null) return;
    let active = true;
    const syncRouteSession = async () => {
      if (isAdminRoute) {
        await refreshSession();
      } else if (active) {
        sessionUserRef.current = null;
        setSessionUser(null);
        setCmsStatus(null);
        setAuthChecked(true);
      }
    };
    void syncRouteSession();
    return () => {
      active = false;
    };
  }, [isAdminRoute, refreshSession]);

  // Initial hydration: seed local storage from SSR CMS data (avoiding flash to defaults)
  // and fetch fresh /api/cms/data on admin routes or when no SSR data was provided.
  useEffect(() => {
    let active = true;

    const hydrateStore = async () => {
      const serverData = initialDataRef.current;
      const pendingLocal = hasPendingRemoteSync();

      if (serverData && !pendingLocal) {
        saveStoredPackages(serverData.packages, false);
        saveStoredCategories(serverData.categories, false);
        saveStoredPromotions(serverData.promotions, false);
        saveStoredSettings(serverData.settings, false);
        saveSavedSnapshot({
          packages: serverData.packages,
          categories: serverData.categories,
          promotions: serverData.promotions,
          settings: serverData.settings,
        });
      }

      syncFromStorage();

      const onAdminPath =
        typeof window !== "undefined" &&
        window.location.pathname.startsWith("/ad-min");

      if (!pendingLocal && (onAdminPath || !serverData)) {
        try {
          const res = await fetch("/api/cms/data", { cache: "no-store" });
          if (active && res.ok) {
            const payload = (await res.json()) as {
              packages?: TopUpPackage[] | null;
              categories?: ProductCategory[] | null;
              promotions?: Promotion[] | null;
              config?: Partial<PublicStoreConfig> | null;
            };

            let fetchedPackages = getPackages();
            let fetchedCategories = getCategories();
            let fetchedPromotions = getPromotions();
            let fetchedSettings = getSettings();

            if (Array.isArray(payload.packages) && payload.packages.length > 0) {
              fetchedPackages = payload.packages;
              setPackages(payload.packages);
              saveStoredPackages(payload.packages, false);
            }

            if (
              Array.isArray(payload.categories) &&
              payload.categories.length > 0
            ) {
              fetchedCategories = payload.categories;
              setCategories(payload.categories);
              saveStoredCategories(payload.categories, false);
            }

            if (Array.isArray(payload.promotions)) {
              fetchedPromotions = payload.promotions;
              setPromotions(payload.promotions);
              saveStoredPromotions(payload.promotions, false);
            }

            if (payload.config) {
              const mergedSettings: StoreSettings = {
                ...DEFAULT_SETTINGS,
                ...payload.config,
                theme: {
                  ...DEFAULT_THEME,
                  ...(payload.config.theme || {}),
                },
              };
              fetchedSettings = mergedSettings;
              setSettings(mergedSettings);
              saveStoredSettings(mergedSettings, false);
            }

            saveSavedSnapshot({
              packages: fetchedPackages,
              categories: fetchedCategories,
              promotions: fetchedPromotions,
              settings: fetchedSettings,
            });
            syncFromStorage();
          }
        } catch {
          // fallback to defaults / localStorage
        }
      } else if (pendingLocal && !getSavedSnapshot()) {
        // Ensure a baseline exists for legacy local states
        saveSavedSnapshot({
          packages: getPackages(),
          categories: getCategories(),
          promotions: getPromotions(),
          settings: getSettings(),
        });
      }
    };

    queueMicrotask(() => {
      if (active) void hydrateStore();
    });

    const tick = window.setInterval(() => setNowMs(Date.now()), 30_000);
    const onCustomSync = () => syncFromStorage();
    const onStorageSync = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith("km_topup_")) {
        syncFromStorage();
      }
    };

    window.addEventListener(STORE_SYNC_EVENT, onCustomSync);
    window.addEventListener("storage", onStorageSync);
    return () => {
      active = false;
      window.clearInterval(tick);
      window.removeEventListener(STORE_SYNC_EVENT, onCustomSync);
      window.removeEventListener("storage", onStorageSync);
    };
  }, [syncFromStorage]);

  const placeOrder = useCallback(
    (input: CreateOrderInput) => {
      orderMutationSeqRef.current += 1;
      const result = createStoredOrder(input);
      syncFromStorage();
      // Persist order in the background with zero UI delay
      void fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.order),
        keepalive: true,
      }).catch(() => {
        // non-blocking; local order and receipt still proceed
      });
      return result;
    },
    [syncFromStorage]
  );

  const setOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, note?: string) => {
      const seq = ++orderMutationSeqRef.current;
      const updated = updateStoredOrderStatus(orderId, status, note);
      syncFromStorage();
      const autoAddToStorefront = Boolean(getSettings().autoAddCompletedOrders);
      void fetch("/api/orders", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: orderId,
          status,
          statusNote: note,
          autoAddToStorefront,
        }),
      })
        .then(async (res) => {
          if (!res.ok || orderMutationSeqRef.current !== seq) return;
          const data = (await res.json().catch(() => null)) as {
            orders?: Order[];
            storefrontLatestOrders?: StorefrontOrderItem[];
          } | null;
          if (data?.orders) {
            const reconciled = applyOrderButtonStates(data.orders, {
              reconcileWithServer: true,
            });
            saveStoredOrders(reconciled);
            setOrders(reconciled);
          }
          if (Array.isArray(data?.storefrontLatestOrders)) {
            const currentSettings = getSettings();
            const mergedSettings: StoreSettings = {
              ...currentSettings,
              storefrontLatestOrders: data.storefrontLatestOrders,
            };
            saveStoredSettings(mergedSettings, false);
            setSettings(mergedSettings);
            const baseline = getSavedSnapshot();
            if (baseline) {
              saveSavedSnapshot({
                ...baseline,
                settings: {
                  ...baseline.settings,
                  storefrontLatestOrders: data.storefrontLatestOrders,
                },
              });
            }
          }
        })
        .catch(() => {
          // ignore network errors
        });
      return updated;
    },
    [syncFromStorage]
  );

  const setOrderGmailDelivery = useCallback(
    (orderId: string, status: GmailDeliveryStatus) => {
      const updated = updateStoredOrderGmailDelivery(orderId, status);
      syncFromStorage();
      return updated;
    },
    [syncFromStorage]
  );

  const removeOrder = useCallback(
    (orderId: string) => {
      const seq = ++orderMutationSeqRef.current;
      deleteStoredOrder(orderId);
      syncFromStorage();
      void fetch("/api/orders", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: orderId }),
      })
        .then(async (res) => {
          if (!res.ok || orderMutationSeqRef.current !== seq) return;
          const data = (await res.json().catch(() => null)) as {
            orders?: Order[];
          } | null;
          if (data?.orders) {
            const reconciled = applyOrderButtonStates(data.orders, {
              reconcileWithServer: true,
            });
            saveStoredOrders(reconciled);
            setOrders(reconciled);
          }
        })
        .catch(() => {
          // ignore network errors
        });
    },
    [syncFromStorage]
  );

  const updatePackages = useCallback(
    (next: TopUpPackage[], markPending = true) => {
      saveStoredPackages(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updateCategories = useCallback(
    (next: ProductCategory[], markPending = true) => {
      saveStoredCategories(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updatePromotions = useCallback(
    (next: Promotion[], markPending = true) => {
      saveStoredPromotions(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const updateSettings = useCallback(
    (next: StoreSettings, markPending = true) => {
      saveStoredSettings(next, markPending);
      syncFromStorage();
    },
    [syncFromStorage]
  );

  const discardChanges = useCallback(() => {
    const restored = discardStoredUnsavedChanges();
    setLastSyncError(null);
    syncFromStorage();
    return restored;
  }, [syncFromStorage]);

  /**
   * Explicit manual Save:
   * - Checks real local diff against the last saved baseline snapshot.
   * - If nothing changed locally, skips remote publish cleanly.
   * - Otherwise publishes all changed files in ONE atomic signed commit.
   */
  const saveChanges = useCallback(
    async (override?: {
      packages?: TopUpPackage[];
      categories?: ProductCategory[];
      promotions?: Promotion[];
      settings?: StoreSettings;
      forceSync?: boolean;
    }): Promise<{ syncedRemote: boolean; message: string; error?: string }> => {
      const nextPackages = override?.packages ?? getPackages();
      const nextCategories = override?.categories ?? getCategories();
      const nextPromotions = override?.promotions ?? getPromotions();
      const nextSettings = override?.settings ?? getSettings();

      const baseline = getSavedSnapshot();
      const pendingAreas = getDirtyAreas({
        packages: nextPackages,
        categories: nextCategories,
        promotions: nextPromotions,
        settings: nextSettings,
      });

      if (baseline && pendingAreas.length === 0) {
        return {
          syncedRemote: false,
          message: "No changes to save — already up to date.",
        };
      }

      saveStoredPackages(nextPackages, true);
      saveStoredCategories(nextCategories, true);
      saveStoredPromotions(nextPromotions, true);
      saveStoredSettings(nextSettings, true);
      syncFromStorage();

      if (!sessionUser) {
        return {
          syncedRemote: false,
          message: "Saved locally. Sign in as admin to publish.",
        };
      }

      if (!cmsStatus?.configured) {
        const missing = cmsStatus?.missingVars?.length
          ? ` Missing env: ${cmsStatus.missingVars.join(", ")}.`
          : "";
        return {
          syncedRemote: false,
          message: `Saved locally.${missing}`,
        };
      }

      const result = await flushRemoteSync({
        packages: nextPackages,
        categories: nextCategories,
        promotions: nextPromotions,
        settings: nextSettings,
      });

      if (result.ok) {
        return {
          syncedRemote: true,
          message:
            typeof result.changedFilesCount === "number" &&
            result.changedFilesCount === 0
              ? "Already up to date."
              : "All changes saved and published.",
        };
      }

      return {
        syncedRemote: false,
        message: result.error
          ? `Saved locally. Sync error: ${result.error}`
          : "Saved locally. Please click Save again to retry.",
        error: result.error,
      };
    },
    [sessionUser, cmsStatus, flushRemoteSync, syncFromStorage]
  );

  const markNotificationsRead = useCallback(() => {
    markStoredNotificationsRead();
    syncFromStorage();
  }, [syncFromStorage]);

  const clearNotifications = useCallback(() => {
    clearStoredNotifications();
    syncFromStorage();
  }, [syncFromStorage]);

  const loginAdmin = useCallback(async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json().catch(() => null)) as {
        authenticated?: boolean;
        user?: SessionUser;
        cmsStatus?: ServerCmsStatus;
        error?: string;
      } | null;

      if (!res.ok || !data?.authenticated || !data.user) {
        return {
          ok: false,
          error: data?.error || "Invalid email or password.",
        };
      }

      sessionUserRef.current = data.user;
      setSessionUser(data.user);
      setCmsStatus(data.cmsStatus || null);
      setAuthChecked(true);
      void refreshOrders();
      return { ok: true };
    } catch {
      return { ok: false, error: "Could not reach authentication server." };
    }
  }, [refreshOrders]);

  const logoutAdmin = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      sessionUserRef.current = null;
      setSessionUser(null);
      setCmsStatus(null);
    }
  }, []);

  const importBackup = useCallback(
    (raw: string) => {
      const res = importDatabaseBackup(raw);
      syncFromStorage();
      return res;
    },
    [syncFromStorage]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      hydrated,
      authChecked,
      nowMs,
      packages,
      categories,
      promotions,
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasPendingSync,
      dirtyAreas,
      lastSyncedAt,
      lastSyncError,
      syncingNow,
      unreadCount,
      placeOrder,
      setOrderStatus,
      setOrderGmailDelivery,
      removeOrder,
      updatePackages,
      updateCategories,
      updatePromotions,
      updateSettings,
      discardChanges,
      saveChanges,
      markNotificationsRead,
      clearNotifications,
      loginAdmin,
      logoutAdmin,
      refreshSession,
      refreshOrders,
      importBackup,
    }),
    [
      hydrated,
      authChecked,
      nowMs,
      packages,
      categories,
      promotions,
      orders,
      settings,
      notifications,
      myOrderIds,
      sessionUser,
      cmsStatus,
      hasPendingSync,
      dirtyAreas,
      lastSyncedAt,
      lastSyncError,
      syncingNow,
      unreadCount,
      placeOrder,
      setOrderStatus,
      setOrderGmailDelivery,
      removeOrder,
      updatePackages,
      updateCategories,
      updatePromotions,
      updateSettings,
      discardChanges,
      saveChanges,
      markNotificationsRead,
      clearNotifications,
      loginAdmin,
      logoutAdmin,
      refreshSession,
      refreshOrders,
      importBackup,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      <Suspense fallback={null}>
        <PathnameObserver onRouteChange={setIsAdminRoute} />
      </Suspense>
      {children}
      <AppToaster
        placement={isMobileViewport ? "top" : "bottom end"}
        maxVisibleToasts={3}
      />
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore must be used inside StoreProvider");
  }
  return ctx;
}
