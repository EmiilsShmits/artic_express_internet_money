> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# SPEC
Track / challenge: Main track, Keenable x CREEM (the only one that counts for top 40). Side: Verda light bounty (backend on a Verda CPU box + process log). No Boat.
Team: Emīls Šmits, Marcus Öberg, Wael Al-Abbasi, Olaf Iowa

Sources: research/plans/haggle-line.md, 15a, 15b, 16, 17, 18, 20 (+ 20-pricebook.json), digest. Tags: **P** = proven live (15a/15b/16/18/20 or the 3 Dec review probes), **D** = documented only, **H1** = prove in the first build hour. Review probes 3 Dec (keyless Keenable): search `site:help.clickup.com` "ClickUp Unlimited $7" → article 40980356364311 is hit #1, snippet "$7/user/month (existing plans, billed annually)"; live fetch clickup.com/pricing + prompt → "yearly=$9 monthly=$12".

## Problem (who hurts, concrete)
- Founder of a 5-50-person SaaS selling annual seat plans ($300-3k/yr). No sales team, or 1-2 SDRs.
- Buyers say "X is cheaper". The founder gives a blanket 15-20% off or loses the deal.
- Voice-agent playbooks route price matches to a human (Retell: "go to a rep through a warm transfer"), so AI agents cannot close them.
- Claims are often stale, legacy or the wrong tier: ClickUp's own help center says $7 (its price for *existing* plans); a new team pays $9 billed yearly.
- Size (assumption to validate in Q&A, not measured): 40 objections/mo x $600 ACV x 20% = $4,800 of contract value given away per month; if ~1/3 are stale/wrong-tier, ~$1,600/mo is kept.

## Solution (one sentence)
Proof or Price is a sales line (chat first, voice on top) that checks "X is cheaper" against X's real pricing with Keenable, cuts only by the verified gap and never below the founder's floor, closes with a single-use CREEM discount checkout, and takes a 3% outcome fee from the merchant's prepaid CREEM credits ($149/mo plan on top).
Rule that makes both sponsors load-bearing: **no fresh Keenable evidence → no cut; no CREEM wallet balance for the fee → no cut.**

## The demo story (one user, one task, start to finish — this is what we show live)
Stage slot 90 s = 10 s hook (spoken) + **≤ 75 s live flow** + 5 s close line. Caller = Marcus (judge-caller only in Q&A). Merchant **Tasklane** (banner "demo merchant, CREEM test mode"): $10/seat/mo billed annually = $50/mo, floor $8.50/seat = $42.50/mo. Competitor prices are real. This list is the acceptance test.
1. **0:00-0:05 Line open.** Tasklane page with chat open, greeting "Automated line, transcript saved." Wallet badge already loaded (`GET .../accounts/{id}/balance`).
2. **0:05-0:20 Claim.** Marcus types (or says): "We're picking a tool now. 5 seats, but ClickUp is $7 a seat." LLM fills slots only `{competitor, price_claim, unit, billing, seats, existing_customer}` (≤ 2 s, regex fallback). Keenable search (`mode:realtime`, `site:help.clickup.com`) → **claim-source card**: quote "$7/user/month (existing plans, billed annually)", URL, acquired_at. Never used as a price.
3. **0:20-0:32 Verdict: legacy price.** ClickUp card (Core $9 yearly / $12 monthly, VERIFIED 2 sources, 20-pricebook) + live re-confirm `POST /v1/fetch` clickup.com/pricing, `retrieval.max_age_hours:0`, `content.prompt`, 2.5 s budget → green "confirmed live" or grey "as of {acquired_at}". History chip (cached): Wayback 20261027010420 shows $7 on the pricing page until ≥ 27 Oct. Engine: 5 x $9 = $45 vs our $50.
4. **0:32-0:40 Offer.** "$7 is ClickUp's price for existing plans; new teams pay $9. That's $45 vs our $50, so I can do $45 a month, billed annually." Meter $50 → $45, floor line $42.50. Discount 10% (engine, not LLM).
5. **0:40-0:48 Close.** "Deal." Wallet pre-check (balance ≥ fee) → `POST /v1/customers` (team test email typed in chat, no extra form) → `POST /v1/discounts {code:"POP-{call_id}", type:percentage, percentage:10, duration:once, max_redemptions:1, expiry_date:now+15min, applies_to_products:[tasklane-team-5seats-1yr]}` → `POST /v1/checkouts {product_id, discount_code, customer:{id}, request_id:call_id, metadata}` → link + QR (~2 s of API).
6. **0:48-1:08 Pay (human, 20 s budget).** Presenter opens the link in a second tab on the demo laptop, browser autofill of test card 4111 (saved before the pitch), Pay. QR is only for the judge-caller variant.
7. **1:08-1:15 Paid + receipt.** Poll `GET /v1/checkouts?checkout_id=` every 1 s (primary for UI) / webhook `checkout.completed` (signature-verified) → fee debit `{amount:"1620", idempotency_key:"fee:{checkout_id}"}` (3% of $540) → receipt: "Claim $7 (existing plans) → new-team price $9. Matching the claim: $35. Given $45 (10%). Kept $120/yr vs matching the claim, $60/yr vs a blanket 20%. Keenable: N calls, $X. Fee $16.20. Wallet {n}." Every number links to URL + acquired_at.
Video only (not on stage): "Trello is $5" → Standard is the wrong tier, Premium $10 = ours → **no cut**. "Notion is cheaper" → single-source card → "can't verify, verified offer in 2 min". Wallet at 0 → pre-check fails → "I'll get a person to confirm that price". Keenable gateway off → verdict "unverified", no cut.

