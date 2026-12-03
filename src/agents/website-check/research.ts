import { createHash } from "node:crypto";
import { z } from "zod";
import type { AgentTools } from "@/lib/agents/types";
import type { FetchedPage, Finding, ResearchInput } from "@/lib/contract";

export type Page = Pick<FetchedPage, "url" | "title" | "content"> & { date: string };

function webUrl(value: string, base: string): URL | undefined {
  try {
    const url = new URL(value, base);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
    url.hash = "";
    return url;
  } catch {
    return;
  }
}

function sameSite(url: URL, owner: URL) {
  return url.hostname.replace(/^www\./, "") === owner.hostname.replace(/^www\./, "");
}

const customerPage = /book|reserv|menu|service|pricing|price|shop|product|collection|offer|contact|hours|tuote|kauppa|hinnasto|palvelu|ajanvaraus|yhteys/i;

export async function collectPages(input: ResearchInput, tools: AgentTools): Promise<Page[]> {
  const owner = new URL(input.url);
  const read = async (url: string, expectedSite = owner, exactPath = false): Promise<Page | undefined> => {
    try {
      const result = await tools.fetch(url);
      const address = webUrl(result.url, url);
      if (!address || !sameSite(address, expectedSite)) return;
      if (exactPath && address.pathname.replace(/\/$/, "") !== expectedSite.pathname.replace(/\/$/, "")) return;
      const content = result.content.trim();
      if (content.length < 20 || /^(access denied|403 forbidden|404 not found|just a moment|checking your browser)\b/i.test(content.replace(/^[\s#]+/, ""))) return;
      return { url: address.href, title: result.title || address.hostname + address.pathname, content: content.slice(0, 12000), date: new Date().toISOString().slice(0, 10) };
    } catch {
      return;
    }
  };

  tools.progress("Reading your website and finding your customer pages");
  const [home, indexed] = await Promise.all([
    read(owner.href),
    tools.search(`Find the booking, prices, shop, services and contact pages on ${owner.hostname}`, { site: owner.hostname, maxResults: 6 }).catch(() => []),
  ]);
  const links = Array.from((home?.content ?? "").matchAll(/\[[^\]]*\]\(([^\s)]+)\)/g), match => match[1]);
  const candidates = new Set<string>();
  for (const raw of [...links, ...indexed.map(result => result.url)]) {
    const url = webUrl(raw, home?.url ?? owner.href);
    if (url && sameSite(url, owner) && url.pathname !== owner.pathname && customerPage.test(url.pathname)) candidates.add(url.href);
  }
  tools.progress("Checking the pages where customers choose, book or buy");
  const extra = await Promise.all([...candidates].slice(0, 3).map(url => read(url)));
  const pages = [home, ...extra].filter((page): page is Page => Boolean(page));
  if (!pages.length) return [];
  const handle = input.instagram?.replace(/^@/, "");
  if (handle && /^[a-z\d._]{1,30}$/i.test(handle)) {
    const instagram = new URL(`https://www.instagram.com/${handle}/`);
    const profile = await read(instagram.href, instagram, true);
    if (profile) pages.push(profile);
  }
  return [...new Map(pages.map(page => [page.url, page])).values()];
}

const ranked = z.object({ findings: z.array(z.object({
  title: z.string().min(4).max(125),
  page: z.number().int().nonnegative(),
  quote: z.string().min(8).max(240),
  action: z.string().min(6).max(450),
})).max(5) });

function finding(page: Page, quote: string, title: string, action?: string): Finding {
  const id = createHash("sha256").update(page.url + "\n" + quote).digest("hex").slice(0, 16);
  return {
    id, title, free: false, detail: `The page says “${quote}”.`,
    sources: [{ url: page.url, title: page.title, date: page.date }],
    ...(action ? { fix: { label: "Suggested change", after: action } } : {}),
  };
}

// These checks need positive evidence. An unread or truncated page cannot prove that a service is missing.
const checks = [
  { pattern: /\b(?:website|site) (?:is )?(?:under construction|coming soon)\b/i, title: "Give visitors a way to reach you while your site is being built", action: "Add your service and contact link to the temporary page. Use the website helper to prepare the full page.", help: "new-website" },
  { pattern: /\b(?:call|phone|email|message|dm) (?:us |our team )?to (?:book|reserve|order|check availability)\b/i, title: "Give customers another way to book or order", action: "Put a booking or order request link beside these instructions so customers can send a request after hours." },
  { pattern: /\b(?:contact (?:us )?for (?:a )?(?:price|pricing|quote)|price on request|request a quote)\b/i, title: "Show what customers need for a price quote", action: "Next to the quote request, list the details you need and when customers should expect a reply." },
  { pattern: /\[[^\]\n]*(?:menu|price list|hinnasto)[^\]\n]*\]\([^\s)]*\.pdf(?:\?[^\s)]*)?\)/i, title: "Give customers a text version of your menu or prices", action: "Put the items and their prices on the page alongside the PDF link." },
];

