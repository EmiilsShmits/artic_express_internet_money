/**
 * The help runner. Owner: pipeline.
 *
 * When the owner presses the help button on a finding and answers the agent's questions:
 *   startHelp  checks the request and stores a help run with status "running"
 *   runHelp    runs the agent's help part in the background and stores what it delivers
 * The screens read the outcome from GET /api/reports/:id (`help`, by finding id).
 */
import {
  HelpResultSchema,
  QuestionSchema,
  type AgentInfo,
  type Finding,
  type HelpRun,
  type Question,
  type Section,
} from "../contract";
import { getProvider, providers } from "../providers";
import { jobsRunHere } from "../queue";
import { getReport, updateReport, type StoredReport } from "../store";
import { makeTools } from "../tools";
import { asksForSecret, checkAgents, getHelpAgent } from "./registry";
import type { HelpContext } from "./types";

type HelpAgent = NonNullable<ReturnType<typeof getHelpAgent>>;

function positiveNumber(value: string | undefined, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

/** How long one help run may take before it is stopped. */
export const HELP_TIMEOUT_MS = positiveNumber(process.env.HELP_TIMEOUT_MS, 180_000);

const MAX_ANSWER_LENGTH = 2000;
const MAX_PROGRESS_LABEL = 200;

// ---------------------------------------------------------------------------
// Registry check, logged once so a wrongly filled-in agent is noticed in the server log
// ---------------------------------------------------------------------------

/** Problems in the agent list, in plain words. Empty when everything is fine. Logs them when they change. */
export function agentProblems(): string[] {
  const problems = checkAgents(Object.keys(providers));
  const memory = globalThis as { __agentProblemsLogged?: string };
  const text = problems.join("\n");
  if (text !== (memory.__agentProblemsLogged ?? "")) {
    memory.__agentProblemsLogged = text;
    for (const problem of problems) console.error(`[agents] ${problem}`);
  }
  return problems;
}

agentProblems();

// ---------------------------------------------------------------------------
// What the screens need to know about the agents
// ---------------------------------------------------------------------------

function questionsOf(agent: HelpAgent): Question[] {
  // A wrongly written question, or one that asks for a password or login, is left out here; checkAgents reports it.
  return (agent.help.questions ?? []).flatMap((question) => {
    const parsed = QuestionSchema.safeParse(question);
    return parsed.success && !asksForSecret(parsed.data) ? [parsed.data] : [];
  });
}

export function agentInfo(agent: HelpAgent): AgentInfo {
  const provider = agent.help.provider ? getProvider(agent.help.provider) : undefined;
  return {
    id: agent.id,
    title: agent.title,
    label: agent.help.label,
    ...(agent.help.description ? { description: agent.help.description } : {}),
    ...(provider ? { provider: { id: provider.id, name: provider.name } } : {}),
    questions: questionsOf(agent),
  };
}

/** Every agent that a finding in these cards points to with `help`, by agent id. */
export function agentsFor(sections: Section[]): Record<string, AgentInfo> {
  const found = new Map<string, AgentInfo>();
  for (const section of sections) {
    for (const finding of section.findings) {
      if (!finding.help || found.has(finding.help)) continue;
      const agent = getHelpAgent(finding.help);
      if (agent) found.set(agent.id, agentInfo(agent));
    }
  }
  return Object.fromEntries(found);
}

// ---------------------------------------------------------------------------
// Starting a help run
// ---------------------------------------------------------------------------

type Target = { section: Section; finding: Finding; agent: HelpAgent };

/** The finding with this id that has a help agent, with its card. */
function findTarget(report: StoredReport, findingId: string): Target | undefined {
  for (const section of report.sections) {
    for (const finding of section.findings) {
      if (finding.id !== findingId || !finding.help) continue;
      const agent = getHelpAgent(finding.help);
      if (agent) return { section, finding, agent };
    }
  }
  return undefined;
}

function runFor(report: StoredReport, findingId: string): HelpRun | undefined {
  return Object.hasOwn(report.help, findingId) ? report.help[findingId] : undefined;
}

/** true when a run says "running" but has not been updated for so long that its work must be lost. */
export function isStaleRun(run: HelpRun, now = Date.now()): boolean {
  if (run.status !== "running") return false;
  const updated = Date.parse(run.updatedAt);
  // Last written before this server process started: the work was lost in a restart.
  // (Only when the work ran in this process. With a separate worker, this process restarting says nothing.)
  const beforeRestart = jobsRunHere() && updated < now - process.uptime() * 1000;
  return !Number.isFinite(updated) || beforeRestart || now - updated > HELP_TIMEOUT_MS + 60_000;
}

type Problem = { ok: false; status: number; error: string };
const problem = (status: number, error: string): Problem => ({ ok: false, status, error });

function cleanAnswers(
  agent: HelpAgent,
  raw: unknown,
): { ok: true; answers: Record<string, string> } | Problem {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return problem(400, "Please answer the questions first.");
  }
  const given = raw as Record<string, unknown>;
  const answers: Record<string, string> = {};

  for (const question of questionsOf(agent)) {
    const value = Object.hasOwn(given, question.id) ? given[question.id] : undefined;
    if (value !== undefined && value !== null && typeof value !== "string") {
      return problem(400, `Please answer in plain text: "${question.label}".`);
    }
    const text = typeof value === "string" ? value.trim().slice(0, MAX_ANSWER_LENGTH).trim() : "";
    if (!text) {
      if (question.required) return problem(400, `Please answer this question: "${question.label}".`);
      continue;
    }
    if (question.type === "choice" && !(question.options ?? []).includes(text)) {
      return problem(400, `Please pick one of the options for: "${question.label}".`);
    }
    answers[question.id] = text;
  }
  return { ok: true, answers };
}

