/**
 * SCREEN 2: Research in progress. Owner: UX.
 * Shown while report.status is "queued" or "running". report.progress updates every 1.5 seconds.
 */
import type { Report } from "@/lib/contract";
import { PlaceholderFrame, RawData } from "./Placeholder";

export type ResearchScreenProps = { report: Report };

export default function ResearchScreen({ report }: ResearchScreenProps) {
  return (
    <PlaceholderFrame file="ResearchScreen.tsx" title="Researching…">
      <p className="mb-3 text-sm text-neutral-600">{report.input.url}</p>
      <ul className="flex flex-col gap-1">
        {report.progress.length === 0 ? <li>Starting…</li> : null}
        {report.progress.map((line, index) => (
          <li key={index}>
            {line.done ? "✓" : "…"} {line.label}
          </li>
        ))}
      </ul>
      <RawData data={report} />
    </PlaceholderFrame>
  );
}
