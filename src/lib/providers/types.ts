/**
 * A connection to a service provider (Lovable and others). Owner: pipeline.
 * Agents never talk to a provider directly and never see its keys: they hand over a written brief.
 */
import type { Action } from "../contract";

export type Brief = {
  /** Short name of the job, e.g. "New website for Kafejnīca X". */
  title: string;
  /** The full instructions for the provider, written by the agent. */
  prompt: string;
  /** Public pages the provider may look at, e.g. the owner's current website. */
  referencePages?: string[];
  /** Public image addresses the provider may use, e.g. a logo. */
  referenceImages?: string[];
};

export type Provider = {
  id: string;
  name: string;
  homepage: string;
  /**
   * "link": needs no key. The owner gets a prepared link and continues at the provider.
   * "api":  the pipeline acts at the provider itself, with a key set on the server.
   */
  mode(): "link" | "api";
  /** Starts the job at the provider. Returns what the owner can open next. */
  start(brief: Brief): Promise<Action[]>;
};
