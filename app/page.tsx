import { JsonLd } from "@/components/JsonLd";
import { NotFoundView } from "@/components/NotFoundView";
import { Storefront } from "@/components/Storefront";
import {
  buildFaqSchema,
  buildHomeCatalogSchema,
  buildHomeWebPageSchema,
  buildOrganizationSchema,
  buildWebSiteSchema,
} from "@/lib/seo";
import { getCachedCmsBundle } from "@/lib/serverCmsCache";

export default async function HomePage() {
  const { settings: config, categories, packages } = await getCachedCmsBundle();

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
      <Storefront />
    </>
  );
}
