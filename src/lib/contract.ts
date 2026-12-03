/**
 * The report contract: the one data shape that the agents, the screens and the pipeline share.
 * Owner: pipeline (Emīls). Change it only through the owner, because everyone's code depends on it.
 *
 * The pipeline does not care what a card or finding is about.
 * The agents decide the content; the screens decide how it looks.
 */
import { z } from "zod";

const httpUrl = z.string().regex(/^https?:\/\//, "must start with http:// or https://");

// ---------------------------------------------------------------------------
// Cards and findings (what the research part of an agent produces)
// ---------------------------------------------------------------------------

export const SourceSchema = z.object({
  url: httpUrl,
  title: z.string().optional(),
  /** When the source was published or read, ISO date if known. */
  date: z.string().optional(),
});

export const FixSchema = z.object({
  label: z.string(),
  before: z.string().optional(),
  after: z.string().optional(),
  url: httpUrl.optional(),
});

export const PartnerSchema = z.object({
  name: z.string(),
  url: httpUrl,
  offer: z.string().optional(),
});

export const FindingSchema = z.object({
  id: z.string().min(1),
  /** Always visible, also while the report is locked. */
  title: z.string().min(1),
  /** true = fully visible before payment. */
  free: z.boolean().default(false),
  /**
   * Id of the agent that can help with this finding. Puts a "get help" button on the card.
   * Always visible (it is not paid content), but help only runs after the report is unlocked.
   */
  help: z.string().optional(),
  /**
   * What kind of thing this is, so the screens can offer a fitting action:
   * website_text, listing, review, social_post, setup, decision, insight. Left out = not known.
   */
  kind: z.string().optional(),
  // Everything below is removed by the server while the report is locked and the finding is not free.
  detail: z.string().optional(),
  sources: z.array(SourceSchema).optional(),
  /** The words this finding rests on, copied from the page at `url`. The screens show them as a clipping with a picture of the page. */
  evidence: z
    .object({
      quote: z.string(),
      url: httpUrl,
      title: z.string().optional(),
      date: z.string().optional(),
      /** true = the words come from a search result for that page, because the page itself blocks reading. */
      fromSearch: z.boolean().optional(),
    })
    .optional(),
  /** Two to four short steps the owner follows to get it done. */
  steps: z.array(z.string()).optional(),
  fix: FixSchema.optional(),
  partner: PartnerSchema.optional(),
});

/** One card on the results screen. */
export const SectionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** Teaser line, always visible, e.g. "5 improvements found". */
  summary: z.string(),
  findings: z.array(FindingSchema),
  /** Id of the agent that produced this card. Set by the pipeline, not by the agent. */
  agent: z.string().optional(),
});

export const BusinessSchema = z.object({
  name: z.string(),
  summary: z.string(),
});

/** What ONE agent's research returns: the content of its own card. */
export const CardResearchSchema = z.object({
  /** Teaser line for the card. */
  summary: z.string(),
  /** An empty list is fine: the card is then left out. */
  findings: z.array(FindingSchema),
  /** Any agent may describe the business. The first one in the registry that does wins. */
  business: BusinessSchema.optional(),
});

/** All cards together. Also the shape of a prepared result in fixtures/prepared/. */
export const ResearchResultSchema = z.object({
  business: BusinessSchema.optional(),
  sections: z.array(SectionSchema).min(1, "no agent produced a card"),
});

// ---------------------------------------------------------------------------
// Help (what the help part of an agent asks and delivers)
// ---------------------------------------------------------------------------

/** One extra question the agent asks the business owner before it starts. Never ask for passwords or logins. */
export const QuestionSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9_-]*$/, "use lowercase letters, numbers, dashes"),
  label: z.string().min(1),
  type: z.enum(["text", "longtext", "choice"]).default("text"),
  /** For type "choice". */
  options: z.array(z.string().min(1)).optional(),
  required: z.boolean().default(false),
  placeholder: z.string().optional(),
});

