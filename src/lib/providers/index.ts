/**
 * THE PROVIDER LIST: every service an agent can hand the owner over to. Owner: pipeline.
 * To add one: write src/lib/providers/<id>.ts (see lovable.ts and types.ts) and add it here.
 * An agent picks a provider with `help.provider: "<id>"`.
 */
import { lovable } from "./lovable";
import type { Provider } from "./types";

export const providers: Record<string, Provider> = {
  [lovable.id]: lovable,
};

export function getProvider(id: string): Provider | undefined {
  return Object.hasOwn(providers, id) ? providers[id] : undefined;
}
