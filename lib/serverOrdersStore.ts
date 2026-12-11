import fs from "fs/promises";
import os from "os";
import path from "path";
import type { Order, OrderStatus } from "./types";

const ORDERS_LOCAL_PATH = path.join(process.cwd(), "config", "orders.json");
const ORDERS_TMP_CACHE_PATH = path.join(os.tmpdir(), "km-topup-orders-cache.json");
const MAX_STORED_ORDERS = 300;
const HOT_CACHE_TTL_MS = 15_000;
const REQUEST_TIMEOUT_MS = 12_000;

const VALID_STATUSES = new Set<OrderStatus>([
  "pending",
  "processing",
  "completed",
  "rejected",
]);

interface OrdersCacheState {
  orders: Order[];
  fetchedAt: number;
}

let hotCache: OrdersCacheState | null = null;

function getOrdersEndpoint(): string {
  return process.env.ORDERS_ENDPOINT_URL?.trim() || "";
}

export function sanitizeOrderForStorage(order: Order): Order {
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

async function readLocalOrdersFallback(): Promise<Order[]> {
  try {
    const raw = await fs.readFile(ORDERS_TMP_CACHE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return (parsed as Order[]).map(sanitizeOrderForStorage);
    }
  } catch {
    // tmp cache not written yet; fall back to bundled local seed
  }
  try {
    const raw = await fs.readFile(ORDERS_LOCAL_PATH, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return (parsed as Order[]).map(sanitizeOrderForStorage);
    }
  } catch {
    // no local seed available
  }
  return [];
}

async function writeLocalOrdersFallback(orders: Order[]): Promise<void> {
  const serialized = `${JSON.stringify(orders.slice(0, MAX_STORED_ORDERS), null, 2)}\n`;
  await Promise.all([
    fs.writeFile(ORDERS_TMP_CACHE_PATH, serialized, "utf8").catch(() => {
      // ignore tmp write failure
    }),
    fs
      .mkdir(path.dirname(ORDERS_LOCAL_PATH), { recursive: true })
      .then(() => fs.writeFile(ORDERS_LOCAL_PATH, serialized, "utf8"))
      .catch(() => {
        // read-only serverless fs
      }),
  ]);
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init: RequestInit
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      redirect: "follow",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const text = await res.text();
    return JSON.parse(text) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function readAllServerOrders(options?: {
  bypassCache?: boolean;
}): Promise<Order[]> {
  if (
    !options?.bypassCache &&
    hotCache &&
    Date.now() - hotCache.fetchedAt < HOT_CACHE_TTL_MS
  ) {
    return hotCache.orders;
  }

  const endpoint = getOrdersEndpoint();
  if (endpoint) {
    const payload = await fetchJsonWithTimeout<{
      ok?: boolean;
      orders?: Order[];
    }>(endpoint, { method: "GET" });

    if (payload?.ok && Array.isArray(payload.orders)) {
      const normalized = payload.orders
        .filter((o) => o && typeof o.id === "string" && o.id.trim().length > 0)
        .map(sanitizeOrderForStorage)
        .slice(0, MAX_STORED_ORDERS);
      if (normalized.length > 0) {
        hotCache = { orders: normalized, fetchedAt: Date.now() };
        void writeLocalOrdersFallback(normalized);
        return normalized;
      }
      // If remote returned empty, check whether a warm local cache/seed exists so UI isn't blank
      const fallback = hotCache?.orders?.length
        ? hotCache.orders
        : await readLocalOrdersFallback();
      hotCache = { orders: fallback, fetchedAt: Date.now() };
      return fallback;
    }
  }

  if (hotCache) {
    return hotCache.orders;
  }

  return readLocalOrdersFallback();
}

export async function upsertServerOrder(
  incoming: Order
): Promise<{ ok: boolean; order: Order; orders: Order[]; error?: string }> {
  const clean = sanitizeOrderForStorage(incoming);
  const existing = await readAllServerOrders();
  const alreadyExists = existing.some(
    (o) => o.id.toLowerCase() === clean.id.toLowerCase()
  );
  const nextOrders = (
    alreadyExists
      ? existing.map((o) =>
          o.id.toLowerCase() === clean.id.toLowerCase() ? clean : o
        )
      : [clean, ...existing]
  ).slice(0, MAX_STORED_ORDERS);

  // Immediately update hot cache so concurrent reads stay fresh
  hotCache = { orders: nextOrders, fetchedAt: Date.now() };

  const endpoint = getOrdersEndpoint();
  await Promise.all([
    endpoint
      ? fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "upsert", order: clean }),
        })
      : Promise.resolve(null),
    writeLocalOrdersFallback(nextOrders),
  ]);

  return { ok: true, order: clean, orders: nextOrders };
}

export async function updateServerOrder(
  updatedOrder: Order,
  nextOrders: Order[]
): Promise<{ ok: boolean; order: Order; orders: Order[] }> {
  const clean = sanitizeOrderForStorage(updatedOrder);
  const trimmed = nextOrders.slice(0, MAX_STORED_ORDERS);
  hotCache = { orders: trimmed, fetchedAt: Date.now() };

  const endpoint = getOrdersEndpoint();
  await Promise.all([
    endpoint
      ? fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update", order: clean }),
        })
      : Promise.resolve(null),
    writeLocalOrdersFallback(trimmed),
  ]);

  return { ok: true, order: clean, orders: trimmed };
}

export async function deleteServerOrder(
  id: string,
  nextOrders: Order[]
): Promise<{ ok: boolean; orders: Order[] }> {
  const trimmed = nextOrders.slice(0, MAX_STORED_ORDERS);
  hotCache = { orders: trimmed, fetchedAt: Date.now() };

  const endpoint = getOrdersEndpoint();
  await Promise.all([
    endpoint
      ? fetchJsonWithTimeout<{ ok?: boolean; error?: string }>(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", id }),
        })
      : Promise.resolve(null),
    writeLocalOrdersFallback(trimmed),
  ]);

  return { ok: true, orders: trimmed };
}
