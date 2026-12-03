/**
 * CREEM connection (payments). Server-side only.
 * A key starting with creem_test_ talks to the test API, where nothing is charged.
 *
 * Tested live on 3 Dec (see docs/reference/15a-creem-smoke.md): creating a checkout, looking one up.
 * NOT yet tested: a paid checkout's status value, and webhook delivery. Check both with a real test payment.
 */
import { createHmac, timingSafeEqual } from "crypto";

const TIMEOUT_MS = 20_000;

function apiKey(): string {
  const key = process.env.CREEM_API_KEY;
  if (!key) throw new Error("CREEM_API_KEY is not set.");
  return key;
}

function baseUrl(): string {
  if (process.env.CREEM_API_BASE) return process.env.CREEM_API_BASE;
  return apiKey().startsWith("creem_test_") ? "https://test-api.creem.io" : "https://api.creem.io";
}

async function call<T>(method: "GET" | "POST", pathAndQuery: string, body?: unknown): Promise<T> {
  const response = await fetch(`${baseUrl()}${pathAndQuery}`, {
    method,
    headers: { "x-api-key": apiKey(), "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`CREEM ${method} ${pathAndQuery.split("?")[0]} failed with HTTP ${response.status}: ${text.slice(0, 300)}`);
  }
  return (await response.json()) as T;
}

export type CreemCheckout = {
  id: string;
  status?: string;
  checkout_url?: string;
  metadata?: Record<string, unknown>;
  request_id?: string;
};

export function createCheckout(params: {
  productId: string;
  successUrl: string;
  requestId: string;
  metadata: Record<string, string>;
}): Promise<CreemCheckout> {
  return call<CreemCheckout>("POST", "/v1/checkouts", {
    product_id: params.productId,
    success_url: params.successUrl,
    request_id: params.requestId,
    metadata: params.metadata,
  });
}

export function getCheckout(checkoutId: string): Promise<CreemCheckout> {
  return call<CreemCheckout>("GET", `/v1/checkouts?checkout_id=${encodeURIComponent(checkoutId)}`);
}

export function isPaid(checkout: CreemCheckout): boolean {
  return checkout.status === "completed";
}

/** creem-signature header = HMAC-SHA256 (hex) of the raw request body with the webhook secret. */
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.CREEM_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
