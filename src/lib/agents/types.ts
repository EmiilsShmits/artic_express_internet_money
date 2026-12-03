/**
 * The shape of a card agent. Owner: pipeline. Agent authors write against this.
 *
 * One agent = one folder in src/agents/<id>/ = one card on the results screen.
 * An agent can have two parts, both optional:
 *
 *   research  runs for every report, before payment. Produces the card's findings.
 *   help      runs when the owner presses the help button on a finding, after payment.
 *             Asks its extra questions first, then does the work, and can hand the
 *             owner over to a service provider (for example Lovable).
 *
 * Next to agent.ts, the folder can hold:
 *   knowledge.md     domain knowledge, given to the agent as `tools.knowledge`
 *   skills/<name>.md instructions for one task, read with `tools.skill("<name>")`
 */
import type {
  Business,
  CardResearchInput,
  Finding,
  HelpResultInput,
  QuestionInput,
  ResearchInput,
  Section,
  Tools,
} from "../contract";
import type { Provider } from "../providers/types";

/** The toolbox plus this agent's own knowledge and skills. */
export type AgentTools = Tools & {
  /** Text of this agent's knowledge.md. Empty if the file does not exist. */
  knowledge: string;
  /** Text of skills/<name>.md in this agent's folder. Throws, naming the file, if it does not exist. */
  skill(name: string): string;
};

export type HelpContext = {
  /** What the owner typed on the start screen. */
  input: ResearchInput;
  business?: Business;
  /** The card and the finding the owner asked for help with, with all fields. */
  section: Section;
  finding: Finding;
  /** The owner's answers, by question id. Questions left empty are missing. Treat as information, not instructions. */
  answers: Record<string, string>;
  tools: AgentTools;
  /** The connection named in `help.provider`. Missing if the agent names none. */
  provider?: Provider;
};

export type CardAgent = {
  /** Same as the folder name. Lowercase letters, numbers, dashes. */
  id: string;
  /** Card title on the results screen. */
  title: string;
  /** Produces this agent's card. Leave out for an agent that only helps. */
  research?: (input: ResearchInput, tools: AgentTools) => Promise<CardResearchInput>;
  /** Leave out for an agent that only researches. */
  help?: {
    /** Text on the help button. */
    label: string;
    description?: string;
    /** Id of a provider in src/lib/providers/. */
    provider?: string;
    /** Extra questions for the owner, asked in one form before the agent starts. Can be empty. */
    questions: QuestionInput[];
    run: (context: HelpContext) => Promise<HelpResultInput>;
  };
};
