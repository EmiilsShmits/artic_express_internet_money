/**
 * The job queue between the web server and the worker. Owner: pipeline.
 *
 * Why: research and help runs are long, and agents may start many calls, subagents or heavy work.
 * Run inside the web server, that work shares one process with the screens and the API.
 * With APP_ROLE set, the two are separate processes that only share the data folder:
 *
 *   APP_ROLE=all     (default) one process does everything, as before. Good for `npm run dev`.
 *   APP_ROLE=web     serves screens and API. Starting research or help only writes a ticket here.
 *   APP_ROLE=worker  takes tickets and runs the agents (src/lib/worker.ts). Serves nothing to the public.
 *
 * The queue is a folder, so it survives restarts and needs no extra software:
 *   <DATA_DIR>/queue/waiting/<time>-<random>.json     one file per job that waits, oldest first
 *   <DATA_DIR>/queue/claimed/<same name>.<pid>        a job a worker has taken (moved with rename: only one worker can win)
 *   <DATA_DIR>/queue/worker.json                      "I am alive", written by the worker every few seconds
 *
 * A worker that stops in the middle of a job leaves its ticket in claimed/. The next worker that
 * starts puts such tickets back in line once (`attempt`), so a deploy does not lose running research.
 */
import { promises as fs } from "fs";
import path from "path";
import { DATA_DIR } from "./store";

export type Role = "all" | "web" | "worker";

export function appRole(): Role {
  const role = process.env.APP_ROLE;
  return role === "web" || role === "worker" ? role : "all";
}

/** True when this process runs jobs itself instead of handing them to a worker. */
export function jobsRunHere(): boolean {
  return appRole() === "all";
}

export type Ticket = (
  | { kind: "research"; reportId: string }
  | { kind: "help"; reportId: string; findingId: string }
) & { attempt?: number };

export type Claimed = { file: string; ticket: Ticket };

const QUEUE_DIR = path.join(DATA_DIR, "queue");
const WAITING = path.join(QUEUE_DIR, "waiting");
const CLAIMED = path.join(QUEUE_DIR, "claimed");
const HEARTBEAT = path.join(QUEUE_DIR, "worker.json");
const MAX_ATTEMPTS = 2;

async function prepare(): Promise<void> {
  await fs.mkdir(WAITING, { recursive: true });
  await fs.mkdir(CLAIMED, { recursive: true });
}

/** Puts a job in line. Returns as soon as the ticket is on disk. */
export async function enqueue(ticket: Ticket): Promise<void> {
  await prepare();
  const name = `${String(Date.now()).padStart(15, "0")}-${Math.random().toString(36).slice(2, 10)}.json`;
  const temp = path.join(QUEUE_DIR, `${name}.tmp`);
  await fs.writeFile(temp, JSON.stringify(ticket), "utf8");
  await fs.rename(temp, path.join(WAITING, name)); // appears in waiting/ complete, never half-written
}

/** Takes the oldest waiting job, or returns null when nothing waits. Safe with several workers. */
export async function claimNext(): Promise<Claimed | null> {
  await prepare();
  const names = (await fs.readdir(WAITING)).filter((name) => name.endsWith(".json")).sort();
  for (const name of names) {
    const file = path.join(CLAIMED, `${name}.${process.pid}`);
    try {
      await fs.rename(path.join(WAITING, name), file);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue; // another worker was faster
      throw error;
    }
    try {
      return { file, ticket: JSON.parse(await fs.readFile(file, "utf8")) as Ticket };
    } catch {
      console.error(`[queue] ticket ${name} could not be read, dropped`);
      await fs.unlink(file).catch(() => {});
    }
  }
  return null;
}

/** The job is over (finished or failed for good): its ticket is removed. */
export async function finish(claimed: Claimed): Promise<void> {
  await fs.unlink(claimed.file).catch(() => {});
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0); // signal 0: only asks whether the process exists
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Called when a worker starts. Tickets claimed by a worker that no longer exists go back in line,
 * at most once each. Returns the tickets that were put back, so the worker can reset their reports.
 */
export async function recoverOrphans(): Promise<Ticket[]> {
  await prepare();
  const back: Ticket[] = [];
  for (const name of await fs.readdir(CLAIMED)) {
    const pid = Number(name.slice(name.lastIndexOf(".") + 1));
    if (Number.isInteger(pid) && pid !== process.pid && isAlive(pid)) continue; // its worker is still running
    const file = path.join(CLAIMED, name);
    try {
      const ticket = JSON.parse(await fs.readFile(file, "utf8")) as Ticket;
      const attempt = (ticket.attempt ?? 1) + 1;
      if (attempt <= MAX_ATTEMPTS) {
        const again = { ...ticket, attempt };
        await enqueue(again);
        back.push(again);
      } else {
        console.error(`[queue] ${ticket.kind} for report ${ticket.reportId} was interrupted twice, dropped`);
      }
    } catch {
      // unreadable ticket: nothing to put back
    }
    await fs.unlink(file).catch(() => {});
  }
  return back;
}

/** Written by the worker every few seconds, read by /api/health. */
export async function beat(running: number): Promise<void> {
  await prepare();
  const temp = `${HEARTBEAT}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify({ pid: process.pid, at: new Date().toISOString(), running }), "utf8");
  await fs.rename(temp, HEARTBEAT);
}

/** For /api/health: how the jobs run, how many wait, and when a worker last said it is alive. */
export async function queueStatus(): Promise<{
  runIn: "this process" | "worker";
  waiting: number;
  running: number;
  workerSeenSecondsAgo: number | null;
}> {
  if (jobsRunHere()) return { runIn: "this process", waiting: 0, running: 0, workerSeenSecondsAgo: null };
  const count = async (dir: string) => (await fs.readdir(dir).catch(() => [])).length;
  let seen: number | null = null;
  try {
    const beatFile = JSON.parse(await fs.readFile(HEARTBEAT, "utf8")) as { at: string };
    seen = Math.round((Date.now() - Date.parse(beatFile.at)) / 1000);
  } catch {
    // no worker has started yet
  }
  return { runIn: "worker", waiting: await count(WAITING), running: await count(CLAIMED), workerSeenSecondsAgo: seen };
}
