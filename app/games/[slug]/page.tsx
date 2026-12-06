import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CategoryPageClient } from "@/components/CategoryPageClient";
import { JsonLd } from "@/components/JsonLd";
import { NotFoundView } from "@/components/NotFoundView";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
} from "@/lib/catalog";
import {
  resolveCategoryCoverImage,
  sortCategoriesForDisplay,
} from "@/lib/promotions";
import {
  absoluteUrl,
  buildCategoryPageSchemas,
  buildCategorySeoSummary,
  findCategoryBySlug,
  getSiteOrigin,
} from "@/lib/seo";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type {
  ProductCategory,
  PublicStoreConfig,
  TopUpPackage,
} from "@/lib/types";

async function loadLiveCatalogData() {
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
    // use bundled defaults
  }

  return { categories, packages, config };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const { categories, packages, config } = await loadLiveCatalogData();

  if (config.siteKillSwitch) {
    return {
      title: "Page Not Found",
      robots: { index: false, follow: false },
    };
  }

  const matched = findCategoryBySlug(categories, decodedSlug);
  const category = matched?.category;
  const items = category
    ? packages.filter((p) => p.category === category.id)
    : [];

  if (!category || items.length === 0) {
    return {
      title: "Game Not Found",
      robots: { index: false, follow: false },
    };
  }

  const brandName = config.brandName?.trim() || "KM TOPUP";
  const summary = buildCategorySeoSummary(category, items, brandName);
  const coverUrl = absoluteUrl(resolveCategoryCoverImage(category, items));
  const canonicalPath = `/games/${encodeURIComponent(category.id)}`;
  const origin = getSiteOrigin();

  return {
    title: summary.title,
    description: summary.description,
    alternates: {
      canonical: `${origin}${canonicalPath}`,
    },
    openGraph: {
      type: "website",
      locale: "en_NP",
      url: `${origin}${canonicalPath}`,
      siteName: brandName,
      title: `${summary.title} | ${brandName}`,
      description: summary.description,
      images: [
        {
          url: coverUrl,
          alt: `${category.name.trim()} top-up in Nepal — ${brandName}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${summary.title} | ${brandName}`,
      description: summary.description,
      images: [coverUrl],
    },
  };
}

async function CategoryGate({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const { categories, packages, config } = await loadLiveCatalogData();

  if (config.siteKillSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  const matched = findCategoryBySlug(categories, decodedSlug);
  if (matched && !matched.isExact) {
    permanentRedirect(`/games/${encodeURIComponent(matched.category.id)}`);
  }

  const category = matched?.category;
  const items = category
    ? packages.filter((p) => p.category === category.id)
    : [];

  if (!category || items.length === 0) {
    notFound();
  }

  const coverImage = resolveCategoryCoverImage(category, items);
  const orderedOthers = sortCategoriesForDisplay(categories)
    .filter((c) => c.id !== category.id)
    .map((c) => {
      const catItems = packages.filter((p) => p.category === c.id);
      if (catItems.length === 0) return null;
      return {
        id: c.id,
        name: c.name.trim().replace(/\s+/g, " "),
        count: catItems.length,
        minPrice: Math.min(...catItems.map((p) => p.priceNpr)),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  const schemas = buildCategoryPageSchemas(category, items, config);

  return (
    <>
      {schemas.map((schema, idx) => (
        <JsonLd key={idx} data={schema} />
      ))}
      <CategoryPageClient
        category={category}
        items={items}
        otherCategories={orderedOthers}
        coverImage={coverImage}
        config={config}
      />
    </>
  );
}

export default function GameCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}
    >
      <CategoryGate params={params} />
    </Suspense>
  );
}
