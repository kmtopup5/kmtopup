import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
    optimizePackageImports: ["@phosphor-icons/react", "@gravity-ui/icons"],
  },
  images: {
    unoptimized: true,
  },
  outputFileTracingExcludes: {
    "/*": [
      "./node_modules/@img/sharp-wasm32/**/*",
    ],
    "/api/cms/icon": [
      "./public/images/products/**/*",
      "./public/images/promos/**/*",
      "./public/images/categories/**/*",
      "./public/images/social/**/*",
    ],
    "/api/cms/og": [
      "./public/images/products/**/*",
      "./public/images/categories/**/*",
      "./public/images/social/**/*",
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
    ];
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
