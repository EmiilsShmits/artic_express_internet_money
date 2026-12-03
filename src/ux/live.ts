/**
 * Turns the research report from the pipeline (`src/lib/contract.ts`) into the
 * shapes our screens read (`types.ts`).
 *
 * Nothing here invents numbers. What the research did not say stays empty,
 * and the screens leave it out: no gain lines, no prices, no counters.
 */
import type { Finding, Report, Section } from "@/lib/contract";
import { groupForCard, topicFor } from "./topics";
import { SAMPLE_PARTNERS } from "./sample-data";
import type { DoItYourself, DoneForYou, Findings, Fix, IconName, ResearchProgress, ResultCard, Tint } from "./types";

/** A problem with a real check-up, in words the owner can read. */
export class LiveError extends Error {
  kind: "missing" | "failed" | "running";
  constructor(message: string, kind: LiveError["kind"]) {
    super(message);
    this.kind = kind;
  }
}

/** The look of each topic, the same as the sample cards. */
const LOOK: Record<string, { icon: IconName; tint: Tint }> = {
  website: { icon: "shop", tint: "blush" },
  message: { icon: "spark", tint: "butter" },
  neighbours: { icon: "neighbours", tint: "sky" },
  time: { icon: "clock", tint: "peach" },
  found: { icon: "search", tint: "sky" },
  reviews: { icon: "spark", tint: "butter" },
  impression: { icon: "wand", tint: "peach" },
  paid: { icon: "coins", tint: "mint" },
  posts: { icon: "posts", tint: "mint" },
  ads: { icon: "spark", tint: "lilac" },
  standout: { icon: "cube", tint: "lilac" },
};

const TINTS: Tint[] = ["sky", "mint", "butter", "lilac", "peach", "blush"];

