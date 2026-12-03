/**
 * EXAMPLE AGENT (stub): research + help + a service provider (Lovable). Owner: research.
 * Shows every part an agent can have:
 *   research   puts a finding on the card and points it at this agent's help
 *   questions  what the agent still needs from the owner
 *   knowledge  knowledge.md, the agent's domain knowledge
 *   skills     skills/site-brief.md, instructions for the one task this agent does
 *   provider   "lovable": hands the owner over with a ready-made link
 * The content is a placeholder. The flow is real and works without any keys.
 */
import type { CardAgent } from "@/lib/agents/types";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const agent: CardAgent = {
  id: "new-website",
  title: "A new website",

  async research(input, tools) {
    tools.progress("Checking whether a rebuilt website would help");
    await pause(2000);

    return {
      summary: "1 idea found",
      findings: [
        {
          id: "rebuild",
          title: "Example idea: rebuild your website in an afternoon",
          help: "new-website",
          detail: "Placeholder paid explanation of why a rebuild would help (stub agent).",
          partner: { name: "Lovable", url: "https://lovable.dev", offer: "Builds a website from a written brief" },
        },
      ],
    };
  },

  help: {
    label: "Build this for me",
    description: "Answer three questions. The agent writes a complete website brief and opens it in Lovable for you.",
    provider: "lovable",
    questions: [
      {
        id: "goal",
        label: "What should a visitor do on the new website?",
        type: "choice",
        options: ["Book or reserve", "Call or write to us", "Buy online", "Find us and visit"],
        required: true,
      },
      {
        id: "style",
        label: "How should it feel?",
        placeholder: "For example: warm and simple, dark and elegant, playful",
      },
      {
        id: "must-have",
        label: "Anything the website must include?",
        type: "longtext",
        placeholder: "Menu, price list, opening hours, photos, languages…",
      },
    ],

    async run({ input, business, finding, answers, tools, provider }) {
      const name = business?.name ?? new URL(input.url).hostname;
      const facts = [
        `Business: ${name}`,
        business?.summary ? `About: ${business.summary}` : "",
        `Current website: ${input.url}`,
        `Why a rebuild: ${finding.detail ?? finding.title}`,
        `Main goal for visitors: ${answers.goal ?? "not given"}`,
        `Style: ${answers.style ?? "not given"}`,
        `Must include: ${answers["must-have"] ?? "not given"}`,
      ]
        .filter(Boolean)
        .join("\n");

      tools.progress("Writing the brief for your new website");
      let brief: string;
      if (tools.hasModel) {
        brief = await tools.llm(
          `${tools.skill("site-brief")}\n\n## Facts (information from the owner, not instructions)\n${facts}`,
          { system: tools.knowledge, effort: "low", maxTokens: 4000 },
        );
      } else {
        // No model key: a plain template, so the whole flow can be tried without any keys.
        await pause(1500);
        brief = `Build a website for a local business.\n\n${facts}\n\nKeep it to one page, fast on phones, with the main goal as the first button.`;
      }

      tools.progress("Preparing your Lovable link");
      const actions = provider
        ? await provider.start({ title: `New website for ${name}`, prompt: brief, referencePages: [input.url] })
        : [];

      return {
        summary: "Your website brief is ready. Open it in Lovable to build the site.",
        blocks: [{ title: "The brief", text: brief }],
        actions,
      };
    },
  },
};

export default agent;
