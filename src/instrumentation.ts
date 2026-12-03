/**
 * Runs once when the server process starts (a Next.js convention).
 * With APP_ROLE=worker this process becomes the worker: it runs the agents' jobs from the queue.
 * See src/lib/queue.ts for the three roles.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.APP_ROLE === "worker") {
    const { startWorker } = await import("./lib/worker");
    startWorker();
  }
}
