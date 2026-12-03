/**
 * POST /api/reports/:id/help  { findingId, answers } -> 202 { ok: true }. Owner: pipeline.
 * Starts the help part of the agent that the finding points to. The work runs in the background;
 * the screens follow it through GET /api/reports/:id (`help`, by finding id).
 * Errors: 400 wrong answers, 402 report still locked, 404 not found, 409 not ready or already running, 429 too many.
 */
import { after } from "next/server";
import { runHelp, startHelp } from "@/lib/agents/help";
import { allowRequest, fail, json, preflight } from "@/lib/http";
import { enqueue, jobsRunHere } from "@/lib/queue";
import { isValidId } from "@/lib/store";

function positiveNumber(value: string | undefined, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

const HELP_RUNS_PER_HOUR = positiveNumber(process.env.HELP_RUNS_PER_HOUR, 200);
const MAX_BODY_CHARACTERS = 100_000;

/** The request body as an object, or null if it is missing, too large or not JSON. */
async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (!text || text.length > MAX_BODY_CHARACTERS) return null;
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidId(id)) return fail(404, "Report not found.");

  const body = await readBody(request);
  const findingId = body?.findingId;
  if (!body || typeof findingId !== "string" || !findingId || findingId.length > 200) {
    return fail(400, "Please choose what you want help with.");
  }

  if (!allowRequest(request, HELP_RUNS_PER_HOUR, 60 * 60_000, "help")) {
    return fail(429, "Too many requests from this address. Try again later.");
  }

  const started = await startHelp(id, findingId, body.answers);
  if (!started.ok) return fail(started.status, started.error);

  if (jobsRunHere()) {
    // Runs after the response is sent, so the browser can show progress at once.
    after(() => runHelp(id, findingId));
  } else {
    // APP_ROLE=web: the worker process does the work (src/lib/queue.ts).
    await enqueue({ kind: "help", reportId: id, findingId });
  }

  return json({ ok: true }, 202);
}

export function OPTIONS() {
  return preflight();
}
