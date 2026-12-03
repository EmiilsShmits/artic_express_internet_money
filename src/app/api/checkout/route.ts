/** POST /api/checkout  { reportId, plan? } -> { checkoutUrl }. Send the browser to checkoutUrl. */
import { allowRequest, appOrigin, fail, json, preflight } from "@/lib/http";
import { isPlan, paymentMode, startCheckout } from "@/lib/payments";
import { getReport } from "@/lib/store";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { reportId?: unknown; plan?: unknown } | null;
  if (typeof body?.reportId !== "string") return fail(400, "reportId is required.");

  const plan = body.plan ?? "unlock";
  if (!isPlan(plan)) return fail(400, "Unknown plan.");

  const report = await getReport(body.reportId);
  if (!report) return fail(404, "Report not found.");
  if (report.status !== "done") return fail(409, "The report is not ready yet.");
  if (report.unlocked) return fail(409, "This report is already unlocked.");

  // Each real checkout is a call to CREEM with our key: keep a visitor from looping it.
  if (paymentMode() === "creem" && !allowRequest(request, 200, 60 * 60_000, "checkout")) {
    return fail(429, "Too many requests from this address. Try again later.");
  }

  try {
    return json({ checkoutUrl: await startCheckout(report, plan, appOrigin(request)) });
  } catch (error) {
    console.error(`[report ${report.id}] checkout failed:`, error);
    return fail(502, "Could not start the payment. Please try again.");
  }
}

export function OPTIONS() {
  return preflight();
}
