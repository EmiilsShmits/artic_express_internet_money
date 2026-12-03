/**
 * Runs one research job in the background and writes the outcome into the report. Owner: pipeline.
 * Needs a server process that stays alive while the job runs.
 *
 * The research itself is src/lib/agents/research.ts: every agent runs at the same time
 * and has its own line on the waiting screen.
 */
import { promises as fs } from "fs";
import path from "path";
import { adkEnabled, runAdkResearch } from "./agents/adk";
import { cleanResult, runResearch, type ProgressBoard } from "./agents/research";
import { ResearchResultSchema, type ProgressLine, type ResearchResult } from "./contract";
import { readCached, writeCached } from "./cache";
import { updateReport, type StoredReport } from "./store";

const researchTimeout = Number(process.env.RESEARCH_TIMEOUT_MS);
export const RESEARCH_TIMEOUT_MS =
  Number.isFinite(researchTimeout) && researchTimeout > 0 ? researchTimeout : 5 * 60_000;

const PREPARED_DIR = path.join(process.cwd(), "fixtures", "prepared");

type Prepared = ResearchResult & { progress?: string[]; stepMs?: number };

/** What the waiting screen says while a stored result is loaded. */
const CACHED_STEPS = ["We checked this website earlier today", "Loading what we found", "Putting your plan in order"];
const MIN_FINDINGS_TO_STORE = 4;

/**
 * Demo safety net: if fixtures/prepared/<hostname>.json exists for the entered URL,
 * that result is replayed with realistic timing instead of running live research.
 * Turn off with REPLAY=off.
 */
async function findPrepared(url: string): Promise<Prepared | null> {
  if (process.env.REPLAY === "off") return null;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(PREPARED_DIR, `${host}.json`), "utf8")) as Prepared;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new Error(`fixtures/prepared/${host}.json is not valid JSON`);
  }
}

async function replay(prepared: Prepared, step: (label: string) => void): Promise<ResearchResult> {
  const steps = prepared.progress ?? ["Reading your website", "Researching", "Writing your results"];
  for (const label of steps) {
    step(label);
    await new Promise((resolve) => setTimeout(resolve, prepared.stepMs ?? 1500));
  }
  return { business: prepared.business, sections: prepared.sections };
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Research took longer than ${Math.round(ms / 1000)} seconds.`)),
      ms,
    );
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

function closeProgress(report: StoredReport) {
  for (const line of report.progress) line.done = true;
}

/**
 * The waiting screen's lines for one job, kept here and written into report.progress after every change.
 * Writes go through updateReport, which queues them per report, so they land in order.
 */
function makeProgress(id: string, existing: ProgressLine[], log: (message: string) => void) {
  const lines: ProgressLine[] = existing.map((line) => ({ ...line }));
  const indexOf = new Map<string, number>(); // board key -> position of its line
  let closed = false;

  const write = () => {
    const snapshot = lines.map((line) => ({ ...line }));
    updateReport(id, (report) => {
      report.progress = snapshot;
    }).catch((error) => log(`could not save progress: ${error instanceof Error ? error.message : error}`));
  };

  /** One line per key: used by live research, where every agent has its own line. */
  const board: ProgressBoard = {
    set(key, label) {
      if (closed) return;
      const index = indexOf.get(key);
      if (index === undefined) {
        indexOf.set(key, lines.length);
        lines.push({ label, done: false });
      } else {
        if (lines[index].label === label) return;
        lines[index].label = label;
      }
      log(`progress: ${key}: ${label}`);
      write();
    },
    done(key) {
      if (closed) return;
      const index = indexOf.get(key);
      if (index === undefined || lines[index].done) return;
      lines[index].done = true;
      write();
    },
  };

  /** Simple step-by-step lines: used by replay. Each new step ticks the ones before it. */
  const step = (label: string) => {
    if (closed) return;
    for (const line of lines) line.done = true;
    lines.push({ label, done: false });
    log(`progress: ${label}`);
    write();
  };

  /** After this, late calls (from an agent that is still working after the job ended) change nothing. */
  const close = () => {
    closed = true;
  };

  return { board, step, close };
}

export async function runJob(id: string): Promise<void> {
  const log = (message: string) => console.log(`[report ${id}] ${message}`);

  const started = await updateReport(id, (report) => {
    report.status = "running";
  });
  if (!started) return;
  log(`started for ${started.input.url}`);

  const progress = makeProgress(id, started.progress, log);

  try {
    const prepared = await findPrepared(started.input.url);
    if (prepared) log("using prepared result (replay)");
    // A result for the same website from earlier today, in today's format (src/lib/cache.ts). `fresh` skips it.
    const cached = prepared || started.fresh ? null : await readCached(started.input);
    if (cached) log("using the stored result for this website (cache)");
    let fellBack = false;

    // The built-in agents: plain functions in src/agents, run inside this process.
    const builtIn = () => withTimeout(runResearch(started.input, progress.board), RESEARCH_TIMEOUT_MS);
    // RESEARCH_ENGINE=adk: the agent team in the separate agent process (agent/service.py).
    // If that process is down or fails, the built-in agents run instead, so a check-up never ends empty.
    const agentTeam = () =>
      withTimeout(runAdkResearch(id, started.input, progress.board, log), RESEARCH_TIMEOUT_MS).catch((error) => {
        log(`agent team failed (${error instanceof Error ? error.message : error}), using the built-in agents`);
        fellBack = true;
        return builtIn();
      });

    const result = prepared
      ? await replay(prepared, progress.step)
      : cached
        ? await replay({ ...cached, progress: CACHED_STEPS, stepMs: 1000 }, progress.step)
        : adkEnabled()
        ? await agentTeam()
        : await builtIn();

    // The join between research and the rest. A wrong shape fails here, loudly.
    const parsed = ResearchResultSchema.safeParse(result);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .slice(0, 8)
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      throw new Error(`Research returned data that does not match the report contract. ${issues}`);
    }

    // Live research has done this already. A replayed result gets the same check here.
    const clean = cleanResult(parsed.data);

    // Keep a full live result for the next check-up of this website. Not a replay, not the fallback, not a thin result.
    const found = clean.sections.reduce((sum, section) => sum + section.findings.length, 0);
    if (!prepared && !cached && !fellBack && found >= MIN_FINDINGS_TO_STORE) {
      await writeCached(started.input, clean).catch((error) => log(`could not store the result: ${error}`));
    }

    progress.close();
    await updateReport(id, (report) => {
      closeProgress(report);
      report.status = "done";
      report.business = clean.business;
      report.sections = clean.sections;
    });
    log("done");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log(`failed: ${message}`);
    progress.close();
    await updateReport(id, (report) => {
      closeProgress(report);
      report.status = "failed";
      // The owner gets a plain sentence. The real reason is in the server log, and on screen while developing.
      report.error =
        process.env.NODE_ENV === "production"
          ? "We could not finish the research. Please start again."
          : message;
    });
  }
}
