> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Build plan: Proof or Price (was "Haggle Line")
3 Dec 2026. Sources: 13-twists #7, 14-round5, 16-finalists-attack §5, 15a, 15b, digest. Pseudocode only; no product code in this folder.
New Keenable probes for this plan (3 Dec, keyless search, realtime): monday.com/pricing (acquired 21 Nov, re-read live 03:00 3 Dec) shows Basic $9 / Standard $12 / Pro $19 per seat per month, billed annually, "Plans start from 3 users". These shown rates already include a "Special offer" (calculator at 10 seats: -$10/-$20/-$30 a month, struck totals $100/$140/$220). clickup.com/pricing (live 3 Dec) shows **Core $9 per user per month billed yearly; "Regular price $12" is the monthly-billing price (Monthly/Yearly toggle, "Save up to 33% with yearly"), not a time-limited promo. "pooled" on the card refers to AI credits, not seats.** ClickUp's clickup.com/compare pages now say Core $9 (live 3 Dec), but its **help-center comparison articles (help.clickup.com, "April 2026") still say "Unlimited $7/user/month"** (live 3 Dec). That gap is a real stale claim we can catch on stage. Re-check at 09:45.

## 1. Pitch + what changed
**One sentence:** a sales line (voice, with a chat fallback) for seat-based SaaS. When a buyer says "X is cheaper", it reads X's pricing with Keenable while the call is still going, works out what X really costs for this buyer (tier, seats, minimum, billing period, promo vs. regular price), and cuts the price only by the verified gap and never below the floor. The cut goes out as a single-use CREEM checkout link, with a cited receipt.

| Change | Why (attack 16 §5) |
|---|---|
| Renamed to **Proof or Price** | "Haggle" collides with haggl.ai, a Devpost project and a GitHub repo |
| A **price book** built and verified in hours 1-3 is the main source. A live fetch only re-confirms, in the background, within a 2.5 s budget | A live fetch failed on 4 of 6 SaaS pages and took 1-13 s |
| Fetch always takes `content.prompt`. Search snippets (0.3 s) are the second source. Wayback snapshots (read through Keenable fetch) supply history | 15b: notion/linear return no prices without a prompt. Time Machine returns 401 keyless |
| Monitors "changed Tuesday" cut. History beat = "your $7 was true until <date>" from a dated snapshot | Monitors only see changes after they are created |
| Demo category = project-management seats (monday.com, ClickUp, Asana, Linear .md) | These pages parse (monday and ClickUp correct in 16; linear.app/pricing.md via search) |
| ICP moved to annual seat plans ($300-3k/yr). $49 self-serve dropped | "A $49 product is odd for a phone line" |
| Browser WebRTC voice + on-screen QR. No phone number or SMS | No telephony/TCPA risk. Fits in Wael's hours |
| Same tools behind a **chat widget** on the pricing and cancel pages (the useful part of Exit Receipt) | The demo still runs if voice breaks. Second channel for merchants |
| Plan-cost maths, floor and discount % are **deterministic code**. The LLM only fills claim slots | Judges ask "what if the LLM hallucinates a price" |
| 3 outcomes shown: refuse (claim false), match (verified gap), can't verify (follow-up in 2 min) | "Show a refusal on purpose"; no fake certainty |

**vs haggl.ai (corrected 3 Dec):** haggl.ai is **not** buyer-side. It is a seller-side AI sales agent (Stripe App Marketplace app + Free/Pay-as-you-go plans) that negotiates with *shoppers' AI assistants*: merchant-set levers (volume, switching, annual, bundle, upsell), proof rules, a price floor, a single-use coupon on a Stripe Checkout Session; the buyer's agent supplies proof (DKIM-verified email receipts). Fee: 10% of the discount used. Our real differences: we serve **human buyers on a live voice/chat line**, we **fetch the competitor's public pricing ourselves** (buyer brings no proof), we normalise plans that are not alike (tier mapping, minimums, annual vs monthly, promo vs regular), and we settle through CREEM MoR with a cited receipt. Churn-Rescue AI (Devpost, voice retention) has no payment link (closes with a PDF addendum over a simulated WhatsApp webhook) and no per-seat maths, **but it does scrape an unknown competitor's pricing live**, so "we look up the competitor" alone is not unique. Closio (Shopify app) discounts on hesitation without checking claims. Price Matcher (Shopify) handles identical products only.

