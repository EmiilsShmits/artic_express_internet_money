> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# 17 - Recommendation for the Ground Hack (3 Dec 2026)
> **07:40 update (see 20 + specs/):** price book re-verified with two sources per value: 27 tier prices VERIFIED, 0 price conflicts, 3 single-source (Notion ×2, Smartsheet Business monthly). Live Keenable reads are demo-safe on 4/12 (Asana, Trello, Basecamp, Airtable); hand-enter the other 8 from `20-pricebook.json` with citations. The ClickUp $7 pages are still live (12), but ClickUp's help page labels $7 "existing plans, billed annually", so the SPEC calls it a legacy price (no cut for new buyers) rather than "stale", and smartsheet.com/s/top-10-pm is a new stale first-party table. Spike A at 09:30 becomes a 15-minute re-check, not a build. Ready-to-copy SPECs: `specs/SPEC-proof-or-price.md`, `specs/SPEC-witness.md`.

> **Pre-run hour-1 checks (03:20, see 18/19):** Spike W (Witness) **passed 11/12** events with 2+ independent dated sources, and the bounded searches work keyless. New rule: the REFER flag uses crawl time (`acquired_at`) and must match the claim date. Spike A (Proof or Price) got the headline price right on **9/12** pages, but only **2/12 were fully correct**, with one dangerous wrong price (Smartsheet "$129"). So the price book must be **hand-verified** (embedded JSON-LD price data helps) before any number reaches the demo. The ClickUp $7 → $9 stale claim is live in 4 places. The 10:30 gate still says keep Proof or Price, but by a thinner margin than at 03:00. Witness's data is now the more proven of the two.

> **Fact-check (03:05):** both plans were fact-checked live after this file was written (see the "Fact-check" section at the end of each plan). Key changes: ClickUp's $7 is no longer on clickup.com/compare. It was on /pricing until late Oct 2026 and is still on help.clickup.com comparison articles, so cite those plus Wayback. haggl.ai is seller-side, not buyer-side. Witness's finale moved to MyStar Tue 27 Oct 16:30, with the policy bought 27 Oct 07:00. That cancellation was a technical fault, not weather.

Inputs: 3 final judges over 4 plans (plans/), smoke tests 15a/15b, attacks 16, digest. Written before the 09:00 reveal. Pseudocode only.

## 1. The call (3 lines)
1. **Build Proof or Price** (plan: `plans/haggle-line.md`): a sales line (chat first, voice on top) that checks the buyer's "X is cheaper" claim with Keenable, cuts only by the verified gap and never below the floor, then closes with a single-use CREEM discount checkout and takes a 3% outcome fee from merchant credits.
2. **Backup: Witness** (`plans/witness.md`): it reuses the same FastAPI, Keenable client and CREEM wallet code. Run a background probe in hour 1 so it is ready, and switch only through the 10:30 gate (s3).
3. **Side quests:** Verda light = **GO** (backend on a Verda CPU box, process log from minute 1). Boat MPC = **default NO-GO**: Marcus owns the main track's CREEM loop and engine. It goes ahead only if every gate in s4 passes.

### Judges' combined scores (3 judges, /100; criteria are 3-judge means, /20)
| Plan | J1 | J2 | J3 | **Mean** | Tech | CREEM+Keenable | Business | Creativity | Demo | Picked by |
|---|---|---|---|---|---|---|---|---|---|---|
| **Proof or Price** (haggle-line) | 82 | 74 | 81 | **79.0** | 15.0 | **18.0** | 15.3 | 13.7 | **17.0** | J1, J3 |
| **Witness** | 79 | 80 | 74 | **77.7** | **16.0** | 16.0 | 15.3 | 14.7 | 15.7 | J2 |
| Shelf Life | 69 | 71 | 66* | 68.7 | 13.3 | 16.0 | 10.7 | **18.0** | 11.7 | - |
| Callproof | 66 | 64 | 62 | 64.0 | 12.7 | 13.7 | 9.7 | 14.7 | 13.3 | - |
*J3's Shelf Life sub-scores add up to 69, not the stated 66. The ranking does not change.

Self-scores from the plan authors (/5) agree: Proof or Price 18/25 with demo 4, Witness 18/25, Shelf Life 18.5/25 (but business 3), Callproof 18/25 (business 3).

