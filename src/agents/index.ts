/**
 * THE AGENT LIST. One line per agent. The order here is the order of the cards.
 *
 * To add an agent: copy src/agents/_template/ to src/agents/<your-id>/, fill it in,
 * then import it here and add it to the list. Nothing else needs to change.
 * How-to: src/agents/README.md
 */
import type { CardAgent } from "@/lib/agents/types";
import competitors from "./competitors/agent";
import fixHelp from "./fix-help/agent";
import newWebsite from "./new-website/agent";
import reviews from "./reviews/agent";
import websiteCheck from "./website-check/agent";

// `competitors` is first so that its description of the business is the one the report shows.
export const agents: CardAgent[] = [competitors, websiteCheck, reviews, newWebsite, fixHelp];