## 2. User, pain, buyer, pricing
| Item | Answer |
|---|---|
| User | The buyer on a "talk to sales"/pricing page of a 5-50-person SaaS selling annual seat plans |
| Buyer (pays us) | Founder or head of growth at that SaaS. No sales reps, or 1-2 SDRs. Often a Lemon Squeezy refugee moving to CREEM before LS stops transactions on 31 Mar 2027 |
| Pain | Price objections get a blanket 15-20% off, or the deal is lost. Voice-agent playbooks (Retell, Vapi) send price-match requests to a human, so agents cannot close them |
| Pain size (example) | 40 objections/mo × $600 ACV × blanket 20% = $4,800/mo given away. If 1/3 of claims are stale or the wrong tier (our ClickUp $7 vs $9 case), roughly $1,600/mo is kept |
| Our price | **$149/mo** (sold via CREEM): 300 line minutes, a price book of 15 competitors refreshed daily, chat widget. **Outcome fee 3% of first-year contract value** on verified closes, debited from prepaid CREEM credits. Extra minutes come out of credits |
| Our cost per call (est.) | ~6-10 Keenable calls × $0.004 = $0.04; voice ~$0.10/min × 4 min = $0.40 (confirm vendor rate); LLM ~$0.05. Total ≈ $0.50. Price book refresh 15 pages × 30 days = $1.80/mo |
| Margin example | Merchant with 40 calls/mo: our cost ~$22. Revenue $149 + 3% × (10 closes × $510) = $302/mo |

## 3. Demo story (90 s, round-1 slot). One caller, one task: "buy 5 seats of Tasklane, cheaper"
Tasklane = **labelled demo merchant** ("demo merchant, CREEM test mode" banner): our own test store, $10/seat/mo billed annually, floor $8.50 set by the merchant. Competitors and their prices are real.
| t | What happens | Live / prepared |
|---|---|---|
| 0:00-0:12 | Olaf: "Every SaaS founder hears 'X is cheaper'. They cave 20% or lose the deal." | Spoken |
| 0:12-0:20 | Marcus (the caller) clicks **Talk to sales** on the Tasklane page. Agent: "This call is automated and recorded. How can I help?" | LIVE (WebRTC) |
| 0:20-0:45 | "I need 5 seats, but ClickUp is $7 a seat." Agent: "Pulling up ClickUp now." Split screen: price-book card clickup.com/pricing (acquired_at shown) + a live re-confirm spinner that turns green ("confirmed live, 1.3 s"). Receipt: "$7 is ClickUp's old Unlimited price (still in their help-center comparison article; on clickup.com/pricing until at least 27 Oct 2026, Wayback 20261027010420, gone by 1 Nov). Today: Core $9 per user per month billed yearly ($12 if billed monthly)." Engine: 5 × $9 = $45/mo vs our $50 | LIVE search + fetch re-confirm + maths; card and snapshot PREPARED 10:00-12:00 today, shown with timestamps |
| 0:45-0:55 | Agent: "You're right that they're cheaper, by $5, not $15. I can do $45 a month, annual." The price meter slides from $50 and stops at $45, with the $42.50 floor line visible below | LIVE (deterministic offer) |
| 0:55-1:10 | `POST /v1/discounts` (10%, single-use, this SKU) → checkout with `discount_code` → QR on screen. Marcus scans it and pays with 4111 on his phone (email prefilled) | LIVE CREEM test mode |
| 1:10-1:22 | Webhook tick "checkout.completed, signature OK". Outcome fee debited from the merchant's CREEM credits (`idempotency_key` = checkout id), balance shown | LIVE |
| 1:22-1:30 | Receipt: "Claim $7 → verified $9. Naive match: $35. Given: $45. Kept: $120/yr. 6 Keenable calls, $0.02." Olaf: "Proof or Price." | LIVE numbers |
Video only (not the 90 s): monday "$9" refusal (Basic lacks the Tasklane-equivalent features; Standard $12 × 5 = $60 > $50, so no cut) and an off-list competitor → "can't verify, I'll send a verified offer in 2 min" → follow-up appears.
Backup: if ClickUp's page changes by 09:45, use whatever is true today. The beat is "claim vs current verified page", not a scripted number.

