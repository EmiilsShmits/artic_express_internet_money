/**
 * Turns a stored report into what the browser is allowed to see. Owner: pipeline.
 * Paid fields are removed HERE, on the server. Hiding them in the page is not protection.
 * Payment details are never sent.
 */
import { agentsFor } from "./agents/help";
import type { AgentInfo, Finding, Report } from "./contract";
import type { StoredReport } from "./store";

/** A locked finding keeps its id, its title and its help button. Help is not paid content. */
function lockFinding(finding: Finding): Finding {
  return {
    id: finding.id,
    title: finding.title,
    free: false,
    ...(finding.help ? { help: finding.help } : {}),
  };
}

/** Removes a help button that points to an agent that no longer exists or offers no help. */
function withKnownHelp(finding: Finding, agents: Record<string, AgentInfo>): Finding {
  if (!finding.help || Object.hasOwn(agents, finding.help)) return finding;
  const copy = { ...finding };
  delete copy.help;
  return copy;
}

export function toPublicReport(stored: StoredReport): Report {
  const agents = agentsFor(stored.sections);
  return {
    id: stored.id,
    status: stored.status,
    progress: stored.progress,
    input: stored.input,
    business: stored.business,
    sections: stored.sections.map((section) => ({
      ...section,
      findings: section.findings.map((finding) =>
        withKnownHelp(stored.unlocked || finding.free ? finding : lockFinding(finding), agents),
      ),
    })),
    unlocked: stored.unlocked,
    agents,
    // Help only runs after payment, and what it delivers is paid content.
    help: stored.unlocked ? (stored.help ?? {}) : {},
    error: stored.error,
    createdAt: stored.createdAt,
  };
}
