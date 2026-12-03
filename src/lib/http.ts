/** Small helpers shared by the API routes. */

/**
 * Only needed if the screens are hosted somewhere else (for example Lovable).
 * Set CORS_ORIGIN to that site's address to let its pages call this API.
 */
function corsHeaders(): Record<string, string> {
  const origin = process.env.CORS_ORIGIN;
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...corsHeaders() },
  });
}

export function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

/** The public address of this app. Set APP_URL when deployed; otherwise taken from the request. */
export function appOrigin(request: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    return `${request.headers.get("x-forwarded-proto") ?? "https"}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

// Very small per-address limit so a public demo link can't be used to burn research credits.
const hits: Map<string, number[]> = ((globalThis as { __rateHits?: Map<string, number[]> }).__rateHits ??=
  new Map());

/** `bucket` keeps different kinds of requests apart, so help runs don't use up the report allowance. */
export function allowRequest(request: Request, limit: number, windowMs: number, bucket = "default"): boolean {
  const address =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";
  const key = `${bucket}:${address}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
