import fs from "fs/promises";
import path from "path";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { DEFAULT_STOREFRONT_ORDERS } from "@/lib/catalog";
import { getSessionUser } from "@/lib/serverAuth";
import {
  commitFileToServerGitHub,
  getServerCmsStatus,
  readCmsJsonFile,
} from "@/lib/serverGithub";
import type {
  GmailDeliveryStatus,
  Order,
  OrderStatus,
  PublicStoreConfig,
  StorefrontOrderItem,
} from "@/lib/types";

const ORDERS_REPO_PATH = "config/orders.json";
const ORDERS_LOCAL_PATH = path.join(process.cwd(), "config", "orders.json");
const MAX_STORED_ORDERS = 300;

const VALID_STATUSES = new Set<OrderStatus>([
  "pending",
  "processing",
  "completed",
  "rejected",
]);

function sanitizeOrderForStorage(order: Order): Order {
  const now = new Date().toISOString();
  const status: OrderStatus = VALID_STATUSES.has(order.status)
    ? order.status
    : "pending";
  const createdAt = order.createdAt || now;
  const history =
    Array.isArray(order.statusHistory) && order.statusHistory.length > 0
      ? order.statusHistory.slice(0, 20)
      : [
          {
            status,
            note: "Order submitted for Fonepay verification.",
            timestamp: createdAt,
          },
        ];

  return {
    id: String(order.id || "").trim().slice(0, 40),
    packageId: String(order.packageId || "").trim().slice(0, 80),
    packageName: String(order.packageName || "").trim().slice(0, 140),
    category: String(order.category || "").trim().slice(0, 80),
    quantity: Math.max(1, Math.min(99, Number(order.quantity) || 1)),
    amountNpr: Math.max(0, Number(order.amountNpr) || 0),
    playerUid: String(order.playerUid || "").trim().slice(0, 140),
    playerIgn: order.playerIgn
      ? String(order.playerIgn).trim().slice(0, 100)
      : undefined,
    identifierLabel: order.identifierLabel
      ? String(order.identifierLabel).trim().slice(0, 80)
      : undefined,
    customerName: String(order.customerName || "").trim().slice(0, 100),
    whatsapp: String(order.whatsapp || "").trim().slice(0, 40),
    paymentMethod: "fonepay_qr",
    transactionRef: String(order.transactionRef || "").trim().slice(0, 100),
    screenshotFileName: String(order.screenshotFileName || "")
      .trim()
      .slice(0, 120),
    gmailDeliveryStatus: order.gmailDeliveryStatus || "sending",
    gmailRecipient: order.gmailRecipient
      ? String(order.gmailRecipient).trim().slice(0, 120)
      : undefined,
    status,
    statusNote: order.statusNote
      ? String(order.statusNote).trim().slice(0, 300)
      : undefined,
    createdAt,
    updatedAt: order.updatedAt || now,
    statusHistory: history,
  };
}

function maskPhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.length <= 4) return "••••";
  return `${digits.slice(0, 3)}••••${digits.slice(-2)}`;
}

function toPublicTrackingOrder(order: Order): Order {
  return {
    ...order,
    whatsapp: maskPhone(order.whatsapp),
    gmailRecipient: undefined,
  };
}

async function readServerOrders(): Promise<Order[]> {
  try {
    const res = await readCmsJsonFile<Order[]>(ORDERS_REPO_PATH);
    if (Array.isArray(res.data)) {
      return res.data;
    }
  } catch {
    // fall back to local
  }

  try {
    const raw = await fs.readFile(ORDERS_LOCAL_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Order[]) : [];
  } catch {
    return [];
  }
}

async function writeOrdersLocal(orders: Order[]): Promise<boolean> {
  try {
    await fs.mkdir(path.dirname(ORDERS_LOCAL_PATH), { recursive: true });
    await fs.writeFile(
      ORDERS_LOCAL_PATH,
      `${JSON.stringify(orders, null, 2)}\n`,
      "utf8"
    );
    return true;
  } catch {
    return false;
  }
}

