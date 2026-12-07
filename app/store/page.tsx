import type { Metadata } from "next";
import { NotFoundView } from "@/components/NotFoundView";
import { Storefront } from "@/components/Storefront";
import { getCachedCmsBundle } from "@/lib/serverCmsCache";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default async function StoreAppPage() {
  const { settings } = await getCachedCmsBundle();

  if (settings.siteKillSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  return <Storefront />;
}
