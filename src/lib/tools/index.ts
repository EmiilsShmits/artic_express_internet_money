/**
 * Builds the toolbox one agent gets for one run. Owner: pipeline.
 *
 * Every agent gets its own toolbox: its own progress line, knowledge, skills and call allowance
 * (MAX_WEB_CALLS_PER_RUN search/fetch calls and MAX_LLM_CALLS_PER_RUN model calls per agent per run),
 * so one agent can never use up what another agent needs.
 */
import type { LlmOptions } from "../contract";
import { loadKnowledge, loadSkill } from "../agents/load";
import type { AgentTools } from "../agents/types";
import { fetchPage, search } from "./keenable";
import { hasModelKey, llm, llmJson, requireModelKey } from "./llm";

function limitFromEnv(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const MAX_WEB_CALLS = limitFromEnv("MAX_WEB_CALLS_PER_RUN", 60);
const MAX_LLM_CALLS = limitFromEnv("MAX_LLM_CALLS_PER_RUN", 20);

/** Counts the calls one agent makes in one run. Make one with createBudget(). */
export type Budget = { webCalls: number; llmCalls: number };

export function createBudget(): Budget {
  return { webCalls: 0, llmCalls: 0 };
}

export function makeTools(options: {
  /** The agent this toolbox is for: decides which knowledge.md and skills/ it reads. */
  agentId: string;
  onProgress: (label: string) => void;
  /** Leave out to give this toolbox a budget of its own. */
  budget?: Budget;
}): AgentTools {
  const { agentId, onProgress } = options;
  const budget = options.budget ?? createBudget();

  const countWeb = () => {
    if (budget.webCalls >= MAX_WEB_CALLS) {
      throw new Error(`This run reached its limit of ${MAX_WEB_CALLS} web searches and page reads.`);
    }
    budget.webCalls += 1;
  };

  const countLlm = () => {
    if (budget.llmCalls >= MAX_LLM_CALLS) {
      throw new Error(`This run reached its limit of ${MAX_LLM_CALLS} model calls.`);
    }
    budget.llmCalls += 1;
  };

  // One counted model call. llmJson uses it for each of its attempts.
  const countedLlm = async (prompt: string, opts?: LlmOptions) => {
    requireModelKey(); // no key: fail before anything is counted or sent
    countLlm();
    return llm(prompt, opts);
  };

  let knowledge: string | undefined;

  return {
    async search(query, opts) {
      countWeb();
      return search(query, opts);
    },
    async fetch(url, opts) {
      countWeb();
      return fetchPage(url, opts);
    },
    llm: countedLlm,
    llmJson(prompt, schema, opts) {
      return llmJson(prompt, schema, opts, countedLlm);
    },
    hasModel: hasModelKey(),
    progress: onProgress,
    // Read on first use, so a problem with the file shows up inside the agent that uses it.
    get knowledge() {
      return (knowledge ??= loadKnowledge(agentId));
    },
    skill(name) {
      return loadSkill(agentId, name);
    },
  };
}
