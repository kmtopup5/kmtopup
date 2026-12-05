import type { MetadataRoute } from "next";

function getSiteOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prod) return `https://${prod.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return "https://kmtopup.vercel.app";
}

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin();
  return [
    {
      url: `${origin}/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
      images: [`${origin}/api/cms/og?v=2`, `${origin}/api/cms/icon?size=512`],
    },
  ];
}
