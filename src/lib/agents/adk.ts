/**
 * Client of the agent process (agent/service.py, Google ADK). Owner: pipeline.
 *
 * With RESEARCH_ENGINE=adk the research is done by a team of agents in a separate Python process.
 * This file is the whole contract between the two processes:
 *   POST {AGENT_SERVICE_URL}/v1/runs            { id, url, instagram? } -> { id }
 *   GET  {AGENT_SERVICE_URL}/v1/runs/:id/events  one JSON event per line until "done" or "failed"
 * The result has the same shape as the built-in agents' result (ResearchResult in ../contract.ts),
 * so storage, payment and the screens do not know which engine ran.
 */
import type { ResearchInput, ResearchResult } from "../contract";
import type { ProgressBoard } from "./research";

const AGENT_SERVICE_URL = (process.env.AGENT_SERVICE_URL ?? "http://127.0.0.1:8700").replace(/\/$/, "");
const START_TIMEOUT_MS = 10_000;

export function adkEnabled(): boolean {
  return process.env.RESEARCH_ENGINE === "adk";
}

type AgentEvent =
  | { type: "progress"; key: string; label?: string; done?: boolean }
  | { type: "finding"; key: string; id: string; title: string }
  | { type: "done"; result: ResearchResult; stats?: Record<string, unknown> }
  | { type: "failed"; error: string };

/** Reads a response body line by line. Each line is one JSON event. */
async function* eventsOf(response: Response): AsyncGenerator<AgentEvent> {
  if (!response.body) throw new Error("the agent service sent no events");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    let end: number;
    while ((end = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (line) yield JSON.parse(line) as AgentEvent;
    }
    if (done) break;
  }
  if (buffer.trim()) yield JSON.parse(buffer) as AgentEvent;
}

/**
 * Runs one check-up in the agent process and follows it. Progress goes to the waiting screen's lines.
 * Throws when the service cannot be reached, fails, or ends without a result: the caller then falls back.
 */
export async function runAdkResearch(
  reportId: string,
  input: ResearchInput,
  board: ProgressBoard,
  log: (message: string) => void,
): Promise<ResearchResult> {
  const lines = new Set<string>();
  try {
    const start = () =>
      fetch(`${AGENT_SERVICE_URL}/v1/runs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reportId, url: input.url, ...(input.instagram ? { instagram: input.instagram } : {}) }),
        signal: AbortSignal.timeout(START_TIMEOUT_MS),
      });
    // Right after a restart the agent process needs a few seconds before it answers: wait for it, up to 20 seconds.
    let started: Response | undefined;
    for (let attempt = 0; !started; attempt += 1) {
      try {
        started = await start();
      } catch (error) {
        if (attempt >= 9) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
    if (!started.ok) throw new Error(`the agent service answered ${started.status}`);

    const stream = await fetch(`${AGENT_SERVICE_URL}/v1/runs/${encodeURIComponent(reportId)}/events`, {
      headers: { Accept: "application/x-ndjson" },
    });
    if (!stream.ok) throw new Error(`the agent service answered ${stream.status} for the events`);

    for await (const event of eventsOf(stream)) {
      if (event.type === "progress") {
        if (event.label) {
          lines.add(event.key);
          board.set(event.key, event.label);
        }
        if (event.done) board.done(event.key);
      } else if (event.type === "done") {
        log(`agent team finished: ${JSON.stringify(event.stats ?? {})}`);
        return event.result;
      } else if (event.type === "failed") {
        throw new Error(event.error);
      }
    }
    throw new Error("the agent service stopped without a result");
  } finally {
    for (const key of lines) board.done(key);
  }
}
