import type {
  ProductCategory,
  Promotion,
  PublicStoreConfig,
  TopUpPackage,
} from "./types";

export interface CmsMediaOptions {
  width?: number;
  quality?: number;
}

/**
 * Resolves CMS-uploaded and local /images/ paths through /api/cms/media so newly
 * uploaded images display immediately from GitHub and are resized/compressed to WebP
 * with long CDN/browser cache lifetimes.
 */
export function resolveCmsMediaUrl(
  src: string | undefined | null,
  options?: CmsMediaOptions
): string {
  const target = src && src.trim() ? src.trim() : "/images/default.jpg";
  if (
    target.startsWith("data:") ||
    target.startsWith("http://") ||
    target.startsWith("https://") ||
    target.startsWith("/api/")
  ) {
    return target;
  }

  const wantsResize = Boolean(options?.width || options?.quality);
  const isDynamicCmsAsset =
    target.startsWith("/images/products/") ||
    target.startsWith("/images/promos/") ||
    target.startsWith("/images/categories/") ||
    target.startsWith("/images/social/") ||
    target.startsWith("/images/fonepay-qr.") ||
    target.startsWith("/images/brand-logo.") ||
    target.startsWith("/images/hero-banner.");

  if (
    target.startsWith("/images/") &&
    !target.endsWith(".svg") &&
    (isDynamicCmsAsset || wantsResize)
  ) {
    const params = new URLSearchParams({ path: target });
    if (options?.width) params.set("w", String(options.width));
    if (options?.quality) params.set("q", String(options.quality));
    return `/api/cms/media?${params.toString()}`;
  }
  return target;
}

export interface WebPConversionResult {
  dataUrl: string;
  base64: string;
  blob: Blob;
  file: File;
  width: number;
  height: number;
}

/**
 * Converts any uploaded image file into an optimized WebP image in the browser.
 */
export function convertImageToWebP(
  file: File,
  maxDimension = 640,
  quality = 0.88
): Promise<WebPConversionResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/webp", quality);
        const base64 = dataUrl.split(",")[1] || "";

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("WebP encoding failed in this browser."));
              return;
            }
            const cleanBase =
              file.name
                .replace(/\.[^.]+$/, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "") || "image";
            const webpFile = new File([blob], `${cleanBase}.webp`, {
              type: "image/webp",
            });
            resolve({
              dataUrl,
              base64,
              blob,
              file: webpFile,
              width,
              height,
            });
          },
          "image/webp",
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Converts a customer payment screenshot into a compact JPEG (.jpg) file
 * so FormSubmit's file-upload validator and Gmail inline previews work on every device.
 */
export function convertImageToJpeg(
  file: File,
  maxDimension = 1280,
  quality = 0.86
): Promise<WebPConversionResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas context unavailable."));
          return;
        }
        // White fill prevents black backgrounds when converting transparent PNG screenshots
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const base64 = dataUrl.split(",")[1] || "";

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("JPEG encoding failed in this browser."));
              return;
            }
            const cleanBase =
              file.name
                .replace(/\.[^.]+$/, "")
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-|-$/g, "") || "receipt";
            const jpgFile = new File([blob], `${cleanBase}.jpg`, {
              type: "image/jpeg",
            });
            resolve({
              dataUrl,
              base64,
              blob,
              file: jpgFile,
              width,
              height,
            });
          },
          "image/jpeg",
          quality
        );
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Sends batched local changes to the authenticated server sync endpoint
 * (/api/cms/publish). Supports keepalive for reliable flush when closing the site.
 */
export async function syncStoreViaServerApi(
  packages: TopUpPackage[],
  categories: ProductCategory[],
  publicConfig: PublicStoreConfig,
  promotions: Promotion[],
  options?: { keepalive?: boolean }
): Promise<{
  ok: boolean;
  skipped?: boolean;
  publishedPackages?: TopUpPackage[];
  publishedCategories?: ProductCategory[];
  publishedConfig?: PublicStoreConfig;
  publishedPromotions?: Promotion[];
  changedFilesCount?: number;
}> {
  const res = await fetch("/api/cms/publish", {
    method: "POST",
    credentials: "same-origin",
    keepalive: Boolean(options?.keepalive),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ packages, categories, publicConfig, promotions }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(err?.error || `Sync failed (${res.status})`);
  }

  return (await res.json()) as {
    ok: boolean;
    skipped?: boolean;
    publishedPackages?: TopUpPackage[];
    publishedCategories?: ProductCategory[];
    publishedConfig?: PublicStoreConfig;
    publishedPromotions?: Promotion[];
    changedFilesCount?: number;
  };
}

