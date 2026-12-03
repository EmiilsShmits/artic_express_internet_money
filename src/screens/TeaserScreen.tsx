/**
 * SCREEN 3: Teaser. Owner: UX.
 * Shown when the report is done and still locked.
 * Free findings arrive in full. Locked findings arrive with id and title only:
 * the paid fields are not in the data at all, so there is nothing to hide with styling.
 * A locked finding with `help` also names the agent (report.agents) that can do the work after unlocking.
 */
import type { Report } from "@/lib/contract";
import { PlaceholderFrame, RawData } from "./Placeholder";

export type TeaserScreenProps = {
  report: Report;
  /** Call when the owner clicks Unlock. Sends the browser to the checkout. */
  onUnlock: () => void;
  /** true while the checkout is being opened. */
  busy: boolean;
  /** Message to show if opening the checkout failed. */
  error?: string;
};

export default function TeaserScreen({ report, onUnlock, busy, error }: TeaserScreenProps) {
  return (
    <PlaceholderFrame file="TeaserScreen.tsx" title={report.business?.name ?? "Your results"}>
      {report.sections.map((section) => (
        <section key={section.id} className="mb-5">
          <h2 className="font-semibold">
            {section.title} <span className="font-normal text-neutral-500">· {section.summary}</span>
          </h2>
          <ul className="mt-1 flex flex-col gap-1">
            {section.findings.map((finding) => {
              const helper = !finding.free && finding.help ? report.agents?.[finding.help] : undefined;
              return (
                <li key={finding.id}>
                  {finding.free ? "🆓" : "🔒"} {finding.title}
                  {helper ? (
                    <p className="text-xs text-neutral-500">After unlocking: {helper.label}</p>
                  ) : null}
                  {finding.detail ? <p className="text-sm text-neutral-600">{finding.detail}</p> : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <button
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        onClick={onUnlock}
        disabled={busy}
      >
        {busy ? "Opening checkout…" : "Unlock everything"}
      </button>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <RawData data={report} />
    </PlaceholderFrame>
  );
}