/** Every check for one help request, in order. Used before and inside the write. */
function checkRequest(
  report: StoredReport | null,
  findingId: string,
  rawAnswers: unknown,
): { ok: true; agent: HelpAgent; answers: Record<string, string> } | Problem {
  if (!report) return problem(404, "Report not found.");
  if (report.status !== "done") return problem(409, "Your results are not ready yet.");
  const target = findTarget(report, findingId);
  if (!target) return problem(404, "There is no help available for this item.");
  if (!report.unlocked) return problem(402, "Unlock your results first.");
  const current = runFor(report, findingId);
  if (current?.status === "running" && !isStaleRun(current)) {
    return problem(409, "We are already working on this. Please wait a moment.");
  }
  const cleaned = cleanAnswers(target.agent, rawAnswers);
  if (!cleaned.ok) return cleaned;
  return { ok: true, agent: target.agent, answers: cleaned.answers };
}

/**
 * Checks a help request and stores it as "running". Does not start the work: call runHelp after it.
 * An earlier finished or failed run for the same finding is replaced.
 */
export async function startHelp(
  reportId: string,
  findingId: string,
  rawAnswers: unknown,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  // "__proto__" as a key would not be stored as a normal entry.
  if (typeof findingId !== "string" || !findingId || findingId === "__proto__") {
    return problem(404, "There is no help available for this item.");
  }

  // First look without writing, so a refused request leaves the report untouched.
  const first = checkRequest(await getReport(reportId), findingId, rawAnswers);
  if (!first.ok) return first;

  // Then check again and write as ONE step: two quick clicks cannot start two runs.
  let outcome: { ok: true } | Problem = problem(404, "Report not found.");
  await updateReport(reportId, (report) => {
    const checked = checkRequest(report, findingId, rawAnswers);
    if (!checked.ok) {
      outcome = checked;
      return;
    }
    const now = new Date().toISOString();
    report.help[findingId] = {
      agent: checked.agent.id,
      status: "running",
      progress: [],
      answers: checked.answers,
      startedAt: now,
      updatedAt: now,
    };
    outcome = { ok: true };
  });
  return outcome;
}

// ---------------------------------------------------------------------------
// Running it
// ---------------------------------------------------------------------------

class HelpTimeout extends Error {}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new HelpTimeout(`took longer than ${Math.round(ms / 1000)} seconds`)),
      ms,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Does the work for a help run that startHelp stored. Never throws: the outcome,
 * good or bad, is written into the report as status "done" or "failed".
 */
