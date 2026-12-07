import type {
  CheckoutFormPreset,
  ProductCategory,
  Promotion,
  PromotionEffectiveStatus,
  PromotionPreset,
  PromotionProContent,
  PromotionTextFont,
  PromotionTextSize,
  TopUpPackage,
} from "./types";

export function getDefaultProContent(
  preset: PromotionPreset
): PromotionProContent {
  switch (preset) {
    case "diamond-topup":
      return {
        accentColor: "#f59e0b",
        highlightTags: ["eSewa", "Khalti", "Fonepay QR", "Mobile Banking"],
      };
    case "level-up":
      return {
        accentColor: "#facc15",
        footerNote: "Nepal (NPR) · Fast UID Verification",
        tierItems: [
          { top: "Level 6", main: "120", sub: "Diamonds" },
          { top: "Level 10", main: "200", sub: "Diamonds" },
          { top: "Level 20", main: "200", sub: "Diamonds" },
          { top: "Level 30", main: "280", sub: "Diamonds" },
        ],
        tierTotalText: "Total: 800+ Diamonds Value",
      };
    case "evo-pass":
      return {
        accentColor: "#10b981",
        footerNote: "Verified via Fonepay QR",
        cardItems: [
          { top: "3", main: "Days", sub: "Quick Pass" },
          { top: "7", main: "Days", sub: "Weekly Pass" },
          { top: "30", main: "Days", sub: "Monthly Pass" },
        ],
      };
    default:
      return {
        accentColor: "#f59e0b",
        footerNote: "Direct UID Top-Up · Nepal",
        tableHeader: "Membership Plans",
        tableRows: [
          {
            label: "Weekly Pass",
            sublabel: "Instant + daily diamonds",
            value: "450",
          },
          {
            label: "Monthly Pass",
            sublabel: "30 days daily claim",
            value: "2,600",
          },
          {
            label: "Level-Up Pass",
            sublabel: "Unlock milestone rewards",
            value: "800",
          },
        ],
      };
  }
}

export function getPromotionFontFamily(
  font?: PromotionTextFont
): string | undefined {
  switch (font) {
    case "outfit":
      return "var(--font-outfit), sans-serif";
    case "jakarta":
      return "var(--font-jakarta), sans-serif";
    case "space":
      return "var(--font-space), sans-serif";
    case "mono":
      return "var(--font-geist-mono), monospace";
    case "serif":
      return 'Georgia, "Times New Roman", serif';
    default:
      return undefined;
  }
}

export function getPromotionTextClasses(
  size: PromotionTextSize | undefined,
  variant: "full" | "pro" | "half" | "simple",
  compact = false
): { title: string; description: string } {
  const s = size ?? "md";
  if (variant === "pro") {
    if (s === "sm") {
      return {
        title: compact
          ? "text-xl sm:text-2xl leading-[1.08]"
          : "text-xl sm:text-3xl leading-[1.08]",
        description: "text-xs leading-relaxed",
      };
    }
    if (s === "lg") {
      return {
        title: compact
          ? "text-2xl sm:text-4xl leading-[1.04]"
          : "text-3xl sm:text-5xl leading-[1.04]",
        description: "text-sm sm:text-base leading-relaxed",
      };
    }
    if (s === "xl") {
      return {
        title: compact
          ? "text-3xl sm:text-4xl leading-[1.02]"
          : "text-4xl sm:text-[54px] leading-[1.02]",
        description: "text-base sm:text-lg leading-relaxed",
      };
    }
    return {
      title: "text-2xl sm:text-4xl leading-[1.05]",
      description: "text-xs sm:text-sm leading-relaxed",
    };
  }

  if (variant === "full") {
    if (s === "sm") {
      return {
        title: compact
          ? "text-lg sm:text-xl leading-[1.15]"
          : "text-xl sm:text-2xl leading-[1.15]",
        description: "text-xs leading-relaxed",
      };
    }
    if (s === "lg") {
      return {
        title: compact
          ? "text-2xl sm:text-3xl leading-[1.08]"
          : "text-3xl sm:text-4xl lg:text-[42px] leading-[1.08]",
        description: "text-sm sm:text-base leading-relaxed",
      };
    }
    if (s === "xl") {
      return {
        title: compact
          ? "text-3xl sm:text-4xl leading-[1.04]"
          : "text-3xl sm:text-5xl lg:text-[50px] leading-[1.04]",
        description: "text-base sm:text-lg leading-relaxed",
      };
    }
    return {
      title: compact
        ? "text-xl sm:text-2xl leading-[1.12]"
        : "text-2xl sm:text-3xl lg:text-[34px] leading-[1.12]",
      description: "text-sm leading-relaxed",
    };
  }

  if (variant === "half") {
    if (s === "sm") {
      return {
        title: "text-sm sm:text-base leading-snug",
        description: "text-xs leading-relaxed",
      };
    }
    if (s === "lg") {
      return {
        title: "text-lg sm:text-xl leading-snug",
        description: "text-sm sm:text-base leading-relaxed",
      };
    }
    if (s === "xl") {
      return {
        title: "text-xl sm:text-2xl leading-tight",
        description: "text-sm sm:text-base leading-relaxed",
      };
    }
    return {
      title: "text-base sm:text-lg leading-snug",
      description: "text-xs sm:text-sm leading-relaxed",
    };
  }

  // simple
  if (s === "sm") {
    return { title: "text-xs", description: "text-xs" };
  }
  if (s === "lg") {
    return { title: "text-sm sm:text-base", description: "text-sm" };
  }
  if (s === "xl") {
    return {
      title: "text-base sm:text-lg",
      description: "text-sm sm:text-base",
    };
  }
  return { title: "text-xs sm:text-sm", description: "text-xs sm:text-sm" };
}

