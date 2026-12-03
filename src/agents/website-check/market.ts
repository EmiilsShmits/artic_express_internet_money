import type { AgentTools } from "@/lib/agents/types";
import type { Finding } from "@/lib/contract";
import type { Page } from "./research";

// Only compare businesses when both sites identify the same market in their own words.
const trades = [
  { label: "coffee roaster", pattern: /\b(?:coffee roaster(?:y|s)?|kahvipaahtimo|kafferosteri)\b/i },
  { label: "bakery", pattern: /\b(?:bakery|bakeries|leipomo|bageri)\b/i },
  { label: "hair salon", pattern: /\b(?:hair salon|hairdresser|kampaamo|frisör)\b/i },
  { label: "restaurant", pattern: /\b(?:restaurant|ravintola|restaurang)\b/i },
  { label: "café", pattern: /\b(?:cafe|coffee shop|kahvila)\b|café/i },
];
const namedCity = /\b(Helsinki|Tampere|Turku|Espoo|Oulu|Stockholm|Berlin|London|Riga|Tallinn|Paris|Copenhagen|Amsterdam|New York|San Francisco)\b/i;
const addressCity = /\b\d{5}\s+([A-ZÀ-Ž][\p{L}-]+)\b/u;
const offers = [
  { label: "gift cards", pattern: /\bgift cards?\b|\blahjakort\p{L}*|\bpresentkort\p{L}*/iu, action: "Compare how you explain gift purchases. If you sell them, put the purchase link beside the offer your customers already use." },
  { label: "online reservations", pattern: /\b(?:book online|reserve a table|online booking|varaa pöytä|varaa aika)\b/i, action: "Compare the steps a customer takes to reserve. Try the shorter wording or a direct booking link on your own page." },
  { label: "subscriptions", pattern: /\bsubscriptions?\b|\bkahvitilaus\p{L}*/iu, action: "Ask regular customers whether they would use a repeat order before you introduce one." },
];

function host(url: string) {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
}

export async function compareMarket(pages: Page[], tools: AgentTools): Promise<Finding | undefined> {
  const owner = pages[0];
  const text = owner.title + "\n" + owner.content;
  const trade = trades.find(item => item.pattern.test(text));
  const city = text.match(addressCity)?.[1] ?? text.match(namedCity)?.[1];
  if (!trade || !city) return;
  tools.progress(`Checking comparable businesses in ${city}`);
  const results = await tools.search(`Find independent ${trade.label} businesses in ${city} with their own websites. Prefer their official booking or shop pages.`, { maxResults: 6 });
  const targets = new Map<string, string>();
  for (const result of results) {
    if (!/^https?:\/\//i.test(result.url)) continue;
    const url = new URL(result.url);
    const domain = host(url.href);
    if (domain === host(owner.url) || /(^|\.)(instagram|facebook|tripadvisor|yelp|google|wolt|linkedin|foursquare)\./.test(domain)) continue;
    if (!targets.has(domain)) targets.set(domain, url.origin + "/");
  }

  const peers = await Promise.all([...targets.values()].slice(0, 3).map(url => tools.fetch(url).catch(() => undefined)));
  for (const peer of peers) {
    if (!peer || !/^https?:\/\//i.test(peer.url) || !targets.has(host(peer.url))) continue;
    const context = peer.title + "\n" + peer.content;
    if (!context.toLowerCase().includes(city.toLowerCase()) || !trade.pattern.test(context)) continue;
    const offer = offers.find(item => item.pattern.test(peer.content));
    if (!offer) continue;
    const quote = peer.content.match(offer.pattern)![0];
    const domain = host(peer.url);
    const readDate = new Date().toISOString().slice(0, 10);
    return {
      id: "market-" + domain, title: `Compare ${offer.label} with a nearby ${trade.label}`, free: false,
      detail: `${domain} lists “${quote}”. Both sites describe a ${trade.label} in ${city}.`,
      sources: [{ url: owner.url, title: owner.title, date: owner.date }, { url: peer.url, title: peer.title || domain, date: readDate }],
      fix: { label: "One thing to try", after: offer.action },
    };
  }
}
