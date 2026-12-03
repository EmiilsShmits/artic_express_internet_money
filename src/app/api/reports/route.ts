/**
 * POST /api/reports  { url, instagram?, fresh? } -> { id }. Starts research in the background.
 * fresh: true (or an address typed with "?fresh" at the end) runs the research again instead of
 * using the result stored for this website earlier (src/lib/cache.ts).
 */
import { randomUUID } from "crypto";
import { after } from "next/server";
import { allowRequest, fail, json, preflight } from "@/lib/http";
import { runJob } from "@/lib/jobs";
import { enqueue, jobsRunHere } from "@/lib/queue";
import { saveReport, type StoredReport } from "@/lib/store";

// Per network address. A whole venue can share one address, so the default is roomy.
const reportsPerHour = Number(process.env.REPORTS_PER_HOUR);
const REPORTS_PER_HOUR = Number.isFinite(reportsPerHour) && reportsPerHour > 0 ? reportsPerHour : 200;

function normalizeUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { url?: unknown; instagram?: unknown; fresh?: unknown } | null;
  let url = normalizeUrl(body?.url);
  if (!url) return fail(400, "Please enter a valid website address.");
  const address = new URL(url);
  const fresh = body?.fresh === true || address.searchParams.has("fresh");
  address.searchParams.delete("fresh");
  url = address.toString();

  const instagram =
    typeof body?.instagram === "string" && body.instagram.trim()
      ? body.instagram.trim().replace(/^@/, "").slice(0, 100)
      : undefined;

  if (!allowRequest(request, REPORTS_PER_HOUR, 60 * 60_000, "reports")) {
    return fail(429, "Too many reports started from this address. Try again later.");
  }

  const now = new Date().toISOString();
  const report: StoredReport = {
    id: randomUUID().replaceAll("-", ""), // long and random: the link is the only access control
    status: "queued",
    progress: [],
    input: { url, ...(instagram ? { instagram } : {}) },
    sections: [],
    unlocked: false,
    help: {},
    ...(fresh ? { fresh: true } : {}),
    createdAt: now,
    updatedAt: now,
  };
  await saveReport(report);

  if (jobsRunHere()) {
    // One process does everything: the research runs here, after the response is sent.
    after(() => runJob(report.id));
  } else {
    // APP_ROLE=web: only a ticket is written. The worker process runs the research (src/lib/queue.ts).
    await enqueue({ kind: "research", reportId: report.id });
  }

  return json({ id: report.id }, 201);
}

export function OPTIONS() {
  return preflight();
}
