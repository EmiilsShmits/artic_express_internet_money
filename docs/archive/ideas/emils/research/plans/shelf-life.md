> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Shelf Life: build-ready plan (3 Dec 2026)
Merged: Shelf Life + Half-Life (forward P(still true), best-before) + Hazard (Gamma/Poisson by class, loss ratio). Answers every flaw in 16-finalists-attack.md §1. Pseudocode only, no product code here.

## 1. Refined pitch
**Every cited fact gets a best-before date, computed from how often that fact's value really changed in the archive. You pay for a freshness guarantee up to that date, and if the value changes before it, CREEM gives back the whole fee and you get the new value.**

| Changed vs original | Why (skeptic flaw it kills) |
|---|---|
| Hazard is counted on the **extracted field value** in monthly snapshots, not on raw page versions/digests | linear.app/pricing: 177 digests, $8/$14 unchanged through 2025. Version counts are noise (ship) |
| Months where extraction fails are **censored** (left out of exposure), never counted as changes | JS pages show "price not shown" from Mar 2026 (ship) |
| Refund = **100% of the fee, never more**. No 2x payout | 2x payout looked like a bet on an outside event, a gambling/insurance risk (apis) |
| Price = (cost + margin) / P_conservative(hold). Expected revenue covers cost when calibrated | Payout economics were trivial or made no sense (exists, ship) |
| The product is the **best-before date + watching the field**. The refund is what makes the date honest | "Why pay vs a €0.004 re-check / free Monitor" (all three) |
| Hero breach = **labelled replay of a real archived price change**. The live "edit our own page" beat is gone. Judges can edit a test page themselves in Q&A | Staged edit was circular (exists) |
| Decline rules: buyer-controlled domains, promos with an end date, <6 readable months, P(hold) <0.5 | Gameability + low-credibility history (apis) |
| Physical-goods facts (distributor parts) shown as **"no history, plain fact, no guarantee"** | DigiKey/RS 0 captures, Mouser 9 in 11 years |
| Cut: 2x payout, SELECT priors, MCP endpoint (stretch only), Perishable Market | Scope (round 5, 16) |
| Words: best-before, freshness guarantee, money back. Never: insurance, premium, payout, policy, warranty | CREEM ToS §6 licensed financial services |

## 2. User, pain, buyer, pricing
| Item | Answer |
|---|---|
| User | Mia, quoting lead at an IT reseller/MSP. She builds SaaS licence quotes (Linear, Notion, Vercel, Slack...) marked "valid 30 days" |
| Pain | Vendor prices change inside the quote window and the margin pays for it. Re-checking 25 lines per quote by hand, or daily by agent, is waste. Page monitors fire on every page edit (177 false alarms on Linear) |
| Second user | Agent builders who cache web facts. Same API, called by agents |
| Buyer | Reseller/MSP ops lead (per-quote cost), agent platform (per cached fact) |
| Currency | Credits: 1 credit = €0.01, published rate, rollover. Packs via CREEM customerCredits product: **€20 = 2,000 cr, €100 = 11,000 cr** |
| Plain fact (no guarantee) | 2 credits: search + fetch + extract, URL + acquired_at |
| Guaranteed fact | `price = ceil((C_evidence 2 + C_watch(λ) 1-3 + margin 3) / P_cons(hold to date))`. P_cons = survival at the 90th-percentile hazard of the Gamma posterior, so a thin history costs more |
| Example rows (illustrative, real ones by 12:30) | Stable price, 0 changes in 14 readable months → P_cons 0.94, best-before ~4 mo → **7 cr**. Price moved 5x in 24 mo → P_cons 0.83, best-before ~4 wk → **10 cr**. Part page with 9 captures → **declined, plain fact 2 cr**. Promo "until 31 Dec" → **declined by rule** |
| Hazard model | Field change events n over readable months E. Class prior Gamma(α,β) (SaaS plan price ≈ 1 change / 24 mo). Posterior Gamma(α+n, β+E). P(hold t) = (β'/(β'+t))^α'. Best-before = t where P_cons = 0.90 |
| Unit economics | Cost per guaranteed fact ≈ €0.02-0.05 (fetch €0.004, extraction LLM <€0.002, confirm fetches on wake-up). Calibrated → revenue × P = cost + margin. KPI = **loss ratio** (refunds / revenue), target ≤15% |
| vs DIY | Daily agent re-check for 30 days = 30 × €0.004 = 12 cr and still no forward date. We charge 7-10 cr, re-check only when the Monitor fires, and return the fee if we were wrong |
| Market size (honest) | MSP: 40 quotes × 25 lines = 1,000 facts/mo ≈ €70-100/mo. Agent platform: 100k cached facts ≈ €7-10k/mo. Small ticket per fact, wins on volume |

