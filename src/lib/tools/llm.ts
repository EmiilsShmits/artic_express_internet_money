/**
 * Model connection (Claude, via the official Anthropic SDK). Owner: pipeline. Server-side only.
 * Credentials come from the environment (ANTHROPIC_API_KEY). Model: ANTHROPIC_MODEL, default claude-opus-5-5.
 *
 *   llm      one call: prompt in, text out
 *   llmJson  one call that returns data in a given shape, with one retry if the shape is wrong
 */
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { LlmOptions } from "../contract";

let client: Anthropic | undefined;

/** Whether a model key is set. Never prints or returns the key. */
export function hasModelKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Throws a clear error when no model key is set. Called before anything is sent. */
export function requireModelKey(): void {
  if (!hasModelKey()) throw new Error("No model key is set (ANTHROPIC_API_KEY).");
}

function getClient(): Anthropic {
  requireModelKey();
  if (!client) {
    try {
      // An explicit time limit: without one the SDK refuses calls with a large maxTokens.
      client = new Anthropic({ timeout: 10 * 60_000 });
    } catch {
      throw new Error("No model key is set (ANTHROPIC_API_KEY).");
    }
  }
  return client;
}

export async function llm(prompt: string, opts: LlmOptions = {}): Promise<string> {
  const response = await getClient().beta.messages.create({
    model: process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5",
    max_tokens: opts.maxTokens ?? 16000,
    output_config: { effort: opts.effort ?? "medium" },
    // If the model declines a request, the API retries it on a fallback model inside the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    ...(opts.system ? { system: opts.system } : {}),
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("The model declined this request.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("The model's answer was cut off: raise maxTokens or ask for less in one call.");
  }

  let text = "";
  for (const block of response.content) {
    if (block.type === "text") text += block.text;
  }
  return text;
}

// ---------------------------------------------------------------------------
// llmJson
// ---------------------------------------------------------------------------

/** The instruction added to every llmJson prompt. Includes the expected shape when it can be described. */
function jsonInstruction(schema: z.ZodType): string {
  let shape = "";
  try {
    shape = `\nThe JSON must match this JSON Schema:\n${JSON.stringify(z.toJSONSchema(schema))}`;
  } catch {
    // Some shapes can't be written as a JSON Schema. The prompt then has to describe the shape itself.
  }
  return `## Answer format\nAnswer with JSON only: one JSON value, no code fences, no text before or after it.${shape}`;
}

/** Pieces of the answer that could be the JSON, most likely first. Tolerates code fences and text around it. */
function jsonCandidates(answer: string): string[] {
  const text = answer.trim();
  const candidates = [text];
  for (const match of text.matchAll(/```[a-zA-Z]*\s*([\s\S]*?)```/g)) {
    candidates.push(match[1].trim());
  }
  const pairs: [string, string][] = [
    ["{", "}"],
    ["[", "]"],
  ];
  for (const [open, close] of pairs) {
    const start = text.indexOf(open);
    const end = text.lastIndexOf(close);
    if (start !== -1 && end > start) candidates.push(text.slice(start, end + 1));
  }
  return candidates;
}

type Reading<T> = { ok: true; data: T } | { ok: false; problem: string };

/** Takes the JSON out of a model answer and checks it against the shape. */
function readJson<T>(answer: string, schema: z.ZodType<T>): Reading<T> {
  let problem = "The answer was not valid JSON.";
  let sawJson = false;
  for (const candidate of jsonCandidates(answer)) {
    let value: unknown;
    try {
      value = JSON.parse(candidate);
    } catch {
      continue;
    }
    const parsed = schema.safeParse(value);
    if (parsed.success) return { ok: true, data: parsed.data };
    if (!sawJson) {
      sawJson = true;
      problem = parsed.error.issues
        .slice(0, 5)
        .map((issue) => `Field "${issue.path.join(".") || "(whole answer)"}": ${issue.message}`)
        .join("; ");
    }
  }
  return { ok: false, problem };
}

/**
 * One model call that returns data in the shape of `schema`.
 * If the answer can't be read or has the wrong shape, asks ONE more time and says what was wrong.
 * Then throws an Error that names the failing field.
 *
 * `call` makes one model call. The toolbox passes its own, so that every attempt is counted.
 */
export async function llmJson<T>(
  prompt: string,
  schema: z.ZodType<T>,
  opts: LlmOptions = {},
  call: (prompt: string, opts: LlmOptions) => Promise<string> = llm,
): Promise<T> {
  requireModelKey();
  const ask = `${prompt}\n\n${jsonInstruction(schema)}`;

  const firstAnswer = await call(ask, opts);
  const first = readJson(firstAnswer, schema);
  if (first.ok) return first.data;

  const secondAnswer = await call(
    `${ask}\n\n## Your previous answer could not be used\nProblem: ${first.problem}\n\nPrevious answer:\n${firstAnswer.slice(0, 6000)}\n\nAnswer again with the corrected JSON only.`,
    opts,
  );
  const second = readJson(secondAnswer, schema);
  if (second.ok) return second.data;

  throw new Error(`The model's answer did not have the expected shape, twice in a row. ${second.problem}`);
}
