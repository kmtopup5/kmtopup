import { NextResponse } from "next/server";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

export async function GET() {
  let brandName = "KM TopUp";
  try {
    const cfg = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    );
    if (cfg.data?.brandName?.trim()) {
      brandName = cfg.data.brandName.trim();
    }
  } catch {
    // fallback to default brand name
  }

  const shortBrand =
    brandName.length <= 10 ? `${brandName} Admin` : "KM Admin";

  const manifest = {
    id: "/ad-min/control?pwa=admin",
    name: `${brandName} — Admin Control`,
    short_name: shortBrand,
    description: `Admin control app for managing ${brandName} orders, products, promotions, and settings.`,
    start_url: "/ad-min/control?pwa=admin",
    scope: "/ad-min/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0f1c",
    theme_color: "#0b0f1c",
    launch_handler: {
      client_mode: "focus-existing",
    },
    icons: [
      {
        src: "/api/cms/icon?size=192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/cms/icon?size=512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/cms/icon?size=512&maskable=1",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };

  return new NextResponse(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/manifest+json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