## 4. Architecture + stack
```mermaid
flowchart LR
  C[Caller browser\nWebRTC voice / chat widget] --> V[Voice agent platform\nWael's stack, server tools]
  V -->|HTTPS tool calls| A[FastAPI api/\nVerda CPU box]
  C -.QR scan.-> K[CREEM hosted checkout\ntest mode]
  A --> PB[(SQLite: price book cards,\ncalls, receipts, ledger refs)]
  A --> E[engine/: tier map, normalise,\noffer + floor, discount %]
  A -->|search / fetch+prompt| KN[Keenable API]
  A -->|discounts, checkouts, customers,\ncredits, meters| CR[CREEM test API]
  CR -->|checkout.completed signed| A
  B[pricebook/ builder job\nsearch+fetch, Wayback via fetch,\nSELECT if key] --> PB
  W[Next.js web/ on Vercel\nsplit screen, receipt, QR] -->|poll 500 ms| A
```
| Layer | Choice | Note |
|---|---|---|
| Voice | **Wael's PropelAI stack, decided at 09:30.** Default ElevenLabs Agents or Vapi web call: browser WebRTC widget + webhook "server tools" | No phone numbers. The voice LLM only fills tool args; the tool reply contains the exact sentence to speak |
| Chat fallback | Same tools behind a text box in web/ + browser `speechSynthesis` | Built by Olaf from the same API |
| Backend | FastAPI (Python, Emīls) on a Verda CPU.4V.16G box, Caddy or cloudflared for HTTPS | Always-on webhook receiver. Fallback host: Emīls's laptop + tunnel for the demo only |
| Frontend | Next.js on Vercel | Polls `/calls/{id}/events`; no websockets |
| LLM (price-book extraction only) | Keenable `content.prompt` first; Verda Flash only if a card needs re-parsing | Never in the voice turn path |
Tool endpoints (pseudocode contract): `POST /tools/lookup {competitor, tier?, price_claim, unit?, billing?, seats}` → `{verdict: true|stale|wrong_tier|unverified, their_cost, our_cost, gap, say}`; `POST /tools/offer {call_id}` → `{offer, floor_hit, say}`; `POST /tools/close {call_id, email}` → `{checkout_url, qr}`; `POST /webhooks/creem`; `GET /calls/{id}/events`.
Engine rules: tier map (merchant config: Tasklane Team ≈ ClickUp Core ≈ monday Standard ≈ Asana Starter); effective = price × max(seats, min_seats) × (annual? 1 : monthly factor); use the promo price only if the page shows it now and say "promo"; offer = max(floor, min(list, their_effective)); discount % = floor-safe integer, rounded so the result never goes below the floor. Source tiers: first-party confirmed live or card < 24 h → full match; third-party only → half the gap, stated; none → no cut, follow-up.

