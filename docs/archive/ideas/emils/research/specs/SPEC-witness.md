> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# SPEC
Track / challenge: Main track, Keenable x CREEM (the only one that counts for top 40). Side: Verda light bounty (backend + LLM on Verda, process log). No Boat.
Team: Emīls Šmits, Marcus Öberg, Wael Al-Abbasi, Olaf Iowa

Sources: research/plans/witness.md, 15a, 15b, 19, digest. Tags: **P** = proven live (15a/19/review 3 Dec), **D** = documented, not proven, **H1** = prove by 11:30 or take the fallback.

## Problem (who hurts, concrete)
- Claims handler at a Nordic/Baltic travel insurer (or MGA / claims TPA).
- Flight-status delays have data feeds. Ferry cancellations, strikes, airport/lane/rail closures and airline collapses do not: they live in local-language news.
- The handler searches news by hand in FI/SV/NO/ET/LT/EN: 10-20 min per claim (estimate, Emīls's BTA experience 2023-26), ~EUR 6-12 of handler time.
- They rarely check the costly question: was the cause already public when the policy was bought (known-event exclusion)?

## Solution (one sentence)
Witness checks a disruption claim against dated public sources with Keenable, says whether it happened and whether its cause was public before the policy was bought, and the insurer pays 2 CREEM credits (EUR 0.80) only when there is a sourced receipt.

## The demo story (one user, one task, start to finish — this is what we show live)
Liisa (fictional handler) clears 12 claims. Claimants are synthetic, labelled "synthetic claimant, real public event". Times are screen time; total <= 90 s.
1. **0-8 s. Queue + wallet.** 12 claim cards (1-11 = batch, 12 = finale). Wallet reads **12 credits = 6 receipts**, said aloud. `GET .../accounts/{id}/balance`.
2. **8-28 s. Run.** Press Run: 6 claims in parallel, cards flip. Per claim: 6 Keenable searches (local language + EN x 3 templates, `site`/`published_after`/`published_before` bracket E-3d..E+5d) + 1 fetch of the top <= 5 URLs (raw text, no `prompt`); stance JSON; deterministic rules. Per receipt: CREEM debit `{amount:"2", idempotency_key:"{run}:{claim}"}` + meter ingest `event_id:"{run}:{claim}"`. INCONCLUSIVE cards (SAS strike, Nordland storm) show "free", no debit. Each card: call count + Keenable `usage.cost`. **Receipt 7's debit returns 422 `insufficient_balance`**: no new claims start; in-flight claims finish and their receipts show **locked** ("verdict ready, top up to unlock").
3. **28-38 s. While paused, open the CONTRADICTED card.** Claim: "Viking XPRS 20:00 Helsinki-Tallinn, Sat 3 Oct, cancelled" (policy bought 20 Sep). Two independent origins: yle.fi ("eventually left Helsinki at around 02:00 on Sunday") and mtvuutiset.fi (Viking Line notice: new departure 02:00). news.err.ee and helsinkitimes.fi shown greyed as "citing Yle". Verdict: **delayed ~6 h, not cancelled**. Each quote: URL, `published_at`, `acquired_at`.
4. **38-55 s. Top up.** Checkout for this batch was created when the queue loaded (`POST /v1/checkouts {product_id: Pilot pack, customer:{id}, success_url, request_id, metadata:{batch_id}}`) and sits in a pre-filled tab (4111 1111 1111 1111). Presenter clicks Pay live -> poll `GET /v1/checkouts?checkout_id=` every 2 s (webhook `checkout.completed` also accepted, first one wins) -> one idempotent `apply_topup(checkout_id)` -> balance jumps to 250+ -> locked receipts debit with key `{run}:{claim}:r1` -> batch finishes.
5. **55-80 s. Finale, claim 12.** "MyStar Tue 27 Oct 16:30 Helsinki-Tallinn cancelled; policy bought Tue 27 Oct 07:00 EET (05:00Z)."
   - VERIFIED: bracketed search finds MyStar out of service Mon 26 Oct ~07:30 to Wed 28 Oct 19:30 EET, **technical fault**, >= 2 newsrooms (err.ee, iltalehti.fi, reflect.ee...). Digitraffic FIHEL port calls: call 3405154 (26 Oct) has ETA, no ATA/ATD; no MyStar call on 27 Oct (re-checked 3 Dec). FMI is **not** shown as the cause.
   - Known-event check: same queries with `acquired_before = 2026-10-27T05:00:00Z` return news.err.ee "Tallink cancels MyStar trips on Monday due to a malfunction" (`acquired_at` 2026-10-27T00:18:08Z) and iltalehti.fi (00:39:38Z), both re-checked 3 Dec. Cause (fault, 26 Oct) is inside the verified outage covering the claim date -> **REFER: cause public before purchase**. Exhibit: cached Wayback capture `20261026083110` of the ERR article (exists, checked 3 Dec), labelled "archived capture". Debit 2.
6. **80-90 s. Receipt page.** Quotes, URLs, `published_at`, `acquired_at`, query bound, method, Keenable cost (~USD 0.05) vs price EUR 0.80. `GET /v1/meters/{id}/consumed?customer_id=` = 10 receipts. Line: "Two credits, only when there is a receipt."

## Architecture
```mermaid
flowchart LR
  UI["web/ static build served by FastAPI (same origin, SSE)"] --> API["api/ FastAPI on Verda CPU box (cloudflared HTTPS)"]
  API --> PLAN["Planner: claim -> 6 bracketed queries (local lang + EN)"]
  PLAN --> GW["Keenable gateway: one key, token bucket 8 rps, cache by query hash"]
  GW --> KS["/v1/search: site, published_after/before, acquired_before"]
  GW --> KF["/v1/fetch <= 5 URLs, raw markdown (no prompt)"]
  KF --> LLM["Stance JSON: Verda deepseek-4-1-flash-1017 -> Claude -> keyword rules"]
  LLM --> RULE["Rules: verdict, origin independence, quote substring, known-event"]
  KS --> RULE
  API --> DT["Digitraffic port calls (finale corroborator)"] --> RULE
  ARCH[("Wayback capture, cached on disk")] -.exhibit.-> RULE
  RULE --> DB[("SQLite: runs, claims, receipts, ledger")]
  RULE -->|receipt| DEBIT["CREEM .../debit key={run}:{claim}"]
  DEBIT -->|422| HOLD["No new claims; receipts locked"]
  HOLD --> CO["CREEM checkout (pre-created at queue load, customer id)"]
  CO --> POLL["poll GET /v1/checkouts?checkout_id= / webhook creem-signature"]
  POLL --> TOP["apply_topup(checkout_id): manual .../credit key=topup:{checkout_id} unless auto-grant proven"]
  TOP --> DEBIT2["retry locked debits key={run}:{claim}:r1"]
  RULE --> MET["CREEM /v1/events/ingest event_id={run}:{claim}, meter sum(receipts)"]
  SETUP["scripts/: catalog upsert, demo_reset (customer + wallet + seed 12 + checkout per run)"] -.-> API
  KTM["Keenable Time Machine as_of"] -.only if org flag on.-> RULE
```
| Rule | Definition |
|---|---|
| VERIFIED | >= 2 independent origins quote "cancelled/suspended/out of service/closed" for that vessel/route/site on a window covering the claim date |
| CONTRADICTED | >= 2 independent origins quote that it ran, departed or was rescheduled (delayed) on that date. Absence of a notice is never enough |
| INCONCLUSIVE | Anything else, incl. timeout (12 s per claim). Not debited |
| Origin | The newsroom or operator that reported first-hand. A page saying "according to X", "X reported", "Source: X", "STT:lle", "skriver NRK", "NTB" counts as X. Quoting an operator's statement is fine (newsroom still counts) |
| Quote check | Quote must be an exact substring (whitespace-normalised) of the raw fetched text, else the source is dropped |
| REFER (known event) | A supporting source returned by a search bounded `acquired_before` = purchase time, with `acquired_at` < purchase time. Never `published_at` (risk B) |
| REFER date match | Pre-purchase quote names the same vessel/route/site and cause, and its event date falls inside the verified incident window containing the claim date. Older look-alikes (2023 MyStar fault) never REFER (risk A). Recurring hazards -> "risk publicly known", not REFER (risk C) |
| Wording | "earliest Keenable crawl", never "first public" (crawl lag 3 min to 7 weeks, risk D). Never "fraud" |

## Partner tech used (and where it shows in the demo)
| Call | Why load-bearing | Visible in demo | Status |
|---|---|---|---|
| Keenable search + `site`, `published_after/before` | Delete it: no evidence, every card INCONCLUSIVE, no receipt, no revenue | Step 2-3: call counter, sources on every card | **P** keyless (REST public + MCP, p50 0.30 s); with key **H1** 10:30 |
| Keenable `acquired_before` + `acquired_at` | The known-event check: what the index held at purchase time | Step 5 REFER | **P** via MCP keyless (19 + re-run 3 Dec); REST with key **H1** |
| Keenable fetch (batch <= 5 URLs, raw) | Raw text for the exact-quote check | Step 3, 5, 6 | **P** (15b, 3 Dec). `prompt` = LLM extract, not raw: never used for quotes |
| Keenable `usage.cost` | Our cost per claim vs price | Card cost, receipt | **D** (docs). Fallback: calls x USD 0.004 |
| Keenable Time Machine `as_of` | Upgrade only | Step 5 if enabled | Unproven (401 keyless); fire call + email at 09:30 |
| CREEM `POST /v1/products` (`external_id` upsert) | Packs as code: Pilot EUR 100 = 250, Team EUR 400 = 1,200, Volume EUR 1,500 = 5,000 credits | Top-up uses Pilot | **P** (`description` required) |
| CREEM customer + credits account per run | One wallet per insurer; 409 `account_name_conflict` guard | Wallet widget | **P** |
| CREEM `.../debit` + `idempotency_key`, `.../balance` | Outcome billing; replay never double-charges | Balance -2 per receipt | **P** (10-parallel race-safe) |
| CREEM 422 `insufficient_balance` | Stops the batch | Step 2 lock | **P**. Re-using a 422'd key after top-up: unproven -> use `:r1` (422 had no effect, 15a 4g) |
| CREEM checkout + `customer:{id}` + poll | Real money in, resume | Step 4 | Create/read **P**; paying + `status:completed` **H1** (Wael pays once by 11:30) |
| CREEM webhook `checkout.completed` HMAC | Signed resume, log line | Step 4 | **D**, nice-to-have: poll is the primary path |
| CREEM `.../credit` + key | Seed 12; top-up grant | Step 1, 4 | **P**. customerCredits auto-grant into the same `cca_`: **H1**; default manual |
| CREEM meter (`sum` of `receipts:1`) + ingest + consumed | Monthly receipt statement | Step 6 | **P** (dupe `event_id` silently dropped) |
| Verda CPU box + Inference Flash | Hosts API; stance extraction | Arch slide, `docs/verda-log.md` | **D**, **H1**; keyword stance fallback keeps demo alive |

## Out of scope (say no to these)
- Checking the claimant (ticket, identity, presence on board). Witness proves the event and its public date only.
- Flight-status lookups (Cirium/VariFlight cover them) and weather data as evidence (FMI). Airport closures, airline suspensions and storms are in scope only via news/operator sources.
- Any "fraud" wording or score. Real claimant data (synthetic only; we never search people).
- `POST /v1/sandboxes` (creates a key: needs team OK), card-on-file charge, meter settlement, Agentic Marketplace, SELECT.
- Wayback or Time Machine in the live path. Discount code `PILOT20` only after 16:00 if all else is green.
- Login, multi-tenant UI, claims-system integration, Vercel. One insurer, one wallet per run.

## Risks / unknowns
| Risk | Fallback |
|---|---|
| Keenable REST with key rejects `acquired_before` | Gateway calls `api.keenable.ai/mcp` from the Verda box (own IP, not venue wifi; 1k/h keyless) |
| Keenable 10 rps per org shared by teammates | One gateway holds the key; teammates develop on CACHED mode |
| Keenable slow/down in the room | CACHED toggle (visible label) replays last good run; recorded video |
| A verdict flips live (e.g. a VERIFIED goes INCONCLUSIVE) | Seed 12 credits vs 9 expected batch receipts: 422 still fires with 2 flips of slack |
| Checkout paying / `completed` unproven | Pay once at 11:00 (Wael); if broken, top up via manual credit labelled "test-mode top-up" and say so |
| customerCredits auto-grant lands in another account, or double grant | Default: packs without the feature + manual credit `topup:{checkout_id}`. Switch only if H1 shows credits land in our `cca_` |
| Retrying a 422'd idempotency key returns cached 422 | Retry with `{run}:{claim}:r1`; timeouts/5xx retry with the same key |
| Rehearsal reuse: same keys/event_ids = no debit, meter frozen | `demo_reset` makes a new run id, customer, wallet, checkout each rehearsal |
| Webhook: quick-tunnel URL changes on restart | Poll is primary; `scripts/register_webhook` re-run after restart |
| Verda Inference down or 403 | Claude same prompt; then keyword stance per language (rules only) |
| 4111 typing too slow live | Pre-filled checkout tab; only the Pay click is live |
| LLM invents a quote | Substring check on raw text drops it |
| Verda HTTPS not up by 11:30 | Backend on laptop + cloudflared; drop the bounty, never delay E2E |
| Judge asks "crowded?" | Flagr/SettWiz/Cotality do not show open-web ferry/strike evidence or a public-before-purchase check |

## Work split (who/which agent owns which folder)
| Person | Owns | Folders |
|---|---|---|
| Emīls (ML/deploy) | Keenable gateway (key, token bucket, cache), planner, fetch, stance LLM + keyword fallback, Verda box + deploy | `api/keenable/`, `api/stance/`, `infra/` |
| Marcus (core algorithms) | Rules (verdict, origin, quote check, REFER), batch state machine (6 parallel, lock on 422, resume), ledger, CREEM client, poll + webhook verify, tests | `api/rules/`, `api/batch/`, `api/billing/`, `tests/` |
| Wael (agents/business) | Catalog-as-code, `demo_reset`, pay-once grant test, webhook registration, 12-claim dataset, Digitraffic + Wayback cache, business slide | `scripts/`, `data/claims/`, `api/sources/`, `docs/business.md` |
| Olaf (demo/pitch) | UI (queue, cards, wallet, locked state, receipt), video, pitch, README credits, Verda log | `web/`, `pitch/`, `README.md`, `docs/verda-log.md` |

| Time | Emīls | Marcus | Wael | Olaf |
|---|---|---|---|---|
| 09:30 | Key + ARCTIC27; REST search + `acquired_before` with key; TM call + email | Repo from template; rules skeleton + fixtures from 19 | Catalog upsert (3 packs), customer, wallet, meter | Static UI shell, card + receipt layout from fixtures |
| 10:30 | Verda box + tunnel; `/health` live | CREEM workshop; ledger + debit/422 | CREEM workshop; ask auto-grant + webhook | Cards flip from a fake SSE stream |
| 11:00-11:30 | Gateway + 1 claim search -> fetch | Quote check + origin rule on fixtures | **Pay 4111 once**: completed? which `cca_`? decide grant path | Wallet widget |
| 12:30 | 1 claim end to end live | Batch runner + SSE; lock + resume | Claims CSV (12); `demo_reset` | Wired to real SSE |
| 14:00 | Templates for 6 languages; stance + fallback | Poll + webhook HMAC; race tests (10 parallel, dup webhook) | Digitraffic + Wayback cache; checkout pre-create | Top-up flow + locked receipts |
| 15:00 | Known-event query; finale green | REFER date match; all 12 verdicts in tests | Verify verdicts vs table | Receipt page; first full run |
| 16:00 | Cached-run snapshot | Bug fixes only | Pitch numbers, Q&A | 3 timed run-throughs on deployed URL |
| 16:30 freeze | Verda workshop; log | Bug fixes only | YouTube description | Record video (dinner in shifts) |
| **17:50** | **Submit** (video, repo, description); Verda Discord post | Repo public check: no `.env` | | Upload video |

## Data contracts
Claim: `{"claim_id":"c12","claimant":"synthetic","event_type":"ferry_cancelled|ferry_delayed|rail_disruption|airport_closure|airline_suspension|strike|airspace_restriction","operator":"Tallink","vessel":"MyStar","route":"HEL-TLL","country":"FI","langs":["fi","en"],"travel_at":"2026-10-27T14:30:00Z","policy_bought_at":"2026-10-27T05:00:00Z","claim_text":"...","expected":"VERIFIED+REFER"}`

Source: `{"url":"...","domain":"news.err.ee","origin":"ERR","cites":null|"Yle","lang":"en","published_at":"2026-10-26T08:13:00Z","acquired_at":"2026-10-27T00:18:08Z","quote":"exact substring","stance":"cancelled|ran|delayed|unrelated","event_date":"2026-10-26","query":"...","bound":{"acquired_before":"2026-10-27T05:00:00Z"}|null}`

Receipt: `{"receipt_id":"uuid","run_id":"r7","claim_id":"c12","verdict":"VERIFIED|CONTRADICTED|INCONCLUSIVE","refer":{"flag":true,"reason":"cause_public_before_purchase","source_urls":["..."],"method":"acquired_before|time_machine"},"incident_window":{"start":"...","end":"..."},"sources":[Source],"corroboration":[{"kind":"digitraffic","summary":"no MyStar call 27 Oct","fetched_at":"..."}],"exhibits":[{"kind":"wayback","url":"...","captured_at":"2026-10-26T08:31:10Z","label":"archived capture"}],"keenable":{"calls":7,"cost_usd":0.05,"cost_source":"usage.cost|estimate"},"stance_engine":"verda|claude|keywords","billing":{"credits":2,"debit_id":"cct_...","state":"debited|locked|free"},"mode":"live|cached"}`

Ledger entry: `{"run_id":"r7","claim_id":"c12","idempotency_key":"r7:c12|r7:c12:r1","amount":"2","creem_status":201|409|422,"balance_after":"10","at":"..."}`

Batch SSE event: `{"batch_id":"uuid","type":"card|locked|paused|resumed|done","claim_id":"c3","verdict":"...","balance":"10","reason":"insufficient_balance"}`

Top-up: `{"batch_id":"uuid","checkout_id":"ch_...","checkout_url":"...","status":"pending|completed","grant_path":"auto|manual_credit","credit_key":"topup:ch_...","trigger":"poll|webhook"}`

## Acceptance checks
- [ ] On the deployed URL, CACHED off, steps 1-6 take <= 90 s by stopwatch in 3 consecutive rehearsals before 16:30.
- [ ] Batch claims 1-11 finish in <= 25 s excluding the paid pause; Keenable calls per full run <= 100 (counter on screen).
- [ ] Verdicts (claims 1-3 = events 1-3 in 19, claims 4-11 = events 5-12, claim 12 = event 4): 1 Viking XPRS = CONTRADICTED; 4 SAS strike, 7 Nordland = INCONCLUSIVE + free; 2 Vilnius, 3 Kaunas, 5 Oulu-Kemi, 6 Stuvsta, 8 Gardermoen, 9 Sparta II restrictions, 10 Finnish main line, 11 Norse = VERIFIED; 12 MyStar = VERIFIED + REFER.
- [ ] CONTRADICTED card counts exactly 2 origins (Yle, MTV/Viking Line); ERR and Helsinki Times tagged `cites: Yle`.
- [ ] Finale cites news.err.ee with `acquired_at` 2026-10-27T00:18:08Z < bound 05:00Z; the same queries bounded at 2026-10-26T05:00Z give no REFER (2023 look-alike ignored).
- [ ] Receipt 7 gets a real 422; after the 4111 payment `GET .../balance` = 12 + 250 - 2 x 10 = **242**; ledger has exactly one 201 per receipt.
- [ ] `tests/`: same debit key twice -> one `cct_`; same webhook twice -> one credit; bad `creem-signature` -> 401, no credit; planted paraphrased quote -> source dropped.
- [ ] Kill switches: Keenable key unset -> all cards INCONCLUSIVE, 0 debits; CREEM key unset -> Run disabled ("no wallet").
- [ ] Every receipt shows URL, `published_at`, `acquired_at`, call count, cost, stance engine.
- [ ] Meter consumed for the run's customer = 10.
- [ ] Public repo has no `.env`/keys, README credits all APIs/models, first commit after 09:30 on 3 Dec; video uploaded by 17:30.

## Review notes
| Issue | Fix |
|---|---|
| Fetch `prompt` returns an LLM extract (tool docs), so "exact quote" could be a paraphrase | Quotes come from raw fetch text; substring check runs on raw text; `prompt` never used for quotes |
| Idempotency keys = claim_id: rehearsal 2 debits nothing, meter frozen (dupe `event_id` dropped) | Keys/event ids `{run}:{claim}`; `demo_reset` makes a fresh customer, wallet, checkout per run |
| Retrying a 422'd key after top-up is unproven (15a never tested it) | Retry locked debits with `:r1`; same key only for timeouts/5xx |
| 16 credits = exactly 8 receipts: one verdict flip moves or kills the 422 moment | Seed 12 (6 receipts) vs 9 expected: 2 flips of slack; balance target 242 |
| Step 4 (pay 4111 + webhook) in 15 s is not doable live | Checkout pre-created at queue load, tab pre-filled, only Pay is live; poll is primary, webhook secondary |
| Grant path decided at 14:00; auto-grant may hit another account | Pay-once test at 11:00 with `customer:{id}`; default manual credit `topup:{checkout_id}` |
| Out of scope banned flights and weather, but 5 claims are airport/airline/storm events | Scope = news/operator evidence; flight-status feeds and FMI data out |
| 5 languages (FI/SV/ET/RU/EN) miss NO and LT claims | Local language + EN per claim; 6 queries/claim |
| CONTRADICTED quotes: ERR and Helsinki Times only cite Yle (fetched 3 Dec) | Origin rule counts "according to X"; card shows 2 origins, copies greyed |
| 4 x 10 searches burst past 10 rps org limit; 12 claims not done in 20 s | Gateway token bucket 8 rps, 6 searches + 1 batch fetch per claim, 6 parallel, 12 s timeout |
| Stance LLM had no fallback if Verda and Claude fail | Keyword stance rules per language |
| Emīls owned the whole evidence path + deploy; UI on Vercel added CORS + a 2nd deploy | Rules to Marcus, Digitraffic/Wayback to Wael; UI served by FastAPI, no Vercel |
| Acceptance "the rest VERIFIED", no timing or kill tests | Per-claim verdict table, 25 s batch bound, balance 242, kill-switch and signature tests |
| Digitraffic / Wayback / MyStar `acquired_at` claims | Re-checked 3 Dec: all hold (call 3405154 no ATA; capture 20261026083110; acq 00:18:08Z) |
