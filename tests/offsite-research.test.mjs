import test from "node:test";
import assert from "node:assert/strict";
import { LISTING, grounded, mentions, quoted } from "../src/agents/_shared/business.ts";
import { createFindings } from "../src/agents/website-check/research.ts";

const home = { url: "https://studio.example/", title: "The studio", content: "Book by phone.", date: "2026-12-03" };
const peer = { url: "https://peer.example/", title: "Peer", content: "## Booking\n\nBook **online** 24/7, no phone call needed.", date: "2026-12-03" };
const item = { source: 0, quote: "Book online 24/7", title: "A competitor takes bookings at night", detail: "Peer lets customers book at any hour.", action: "Add a booking link." };

test("an off-site finding needs its quote in the source it names", () => {
  const rows = grounded({ findings: [
    { ...item, quote: "Open every day until midnight" }, { ...item, source: 3 }, item, item,
  ] }, [peer], home);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].free, false);
  assert.deepEqual(rows[0].sources.map(source => source.url), [peer.url, home.url]);
  assert.match(rows[0].detail, /peer\.example says “Book online 24\/7”/);
});

test("quotes survive markdown marks but not changed words", () => {
  assert.equal(quoted(peer.content, "Book online 24/7, no phone call needed."), true);
  assert.equal(quoted(peer.content, "Book online any time"), false);
  assert.equal(quoted(peer.content, "Book"), false);
});

test("a business is recognised however its name is spaced, and directories are not competitors", () => {
  assert.equal(mentions("PSH KA Helsinki - reviews", "Psh-ka"), true);
  assert.equal(mentions("Another café in Helsinki", "Psh-ka"), false);
  for (const site of ["tripadvisor.com", "maps.google.com", "x.com", "cards.keenable.ai"]) assert.equal(LISTING.test(site), true, site);
  for (const site of ["max.com", "brofix.ee", "googlefans.example"]) assert.equal(LISTING.test(site), false, site);
});

test("pattern findings are dropped once the model has read the pages, except one that brings a helper", async () => {
  const page = { ...home, content: "Our prices are listed below. Museum glass: price on request. Website under construction." };
  const model = { hasModel: true, llmJson: async () => ({ findings: [
    { page: 0, quote: "Our prices are listed below", title: "Say what a visit costs", action: "Put the starting price in the first line." },
  ] }) };
  const rows = await createFindings([page], model);
  assert.equal(rows.some(row => /price quote/.test(row.title)), false);
  assert.ok(rows.some(row => row.help === "new-website"));
  assert.equal(rows.filter(row => row.free).length, 1);
});