## 3. Demo story (90 s, one user, one task)
Task: Mia guarantees the 4 price lines of a SaaS quote valid 30 days.
| t | Beat | Live / prepared |
|---|---|---|
| 0:00-0:10 | Hook: "Your quote says valid 30 days. The facts in it don't. Linear's pricing page changed 177 times. The price: zero." | Spoken; 177 = real CDX count |
| 0:10-0:30 | Mia pastes 4 lines. Keenable search + fetch return today's value with URL + acquired_at per line | **LIVE** (indexed fetch ~0.3 s; spinner if live fetch 4-5 s) |
| 0:30-0:45 | Per fact: value timeline from monthly snapshots. Grey = unreadable month (censored). Dots = real value changes. Survival curve, best-before date, price. Part line: "9 captures in 11 years: no guarantee" | **PREPARED** history cache (Wayback throttles), labelled "24 monthly snapshots, fetched today 10:00". Pricing math runs **LIVE** |
| 0:45-0:55 | Buy 3 guarantees. CREEM debit with `idempotency_key=g_…` shown, balance 2,000 → 1,976. Monitor created per source | **LIVE** CREEM test mode + Keenable Monitor |
| 0:55-1:15 | Banner "REPLAY of real archive, sold as_of <past date>". A guarantee sold in the past on a page whose price really changed. Snapshots step forward 1000x, extractor reads the new value at the real month, CREEM credit back of the full fee (`key=g_…:<snapshot_ts>`), new value pushed to Mia's webhook log. Press replay again: same entry, no double refund | Data = **real archive**. Refund call = **LIVE** CREEM. Only the clock is compressed |
| 1:15-1:30 | Backtest: ~40 facts, predicted vs observed hold rate, loss ratio; next to it the "page-version" model that would have refunded about every second fact | **PREPARED** (computed today, re-runnable `make backtest`) |
Never shown: an edit to our own page passed off as a vendor change. Q&A offer: "Edit this test page yourself" (page labelled TEST).

## 4. Architecture and stack
```mermaid
flowchart LR
  UI[Next.js on Vercel<br/>quote, timeline, wallet, replay] --> API[FastAPI on Verda CPU box<br/>SQLite, HTTPS via Caddy]
  API --> KS[Keenable search + fetch<br/>value, URL, acquired_at]
  API --> HB[History builder]
  HB --> CDX[Wayback CDX month list<br/>collapse=timestamp:6, cached]
  HB --> KF[Keenable fetch of web.archive.org snapshot<br/>with prompt]
  HB -.if enabled.-> TM[Keenable Time Machine<br/>versions + fetch as_of]
  KF --> EX[Field extractor<br/>LLM JSON + regex check]
  EX --> PE[Pricing engine<br/>Gamma-Poisson, P_cons, best-before]
  API --> CR[CREEM test API<br/>customers, credit accounts,<br/>debit/credit, meters, checkouts]
  MON[Keenable Monitor per source] -->|webhook wake-up| W[Watcher] --> EX
  W -->|value changed| CR
  CR -->|webhook HMAC| API
```
| Layer | Choice | Owner |
|---|---|---|
| Frontend | Next.js + Tailwind + shadcn on Vercel, recharts for survival/calibration | Olaf |
| Backend | FastAPI (Python: stats, extraction), SQLite, on Verda CPU.4V.16G, Caddy HTTPS. Always-on receiver for CREEM + Monitor webhooks | Emīls |
| LLM extraction | Verda Inference `deepseek-4-1-flash` (bounty) with Claude Haiku as fallback; JSON schema `{plan, price, currency, period, shown:boolean}` + regex check | Marcus |
| API endpoints | `POST /quote`, `POST /guarantees`, `GET /wallet`, `POST /topup`, `POST /webhooks/creem`, `POST /webhooks/monitor`, `POST /replay/{g}` (demo, labelled), `GET /backtest` | Wael |