## 5. CREEM (all proven headless in 15a unless marked)
| Endpoint | Load-bearing job |
|---|---|
| `POST /v1/products` (upsert by `external_id`, `?dry_run=true`) | Merchant catalog as code: Tasklane Team annual SKU + our own "Proof or Price $149" product (one-time proven; recurring billing_type NOT proven, check at 10:30) |
| `POST /v1/customers` | Caller becomes a customer at close (email from the QR form) |
| `POST /v1/discounts` (`percentage`, `max_redemptions`, `applies_to_products`) | The concession itself: `max_redemptions:1`, this SKU only, % computed by the engine. `duration` is required (`once` for the annual SKU). `expiry_date` is documented but untested (verify in hour 1) |
| `POST /v1/checkouts` + `discount_code` + `customer`, `GET /v1/checkouts?checkout_id=` | Closing link (QR). The poll is the fallback if a webhook is late. Discount is not echoed, so check the amount after payment |
| Webhook `checkout.completed` + `creem-signature` HMAC | Closes the call log and triggers the fee. **NOT yet proven live** (needs a browser payment): hour-1 test. `creem listen` (CLI) forwards real signed webhooks to localhost with no tunnel, useful for the hour-1 test |
| `POST /v1/customer-credits/accounts`, `/credit`, `/debit` (`idempotency_key`), `/balance`, 422 | Merchant's prepaid wallet: outcome fee debit key = checkout id (no double charge on retried webhooks). **422 `insufficient_balance` → the line stops offering discounts and routes to a human.** That is the guard |
| `POST /v1/meters`, `/v1/events/ingest` (`event_id` = call_id + minute), `GET .../consumed?customer_id=` | Line minutes metered per merchant; overage settles as a credit debit |
| `POST /v1/sandboxes` | Stretch: a new merchant self-provisions a store. Held in 15a because it creates a key, so we need the user's OK on the day |
Delete CREEM → no link, no floor-safe concession, no fee. The product cannot close or bill.

## 6. Keenable (proven in 15b/16) + fallbacks
| Call | Proven | Job |
|---|---|---|
| `POST /v1/search` `site:` + query "pricing per seat billed annually" | 0.26-0.35 s; first-party prices in snippets (slack, linear .md, monday, clickup today) | Price-book discovery; 2nd source in the call path; off-list competitors |
| `POST /v1/fetch` + `content.prompt` "List every paid tier: name, price per seat per month, billing period, minimum seats, promo vs regular" | monday and ClickUp correct, 1.3-1.7 s | Builds the cards (cached read ~0.3 s) |
| `/v1/fetch` `retrieval.max_age_hours:0` | 1-13 s, flaky on JS pages | Background re-confirm with a 2.5 s budget. On a miss: "as of <acquired_at>" label |
| `/v1/fetch` of `web.archive.org/web/<ts>/<url>` + prompt | Works via Keenable (16 §1); CDX direct is flaky | Dated history ("$7 until <date>"), pre-fetched and cached, never in the call path |
| Time Machine `/versions`, `/fetch as_of` | 401 keyless; key + org flag needed (403 `time_machine_not_enabled` otherwise). Since 25 Nov `versions` takes ONE `url` in a POST body. TM fetch rejects `content.prompt` (400), so parse its markdown in code | If enabled by 12:00: replaces Wayback for the 3 demo pages. Else Wayback |
| SELECT (MCP, key) WEB_FETCH + SEM_EXTRACT over 15 URLs | 401 keyless | If the key works: one pre-run cross-check of the price book ("2 extractors agree" badge), cached `result_set_id`. Else skip |
| Monitors (page type, key) | untested | Post-demo daily refresh trigger for cards; free; story only |
Every card stores URL, acquired_at, extraction method and `usage.cost`; the receipt shows call count + cost. Delete Keenable → no verdict, so the line can never cut.

## 7. Bounty add-on
| Option | Add | Cost | Verdict |
|---|---|---|---|
| Verda | Backend already on a Verda CPU box (needed anyway for the webhook) + Verda Flash re-parses cards the prompt missed + process log | +1-1.5 h (Emīls), log by Olaf | **Worth it, light version only**, after the E2E run works (~14:30). Skip if the core is late |
| Boat | none | - | No: nothing here needs a fleet |

