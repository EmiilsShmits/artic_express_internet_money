> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Witness: build-ready plan (3 Dec 2026)
Sources: 13-twists s4, 16-finalists-attack s2, 15a, 15b, digest. "(?)" = unverified; "H1" = test in hour 1.

## 1. Pitch in one sentence + what changed
**Witness checks a travel-insurance disruption claim (ferry cancelled, strike, storm closure) against dated public sources and answers two questions: did it happen, and was it already public before the policy was bought. Every answer comes with a sourced receipt, and the insurer pays 2 CREEM credits only when there is a receipt.**

| Original | Now | Why (skeptic flaw addressed) |
|---|---|---|
| Finale: Time Machine as_of shows the operator page "normal sailing" | Finale: **known-event check** = Keenable search bounded by `query_time` / `acquired_before` / `published_before` = policy purchase time, plus Digitraffic port calls + FMI observations as official corroboration. Wayback capture (pre-cached) as an extra exhibit; Time Machine as_of only if enabled | TM gated (401/403), Wayback 1-2% capture odds on a given date, a banner at time T does not prove a sailing ran (apis, ship) |
| Hero question "did the event happen" | Hero = "**when did it become public**" (known-event exclusion), with "did it happen" as step 1 | "Verify event + receipt" is crowded (Flagr, SettWiz, Cotality, VariFlight); the purchase-date check is the new part (exists) |
| CONTRADICTED from one snapshot saying "no known divergencies" | CONTRADICTED only from **positive dated evidence**: at least 2 independent domains with a quoted sentence that says it ran | Absence of a notice is not proof (apis) |
| Hold / capture / reverse | **Debit after the verdict**, `idempotency_key` = claim UUID; INCONCLUSIVE never debited | CREEM has no hold/capture primitive (apis) |
| 40 cards, freeze at card 31 | 12 claims, wallet seeded with 16 credits **announced aloud**; the stop happens wherever the real debits hit 422 | Freeze looked staged (ship) |
| "Flagged for fraud" | Verdicts VERIFIED / CONTRADICTED / INCONCLUSIVE + flag **REFER: public before purchase**. We never say "fraud" | Defamation and overclaim (ship) |
| Weather claims | Dropped as claim type; FMI used only to corroborate a cause | Crowded weather-verification space (exists) |
| "Proves the claim" | "Proves the **event** and its public date; the handler still checks the ticket" | Event is not proof the claimant was affected (exists) |

## 2. User, pain, buyer, pricing
| Item | Answer |
|---|---|
| User | Claims handler at a Nordic/Baltic travel insurer, MGA or claims administrator (TPA) |
| Pain | Non-flight disruptions (ferries, port strikes, road/lane closures, storms) have no data feed like flights do. Handlers search by hand in FI/SV/ET/RU/EN, 10-20 min per claim (Emīls, BTA 2023-26; estimate), and rarely check whether the event was public before the policy was bought (known-event exclusion) |
| Buyer | Head of claims operations; pilot bought on a card, no procurement |
| Unit | 2 credits per claim with a receipt (VERIFIED, CONTRADICTED, or any REFER flag). INCONCLUSIVE = 0 |
| Packs (CREEM customerCredits products) | Pilot EUR 100 = 250 credits (EUR 0.80/claim); Team EUR 400 = 1,200 (EUR 0.67/claim); Volume EUR 1,500 = 5,000 (EUR 0.60/claim) |
| Our cost per claim | ~10 Keenable calls x $0.004 = ~EUR 0.04 + LLM stance extraction ~EUR 0.01 = **~EUR 0.05**, gross margin ~93% |
| Value anchor | 15 min handler time at ~EUR 35/h loaded = ~EUR 9 per claim (estimate), plus every known-event exclusion caught saves a whole payout |
| Example | Insurer with 3,000 non-flight disruption claims/yr (?) = 6,000 credits = ~EUR 1,800-2,400/yr (EUR 0.30-0.40 per credit); one exclusion caught (~EUR 300-800 payout) covers months |
| Monthly statement | CREEM meter `witness.verdict`, per insurer, read back with `GET /v1/meters/{id}/consumed` |
| Policy fit | We sell verification software and data reports, not insurance. We check events, never people. Demo claimants are synthetic |