## 5. CREEM (all proven headless in 15a unless marked)
| Endpoint | Load-bearing job |
|---|---|
| `POST /v1/customers` | One customer per buyer org/agent; created at signup, no checkout needed |
| `POST /v1/customer-credits/accounts` | The wallet. Name `shelf-life` unique per customer (409 `account_name_conflict` = one-wallet guard) |
| `POST …/accounts/{id}/debit` | Sale of a guarantee, `idempotency_key = guarantee_id`. **422 insufficient_balance → our HTTP 402** + offer a shorter/plain fact + top-up link |
| `POST …/accounts/{id}/credit` | **Money back on breach**, `idempotency_key = guarantee_id:snapshot_ts`, amount = the fee (from the stored debit). Same key twice = same `cct_` (no double refund, proven 4e/4j) |
| `GET …/balance`, `GET …/entries` | Wallet + receipts ledger in UI (amounts are strings) |
| `POST /v1/products` (customerCredits feature, upsert by `external_id`) | Catalog-as-code for the €20/€100 packs; `?dry_run=true` in CI |
| `POST /v1/checkouts` → `checkout_url` | Top-up. Paying = browser, human, test card (video only) |
| `POST /v1/meters` + `/v1/events/ingest` + `GET …/consumed?customer_id=` | `guarantee_days_sold`, `refunds_issued`, `event_id = guarantee_id` → live loss-ratio panel |
| Webhooks `checkout.completed` (documented, **verify hour 1**) | If customerCredits pack does NOT auto-grant: credit in webhook keyed `checkout_id`. Never both |
| `POST /v1/discounts` | Optional pilot code `MSP-PILOT`; not in the demo |
Delete CREEM: no wallet, no money back, nothing makes the best-before date honest.

## 6. Keenable (proven in 15b/16 unless marked)
| Call | Job | Fallback |
|---|---|---|
| Search (`/v1/search`, `site:`) ~0.3 s | Find the source page for a fact | none needed |
| Fetch with `prompt` ("List all plans with monthly price") | Today's value + URL + acquired_at; prompt needed or price table truncates | `max_age_hours:0` live (4-5 s) at purchase only |
| Fetch of `web.archive.org/web/<ts>/<url>` | Read each monthly snapshot (worked in 16 probe) | Pre-fetch slowly, cache to disk; never in demo path |
| Wayback CDX (keyless, not Keenable) | Month list: `collapse=timestamp:6`, status 200 | Cached JSON; throttles after ~8-15 calls |
| Time Machine `/versions` + fetch `as_of` (**401 keyless; key + org flag needed**) | Same history from Keenable's own archive; replaces Wayback when enabled | Wayback path above is plan A until 200 |
| Monitors (**untested, key needed**), page type, webhook, optional `output_schema` | Cheap wake-up per guaranteed source; we then re-extract the **field** (page diffs ≠ price change) | Poll `fetch max_age_hours:0` on a hazard-scaled cadence |
| SELECT (401 keyless) | Cut. Stretch: pre-run SEM_EXTRACT for class priors, cached | Class priors set by hand from the backtest |
Budget: 20 pages × 24 snapshots ≈ 480 fetches ≈ €2. Use the ARCTIC27 key (1k/hr keyless is shared across the venue).
Delete Keenable: no value, no history, no price, no trigger.

## 7. Bounty add-on
| Option | Add | Time | Worth it? |
|---|---|---|---|
| **Verda** | Backend on CPU box (needed anyway as a public webhook host) + Inference Flash for snapshot extraction (~500 calls, cost/latency logged) + `docs/verda-log.md` + Discord post | ~1-1.5 h total (Emīls), mostly overlaps work we do anyway | **Yes**, low marginal cost. Drop to Vercel/Render backend if HTTPS not up by 11:00 |
| Boat | Nothing natural | 2+ h, splits team | No |

## 8. Work split (repo folders)
| Person | Owns | Folder |
|---|---|---|
| Emīls | Pricing engine (Gamma-Poisson, P_cons, best-before, price), backtest + calibration, deploy (Verda box, Caddy, Vercel), Verda log, technical Q&A | `engine/`, `backtest/`, `infra/`, `docs/verda-log.md` |
| Marcus | History builder (CDX, snapshot fetch, cache), field extractor + normaliser, change-event detection with censoring, watcher (Monitor webhook + polling), replay engine | `history/`, `watch/` |
| Wael | CREEM client (customers, wallet, debit/credit, 422→402, meters, packs, webhook HMAC), FastAPI routes, decline rules, stretch MCP tool | `api/`, `billing/` |
| Olaf | Next.js UI (quote table, value timeline, survival "carton", wallet ledger, replay banner, calibration chart), pitch, video | `web/`, `pitch/` |

