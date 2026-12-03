/**
 * Checks what the rest of the web says about the business: reviews, directory and map listings, mentions.
 * Keenable searches for the business by name and reads the pages; every finding quotes its source.
 * Needs a model. Without one, or when nothing about the business is found, the card is left out.
 */
import type { AgentTools, CardAgent } from "@/lib/agents/types";
import type { SearchResult } from "@/lib/contract";
import { grounded, host, mentions, readBusiness, suggestions, today, type Business, type Evidence } from "../_shared/business";

/** Pages on other sites that name the business. The first three are read in full, the rest keep their search snippet. */
export async function gather(business: Business, tools: AgentTools): Promise<Evidence[]> {
  const where = business.city ? ` ${business.city}` : "";
  const own = host(business.home.url);
  const [reviews, listings] = await Promise.all([
    tools
      .search(`Customer reviews and ratings of ${business.name}${where} (${business.kind})`, { maxResults: 8 })
      .catch((): SearchResult[] => []),
    tools
      .search(`${business.name}${where} ${business.kind}: address, opening hours, phone and booking on a directory or map listing`, { maxResults: 8 })
      .catch((): SearchResult[] => []),
  ]);
  const picked = new Map<string, SearchResult>();
  for (const result of [...reviews, ...listings]) {
    const site = host(result.url);
    if (!site || site === own || site.endsWith("." + own)) continue;
    if (!mentions(`${result.title} ${result.snippet} ${result.url}`, business.name)) continue;
    if (!picked.has(result.url)) picked.set(result.url, result);
  }
  const results = [...picked.values()].slice(0, 6);
  const pages = await Promise.all(
    results.map((result, index) => (index < 3 ? tools.fetch(result.url).catch(() => undefined) : undefined)),
  );
  return results
    .map((result, index) => {
      const page = pages[index]?.content.trim() ?? "";
      // A blocked or unrelated page is no evidence: fall back to what the search itself returned.
      const content = page.length > 200 && mentions(page, business.name) ? page : result.snippet;
      return {
        url: result.url,
        title: result.title || host(result.url),
        content: content.slice(0, 5000),
        date: result.publishedAt?.slice(0, 10) || today(),
      };
    })
    .filter((source) => source.content.length >= 40);
}

const agent: CardAgent = {
  id: "reviews",
  title: "Reviews and trust",
  async research(input, tools) {
    tools.progress("Working out how people look you up");
    const business = await readBusiness(input, tools);
    if (!business) return { summary: "", findings: [] };

    tools.progress(`Searching the web for what people say about ${business.name}`);
    const sources = await gather(business, tools);
    if (!sources.length) return { summary: "", findings: [] };

    tools.progress(`Reading ${sources.length} ${sources.length === 1 ? "page" : "pages"} about you on other sites`);
    const answer = await tools.llmJson(
      JSON.stringify({
        owner: { name: business.name, kind: business.kind, city: business.city, page: business.home.content },
        sources: sources.map((item, source) => ({ source, site: host(item.url), title: item.title, date: item.date, text: item.content })),
      }),
      suggestions,
      { system: tools.knowledge, maxTokens: 2500, effort: "low" },
    );
    const findings = grounded(answer, sources, business.home);
    return {
      summary: `We read ${sources.length} ${sources.length === 1 ? "page" : "pages"} about you on other sites`,
      findings,
    };
  },
};

export default agent;
