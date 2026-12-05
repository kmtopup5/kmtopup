import { Suspense } from "react";
import type { Metadata } from "next";
import { NotFoundView } from "@/components/NotFoundView";
import { Storefront } from "@/components/Storefront";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
  robots: {
    index: false,
    follow: true,
  },
};

async function StoreAppGate() {
  let killSwitch = false;
  try {
    const cfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    );
    killSwitch = Boolean(cfg.data?.siteKillSwitch);
  } catch {
    // fallback to normal storefront if config cannot be read
  }

  if (killSwitch) {
    return <NotFoundView isKillSwitch />;
  }

  return <Storefront />;
}

export default function StoreAppPage() {
  return (
    <Suspense
      fallback={<div className="min-h-screen bg-[var(--bg-page)]" />}
    >
      <StoreAppGate />
    </Suspense>
  );
}