## Architecture
```mermaid
flowchart LR
  CALLER["Caller browser: chat (voice = stretch)"] -->|text| API["api/ FastAPI on Verda CPU box (cloudflared HTTPS); also serves web/ static"]
  VOICE["voice/ ElevenLabs or Vapi web (stretch), server tools"] -->|/tools/lookup, /tools/offer, /tools/close| API
  API --> LLM["slot filler: 1 LLM call, JSON schema, 2 s timeout, regex fallback"]
  API --> ENG["engine/: tier map, seat buckets, cost, offer, floor, discount %"]
  API --> DB[("SQLite: cards, calls, receipts, ledger")]
  PB["pricebook/: load 20-pricebook.json VERIFIED rows + citations; cached Wayback md"] --> DB
  API -->|claim source, off-list| KS["Keenable gateway → POST /v1/search (site, realtime)"]
  API -->|re-confirm, 2.5 s, check results[].error + stale| KF["Keenable gateway → POST /v1/fetch content.prompt, retrieval.max_age_hours 0"]
  API -->|boot: catalog as code| CP["CREEM POST /v1/products external_id upsert"]
  API --> BAL["CREEM GET balance (pre-check)"]
  API --> CC["CREEM POST /v1/customers"] --> CD["CREEM POST /v1/discounts single-use, SKU-scoped, 15 min"] --> CO["CREEM POST /v1/checkouts + discount_code"]
  CALLER -.link/QR, 4111.-> HOSTED["CREEM hosted checkout (test)"]
  API -->|primary| GC["CREEM GET /v1/checkouts?checkout_id="]
  HOSTED -->|checkout.completed, creem-signature HMAC| WH["api POST /webhooks/creem (registered via POST /v1/webhooks)"]
  GC & WH --> DEB["CREEM credits debit, idempotency_key fee:checkout_id"]
```
| Engine rule | Definition |
|---|---|
| Cut allowed | Card tier is VERIFIED (2 sources, 20-pricebook) **and** Keenable evidence is fresh: live re-confirm OK, or card acquired < 24 h with `stale:false`. **and** wallet balance ≥ fee. Demo vendors: ClickUp (lead), Trello, Asana, monday |
| No cut | SINGLE-SOURCE (Notion, Smartsheet Business monthly), NOT-PUBLISHED, Jira (blended averages), off-list, `existing_customer:true` (legacy pricing), gateway off or Keenable error → "can't verify, follow-up in 2 min" |
| Live re-confirm | Only the yearly number of the matched tier. ClickUp: pass if $9 appears as Core yearly (Keenable may label $12 wrongly; never update the card from it). Live fetch only for ClickUp, monday, Trello, Asana; never Notion, Linear, Wrike, Smartsheet on stage |
| Cost | billed_seats = max(seats, min) rounded up to the vendor bucket (Asana 2-5, +5 to 30; monday min 3, buckets of 5); flat vendors (Basecamp) = cheapest plan whose cap ≥ seats; Airtable counts editors |
| Offer | offer = max(floor, min(list, their_cost)); discount % = integer, rounded down so price never goes below floor; LLM never outputs a number |
| Stretch only | Keenable re-extraction builder for the 4 demo-safe vendors (rules in 20 §4: no glued digits, no number without billing period, JSON-LD `Offer` fallback, null not 0) |

