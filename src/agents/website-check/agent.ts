/**
 * EXAMPLE AGENT (stub): research only. Owner: research.
 * Shows the smallest useful agent: it produces one card and offers no help.
 * Replace the body of `research` with real work, or delete this folder and its line in ../index.ts.
 */
import type { CardAgent } from "@/lib/agents/types";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const agent: CardAgent = {
  id: "website-check",
  title: "Your website",

  async research(input, tools) {
    tools.progress("Reading your website");
    await pause(1500);
    tools.progress("Comparing it with what works for businesses like yours");
    await pause(1500);

    // Real version: tools.fetch(input.url), then tools.llmJson(...) with tools.knowledge as the system text.
    return {
      business: { name: new URL(input.url).hostname, summary: "Placeholder summary (stub agent)." },
      summary: "2 things found",
      findings: [
        {
          id: "free-example",
          title: "Example finding shown for free",
          free: true,
          detail: "Placeholder explanation of the finding.",
          sources: [{ url: input.url, title: "Your website", date: new Date().toISOString().slice(0, 10) }],
          fix: { label: "Suggested text", before: "Old text", after: "New text" },
        },
        {
          id: "locked-example",
          title: "Example locked finding",
          detail: "Placeholder paid explanation. Only sent to the browser after payment.",
        },
      ],
    };
  },
};

export default agent;
