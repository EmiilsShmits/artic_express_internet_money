/**
 * THE CONTRACT between the screens and the backend.
 *
 * Every screen reads these shapes through `lib/api.ts` and nothing else.
 * Backend: return the same shapes from the real endpoints and the UI
 * keeps working without changes.
 */

import type { AgentInfo, HelpRun } from "@/lib/contract";

export type Tint = "butter" | "blush" | "sky" | "mint" | "lilac" | "peach";

export type IconName =
  | "shop"
  | "neighbours"
  | "posts"
  | "coins"
  | "cube"
  | "clock"
  | "spark"
  | "wand"
  | "cloud"
  | "boat"
  | "search";

/** What the owner gives us on the start screen. Only `website` is required. */
export interface StartInput {
  website: string;
  instagram?: string;
  maps?: string;
  notes?: string;
}

export interface Business {
  name: string;
  /** Plain word for the kind of place: "café", "salon", "studio". */
  kind: string;
  /** Plural used in copy: "cafés". */
  kindPlural: string;
  area: string;
  website: string;
}

/** Live state of the research. The backend may send this as often as it likes. */
export interface ResearchProgress {
  /** 0–100. */
  percent: number;
  /** Index into `steps` of the step running right now. */
  step: number;
  steps: string[];
  counters: {
    pagesRead: number;
    placesCompared: number;
    yearsBack: number;
  };
  /** The year the research is "visiting" while it looks back in time. */
  year: number;
  /** Short lines about what was just looked at, newest last. */
  trail: string[];
  done: boolean;
  /** Filled when `done` is true. */
  foundCount?: number;
  /**
   * True when this comes from the real research. It has no counters and no
   * look back in time, so the screen leaves those out instead of showing zeros.
   */
  live?: boolean;
  /** The research stopped. Plain words for the owner. */
  error?: string;
}

export interface Partner {
  id: string;
  name: string;
  /** One plain sentence: what it does for a local business. */
  does: string;
  /** Short label for the kind of help. */
  helpsWith: string;
  /** Example offer text. No real agreement behind it yet. */
  offer: string;
  url: string;
  tint: Tint;
  icon: IconName;
  /** Optional. The service's own preview picture, shown at the top of its card. */
  image?: string;
  /** True for tools that work behind the scenes and are not sold to owners. */
  behindTheScenes?: boolean;
}

export interface DoneForYou {
  /** Partner id, or "us" when our own team does the work. */
  by: string;
  line: string;
  /** Example offer text shown on the button row. */
  offer?: string;
  priceFrom?: string;
}

export interface DoItYourself {
  /** Tool we suggest, in plain words. */
  tool: string;
  steps: string[];
  /** Ready-to-paste instructions for an AI helper. */
  prompt?: string;
}

export interface Fix {
  id: string;
  title: string;
  /** What we saw. Plain words, one or two sentences. */
  saw: string;
  /** What it could bring. Always an estimate. */
  gain: string;
  /** How long it takes. */
  effort: string;
  /** Where we saw it and when. */
  source: { where: string; when: string };
  doneForYou?: DoneForYou;
  diy?: DoItYourself;
  /** Real research: every page this is based on, with the date it was read. */
  sources?: { url: string; title?: string; date?: string }[];
  /** Real research: a link that opens the page at the words we quoted, highlighted by the browser. */
  showMe?: string;
  /** Real research: a ready change, such as a rewritten headline (before and after). */
  change?: { label: string; before?: string; after?: string; url?: string };
  /** Real research: a service that can help with this, with its link. */
  partner?: { name: string; url: string; offer?: string };
  /** Real research: id of the helper that can do this for the owner (see `Findings.agents`). */
  helpAgent?: string;
  /** Real research: the words the finding rests on, and the page they stand on. */
  evidence?: { quote: string; url: string; title?: string; date?: string; fromSearch?: boolean };
  /** Real research: what kind of thing this is (website_text, listing, review, social_post, setup, decision, insight). */
  kind?: string;
  /** Shown in full before the results are opened. */
  free?: boolean;
  /** Not opened yet: only the title arrived. */
  locked?: boolean;
}

/** One dated change at a nearby business, found by looking back in time. */
export interface TimelineEntry {
  when: string;
  who: string;
  changed: string;
  result: string;
}

/**
 * One result card.
 * Before payment the screen shows everything except `fixes[].saw`,
 * `doneForYou` and `diy`, which the backend should only send once unlocked.
 */
export interface ResultCard {
  id: string;
  title: string;
  icon: IconName;
  tint: Tint;
  /** How many things we found for this card. */
  count: number;
  /** Unit for the count: "things to fix", "ideas". */
  countLabel: string;
  /** One line shown before paying. */
  teaser: string;
  /** Estimated gain, shown before paying. */
  gain: string;
  /** Price in euros to see this card's results. */
  price: number;
  /** Set when a partner delivers this card. */
  partnerId?: string;
  /**
   * Optional. Which promise the card sits under, for the filter row:
   * "lose" (where you lose customers), "more" (get more customers),
   * "competitors" (know your competitors) or "new" (new services).
   * Without it the screen works it out from `id` (see lib/topics.ts).
   */
  group?: "lose" | "more" | "competitors" | "new";
  /**
   * Optional. URL of a picture for the top of the card. Every card shows a
   * picture; without this the screen draws its own from `id` and `icon`.
   */
  image?: string;
  /** Optional. Which drawn picture to use, by topic id (`website`, `neighbours`, `time`…). Defaults to `id`. */
  art?: string;
  fixes: Fix[];
  timeline?: TimelineEntry[];
}

export interface Findings {
  checkupId: string;
  business: Business;
  cards: ResultCard[];
  /** Totals for the headline. Estimates. */
  totals: { things: number; perMonth: string; hoursPerWeek: string };
  /** True when this came from the real research, not the sample café. */
  live?: boolean;
  /** Real research: whether the results are open. Comes from the server, not the browser. */
  unlocked?: boolean;
  /** Real research: one or two sentences about the business. */
  summary?: string;
  /** Real research: helpers that can do a fix for the owner, and what they have done so far. */
  agents?: Record<string, AgentInfo>;
  help?: Record<string, HelpRun>;
}

export interface CheckoutRequest {
  checkupId: string;
  cardIds: string[];
  email: string;
}

export interface CheckoutSession {
  /**
   * Where to send the browser to pay.
   * Real backend: Creem's hosted checkout URL.
   * The payment page must send the owner back to `/pay/done`.
   */
  url: string;
}

export interface PastCheckup {
  id: string;
  date: string;
  things: number;
  fixed: number;
  note: string;
}

export interface WatchPlan {
  id: "weekly" | "daily";
  label: string;
  pricePerMonth: number;
  line: string;
}