async function persistServerOrders(
  orders: Order[],
  commitMessage: string
): Promise<{ ok: boolean; syncedToGitHub: boolean; error?: string }> {
  const trimmed = orders.slice(0, MAX_STORED_ORDERS);
  const savedLocally = await writeOrdersLocal(trimmed);

  let syncedToGitHub = false;
  if (getServerCmsStatus().configured) {
    await commitFileToServerGitHub(
      ORDERS_REPO_PATH,
      Buffer.from(`${JSON.stringify(trimmed, null, 2)}\n`, "utf8").toString(
        "base64"
      ),
      commitMessage
    );
    syncedToGitHub = true;
  }

  if (!savedLocally && !syncedToGitHub) {
    return {
      ok: false,
      syncedToGitHub: false,
      error: "Could not persist orders: GitHub CMS is not configured.",
    };
  }

  return { ok: true, syncedToGitHub };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const singleId = searchParams.get("id")?.trim();
  const multiIds = searchParams.get("ids")?.trim();

  const user = await getSessionUser();
  if (user) {
    const orders = await readServerOrders();
    return NextResponse.json({ orders });
  }

  // Public customer order tracking by explicit Order ID(s) only
  const requestedIds = new Set<string>();
  if (singleId) requestedIds.add(singleId.toLowerCase());
  if (multiIds) {
    for (const part of multiIds.split(",")) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned) requestedIds.add(cleaned);
    }
  }

  if (requestedIds.size === 0) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const allOrders = await readServerOrders();
  const matched = allOrders
    .filter((o) => requestedIds.has(o.id.toLowerCase()))
    .map(toPublicTrackingOrder);

  return NextResponse.json({ orders: matched });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<Order>;
    const id = String(body.id || "").trim();
    const packageName = String(body.packageName || "").trim();
    const playerUid = String(body.playerUid || "").trim();
    const customerName = String(body.customerName || "").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    const transactionRef = String(body.transactionRef || "").trim();

    if (
      !id ||
      !packageName ||
      !playerUid ||
      !customerName ||
      !whatsapp ||
      !transactionRef
    ) {
      return NextResponse.json(
        { error: "Missing required order fields." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const incoming = sanitizeOrderForStorage({
      id,
      packageId: String(body.packageId || ""),
      packageName,
      category: String(body.category || "free-fire-diamonds"),
      quantity: Math.max(1, Math.min(99, Number(body.quantity) || 1)),
      amountNpr: Math.max(0, Number(body.amountNpr) || 0),
      playerUid,
      playerIgn: body.playerIgn,
      identifierLabel: body.identifierLabel,
      customerName,
      whatsapp,
      paymentMethod: "fonepay_qr",
      transactionRef,
      screenshotFileName: String(body.screenshotFileName || ""),
      gmailDeliveryStatus: body.gmailDeliveryStatus || "sending",
      gmailRecipient: body.gmailRecipient,
      status: "pending",
      createdAt: body.createdAt || now,
      updatedAt: now,
      statusHistory: Array.isArray(body.statusHistory)
        ? body.statusHistory
        : [
            {
              status: "pending",
              note: "Order submitted for Fonepay verification.",
              timestamp: body.createdAt || now,
            },
          ],
    });

    const existing = await readServerOrders();
    const alreadyExists = existing.some(
      (o) => o.id.toLowerCase() === incoming.id.toLowerCase()
    );
    const updated = alreadyExists
      ? existing.map((o) =>
          o.id.toLowerCase() === incoming.id.toLowerCase() ? incoming : o
        )
      : [incoming, ...existing];

    const saved = await persistServerOrders(
      updated,
      `order: new ${incoming.id} (${incoming.packageName})`
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      order: incoming,
      syncedToGitHub: saved.syncedToGitHub,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not record order.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: OrderStatus;
      statusNote?: string;
      gmailDeliveryStatus?: GmailDeliveryStatus;
      autoAddToStorefront?: boolean;
    };

    const id = body.id?.trim() || "";
    if (!id) {
      return NextResponse.json({ error: "Missing order ID." }, { status: 400 });
    }

    const existing = await readServerOrders();
    const target = existing.find((o) => o.id === id);
    if (!target) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const nextStatus =
      body.status && VALID_STATUSES.has(body.status)
        ? body.status
        : target.status;

    const nowIso = new Date().toISOString();
    const nextNote =
      body.statusNote !== undefined
        ? body.statusNote.trim().slice(0, 300) || undefined
        : target.statusNote;

    const nextHistory = Array.isArray(target.statusHistory)
      ? [...target.statusHistory]
      : [];
    if (body.status && body.status !== target.status) {
      nextHistory.push({
        status: nextStatus,
        note: nextNote || `Status updated to ${nextStatus}.`,
        timestamp: nowIso,
      });
    }

    const updatedOrder: Order = {
      ...target,
      status: nextStatus,
      statusNote: nextNote,
      gmailDeliveryStatus:
        body.gmailDeliveryStatus ?? target.gmailDeliveryStatus,
      updatedAt: nowIso,
      statusHistory: nextHistory,
    };

    const updatedList = existing.map((o) =>
      o.id === id ? updatedOrder : o
    );

    const saved = await persistServerOrders(
      updatedList,
      `order(${user.email}): ${id} -> ${nextStatus}`
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: 500 });
    }

    // If Auto-add completed orders is enabled, prepend this completed order to storefrontLatestOrders
    let storefrontLatestOrders: StorefrontOrderItem[] | undefined;
    if (nextStatus === "completed" && target.status !== "completed") {
      try {
        const cfgRes = await readCmsJsonFile<Partial<PublicStoreConfig>>(
          "public/data/store-config.json"
        );
        const cfgData = cfgRes.data;
        const autoEnabled = Boolean(
          cfgData?.autoAddCompletedOrders ?? body.autoAddToStorefront
        );

        if (cfgData && autoEnabled) {
          const existingList = Array.isArray(cfgData.storefrontLatestOrders)
            ? cfgData.storefrontLatestOrders
            : DEFAULT_STOREFRONT_ORDERS;
          const cleanedName = updatedOrder.customerName.trim();
          const initial = cleanedName ? cleanedName[0].toUpperCase() : "C";
          const newEntry: StorefrontOrderItem = {
            id: updatedOrder.id,
            customerInitial: initial,
            packageName: updatedOrder.packageName,
            amountNpr: updatedOrder.amountNpr,
            timeLabel: "Just now",
          };
          const nextStorefrontOrders = [
            newEntry,
            ...existingList.filter((item) => item.id !== updatedOrder.id),
          ].slice(0, 12);

          const nextCfg = {
            ...cfgData,
            storefrontLatestOrders: nextStorefrontOrders,
          };
          const cfgText = `${JSON.stringify(nextCfg, null, 2)}\n`;
          try {
            await fs.writeFile(
              path.join(process.cwd(), "public", "data", "store-config.json"),
              cfgText,
              "utf8"
            );
          } catch {
            // read-only serverless fs
          }
          if (getServerCmsStatus().configured) {
            await commitFileToServerGitHub(
              "public/data/store-config.json",
              Buffer.from(cfgText, "utf8").toString("base64"),
              `storefront(${user.email}): auto-add completed order ${updatedOrder.id}`
            );
          }
          storefrontLatestOrders = nextStorefrontOrders;
          revalidateTag("cms-data", "max");
        }
      } catch {
        // non-fatal: order status update still succeeded
      }
    }

    return NextResponse.json({
      ok: true,
      order: updatedOrder,
      orders: updatedList,
      storefrontLatestOrders,
      syncedToGitHub: saved.syncedToGitHub,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Could not update order.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { id?: string };
    const id = body.id?.trim() || "";
    if (!id) {
      return NextResponse.json({ error: "Missing order ID." }, { status: 400 });
    }

    const existing = await readServerOrders();
    const updatedList = existing.filter((o) => o.id !== id);
    if (updatedList.length === existing.length) {
      return NextResponse.json({ ok: true, orders: existing });
    }

    const saved = await persistServerOrders(
      updatedList,
      `order(${user.email}): delete ${id}`
    );
    if (!saved.ok) {
      return NextResponse.json({ error: saved.error }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      orders: updatedList,
      syncedToGitHub: saved.syncedToGitHub,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Could not delete order.",
      },
      { status: 500 }
    );
  }
}