## Partner tech used (and where it shows in the demo)
| Call | Why load-bearing | Visible in demo | Status |
|---|---|---|---|
| Keenable `/v1/search` + `site`, `mode:realtime` | Finds where the claim comes from; off-list competitors. Gateway off → no verdict, no cut | Step 2 claim-source card | **P** keyless (0.3 s p50; claim query proven 3 Dec); keyed REST **H1** |
| Keenable `/v1/fetch` + `content.prompt` + `retrieval.max_age_hours:0` | Fresh evidence gates every cut; reads help.clickup.com, which curl cannot (403) | Step 3 spinner + green/grey chip | **P** keyless/MCP (ClickUp live 1.3-1.6 s, correct); REST body shape **D**, keyed **H1**. Failed page = `results[].error` with HTTP 200; `stale:true` = older copy → treat as "as of" |
| Keenable fetch of Wayback snapshot | Dated "$7 until ≥ 27 Oct" | Step 3 history chip | **P** (16, 18); cached by 12:00, never in call path |
| Keenable per-page `usage` | Cost per call on the receipt | Step 7 | **D**, keyed only (keyless omits `usage`); exact field (`credits`/`sku`) **H1**; fallback "calls x $0.004, estimate" |
| Keenable Time Machine `/versions`, `as_of` | Replaces Wayback if enabled | Step 3 | Unproven (401 keyless; org flag) |
| CREEM `POST /v1/products` upsert | Tasklane SKU per seat count + our $149 plan as code | Arch slide | **P** one-time (`description` required); recurring unproven |
| CREEM credits `balance` pre-check + debit `idempotency_key`, 422 | Fee wallet = permission to discount; retried webhook never double-charges | Step 1 badge, 5, 7 | **P** (race-safe, 10 parallel) |
| CREEM `POST /v1/customers` | Caller becomes a customer at close | Step 5 | **P** |
| CREEM `POST /v1/discounts` | The concession itself: single-use, SKU-scoped, engine %, 15-min expiry | Step 5 | Create **P**; `expiry_date` **D**; reused code → 409 `discount_code_taken` (**D**) so code = call_id; applied amount **H1** |
| CREEM `POST /v1/checkouts` + `discount_code` | The close link | Step 5-6 | Create **P**; paying **H1** (Spike C); `custom_price` field **D** (untested fallback) |
| CREEM `GET /v1/checkouts` / webhook `checkout.completed` | Closes the call, triggers the fee | Step 7 | Poll **P** (pending only); `completed` + `order.amount_paid` **H1**; `POST /v1/webhooks` (secret returned once), `creem-signature`, dashboard "Send test event" **D** |
| CREEM meters + `/v1/events/ingest` | Line minutes per merchant | Receipt line | **P**; **stretch** after 14:30 |
| Verda CPU.4V.16G | Hosts API + always-on webhook receiver | Arch slide, `docs/verda-log.md` | **D**, **H1** |

