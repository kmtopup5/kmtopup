import { Suspense } from "react";
import { JsonLd } from "@/components/JsonLd";
import { NotFoundView } from "@/components/NotFoundView";
import { Storefront } from "@/components/Storefront";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKAGES,
  DEFAULT_SETTINGS,
  DEFAULT_THEME,
} from "@/lib/catalog";
import { DEFAULT_PROMOTIONS } from "@/lib/promotions";
import {
  buildFaqSchema,
  buildHomeCatalogSchema,
  buildHomeWebPageSchema,
  buildOrganizationSchema,
  buildWebSiteSchema,
} from "@/lib/seo";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type {
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  StoreSettings,
  TopUpPackage,
} from "@/lib/types";

async function StorefrontGate() {
  let config: StoreSettings = DEFAULT_SETTINGS;
  let categories: ProductCategory[] = DEFAULT_CATEGORIES;
  let packages: TopUpPackage[] = DEFAULT_PACKAGES;
  let promotions: Promotion[] = DEFAULT_PROMOTIONS;

  try {
    const [cfgRes, catsRes, pkgsRes, promosRes] = await Promise.all([
      readCmsJsonFile<Partial<PublicStoreConfig>>(
        "public/data/store-config.json"
      ),
      readCmsJsonFile<ProductCategory[]>("public/data/categories.json"),
      readCmsJsonFile<TopUpPackage[]>("public/data/catalog.json"),
      readCmsJsonFile<Promotion[]>("public/data/promotions.json"),
    ]);

    if (cfgRes.data) {
      config = {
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

  if (config.siteKillSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  const schemas = [
    buildOrganizationSchema(config),
    buildWebSiteSchema(config),
    buildHomeWebPageSchema(config),
    buildHomeCatalogSchema(packages, categories, config),
    buildFaqSchema(),
  ];

  return (
    <>
      {schemas.map((schema, idx) => (
        <JsonLd key={idx} data={schema} />
      ))}
      <Storefront
        initialPackages={packages}
        initialCategories={categories}
        initialPromotions={promotions}
        initialSettings={config}
      />
    </>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}
    >
      <StorefrontGate />
    </Suspense>
  );
}
