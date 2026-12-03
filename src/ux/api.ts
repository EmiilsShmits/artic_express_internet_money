/**
 * THE ONLY FILE THE SCREENS CALL.
 *
 * Two kinds of check-up go through here:
 * - a real one: the pipeline's API (`/api/reports`, see docs/SPEC.md) does the
 *   research, and `live.ts` turns its report into our card shapes;
 * - the sample café (id `SAMPLE_ID`): answered from `sample-data.ts` on a timer,
 *   so the design can be shown without the network. No invented website is
 *   ever sent to the research.
 *
 * Payment: `openResults` and `confirmPayment` use the pipeline's checkout (CREEM when a key is set).
 * Past check-ups, helpers, the monthly watch and the pick-and-pay screens (`/pay`) still answer from
 * sample data: the pipeline has no endpoint for them yet.
 */
import { requestHelp } from "@/lib/client";
import type { Report } from "@/lib/contract";
import { LiveError, stoppedProgress, toFindings, toProgress } from "./live";
import { prettyWebsite } from "./session";
import {
  RESEARCH_STEPS,
  RESEARCH_TRAIL,
  SAMPLE_BUSINESS,
  SAMPLE_FINDINGS,
  SAMPLE_PARTNERS,
  SAMPLE_PAST_CHECKUPS,
  WATCH_PLANS,
} from "./sample-data";
import type {
  CheckoutRequest,
  CheckoutSession,
  Findings,
  Partner,
  PastCheckup,
  ResearchProgress,
  ResultCard,
  StartInput,
  WatchPlan,
} from "./types";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** How long the pretend research takes, in milliseconds. */
export const DEMO_RESEARCH_MS = 13000;

/** The sample café's check-up id. Anything else is a real check-up. */
export const SAMPLE_ID = SAMPLE_FINDINGS.checkupId;

export function isSample(checkupId?: string | null): boolean {
  return !checkupId || checkupId === SAMPLE_ID;
}

const POLL_MS = 1500;

async function readError(response: Response): Promise<string> {
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  return data?.error ?? "Something went wrong. Please try again.";
}

async function loadReport(checkupId: string): Promise<Report> {
  const response = await fetch(`/api/reports/${encodeURIComponent(checkupId)}`, { cache: "no-store" });
  if (response.status === 404) {
    throw new LiveError("We couldn't find this check-up. Please start a new one.", "missing");
  }
  if (!response.ok) throw new LiveError(await readError(response), "failed");
  return (await response.json()) as Report;
}

/** POST /api/reports → { id }. Starts the research. Throws a message the owner can read. */
export async function startCheckup(input: StartInput): Promise<{ id: string }> {
  if (prettyWebsite(input.website) === SAMPLE_BUSINESS.website) {
    await wait(250);
    return { id: SAMPLE_ID };
  }
  // The pipeline takes the website and Instagram. Maps links and notes have no place there yet.
  const response = await fetch("/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: input.website,
      ...(input.instagram ? { instagram: input.instagram } : {}),
    }),
  });
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as { id: string };
}

/**
 * Follows the research. Calls `onProgress` until `done` is true or `error` is set.
 * Returns a function that stops it.
 */
export function watchResearch(
  checkupId: string,
  onProgress: (p: ResearchProgress) => void,
): () => void {
  if (isSample(checkupId)) return watchSample(onProgress);

  const started = Date.now();
  let stopped = false;
  let timer: number | undefined;
  const tick = async () => {
    try {
      const progress = toProgress(await loadReport(checkupId), started);
      if (stopped) return;
      onProgress(progress);
      if (progress.done || progress.error) return;
    } catch (problem) {
      if (stopped) return;
      if (problem instanceof LiveError) {
        onProgress(stoppedProgress(problem.message));
        return;
      }
      // A network hiccup: try again below.
    }
    if (!stopped) timer = window.setTimeout(tick, POLL_MS);
  };
  void tick();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}

