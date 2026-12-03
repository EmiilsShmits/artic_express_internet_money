/**
 * Compares the owner with businesses of the same kind in the same city.
 * Keenable finds the competitors and reads their own websites; every finding quotes a competitor's page.
 * Needs a model. Without one, or without a readable first page, the card is left out.
 */
import type { AgentTools, CardAgent } from "@/lib/agents/types";
import { LISTING, grounded, host, readBusiness, suggestions, today, type Business, type Evidence } from "../_shared/business";

/** Up to four competitors' own pages. Directories, social networks and the owner's own site are skipped. */
export async function findPeers(business: Business, tools: AgentTools): Promise<Evidence[]> {
  const where = business.city ? ` in ${business.city}` : "";
  const results = await tools.search(
    `Official website of an independent ${business.kind}${where}: services, prices and how to book or order`,
    { maxResults: 10 },
  );
  const own = host(business.home.url);
  const targets = new Map<string, string>();
  for (const result of results) {
    const site = host(result.url);
    if (!site || site === own || LISTING.test(site)) continue;
    if (!targets.has(site)) targets.set(site, result.url);
  }
  const pages = await Promise.all(
    [...targets.values()].slice(0, 4).map((url) => tools.fetch(url).catch(() => undefined)),
  );
  const peers: Evidence[] = [];
  for (const page of pages) {
    const content = page?.content.trim() ?? "";
    if (!page || content.length < 200 || !/^https?:\/\//i.test(page.url) || host(page.url) === own) continue;
    peers.push({ url: page.url, title: page.title || host(page.url), content: content.slice(0, 6000), date: today() });
  }
  return peers;
}

const agent: CardAgent = {
  id: "competitors",
  title: "Your competitors",
  async research(input, tools) {
    tools.progress("Working out who your competitors are");
    const business = await readBusiness(input, tools);
    if (!business) return { summary: "", findings: [] };

    const where = business.city ? ` in ${business.city}` : "";
    tools.progress(`Finding other ${business.kind} businesses${where}`);
    const peers = await findPeers(business, tools);
    if (!peers.length) return { summary: "", findings: [] };

    tools.progress(`Reading ${peers.length} competitor ${peers.length === 1 ? "website" : "websites"}`);
    const answer = await tools.llmJson(
      JSON.stringify({
        owner: { name: business.name, kind: business.kind, city: business.city, page: business.home.content },
        sources: peers.map((peer, source) => ({ source, site: host(peer.url), title: peer.title, page: peer.content })),
      }),
      suggestions,
      { system: tools.knowledge, maxTokens: 2500, effort: "low" },
    );
    const findings = grounded(answer, peers, business.home);
    const sites = new Set(findings.map((finding) => finding.sources?.[0]?.url)).size;
    return {
      summary: `Compared with ${sites} ${business.kind} ${sites === 1 ? "website" : "websites"}${where}`,
      findings,
    };
  },
};

export default agent;
