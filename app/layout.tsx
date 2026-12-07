import type { Metadata, Viewport } from "next";
import {
  Geist,
  Geist_Mono,
  Outfit,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import { StoreProvider } from "@/components/StoreProvider";
import { StorefrontInspectGuard } from "@/components/StorefrontInspectGuard";
import { DEFAULT_THEME } from "@/lib/catalog";
import { getSiteOrigin } from "@/lib/seo";
import { getCachedCmsBundle } from "@/lib/serverCmsCache";
import type { ThemeFont } from "@/lib/types";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
  preload: false,
});

const FONT_VAR_MAP: Record<ThemeFont, string> = {
  geist: "var(--font-geist-sans)",
  outfit: "var(--font-outfit)",
  jakarta: "var(--font-jakarta)",
  space: "var(--font-space)",
};

export const viewport: Viewport = {
  themeColor: "#0c1220",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: {
    default: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
    template: "%s | KM TOPUP",
  },
  description:
    "Direct Free Fire diamonds, Weekly & Monthly memberships, Level-Up Pass, PUBG Mobile UC, Mobile Legends diamonds, Valorant VP, UniPin vouchers, and digital subscriptions in Nepal (NPR) with fast Fonepay QR verification.",
  keywords: [
    "KM TopUp",
    "KMTopup Nepal",
    "Free Fire Diamonds Nepal",
    "Free Fire Top Up Nepal",
    "Weekly Membership Nepal",
    "Monthly Membership Nepal",
    "Level Up Pass Nepal",
    "PUBG Mobile UC Nepal",
    "Mobile Legends Diamonds Nepal",
    "Valorant VP Nepal",
    "UniPin Gift Card Nepal",
    "Fonepay Game Top Up",
    "eSewa Khalti Top Up",
  ],
  applicationName: "KM TOPUP",
  verification: {
    google: "vkYjwpWOLL9Km-KSh4TgHMD85w9qazzGOvXLI770hIU",
  },
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_NP",
    url: "/",
    siteName: "KM TOPUP",
    title: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
    description:
      "Fast game currency, passes, memberships & digital subscriptions in NPR via Fonepay QR, eSewa & Khalti.",
    images: [
      {
        url: "/api/cms/og?v=2",
        width: 1200,
        height: 630,
        alt: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "KM TOPUP — Game Top-Up & Digital Currency in Nepal (NPR)",
    description:
      "Direct Free Fire diamonds, memberships, PUBG UC, MLBB diamonds & subscriptions in NPR.",
    images: ["/api/cms/og?v=2"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "KM TopUp",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/icon-144.png", sizes: "144x144", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const cmsBundle = await getCachedCmsBundle();
  const theme = cmsBundle.settings.theme || DEFAULT_THEME;
  const activeFontVar = FONT_VAR_MAP[theme.font] || FONT_VAR_MAP.geist;

  return (
    <html
      lang="en"
      data-theme={theme.mode}
      data-radius={theme.radius}
      data-density={theme.density}
      style={
        {
          "--accent": theme.accent,
          "--font-active": activeFontVar,
        } as React.CSSProperties
      }
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} ${jakarta.variable} ${spaceGrotesk.variable} ${theme.mode !== "light" ? "dark " : ""}h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)] selection:bg-[var(--accent)]/30 selection:text-[var(--text-primary)]">
        <StorefrontInspectGuard />
        <StoreProvider initialData={cmsBundle}>{children}</StoreProvider>
      </body>
    </html>
  );
}