## 8. Work split (owned folders in the event repo)
| Person | Owns | Folders |
|---|---|---|
| Emīls | FastAPI, Keenable client, price-book builder, deploy (Verda box, HTTPS, env), Verda add-on | `api/`, `pricebook/`, `infra/` |
| Marcus | Engine (tier map, normalise, offer, floor, discount %) + unit tests; CREEM client: discounts, checkout, webhook verify, idempotent ledger, race test (double-tap QR, retried webhook) | `engine/`, `creem/`, `tests/` |
| Wael | Voice agent (platform, prompt, tool schemas, filler lines, consent notice), card verification by hand with Emīls, pricing/business slide, Q&A | `voice/`, `docs/business.md` |
| Olaf | Next.js split screen, price meter, receipt, QR, chat fallback; pitch, video, process log, README | `web/`, `pitch/`, `video/` |

## 9. Hour plan
| Time | Emīls | Marcus | Wael | Olaf |
|---|---|---|---|---|
| 09:30-10:30 | Spike A (price book parse) + Keenable key | Spike C (CREEM close loop) | Spike B (voice) | Repo, Vercel shell, banner, log starts |
| 10:30-11:00 | Deploy API skeleton on Verda (**live by 11:00**) | CREEM workshop (asks: discount expiry, recurring product, webhook test, sandboxes) | CREEM workshop | Deploy web shell (**live by 11:00**) |
| 11:00-11:30 | Lunch (shift 1) | Engine + tests | Lunch (shift 1) | Engine UI wiring |
| 11:30-12:00 | Keenable workshop (TM flag, SELECT, credits) | Lunch (shift 2) | Keenable workshop | Lunch (shift 2) |
| 12:00-14:30 | 15 cards built + hand-checked; Wayback snapshots | Offer → discount → checkout → webhook → fee | Tools wired to voice; filler + say lines | Split screen, meter, receipt, QR |
| 14:30 | **First end-to-end run** (voice → close → fee) | | | |
| 14:30-16:30 | Verda Flash add-on (if green), re-confirm budget | Failure paths: 422, retries, can't-verify | Rehearse 10 calls, tune turns | Chat fallback, polish, video script |
| **16:30** | **Feature freeze.** 16:30-17:30 record video (dinner in shifts) | | | |
| 17:30-17:55 | Upload YouTube, README, credits/licences, submit by 17:55 | | | Pitch rehearsal ×3 |

## 10. Hour-1 de-risk (09:30-10:30)
| Spike | Test | Pass | Kill / pivot |
|---|---|---|---|
| A Price book (Emīls) | 12 PM-category pages: search snippet + fetch with prompt, cached and live; score tier/price/billing/min seats against a manual read | ≥8/12 correct, cached ≤1 s | <5/12 → switch category (static pages: email tools, MoR pages). Still <5 → drop the idea, fall back to the runner-up plan |
| B Voice (Wael) | Browser widget + 1 server tool that sleeps 2 s; on venue wifi | Turn with tool < 4 s incl. filler, 5/5 calls clean | Not working by 10:30 → chat-first + browser TTS, voice as a stretch until 13:00 |
| C CREEM close (Marcus) | Discount (single-use, SKU, expiry) → checkout with code → human pays 4111 → webhook verified → paid amount discounted | All green | Discount not applied → per-deal product at the quoted price via upsert. Webhook fails → poll `GET /v1/checkouts` |
| D Keys (human, 09:30) | Redeem ARCTIC27, create Keenable key, call `/v1/time-machine/versions` | 200 | 403 → email support + ping George; plan stays on Wayback (no kill) |
| E Demo truth (Emīls, 09:45) | Re-check the ClickUp $7 vs $9 gap (pricing page + help.clickup.com comparison article), monday's 3-seat minimum, and monday's "Special offer" at 5 seats (flat or per seat? needs a browser) | Gap still true | Gap gone → use the claim that is stale today (Asana/Linear), or lead with the monday refusal |

