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
