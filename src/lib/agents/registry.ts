/**
 * Looks agents up and checks that each one is filled in correctly. Owner: pipeline.
 * The list of agents itself is src/agents/index.ts.
 */
import { agents } from "@/agents";
import { QuestionSchema } from "../contract";
import type { CardAgent } from "./types";

const ID = /^[a-z0-9][a-z0-9-]*$/;

// An agent must never collect secrets from the owner. Questions that look like they do are refused.
const ASKS_FOR_SECRET =
  /pass(word|code|phrase)|parole|\blog[- ]?in\b|pin code|api[- ]?key|\btoken\b|card number|cvv|\biban\b/i;

/** true if the question looks like it asks for a password, login or key. Such questions are never shown. */
export function asksForSecret(question: { id: string; label: string; placeholder?: string }): boolean {
  return ASKS_FOR_SECRET.test(`${question.id} ${question.label} ${question.placeholder ?? ""}`);
}

export function allAgents(): CardAgent[] {
  return agents;
}

export function getAgent(id: string): CardAgent | undefined {
  return agents.find((agent) => agent.id === id);
}

/** The agent, if it exists and has a help part. */
export function getHelpAgent(id: string): (CardAgent & { help: NonNullable<CardAgent["help"]> }) | undefined {
  const agent = getAgent(id);
  return agent?.help ? (agent as CardAgent & { help: NonNullable<CardAgent["help"]> }) : undefined;
}

/**
 * Problems in the registry, in plain words, one per line. Empty when everything is fine.
 * `providerIds` are the providers that exist, so a typo in `help.provider` is caught.
 */
export function checkAgents(providerIds: string[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();

  for (const agent of agents) {
    const name = `Agent "${agent.id}"`;
    if (!ID.test(agent.id)) problems.push(`${name}: id must be lowercase letters, numbers and dashes.`);
    if (seen.has(agent.id)) problems.push(`${name}: two agents use this id.`);
    seen.add(agent.id);
    if (!agent.title?.trim()) problems.push(`${name}: has no title.`);
    if (!agent.research && !agent.help) problems.push(`${name}: has neither a research nor a help part.`);

    if (agent.help) {
      if (agent.help.provider && !providerIds.includes(agent.help.provider)) {
        problems.push(`${name}: provider "${agent.help.provider}" does not exist in src/lib/providers/.`);
      }
      const questionIds = new Set<string>();
      for (const question of agent.help.questions ?? []) {
        const parsed = QuestionSchema.safeParse(question);
        if (!parsed.success) {
          problems.push(`${name}: question "${question.id}": ${parsed.error.issues[0]?.message}`);
          continue;
        }
        if (questionIds.has(question.id))
          problems.push(`${name}: two questions use the id "${question.id}".`);
        questionIds.add(question.id);
        if (question.type === "choice" && !question.options?.length) {
          problems.push(`${name}: question "${question.id}" is a choice without options.`);
        }
        if (asksForSecret(question)) {
          problems.push(
            `${name}: question "${question.id}" looks like it asks for a password, login or key. It is left out of the form.`,
          );
        }
      }
    }
  }
  return problems;
}
