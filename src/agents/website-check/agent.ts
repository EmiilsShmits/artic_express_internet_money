import type { CardAgent } from "@/lib/agents/types";
import { compareMarket } from "./market";
import { collectPages, createFindings, observedFindings } from "./research";

async function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<T>(resolve => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

const agent: CardAgent = {
  id: "website-check",
  title: "Your website",
  async research(input, tools) {
    const started = Date.now();
    const pages = await collectPages(input, tools);
    if (!pages.length) {
      throw new Error("We couldn't read any pages on this website. Check the address and try again.");
    }
    tools.progress("Checking the evidence and choosing the first fix");
    // Reserve time to return the first-party evidence if optional enrichment is slow.
    const realTimeLeft = Math.max(0, 120_000 - (Date.now() - started));
    const [findings, peer] = await Promise.all([
      within(createFindings(pages, tools), Math.min(realTimeLeft, 35_000), observedFindings(pages)),
      within(compareMarket(pages, tools).catch(() => undefined), Math.min(realTimeLeft, 25_000), undefined),
    ]);
    if (peer) findings.push(peer);
    findings[0].free = true;
    const count = pages.length;
    return {
      business: {
        name: new URL(input.url).hostname.replace(/^www\./, ""),
        summary: `We read ${count} ${count === 1 ? "page" : "pages"} from your business for this check-up.`,
      },
      summary: findings[0].title,
      findings,
    };
  },
};

export default agent;
