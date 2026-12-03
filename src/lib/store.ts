/**
 * Report storage. Everything else goes through getReport / saveReport / updateReport,
 * so the backing store (files today) can be swapped without touching other code.
 *
 * Files live in DATA_DIR (default .data/reports), one JSON file per report.
 * This needs one always-on server process with a writable disk.
 */
import { promises as fs } from "fs";
import path from "path";
import type { Report } from "./contract";

// `agents` is not stored: it is worked out from the registry each time the report is sent to the browser.
export type StoredReport = Omit<Report, "agents"> & {
  updatedAt: string;
  payment?: {
    provider: "stub" | "creem";
    checkoutId?: string;
    paidAt?: string;
    /** Last time we asked the payment provider for the status, to avoid hammering it. */
    lastCheckedAt?: string;
  };
};

const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), ".data", "reports");
const ID_PATTERN = /^[a-f0-9]{32}$/;

export function isValidId(id: string): boolean {
  return ID_PATTERN.test(id);
}

function fileFor(id: string): string {
  if (!isValidId(id)) throw new Error("invalid report id");
  return path.join(DATA_DIR, `${id}.json`);
}

export async function getReport(id: string): Promise<StoredReport | null> {
  if (!isValidId(id)) return null;
  try {
    const report = JSON.parse(await fs.readFile(fileFor(id), "utf8")) as StoredReport;
    report.help ??= {}; // reports saved before help existed
    return report;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function saveReport(report: StoredReport): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  report.updatedAt = new Date().toISOString();
  const target = fileFor(report.id);
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(temp, JSON.stringify(report, null, 2), "utf8");
  await fs.rename(temp, target); // atomic: readers never see a half-written file
}

// One queue per report id, so a progress update and a payment unlock can't overwrite each other.
// Kept on globalThis so dev-server reloads don't lose it.
const queues: Map<string, Promise<unknown>> = ((
  globalThis as { __reportQueues?: Map<string, Promise<unknown>> }
).__reportQueues ??= new Map());

/** Read, change and save a report as one step. Returns the saved report, or null if it doesn't exist. */
export function updateReport(
  id: string,
  change: (report: StoredReport) => void,
): Promise<StoredReport | null> {
  const previous = queues.get(id) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(async () => {
      const report = await getReport(id);
      if (!report) return null;
      change(report);
      await saveReport(report);
      return report;
    });
  queues.set(id, next);
  void next.finally(() => {
    if (queues.get(id) === next) queues.delete(id);
  });
  return next;
}
