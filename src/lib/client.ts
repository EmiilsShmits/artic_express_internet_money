"use client";
/**
 * Browser-side helpers the screens are built on. Owner: pipeline.
 * The screens never call the API directly; they get data and actions from here.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Report, ResearchInput } from "./contract";

/** Which screen to show. Decided from the report's state, never from the address. */
export type Screen =
  | "loading"
  | "not-found"
  | "research" // queued or running
  | "failed"
  | "teaser" // done, locked
  | "checking-payment" // back from checkout, waiting for confirmation
  | "results"; // done, unlocked

async function readError(response: Response): Promise<string> {
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  return data?.error ?? "Something went wrong. Please try again.";
}

/** Starts research. Returns the report id; go to /r/<id>. */
export async function startReport(input: ResearchInput): Promise<string> {
  const response = await fetch("/api/reports", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw new Error(await readError(response));
  return ((await response.json()) as { id: string }).id;
}

/** Sends the browser to the checkout for this report. */
export async function unlock(reportId: string): Promise<void> {
  const response = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reportId, plan: "unlock" }),
  });
  if (!response.ok) throw new Error(await readError(response));
  window.location.assign(((await response.json()) as { checkoutUrl: string }).checkoutUrl);
}

/**
 * Asks the agent behind a finding for help, with the owner's answers to its questions.
 * Resolves once the agent has started; follow its work through useReport (call refresh() afterwards).
 * Throws an Error with a message the owner can read if the request is refused.
 */
export async function requestHelp(
  reportId: string,
  findingId: string,
  answers: Record<string, string>,
): Promise<void> {
  const response = await fetch(`/api/reports/${encodeURIComponent(reportId)}/help`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ findingId, answers }),
  });
  if (!response.ok) throw new Error(await readError(response));
}

const POLL_MS = 1500;
const MAX_PAYMENT_CHECKS = 20; // about 30 seconds

/**
 * Loads a report and keeps it fresh: polls while research runs, while a payment is being confirmed,
 * and while an agent is working on a help request.
 * refresh() loads the report again at once (use it right after requestHelp) and restarts polling if needed.
 */
export function useReport(
  id: string,
  returnedFromPayment: boolean,
): { report: Report | null; screen: Screen; refresh: () => void } {
  const [report, setReport] = useState<Report | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(returnedFromPayment);
  // Points at the current effect's load function, so refresh() stays the same function for the screens.
  const reload = useRef<() => void>(() => {});

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let paymentChecks = 0;
    let latest = 0; // only the newest load may update the screen or schedule the next one

    const load = async () => {
      clearTimeout(timer);
      const turn = ++latest;
      const outdated = () => stopped || turn !== latest;
      const confirming = returnedFromPayment && paymentChecks < MAX_PAYMENT_CHECKS;
      try {
        const response = await fetch(`/api/reports/${id}${confirming ? "?confirm=1" : ""}`, {
          cache: "no-store",
        });
        if (outdated()) return;
        if (response.status === 404) {
          setNotFound(true);
          return;
        }
        if (response.ok) {
          const data = (await response.json()) as Report;
          if (outdated()) return;
          setReport(data);

          const running = data.status === "queued" || data.status === "running";
          const waitingForPayment = confirming && data.status === "done" && !data.unlocked;
          if (waitingForPayment) paymentChecks += 1;
          setCheckingPayment(waitingForPayment && paymentChecks < MAX_PAYMENT_CHECKS);
          const helping = Object.values(data.help ?? {}).some((run) => run.status === "running");

          if (running || waitingForPayment || helping) timer = setTimeout(load, POLL_MS);
          return;
        }
      } catch {
        // network hiccup: fall through and retry
      }
      if (!outdated()) timer = setTimeout(load, POLL_MS * 2);
    };

    reload.current = () => void load();
    void load();
    return () => {
      stopped = true;
      clearTimeout(timer);
      reload.current = () => {};
    };
  }, [id, returnedFromPayment]);

  const refresh = useCallback(() => reload.current(), []);

  let screen: Screen;
  if (notFound) screen = "not-found";
  else if (!report) screen = "loading";
  else if (report.status === "failed") screen = "failed";
  else if (report.status !== "done") screen = "research";
  else if (report.unlocked) screen = "results";
  else if (checkingPayment) screen = "checking-payment";
  else screen = "teaser";

  return { report, screen, refresh };
}