/** Something the owner can do next at a service provider. Today: open a prepared link. */
export const ActionSchema = z.object({
  kind: z.literal("link"),
  label: z.string().min(1),
  url: httpUrl,
  /** Id of the provider this opens, e.g. "lovable". */
  provider: z.string().optional(),
  /** One line telling the owner what happens when they click. */
  note: z.string().optional(),
});

/** What the help part of an agent delivers. Shown on the card. */
export const HelpResultSchema = z.object({
  summary: z.string().min(1),
  blocks: z.array(z.object({ title: z.string(), text: z.string() })).default([]),
  actions: z.array(ActionSchema).default([]),
});

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Source = z.infer<typeof SourceSchema>;
export type Fix = z.infer<typeof FixSchema>;
export type Partner = z.infer<typeof PartnerSchema>;
export type Finding = z.infer<typeof FindingSchema>;
export type Section = z.infer<typeof SectionSchema>;
export type Business = z.infer<typeof BusinessSchema>;
export type CardResearch = z.infer<typeof CardResearchSchema>;
export type ResearchResult = z.infer<typeof ResearchResultSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type Action = z.infer<typeof ActionSchema>;
export type HelpResult = z.infer<typeof HelpResultSchema>;

// What agent authors write (fields with a default may be left out).
export type CardResearchInput = z.input<typeof CardResearchSchema>;
export type QuestionInput = z.input<typeof QuestionSchema>;
export type HelpResultInput = z.input<typeof HelpResultSchema>;

export type ReportStatus = "queued" | "running" | "done" | "failed";

export type ProgressLine = { label: string; done: boolean };

export type ResearchInput = { url: string; instagram?: string };

/** What the screens need to know about an agent that offers help. */
export type AgentInfo = {
  id: string;
  /** The agent's card title. */
  title: string;
  /** Text for the help button. */
  label: string;
  description?: string;
  /** The service provider the agent works with, if any. */
  provider?: { id: string; name: string };
  questions: Question[];
};

/** One help request on one finding: the owner's answers, then the agent's work. */
export type HelpRun = {
  agent: string;
  status: "running" | "done" | "failed";
  progress: ProgressLine[];
  answers: Record<string, string>;
  result?: HelpResult;
  /** Set when status is "failed". */
  error?: string;
  startedAt: string;
  updatedAt: string;
};

/** The report as the screens receive it from GET /api/reports/:id. */
export type Report = {
  id: string;
  status: ReportStatus;
  /** Lines for the waiting screen. One per agent while research runs. */
  progress: ProgressLine[];
  input: ResearchInput;
  business?: Business;
  /** The cards. */
  sections: Section[];
  /** true after payment. While false, paid fields of non-free findings are missing. */
  unlocked: boolean;
  /** Agents that findings in this report point to with `help`, by agent id. */
  agents: Record<string, AgentInfo>;
  /** Help requests so far, by finding id. Empty while the report is locked. */
  help: Record<string, HelpRun>;
  /** Set when status is "failed". */
  error?: string;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// The toolbox every agent gets from the pipeline. Agents never see keys.
// ---------------------------------------------------------------------------

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
  publishedAt?: string;
};

export type FetchedPage = {
  url: string;
  title: string;
  content: string;
  truncated: boolean;
};

export type LlmOptions = { system?: string; maxTokens?: number; effort?: "low" | "medium" | "high" };

export type Tools = {
  /** Keenable web search. Describe the ideal page, not keywords. */
  search(
    query: string,
    opts?: { maxResults?: number; site?: string; publishedAfter?: string },
  ): Promise<SearchResult[]>;
  /** Keenable page fetch as clean text. `prompt` returns only the part you ask for. */
  fetch(url: string, opts?: { prompt?: string; live?: boolean }): Promise<FetchedPage>;
  /** One model call: prompt in, text out. */
  llm(prompt: string, opts?: LlmOptions): Promise<string>;
  /** One model call that returns data in the shape you give. Retries once if the shape is wrong. */
  llmJson<T>(prompt: string, schema: z.ZodType<T>, opts?: LlmOptions): Promise<T>;
  /** false when no model key is set. Check it if your agent should still work without a model. */
  hasModel: boolean;
  /** Updates this agent's line on the waiting screen. */
  progress(label: string): void;
};