## 3. Demo story (90 s): Liisa clears today's ferry-claim queue
Persona Liisa = fictional handler. Claimants synthetic and labelled "synthetic claimant, real public event".
| t (s) | On screen | Live / prepared |
|---|---|---|
| 0-10 | "Liisa has 12 ferry and strike claims. Each takes her 15 minutes of searching in four languages." Queue of 12 cards | Claims CSV prepared (real Oct-Nov 2026 events, synthetic people) |
| 10-30 | Wallet shows **16 credits = 8 receipts** (said aloud). Press Run: 4 claims in parallel, cards flip VERIFIED / CONTRADICTED / INCONCLUSIVE; each shows source count, languages, Keenable calls + cost; balance drops 2 per receipt; INCONCLUSIVE shows "free" | **Live**: Keenable search/fetch, LLM, CREEM debits. Cache toggle visible, off |
| 30-40 | One CONTRADICTED card opens: claim "Viking XPRS 20:00 Helsinki-Tallinn, Sat 3 Oct, cancelled". Sources (helsinkitimes.com, mezha.net, maailm.postimees.ee, visahq.news, mtvuutiset.fi) say the Kustaanmiekka closure **delayed** it and it left at ~02:00 Sun 4 Oct, with URL, published date, acquired_at. "Not cancelled: delayed ~6 h, so the delay benefit applies, not cancellation" | Live. (Fact-check 03:03: the old "Viking XPRS 30 Oct, 4 sources say running as normal" had no news sources. Digitraffic shows it ran, but no source says so in words) |
| 40-55 | Debit returns 422 `insufficient_balance` -> batch pauses, held receipt shown locked. "Top up" -> CREEM checkout, 4111 card -> paid -> webhook (or poll) -> batch resumes from the held claim | **Live** browser payment in test mode |
| 55-80 | **Finale**, claim 12: "MyStar Tue 27 Oct 16:30 Helsinki-Tallinn cancelled; policy bought **Tue 27 Oct 07:00 EET**" (fact-checked 03:03). Step 1 VERIFIED: MyStar was out of service from Mon 26 Oct ~07:30 until Wed 28 Oct 19:30, because of a **technical fault (engine room / transformer), not weather**. Sources: stara.fi, reisijuht.delfi.ee (27 Oct: "returns tomorrow, 28 Oct"), is.fi, iltalehti.fi. Digitraffic: the 26 Oct MyStar call has an ETA but no ATA/ATD, there is no MyStar call on 27 Oct, and Megastar sails in its 09:30 slot. Step 2: the same search bounded at the purchase time (`query_time` = `acquired_before` = 2026-10-27T05:00Z) returns news.err.ee "Tallink cancels MyStar trips on Monday" (acquired 27 Oct 02:18 EET) and iltalehti.fi (acquired 02:39 EET) -> **REFER: fault and open-ended outage public before purchase**. Receipt: quote, URL, published_at (26 Oct 10:13 EET), acquired_at, query bound, and a Wayback capture of the ERR article at **26 Oct 10:31 EET** (`20261026083110`, full text) | Live search; Digitraffic live or cached with timestamp; Wayback capture **prepared** and labelled "archived capture". Do **not** show FMI as the cause: Harmaja had gusts of 19.2 m/s, but the operator says the fault was technical |
| 80-90 | Receipt page: sources, timestamps, cost EUR 0.04 vs price EUR 0.80. "Two credits, only when there is a receipt." | Live |
Nothing faked: if the event at H1 has no pre-purchase notice, the finale becomes the multi-source CONTRADICTED card (fallback, still live).