/** The sample café's research: a timed animation with made-up counters. */
function watchSample(onProgress: (p: ResearchProgress) => void): () => void {
  const started = performance.now();
  const steps = RESEARCH_STEPS;
  let stopped = false;

  const tick = () => {
    if (stopped) return;
    const t = Math.min(1, (performance.now() - started) / DEMO_RESEARCH_MS);
    const step = Math.min(steps.length - 1, Math.floor(t * steps.length));
    // The time-travel step runs from 3/6 to 4/6 of the way through.
    const back = Math.min(1, Math.max(0, (t - 3 / 6) * 6));
    const done = t >= 1;
    onProgress({
      percent: Math.round(t * 100),
      step,
      steps,
      counters: {
        pagesRead: Math.round(214 * easeOut(t)),
        placesCompared: Math.round(12 * easeOut(Math.max(0, (t - 0.3) / 0.7))),
        yearsBack: Math.round(5 * back),
      },
      year: 2026 - Math.round(5 * back),
      trail: trailUpTo(step, t * steps.length - step),
      done,
      foundCount: done ? SAMPLE_FINDINGS.totals.things : undefined,
    });
    if (!done) timer = window.setTimeout(tick, 110);
  };

  let timer = window.setTimeout(tick, 0);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}

/**
 * The cards. Before the results are opened, the server sends only titles
 * (plus anything marked free). Throws a `LiveError` the screen can show.
 */
export async function getFindings(checkupId?: string | null): Promise<Findings> {
  if (isSample(checkupId)) {
    await wait(150);
    return SAMPLE_FINDINGS;
  }
  const report = await loadReport(checkupId as string);
  if (report.status === "failed") {
    throw new LiveError(report.error || "The research stopped. Please try again.", "failed");
  }
  if (report.status !== "done") throw new LiveError("The research is still running.", "running");
  return toFindings(report);
}

/** What opening did: the results are open now, or the browser is leaving for the payment page. */
export type OpenOutcome = "open" | "paying";

/** The pipeline's test unlock. It exists only while no CREEM key is set (then the server answers 404). */
async function testUnlock(checkupId: string): Promise<"open" | "not-offered"> {
  const response = await fetch("/api/dev/pay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reportId: checkupId }),
  });
  if (response.ok) return "open";
  const message = await readError(response);
  if (response.status === 404 && message !== "Report not found.") return "not-offered";
  throw new Error(message === "Report not found." ? "We couldn't find this check-up. Please start a new one." : message);
}

/** True when the server takes real payment (a CREEM key is set and FREE_TRIAL is off). Read from /api/health. */
export async function paymentIsReal(): Promise<boolean> {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    if (!response.ok) return false;
    const health = (await response.json()) as { payment?: string; freeTrial?: boolean };
    return health.payment === "creem" && !health.freeTrial;
  } catch {
    return false;
  }
}

/** True when the server offers the demo unlock (DEMO_UNLOCK=on). Read from /api/health. */
export async function demoUnlockOffered(): Promise<boolean> {
  try {
    const response = await fetch("/api/health", { cache: "no-store" });
    return response.ok && Boolean(((await response.json()) as { demoUnlock?: boolean }).demoUnlock);
  } catch {
    return false;
  }
}

/** Opens a check-up without payment through the server's demo unlock. Used after showing the CREEM payment page. */
export async function demoUnlock(checkupId: string): Promise<void> {
  const response = await fetch("/api/demo/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reportId: checkupId }),
  });
  if (!response.ok) throw new Error(await readError(response));
}

/**
 * Opens every result of a check-up. The server decides how:
 * - no CREEM key: the pipeline's test unlock opens them at once ("open");
 * - with a CREEM key: the browser goes to the CREEM payment page ("paying"). CREEM sends the owner
 *   back to `/r/<id>`, which passes them on to `/pay/done`, where `confirmPayment` checks the payment.
 */