## 11. Risks
| Risk | Mitigation |
|---|---|
| Live fetch slow or empty on JS pages | Price book first; re-confirm in the background with a 2.5 s budget; label "as of"; demo only on pages that passed Spike A |
| Judge names an off-list competitor | Search snippets → if first-party price found, match with "unconfirmed" cap; else honest "can't verify, follow-up in 2 min" (this is a feature, rehearse it) |
| Wrong maths or LLM-invented price | Engine in code with unit tests; LLM never produces numbers; the receipt shows the formula |
| Demo looks staged | Real competitors, timestamps, "demo merchant" banner, judge may play the caller |
| Venue wifi / WebRTC drop | Chat fallback; phone hotspot; recorded run as backup |
| Webhook not reachable | Verda box always-on; poll checkout status as fallback |
| 4111 payment slow on stage | Email prefilled; Marcus pays while Olaf narrates; video shows it in full |
| Policy (CREEM) | We sell SaaS to merchants; the discount is the merchant's own product; no comparative disparagement, only cited facts; consent line at call start |
| "Crowded voice agents" | Lead with verify-then-cut + plan normalisation; name haggl.ai, Churn-Rescue and Closio in Q&A, not in the pitch |

## 12. 90-second pitch (~200 words, Olaf; demo beats from §3 in brackets)
"Every SaaS founder hears it: 'ClickUp is cheaper.' With no sales team, you either cave twenty percent or lose the deal. AI sales agents don't help. Their own playbooks say: send price matches to a human.
Proof or Price is a sales line that checks the quote before it cuts the price. [Marcus calls] 'Five seats, but ClickUp is seven dollars.' While it talks, Keenable reads ClickUp's pricing: our price book, re-confirmed live, with the dated snapshot. Seven dollars was true until late October. Today it's nine dollars per user, billed yearly. Our code, not the LLM, does the maths: forty-five a month, not thirty-five. [meter stops] It cuts by the verified gap, never below the founder's floor, and CREEM mints a single-use discount. [QR, pay] Marcus pays. The signed webhook lands, and our 3% outcome fee is debited from the merchant's CREEM credits with an idempotency key.
Every concession has a receipt: source, timestamp, formula, cost. A naive price match would have given away $120 a year on this one call.
Founders pay $149 a month plus 3% of what we close, via CREEM. Wael already runs a voice-agent company, so this is the next feature his customers ask for."

## 13. Judge questions
| Q | A |
|---|---|
| What if their pricing page doesn't parse? | The price book is built and hand-checked before calls, re-confirmed live within 2.5 s, otherwise labelled "as of". No proof → no cut, follow-up offer |
| Isn't this haggl.ai / Closio? | haggl.ai is also seller-side, but it negotiates with shoppers' AI agents and the buyer's agent brings the proof (email receipts); Stripe only. Closio discounts on hesitation. We take human buyers on a live line, fetch the competitor's public price ourselves, normalise unlike plans, and settle through CREEM with a cited receipt. Do NOT say "haggl.ai is buyer-side" |
| "Existing ClickUp customers still pay $7" | True: workspaces not yet moved keep their plan and price; ClickUp says price updates start at renewal, no earlier than Jan 2027. We match the price a new buyer pays today; if the caller is an existing Unlimited customer, the agent says so and routes to "can't verify, follow-up" |
| Can the buyer game it? | Only first-party evidence fully counts; single-use, SKU-scoped code; floor in code; 422 on an empty merchant wallet stops discounts |
| Why would a founder pay $149? | One kept deal ($120+) covers it; we show kept margin per call |
| Where is Keenable more than search? | Fetch with extraction prompts, live re-confirm, dated history; SELECT cross-check and Time Machine when enabled. Cost per call shown on the receipt |
| Why CREEM and not Stripe? | MoR for EU VAT on annual seats, credits ledger with idempotent debits for outcome fees, single-use discounts; Lemon Squeezy refugees are landing there now |

