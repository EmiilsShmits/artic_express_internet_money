/**
 * SCREENS 5 + 6: Results and dashboard. Owner: UX.
 * Shown when the report is unlocked. Every finding arrives with all its fields.
 * The owner returns to this page by opening the same link again.
 *
 * A finding with `help` names an agent that can do the work for the owner. Its button, its
 * questions and its answer live in HelpPanel.tsx: report.agents[finding.help] says what the agent
 * offers, report.help[finding.id] is what it has done on this finding so far.
 */
import type { Report } from "@/lib/contract";
import HelpPanel from "./HelpPanel";
import { PlaceholderFrame, RawData } from "./Placeholder";

export type ResultsScreenProps = {
  report: Report;
  /**
   * Call when the owner asks an agent for help on a finding, with the answers to its questions.
   * Resolves when the agent has started; rejects with a message to show. The report then updates by itself.
   */
  onHelp: (findingId: string, answers: Record<string, string>) => Promise<void>;
};

export default function ResultsScreen({ report, onHelp }: ResultsScreenProps) {
  return (
    <PlaceholderFrame
      file="ResultsScreen.tsx"
      title={`${report.business?.name ?? "Your results"} (unlocked)`}
    >
      {report.sections.map((section) => (
        <section key={section.id} className="mb-5">
          <h2 className="font-semibold">{section.title}</h2>
          {section.findings.map((finding) => {
            const helper = finding.help ? report.agents?.[finding.help] : undefined;
            return (
              <article key={finding.id} className="mt-2 rounded border p-3">
                <h3 className="font-medium">{finding.title}</h3>
                {finding.detail ? <p className="text-sm">{finding.detail}</p> : null}
                {finding.fix ? (
                  <p className="mt-1 text-sm">
                    <strong>{finding.fix.label}:</strong> {finding.fix.before} → {finding.fix.after}
                  </p>
                ) : null}
                {finding.sources?.map((source) => (
                  <p key={source.url} className="text-xs text-neutral-600">
                    Source:{" "}
                    <a className="underline" href={source.url} target="_blank" rel="noreferrer">
                      {source.title ?? source.url}
                    </a>{" "}
                    {source.date}
                  </p>
                ))}
                {finding.partner ? (
                  <p className="mt-1 text-sm">
                    Partner:{" "}
                    <a className="underline" href={finding.partner.url} target="_blank" rel="noreferrer">
                      {finding.partner.name}
                    </a>{" "}
                    {finding.partner.offer}
                  </p>
                ) : null}
                {helper ? (
                  <HelpPanel
                    agent={helper}
                    run={report.help?.[finding.id]}
                    onSubmit={(answers) => onHelp(finding.id, answers)}
                  />
                ) : null}
              </article>
            );
          })}
        </section>
      ))}
      <RawData data={report} />
    </PlaceholderFrame>
  );
}