## 9. Hour plan
| Time | Emīls | Marcus | Wael | Olaf |
|---|---|---|---|---|
| 09:30-10:30 | Hour-1 checks §10 (keys, TM probe, priors) | Extraction probe 20 pages | CREEM recheck + webhook + 1 browser checkout | Repo, Next.js skeleton, wireframe |
| 10:30-11:00 | Verda box + Caddy + `/health`; Vercel deploy | CDX cache run (slow, background) | **CREEM workshop** | Deploy UI shell **by 11:00** |
| 11:00-11:30 | Lunch A | Extractor v1 | Lunch A | Quote table on API stub |
| 11:30 | **GATE**: ≥10 pages extractable, ≥1 real change found | | | |
| 11:30-12:30 | Pricing engine on cached series | **Keenable workshop** (ask TM flag, Monitors) then lunch B | Wallet + debit/credit + 402 | Lunch B, timeline chart |
| 12:30-14:30 | Engine → API; class priors | Change detection + watcher | `/guarantees`, meters, packs | Survival + wallet UI |
| 14:30 | **E2E on deployed URL**: quote → buy → replay refund on 1 fact | | | |
| 14:30-16:30 | Backtest + calibration (15:00-15:30 **Verda workshop**) | Replay engine, Monitor live | Idempotent replay, ledger, MCP if green | Polish, record fallback clips by 16:00 |
| **16:30** | **Feature freeze** | | | |
| 16:30-17:30 | Voice-over tech part | Bug watch | Repo README, credits, description | **Video** shoot + edit (dinner in shifts) |
| 17:30-18:00 | Repo public, YouTube upload, submit by 17:50 | | | |

## 10. Hour-1 de-risk (09:30-10:30)
| # | Check | Owner | Pass | Kill / pivot |
|---|---|---|---|---|
| 1 | Redeem ARCTIC27 (human), create key, `GET /v1/time-machine/versions` on linear.app/pricing | Emīls | 200 with versions | 403 → email support@keenable.ai with request_id, ping George; Wayback stays plan A. Not a kill |
| 2 | 20 candidate pricing pages (non-JS: big SaaS, also check Notion, Slack, Vercel, Cursor, GitHub Copilot) × 12 monthly snapshots, prompt-extract one plan price | Marcus | ≥10 pages with ≥8 readable months | <8 pages by 11:30 → **pivot to Pricing Lab** (same snapshot extractor + CREEM products) |
| 3 | Find ≥1 **real** archived value change (candidates to verify, not facts: Notion Business 2025, Slack 2025, Vercel Pro 2025) | Marcus | One clean before/after with URLs | None → replay a real change on any non-SaaS page with dense history; never invent one |
| 4 | CREEM with team key: customer, wallet, debit/credit keyed, 422; one browser checkout of a customerCredits pack: auto-grant? | Wael | Loop green; grant behaviour known | Webhook unreachable → `creem listen --forward-to`; auto-grant unknown → manual credit keyed `checkout_id` |
| 5 | One Keenable Monitor on a TEST page, trigger on demand, webhook latency | Wael/Emīls | Hit < 60 s | Fail → polling fetch every 20 s in demo |
| 6 | Field vs digest count on 3 pages | Emīls | Clear gap (e.g. 177 vs 0) | No gap → the hook line changes, idea stays |

