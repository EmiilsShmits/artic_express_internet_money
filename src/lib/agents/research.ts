/**
 * The research runner. Owner: pipeline.
 *
 * Runs the research part of every agent in src/agents/index.ts at the same time
 * and puts their cards together into one result.
 * One agent that fails, takes too long or returns a wrong shape loses only its own card.
 */
import {
  CardResearchSchema,
  type Business,
  type ResearchInput,
  type ResearchResult,
  type Section,
} from "../contract";
import { createBudget, makeTools, type Budget } from "../tools";
import { allAgents, getHelpAgent } from "./registry";
import type { CardAgent } from "./types";

/** The waiting screen's lines, one per key. The job decides where they are stored. */
export type ProgressBoard = {
  /** Adds the line for `key` the first time, changes its label afterwards. */
  set(key: string, label: string): void;
  /** Ticks the line for `key`. */
  done(key: string): void;
};

const agentTimeout = Number(process.env.AGENT_TIMEOUT_MS);
/** How long one agent's research may take. */
export const AGENT_TIMEOUT_MS = Number.isFinite(agentTimeout) && agentTimeout > 0 ? agentTimeout : 150_000;

type Outcome = { section?: Section; business?: Business; error?: string };

function timeLimit<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`took longer than ${Math.round(ms / 1000)} seconds`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

/** Checks what one agent returned and turns it into its card. Throws, naming the field, on a wrong shape. */
function toCard(agent: CardAgent, returned: unknown): Outcome {
  const parsed = CardResearchSchema.safeParse(returned);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "(whole result)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`returned a wrong shape. ${issues}`);
  }

  // Finding ids must be unique in the whole report, so each one carries its agent's id in front.
  const prefix = `${agent.id}.`;
  const seen = new Set<string>();
  const findings = parsed.data.findings.map((finding, index) => {
    const id = finding.id.startsWith(prefix) ? finding.id : prefix + finding.id;
    if (seen.has(id)) {
      throw new Error(
        `returned a wrong shape. findings.${index}.id: "${finding.id}" is used by two findings`,
      );
    }
    seen.add(id);
    return { ...finding, id };
  });

  const business = parsed.data.business;
  if (findings.length === 0) return { business }; // nothing to show: no card
  return {
    business,
    section: {
      id: agent.id,
      title: agent.title || agent.id,
      agent: agent.id,
      summary: parsed.data.summary,
      findings,
    },
  };
}

async function runAgent(
  agent: CardAgent,
  input: ResearchInput,
  board: ProgressBoard,
  budget: Budget,
): Promise<Outcome> {
  const research = agent.research;
  if (!research) return {};

  let ended = false;
  board.set(agent.id, agent.title);
  try {
    const tools = makeTools({
      agentId: agent.id,
      budget,
      // An agent that was stopped for taking too long may still be working: ignore it from then on.
      onProgress: (label) => {
        if (!ended) board.set(agent.id, label);
      },
    });
    const returned = await timeLimit(
      Promise.resolve().then(() => research(input, tools)),
      AGENT_TIMEOUT_MS,
    );
    return toCard(agent, returned);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[agent ${agent.id}] failed: ${message}`);
    return { error: `${agent.title}: ${message}` };
  } finally {
    ended = true;
    board.done(agent.id);
  }
}

/** The helper every finding gets when its own agent names none. Skipped if no such agent is registered. */
export const DEFAULT_HELP = "fix-help";

/**
 * Gives every finding without a helper the default one (DEFAULT_HELP), and removes `help` from
 * findings that point to an agent without a help part, so the screens never show a help button that can't work.
 */
export function cleanResult(result: ResearchResult): ResearchResult {
  return {
    ...result,
    sections: result.sections.map((section) => ({
      ...section,
      findings: section.findings.map((finding) => {
        if (finding.help === undefined) {
          return getHelpAgent(DEFAULT_HELP) ? { ...finding, help: DEFAULT_HELP } : finding;
        }
        if (getHelpAgent(finding.help)) return finding;
        console.warn(
          `[agent ${section.agent ?? section.id}] finding "${finding.id}": help "${finding.help}" is not an agent that offers help, removed`,
        );
        const withoutHelp = { ...finding };
        delete withoutHelp.help;
        return withoutHelp;
      }),
    })),
  };
}

/** Runs every agent's research at the same time and returns all cards, in the order of the agent list. */
export async function runResearch(input: ResearchInput, board: ProgressBoard): Promise<ResearchResult> {
  const agents = allAgents().filter((agent) => agent.research);

  // runAgent never throws, so one agent can't stop the others.
  // Each agent gets its own call allowance, so a greedy agent cannot use up another agent's.
  const outcomes = await Promise.all(agents.map((agent) => runAgent(agent, input, board, createBudget())));

  const sections = outcomes.flatMap((outcome) => (outcome.section ? [outcome.section] : []));
  const business = outcomes.find((outcome) => outcome.business)?.business;

  if (sections.length === 0) {
    const firstError = outcomes.find((outcome) => outcome.error)?.error;
    throw new Error(
      firstError
        ? `The research did not produce any results. First problem: ${firstError}`
        : "The research did not produce any results: nothing was found to report.",
    );
  }

  return cleanResult({ ...(business ? { business } : {}), sections });
}