## 14. 2-minute video shot list
| t | Shot |
|---|---|
| 0:00-0:10 | Olaf to camera: the "X is cheaper" problem, blanket-discount stat |
| 0:10-0:55 | Screen + audio: ClickUp $7 call end to end (§3), split screen with receipt |
| 0:55-1:10 | Phone close-up: QR → CREEM checkout → 4111 → webhook tick + credits debit |
| 1:10-1:25 | Cut: monday "$9" refusal (wrong tier, 3-seat minimum) + off-list "can't verify" follow-up |
| 1:25-1:40 | Architecture slide: Keenable calls (search, fetch+prompt, snapshots) and CREEM endpoints, each labelled "delete it and this breaks" |
| 1:40-1:52 | Pricing: $149/mo + 3% outcome; cost per call ~$0.50; kept-margin counter |
| 1:52-2:00 | Team line + name + repo URL |

## Fact-check (03:05, 3 Dec)
Keenable search + fetch (live, `max_age_hours:0` where noted), public curl GETs, Wayback CDX. Wrong facts above are fixed in place.
| Claim | Status | Source URL | Note |
|---|---|---|---|
| ClickUp Core $9/user/mo billed yearly | confirmed | https://clickup.com/pricing | Live 3 Dec. Business $17, MAX $100 yearly |
| ClickUp "regular $12" = promo vs regular | corrected | https://clickup.com/pricing | $12 is the **monthly-billing** price (Monthly/Yearly toggle, "Save up to 33% with yearly"). Do not label $9 as "promo" |
| ClickUp Core seats are "pooled" | corrected | https://clickup.com/pricing | "pooled" is on the AI-credit line (1K credits/user/mo, pooled), not seats |
| ClickUp's own compare pages still say "Unlimited $7" | corrected | https://clickup.com/compare/monday-vs-clickup | Compare pages now say Core $9 (live 3 Dec; the 19 Nov index copy said $7). Stale $7 still live on help.clickup.com/hc/en-us/articles/40980356364311 and .../40976728236951 ("April 2026") |
| $7 was true until <date> / "true last month" | corrected | https://web.archive.org/web/20261027010420/https://clickup.com/pricing | $7 on pricing page until at least 27 Oct capture (both lineups shown 9-27 Oct; $7-only capture 20261007140132); gone by 20261101112332. Pitch now says "until late October". Keenable fetch + prompt reads the snapshot fine |
| $7 is simply false today | corrected (nuance) | https://help.clickup.com/hc/en-us/articles/10129535087383 | New workspaces get new plans; existing workspaces keep price until renewal, "no earlier than January 2027". Added Q&A row |
| monday Basic $9 / Standard $12 / Pro $19, annual, 3-seat min | confirmed | https://monday.com/pricing | Live 3 Dec; "Plans start from 3 users". Shown rates include a "Special offer" (struck totals at 10 seats $100/$140/$220); same on Wayback 20261103190144 and 20261202060348 |
| monday refusal maths: Standard 5 × $12 = $60 > $50 | unverifiable | https://monday.com/pricing | Can't tell if the special offer is flat ($20/mo) or per seat at 5 seats. Even if flat: 5 × $14 − $20 = $50, still no cut. Beat holds; check in a browser at 09:45 |
| monday seat bucket of 5 exists | unverifiable | https://monday.com/pricing | Calculator default is 10; options not in extracted text |
| Asana Starter (tier map) | confirmed | https://asana.com/pricing | $10.99 annual / $13.49 monthly; Advanced $24.99 |
| linear.app/pricing.md parses; /pricing gives no prices | confirmed | https://linear.app/pricing.md | Basic $10, Business $16 (annual). linear.app/pricing returned no amounts |
| Lemon Squeezy stops transactions 31 Mar 2027 | confirmed | https://docs.lemonsqueezy.com/migration | Sign-ups closed 16 Nov 2026; no extension |
| CREEM has a Lemon Squeezy migration path | confirmed | https://docs.creem.io/getting-started/migrate/lemon-squeezy/technical-guide | Supports "LS refugees landing there" |
| haggl.ai is a buyer-side assistant, buyer uploads proof | corrected | https://marketplace.stripe.com/apps/hagglai | Seller-side sales agent for merchants, negotiates with buyers' AI agents; floor, single-use coupon, switching lever, proof rules. 10% of discount used (https://haggl.ai/pricing.md). §1 + §13 rewritten |
| Churn-Rescue AI: no payment link, no per-seat maths | corrected (nuance) | https://devpost.com/software/churn-rescue-ai | No payment link (PDF addendum, simulated WhatsApp): true. But it does live-scrape unknown competitors' pricing |
| Closio discounts on hesitation without checking claims | confirmed | https://apps.shopify.com/striveloom-ai | Shopify; offer ladder + margin floor on hesitation |
| Price Matcher handles identical SKUs only | confirmed | https://pricematchai.app | Shopify; AI confirms "genuinely the same product" |
| Voice-agent playbooks send discount requests to a human | confirmed | https://retellai.com/blog/best-ai-voice-agents-sales-teams | Retell: "Objections that need a discount or a custom quote go to a rep through a warm transfer". Vapi side not found first-party |
| Keenable $0.004 per search / fetch | confirmed | Keenable get_billing (public list prices) | get_billing: search.pro, search.realtime, fetch, fetch.live all $0.004. 6 calls = $0.024 ("$0.02" ok) |
| Voice ~$0.10/min | confirmed | https://retellai.com/blog/best-ai-voice-agents-for-lead-qualification | Retell from $0.07, ElevenLabs Agents $0.08, Vapi calc $0.082-0.129 |
| Keenable Time Machine needs key + org flag; `/versions` | confirmed | https://docs.keenable.ai/api-reference/time-machine | 403 `time_machine_not_enabled`; versions now 1 `url`/call; TM fetch rejects prompt. Noted in §6 |
| Keenable `retrieval.max_age_hours:0` for live fetch | confirmed | https://docs.keenable.ai/errors | |
| Keenable Monitors free; SELECT 401 keyless | unverifiable | https://api.keenable.ai/openapi.json | Monitors endpoints exist; price and SELECT not checked |
| CREEM `POST /v1/discounts` (percentage, max_redemptions, applies_to_products, expiry_date) | confirmed | https://docs.creem.io/api-reference/endpoint/create-discount-code | `duration` is also required; added to §5 |
| CREEM credits debit + `idempotency_key`, 422 `insufficient_balance` | confirmed | https://docs.creem.io/features/customer-credits/transactions | Same key + different body = 409 |
| CREEM webhook `checkout.completed`, `creem-signature` HMAC | confirmed | https://docs.creem.io/code/webhooks | HMAC-SHA256; 5 attempts, retries keep event id |
| CREEM test card 4111 1111 1111 1111 | confirmed | https://docs.creem.io/getting-started/test-mode | Test base URL `https://test-api.creem.io` |
| CREEM products upsert by `external_id`, `?dry_run=true` | confirmed | https://docs.creem.io/api-reference/endpoint/create-product | |
| CREEM meters, events ingest (`event_id` idempotent), `/consumed` | confirmed | https://docs.creem.io/features/usage-based-billing | |
| CREEM `POST /v1/sandboxes` creates a store + key | confirmed | https://docs.creem.io/llms-full.txt | No API key needed; returns apiKey + claimToken, expires in 7 days. Still needs the user's OK |
| Demo maths: 5×$9=$45 vs $50; naive $35; kept $120/yr; floor $42.50; 10% | confirmed | (arithmetic) | |
| Pain/margin maths ($4,800; $1,600; ~$22 cost; $302 revenue) | confirmed | (arithmetic) | |

**Demo beats affected and replacements**
- 0:20-0:45 receipt: "their compare page, Nov 19" is no longer true. **Replacement (verified):** cite the help-center article that still says $7 today plus the Wayback capture of 27 Oct, and say "$12 if billed monthly", not "regular price". Text is already fixed in §3.
- Pitch "Seven dollars was true last month" → "until late October" (fixed in §12).
- Q&A "haggl.ai is buyer-side" is false and a judge can check it in seconds. Use the new §13 answer.
- If a judge says "I'm on ClickUp at $7 today": true for existing workspaces until renewal (≥ Jan 2027). Use the new §13 row, not "your claim is false".