export interface SendOrderToGmailInput {
  recipientGmail: string;
  optionalEmails?: string;
  orderId: string;
  packageName: string;
  quantity?: number;
  amountNpr: number;
  playerUid: string;
  playerIgn?: string;
  identifierLabel?: string;
  secondaryLabel?: string;
  customerName: string;
  whatsapp: string;
  transactionRef: string;
  screenshotFile: File;
}

/**
 * Sends order details and payment screenshot to Gmail.
 * 1) Primary: Server-side direct Gmail SMTP (/api/orders/email) when GMAIL_USER & GMAIL_APP_PASSWORD are set.
 * 2) Fallback: FormSubmit AJAX endpoint (CORS + JSON + multipart) with native endpoint backup.
 */
export async function sendOrderScreenshotToGmail(
  input: SendOrderToGmailInput
): Promise<{
  ok: boolean;
  status: "sent" | "not_configured" | "failed";
  message: string;
}> {
  const safeOrderSlug = input.orderId.toLowerCase().replace(/[^a-z0-9-]+/g, "");
  const ext = input.screenshotFile.type === "image/png" ? "png" : "jpg";
  const receiptFileName = `payment-${safeOrderSlug || "receipt"}.${ext}`;

  // 1. Try direct server-side Gmail SMTP first (no third-party outage risk, reliable attachments)
  let serverSmtpError: string | null = null;
  try {
    const serverForm = new FormData();
    serverForm.append("orderId", input.orderId);
    serverForm.append("packageName", input.packageName);
    serverForm.append("quantity", String(Math.max(1, input.quantity ?? 1)));
    serverForm.append("amountNpr", String(input.amountNpr));
    serverForm.append("playerUid", input.playerUid);
    if (input.playerIgn) serverForm.append("playerIgn", input.playerIgn);
    if (input.identifierLabel) {
      serverForm.append("identifierLabel", input.identifierLabel);
    }
    if (input.secondaryLabel) {
      serverForm.append("secondaryLabel", input.secondaryLabel);
    }
    serverForm.append("customerName", input.customerName);
    serverForm.append("whatsapp", input.whatsapp);
    serverForm.append("transactionRef", input.transactionRef);
    serverForm.append("attachment", input.screenshotFile, receiptFileName);

    const serverRes = await fetch("/api/orders/email", {
      method: "POST",
      body: serverForm,
    });

    const serverJson = (await serverRes.json().catch(() => null)) as {
      ok?: boolean;
      configured?: boolean;
      message?: string;
      error?: string;
    } | null;

    if (serverRes.ok && serverJson?.ok) {
      return {
        ok: true,
        status: "sent",
        message:
          serverJson.message ||
          "Order details and payment screenshot sent to Gmail.",
      };
    }

    if (serverJson?.configured) {
      serverSmtpError =
        serverJson.error || `Server Gmail SMTP failed (${serverRes.status}).`;
    }
  } catch {
    // Fall through to FormSubmit fallback
  }

  // 2. Fallback to FormSubmit when server SMTP is not configured (or failed)
  const rawTarget = input.recipientGmail
    .trim()
    .replace(/^https?:\/\/formsubmit\.co\/(ajax\/)?/i, "")
    .replace(/^\/+|\/+$/g, "");
  const isFormSubmitToken = /^[a-f0-9]{16,64}$/i.test(rawTarget);
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawTarget);

  if (!rawTarget || (!isFormSubmitToken && !isEmail)) {
    return {
      ok: false,
      status: serverSmtpError ? "failed" : "not_configured",
      message:
        serverSmtpError ||
        "Primary receiving email or FormSubmit token is not configured yet in /ad-min/control → QR & Contact.",
    };
  }

  const buildFormSubmitData = () => {
    const fd = new FormData();
    fd.append(
      "_subject",
      `New KM TOPUP Order ${input.orderId} — ${input.packageName}`
    );
    fd.append("_template", "table");
    fd.append("_captcha", "false");
    if (typeof window !== "undefined" && window.location?.href) {
      fd.append("_url", window.location.href);
    }

    // Forward copies to optional CC email addresses when configured
    const ccList = (input.optionalEmails || "")
      .split(/[,\n;]+/)
      .map((e) => e.trim())
      .filter(
        (e) =>
          e.includes("@") &&
          (!isEmail || e.toLowerCase() !== rawTarget.toLowerCase())
      );
    if (ccList.length > 0) {
      fd.append("_cc", ccList.join(","));
    }

    fd.append("Order ID", input.orderId);
    fd.append("Product", input.packageName);
    fd.append("Quantity", String(Math.max(1, input.quantity ?? 1)));
    fd.append("Amount (NPR)", `NPR ${input.amountNpr.toLocaleString("en-NP")}`);
    fd.append(input.identifierLabel || "Player / Account ID", input.playerUid);
    if (input.playerIgn) {
      fd.append(input.secondaryLabel || "In-Game Name / Note", input.playerIgn);
    }
    fd.append("Customer Name", input.customerName);
    fd.append("WhatsApp / Phone", input.whatsapp);
    fd.append("Transaction Ref", input.transactionRef);
    fd.append("attachment", input.screenshotFile, receiptFileName);
    return fd;
  };

  // Preserve '@' in email path segments; FormSubmit expects /ajax/user@gmail.com (not %40)
  const safePathTarget = rawTarget
    .split("@")
    .map((part) => encodeURIComponent(part))
    .join("@");

  // 2a. Try FormSubmit's CORS-enabled /ajax/ endpoint first
  try {
    const ajaxRes = await fetch(
      `https://formsubmit.co/ajax/${safePathTarget}`,
      {
        method: "POST",
        headers: { Accept: "application/json" },
        body: buildFormSubmitData(),
      }
    );

    if (ajaxRes.status >= 500) {
      return {
        ok: false,
        status: "failed",
        message:
          serverSmtpError ||
          `FormSubmit is currently unreachable (HTTP ${ajaxRes.status}). Configure GMAIL_USER & GMAIL_APP_PASSWORD for direct Gmail delivery.`,
      };
    }

    const ajaxJson = (await ajaxRes.json().catch(() => null)) as {
      success?: boolean | string;
      message?: string;
    } | null;

    if (
      ajaxRes.ok &&
      (ajaxJson?.success === true || ajaxJson?.success === "true")
    ) {
      return {
        ok: true,
        status: "sent",
        message: "Order details and payment screenshot sent to email.",
      };
    }

    const msgLower = String(ajaxJson?.message || "").toLowerCase();
    if (
      msgLower.includes("activate") ||
      msgLower.includes("needs activation")
    ) {
      return {
        ok: false,
        status: "failed",
        message:
          "FormSubmit needs one-time activation in your Gmail inbox before emails are delivered.",
      };
    }
  } catch {
    // Fall through to native multipart endpoint attempt
  }

  // 2b. Secondary fallback to FormSubmit's standard multipart endpoint
  try {
    const res = await fetch(`https://formsubmit.co/${safePathTarget}`, {
      method: "POST",
      body: buildFormSubmitData(),
      redirect: "manual",
    });

    if (
      res.type === "opaqueredirect" ||
      (res.status >= 300 && res.status < 400)
    ) {
      return {
        ok: true,
        status: "sent",
        message: "Order details and payment screenshot sent to email.",
      };
    }

    if (res.status >= 500) {
      return {
        ok: false,
        status: "failed",
        message:
          serverSmtpError ||
          `FormSubmit server is down (HTTP ${res.status}). Configure GMAIL_USER & GMAIL_APP_PASSWORD for direct Gmail delivery.`,
      };
    }

    const bodyText = await res.text().catch(() => "");
    const lower = bodyText.toLowerCase();

    if (lower.includes("activate form") || lower.includes("needs activation")) {
      return {
        ok: false,
        status: "failed",
        message:
          "FormSubmit needs one-time activation in your Gmail inbox before attachments are delivered.",
      };
    }

    if (lower.includes("unable to submit form")) {
      return {
        ok: false,
        status: "failed",
        message:
          "FormSubmit rejected the request origin. Test on your deployed URL or configure direct Gmail SMTP.",
      };
    }

    if (res.ok) {
      return {
        ok: true,
        status: "sent",
        message: "Order details and payment screenshot sent to email.",
      };
    }

    return {
      ok: false,
      status: "failed",
      message:
        serverSmtpError ||
        `Email delivery failed (${res.status}). Check your Gmail settings in QR & Contact.`,
    };
  } catch {
    return {
      ok: false,
      status: "failed",
      message:
        serverSmtpError ||
        "Network error while sending payment screenshot to email (FormSubmit may be down).",
    };
  }
}