## 2. Why it wins, and what could change it at 09:00
### Why Proof or Price
| Criterion | Why it scores |
|---|---|
| CREEM + Keenable (18/20, the top score) | The result of the product is CREEM objects: a single-use SKU-scoped `POST /v1/discounts`, a checkout the buyer pays, a signed `checkout.completed`, and an outcome-fee debit with `idempotency_key` = checkout id. A 422 on an empty merchant wallet stops discounting. Delete Keenable and there is no verdict, so no cut. |
| Demo (17/20) | One caller, one stale claim (ClickUp "$7" on its own compare page vs Core $9 billed yearly on the pricing page), maths in code, price meter stops above the floor, QR, a 4111 payment on a phone, webhook tick. It fits 90 s. |
| Business | The buyer is a SaaS founder, which is CREEM's own customer base (Lemon Squeezy refugees before LS stops on 31 Mar 2027). $149/mo + 3% outcome fee. One kept deal ($120/yr) covers a month. |
| Team fit | Wael runs a voice-agent company (PropelAI). Marcus gets a testable deterministic engine plus the CREEM race tests. Emīls builds the price book and deploys. Olaf stages the scene and owns the chat fallback. |
| Weak spots (fix in build) | Creativity is the lowest (13.7: haggl.ai, Closio). Keenable in the call is mostly a re-check. The ICP looks forced to J2. **Fixes the judges asked for:** live Keenable search for any competitor a judge names; call count + `acquired_at` + `usage.cost` on every receipt; build chat first; the LLM never produces numbers; pitch the pricing-page chat widget as an equal channel to voice. |

