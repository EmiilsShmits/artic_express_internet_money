/**
 * Payment logic: start a checkout, confirm it, unlock the report.
 *
 * Two modes:
 *   stub  - no keys needed. "Checkout" is a local test page. Default when CREEM_API_KEY is not set.
 *   creem - real CREEM checkout (test mode with a creem_test_ key).
 * Force one with PAYMENT_MODE=stub|creem.
 *
 * FREE_TRIAL=on (for debugging): every report opens by itself, nobody is sent to pay.
 * The payment mode and the CREEM keys stay as they are; remove FREE_TRIAL to take payment again.
 *
 * A report is unlocked only by the server: from the CREEM webhook, or by asking CREEM for the
 * checkout status when the user comes back. The redirect itself is never taken as proof.
 */
import { createCheckout, getCheckout, isPaid } from "./creem";
import { updateReport, type StoredReport } from "./store";

export type PaymentMode = "stub" | "creem";

export function paymentMode(): PaymentMode {
  const forced = process.env.PAYMENT_MODE;
  if (forced === "stub" || forced === "creem") return forced;
  return process.env.CREEM_API_KEY ? "creem" : "stub";
}

/** Plans the team can sell. Each maps to one CREEM product id, set in the environment. */
export const PLANS = {
  unlock: { productEnv: "CREEM_PRODUCT_UNLOCK" },
} as const;
export type Plan = keyof typeof PLANS;

export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && value in PLANS;
}

/** True while FREE_TRIAL=on: reports open without payment. */
export function freeTrial(): boolean {
  return process.env.FREE_TRIAL === "on";
}

/**
 * True while DEMO_UNLOCK=on: the found screen shows a small button (bottom right, or Alt+U) that opens a
 * report without payment (POST /api/demo/unlock). For showing the flow on stage: the CREEM payment page
 * is shown as usual, and the presenter opens the results with the button instead of typing a card.
 */
export function demoUnlock(): boolean {
  return process.env.DEMO_UNLOCK === "on";
}

/** With FREE_TRIAL=on, opens the report without payment. Otherwise returns it unchanged. */
export async function openIfFreeTrial(report: StoredReport): Promise<StoredReport> {
  if (!freeTrial() || report.unlocked) return report;
  return (await markPaid(report.id, "trial")) ?? report;
}

export async function markPaid(id: string, provider: PaymentMode | "trial"): Promise<StoredReport | null> {
  return updateReport(id, (report) => {
    if (report.unlocked) return; // webhook and return-check can both arrive; unlocking twice is harmless
    report.unlocked = true;
    report.payment = { ...report.payment, provider, paidAt: new Date().toISOString() };
    console.log(`[report ${id}] unlocked via ${provider}`);
  });
}

/** Returns the address to send the user to. */
export async function startCheckout(report: StoredReport, plan: Plan, origin: string): Promise<string> {
  if (paymentMode() === "stub") {
    await updateReport(report.id, (r) => {
      r.payment = { provider: "stub" };
    });
    return `${origin}/dev/checkout?report=${report.id}`;
  }

  const productId = process.env[PLANS[plan].productEnv];
  if (!productId) throw new Error(`${PLANS[plan].productEnv} is not set.`);

  const checkout = await createCheckout({
    productId,
    // No query string of our own: CREEM appends its own parameters (checkout_id, ...) on return.
    successUrl: `${origin}/r/${report.id}`,
    requestId: report.id,
    metadata: { reportId: report.id, plan },
  });
  if (!checkout.checkout_url) throw new Error("CREEM returned no checkout_url.");

  await updateReport(report.id, (r) => {
    r.payment = { provider: "creem", checkoutId: checkout.id };
  });
  return checkout.checkout_url;
}

const RECHECK_AFTER_MS = 2_000;

/** Asks CREEM whether the report's pending checkout was paid, and unlocks it if so. */
export async function confirmPayment(report: StoredReport): Promise<StoredReport> {
  const payment = report.payment;
  if (report.unlocked || payment?.provider !== "creem" || !payment.checkoutId) return report;

  const last = payment.lastCheckedAt ? Date.parse(payment.lastCheckedAt) : 0;
  if (Date.now() - last < RECHECK_AFTER_MS) return report;

  await updateReport(report.id, (r) => {
    if (r.payment) r.payment.lastCheckedAt = new Date().toISOString();
  });

  try {
    if (isPaid(await getCheckout(payment.checkoutId))) {
      return (await markPaid(report.id, "creem")) ?? report;
    }
  } catch (error) {
    console.error(`[report ${report.id}] payment check failed:`, error);
  }
  return report;
}