const DEFAULT_FALLBACK_IMAGE = "/images/default.jpg";

/**
 * Default full-width Pro Banners seeded as real, individually manageable promotions
 * so admins can activate, deactivate, edit, reorder, or delete each banner cleanly.
 */
export const DEFAULT_PROMOTIONS: Promotion[] = [
  {
    id: "pro-membership-nepal",
    type: "full-banner",
    preset: "membership",
    targetCategory: "passes-memberships",
    title: "Membership Nepal",
    badgeLabel: "Weekly & Monthly",
    description: "Claim daily diamonds directly to your UID in NPR.",
    icon: "sparkle",
    ctaLabel: "",
    ctaUrl: "#products",
    displayOrder: 1,
    status: "published",
    enabled: true,
    createdAt: "2026-12-03T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
  },
  {
    id: "pro-diamond-topup",
    type: "full-banner",
    preset: "diamond-topup",
    targetCategory: "free-fire-diamonds",
    title: "Diamond Top Up",
    badgeLabel: "Fast Delivery · Nepal",
    description: "Best NPR rates · 100 – 5,600 Diamonds · Player UID only",
    icon: "fire",
    ctaLabel: "",
    ctaUrl: "#products",
    displayOrder: 2,
    status: "published",
    enabled: true,
    createdAt: "2026-12-03T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
  },
  {
    id: "pro-level-up-pass",
    type: "full-banner",
    preset: "level-up",
    targetCategory: "passes-memberships",
    title: "Level Up Pass",
    badgeLabel: "Level Up Pass",
    description: "Unlock milestone diamonds as your account levels up.",
    icon: "gift",
    ctaLabel: "",
    ctaUrl: "#products",
    displayOrder: 3,
    status: "published",
    enabled: true,
    createdAt: "2026-12-03T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
  },
  {
    id: "pro-evo-vip-pass",
    type: "full-banner",
    preset: "evo-pass",
    targetCategory: "passes-memberships",
    title: "EVO & VIP Access Pass",
    badgeLabel: "Passes & VIP Access",
    description:
      "Weekly, Monthly, and special game passes delivered fast in Nepal.",
    icon: "lightning",
    ctaLabel: "",
    ctaUrl: "#products",
    displayOrder: 4,
    status: "published",
    enabled: true,
    createdAt: "2026-12-03T00:00:00.000Z",
    updatedAt: "2026-12-03T00:00:00.000Z",
  },
];

/**
 * Picks the best cover artwork for a game/category card:
 * 1. Explicit category cover image uploaded in Admin
 * 2. First product in that category with a custom (non-default) image
 * 3. First product's image in that category
 * 4. Default placeholder image
 */
