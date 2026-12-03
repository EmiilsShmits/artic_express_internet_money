/**
 * POST /api/creem/webhook - called by CREEM when something happens to a checkout.
 * Unlocks the report named in the checkout's metadata.
 *
 * NOT yet tested against a real CREEM delivery: the payload field names below follow our notes
 * (docs/reference/01-creem.md). Check with one real test payment and adjust if needed.
 * The app does not depend on this route alone: returning from checkout also confirms the payment.
 */
import { verifyWebhookSignature } from "@/lib/creem";
import { markPaid } from "@/lib/payments";
import { isValidId } from "@/lib/store";

type CreemEvent = {
  eventType?: string;
  type?: string;
  object?: { metadata?: { reportId?: unknown }; request_id?: unknown };
};

export async function POST(request: Request) {
  if (!process.env.CREEM_WEBHOOK_SECRET) {
    return Response.json({ error: "Webhook secret is not configured." }, { status: 503 });
  }

  const rawBody = await request.text(); // the signature covers the exact bytes, so read text first
  if (!verifyWebhookSignature(rawBody, request.headers.get("creem-signature"))) {
    return Response.json({ error: "Invalid signature." }, { status: 401 });
  }

  let event: CreemEvent;
  try {
    event = JSON.parse(rawBody) as CreemEvent;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = event.eventType ?? event.type;
  if (eventType === "checkout.completed") {
    const reportId = event.object?.metadata?.reportId ?? event.object?.request_id;
    if (typeof reportId === "string" && isValidId(reportId)) {
      await markPaid(reportId, "creem");
    } else {
      console.warn("[creem webhook] checkout.completed without a usable report id");
    }
  }

  // Always 200 for a valid signature, so CREEM does not retry events we don't act on.
  return Response.json({ received: true });
}
