import { NextResponse } from "next/server";
import nodemailer, { type SendMailOptions } from "nodemailer";
import { getSessionUser } from "@/lib/serverAuth";
import { readCmsJsonFile } from "@/lib/serverGithub";
import type { PublicStoreConfig } from "@/lib/types";

const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024; // 8 MB

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

function getSmtpConfig(): SmtpConfig | null {
  const gmailUser = (process.env.GMAIL_USER || "").trim();
  const gmailPass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");

  if (gmailUser && gmailPass) {
    return {
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      user: gmailUser,
      pass: gmailPass,
      from: gmailUser,
    };
  }

  const smtpHost = (process.env.SMTP_HOST || "").trim();
  const smtpUser = (process.env.SMTP_USER || "").trim();
  const smtpPass = (process.env.SMTP_PASS || "").trim();
  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT || 465) || 465;
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true"
        : port === 465;
    return {
      host: smtpHost,
      port,
      secure,
      user: smtpUser,
      pass: smtpPass,
      from: (process.env.SMTP_FROM || smtpUser).trim(),
    };
  }

  return null;
}

function extractEmailAddress(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/formsubmit\.co\/(ajax\/)?/i, "")
    .replace(/^\/+|\/+$/g, "");
  return cleaned.includes("@") ? cleaned : "";
}

function parseCcEmails(raw: string, primaryEmail: string): string[] {
  const primaryLower = primaryEmail.toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,\n;]+/)) {
    const addr = part.trim();
    if (!addr || !addr.includes("@")) continue;
    const lower = addr.toLowerCase();
    if (lower === primaryLower || seen.has(lower)) continue;
    seen.add(lower);
    out.push(addr);
  }
  return out;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createTransporter(cfg: SmtpConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });
}

export async function GET() {
  const smtp = getSmtpConfig();
  const user = await getSessionUser();
  return NextResponse.json({
    smtpConfigured: Boolean(smtp),
    ...(user && smtp ? { smtpUser: smtp.user } : {}),
  });
}

