/**
 * THE WORKER: the process that runs the agents when APP_ROLE=worker. Owner: pipeline.
 *
 * Started once from src/instrumentation.ts. It takes tickets from the queue (src/lib/queue.ts)
 * and runs the same functions the web server runs in one-process mode: runJob for research,
 * runHelp for a help request. Results go into the report file, where the web server reads them.
 *
 * WORKER_MAX_JOBS (default 4) is how many jobs run at the same time in this process.
 * Need more? Start a second worker process: the queue hands each ticket to only one of them.
 * Heavy work inside one agent (many subagents, generated code) stays in this process and
 * cannot slow down the screens, which are served by the web process.
 */
import { runHelp } from "./agents/help";
import { runJob } from "./jobs";
import { beat, claimNext, finish, recoverOrphans, type Ticket } from "./queue";
import { updateReport } from "./store";

const maxJobs = Number(process.env.WORKER_MAX_JOBS);
const MAX_JOBS = Number.isFinite(maxJobs) && maxJobs > 0 ? Math.floor(maxJobs) : 4;
const LOOK_EVERY_MS = 500;
const BEAT_EVERY_MS = 5_000;

const describe = (ticket: Ticket) =>
  `${ticket.kind} for report ${ticket.reportId}${ticket.attempt ? ` (attempt ${ticket.attempt})` : ""}`;

async function run(ticket: Ticket): Promise<void> {
  if (ticket.kind === "research") {
    // A second attempt starts clean: the lines of the interrupted run would show twice otherwise.
    if (ticket.attempt) {
      await updateReport(ticket.reportId, (report) => {
        report.status = "queued";
        report.progress = [];
      });
    }
    await runJob(ticket.reportId);
  } else {
    await runHelp(ticket.reportId, ticket.findingId);
  }
}

export function startWorker(): void {
  const memory = globalThis as { __workerStarted?: boolean };
  if (memory.__workerStarted) return; // dev-server reloads must not start a second loop
  memory.__workerStarted = true;

  let running = 0;
  let looking = false;

  const look = async () => {
    if (looking) return;
    looking = true;
    try {
      while (running < MAX_JOBS) {
        const claimed = await claimNext();
        if (!claimed) break;
        running += 1;
        console.log(`[worker] started ${describe(claimed.ticket)} (${running} of ${MAX_JOBS} running)`);
        void run(claimed.ticket)
          .catch((error) => console.error(`[worker] ${describe(claimed.ticket)} stopped:`, error))
          .finally(async () => {
            running -= 1;
            await finish(claimed);
          });
      }
    } catch (error) {
      console.error("[worker] could not read the queue:", error);
    } finally {
      looking = false;
    }
  };

  void (async () => {
    try {
      const back = await recoverOrphans();
      for (const ticket of back) console.log(`[worker] put back in line: ${describe(ticket)}`);
    } catch (error) {
      console.error("[worker] could not check for interrupted jobs:", error);
    }
    console.log(`[worker] ready, up to ${MAX_JOBS} jobs at the same time`);
    setInterval(() => void look(), LOOK_EVERY_MS);
    const heartbeat = () => beat(running).catch((error) => console.error("[worker] heartbeat failed:", error));
    void heartbeat();
    setInterval(() => void heartbeat(), BEAT_EVERY_MS);
  })();
}
