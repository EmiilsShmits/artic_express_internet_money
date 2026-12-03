/**
 * POST /api/dev/pay  { reportId } - stub payment. Exists only while payment mode is "stub"
 * (no CREEM key). With a CREEM key set, this route answers 404, so it cannot be used to unlock for free.
 */
import { fail, json } from "@/lib/http";
import { markPaid, paymentMode } from "@/lib/payments";

export async function POST(request: Request) {
  if (paymentMode() !== "stub") return fail(404, "Not found.");

  const body = (await request.json().catch(() => null)) as { reportId?: unknown } | null;
  if (typeof body?.reportId !== "string") return fail(400, "reportId is required.");

  const report = await markPaid(body.reportId, "stub");
  if (!report) return fail(404, "Report not found.");
  return json({ ok: true });
}