## Out of scope (say no to these)
- Phone numbers, SMS, telephony. Browser chat (+ WebRTC voice if Spike B passes) only.
- Vercel or any second deploy: FastAPI serves the web page (one origin, no CORS).
- Recurring CREEM subscriptions for Tasklane (one-time annual SKU per seat count), meter settlement, card-on-file charge.
- `POST /v1/sandboxes` unless the team OKs creating that key at 09:30; Agentic Marketplace, SELECT, Monitors (story only).
- Live extraction rebuilding cards on stage; live fetch of Notion, Linear, Wrike, Smartsheet.
- Half-gap matches on third-party evidence. Existing-customer legacy pricing ("can't verify, follow-up").
- Login, multi-merchant admin, CRM sync, merchant settings UI (config file only).

## Risks / unknowns
| Risk | Fallback |
|---|---|
| Discount not applied in test checkout (Spike C, 09:30-10:30) | Per-deal product at the quoted price, upsert `external_id:deal-{call_id}` (**P** create, ~750 ms); receipt says "per-deal price" |
| Paying takes > 20 s on stage | Saved test card autofill on demo laptop; if still slow, cut step 4 speech to one line; recorded video is the backup |
| Webhook not delivered / tunnel URL changes / `creem listen` won't install (no Homebrew) | Poll is primary for UI and also triggers the fee (same idempotency_key, so both paths → one debit); re-register `POST /v1/webhooks` on boot |
| CREEM policy: Tasklane's sales and our fee wallet in one store reads as "selling for others" | Say it: production = merchant's own CREEM store via its key, ours sells only the $149 plan + fee credits. Demo = one test store, banner "one test store plays both roles"; 2nd store only if team OKs `POST /v1/sandboxes` |
| Judge: "$7 is still true for existing ClickUp customers" | Agent asks only when unclear; `existing_customer:true` → no cut. Caller line says "picking a tool now" |
| ClickUp help article or pricing changes before 18:00 | Re-check 09:45 and 16:00; switch lead to Asana guide "$7" or smartsheet.com/s/top-10-pm (20 §5); Trello beat: list $12, floor $9.50, Premium $10 x 5 = $50 vs $60 → 16% → $50.40 |
| Live re-confirm slow, `stale:true` or wrong label | Yearly-only check; miss = "as of {acquired_at}", cut still allowed if card < 24 h |
| Wayback unreachable | Snapshot markdown cached by 12:00; TM if enabled |
| LLM slot filler slow/wrong | 2 s timeout → regex for "{vendor} is ${n}", seats; LLM never sees prices for maths |
| Keenable keyless 1k/h per venue IP | Key redeemed 09:30 (human); one gateway; cache; rehearse in cached mode |
| Rehearsals reuse keys | `demo_reset`: new call_id, customer email alias, discount code, checkout per run |
| Judge: "isn't this haggl.ai?" | haggl.ai is seller-side vs buyers' AI agents, buyer brings proof, Stripe. We take humans live, fetch proof ourselves, normalise plans, settle on CREEM |
| Verda HTTPS not up by 11:00 | Laptop + cloudflared for the demo; drop the bounty, never delay the 14:30 E2E |

## Work split (who/which agent owns which folder)
| Person | Owns | Folders |
|---|---|---|
| Emīls (ML/deploy) | FastAPI, Keenable gateway (key, cache, 2.5 s budget, error/stale handling, call+cost counter), price-book loader from 20-pricebook.json, Wayback cache, Verda box, deploy | `api/`, `pricebook/`, `infra/` |
| Marcus (core algorithms) | Engine (tier map, buckets, cost, offer, floor, %), CREEM client (products, balance, customers, discounts, checkouts, poll, webhook HMAC, ledger), tests | `engine/`, `creem/`, `tests/` |
| Wael (agents/business) | Chat agent (prompt, slot schema, regex fallback, say-lines, consent), voice on top, catalog config, `demo_reset`, card sign-off with Emīls, business slide, Q&A | `agent/`, `voice/`, `scripts/`, `docs/business.md` |
| Olaf (demo/pitch) | One static page (split screen, meter, receipt, link/QR, chat UI), pitch, video, README credits, Verda log | `web/`, `pitch/`, `video/`, `README.md`, `docs/verda-log.md` |

