import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/favicon.ico",
        destination: "/api/cms/icon?size=48&format=ico",
      },
      {
        source: "/icon-48.png",
        destination: "/api/cms/icon?size=48",
      },
      {
        source: "/icon-96.png",
        destination: "/api/cms/icon?size=96",
      },
      {
        source: "/icon-144.png",
        destination: "/api/cms/icon?size=144",
      },
      {
        source: "/icon-192.png",
        destination: "/api/cms/icon?size=192",
      },
      {
        source: "/icon-512.png",
        destination: "/api/cms/icon?size=512",
      },
      {
        source: "/apple-touch-icon.png",
        destination: "/api/cms/icon?size=180",
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