export async function openResults(checkupId: string | null): Promise<OpenOutcome> {
  if (isSample(checkupId)) {
    await wait(400);
    return "open";
  }
  const id = checkupId as string;
  if ((await testUnlock(id)) === "open") return "open";

  const response = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reportId: id, plan: "unlock" }),
  });
  if (!response.ok) {
    const message = await readError(response);
    if (response.status === 409 && message.includes("already unlocked")) return "open";
    throw new Error(message);
  }
  window.location.assign(((await response.json()) as { checkoutUrl: string }).checkoutUrl);
  return "paying";
}

/**
 * Asks a helper to do one fix, with the owner's answers to its questions.
 * Resolves once it has started; read its progress from `getFindings(...).help`.
 */
export async function askHelper(
  checkupId: string,
  fixId: string,
  answers: Record<string, string>,
): Promise<void> {
  await requestHelp(checkupId, fixId, answers);
}

/**
 * POST /api/checkout → { url }
 * Real backend: create a Creem checkout for these cards and return its URL,
 * with the success URL set to `/pay/done`.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function createCheckout(req: CheckoutRequest): Promise<CheckoutSession> {
  // Not connected to CREEM yet, for real check-ups too: the demo payment page stands in.
  await wait(500);
  return { url: "/pay/demo" };
}

const PAYMENT_CHECKS = 20; // about 30 seconds

/**
 * Called on `/pay/done`, where the payment page sends the owner back to. Returns the ids of the cards that are open.
 * A real check-up opens as a whole (the pipeline has one unlock per report): the server asks CREEM
 * whether the checkout was paid (`?confirm=1`) and only then opens it. The return itself proves nothing.
 * In the demo the browser remembers what was picked, so this echoes it back.
 */
export async function confirmPayment(
  checkupId: string | null,
  pickedCardIds: string[],
): Promise<string[]> {
  if (isSample(checkupId)) {
    await wait(900);
    return pickedCardIds;
  }
  const id = checkupId as string;
  // Without a CREEM key there is nothing to pay: the test unlock opens it.
  await testUnlock(id).catch(() => "not-offered");

  for (let check = 0; check < PAYMENT_CHECKS; check += 1) {
    const response = await fetch(`/api/reports/${encodeURIComponent(id)}?confirm=1`, { cache: "no-store" }).catch(
      () => null,
    );
    if (response?.status === 404) return [];
    if (response?.ok) {
      const report = (await response.json()) as Report;
      if (report.unlocked) return toFindings(report).cards.map((card) => card.id);
    }
    await wait(POLL_MS);
  }
  return [];
}

/** POST /api/watch → { url } for the monthly plan (a Creem subscription). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function startWatching(planId: WatchPlan["id"]): Promise<{ ok: true }> {
  await wait(900);
  return { ok: true };
}

/** GET /api/checkups */
export async function getPastCheckups(): Promise<PastCheckup[]> {
  await wait(150);
  return SAMPLE_PAST_CHECKUPS;
}

/** GET /api/partners */
export async function getPartners(): Promise<Partner[]> {
  await wait(100);
  return SAMPLE_PARTNERS;
}

/** POST /api/partners/join. A builder asks to be listed as a helper. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function joinAsHelper(email: string): Promise<{ ok: true }> {
  await wait(700);
  return { ok: true };
}

export function getWatchPlans(): WatchPlan[] {
  return WATCH_PLANS;
}

/**
 * Price for a set of cards, in euros.
 * Prices live on each card. To sell bundles instead, change only this function.
 */
export function priceFor(cards: ResultCard[], pickedIds: string[]): number {
  return cards
    .filter((c) => pickedIds.includes(c.id))
    .reduce((sum, c) => sum + c.price, 0);
}

/** Every line looked at so far: all of the finished steps, part of the current one. */
function trailUpTo(step: number, shareOfStep: number): string[] {
  const before = RESEARCH_TRAIL.slice(0, step).flat();
  const current = RESEARCH_TRAIL[step] ?? [];
  const seen = Math.min(current.length, 1 + Math.floor(shareOfStep * current.length));
  return [...before, ...current.slice(0, seen)];
}

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 2.2);
}
