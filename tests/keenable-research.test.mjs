import test from "node:test";
import assert from "node:assert/strict";
import { collectPages, createFindings } from "../src/agents/website-check/research.ts";
import { compareMarket } from "../src/agents/website-check/market.ts";

const page = { url: "https://studio.example/", title: "The studio", content: "Call us to book your first appointment.", date: "2026-12-03" };

test("a model suggestion needs the quoted page and exact words", async () => {
  const valid = { page: 0, quote: "Call us to book", title: "Take booking requests after hours", action: "Add a request form." };
  const rows = await createFindings([page], { hasModel: true, llmJson: async () => ({ findings: [
    { ...valid, quote: "Tickets cost fifty euros." }, { ...valid, page: 4 }, valid, valid,
  ] }) });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].free, true);
  assert.equal(rows[0].sources[0].url, page.url);
  assert.equal(rows[0].fix.after, valid.action);
});

test("unread pages and cross-site redirects cannot produce findings about the owner", async () => {
  const tools = { progress() {}, search: async () => [{ url: "https://other.example/book" }], fetch: async () => ({ ...page, url: "https://other.example/" }) };
  assert.deepEqual(await collectPages({ url: page.url }, tools), []);
});

test("a failed subpage preserves the home page and the free fix", async () => {
  const tools = { progress() {}, search: async () => [{ url: page.url + "book" }], fetch: async url => {
    if (url !== page.url) throw new Error("Page unavailable");
    return page;
  } };
  const pages = await collectPages({ url: page.url }, tools);
  const rows = await createFindings(pages, tools);
  assert.equal(pages.length, 1);
  assert.match(rows[0].detail, /Call us to book/);
  assert.equal(rows[0].free, true);
});

test("a competitor comparison requires evidence of the same city and trade on both sites", async () => {
  const own = { ...page, title: "Lake Bakery, Helsinki" };
  const peer = { url: "https://peer.example/", title: "Peer Bakery in Helsinki", content: "We sell gift cards." };
  const tools = { progress() {}, search: async () => [peer], fetch: async () => peer };
  assert.equal((await compareMarket([own], tools)).sources.length, 2);
  assert.equal(await compareMarket([own], { ...tools, fetch: async () => ({ ...peer, title: "Bakery in London" }) }), undefined);
});

test("uses a product or article heading to give a vague link a specific name", async () => {
  const kaffa = { ...page, content: "### Erilaiset kahvijuomat\n\nCoffee drinks explained.\n\n[Lue lisää ](/blogs/erilaiset-kahvijuomat)" };
  const rows = await createFindings([kaffa], {});
  assert.match(rows[0].fix.after, /Erilaiset kahvijuomat/);
  assert.match(rows[0].detail, /Lue lisää/);
});

test("one free fix and a real rebuild notice retain the existing helper", async () => {
  const rows = await createFindings([{ ...page, content: "Website under construction. Call us to book your first appointment." }], {});
  assert.equal(rows.filter(row => row.free).length, 1);
  assert.ok(rows.some(row => row.help === "new-website"));
});


test("a link never inherits the title of an unrelated nearby offer", async () => {
  const pageWithLink = { ...page, content: "### Christmas coffee\n\n[Lue lisää ](/blogs/coffee-drinks)" };
  const rows = await createFindings([pageWithLink], {});
  assert.doesNotMatch(rows[0].fix.after, /Christmas coffee/);
  assert.match(rows[0].fix.after, /coffee-drinks/);
});