## 4. Architecture and stack
```mermaid
flowchart LR
  UI[Next.js on Vercel: queue, cards, receipt page] -->|REST + SSE| API[FastAPI on Verda CPU box]
  API --> PLAN[Query planner: claim -> 6-10 bracketed queries, 5 languages]
  PLAN --> KS[Keenable /v1/search: site, published_after/before, query_time, acquired_before]
  PLAN --> KF[Keenable /v1/fetch + prompt]
  API --> CORR[Corroborators: Digitraffic port calls, FMI WFS obs]
  API --> ARCH[Archive: Wayback cache on disk; Keenable Time Machine if enabled]
  KF --> LLM[Stance extraction: Verda Inference Flash, Claude fallback]
  LLM --> RULE[Deterministic verdict rule + quote-substring check]
  CORR --> RULE
  ARCH --> RULE
  RULE --> DB[(SQLite: claims, receipts, ledger)]
  API --> CREEM[CREEM test API: customers, credit accounts, debit, checkouts, meters]
  CREEM -->|checkout.completed webhook| API
  API -->|poll GET /v1/checkouts fallback| CREEM
```
| Layer | Choice |
|---|---|
| Frontend | Next.js + Tailwind on Vercel (Olaf) |
| Backend | FastAPI + httpx (async), SQLite, SSE stream per batch, on Verda CPU 4 vCPU / 16 GB (listed as `CPU-TURIN.4V.16G`, $0.048/h), HTTPS via cloudflared tunnel (Caddy + domain if time) |
| LLM | Verda Inference `deepseek-4-1-flash-1017` (DeepSeek V4.1 Flash, $0.15/$0.60 per M tokens) for stance JSON; Claude as fallback (same prompt) |
| Verdict rule (deterministic) | VERIFIED: >=2 independent domains quote "cancelled/suspended" for that vessel/route and date. CONTRADICTED: >=2 independent domains quote "ran/normal". INCONCLUSIVE: anything else. Quotes must be exact substrings of fetched text, or the source is dropped |
| Known-event rule | REFER if >=1 supporting source has `acquired_at` (or official `sent`/`published_at`) earlier than the policy purchase time and is returned by a search bounded at that time |
| Our endpoints | `POST /api/batches`, `GET /api/batches/{id}/stream`, `POST /api/claims/check` (judge box), `GET /api/receipts/{id}`, `GET /api/wallet`, `POST /api/topup`, `POST /api/webhooks/creem`, `GET /health` |

## 5. CREEM (all proven in 15a unless marked)
| Endpoint | Use | Load-bearing because |
|---|---|---|
| `POST /v1/products` + `features:[customerCredits]`, `external_id` upsert, `dry_run` | 3 credit packs as catalog-as-code (`scripts/catalog`) | The packs are what the insurer buys; rerunnable, returns "unchanged" |
| `POST /v1/customers` | One customer per insurer | Wallet owner |
| `POST /v1/customer-credits/accounts` | One wallet per insurer; 409 `account_name_conflict` = one-wallet guard | Holds the balance the batch spends |
| `POST .../accounts/{id}/debit` `idempotency_key`=claim UUID | Charge 2 after a receipt exists | Outcome billing; retries never double-charge (proven 10-parallel) |
| 422 `insufficient_balance` | Pause batch, hold receipt locked | Drives the top-up beat |
| `GET .../balance` | Wallet widget + preflight | Visible money |
| `POST .../credit` `idempotency_key`=checkout_id | Demo seed; grant after payment **only if** pack does not auto-grant (H1) | Never both: double credit |
| `POST /v1/checkouts` {product_id, success_url, request_id, metadata:{batch_id}} | Top-up link | Real money in |
| `GET /v1/checkouts?checkout_id=` | Poll fallback to resume when webhook is late | Resume works without the webhook |
| Webhook `checkout.completed`, HMAC `creem-signature` (documented, **not proven**: H1) | Resume batch, idempotent by event id | Signed, idempotent resume |
| `POST /v1/meters` + `/v1/events/ingest` `event_id`=claim UUID + `GET /v1/meters/{id}/consumed?customer_id=` | Monthly verdict statement | Insurer's usage report |
| `POST /v1/discounts` code `PILOT20` | Optional pilot discount on checkout | Nice-to-have |
| Not used | `POST /v1/sandboxes` (creates a key: needs team OK), card-on-file charge (needs support) | |
Gotchas: two error shapes; amounts are strings; `description` required on products; `customer_id` param on meters.

