/**
 * GET /api/reports/:id -> Report (paid fields removed while locked). Owner: pipeline.
 * Includes `agents` (who can help) and `help` (help requests so far, only when unlocked).
 * Add ?confirm=1 after returning from payment: the server then asks the payment provider for the status.
 */
import { closeStaleHelp } from "@/lib/agents/help";
import { fail, json, preflight } from "@/lib/http";
import { RESEARCH_TIMEOUT_MS } from "@/lib/jobs";
import { confirmPayment, openIfFreeTrial } from "@/lib/payments";
import { toPublicReport } from "@/lib/public-report";
import { jobsRunHere } from "@/lib/queue";
import { getReport, updateReport } from "@/lib/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let report = await getReport(id);
  if (!report) return fail(404, "Report not found.");

  // A job that stopped updating was lost (server restart or crash). Say so instead of spinning forever.
  const unfinished = report.status === "queued" || report.status === "running";
  if (
    unfinished &&
    // Last written before this process restarted: only a sign of lost work when the job ran in this process.
    // With a separate worker, an interrupted job is put back in line by the worker itself.
    ((jobsRunHere() && Date.parse(report.updatedAt) < Date.now() - process.uptime() * 1000) ||
      Date.now() - Date.parse(report.updatedAt) > RESEARCH_TIMEOUT_MS + 60_000)
  ) {
    report =
      (await updateReport(id, (r) => {
        r.status = "failed";
        r.error = "The research was interrupted. Please start again.";
      })) ?? report;
  }

  // The same for help: a run that stopped updating is marked as failed, so the owner can try again.
  report = await closeStaleHelp(report);

  if (new URL(request.url).searchParams.get("confirm") === "1") {
    report = await confirmPayment(report);
  }

  report = await openIfFreeTrial(report);

  return json(toPublicReport(report));
}

export function OPTIONS() {
  return preflight();
}