## 11. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Extraction fails on JS snapshots | Censor unreadable months; choose pages from probe; show "unreadable" honestly in grey |
| Wayback throttling / outages | Pre-fetch with sleeps, disk cache in repo `data/`, never live in demo |
| Time Machine stays 403 | Wayback plan A; mention TM as drop-in in Q&A |
| Too few real changes, model looks trivial | Class pooling (Gamma prior); backtest shows calibration, not drama; decline volatile facts |
| Reads as insurance/gambling | Refund ≤ fee, closed-loop credits, trigger = our own fact being wrong; wording list §1 |
| Gaming (buyer edits own page, promo end dates) | Decline buyer-controlled domains (match buyer email domain/WHOIS org), regex+LLM flag for "until/limited time", one guarantee per fact per buyer |
| Double refund on duplicate Monitor events | CREEM idempotency_key `g:snapshot_ts` (proven) + DB unique constraint |
| Double credit on pack purchase | One credit path only, decided in check 4 |
| Verda HTTPS late | Backend to Render/Fly or Vercel functions; Verda inference still usable |
| Demo latency (live fetch 4-5 s) | Indexed fetch in quote; live read only at purchase, spinner |
| Scope | Cut order: MCP → Monitors live (keep polling) → meters panel → backtest down to 20 facts |

## 12. 90-second pitch (~200 words)
> Every quote says "valid 30 days". The facts inside it say nothing. Mia builds SaaS licence quotes for an IT reseller. If Notion or Linear changes a price before the client signs, her margin pays for it.
> Shelf Life gives every fact a best-before date. Keenable finds the source and reads today's value with a URL and timestamp. Then we read the same page as it looked every month for two years, and count how often **the price** changed, not the page. Linear's pricing page changed 177 times. The price changed zero times. So 30 days of freshness costs 7 credits. A price that moved five times costs 10. A part with no history gets no guarantee, and we say so.
> Mia buys. CREEM debits her wallet once per guarantee. We watch the field, not the page. If the value changes before best-before, CREEM gives back the full fee automatically and pushes the new value. You only pay for facts that held. This is a real 2025 price change, replayed: the fee comes back, and replaying it again cannot pay twice.
> We return the fee whenever we're wrong, so our probabilities have to be calibrated. Here is the backtest. Emīls priced risk at an insurer for three years. Now we price facts.

## 13. Likely judge questions
| Q | Short answer |
|---|---|
| Isn't this a change monitor with a refund button? | Monitors alert on page diffs (177 for Linear, 0 real changes). We sell a **forward** best-before date per field, priced from that field's history, and we lose money when we're wrong. Monitors are our wake-up, not our product |
| Is this insurance or betting? | No. The refund is never more than the fee and comes back as credits that only work in our product. It is triggered by **our** deliverable being wrong before the date we stated, not by any loss of the customer's. Same as an SLA service credit |
| Why pay 7 credits when a re-check costs €0.004? | Daily re-checks for 30 days cost more (12 cr), and they still don't tell you when to re-check. We re-check only when there's a signal, and if we miss a change you pay nothing |
| How do you know the probabilities are right? | Gamma-Poisson with class priors (credibility weighting) and a conservative quantile. Backtest on ~40 facts: predicted vs observed hold rate, loss ratio |
| Why a replay and not a live change? | Real prices don't change on cue. Faking one on our own page would prove nothing. The replay uses real archived snapshots and makes the real CREEM refund call; only the clock is sped up. Edit our TEST page yourself if you like |
| Moat / what about JS pages and parts? | The history dataset grows with every fact we price, plus calibration nobody else measures. Unreadable months are excluded; thin history is declined openly. Keenable Time Machine extends the history when it's enabled |

## 14. 2-minute video shot list
| t | Shot | Source |
|---|---|---|
| 0:00-0:08 | Quote PDF "valid 30 days", zoom on 4 price lines; VO hook | Olaf motion |
| 0:08-0:25 | Screen: paste lines, live values + URLs + acquired_at appear | Screen rec |
| 0:25-0:45 | Timeline per fact: 177 page edits vs 0 value changes, grey censored months, survival curve, best-before, price; part line declined | Screen rec |
| 0:45-0:58 | Buy: CREEM debit, ledger entry, CREEM test dashboard side by side | Screen rec |
| 0:58-1:05 | Top-up: 402 → checkout_url → test card paid → balance up (human click, labelled test mode) | Screen rec |
| 1:05-1:30 | REPLAY banner, snapshots stepping, real change detected, refund entry in CREEM, webhook shows new value, replay again: no double | Screen rec |
| 1:30-1:45 | Calibration chart + loss ratio; field model vs page-version model | Screen rec |
| 1:45-1:55 | Architecture diagram: what Keenable does, what CREEM does, call count + cost per fact | Slide |
| 1:55-2:00 | Team (insurer data scientist, KTH robotics, agent founder, media founder) + repo URL | Slide |
