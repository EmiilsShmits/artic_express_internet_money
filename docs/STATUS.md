# STATUS — update after each milestone
Last update: 3 Dec, 14:00
Demo URL: not deployed yet (hosting is OPEN, see SPEC.md)

## Works end to end
Locally, with no keys (`npm install`, `npm run dev`):
- Paste website → cards researched in parallel → teaser with locked findings → test payment → full cards.
- Help button on a finding → the agent's questions → agent runs → result and a Lovable link on the card.
- Adding or removing a card: one folder in `src/agents/` plus one line in `src/agents/index.ts`.
- A failing or slow card is left out; the other cards still show.
- Prepared-result replay for a demo website (`fixtures/prepared/`).

- The designed screens (branch `olaf/ui-flow`): start → research → cards → open all results (no payment) → plan with each agent's help. Runs on the pipeline's API. See docs/ux/README.md.

The live website check reads customer-facing pages with Keenable, saves the source and read date on each finding, and shows the first finding on the results preview. Claude can rank suggested fixes when configured. Without a model, it can still find manual booking, unclear links, quote requests and PDF menus. A nearby-business comparison appears only when both websites identify the same trade and area and the peer lists a specific offer. A readable page with no supported fix yields a sourced observation. The sample café remains a separate demo.

Two more cards research outside the owner's own website (branch `feat/offsite-research`). Both need a model key; without one they are left out.
- `reviews` (Reviews and trust): Keenable searches for the business by name, reads up to 3 pages about it on other sites and uses search snippets for up to 3 more. Findings: listings that disagree with the owner's page, what reviewers praise, listings without a link.
- `competitors` (Your competitors): Keenable finds up to 4 businesses of the same kind in the same city and reads their own websites. Findings: what a competitor states that the owner's page does not.
- Every finding quotes its source word for word; a suggestion whose quote is not in the page it names is dropped. Sources carry the publish or read date.
- With a model, the website card no longer adds the fixed-pattern findings (they matched words without context), except the one that offers the website helper.
- Run on 6 real businesses (3 Dec): 12 to 13 findings each across 3 cards, 20 to 27 seconds per check-up.

Every finding now has a "Help me fix this" button (helper agent `fix-help`, branch `feat/finding-help`): three questions (what the website is built with, who changes it, facts to get right), then up to three ways to get it done: steps to do it yourself with ready text, a brief opened in Lovable when the fix is a website change, and a message to hand to someone. Works without a model in a plain form. Run on brofix.ee (3 Dec): one finding per card, each answered in about 15 seconds.

The `new-website` card appears when the owner's first page leaves out three or more basics (prices, opening hours, address, phone or email, a way to book or order, what is offered). Its helper asks three questions (goal, feel, must-haves) and returns three different versions of a new website, each with its own Lovable link with the brief filled in. Run on brofix.ee (3 Dec): card shown, three versions in 21 seconds; not shown for irishot.com.

## Mocked
- Payment runs on a local test page while no CREEM key is set.

## Broken / missing
- Not yet run with real services: the model call, a paid CREEM checkout, CREEM webhook delivery.
- No host yet. It needs one always-on Node server with a disk that survives deploys. Not Vercel or other serverless hosts.
- No size cap on request bodies of the POST routes.

## Partner tech actually used
- Keenable: search and page fetch in the agents' toolbox. Fetch ran live without a key.
- CREEM: checkout creation, status check on return and webhook signature check are in the code. Checkout creation ran in test mode earlier; the rest is untested.
- Lovable: hand-over by a "Build with URL" link. Opened once: the brief and the reference page arrive filled in.
- Claude (Anthropic API): in the toolbox (`llm`, `llmJson`). Not yet run with a real key.

## Changes vs SPEC
None. SPEC.md was updated in the same commit (pipeline, agents, contract v1, API).
