/** Turns a finding plus the owner's answers into ways to get it done. Pure functions, used by agent.ts and the tests. */
import { z } from "zod";

export const plan = z.object({
  summary: z.string().min(4).max(240),
  yourself: z.object({
    minutes: z.number().int().positive().max(600),
    steps: z.array(z.string().min(3).max(320)).min(1).max(7),
    readyText: z.string().max(1500),
  }),
  tool: z.object({ fits: z.boolean(), prompt: z.string().max(4000) }),
  handOver: z.object({ who: z.string().min(2).max(90), message: z.string().min(10).max(1500) }),
});
export type Plan = z.infer<typeof plan>;

export type Block = { title: string; text: string };

/** The options as the card shows them, numbered in the order given. The builder option appears only when it fits. */
export function toBlocks(result: Plan, builder?: string): { blocks: Block[]; brief?: string } {
  const options: Block[] = [];
  const steps = result.yourself.steps.map((step, index) => `${index + 1}. ${step.trim()}`).join("\n");
  const ready = result.yourself.readyText.trim();
  options.push({
    title: `Do it yourself (about ${result.yourself.minutes} ${result.yourself.minutes === 1 ? "minute" : "minutes"})`,
    text: ready ? `${steps}\n\nReady to paste:\n${ready}` : steps,
  });
  const brief = result.tool.fits ? result.tool.prompt.trim() : "";
  if (brief && builder) {
    options.push({
      title: `Have it built in ${builder}`,
      text: `We wrote the brief. Open it in ${builder} with the button below; nothing is built until you press send there.\n\n${brief}`,
    });
  }
  options.push({
    title: "Hand it to someone",
    text: `Send this to ${result.handOver.who.trim()}:\n\n${result.handOver.message.trim()}`,
  });
  return {
    blocks: options.map((option, index) => ({ ...option, title: `Option ${index + 1} · ${option.title}` })),
    ...(brief && builder ? { brief } : {}),
  };
}

/** Without a model: the finding's own suggested change, as steps and a message. No builder option. */
export function plainPlan(title: string, change: string, who: string): Plan {
  const what = change.trim() || title.trim();
  return {
    summary: title.trim(),
    yourself: { minutes: 30, steps: ["Open the page or listing named in the finding.", what, "Check it on your phone as a customer would."], readyText: "" },
    tool: { fits: false, prompt: "" },
    handOver: { who, message: `Hello, could you make this change for us?\n\n${what}\n\nPlease tell me when it is done so I can check it.` },
  };
}
