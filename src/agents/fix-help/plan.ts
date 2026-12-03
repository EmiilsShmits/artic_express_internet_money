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

export type Link = { kind: "link"; label: string; url: string; note: string };

// Half of a character pair (possible in cut text) makes encodeURIComponent throw.
const BROKEN_CHARACTER = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const encode = (text: string) => encodeURIComponent(text.replace(BROKEN_CHARACTER, ""));
const calendarDay = (date: Date) => date.toISOString().slice(0, 10).replace(/-/g, "");

/**
 * Buttons that carry the hand-over message out of the card, plus a reminder to check the result.
 * Plain web links in each service's documented format: no key and no account of ours.
 * The owner picks the receiver and presses send there; nothing is sent from here.
 */
export function handOverLinks(result: Plan, title: string, today = new Date()): Link[] {
  const message = result.handOver.message.trim();
  const check = new Date(today.getTime() + 7 * 86_400_000);
  const dayAfter = new Date(check.getTime() + 86_400_000);
  return [
    {
      kind: "link",
      label: "Send it by WhatsApp",
      url: `https://wa.me/?text=${encode(message)}`,
      note: "Opens WhatsApp with the message written. You pick who gets it.",
    },
    {
      kind: "link",
      label: "Write it in Gmail",
      url: `https://mail.google.com/mail/?view=cm&fs=1&su=${encode(title.trim())}&body=${encode(message)}`,
      note: "Opens a new Gmail message with the text filled in. You add the address and press send.",
    },
    {
      kind: "link",
      label: "Remind me in a week",
      url: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encode(`Check: ${title.trim()}`)}&details=${encode(result.summary.trim())}&dates=${calendarDay(check)}/${calendarDay(dayAfter)}`,
      note: "Adds a day to your Google Calendar to check that this was done.",
    },
  ];
}
