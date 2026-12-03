/**
 * Keenable connection (web search + page fetch). Owner: pipeline. Server-side only.
 * Works without a key on the public endpoints (1,000 calls/hour per network address, shared).
 * Set KEENABLE_API_KEY to use the keyed endpoints.
 * At most 4 calls run at the same time in the whole process; the rest wait their turn.
 */
import type { FetchedPage, SearchResult } from "../contract";

const BASE = "https://api.keenable.ai";
const TIMEOUT_MS = 30_000;

function endpoint(kind: "search" | "fetch"): { url: string; headers: Record<string, string> } {
  const key = process.env.KEENABLE_API_KEY;
  if (key) {
    return { url: `${BASE}/v1/${kind}`, headers: { "X-API-Key": key } };
  }
  return {
    url: `${BASE}/v1/${kind}/public`,
    headers: { "X-Keenable-Title": process.env.KEENABLE_APP_TITLE ?? "report-skeleton" },
  };
}

// Keenable allows only a few calls at once. This is the queue: one for the whole process,
// kept on globalThis so dev-server reloads don't create a second one.
const MAX_IN_FLIGHT = 4;
type Gate = { active: number; waiting: (() => void)[] };
const gate: Gate = ((globalThis as { __keenableGate?: Gate }).__keenableGate ??= { active: 0, waiting: [] });

async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (gate.active < MAX_IN_FLIGHT) {
    gate.active += 1;
  } else {
    await new Promise<void>((resolve) => gate.waiting.push(resolve));
  }
  try {
    return await work();
  } finally {
    const next = gate.waiting.shift();
    if (next)
      next(); // the free place goes straight to the next caller in line
    else gate.active -= 1;
  }
}

function post<T>(kind: "search" | "fetch", body: unknown): Promise<T> {
  // The time limit starts when the call starts, not while it waits in line.
  return inTurn(async () => {
    const { url, headers } = endpoint(kind);
    const send = () =>
      fetch(url, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    let response = await send();
    // "Too many requests": wait as long as Keenable asks and try again, up to twice.
    // The place in the queue is kept while waiting, so the whole line slows down.
    for (let retry = 0; retry < 2 && response.status === 429; retry += 1) {
      const asked = Number(response.headers.get("retry-after"));
      const seconds = Number.isFinite(asked) && asked > 0 ? Math.min(asked, 5) : 1;
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      response = await send();
    }
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Keenable ${kind} failed with HTTP ${response.status}: ${text.slice(0, 300)}`);
    }
    return (await response.json()) as T;
  });
}

type RawSearch = {
  results?: { title?: string; url: string; snippet?: string; published_at?: string }[];
};

export async function search(
  query: string,
  opts: { maxResults?: number; site?: string; publishedAfter?: string } = {},
): Promise<SearchResult[]> {
  const data = await post<RawSearch>("search", {
    query,
    max_results: opts.maxResults ?? 5,
    ...(opts.site ? { site: opts.site } : {}),
    ...(opts.publishedAfter ? { published_after: opts.publishedAfter } : {}),
  });
  return (data.results ?? []).map((result) => ({
    title: result.title ?? "",
    url: result.url,
    snippet: result.snippet ?? "",
    publishedAt: result.published_at,
  }));
}

type RawFetch = {
  results?: {
    url: string;
    title?: string;
    content?: string;
    truncated?: boolean;
    error?: unknown;
  }[];
};

export async function fetchPage(
  url: string,
  opts: { prompt?: string; live?: boolean } = {},
): Promise<FetchedPage> {
  const data = await post<RawFetch>("fetch", {
    urls: [url],
    ...(opts.prompt ? { content: { prompt: opts.prompt } } : {}),
    ...(opts.live ? { retrieval: { max_age_hours: 0 } } : {}),
  });
  const page = data.results?.[0];
  if (!page) throw new Error(`Keenable fetch returned nothing for ${url}`);
  if (page.error) throw new Error(`Keenable could not read ${url}: ${JSON.stringify(page.error)}`);
  return {
    url: page.url,
    title: page.title ?? "",
    content: page.content ?? "",
    truncated: page.truncated ?? false,
  };
}