/** The same card always gets the same colour. */
function tintFor(id: string): Tint {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Which helper from the Helpers page fits a finding. Only where the helper's own description covers the job:
 * website changes (Lovable) and taking money online (Creem). Everything else gets steps, not a helper.
 */
function helperFor(finding: Finding): DoneForYou | undefined {
  const words = `${finding.title} ${finding.fix?.label ?? ""}`.toLowerCase();
  const by =
    finding.kind === "setup" && /gift|deposit|pay online|payment|ticket|membership|voucher|prepa/.test(words)
      ? "creem"
      : finding.kind === "website_text" || finding.kind === "setup"
        ? "lovable"
        : undefined;
  const helper = by && SAMPLE_PARTNERS.find((partner) => partner.id === by);
  return helper ? { by: helper.id, line: helper.does } : undefined;
}

/** What the owner needs to do it themselves, by the finding's kind. */
const TOOL_FOR: Record<string, string> = {
  website_text: "your website editor",
  listing: "the listing site",
  review: "the review site, signed in as the owner",
  social_post: "your social media app",
  setup: "about an hour",
  decision: "a decision from you",
};

function diyFor(finding: Finding): DoItYourself | undefined {
  if (!finding.steps?.length) return undefined;
  return {
    tool: TOOL_FOR[finding.kind ?? ""] ?? "a few minutes",
    steps: finding.steps,
    ...(finding.fix?.after ? { prompt: finding.fix.after } : {}),
  };
}

/** The pages are read as marked-up text. Take the bold marks out so they never show as "**". */
function plain(text: string): string {
  return text.replace(/\*\*+/g, " ").replace(/ {2,}/g, " ").replace(/ ([.,;:!?”])/g, "$1");
}

/**
 * A link that opens the owner's own page at the exact words we quoted, with
 * the browser highlighting them.
 */
function showMeUrl(detail: string, page?: string): string | null {
  const quote = detail.match(/“([^”]+)”/)?.[1];
  if (!page || !quote) return null;
  // Bold marks split the quote into pieces that sit in different parts of the page: keep the longest one.
  const piece = quote.split(/\*\*+/).map((part) => part.trim()).sort((a, b) => b.length - a.length)[0] ?? "";
  // The first few words are enough to find the place, and survive small differences further on.
  const words = piece.split(/\s+/).slice(0, 6).join(" ");
  if (words.length < 8) return null;
  return `${page.split("#")[0]}#:~:text=${encodeURIComponent(words)}`;
}

function toFix(finding: Finding, open: boolean): Fix {
  const first = finding.sources?.[0];
  const doneForYou = helperFor(finding);
  const diy = diyFor(finding);
  const showMe = showMeUrl(finding.detail ?? "", first?.url);
  return {
    id: finding.id,
    title: plain(finding.title),
    saw: plain(finding.detail ?? ""),
    gain: "",
    effort: "",
    source: { where: first ? first.title || hostOf(first.url) : "", when: first?.date ?? "" },
    ...(finding.sources?.length ? { sources: finding.sources } : {}),
    ...(showMe ? { showMe } : {}),
    ...(finding.fix ? { change: finding.fix } : {}),
    ...(finding.partner ? { partner: finding.partner } : {}),
    ...(finding.help ? { helpAgent: finding.help } : {}),
    ...(finding.kind ? { kind: finding.kind } : {}),
    ...(finding.evidence ? { evidence: finding.evidence } : {}),
    ...(doneForYou ? { doneForYou } : {}),
    ...(diy ? { diy } : {}),
    free: finding.free,
    locked: !open && !finding.free,
  };
}

function toCard(section: Section, open: boolean): ResultCard {
  const topic = topicFor(`${section.id} ${section.title}`);
  const look = (topic && LOOK[topic]) || { icon: "spark" as IconName, tint: tintFor(section.id) };
  const count = section.findings.length;
  return {
    id: section.id,
    title: section.title,
    icon: look.icon,
    tint: look.tint,
    ...(topic ? { art: topic } : {}),
    group: groupForCard({ id: topic ?? section.id }),
    count,
    countLabel: count === 1 ? "thing found" : "things found",
    teaser: section.summary,
    gain: "",
    price: 0,
    fixes: section.findings.map((finding) => toFix(finding, open)),
  };
}

export function toFindings(report: Report): Findings {
  const cards = report.sections.map((section) => toCard(section, report.unlocked));
  const host = hostOf(report.input.url);
  return {
    checkupId: report.id,
    live: true,
    unlocked: report.unlocked,
    ...(report.business?.summary ? { summary: report.business.summary } : {}),
    agents: report.agents ?? {},
    help: report.help ?? {},
    business: { name: report.business?.name || host, kind: "", kindPlural: "", area: "", website: host },
    cards,
    totals: { things: cards.reduce((sum, card) => sum + card.count, 0), perMonth: "", hoursPerWeek: "" },
  };
}

/** A progress update that only says something went wrong. */
export function stoppedProgress(message: string): ResearchProgress {
  return {
    live: true,
    percent: 0,
    step: 0,
    steps: ["Getting started"],
    counters: { pagesRead: 0, placesCompared: 0, yearsBack: 0 },
    year: new Date().getFullYear(),
    trail: [],
    done: false,
    error: message,
  };
}

/**
 * One line per helper on the waiting screen, as the pipeline reports them.
 * Real research takes an unknown time, so the ring creeps forward on its own
 * and never says it is finished before the research is.
 */
export function toProgress(report: Report, startedAt: number): ResearchProgress {
  const lines = report.progress ?? [];
  const finished = report.status === "done";
  const firstOpen = lines.findIndex((line) => !line.done);
  const doneShare = lines.length ? lines.filter((line) => line.done).length / lines.length : 0;
  const creep = 1 - Math.exp(-(Date.now() - startedAt) / 45_000);
  return {
    live: true,
    percent: finished ? 100 : Math.round(Math.min(95, Math.max(doneShare * 90, creep * 90))),
    step: firstOpen === -1 ? Math.max(0, lines.length - 1) : firstOpen,
    steps: lines.length ? lines.map((line) => line.label) : ["Getting started"],
    counters: { pagesRead: 0, placesCompared: 0, yearsBack: 0 },
    year: new Date().getFullYear(),
    trail: [],
    done: finished,
    ...(finished
      ? { foundCount: report.sections.reduce((sum, section) => sum + section.findings.length, 0) }
      : {}),
    ...(report.status === "failed" ? { error: report.error || "The research stopped. Please try again." } : {}),
  };
}