export async function POST(request: Request) {
  const smtp = getSmtpConfig();
  if (!smtp) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error:
          "Direct Gmail SMTP is not configured on the server. Set GMAIL_USER and GMAIL_APP_PASSWORD in environment variables.",
      },
      { status: 503 }
    );
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    const cfgRes = await readCmsJsonFile<Partial<PublicStoreConfig>>(
      "public/data/store-config.json"
    ).catch(() => ({ data: null }));
    const storeConfig = cfgRes.data;
    const brandName = (storeConfig?.brandName || "KM TOPUP").trim();

    // 1. Admin test email mode (JSON body, requires authenticated admin session)
    if (contentType.includes("application/json")) {
      const user = await getSessionUser();
      if (!user) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
      }

      const body = (await request.json()) as {
        mode?: string;
        recipient?: string;
        optionalEmails?: string;
        brandName?: string;
      };

      const targetEmail =
        extractEmailAddress(body.recipient || "") ||
        extractEmailAddress(storeConfig?.orderGmail || "") ||
        smtp.user;

      if (!targetEmail) {
        return NextResponse.json(
          { ok: false, error: "Enter a valid Gmail address first." },
          { status: 400 }
        );
      }

      const cc = parseCcEmails(
        body.optionalEmails ?? storeConfig?.optionalEmails ?? "",
        targetEmail
      );
      const displayBrand = (body.brandName || brandName).trim();

      const transporter = createTransporter(smtp);
      await transporter.sendMail({
        from: `"${displayBrand.replace(/"/g, "")}" <${smtp.from}>`,
        to: targetEmail,
        cc: cc.length > 0 ? cc : undefined,
        subject: `${displayBrand} — Order Email Connected`,
        text: [
          `Direct Gmail SMTP delivery is working for ${displayBrand}.`,
          `Recipient: ${targetEmail}`,
          cc.length > 0 ? `CC: ${cc.join(", ")}` : "",
          `Sender: ${smtp.user}`,
        ]
          .filter(Boolean)
          .join("\n"),
        html: `
          <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;padding:16px;border:1px solid #e5e7eb;border-radius:10px;">
            <h2 style="margin:0 0 8px;font-size:18px;">${escapeHtml(displayBrand)} — Gmail Connected</h2>
            <p style="margin:0 0 12px;color:#374151;font-size:14px;">
              Your order form is connected via direct Gmail SMTP. Customer orders and Fonepay payment screenshots will be delivered straight to this inbox.
            </p>
            <table style="width:100%;border-collapse:collapse;font-size:13px;">
              <tr><td style="padding:6px 0;color:#6b7280;">Primary inbox</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(targetEmail)}</td></tr>
              ${cc.length > 0 ? `<tr><td style="padding:6px 0;color:#6b7280;">CC</td><td style="padding:6px 0;">${escapeHtml(cc.join(", "))}</td></tr>` : ""}
              <tr><td style="padding:6px 0;color:#6b7280;">SMTP sender</td><td style="padding:6px 0;">${escapeHtml(smtp.user)}</td></tr>
            </table>
          </div>
        `,
      });

      return NextResponse.json({
        ok: true,
        status: "sent",
        message: `Test email sent directly to ${targetEmail}.`,
      });
    }

    // 2. Customer order submission mode (multipart/form-data with payment screenshot)
    const formData = await request.formData();
    const orderId = String(formData.get("orderId") || "").trim().slice(0, 60);
    const packageName = String(formData.get("packageName") || "")
      .trim()
      .slice(0, 140);
    const quantity = Math.max(
      1,
      Math.min(99, Number(formData.get("quantity") || 1) || 1)
    );
    const amountNpr = Math.max(0, Number(formData.get("amountNpr") || 0) || 0);
    const playerUid = String(formData.get("playerUid") || "")
      .trim()
      .slice(0, 160);
    const playerIgn = String(formData.get("playerIgn") || "")
      .trim()
      .slice(0, 120);
    const identifierLabel = String(
      formData.get("identifierLabel") || "Player / Account ID"
    )
      .trim()
      .slice(0, 80);
    const secondaryLabel = String(
      formData.get("secondaryLabel") || "In-Game Name / Note"
    )
      .trim()
      .slice(0, 80);
    const customerName = String(formData.get("customerName") || "")
      .trim()
      .slice(0, 100);
    const whatsapp = String(formData.get("whatsapp") || "")
      .trim()
      .slice(0, 40);
    const transactionRef = String(formData.get("transactionRef") || "")
      .trim()
      .slice(0, 100);

    if (
      !orderId ||
      !packageName ||
      !playerUid ||
      !customerName ||
      !whatsapp ||
      !transactionRef
    ) {
      return NextResponse.json(
        { ok: false, error: "Missing required order fields." },
        { status: 400 }
      );
    }

    // Always resolve recipient from trusted store config (falling back to SMTP user)
    // so this endpoint cannot be abused as an open email relay.
    const targetEmail =
      extractEmailAddress(storeConfig?.orderGmail || "") || smtp.user;
    const cc = parseCcEmails(storeConfig?.optionalEmails || "", targetEmail);

    const attachmentEntry = formData.get("attachment");
    const attachments: NonNullable<SendMailOptions["attachments"]> = [];

    if (attachmentEntry instanceof File && attachmentEntry.size > 0) {
      if (attachmentEntry.size > MAX_ATTACHMENT_BYTES) {
        return NextResponse.json(
          { ok: false, error: "Receipt image exceeds 8 MB limit." },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await attachmentEntry.arrayBuffer());
      const safeOrderSlug =
        orderId.toLowerCase().replace(/[^a-z0-9-]+/g, "") || "receipt";
      const isPng = attachmentEntry.type === "image/png";
      const filename = `payment-${safeOrderSlug}.${isPng ? "png" : "jpg"}`;
      attachments.push({
        filename,
        content: buffer,
        contentType: isPng ? "image/png" : "image/jpeg",
        cid: "payment-receipt",
      });
    }

    const amountFormatted = `NPR ${amountNpr.toLocaleString("en-NP")}`;
    const rows: [string, string][] = [
      ["Order ID", orderId],
      ["Product", packageName],
      ["Quantity", String(quantity)],
      ["Amount (NPR)", amountFormatted],
      [identifierLabel, playerUid],
      ...(playerIgn ? ([[secondaryLabel, playerIgn]] as [string, string][]) : []),
      ["Customer Name", customerName],
      ["WhatsApp / Phone", whatsapp],
      ["Transaction Ref", transactionRef],
    ];

    const textBody = [
      `New ${brandName} Order ${orderId}`,
      "",
      ...rows.map(([label, val]) => `${label}: ${val}`),
    ].join("\n");

    const tableRowsHtml = rows
      .map(
        ([label, val]) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#6b7280;width:40%;font-size:13px;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;color:#111827;font-weight:600;font-size:13px;">${escapeHtml(val)}</td>
        </tr>`
      )
      .join("");

    const htmlBody = `
      <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;">
        <div style="background:#0c1220;color:#ffffff;padding:16px 20px;">
          <div style="font-size:12px;opacity:0.75;">${escapeHtml(brandName)} · New Order</div>
          <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(orderId)} — ${escapeHtml(packageName)}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;background:#ffffff;">
          ${tableRowsHtml}
        </table>
        ${
          attachments.length > 0
            ? `<div style="padding:16px 20px;background:#f9fafb;border-top:1px solid #e5e7eb;">
                <div style="font-size:12px;color:#6b7280;margin-bottom:8px;">Payment Screenshot</div>
                <img src="cid:payment-receipt" alt="Payment receipt" style="max-width:100%;height:auto;border-radius:8px;border:1px solid #d1d5db;" />
              </div>`
            : ""
        }
      </div>
    `;

    const transporter = createTransporter(smtp);
    await transporter.sendMail({
      from: `"${brandName.replace(/"/g, "")}" <${smtp.from}>`,
      to: targetEmail,
      cc: cc.length > 0 ? cc : undefined,
      subject: `New ${brandName} Order ${orderId} — ${packageName}`,
      text: textBody,
      html: htmlBody,
      attachments,
    });

    return NextResponse.json({
      ok: true,
      status: "sent",
      message: "Order details and payment screenshot sent to Gmail.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        error:
          err instanceof Error
            ? err.message
            : "Failed to send order email via Gmail SMTP.",
      },
      { status: 500 }
    );
  }
}