export async function runHelp(reportId: string, findingId: string): Promise<void> {
  // Finding ids can come from a model, so keep them on one line in the log.
  const tag = `[help ${reportId} ${String(findingId).replace(/\s+/g, " ").slice(0, 80)}]`;
  const log = (message: string) => console.log(`${tag} ${message}`);

  try {
    const report = await getReport(reportId);
    const run = report ? runFor(report, findingId) : undefined;
    if (!report || !run || run.status !== "running") {
      log("nothing to do: no running help request found");
      return;
    }
    const startedAt = run.startedAt;

    // Changes only the run this call started. If it was replaced or closed meanwhile, nothing is written.
    const change = (apply: (current: HelpRun) => void) =>
      updateReport(reportId, (stored) => {
        const current = runFor(stored, findingId);
        if (!current || current.status !== "running" || current.startedAt !== startedAt) return;
        apply(current);
        current.updatedAt = new Date().toISOString();
      });

    const fail = async (error: string, reason: string) => {
      console.error(`${tag} failed: ${reason}`);
      await change((current) => {
        for (const line of current.progress) line.done = true;
        current.status = "failed";
        current.error = error;
        delete current.result;
      });
    };

    const target = findTarget(report, findingId);
    if (!target || target.agent.id !== run.agent) {
      await fail(
        "This help is no longer available. Please try again later.",
        "the finding or its agent no longer exists",
      );
      return;
    }
    const { agent, section, finding } = target;
    log(`started with agent "${agent.id}"`);

    const onProgress = (label: string) => {
      const text = String(label).trim().slice(0, MAX_PROGRESS_LABEL);
      if (!text) return;
      log(`progress: ${text}`);
      void change((current) => {
        for (const line of current.progress) line.done = true;
        if (current.progress.at(-1)?.label === text) {
          current.progress.at(-1)!.done = false; // same step again: keep one line
        } else {
          current.progress.push({ label: text, done: false });
        }
      }).catch((error) => console.error(`${tag} could not save progress: ${String(error)}`));
    };

    let delivered: unknown;
    try {
      const context: HelpContext = {
        input: report.input,
        business: report.business,
        section,
        finding,
        answers: run.answers,
        tools: makeTools({ agentId: agent.id, onProgress }),
        provider: agent.help.provider ? getProvider(agent.help.provider) : undefined,
      };
      // Wrapped so an agent that throws before its first await is caught here too.
      delivered = await withTimeout(
        Promise.resolve().then(() => agent.help.run(context)),
        HELP_TIMEOUT_MS,
      );
    } catch (error) {
      if (error instanceof HelpTimeout) {
        await fail("This took too long, so we stopped. Please try again.", error.message);
      } else {
        const reason = error instanceof Error ? error.message : String(error);
        await fail("Something went wrong while working on this. Please try again.", reason);
      }
      return;
    }

    const parsed = HelpResultSchema.safeParse(delivered);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .slice(0, 8)
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      await fail(
        "Something went wrong while preparing your result. Please try again.",
        `agent "${agent.id}" returned data that does not match HelpResultSchema. ${issues}`,
      );
      return;
    }

    await change((current) => {
      for (const line of current.progress) line.done = true;
      current.status = "done";
      current.result = parsed.data;
      delete current.error;
    });
    log("done");
  } catch (error) {
    // Reading or writing the report itself failed. GET /api/reports/:id closes the run once it is stale.
    console.error(`${tag} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Marks help runs as failed that say "running" but stopped updating (server restart or crash),
 * so the screen does not wait forever. Returns the report, saved again if anything changed.
 */
export async function closeStaleHelp(report: StoredReport): Promise<StoredReport> {
  if (!Object.values(report.help).some((run) => isStaleRun(run))) return report;
  const saved = await updateReport(report.id, (stored) => {
    const now = new Date().toISOString();
    for (const run of Object.values(stored.help)) {
      if (!isStaleRun(run)) continue;
      for (const line of run.progress) line.done = true;
      run.status = "failed";
      run.error = "The work was interrupted. Please try again.";
      run.updatedAt = now;
    }
  });
  return saved ?? report;
}
