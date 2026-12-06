import type { MetadataRoute } from "next";
import { DEFAULT_CATEGORIES, DEFAULT_PACKAGES } from "@/lib/catalog";
import {
  resolveCategoryCoverImage,
  sortCategoriesForDisplay,
} from "@/lib/promotions";
import { absoluteUrl, getSiteOrigin } from "@/lib/seo";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { ProductCategory, TopUpPackage } from "@/lib/types";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = getSiteOrigin();
  const now = new Date();

  let categories: ProductCategory[] = DEFAULT_CATEGORIES;
  let packages: TopUpPackage[] = DEFAULT_PACKAGES;

  try {
    const [catsRes, pkgsRes] = await Promise.all([
      readCmsJsonFile<ProductCategory[]>("public/data/categories.json"),
      readCmsJsonFile<TopUpPackage[]>("public/data/catalog.json"),
    ]);
    if (Array.isArray(catsRes.data) && catsRes.data.length > 0) {
      categories = catsRes.data;
    }
    if (Array.isArray(pkgsRes.data) && pkgsRes.data.length > 0) {
      packages = pkgsRes.data;
    }
  } catch {
    // fall back to bundled defaults
  }

  const orderedCats = sortCategoriesForDisplay(categories);
  const categoryEntries: MetadataRoute.Sitemap = [];

  for (const cat of orderedCats) {
    const items = packages.filter((p) => p.category === cat.id);
    if (items.length === 0) continue;
    const coverImg = absoluteUrl(resolveCategoryCoverImage(cat, items));
    categoryEntries.push({
      url: `${origin}/games/${encodeURIComponent(cat.id)}`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.85,
      images: [coverImg],
    });
  }

  return [
    {
      url: `${origin}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
      images: [`${origin}/api/cms/og?v=2`, `${origin}/api/cms/icon?size=512`],
    },
    {
      url: `${origin}/games`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
      images: [`${origin}/api/cms/og?v=2`],
    },
    ...categoryEntries,
  ];
}
