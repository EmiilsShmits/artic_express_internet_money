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
- `competitors` card (first real agent, 3 Dec 14:15). Run live with keyless Keenable on two Helsinki businesses:
  reads the owner's site, finds competitors by search, reads up to 5 competitor sites (2 pages each), 20–60 s, ~21 web calls.
  Without a model key the card lists what each competitor tells customers.

- The designed screens (branch `olaf/ui-flow`): start → research → cards → open all results (no payment) → plan with each agent's help. Runs on the pipeline's API. See docs/ux/README.md.

- CREEM in the designed screens (3 Dec 15:30, test mode): "Open all results" → CREEM test checkout → back on `/pay/done`
  → the server asks CREEM whether it was paid → plan opens. Without a CREEM key the same button opens for free (test unlock).
- Web and worker as two processes (3 Dec 15:31, `APP_ROLE=web` + `APP_ROLE=worker`, see `src/lib/queue.ts`): research and
  "Write this for me" both ran in the worker while the screens were served by the web process. Worker killed mid-research:
  after restart the job was put back in line and started again. Default (no `APP_ROLE`) is still one process.
- `competitors` when Keenable's fetch-with-a-prompt fails (it did for every site, 3 Dec ~15:15): falls back to the plain page read.

- Agent team on Google ADK (3 Dec 15:58, `agent/`, switched on with `RESEARCH_ENGINE=adk`): a separate Python process.
  Four researchers run at the same time (website, social media, reviews and listings, competitors), each in rounds where
  the model picks the next search or page; a planner orders the findings. Fast model: DeepSeek V4.1 Flash on Verda
  Inference; planner: Claude. Every finding's quote is checked against a page read through Keenable.
  Run 1 (dublinertoolo.fi, direct): 79 s, 16 findings, 48 web calls, 42 model calls.
  Run 2 (fatlizard.fi, through the screens, web → worker → agent process, 16:00): 111 s, 15 findings, 34 web calls.
  Since 16:34 the agent team calls Claude through the Anthropic SDK (Haiku 5.5 for research, Sonnet 5.5 for the plan, no thinking)
  and reads the owner's key pages and linked social profiles before the researchers start. Two local runs at the same time:
  dublinertoolo.fi 46 s / 15 findings, fatlizard.fi 42 s / 9 findings. Fewer findings on some sites than with the slower setup.
  Since 16:54: each finding has a kind (website_text, listing, review, social_post, setup, decision, insight), picked by the researcher.
  "Write this for me" is offered only on website_text and social_post; listing and review findings get a link to the page to fix.
  Findings the planner leaves out (repeats, weak ones) are dropped. Local run: dublinertoolo.fi 44 s, 16 recorded, 11 kept.
  Result cache (`src/lib/cache.ts`): the same website within 24 h gets the stored result in about 3 s; each check-up is still its own report.
  A change to the report contract or the agent code makes stored results invalid by itself. `CACHE=off`, or type the address with `?fresh`.
  Since 17:12 (commit 0719063, on the server): each finding shows its evidence as a clipping: a picture of the page (thum.io),
  the exact words, and a link that opens the page at those words. Findings carry 2–4 steps ("I'll do it myself").
  "Do it for me" names a helper from the Helpers list where its description covers the job: Lovable for website changes,
  Creem for taking money online. Checked on the server with dublinertoolo.fi: 12 findings, 12 clippings, 6 with a helper, 9 with steps.
  In that run 7 of 12 findings still offered "Write this for me": the researchers still class many findings as website wording.
  Since 17:19 the server runs the merge with `integrate/helpers-and-agent-team` (commit 2b9e0d6). Checked through the screens with
  dublinertoolo.fi: 33 s, 9 findings, each with evidence and "Help me fix this"; none with only "Write this for me".
  "Help me fix this" run once on a website finding (WordPress, outside agency): three options came back in about 20 s,
  with the Lovable link and the WhatsApp, Gmail and calendar buttons. The links themselves were not opened.
  Since 17:27 the server runs the merge with `olaf/simple-design` (commit b411d15): the new start, looking, found and results screens,
  with the CREEM step, the demo button and the evidence clippings kept. Checked on the live address with fatlizard.fi: 53 s, 12 findings,
  all 12 with a clipping, 11 with "Help me fix this"; found screen shows the CREEM line; the demo button opens the results.
  Not checked after this merge: the click through to the CREEM page, the Helpers page, phone width.
  The image before this merge (2b9e0d6) is kept on the server as `checkup:prev`.
  Taken from main's research code (not merged): a check in code that a profile, listing or review page names this business,
  a list of directory sites that cannot be competitors, blocked-page detection, links to the owner's customer pages,
  published dates from search, and the search result's text as evidence when a site blocks the read.
  Agent process stopped: the built-in agents took over (16:01). Not yet checked by a person: whether every social
  profile and listing the agents used belongs to the right business.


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
- The cards `website-check` and `new-website` are placeholder stubs and still show next to `competitors`.
- `competitors`, model steps (business profile, gap comparison, "Write this for me"): run for real on 3 Dec 14:20 with
  Claude Opus 5.5 and live Keenable on dublinertoolo.fi, from a test script that calls the SDK directly: 46 s, 20 web calls,
  2 model calls (~13k tokens in, ~3.5k out), 5 findings from 4 competitors, a directory site correctly left out.
  Then run through the app itself (14:30, model key and Keenable key in `.env`): 55 s, 5 findings from 4 competitors,
  first one free, the rest locked. "Write this for me" has run in the test script only, not yet from the screen.