export function resolveCategoryCoverImage(
  cat: Pick<ProductCategory, "image"> | undefined,
  items: Pick<TopUpPackage, "image">[]
): string {
  const explicit = cat?.image?.trim();
  if (explicit) return explicit;
  const customProductImg = items.find(
    (item) =>
      item.image &&
      item.image.trim() !== "" &&
      item.image.trim() !== DEFAULT_FALLBACK_IMAGE
  );
  if (customProductImg) return customProductImg.image;
  return items[0]?.image || DEFAULT_FALLBACK_IMAGE;
}

/**
 * Resolves the currency/pack thumbnail for an individual top-up package:
 * 1. Explicit custom image uploaded on the package itself (ignoring default.jpg)
 * 2. Shared currency image uploaded on the package's game/category
 * 3. Empty string (so UI can show its crisp vector icon fallback)
 */
export function resolvePackageCurrencyImage(
  pkg: Pick<TopUpPackage, "image"> | undefined,
  cat: Pick<ProductCategory, "currencyImage"> | undefined
): string {
  const pkgImg = pkg?.image?.trim();
  if (pkgImg && pkgImg !== DEFAULT_FALLBACK_IMAGE) {
    return pkgImg;
  }
  const catCurrency = cat?.currencyImage?.trim();
  if (catCurrency && catCurrency !== DEFAULT_FALLBACK_IMAGE) {
    return catCurrency;
  }
  return "";
}

/**
 * Identifies the catch-all "Other Games" category so it always renders last.
 */
export function isOtherGamesCategory(
  cat: Pick<ProductCategory, "id" | "name">
): boolean {
  const id = cat.id.trim().toLowerCase();
  const name = cat.name.trim().toLowerCase();
  return (
    id === "other-games" ||
    id === "other" ||
    name === "other games" ||
    name === "other"
  );
}

/**
 * Identifies Subscription categories whose individual products (Netflix, Spotify, etc.)
 * should be displayed directly on the homepage rather than collapsed into a single card.
 */
export function isSubscriptionsCategory(
  cat: Pick<ProductCategory, "id" | "name" | "formPreset">
): boolean {
  if (cat.formPreset === "subscription") return true;
  const id = cat.id.trim().toLowerCase();
  const name = cat.name.trim().toLowerCase();
  return id.includes("subscription") || name.includes("subscription");
}

/**
 * Identifies Passes & Memberships categories so Weekly/Monthly/Level-Up passes
 * appear directly on the homepage for quick customer discovery.
 */
export function isPassesMembershipCategory(
  cat: Pick<ProductCategory, "id" | "name">
): boolean {
  const id = cat.id.trim().toLowerCase();
  const name = cat.name.trim().toLowerCase();
  return (
    id.includes("pass") ||
    id.includes("member") ||
    name.includes("pass") ||
    name.includes("member")
  );
}

/**
 * Orders categories consistently for both storefront and admin views:
 * 1. Pinned / featured categories (in admin-arranged order)
 * 2. Regular categories (in admin-arranged order)
 * 3. "Other Games" always pinned last
 */
export function sortCategoriesForDisplay(
  categories: ProductCategory[]
): ProductCategory[] {
  const pinned: ProductCategory[] = [];
  const regular: ProductCategory[] = [];
  const other: ProductCategory[] = [];

  for (const cat of categories) {
    if (isOtherGamesCategory(cat)) {
      other.push({ ...cat, featured: false });
    } else if (cat.featured) {
      pinned.push(cat);
    } else {
      regular.push(cat);
    }
  }

  return [...pinned, ...regular, ...other];
}

/**
 * Parses a schedule timestamp consistently.
 * Datetime-local values without an explicit offset are interpreted in Nepal Time (+05:45).
 */
export function parseScheduleTimestamp(raw?: string): number | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalized = hasExplicitZone ? trimmed : `${trimmed}:00+05:45`.replace(/:00:00\+05:45$/, ":00+05:45");
  const parsed = Date.parse(normalized);
  if (Number.isFinite(parsed)) return parsed;
  const fallback = Date.parse(trimmed);
  return Number.isFinite(fallback) ? fallback : null;
}

/**
 * Formats an ISO or datetime-local string into YYYY-MM-DDTHH:mm (Nepal Time +05:45)
 * for `<input type="datetime-local" />`.
 */
