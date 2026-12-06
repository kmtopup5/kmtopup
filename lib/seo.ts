import { resolveCategoryCoverImage, sortCategoriesForDisplay } from "@/lib/promotions";
import type {
  ProductCategory,
  PublicStoreConfig,
  TopUpPackage,
} from "@/lib/types";

export const CANONICAL_SITE_URL = "https://kmtopup.net";

export function getSiteOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    try {
      const parsed = new URL(
        /^https?:\/\//i.test(explicit) ? explicit : `https://${explicit}`
      );
      return parsed.origin;
    } catch {
      // fall through to official domain
    }
  }
  return CANONICAL_SITE_URL;
}

export function absoluteUrl(pathOrUrl: string): string {
  const origin = getSiteOrigin();
  const trimmed = pathOrUrl.trim();
  if (!trimmed) return origin;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${origin}${trimmed.startsWith("/") ? trimmed : `/${trimmed}`}`;
}

export const STORE_FAQ_ITEMS = [
  {
    q: "How long does top-up delivery take?",
    a: "Most diamond, UC, VP, and pass orders are verified and credited within 5–10 minutes during active support hours. Subscriptions typically activate within 10–20 minutes.",
  },
  {
    q: "How do Weekly, Monthly & Level-Up Passes work?",
    a: "Weekly and Monthly Memberships credit initial diamonds immediately plus daily claimable diamonds in-game. Level-Up Pass unlocks milestone diamonds as your account reaches each level (one-time per account).",
  },
  {
    q: "What if I enter the wrong Player ID?",
    a: "Please double-check your Player UID / Character ID before submitting. Once diamonds or passes are credited to an entered ID, top-ups cannot be reversed or refunded.",
  },
  {
    q: "How can I check my order status?",
    a: "Use your Order ID (e.g. KMT-...) in the Track Order section anytime. Your device also saves your recent orders and status notifications automatically.",
  },
] as const;

function isSpecificSocialProfile(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    // Exclude bare generic domains like "https://facebook.com/" or "https://youtube.com"
    const path = parsed.pathname.replace(/^\/+|\/+$/g, "");
    return path.length >= 2;
  } catch {
    return false;
  }
}

export function extractRealSocialProfiles(
  config?: Partial<PublicStoreConfig> | null
): string[] {
  if (!config) return [];
  const candidates = new Set<string>();

  if (Array.isArray(config.socialLinks)) {
    for (const item of config.socialLinks) {
      if (item.url && isSpecificSocialProfile(item.url.trim())) {
        candidates.add(item.url.trim());
      }
    }
  }

  const tg = config.telegramHandle?.trim();
  if (tg && tg !== "@") {
    const tgUrl = /^https?:\/\//i.test(tg)
      ? tg
      : `https://t.me/${tg.replace(/^@+/, "")}`;
    if (isSpecificSocialProfile(tgUrl)) candidates.add(tgUrl);
  }

  for (const raw of [
    config.facebookUrl,
    config.instagramUrl,
    config.tiktokUrl,
    config.youtubeUrl,
  ]) {
    if (raw && isSpecificSocialProfile(raw.trim())) {
      candidates.add(raw.trim());
    }
  }

  return Array.from(candidates);
}

export function buildCategorySeoSummary(
  category: ProductCategory,
  items: TopUpPackage[],
  brandName = "KM TOPUP"
): {
  title: string;
  description: string;
  minPrice: number | null;
  maxPrice: number | null;
} {
  const cleanName = category.name.trim().replace(/\s+/g, " ");
  const inStock = items.filter((p) => p.inStock);
  const priced = inStock.length > 0 ? inStock : items;
  const minPrice =
    priced.length > 0 ? Math.min(...priced.map((p) => p.priceNpr)) : null;
  const maxPrice =
    priced.length > 0 ? Math.max(...priced.map((p) => p.priceNpr)) : null;

  const title =
    minPrice !== null
      ? `${cleanName} Top-Up in Nepal (From NPR ${minPrice.toLocaleString("en-NP")})`
      : `${cleanName} Top-Up in Nepal (NPR)`;

  const pricePhrase =
    minPrice !== null && maxPrice !== null
      ? minPrice === maxPrice
        ? `priced at NPR ${minPrice.toLocaleString("en-NP")}`
        : `from NPR ${minPrice.toLocaleString("en-NP")} to NPR ${maxPrice.toLocaleString("en-NP")}`
      : "in Nepali Rupees (NPR)";

  const description = `Buy ${cleanName} in Nepal on ${brandName} — ${items.length} ${
    items.length === 1 ? "package" : "packages"
  } available ${pricePhrase}. Pay securely via Fonepay QR, eSewa, Khalti, or Nepal mobile banking with fast UID verification.`;

  return { title, description, minPrice, maxPrice };
}