| Time | Emīls | Marcus | Wael | Olaf |
|---|---|---|---|---|
| 09:30 | Redeem ARCTIC27 + key (human), TM call; 09:45 re-check ClickUp; keyed search+fetch smoke (`usage` field) | Spike C: product → discount → checkout → pay 4111 → read `completed` + `order` | Spike B voice (30 min cap); slot schema | Repo from template, page shell, banner, log |
| 10:30 | Gate. Verda box + HTTPS, `/health` by 11:00 | CREEM workshop (discount, webhook, policy Q) | CREEM workshop | Page served by FastAPI by 11:00 |
| 11:30 | Keenable workshop; pricebook loader + Wayback cache | Engine + unit tests (lunch shift) | Keenable workshop; chat agent on fixtures | Meter + receipt from fixtures |
| 13:00 | `/tools/lookup` live (search + re-confirm) | Close: balance → discount → checkout → poll → fee debit | Agent calls lookup/offer/close | Link/QR + polling wired |
| 14:30 | **First end-to-end run on deployed URL** (chat → pay → fee). Not green by 15:00 → cut voice + meters | | | |
| 15:00 | Verda workshop; history chip; meters (stretch) | Webhook HMAC, replay, 422/pre-check tests | Voice on top only if E2E green; 10 rehearsals | Chat polish, video-only beats |
| 16:00 | Re-check lead beat; cached-mode snapshot | Bug fixes only | Pitch numbers, Q&A | 3 timed runs |
| 16:30 | **Freeze.** Record video (dinner in shifts) | | | |
| 17:30 | Repo public, no `.env`, README credits | | YouTube description | Upload video |
| **17:55** | **Submit** (video, repo, description); Verda Discord post | | | Pitch rehearsal x3 |

## Data contracts
PriceCard: `{"vendor":"ClickUp","url":"https://clickup.com/pricing","model":"per-seat|banded|flat","cut_allowed":true,"tiers":[{"name":"Core","monthly_usd":12,"yearly_usd_per_month":9,"status":"VERIFIED"}],"seat_rules":{"min":null,"buckets":null,"cap":null,"counts":"all_members"},"sources":[{"kind":"keenable_fetch|jsonld|raw|browser","url":"...","acquired_at":"2026-12-03T05:33:00Z"}],"signed_off_by":"emils|null","history":{"url":"web.archive.org/web/20261027010420/...","shows":"$7"}}`

Claim (LLM slots only): `{"call_id":"c42","competitor":"clickup","tier":null,"price_claim":7,"unit":"seat","billing":"unknown|monthly|yearly","seats":5,"existing_customer":false,"parser":"llm|regex"}`

Verdict: `{"call_id":"c42","verdict":"true|legacy|stale|wrong_tier|unverified","claim_source":{"url":"help.clickup.com/...","quote":"$7/user/month (existing plans, billed annually)"},"matched_tier":"Core","their_cost_mo":45,"our_cost_mo":50,"gap_mo":5,"reconfirm":{"ok":true,"ms":1300,"stale":false}|{"ok":false,"as_of":"..."},"say":"..."}`

Offer: `{"call_id":"c42","list_mo":50,"floor_mo":42.5,"offer_mo":45,"discount_pct":10,"floor_hit":false,"claim_mo":35,"kept_vs_claim_yr":120,"kept_vs_blanket20_yr":60,"wallet_ok":true}`

Close: `{"call_id":"c42","product_id":"prod_...","external_id":"tasklane-team-5seats-1yr","customer_id":"cust_...","discount_code":"POP-C42","checkout_id":"ch_...","checkout_url":"...","status":"pending|completed","paid_cents":54000,"trigger":"webhook|poll"}`

Ledger: `{"call_id":"c42","kind":"fee|minutes","idempotency_key":"fee:ch_...","event_id":"c42:3","amount":"1620","creem_status":201|409|422,"balance_after":"..."}`

Receipt: `{"call_id":"c42","verdict":Verdict,"offer":Offer,"close":Close,"keenable":{"calls":3,"cost_usd":0.012,"cost_source":"usage|estimate"},"fee_cents":1620,"mode":"live|cached"}`