### Why not the others
- **Witness** is a close second (1.3 pts). It has the best founder-market fit (Emīls's BTA claims work) and is the safest build. Its CREEM use is standard pay-per-result, its insurer buyer sits far from the judges' world, and its demo looks like other agent dashboards.
- **Shelf Life** is the most original (18/20 creativity). Its history comes from archive.org rather than Keenable, it has few real price changes to show, it is abstract in 90 s, and its refund does not match the buyer's loss.
- **Callproof** has the most failure points (phone line + custom LLM + live fetch inside a voice turn) and the smallest buyer.

### What would change the decision at 09:00 (reveal + sponsor briefs)
| Signal at 09:00-09:30 | Effect |
|---|---|
| **Keenable's 3 ideas** favour temporal retrieval, claim verification or "what was known when" | Witness +. Ask whether Time Machine / `acquired_before` is enabled for teams. If yes, see the 10:30 gate. |
| Keenable's ideas favour pricing, competitor watch or market mapping | Proof or Price + (also next to CREEM's own "Pricing Lab"). Keep it. |
| A new main-track rule (e.g. SELECT or Time Machine required, a provided dataset, a theme) | Re-score both plans in 10 minutes against the rule. A required Time Machine helps Witness more. A provided dataset is a reason to look again. |
| Organisers say round-1 rooms are loud or **ban live audio** | Proof or Price becomes chat-first on stage. Still keep it unless Spike A also fails (J3: chat-only looks generic next to Witness's receipts). |
| CREEM brief stresses **merchant tooling** (discounts, checkouts, migration) | Proof or Price + (J2's own switch condition). |
| CREEM brief stresses **agents paying per request / credits** | Neutral: both plans use credits. |
| ARCTIC27 key gives **Time Machine 200** | Not a switch by itself. It upgrades Proof or Price's "$7 was true until <date>" beat (replaces Wayback). It moves to Witness only together with the 10:30 conditions below. |

## 3. Decision tree, 09:00-10:30
```
09:00 Reveal + sponsor briefs ----> any s2 rule change? --yes--> 10-min re-score, then continue below
09:30 Dev starts. Human: ARCTIC27 -> key -> GET /v1/time-machine/versions (log 200/403 + request_id)
      Spike A (Emils)  price book: 12 PM-category pages, search + fetch+prompt, scored vs manual read
      Spike B (Wael)   browser voice widget + 1 server tool (2 s sleep) on venue wifi
      Spike C (Marcus) discount (single-use, SKU, expiry) -> checkout w/ code -> human pays 4111 -> webhook -> amount
      Spike W (Claude Code session started by Emils, background, search only) = Witness checks 2+3:
                       12 Oct-Nov 2026 events, >=2 independent dated sources each; 1 notice returned by a query_time-bounded search
      Olaf             repo from repo-template, Vercel shell, demo-merchant banner, process log
09:45 Spike E: ClickUp $7 vs $9 gap still true? --no--> pick today's stale claim (Asana/Linear) or lead with monday refusal
10:15 Spike B result --fail--> chat-first + browser TTS; voice is a stretch until 13:00 (NOT a switch)
10:30 GATE (before the CREEM workshop)
```
| Gate result at 10:30 | Decision |
|---|---|
| A >= 8/12, C green (discount applied, webhook arrives or poll works), a stale claim exists | **KEEP Proof or Price.** Lock the plan. |
| A 5-7/12 | KEEP. Demo only on pages that passed (ClickUp, monday). Switch to static pages (email tools, MoR pages) for the rest. |
| A < 5/12 **after** a category switch, **or** C: discount_code ignored **and** the per-deal product upsert is messy on a phone | **SWITCH to Witness** if Spike W passed (>= 9/12 events with 2+ sources, or 6-8 after widening to road/rail/port). |
| Both A/C fail **and** Spike W < 6/12 | Stay on Proof or Price in its simplest form: chat line + per-deal product upsert + polling. Do not start a third plan. |
| Time Machine 200 **and** `acquired_before` works **and** Spike W passed 2+3 **and** Proof or Price shows at least one amber (A 5-7 or C fallback) | Switch to Witness (J1's condition: crawl-time proof becomes a Keenable showcase). If Proof or Price is all green, keep it and use TM for its history beat. |
| No stale first-party claim at all | No switch. Lead with the monday refusal ("wrong tier, 3-seat minimum, no cut") plus a live search on a competitor the judge names. |

**Hard rule: no switching after the 11:30 Keenable workshop.** Later bad news gets the plan's fallbacks, not a new plan.
Shelf Life or Callproof come back only if (TM 200 and more than 10 clean archived price changes) or (a real phone + custom-LLM turn under 2 s heard by 10:15). None of the judges expect this.

## 4. Side quests (neither counts toward the top 40)
| | Verda add-on | Boat: MPC at a Million |
|---|---|---|
| What | FastAPI backend + always-on CREEM webhook receiver on a Verda CPU.4V.16G box (needed anyway for the webhook). After E2E, optionally Verda Flash re-parses price-book cards the Keenable prompt missed. `docs/verda-log.md` + Discord post | C++ AVX-512 batch MPC vs 16-process OSQP at matched accuracy on one boat xlarge; fleet of 8 as a stretch. Separate public repo |
| Who | Emīls (box, HTTPS, Flash); Olaf writes the process log as we go | Marcus only, max 3.75 h; Wael asks Kirill at 09:05 |
| GO if | Verda account + coupon + project ready by 09:30 **and** HTTPS (cloudflared or Caddy) is live on the box by **11:00** | **All** of: Kirill grants a plan + xlarge with avx512f; Gate 1 probes pass (ref solved >= 99%, OSQP 16-proc < 150k/s, numpy ADMM iterations <= 3x OSQP, SoA microbench >= 5x); release check at **13:30**: main demo runs end to end on the deployed URL **and** Marcus's CREEM failure paths (422, retried webhook, double-tap QR) are done or handed off |
| Timing | Flash re-parse only after the 14:30 E2E run; drop at the 16:30 freeze | Gate 1 moved off Marcus's Spike C: probes run unattended on a boat VM during 11:00-12:00 (<= 20 min of his attention). Block 13:30-16:00; **Gate 2 at 15:00**: AVX-512 >= 4x scalar and >= 2x 16-proc OSQP at matched accuracy, else stop, no entry |
| NO-GO / drop | HTTPS not up by 11:00: backend on Render/Fly or laptop + tunnel; skip the bounty (or keep only Flash if it is already load-bearing). Never let Verda delay the 14:30 E2E | Any gate fails, or the main track is late: Marcus 100% on the main track, boat repo stays private |
| Expected | Likely GO (low marginal cost) | Likely NO-GO. Judges' feasibility score 2.5/5, originality 2/5. Worth only the 09:05 ask and the background probe |

## 5. Morning checklist for you (before 09:00 unless noted)
- [ ] **Keenable:** redeem `ARCTIC27` (app.keenable.ai -> Billing -> Promo code), create an API key, save it in `secrets/.env` only, tick keys-status.md. At 09:30 fire one `/v1/time-machine/versions` call. If 403, email support@keenable.ai with the request_id and find George in person.
- [ ] **Ask George (Keenable) now, and again at the 11:30 workshop:** their 3 hackathon ideas; the Time Machine org flag; whether `acquired_before` works; whether credits cover SELECT.
- [ ] **Verda:** console.verda.com account -> create project -> redeem `ARCTIC-EXPRESS-2026` (each teammate redeems their own; it may ask for a card, which is your step) -> click Enable on the Flash model -> create an inference key -> request Tier 2.
- [ ] **CREEM questions for 10:30 (Marcus + Wael attend):** does `discount_code` apply in test checkouts, and does `expiry_date` work; is `checkout.completed` delivered in test mode; recurring `billing_type`; does a customerCredits product auto-grant (to avoid a double credit); card-on-file `POST /v1/customers/{id}/charge` enablement in the sandbox; the `/v1/sandboxes` claim flow (creem.io/claim), which we held because it creates a key, so decide whether we use it; rate limits.
- [ ] **Platform:** create the team in the Iterate "Teams" panel, all 4 join; everyone joins Discord; write the team name in team.md.
- [ ] **Organisers:** round-1 time (18:15 vs 19:30); whether live audio is OK in judging rooms.
- [ ] **Boat:** Wael asks Kirill at 09:05 for the $100+ plan, xlarge, and how entries are submitted.
- [ ] **Repo (at 09:30, not before: no prior commits):** create the public GitHub repo, copy `claude-setup/repo-template/` (CLAUDE.md, settings, docs/SPEC.md, docs/STATUS.md) into it, first commit after 09:30.
- [ ] **Other credits:** Anthropic $100 per person (active from 08:00), Lovable credits.
- [ ] **Kit:** phone hotspot charged; one phone ready to pay the 4111 test card; roles confirmed (Emīls API/price book/deploy, Marcus engine/CREEM, Wael voice/business, Olaf web/pitch/video).
- [ ] **Re-upload to the Claude Project** if team.md, ideas.md or challenges/ change after the reveal.

## 6. Research files
| File | One line |
|---|---|
| [../brief/hackathon-brief.md](../brief/hackathon-brief.md) | Rules, schedule, judging, submission, credits (source of truth) |
| [../challenges/main-track-keenable-creem.md](../challenges/main-track-keenable-creem.md) | Main track text, CREEM's 3 ideas; Keenable's 3 still missing |
| [../challenges/challenge-1-boat.md](../challenges/challenge-1-boat.md) | Boat bounty: technical novelty only, Kirill judges |
| [../challenges/challenge-2-verda.md](../challenges/challenge-2-verda.md) | Verda bounty: a Verda service must run the solution + process log |
| [../team.md](../team.md) | Team, strengths, suggested roles |
| [digest.md](digest.md) | One-page decision digest of 00-10: rules, CREEM, Keenable, Verda, Boat, judges, risks |
| [00-judges.md](00-judges.md) | Judges and mentors list with what each likely rewards |
| [01-creem.md](01-creem.md) | CREEM deep dive: API, sandbox, credits, webhooks, gotchas |
| [02-keenable.md](02-keenable.md) | Keenable deep dive: search, fetch, SELECT, Time Machine, limits, perks |
| [03-boat.md](03-boat.md) | Boat deep dive + ranked "absurdly technical" candidates |
| [04-verda.md](04-verda.md) | Verda deep dive: Inference API, CPU boxes, tiers, gotchas |
| [05-judges-winners.md](05-judges-winners.md) | What each judge values + winning patterns from past hackathons |
| [06-trends-market.md](06-trends-market.md) | Market: agentic commerce, pricing intel, crowded vs open areas |
| [07-creem-agent-buyer-flow.md](07-creem-agent-buyer-flow.md) | CREEM machine-buyer and headless test-checkout flow (what needs a browser) |
| [08-keenable-select-timemachine-access.md](08-keenable-select-timemachine-access.md) | How to reach SELECT and Time Machine programmatically |
| [09-combo-throughput-limits.md](09-combo-throughput-limits.md) | Throughput ceilings for Boat/Verda x CREEM x Keenable combos |
| [10-creem-policy-fit.md](10-creem-policy-fit.md) | CREEM acceptable-use fit per vertical |
| [11-ideas-longlist.md](11-ideas-longlist.md) | Scored long list of ideas by bucket |
| [12-shortlist.md](12-shortlist.md) | Skeptic-tested shortlist (3 skeptics per idea) |
| [13-twists.md](13-twists.md) | Original twists: new combination, memorable demo, team advantage |
| [14-round5-scores.md](14-round5-scores.md) | Round-5 panel scores, feasibility corrected |
| [15a-creem-smoke.md](15a-creem-smoke.md) | LIVE CREEM test mode: products, checkout URL, customers, credits + idempotency + 422, meters, discounts work headless; paying needs a browser |
| [15b-keenable-smoke.md](15b-keenable-smoke.md) | LIVE Keenable keyless: search ~0.3 s, fetch needs a prompt on pricing pages, TM + SELECT 401 keyless, Wayback CDX dense |
| [16-finalists-attack.md](16-finalists-attack.md) | Round 6: 11 finalists attacked (exists / apis / ship) + data probes |
| [plans/haggle-line.md](plans/haggle-line.md) | **Build plan: Proof or Price** (pick) |
| [plans/witness.md](plans/witness.md) | **Build plan: Witness** (backup) |
| [plans/shelf-life.md](plans/shelf-life.md) | Build plan: Shelf Life (most original, not picked) |
| [plans/callproof.md](plans/callproof.md) | Build plan: Callproof (voice + Verda combo, not picked) |
| [plans/mpc-at-a-million.md](plans/mpc-at-a-million.md) | Boat side quest: AVX-512 batch MPC vs OSQP, Marcus, gated |
| [../claude-setup/repo-template/](../claude-setup/repo-template/) | Event repo starter: CLAUDE.md, settings, SPEC/STATUS templates |
| [../pitch/pitch-template.md](../pitch/pitch-template.md) | Round-1 pitch template (1:30 pitch+demo, 1:30 Q&A) |
