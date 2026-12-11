import { cacheLife, cacheTag } from "next/cache";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
} from "./catalog";
import { DEFAULT_PROMOTIONS } from "./promotions";
import { readCmsJsonFile } from "./serverGithub";
import type {
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  StoreSettings,
  TopUpPackage,
} from "./types";

export interface CachedCmsBundle {
  settings: StoreSettings;
  categories: ProductCategory[];
  packages: TopUpPackage[];
  promotions: Promotion[];
}

export async function getCachedCmsBundle(): Promise<CachedCmsBundle> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 3600, expire: 86400 });
  cacheTag("cms-data");

  let settings: StoreSettings = DEFAULT_SETTINGS;
  let categories: ProductCategory[] = DEFAULT_CATEGORIES;
  let packages: TopUpPackage[] = DEFAULT_PACKAGES;
  let promotions: Promotion[] = DEFAULT_PROMOTIONS;

  try {
    const [cfgRes, catsRes, pkgsRes, promosRes] = await Promise.all([
      readCmsJsonFile<Partial<PublicStoreConfig>>(
        "public/data/store-config.json",
        { useDefaultFetchCache: true }
      ),
      readCmsJsonFile<ProductCategory[]>("public/data/categories.json", {
        useDefaultFetchCache: true,
      }),
      readCmsJsonFile<TopUpPackage[]>("public/data/catalog.json", {
        useDefaultFetchCache: true,
      }),
      readCmsJsonFile<Promotion[]>("public/data/promotions.json", {
        useDefaultFetchCache: true,
      }),
    ]);

    if (cfgRes.data) {
      settings = {
        ...DEFAULT_SETTINGS,
        ...cfgRes.data,
        theme: {
          ...DEFAULT_THEME,
          ...(cfgRes.data.theme || {}),
        },
      };
    }
    if (Array.isArray(catsRes.data) && catsRes.data.length > 0) {
      categories = catsRes.data;
    }
    if (Array.isArray(pkgsRes.data) && pkgsRes.data.length > 0) {
      packages = pkgsRes.data;
    }
    if (Array.isArray(promosRes.data)) {
      promotions = promosRes.data;
    }
  } catch {
    // fallback to bundled defaults if CMS read fails
  }

  return { settings, categories, packages, promotions };
}