## Acceptance checks
- [ ] Live flow (steps 1-7) ≤ 75 s by stopwatch, pay step ≤ 20 s, in 3 consecutive runs on the deployed URL before 16:30, each after `demo_reset`, zero manual fixes (chat path; voice only if Spike B passed).
- [ ] Claim → verdict card on screen ≤ 3 s (p50 of 10 runs); live re-confirm result or "as of" shown within 2.5 s.
- [ ] Engine unit tests: ClickUp 5 seats → offer $45, 10%; Trello "$5" → wrong_tier, no cut; Asana 8 seats → 10 billed; floor never crossed (property test, 1-50 seats, all cut-allowed vendors); SINGLE-SOURCE / off-list / `existing_customer:true` → no cut.
- [ ] After the 4111 payment, `GET /v1/checkouts?checkout_id=` shows `status:"completed"` and the paid amount 54000 cents (`order.amount_paid` or equivalent field, confirmed in Spike C).
- [ ] Webhook: same signed body delivered twice (dashboard "Send test event" or `creem listen` replay) → exactly one `cct_` for `fee:{checkout_id}`; poll + webhook both firing → one debit; tampered body → 401, no debit.
- [ ] Wallet below fee → pre-check fails → agent says it will get a person, no discount code created (count discounts before/after).
- [ ] Kill switches: gateway disabled → verdict "unverified", 0 discounts created; CREEM key unset → no offer below list, close disabled.
- [ ] Every receipt shows claim-source URL + quote, card URL + acquired_at, re-confirm status, Keenable call count + cost (labelled estimate if keyless), formula, fee, wallet balance.
- [ ] Public repo: no `.env`, README credits all APIs/models, first commit after 09:30 on 3 Dec; video on YouTube by 17:45.

## Review notes
| Issue | Fix |
|---|---|
| Demo 90 s left no time for the hook; paying 4111 on a phone in 10 s is unrealistic; "tab pre-created" impossible before the checkout exists | Live flow ≤ 75 s inside a 90 s slot; pay step 20 s on demo laptop with saved test-card autofill; QR only for judge-caller |
| ClickUp help page says "$7 … (existing plans, billed annually)": $7 is true for legacy customers, a judge can break the "stale" verdict | Verdict `legacy`, slot `existing_customer`, caller line "picking a tool now", existing customers → no cut |
| Keenable not load-bearing at runtime (pinned cards give a verdict without it); kill switch was artificial | Rule: cut only with fresh Keenable evidence (live re-confirm or card < 24 h, `stale:false`); gateway off → unverified |
| CREEM wallet only charged after the fact | Balance pre-check before any discount; fee wallet = permission to discount |
| `usage.cost` assumed; keyless responses omit `usage`; fetch errors arrive as HTTP 200 | Per-page `usage` (keyed, field **H1**), estimate label; gateway checks `results[].error` and `stale` |
| Webhook path marked as if wired; no registration step | `POST /v1/webhooks` (secret once) on boot; poll is primary and also triggers fee via same idempotency_key |
| One test store sells Tasklane seats and holds our fee wallet = "selling for others" policy risk | Named in risks + on-screen banner; production = merchant's own store |
| "Kept $120/yr" compared only to the buyer's claim | Receipt shows kept vs claim and vs blanket 20%; size line marked as assumption |
| Scope too big for 18:00 (Vercel + Verda, extractor, meters, voice) | FastAPI serves web; cards load from 20-pricebook.json; extractor, meters, voice = stretch; cut gate at 15:00 |
| Slot-filling LLM missing from architecture | One LLM call, JSON schema, 2 s timeout, regex fallback |
| Auto vs pinned rule ambiguous (risk row "strict reading") | Single "cut allowed / no cut" table |
| Discount code reuse → 409; no expiry | Code `POP-{call_id}`, `expiry_date` +15 min (**D**) |
| Vague checks ("$540", "≤ 90 s") | Field-level checks, latency budgets, before/after counts, replay method |