export function buildOrganizationSchema(
  config?: Partial<PublicStoreConfig> | null
) {
  const origin = getSiteOrigin();
  const brandName = config?.brandName?.trim() || "KM TOPUP";
  const logo = absoluteUrl(config?.logoUrl?.trim() || "/api/cms/icon?size=512");
  const phone = config?.phoneNumber?.trim();
  const email = config?.orderGmail?.trim();
  const sameAs = extractRealSocialProfiles(config);

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: brandName,
    url: `${origin}/`,
    logo: {
      "@type": "ImageObject",
      url: logo,
    },
    description:
      config?.heroSubtitle?.trim() ||
      "Direct game currency, passes, and digital subscriptions in Nepal (NPR) with Fonepay QR verification.",
    areaServed: {
      "@type": "Country",
      name: "Nepal",
    },
    ...(phone
      ? {
          contactPoint: [
            {
              "@type": "ContactPoint",
              telephone: phone,
              contactType: "customer support",
              areaServed: "NP",
              availableLanguage: ["en", "ne"],
              ...(config?.supportHours?.trim()
                ? { hoursAvailable: config.supportHours.trim() }
                : {}),
            },
          ],
        }
      : {}),
    ...(email && email.includes("@") ? { email } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildWebSiteSchema(config?: Partial<PublicStoreConfig> | null) {
  const origin = getSiteOrigin();
  const brandName = config?.brandName?.trim() || "KM TOPUP";

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    name: brandName,
    url: `${origin}/`,
    inLanguage: "en-NP",
    publisher: {
      "@id": `${origin}/#organization`,
    },
  };
}

export function buildHomeWebPageSchema(
  config?: Partial<PublicStoreConfig> | null
) {
  const origin = getSiteOrigin();
  const brandName = config?.brandName?.trim() || "KM TOPUP";
  const description =
    config?.heroSubtitle?.trim() ||
    "Direct Free Fire diamonds, Weekly & Monthly memberships, Level-Up Pass, PUBG Mobile UC, Mobile Legends diamonds, Valorant VP, and digital subscriptions in Nepal (NPR) via Fonepay QR.";

  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${origin}/#webpage`,
    url: `${origin}/`,
    name: `${brandName} — Game Top-Up & Digital Currency in Nepal (NPR)`,
    description,
    inLanguage: "en-NP",
    isPartOf: {
      "@id": `${origin}/#website`,
    },
    about: {
      "@id": `${origin}/#organization`,
    },
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: `${origin}/api/cms/og?v=2`,
    },
  };
}

export function buildFaqSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: STORE_FAQ_ITEMS.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  };
}

function cleanProductName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function buildHomeCatalogSchema(
  packages: TopUpPackage[],
  categories: ProductCategory[],
  config?: Partial<PublicStoreConfig> | null
) {
  const origin = getSiteOrigin();
  const brandName = config?.brandName?.trim() || "KM TOPUP";
  const orderedCats = sortCategoriesForDisplay(categories);

  const itemListElement = orderedCats
    .map((cat) => {
      const items = packages.filter((p) => p.category === cat.id);
      if (items.length === 0) return null;
      const cleanCatName = cat.name.trim().replace(/\s+/g, " ");
      const cover = absoluteUrl(resolveCategoryCoverImage(cat, items));
      const inStock = items.filter((p) => p.inStock);
      const priced = inStock.length > 0 ? inStock : items;
      const lowPrice = Math.min(...priced.map((p) => p.priceNpr));
      const highPrice = Math.max(...priced.map((p) => p.priceNpr));
      const catUrl = `${origin}/games/${encodeURIComponent(cat.id)}`;

      return {
        "@type": "Product",
        name: cleanCatName,
        url: catUrl,
        image: cover,
        category: cleanCatName,
        brand: {
          "@type": "Brand",
          name: brandName,
        },
        description: `${cleanCatName} top-up packages in Nepal (${items.length} options) with Fonepay QR, eSewa, and Khalti verification.`,
        offers: {
          "@type": "AggregateOffer",
          url: catUrl,
          priceCurrency: "NPR",
          lowPrice,
          highPrice,
          offerCount: items.length,
          availability:
            inStock.length > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          seller: {
            "@id": `${origin}/#organization`,
          },
        },
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${origin}/#catalog`,
    name: `${brandName} Game Top-Up & Digital Subscription Categories`,
    numberOfItems: itemListElement.length,
    itemListElement: itemListElement.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: product.url,
      item: product,
    })),
  };
}

export function buildCategoryPageSchemas(
  category: ProductCategory,
  items: TopUpPackage[],
  config?: Partial<PublicStoreConfig> | null
) {
  const origin = getSiteOrigin();
  const brandName = config?.brandName?.trim() || "KM TOPUP";
  const cleanCatName = category.name.trim().replace(/\s+/g, " ");
  const pageUrl = `${origin}/games/${encodeURIComponent(category.id)}`;
  const summary = buildCategorySeoSummary(category, items, brandName);
  const coverImage = absoluteUrl(resolveCategoryCoverImage(category, items));

  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: brandName,
        item: `${origin}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: cleanCatName,
        item: pageUrl,
      },
    ],
  };

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${cleanCatName} Packages — ${brandName}`,
    url: pageUrl,
    numberOfItems: items.length,
    itemListElement: items.map((pkg, idx) => {
      const pkgName = cleanProductName(pkg.name);
      const imgUrl = absoluteUrl(
        pkg.image && pkg.image.trim() !== "/images/default.jpg"
          ? pkg.image
          : coverImage
      );
      return {
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Product",
          name: `${cleanCatName} — ${pkgName}`,
          sku: pkg.id,
          image: imgUrl,
          category: cleanCatName,
          description: `${pkgName} for ${cleanCatName} in Nepal. Estimated delivery: ${pkg.deliveryTime}.`,
          brand: {
            "@type": "Brand",
            name: brandName,
          },
          offers: {
            "@type": "Offer",
            url: pageUrl,
            priceCurrency: "NPR",
            price: pkg.priceNpr,
            availability: pkg.inStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
            seller: {
              "@id": `${origin}/#organization`,
            },
          },
        },
      };
    }),
  };

  const collectionPage = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: summary.title,
    description: summary.description,
    inLanguage: "en-NP",
    isPartOf: {
      "@id": `${origin}/#website`,
    },
    primaryImageOfPage: {
      "@type": "ImageObject",
      url: coverImage,
    },
  };

  return [breadcrumb, collectionPage, itemList];
}
