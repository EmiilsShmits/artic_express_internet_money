/**
 * TEMPLATE. Copy this folder to src/agents/<your-id>/, then add one line in ../index.ts.
 * This template is not in the list, so it never runs.
 *
 * Delete the part you don't need: an agent can have only `research`, only `help`, or both.
 * This template calls the model, so it needs ANTHROPIC_API_KEY in .env to produce a card.
 */
import { z } from "zod";
import type { CardAgent } from "@/lib/agents/types";

// The shape you want back from the model. tools.llmJson checks it for you.
const Ideas = z.object({
  ideas: z.array(z.object({ title: z.string(), why: z.string() })).max(3),
});

const ID = "your-id"; // same as the folder name

const agent: CardAgent = {
  id: ID,
  title: "Card title",

  // Runs for every report. Returns the content of this agent's card.
  async research(input, tools) {
    tools.progress("Reading your website");
    const page = await tools.fetch(input.url);

    tools.progress("Thinking about ideas");
    const { ideas } = await tools.llmJson(
      `${tools.skill("example")}\n\n## The website\n${page.content.slice(0, 8000)}`,
      Ideas,
      { system: tools.knowledge },
    );

    return {
      summary: `${ideas.length} ideas found`,
      findings: ideas.map((idea, index) => ({
        id: `idea-${index + 1}`,
        title: idea.title,
        free: index === 0, // the first one is shown before payment
        detail: idea.why,
        sources: [{ url: page.url, title: page.title }],
        help: ID, // puts this agent's help button on the finding
      })),
    };
  },

  // Runs when the owner presses the help button on a finding and has answered the questions.
  help: {
    label: "Help me with this",
    description: "One sentence the owner reads before answering.",
    // provider: "lovable",   // a connection from src/lib/providers/. Then in run: `provider ? await provider.start({ title, prompt }) : []`
    //                        // and return the result as `actions`. Working example: ../new-website/agent.ts
    questions: [
      { id: "budget", label: "How much time can you spend on this per week?", type: "choice", options: ["An hour", "A day"] },
      { id: "notes", label: "Anything we should know?", type: "longtext" },
    ],
    async run({ finding, answers, tools }) {
      tools.progress("Preparing your plan");
      const plan = await tools.llm(
        `Write a short step-by-step plan for: ${finding.title}\nTime available: ${answers.budget ?? "unknown"}\nNotes: ${answers.notes ?? "none"}`,
        { system: tools.knowledge },
      );
      return { summary: "Your plan is ready.", blocks: [{ title: "Plan", text: plan }] };
    },
  },
};

export default agent;
