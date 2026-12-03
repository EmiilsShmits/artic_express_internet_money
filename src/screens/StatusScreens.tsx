/**
 * Small in-between screens. Owner: UX.
 * Loading, payment being confirmed, research failed, report not found.
 */
import Link from "next/link";
import type { Report } from "@/lib/contract";
import { PlaceholderFrame, RawData } from "./Placeholder";

export function LoadingScreen() {
  return (
    <PlaceholderFrame file="StatusScreens.tsx" title="Loading…">
      <p>One moment.</p>
    </PlaceholderFrame>
  );
}

/** Shown for a few seconds after the owner returns from checkout, until the payment is confirmed. */
export function PaymentPendingScreen() {
  return (
    <PlaceholderFrame file="StatusScreens.tsx" title="Checking your payment…">
      <p>This takes a few seconds.</p>
    </PlaceholderFrame>
  );
}

export function FailedScreen({ report }: { report: Report }) {
  return (
    <PlaceholderFrame file="StatusScreens.tsx" title="The research did not finish">
      <p className="mb-3 text-sm text-red-700">{report.error}</p>
      <Link className="underline" href="/">
        Start again
      </Link>
      <RawData data={report} />
    </PlaceholderFrame>
  );
}

export function NotFoundScreen() {
  return (
    <PlaceholderFrame file="StatusScreens.tsx" title="Report not found">
      <Link className="underline" href="/">
        Start a new one
      </Link>
    </PlaceholderFrame>
  );
}
