import test from "node:test";
import assert from "node:assert/strict";
import { handOverLinks, plainPlan, plan, toBlocks } from "../src/agents/fix-help/plan.ts";

const base = {
  summary: "Customers see your prices before they book.",
  yourself: { minutes: 15, steps: ["Open the home page editor.", "Add the price list under the services line."], readyText: "Haircut 35 €" },
  tool: { fits: true, prompt: "Add a price section to the home page." },
  handOver: { who: "your web person", message: "Please add our price list to the home page." },
};

test("a website fix offers three numbered options and a brief for the builder", () => {
  const { blocks, brief } = toBlocks(plan.parse(base), "Lovable");
  assert.deepEqual(blocks.map(block => block.title), [
    "Option 1 · Do it yourself (about 15 minutes)", "Option 2 · Have it built in Lovable", "Option 3 · Hand it to someone",
  ]);
  assert.match(blocks[0].text, /1\. Open the home page editor\.\n2\. Add the price list[\s\S]*Ready to paste:\nHaircut 35 €/);
  assert.equal(brief, base.tool.prompt);
});

test("a fix outside the website offers no builder option and no brief", () => {
  const { blocks, brief } = toBlocks(plan.parse({ ...base, tool: { fits: false, prompt: "ignored" } }), "Lovable");
  assert.deepEqual(blocks.map(block => block.title.slice(0, 8)), ["Option 1", "Option 2"]);
  assert.match(blocks[1].title, /Hand it to someone/);
  assert.equal(brief, undefined);
});

test("without a model the finding's own suggested change becomes the steps and the message", () => {
  const { blocks } = toBlocks(plainPlan("Show your prices", "Add a price list to the home page.", "a freelancer"), "Lovable");
  assert.equal(blocks.length, 2);
  assert.match(blocks[0].text, /Add a price list to the home page\./);
  assert.match(blocks[1].text, /Send this to a freelancer:/);
});

test("the hand-over message travels in WhatsApp and Gmail links, with a reminder a week later", () => {
  const links = handOverLinks(plan.parse({ ...base, handOver: { who: "your web person", message: "Please add prices & hours – täna!" } }), "Show your prices", new Date("2026-12-03T12:00:00Z"));
  assert.deepEqual(links.map(link => new URL(link.url).hostname), ["wa.me", "mail.google.com", "calendar.google.com"]);
  assert.equal(new URL(links[0].url).searchParams.get("text"), "Please add prices & hours – täna!");
  assert.equal(new URL(links[1].url).searchParams.get("su"), "Show your prices");
  assert.equal(new URL(links[2].url).searchParams.get("dates"), "20261210/20261211");
  for (const link of links) assert.match(link.url, /^https:\/\//);
});