- `competitors`, evidence check: run with a stand-in model. A finding whose quoted passage is not in the page text,
  cites a page that was not read, or names a non-competitor is thrown away.
  The quoted passage is checked against Keenable's reading of the page, which can reword the page's own text.
- Payment runs on a local test page while no CREEM key is set.

## Broken / missing
- Not yet run with real services: CREEM webhook delivery (needs a public address). The model call and a paid CREEM test checkout have run, see above and below.
- Deployed 3 Dec 16:16 on a Verda server (FIN-01, CPU.4V.16G): https://135-181-63-198.sslip.io
  One container (`Dockerfile`, image built on the server from commit 7fcdd59) with three processes: web, worker, agent team. Caddy in front gives https.
  Checked there: a check-up of dublinertoolo.fi through the screens (90 s, 15 findings, agent team in the worker); CREEM test checkout is created and the return route leads to `/pay/done`.
  Not checked there: paying on the CREEM page and the opened plan after it; the CREEM webhook (no webhook secret set).
  Since 16:23 the server runs commit 8b5e912 with `FREE_TRIAL=on`: reports open without payment, nobody is sent to CREEM. Checked through the screens with fatlizard.fi (111 s, 16 findings, plan opens in full).
  Since 16:42 the server runs commit a31d874 with `FREE_TRIAL` off and `DEMO_UNLOCK=on`: "Open all results" goes to the CREEM test checkout,
  and a small round button at the bottom right of the found screen (or Alt+U) opens the report without payment and shows the
  "payment done" screen. Checked through the screens with fatlizard.fi: CREEM page → back → demo button → thank-you screen → plan.
  Alt+U itself was not pressed in the check. Anyone who finds the button can open a report for free while the switch is on.
  To take payment through CREEM again: remove the `FREE_TRIAL=on` line from `/etc/app/env` on the server and start the container again.
  CREEM refuses a return address that is a bare IP number, so the app needs a name: `APP_URL` is set on the server.
- No size cap on request bodies of the POST routes.

## Partner tech actually used
- Keenable: search and page fetch in the agents' toolbox. Fetch ran live without a key.
- CREEM: checkout creation, status check on return and webhook signature check are in the code. Run end to end in test mode on 3 Dec 14:32 from the screen: Unlock → CREEM test checkout → paid with CREEM's test card → back on the report → status check → unlocked. The webhook path is untested. The test product used was a monthly subscription ("Pro Plan", $9/month), not a one-time unlock.
- Lovable: hand-over by a "Build with URL" link. Opened once: the brief and the reference page arrive filled in.
- Claude (Anthropic API): in the toolbox (`llm`, `llmJson`). Not yet run with a real key.

## Changes vs SPEC
None. SPEC.md was updated in the same commit (pipeline, agents, contract v1, API).