export function toDatetimeLocalValue(raw?: string): string {
  if (!raw || !raw.trim()) return "";
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const ms = parseScheduleTimestamp(trimmed);
  if (ms === null) return "";
  // Shift to Nepal Time (+05:45 = +345 mins)
  const npt = new Date(ms + 345 * 60 * 1000);
  const y = npt.getUTCFullYear();
  const m = String(npt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(npt.getUTCDate()).padStart(2, "0");
  const hh = String(npt.getUTCHours()).padStart(2, "0");
  const mm = String(npt.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

export function formatScheduleLabel(raw?: string): string {
  if (!raw || !raw.trim()) return "Always";
  const ms = parseScheduleTimestamp(raw);
  if (ms === null) return raw;
  const npt = new Date(ms + 345 * 60 * 1000);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const mon = months[npt.getUTCMonth()];
  const day = npt.getUTCDate();
  const hh = String(npt.getUTCHours()).padStart(2, "0");
  const mm = String(npt.getUTCMinutes()).padStart(2, "0");
  return `${mon} ${day}, ${hh}:${mm} NPT`;
}

export function getPromotionEffectiveStatus(
  promo: Promotion,
  nowMs: number | null
): PromotionEffectiveStatus {
  if (promo.status === "draft") return "draft";
  if (!promo.enabled || promo.status === "disabled") return "disabled";

  const startMs = parseScheduleTimestamp(promo.startDate);
  const endMs = parseScheduleTimestamp(promo.endDate);

  // During SSR / static prerender, nowMs is null until client hydration.
  // Never call Date.now() here (Next.js Cache Components forbids render-time clock reads).
  if (nowMs === null) {
    return startMs !== null || endMs !== null ? "scheduled" : "active";
  }

  if (endMs !== null && nowMs > endMs) {
    return "expired";
  }
  if (startMs !== null && nowMs < startMs) {
    return "scheduled";
  }
  return "active";
}

export interface ActivePromotionsGroup {
  fullBanners: Promotion[];
  fullBanner: Promotion | null;
  halfBanners: Promotion[];
  simplePromotions: Promotion[];
}

export function getActivePromotions(
  promotions: Promotion[],
  nowMs: number | null
): ActivePromotionsGroup {
  const active = promotions
    .filter((p) => getPromotionEffectiveStatus(p, nowMs) === "active")
    .sort((a, b) => {
      if (a.displayOrder !== b.displayOrder) {
        return a.displayOrder - b.displayOrder;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });

  const fullBanners = active.filter((p) => p.type === "full-banner");
  const fullBanner = fullBanners[0] || null;
  const halfBanners = active
    .filter((p) => p.type === "half-banner")
    .slice(0, 2);
  const simplePromotions = active.filter((p) => p.type === "simple");

  return { fullBanners, fullBanner, halfBanners, simplePromotions };
}

export interface PromotionStats {
  total: number;
  active: number;
  scheduled: number;
  draft: number;
  expired: number;
  disabled: number;
}

export function getPromotionStats(
  promotions: Promotion[],
  nowMs: number | null
): PromotionStats {
  const stats: PromotionStats = {
    total: promotions.length,
    active: 0,
    scheduled: 0,
    draft: 0,
    expired: 0,
    disabled: 0,
  };
  for (const promo of promotions) {
    const st = getPromotionEffectiveStatus(promo, nowMs);
    stats[st] += 1;
  }
  return stats;
}

export interface DynamicCheckoutFieldConfig {
  preset: Exclude<CheckoutFormPreset, "auto">;
  formHeading: string;
  primaryLabel: string;
  primaryPlaceholder: string;
  primaryHelper?: string;
  primaryInputMode: "numeric" | "text" | "email";
  primaryNumericOnly: boolean;
  primaryMinLen: number;
  primaryMaxLen: number;
  primaryErrorMsg: string;
  secondaryLabel: string;
  secondaryPlaceholder: string;
  secondaryRequired: boolean;
  secondaryErrorMsg?: string;
  qrRemarksHint: string;
}

/**
 * Resolves checkout form heading, identifier fields, and validation rules
 * dynamically for games (Free Fire, PUBG, MLBB), subscriptions, or custom categories.
 */
export function resolveCheckoutFieldConfig(
  categoryId: string,
  category?: ProductCategory,
  packageName?: string
): DynamicCheckoutFieldConfig {
  const explicit = category?.formPreset;
  const haystack = `${categoryId} ${category?.name || ""} ${packageName || ""}`.toLowerCase();

  let resolved: Exclude<CheckoutFormPreset, "auto"> = "generic";
  if (explicit && explicit !== "auto") {
    resolved = explicit;
  } else if (
    haystack.includes("subscription") ||
    haystack.includes("netflix") ||
    haystack.includes("spotify") ||
    haystack.includes("youtube") ||
    haystack.includes("canva") ||
    haystack.includes("prime") ||
    haystack.includes("ott") ||
    haystack.includes("chatgpt")
  ) {
    resolved = "subscription";
  } else if (
    haystack.includes("mobile-legend") ||
    haystack.includes("mobile legend") ||
    haystack.includes("mlbb")
  ) {
    resolved = "mlbb";
  } else if (haystack.includes("pubg") || haystack.includes("bgmi")) {
    resolved = "pubg";
  } else if (
    haystack.includes("free-fire") ||
    haystack.includes("free fire") ||
    haystack.includes("membership") ||
    haystack.includes("level-up") ||
    haystack.includes("diamond")
  ) {
    resolved = "free-fire";
  }

  switch (resolved) {
    case "free-fire":
      return {
        preset: "free-fire",
        formHeading: "Game & payment details",
        primaryLabel: "Free Fire Player ID",
        primaryPlaceholder: "e.g. 2849105732",
        primaryInputMode: "numeric",
        primaryNumericOnly: true,
        primaryMinLen: 6,
        primaryMaxLen: 15,
        primaryErrorMsg: "Enter a valid Free Fire Player ID (6 to 15 digits).",
        secondaryLabel: "In-Game Name (optional)",
        secondaryPlaceholder: "e.g. PRO_GAMER",
        secondaryRequired: false,
        qrRemarksHint: "Include your Player ID in remarks.",
      };

    case "pubg":
      return {
        preset: "pubg",
        formHeading: "Game & payment details",
        primaryLabel: "PUBG Character ID",
        primaryPlaceholder: "e.g. 5123456789",
        primaryInputMode: "numeric",
        primaryNumericOnly: true,
        primaryMinLen: 6,
        primaryMaxLen: 15,
        primaryErrorMsg: "Enter a valid PUBG Character ID (6 to 15 digits).",
        secondaryLabel: "Character Name (optional)",
        secondaryPlaceholder: "e.g. SniperNP",
        secondaryRequired: false,
        qrRemarksHint: "Include your PUBG Character ID in remarks.",
      };

    case "mlbb":
      return {
        preset: "mlbb",
        formHeading: "Game & payment details",
        primaryLabel: "MLBB User ID",
        primaryPlaceholder: "e.g. 123456789",
        primaryInputMode: "numeric",
        primaryNumericOnly: true,
        primaryMinLen: 5,
        primaryMaxLen: 15,
        primaryErrorMsg: "Enter a valid Mobile Legends User ID (digits only).",
        secondaryLabel: "Zone / Server ID",
        secondaryPlaceholder: "e.g. 2345",
        secondaryRequired: true,
        secondaryErrorMsg: "Enter your MLBB Zone / Server ID (in brackets next to your ID).",
        qrRemarksHint: "Include your MLBB User ID & Zone in remarks.",
      };

    case "subscription":
      return {
        preset: "subscription",
        formHeading: "Subscription & payment details",
        primaryLabel: "Account Email or Username",
        primaryPlaceholder: "e.g. you@gmail.com",
        primaryHelper: "Email or account username where the subscription should be activated.",
        primaryInputMode: "email",
        primaryNumericOnly: false,
        primaryMinLen: 3,
        primaryMaxLen: 120,
        primaryErrorMsg: "Enter the email address or username for this subscription.",
        secondaryLabel: "Plan / Profile Note (optional)",
        secondaryPlaceholder: "e.g. Renewal or new account",
        secondaryRequired: false,
        qrRemarksHint: "Include your account email or order ref in remarks.",
      };

    default:
      return {
        preset: "generic",
        formHeading: "Account & payment details",
        primaryLabel: "Account / Game ID",
        primaryPlaceholder: "Enter Player ID, email, or username",
        primaryInputMode: "text",
        primaryNumericOnly: false,
        primaryMinLen: 3,
        primaryMaxLen: 120,
        primaryErrorMsg: "Enter your Account or Game ID.",
        secondaryLabel: "Server / IGN / Note (optional)",
        secondaryPlaceholder: "Optional server, region, or username",
        secondaryRequired: false,
        qrRemarksHint: "Include your Account ID in remarks.",
      };
  }
}
