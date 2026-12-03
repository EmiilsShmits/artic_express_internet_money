/**
 * POST /api/demo/unlock  { reportId } - opens a report without payment, for showing the flow on stage.
 * Exists only while DEMO_UNLOCK=on. Without that switch this route answers 404.
 * The CREEM checkout stays as it is: the screens still send the owner to the CREEM payment page.
 */
import { fail, json } from "@/lib/http";
import { demoUnlock, markPaid } from "@/lib/payments";

export async function POST(request: Request) {
  if (!demoUnlock()) return fail(404, "Not found.");

  const body = (await request.json().catch(() => null)) as { reportId?: unknown } | null;
  if (typeof body?.reportId !== "string") return fail(400, "reportId is required.");

  const report = await markPaid(body.reportId, "trial");
  if (!report) return fail(404, "Report not found.");
  return json({ ok: true });
}