export function observedFindings(pages: Page[]): Finding[] {
  const findings: Finding[] = [];
  for (const check of checks) {
    for (const page of pages) {
      const quote = page.content.match(check.pattern)?.[0];
      if (!quote) continue;
      const row = finding(page, quote, check.title, check.action);
      if (check.help) row.help = check.help;
      findings.push(row);
      break;
    }
  }
  // Generic link text is verifiable directly in the page, including its actual destination.
  for (const page of pages) {
    const link = page.content.match(/\[(learn more|read more|click here|shop now|tutustu tuotteeseen|lue lisää)\s*\]\(([^\s)]+)\)/i);
    if (!link) continue;
    const target = webUrl(link[2], page.url);
    if (!target || !sameSite(target, new URL(page.url))) continue;
    const destination = pages.find(other => other.url === target.href);
    const headingLines = page.content.slice(0, link.index).split(/\r?\n/);
    const heading = headingLines.reverse().map(line => line.match(/^\s*(?:[-*]\s*)?#{1,6}\s+(.{3,100})$/)?.[1]).find(Boolean);
    // A nearby heading can belong to a different offer. Only use it when the target confirms it.
    const slug = target.pathname.split("/").filter(Boolean).pop()?.replace(/[-_]/g, " ").toLowerCase();
    const matchingHeading = heading && slug && heading.toLowerCase().includes(slug) ? heading : undefined;
    const subject = destination?.title || matchingHeading;
    const action = subject
      ? `Rename the “${link[1]}” link to say what it opens: “${subject}”.`
      : `Rename “${link[1]}” to tell customers what they will find at ${target.pathname}.`;
    findings.push(finding(page, link[1], "Give the link a name customers can recognise", action));
    break;
  }
  if (findings.length) return findings;
  const page = pages[0];
  const text = page.content.split(/\n+/).map(line => line.replace(/^#+\s*/, "").trim());
  const quote = text.find(line => line.length >= 15 && !line.includes("](")) ?? page.content;
  return [finding(page, quote.slice(0, 160), "What customers can read on your site")];
}

export async function createFindings(pages: Page[], tools: AgentTools): Promise<Finding[]> {
  const findings: Finding[] = [];
  if (tools.hasModel) {
    try {
      const result = await tools.llmJson(JSON.stringify(pages.map(({ title, content }, page) => ({ page, title, content }))), ranked, {
        system: tools.knowledge, maxTokens: 1800, effort: "low",
      });
      for (const item of result.findings) {
        const page = pages[item.page];
        if (!page || !page.content.includes(item.quote)) continue;
        const row = finding(page, item.quote, item.title, item.action);
        if (!findings.some(previous => previous.id === row.id)) findings.push(row);
      }
    } catch {
      // The pages are still usable if the optional model cannot synthesize them.
    }
  }
  const fromModel = findings.length > 0;
  for (const observed of observedFindings(pages)) {
    // The fixed patterns match a few words without their context. Once the model has read
    // the pages, keep only the pattern finding that brings a helper with it.
    if (fromModel && !observed.help) continue;
    const existing = findings.find(item => item.id === observed.id);
    if (!existing) findings.push(observed);
    else if (observed.help) existing.help = observed.help;
  }
  findings[0].free = true;
  return findings;
}
