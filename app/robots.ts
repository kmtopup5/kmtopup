import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/seo";

const PUBLIC_ALLOW = [
  "/",
  "/games/",
  "/api/cms/icon",
  "/api/cms/og",
  "/api/cms/media",
];

const PRIVATE_DISALLOW = [
  "/ad-min",
  "/store",
  "/api/auth",
  "/api/team",
  "/api/orders",
  "/api/cms/data",
  "/api/cms/publish",
  "/api/cms/admin-manifest",
];

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  return {
    rules: [
      {
        userAgent: "Googlebot",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: "Googlebot-Image",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: "Bingbot",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        // ChatGPT Search discovery crawler (kept separate from GPTBot training)
        userAgent: "OAI-SearchBot",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: "PerplexityBot",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: "ClaudeBot",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        // Do not automatically enable model-training crawler alongside search crawlers
        userAgent: "GPTBot",
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