## 6. Keenable (proven in 15b / 16 unless marked)
| Call | Use | Proven? |
|---|---|---|
| `/v1/search` `site`, `published_after/before`, `max_results` | 6-10 queries per claim, bracketed E-3d to E+5d, per operator/news domain (tallink, vikingline, eckeroline, finnlines, err.ee, yle.fi, hs.fi, stara.fi, postimees) | Yes, p50 0.30 s; MyStar 26 Oct returned 7 sources EN/FI/ET/RU |
| `/v1/search` `query_time` = purchase time | Known-event check: what the index held at that moment | Yes (query_time 29 Oct returned only earlier items) |
| `/v1/search` `acquired_before` | Stronger known-event proof (crawl time, not the publisher's date) | **Yes** (03:03, keyless via MCP): `acquired_before` 2026-10-27T05:00Z returned ERR + Iltalehti. `query_time` filters on acquired_at too |
| `/v1/fetch` + `prompt` ("quote sentences about sailing status of X on D") | Exact quote for the receipt | Yes (prompt needed on long pages) |
| Time Machine `POST /v1/time-machine/versions` (one `url` in the body since 25 Nov), `POST .../fetch` (`urls`, `as_of` RFC 3339 with time zone) | **Upgrade**: operator traffic page as of purchase time | 401 keyless (re-checked 03:03); Early Access, must be enabled per org; **H1** with key |
| SELECT (MCP) | **Upgrade**: pre-run "Nordic/Baltic ferry disruptions Oct-Nov 2026" table (WEB_SEARCH + SEM_EXTRACT with evidence), cached, used as fast first match | 401 keyless; **H1** |
| Fallback if TM is off | Wayback CDX `closest` capture before purchase time for 2-3 operator URLs, pre-fetched slowly, cached on disk, never in the live path; labelled as archive | CDX works keyless but is flaky (503 after 8-15 calls) |
| Fallback if SELECT is off | Same event table built from our own bracketed searches + LLM extraction, cached JSON | Yes (search + LLM) |
| Official corroborators (not Keenable) | Digitraffic marine port calls (gzip, `Digitraffic-User` header, ISO-8601); FMI WFS observations (gusts) and CAP warnings `sent` time | FMI 200; Digitraffic reachable, params **H1** |
Budget: ~10 calls/claim -> 120/run; use the key (10 rps org), cache rehearsals, show call count + `usage.cost` on every card.

## 7. Bounty add-on
| Bounty | Add | Time | Worth it? |
|---|---|---|---|
| Verda | Backend on CPU box (needed anyway) + Verda Inference Flash for stance extraction + process log in `docs/verda-log.md` + Discord post | ~1.5 h (Emīls), log written as we go | **Yes**: hosting is load-bearing, low extra cost |
| Boat | none | - | No: nothing here needs a fleet |

## 8. Work split
| Person | Owns | Folders |
|---|---|---|
| Emīls | Evidence engine: query planner, Keenable client, stance extraction, verdict + known-event rules, Verda deploy, insurance Q&A | `api/evidence/`, `api/keenable/`, `infra/` |
| Marcus | Batch runner state machine (parallel 4, pause on 422, held receipts, resume), ledger, webhook verify + poll fallback, Digitraffic + FMI parsers, tests | `api/batch/`, `api/billing/`, `api/sources/`, `tests/` |
| Wael | CREEM catalog + checkout + webhook setup, both workshops, claims dataset: 12 real events with source lists, pricing + business slide | `scripts/catalog/`, `data/claims/`, `docs/business.md` |
| Olaf | UI (queue, cards, wallet, receipt page), video, pitch, README | `web/`, `pitch/`, `README.md` |

## 9. Hour plan
| Time | Emīls | Marcus | Wael | Olaf |
|---|---|---|---|---|
| 09:30-10:30 | H1 checks 1-4 (Keenable key, TM, acquired_before) | H1 5-6 (Digitraffic, FMI), repo skeleton | H1 2-3 (events), 8 (CREEM checkout) | Next.js skeleton, card + receipt mockup |
| 10:30-11:00 | Verda box + tunnel | CREEM workshop | CREEM workshop | Vercel deploy |
| **11:00** | **Deployed**: Vercel UI + FastAPI `/health` + webhook endpoint live | | | |
| 11:00-12:30 | 1 claim end to end (search -> quote -> verdict) | Ledger + debit/422 | Keenable workshop 11:30; claims CSV | Lunch in shifts; wire UI to API |
| 12:30-14:00 | Multilingual query templates, verdict rule | Batch runner + SSE | Catalog-as-code packs, checkout + resume | Cards flip live |
| 14:00-15:00 | Known-event check (query_time / acquired_before) | Corroborators into receipt | Verify all 12 claims, cache Wayback | Wallet + top-up flow |
| 15:00-16:30 | Verda workshop 15:00; Flash stance; log | Concurrency + idempotency tests | Pitch numbers, judge box | Receipt page polish, rehearse |
| **16:30** | **Feature freeze** | | | |
| 16:30-17:30 | Bug fixes only | Bug fixes only | Q&A prep | Record + edit video (dinner in shifts) |
| 17:30-18:00 | Upload YouTube, public repo check (no secrets, credits list), description, Verda Discord post. **Submit by 17:50** | | | |

## 10. Hour-1 de-risk (09:30-10:30)
| # | Check | Pass | If it fails |
|---|---|---|---|
| 1 | Human redeems ARCTIC27, creates key; one `/v1/time-machine/versions` call | 200 | 403: email support@keenable.ai with request_id, ping George; continue without TM |
| 2 | 12 candidate events (MyStar out of service 26-28 Oct (technical), Kustaanmiekka lane 3-4 Oct, strike notices; **not** Helsinki-Tallinn gale cancellations: Tallink Silja and Viking Line told iltalehti.fi on 25 Oct that ships ran normally and that no sailing had been cancelled for storms in decades): bracketed search gives >=2 independent dated sources | >=9 of 12 | 6-8: widen to road/rail/port events. **<6: kill Witness**, switch to plan B |
| 3 | >=1 event with a notice published/crawled before a plausible purchase time, returned by a `query_time`-bounded search | Found | Finale = multi-source CONTRADICTED card. If 2 and 3 both fail: kill |
| 4 | `acquired_before` works with key | Works | Use `query_time` + `published_before` only |
| 5 | Digitraffic port calls for Helsinki on an event date | Vessel calls listed | Drop by 10:15; FMI only |
| 6 | FMI WFS gusts at Harmaja for an event date | Data | Drop corroborator |
| 7 | Wayback `closest` capture before purchase time for 2-3 operator URLs, page has text, not 403 shell | >=1 | Drop the exhibit |
| 8 | CREEM: customerCredits pack, checkout, pay 4111 in browser; does credit auto-grant; does webhook reach the box | Paid + webhook | No auto-grant: credit in webhook keyed by checkout_id. No webhook: poll. Pay fails entirely: ask CREEM at 10:30 |
| 9 | Calls per claim | <=12 | Cut languages to top 3 per route |

## 11. Risks and mitigations
| Risk | Mitigation |
|---|---|
| "Crowded category" | Pitch line: flight feeds (Cirium) and weather tools (Cotality) do not cover Nordic ferries/strikes; nobody checks public-before-purchase with receipts; billing only on a receipt |
| Event verified but claimant not affected | Say it: Witness proves the event and its public date; ticket check stays with the handler |
| Publisher date edited or backdated | Prefer Keenable `acquired_at` (crawl time) and official `sent` times; show both |
| LLM invents a quote | Quote must be an exact substring of fetched text, else dropped |
| Keenable/Wayback slow or down in the room | Cached run (toggle, labelled CACHED) + recorded video; Wayback never live |
| Webhook does not arrive | Poll `GET /v1/checkouts` every 2 s; resume is idempotent |
| Double credit | One grant path, decided at H1 #8 |
| Pay flow too slow live | Pre-open the checkout tab; video shows full flow |
| Rate limits (keyless 1k/hr shared) | Use key; cache rehearsals; show call counter |
| GDPR / personal data | Synthetic claimants only; we never search people; DPA needed for real pilots |
| CREEM category | Store labelled "Software / data reports"; no insurance wording in products |

## 12. 90-second pitch (draft)
> Liisa is a claims handler at a Baltic travel insurer. Today she has twelve claims that say "my ferry was cancelled" or "the port was on strike". Flights have data feeds; ferries and strikes don't. So she searches news in four languages, about fifteen minutes per claim. And she almost never checks the question that matters most: was this disruption already public when the customer bought the policy?
> Witness does both. Watch: twelve claims, run live. For each one, Keenable runs about ten dated searches across operators and Nordic and Baltic news, pulls the exact sentence, and our rule decides: verified, contradicted, or inconclusive. Every card has a receipt with URL, publish date and crawl date. Insurers pay two CREEM credits only when there is a receipt; inconclusive is free.
> The wallet ran dry, so CREEM stopped the batch. One test payment, the webhook lands, and the batch continues where it stopped.
> Last claim: MyStar, Tuesday 27 October, policy bought that morning at seven. The ship was out with an engine-room fault from Monday to Wednesday evening: verified in four languages and by Fintraffic port data. But the same search, bounded at the purchase minute, already finds Monday's cancellation notice, and the Internet Archive has it at 10:31 on Monday. Refer: public before purchase.
> Cost to us: four cents. Price: eighty cents. Value: a quarter hour of a handler's time, and sometimes a whole payout.

## 13. Likely judge questions
| Q | A |
|---|---|
| How is this different from Flagr, SettWiz, Cotality? | Flagr is travel-insurance fraud detection: documents, identity, fraud rings, and cross-checks against "authoritative data". SettWiz reads the claim file, including the carrier notices the claimant supplies. Cotality verifies hail and wind for property claims. VariFlight and Cirium supply flight data. None of them publicly shows open-web ferry or strike evidence, or a public-before-purchase check. We do non-flight Nordic/Baltic events in 5 languages, check the public-before-purchase date, and charge only on a receipt |
| Proving the ferry was cancelled doesn't prove the claimant was on it | Correct; we never say so. Witness hands the handler the event evidence; the ticket check stays manual |
| Why not Time Machine? | It is our upgrade (call fired at 09:30). Without it we bound Keenable search by `query_time` / crawl date and add official feeds; every receipt shows which method was used |
| Would an insurer really pay by card? | The EUR 100 pilot pack avoids procurement; volume packs and the monthly meter statement come later. 93% gross margin at EUR 0.05 cost |
| What if sources disagree or there are none? | Deterministic rule: two independent domains, otherwise INCONCLUSIVE and free. The miss is our cost, not theirs |
| Remove Keenable or CREEM: what breaks? | Without Keenable there is no evidence and no receipt. Without CREEM there is no wallet, no per-receipt debit, no pause and resume |

## 14. 2-minute video shot list
| # | t | Shot | Audio |
|---|---|---|---|
| 1 | 0:00-0:10 | Olaf on camera or title over a ferry photo (own/CC, credited) | Problem line |
| 2 | 0:10-0:20 | Queue of 12 cards, "synthetic claimant, real event" tag | "Twelve claims, four languages" |
| 3 | 0:20-0:45 | Run: cards flip, call counter, wallet ticks, INCONCLUSIVE "free" | How a verdict is made |
| 4 | 0:45-0:55 | CONTRADICTED card zoom: 4 quotes, dates | Positive evidence rule |
| 5 | 0:55-1:15 | 422 pause, checkout 4111, webhook log line, resume | CREEM outcome billing |
| 6 | 1:15-1:40 | Finale: VERIFIED + Digitraffic (cause: technical, so no FMI), then bounded search -> REFER + Wayback 26 Oct 10:31 | Known-event check |
| 7 | 1:40-1:50 | Receipt page: URL, published, acquired, query bound, cost vs price | Receipts |
| 8 | 1:50-2:00 | Architecture slide: Keenable, CREEM, Verda; team names | Why us (BTA claims experience) |

## Fact-check (03:03, 3 Dec)
Method: Keenable search/fetch (MCP, keyless), Digitraffic port-call API, FMI WFS, Wayback CDX. Times in EET (UTC+2; DST ended 25 Oct).
| Claim | Status | Source URL | Note |
|---|---|---|---|
| MyStar sailings cancelled 26 Oct 2026 | confirmed | https://news.err.ee/1610177011/tallink-cancels-mystar-trips-on-monday-due-to-a-malfunction | Cause was a **technical** fault (engine room / transformer), not a storm. Found 9+ sources in EN/ET/FI/RU (err.ee, delfi, rus.delfi, iltalehti, is.fi, postimees, bb.lv, eznews) |
| MyStar out of service until 28 Oct 19:30; Megastar + Victoria I covered | confirmed | https://stara.fi/2026/10/30/tallinkin-mystar-poissa-liikenteesta-varustamo-kertoi-nyt-syyn | delfi 27 Oct 18:49: "returns tomorrow, 28 Oct" |
| Finale: "policy bought 25 Oct 18:40; notice crawled 15:12 that day" -> REFER | **corrected** | (search bounded at 2026-10-25T16:40Z) | Impossible: the fault happened on 26 Oct ~07:30, and that search returns nothing. Replaced with a purchase at 27 Oct 07:00 (see §3) |
| `query_time` / `acquired_before` at 2026-10-27T05:00Z find the MyStar notice | confirmed | https://news.err.ee/1610177011/... (acquired_at 2026-10-27T00:18:08Z) | Both bounds filter on acquired_at. At 26 Oct 18:40 EET they return nothing, because the earliest crawl is 27 Oct 02:18 EET. Only `published_before` works for a 26 Oct evening purchase |
| Wayback capture before purchase | confirmed | https://web.archive.org/web/20261026083110/https://news.err.ee/1610177011/tallink-cancels-mystar-trips-on-monday-due-to-a-malfunction | Full article text; iltalehti captures start 26 Oct 15:52 EET. No 200 capture of tallink.com traffic pages 25-28 Oct (only JS files) |
| Digitraffic: MyStar no port call 26 Oct | confirmed | https://meri.digitraffic.fi/api/port-call/v1/port-calls?locode=FIHEL&from=2026-10-25T00:00:00Z&to=2026-10-28T00:00:00Z | Call 3405154 has an ETA of 09:30 and no ATA/ATD. No MyStar call on 27 Oct. Note: `from`/`to` filter on update time; early-Oct windows came back nearly empty |
| FMI gust at Harmaja corroborates the cause | **corrected** | https://opendata.fmi.fi/wfs?...place=Harmaja&parameters=WG_PT1H_MAX | Max gust 19.2 m/s at 06:00 on 26 Oct, but the operator says the fault was technical. FMI must not be shown as the cause |
| "Viking XPRS cancelled 30 Oct" CONTRADICTED by 4 "running as normal" quotes | **corrected** | https://meri.digitraffic.fi/api/port-call/v1/port-calls?locode=FIHEL&from=2026-10-29T12:00:00Z&to=2026-11-01T00:00:00Z | It ran (3 Helsinki calls in Digitraffic), but no news source says so, so the rule gives INCONCLUSIVE. Replaced with the 3 Oct card |
| Kustaanmiekka lane closed 3-4 Oct; Viking XPRS 20:00 left ~02:00 | confirmed | https://helsinkitimes.com/finland/finland-news/domestic/29345-mystery-object-found-off-helsinki-halts-passenger-ship-traffic-for-hours.html | Also yle.fi, err.ee, mezha.net, postimees, mtvuutiset (Viking Line notice 23:39: new departure 02:00). theintelligent.fi says "almost two hours", an outlier |
| Oct-Nov gale cancellations as candidate events | **corrected** | https://iltalehti.fi/kotimaa/a/3018b3d3-4fd6-4e65-aaa8-636f13c95fa2 | Tallink Silja and Viking Line said ships ran normally in the 25 Oct storm, with no storm cancellations in decades. Useful for a CONTRADICTED card only with a second domain |
| Keenable price $0.004 per search / per fetched page | confirmed | https://docs.keenable.ai/credits | get_billing returns 0.004 USD for search.pro, realtime, fetch and fetch.live. Time Machine costs $4/1k; versions are free |
| Response field `usage.cost` | confirmed | https://docs.keenable.ai/credits | Applies to search/fetch. Time Machine reports `usage.total` |
| Keyless limit 1k/h + 10 rps per IP; key = per org | confirmed | https://docs.keenable.ai/api-reference | Plain REST `/v1/search` without a key returns 401; keyless works only through MCP |
| Time Machine 401 keyless; 403 -> support@keenable.ai with request_id | confirmed | https://docs.keenable.ai/api-reference/time-machine | Early Access, POST only |
| CREEM debit 422 `insufficient_balance`, idempotency_key | confirmed | https://docs.creem.io/features/usage-based-billing | |
| CREEM test card 4111 1111 1111 1111; test base `test-api.creem.io` | confirmed | https://docs.creem.io/getting-started/test-mode | |
| CREEM `GET /v1/checkouts?checkout_id=` | confirmed | https://docs.creem.io/api-reference/endpoint/get-checkout.md | |
| CREEM webhook `creem-signature` HMAC-SHA256, `checkout.completed` | confirmed (docs) | https://docs.creem.io/code/webhooks | Still H1 #8 to prove live |
| CREEM meters consumed `customer_id` param, events ingest `event_id` | confirmed | https://docs.creem.io/api-reference/endpoint/get-meter-consumed-units | `customer_id` is required |
| Verda model `deepseek-4-1-flash` | **corrected** | https://verda.com/models/deepseek-v4-1-flash | The id is `deepseek-4-1-flash-1017` |
| Verda CPU.4V.16G | corrected (name) | https://verda.com/pricing | Listed as CPU-TURIN.4V.16G at $0.048/h |
| Flagr = travel-insurance fraud; SettWiz = claims decision layer; Cotality = hail/wind; VariFlight, Cirium = flight data | confirmed; Q&A wording corrected | https://flagrai.com, https://settwiz.com/lines-of-business/travel-insurance, https://cotality.com/platforms/weather-verify, https://dataworks.variflight.com/solutions/insurance | Flagr also "cross-checks external sources", so do not say "they only do flights". Found no public ferry or known-event check |
| Pack maths EUR 0.80 / 0.67 / 0.60 per claim; ~93% margin | confirmed (arithmetic) | - | The yearly example was wrong: 6,000 credits = EUR 1,800-2,400, not 3,600 |
| 10-20 min per claim, EUR 35/h, 3,000 claims/yr, EUR 300-800 payout | unverifiable | - | Estimates; say "estimate" aloud |
| Wayback CDX 503 after 8-15 calls | unverifiable | - | 8 CDX calls today, none returned 503 |
