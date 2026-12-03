/**
 * GET /api/health - what is connected right now. Owner: pipeline.
 * Shows on/off and names only, never key values.
 * `problems` lists what is filled in wrongly in the agent list, in plain words. Empty = fine.
 */
import { agentProblems } from "@/lib/agents/help";
import { listSkills, loadKnowledge } from "@/lib/agents/load";
import { allAgents } from "@/lib/agents/registry";
import { json } from "@/lib/http";
import { demoUnlock, freeTrial, paymentMode } from "@/lib/payments";
import { providers } from "@/lib/providers";
import { appRole, queueStatus } from "@/lib/queue";

// Once when this route loads, so a wrongly filled-in agent shows up in the server log (console.error).
agentProblems();

function agentList() {
  return allAgents().map((agent) => {
    let knowledge = false;
    let skills: string[] = [];
    try {
      knowledge = loadKnowledge(agent.id).length > 0;
      skills = listSkills(agent.id);
    } catch {
      // An agent with a wrong id has no folder to read. `problems` says so.
    }
    return {
      id: agent.id,
      title: agent.title,
      research: Boolean(agent.research),
      help: Boolean(agent.help),
      provider: agent.help?.provider ?? null,
      knowledge,
      skills,
    };
  });
}

function providerList() {
  return Object.values(providers).map((provider) => ({
    id: provider.id,
    name: provider.name,
    mode: provider.mode(),
  }));
}

export async function GET() {
  return json({
    ok: true,
    role: appRole(),
    // Where research and help run. With a worker: how many jobs wait and when the worker was last seen.
    jobs: await queueStatus(),
    payment: paymentMode(),
    // FREE_TRIAL=on: reports open without payment (debugging). The payment mode above stays as it is.
    freeTrial: freeTrial(),
    // DEMO_UNLOCK=on: the found screen has a small button that opens a report without payment (for demos).
    demoUnlock: demoUnlock(),
    creemProductSet: Boolean(process.env.CREEM_PRODUCT_UNLOCK),
    creemWebhookSecretSet: Boolean(process.env.CREEM_WEBHOOK_SECRET),
    keenable: process.env.KEENABLE_API_KEY ? "key" : "keyless",
    model: process.env.ANTHROPIC_API_KEY ? (process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5") : "no key",
    replay: process.env.REPLAY === "off" ? "off" : "on",
    appUrl: process.env.APP_URL ?? "(from request)",
    agents: agentList(),
    providers: providerList(),
    problems: agentProblems(),
  });
}
