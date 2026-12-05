export type PackageCategory = string;

export type CheckoutFormPreset =
  | "auto"
  | "free-fire"
  | "pubg"
  | "mlbb"
  | "subscription"
  | "generic";

export interface ProductCategory {
  id: string;
  name: string;
  formPreset?: CheckoutFormPreset;
  featured?: boolean;
  /** Game cover artwork shown on storefront game cards and checkout header */
  image?: string;
  /** Default currency / pack icon shown on currency tiles inside this game */
  currencyImage?: string;
}

export type PromotionType = "full-banner" | "half-banner" | "simple";
export type PromotionPreset =
  | "membership"
  | "diamond-topup"
  | "level-up"
  | "evo-pass";
export type PromotionTextSize = "sm" | "md" | "lg" | "xl";
export type PromotionTextFont =
  | "default"
  | "outfit"
  | "jakarta"
  | "space"
  | "mono"
  | "serif";
export type PromotionImagePosition =
  | "center"
  | "top"
  | "bottom"
  | "left"
  | "right";
export type PromotionIcon =
  | "none"
  | "tag"
  | "fire"
  | "sparkle"
  | "gift"
  | "lightning"
  | "megaphone";
export type PromotionStoredStatus = "draft" | "published" | "disabled";
export type PromotionEffectiveStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "expired"
  | "disabled";

export interface PromotionTableRow {
  label: string;
  sublabel?: string;
  value: string;
}

export interface PromotionCardItem {
  top: string;
  main: string;
  sub?: string;
}

export interface PromotionProContent {
  accentColor?: string;
  footerNote?: string;
  tableHeader?: string;
  tableRows?: PromotionTableRow[];
  highlightTags?: string[];
  tierItems?: PromotionCardItem[];
  tierTotalText?: string;
  cardItems?: PromotionCardItem[];
}

export interface Promotion {
  id: string;
  type: PromotionType;
  preset?: PromotionPreset;
  proContent?: PromotionProContent;
  targetCategory?: string;
  title: string;
  description: string;
  textSize?: PromotionTextSize;
  textFont?: PromotionTextFont;
  desktopImage?: string;
  mobileImage?: string;
  imagePosition?: PromotionImagePosition;
  badgeLabel?: string;
  icon?: PromotionIcon;
  ctaLabel?: string;
  ctaUrl?: string;
  displayOrder: number;
  startDate?: string;
  endDate?: string;
  status: PromotionStoredStatus;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ThemeMode =
  | "navy"
  | "dark"
  | "midnight"
  | "slate"
  | "carbon"
  | "forest"
  | "light";
export type ThemeFont = "geist" | "outfit" | "jakarta" | "space";
export type ThemeRadius = "sharp" | "balanced" | "soft";
export type ThemeDensity = "compact" | "comfortable";
export type HomepageLayout =
  | "topup-grid"
  | "classic"
  | "showcase"
  | "catalog"
  | "minimal"
  | "app";

export interface ThemeSettings {
  mode: ThemeMode;
  accent: string;
  font: ThemeFont;
  radius: ThemeRadius;
  density: ThemeDensity;
  homepageLayout: HomepageLayout;
  mobileAppMode: boolean;
}

export type PaymentMethod = "fonepay_qr";

export type OrderStatus = "pending" | "processing" | "completed" | "rejected";

export type GmailDeliveryStatus =
  | "sending"
  | "sent"
  | "not_configured"
  | "failed";

export type TeamRole = "owner" | "admin" | "staff";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
}

export interface SafeTeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  createdAt: string;
}

export interface ServerCmsStatus {
  configured: boolean;
  missingVars?: string[];
  repoHint: string | null;
  branch: string;
}

export interface TopUpPackage {
  id: string;
  name: string;
  diamonds: number;
  category: PackageCategory;
  priceNpr: number;
  deliveryTime: string;
  inStock: boolean;
  image: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  packageId: string;
  packageName: string;
  quantity?: number;
  category: PackageCategory;
  playerUid: string;
  playerIgn?: string;
  identifierLabel?: string;
  customerName: string;
  whatsapp: string;
  paymentMethod: PaymentMethod;
  amountNpr: number;
  transactionRef: string;
  screenshotFileName: string;
  gmailDeliveryStatus: GmailDeliveryStatus;
  gmailRecipient?: string;
  status: OrderStatus;
  statusNote?: string;
  createdAt: string;
  updatedAt: string;
  statusHistory: OrderStatusEvent[];
  isCustomerOwned?: boolean;
}

export interface CustomerNotification {
  id: string;
  orderId: string;
  status: OrderStatus;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export type SocialPlatform =
  | "tiktok"
  | "facebook"
  | "instagram"
  | "youtube"
  | "telegram"
  | "whatsapp"
  | "messenger"
  | "viber"
  | "discord"
  | "twitter"
  | "snapchat"
  | "threads"
  | "reddit"
  | "linkedin"
  | "twitch"
  | "pinterest"
  | "website";

export interface SocialLinkItem {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  iconUrl?: string;
}

export interface StorefrontOrderItem {
  id: string;
  customerInitial: string;
  packageName: string;
  amountNpr: number;
  timeLabel: string;
}

export interface StoreSettings {
  brandName: string;
  logoUrl?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  heroPrimaryCta?: string;
  heroSecondaryCta?: string;
  heroImageUrl?: string;
  supportHeadline?: string;
  supportSubtext?: string;
  footerTagline?: string;
  fonepayQrUrl: string;
  fonepayMerchantName: string;
  fonepayMerchantHint: string;
  phoneNumber: string;
  whatsappNumber: string;
  telegramHandle: string;
  facebookUrl: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  youtubeUrl: string;
  socialLinks?: SocialLinkItem[];
  storefrontLatestOrders?: StorefrontOrderItem[];
  autoAddCompletedOrders?: boolean;
  supportHours: string;
  orderGmail: string;
  optionalEmails: string;
  siteKillSwitch?: boolean;
  theme: ThemeSettings;
}

export type PublicStoreConfig = StoreSettings;
