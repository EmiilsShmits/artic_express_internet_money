> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Round 6 — finalists under attack + data probes

Date: 2026-12-03. Lenses: exists / apis / ship. Probes ran keyless; KEENABLE_API_KEY is empty, so Time Machine, SELECT and Monitors are untested everywhere. Probe scripts live in the session scratchpad tests/ folder. No key values printed.

| Finalist | Bucket / note | Kills (0-3) | data_ready | Strongest flaw (one line) |
|---|---|---|---|---|
| Shelf Life (+ Half-Life, Hazard merged) | main; merged core | 0 | partly | Payout (2x of ~EUR 0.11 fact) is trivial vs a free Keenable re-check/Monitor, and page-version counts overstate hazard; payout reads as a bet on a third-party event (CREEM gambling/finance risk) |
| Witness | main | 0 | partly | Finale ("operator page that day showed normal sailing") cannot be built: Time Machine gated, Wayback ~1-2% capture odds; "verify event + receipt" is a crowded category |
| Scarcity Toll | main | 1 (ship) | partly | Demo data is invented (no real seller dataset); leak-vs-prior-art rule has nothing to date on real pages; sellers would not pay to cut own prices 90% |
| Kela Kompass | main | 1 (ship) | partly | logiviesti.fi already publishes VAT-normalised net/km; answer is "join both"; decision window mostly closed; decree beat staged |
| Haggle Line | main | 0 | partly | Live competitor-page check fails on most real SaaS pricing pages (JS-rendered; 4 of 6 returned no prices) and takes 1-13 s |
| Backlash Ledger | main | 1 (ship) | partly | Backlash-vs-placebo seismograph is unmeasurable: windowed search saturates at n=50 in both windows; negative control also spikes |
| Deadline | combo-verda | 2 (exists, ship) | partly | Both halves ship already (Prefetch/context.dev deadline answers, Gridlock SLA refunds); refund ~EUR 0.004/call; 1 s tier misses its own 1.2 s draft |
| Callproof | combo-verda | 0 | yes | "Agent stops itself lying" headline exists (Mirror, Director-AI); demo prune would be seeded, and Wael's firm has no published airport fare |
| MPC at a Million | boat-only | 0 | partly | Batched QP/MPC prior art is heavy (WarpMPC, cuPIQP, GATO); fixed-iteration ADMM does not match OSQP accuracy; no CREEM/Keenable so no top-40 points |
| Ragged Fleet | boat-only | 1 (ship) | partly | Block-coordinate PGO plateaus (rel. gap 0.32 after 3000 rounds vs 1e-3 target) while a direct solve takes ~2 s; no measured win over single-VM baseline |
| Cascade | verda-only | 2 (exists, ship) | partly | Cascade router + cache linter are commodity OSS and OpenRouter Auto Router gives both free; no CREEM/Keenable |

Cross-cutting: (1) human must redeem ARCTIC27 and create the Keenable key at 09:30, then fire one /v1/time-machine/versions call; if 403 time_machine_not_enabled, email support@keenable.ai with request_id and ping George. (2) Wayback CDX is flaky/throttled (503, connection refused after ~8-15 calls); pre-fetch slowly, cache to disk, never in the demo path. (3) Raw Wayback digests count page noise, not fact changes; field-level extraction is needed. (4) Keenable fetch returns no prices for JS-heavy pages (Linear, Notion, Slack, Jira).

---

## 1. Shelf Life (merge Half-Life + Hazard) — kills 0, data_ready partly

Concept: cited fact sold with a priced forward freshness guarantee; price from the source page's own change history; compensating CREEM credit on breach.

### Skeptic: exists — not killed
- Flaw: parts exist separately; judge may say "change monitor with a refund button". Staged "edit page, credit lands" beat is circular. Time Machine /versions lists captures only (acquired_at, no text), so counting real changes needs billed per-version fetch + extraction (and is 403 until enabled). A payout of 2x an 11-credit fact is ~EUR 0.22 in our own credits.
- Evidence: OpenBook (github.com/Aliserag/OpenBook) "fresh data or your money back" but freshness measured at delivery, price from ENS records; Karatum (karatum.com/underwriting) Beta-Binomial pricing, auto payout, 5,006 held-out verdicts, covers agent task failure not facts; LookTwice Knowledge Watch before/after webhooks; myuiaf Freshness Validator (backward-looking score, HTTP 402); Dataswap freshness multiplier; crawl-scheduling prior art (Cho/Garcia-Molina, shifter.io, arXiv 2012.03397, Najork WWW2019). Past Keenable winner SF Promises (10 Nov 2026) rewarded temporal retrieval. No product found selling a forward per-fact guarantee priced from that page's history with automatic payout.
- Fix: make forward price the hero, payout the proof. Two real distributor pages side by side with survival curve, "P(still true on decision date)", price 1 vs 5 credits, third fact declined "uninsurable, plain verdict". Replace circular edit with labelled replay of real Time Machine history (1000x), compensating credit idempotency_key = fact_id + version_id, corrected value by webhook. Closing backtest (~200 facts, predicted vs actual breaches). Hour-1: /versions collapse=day, bisect field changes, cache; Wayback CDX if 403. Pitch contrast line vs OpenBook/Karatum. Drop Perishable Market.

### Skeptic: apis — not killed
- Flaw: payout is a priced bet on an outside event (p_change x payout + load; "not triggered by customer loss"); CREEM bans gambling/prediction markets and licensed financial services; gameable (buyer warrants own page, public promo end dates); payout worth less than a EUR 0 keyless re-check; if Time Machine stays 403, Wayback digests count noise.
- Evidence: 10-creem-policy-fit.md prohibited list and ToS Sec. 6; wording in 13-twists.md; panel scores "25x cost vs a re-check", "premiums trivial vs loss". CREEM credit/debit, same-key idempotency, 409 mismatch, 422, 10 parallel debits all proven headless (15a). Not tested: /transactions/{id}/reverse, auto-grant after paid checkout, no hold primitive. Keenable: keyless Time Machine 401; notion.so/pricing only 5 captures in 2026; live fetch 4.6-5.3 s; Monitors min 10 min but POST /v1/monitors/{id}/trigger runs on demand; cap 100 active.
- Fix: refund never exceeds price paid (no 2x, no "premium/payout/warranty/insurance" words); "you only pay for facts that held"; price = evidence cost / P(survive) + margin; decline P(change) > 60%; only warrant pages buyer cannot edit; refuse promos with public end date. Request Time Machine 09:30; if still 403 at 11:00 use Wayback collapse=timestamp:6 + Keenable fetch of snapshots with prompt, ~100 calls. Smoke-test reverse + one browser checkout before 11:00. Backtest ~40 facts, cut MCP endpoint and SELECT priors.

### Skeptic: ship — not killed
- Flaw: page-version counts overstate hazard (177 Wayback digests for linear.app/pricing, but Basic $8 / Business $14 unchanged through 2025); field extraction fails on JS pages (Mar 2026+ snapshots show "price not shown"); payout EUR 0.03-0.28 vs free Monitors and ~$0.004 re-check; business logic weak.
- Evidence: Keenable fetch of Wayback snapshots (Jan 2025, Aug 2025, Mar 2026, live); 15b digest count; secrets/.env key empty, versions probe 401; direct Wayback CDX refused from sandbox but web.archive.org/web/<ts>/<url> via Keenable fetch works; Monitors docs; CREEM loop low risk.
- Fix: price from field changes (12 monthly snapshots, extract field only, Gamma/Poisson class prior, "low credibility" flag; show "177 page edits, 0 price changes, so 1 credit" next to a page whose price moved). Sell outcome-priced watching with whole fee returned via compensating credit if missed/late. Anchor in robot-cell BOM quote "valid 30 days". Use a naturally changing fact (exchange rate / day-ahead price) for a real breach. Gate: if field extraction fails on >50% of 20 candidate pages by ~11:30, drop the idea. ~40 facts calibration chart.

### Probe — data_ready partly
Sources checked:
- Wayback CDX creem.io/pricing: 21 captures 2024-10 to 2026-11, 21 distinct digests (digest alone cannot separate noise).
- CDX big SaaS pricing (openai, vercel, notion, linear): 267/326/323/147 captures, digests ~equal captures (noise).
- CDX distributor pages (DigiKey, Mouser, RS): DigiKey/RS 0 captures; Mouser 9 across 2013-2024. Component pages have no usable history.
- Wayback raw id_ snapshot of linear.app/pricing: first 95 KB OK, next 7 fetches refused (throttle); pre-fetch with sleeps.
- Keenable Time Machine /versions keyless: 401; key empty.
- Keenable docs Time Machine + changelog: versions free, fetch as_of $4/1k, as_of needs RFC3339 with tz, Early Access.
- Keenable Monitors docs: webhook signing secret only on create, needs public HTTPS.
- Keenable live fetch creem.io/pricing: works, clean markdown.
Hour-1 test plan:
1. 09:30-09:50 redeem ARCTIC27, create key, /versions on ~15 URLs (collapse=day, 2025-01 to now); pass: >=8 pages with 10+ versions, else Wayback + field extraction + class prior; email support in same minute.
2. 09:50-10:15 change-event extractor on 3 pages x 12 snapshots, count real vs digest changes, measure false-trigger rate.
3. 10:15-10:30 breach loop: staged page + Monitor with webhook, time monitor.hit latency, polling fallback (max_age_hours 0 every 20 s); CREEM debit idempotency_key=fact_id, compensating credit fact_id+version, 422. Pass: breach to credit visible under 60 s.
Recommendation: demo fact classes = big SaaS plan prices/limits; distributor facts = honest prior-only low-credibility class; live breach on our own page, labelled staged.

---

## 2. Witness — kills 0, data_ready partly

Concept: claims evidence engine; checks a claimed disruption against outside evidence, verdict + receipt, CREEM billing per verdict.

### Skeptic: exists — not killed
- Flaw: "verify event + receipt" is a crowded category; only new bits are as_of evidence for non-flight disruptions and billing only on receipt. Finale fragile: small operator pages may lack captures (INCONCLUSIVE). Verifying event does not prove claimant was affected.
- Evidence: Forecasts.cloud Claim Assessment (verified/review/rejected), Cotality Weather Verify, Verisk, Meteomatics MetX Claims (MAIF), VariFlight DataWorks, iPurvey TravelAssist, Blink Parametric, Sprout.ai deep search, Insurnest, SettWiz; SF Promises (Best Use of Keenable 10 Nov 2026); Keenable fact-check recipe.
- Fix: change hero question to "when did it become public knowledge" (known-event exclusion: strike announced before policy purchase). Finale: policy bought 14 Nov, union notice live 12 Nov via as_of receipt, verdict EXCLUDED. Keep CREEM hold/capture/reverse, 422 pause, webhook resume. Drop weather claims. Verify 3-5 real Nordic/Baltic notices have captures before building.

### Skeptic: apis — not killed
- Flaw: Time Machine finale unbuildable as described (401, org flag, untested); Wayback ~1-2% odds of capture on a claim date; a snapshot saying "no known divergencies" does not disprove a later cancellation. CREEM fine; customerCredits auto-grant on payment and webhook resume unproven.
- Evidence: Viking Line traffic page ~23 captured days since 2021, only 5 x 200 in 2025-26; other operators' guessed URLs no 200s; live fetch 0.3 s "No known divergencies"; news.err.ee 2026-10-26 "Megastar and Victoria I running as normal"; hs.fi 2026-11-23; search p50 0.30 s; budget 160-320 calls per run vs 1,000 keyless/hr shared IP; CREEM has no hold/capture primitive.
- Fix: base CONTRADICTED on positive dated evidence (published_after/before; quote sentence with URL, publish date, acquired_at). Time Machine as bonus layer; pick claim dates where captures exist (Viking: 2025-11-21, 2025-12-26, 2026-02-15, 2026-07-29), show INCONCLUSIVE free. Debit after verdict, key = claim UUID. Human redeems ARCTIC27, one test checkout to learn if customerCredits auto-credits (else credit in webhook keyed checkout_id; never both). Show query count, as_of, acquired_at, Keenable cost vs 2-credit price.

### Skeptic: ship — not killed
- Flaw: finale cannot be built (key empty, 401; Wayback 0 Viking captures since Oct 2026; Tallink/Silja/Finnlines CDX 503/timeout, then connection refused); generic banner at time T does not prove a departure ran; crowded (Flagr AI, SettWiz, Hesper AI, iPurvey); 40 claims freezing at card 31 looks choreographed.
- Evidence: scripts in scratchpad tests/witness/ (k.py, p1-p3.py). Working: date-bracketed search (published 20-31 Oct) for MyStar cancellation 26 Oct returned 7 sources EN/FI/ET/RU incl. stara.fi (MyStar back 28 Oct 19:30); query_time=2026-10-29 returned only earlier items. CREEM core proven (15a). ~EUR 0.80/claim anchor.
- Fix: minute-1 key + one /versions call, don't design around Time Machine until 200. Replace finale with multi-source contradiction (claim "cancelled 30 Oct" vs 4+ sources incl. Tallink release; verdict CONTRADICTED -> SIU review, receipt with URL + published + acquired + query_time). Never say "fraud"; verdicts VERIFIED/CONTRADICTED/INCONCLUSIVE. 12-15 real Oct-Nov events (MyStar 26 Oct, Kustaanmiekka lane closure 3-4 Oct, gale cancellations) plus one live input box for a judge. Seed wallet to exactly N credits for real freeze. One-line differentiation vs Flagr/SettWiz.

### Probe — data_ready partly
Sources checked:
- Keenable search ferry disruption last 30 days: OK, dated Nov 2026 (HS.fi 11-23, ERR 11-27, Traficom 11-20).
- Keenable search ilmatieteenlaitos.fi: FMI warning definitions OK.
- FMI CAP/Atom feed alerts.fmi.fi: HTTP 200, 75 KB, keyless.
- FMI WFS open data: 200, current.
- Wayback CDX Tallink/Viking Nov 2026: tallink.com/en/ captures 11-07, 11-09; vikingline.com/en/ only 11-22 status 403 (bot-blocked).
- Keenable fetch Tallink travel-info 404; Viking homepage marketing only, no sailing status.
- Digitraffic marine API: reachable; needs gzip, Digitraffic-User header, ISO-8601 timestamps; not yet confirmed usable.
- Time Machine: NOT TESTED.
Hour-1 test plan:
1. Time Machine /versions and fetch as_of=2026-11-22 on a Tallink/Viking news or traffic URL; if 403 email support; fallback Wayback CDX + availability API; check captured page has sailing text, not 403/JS shell.
2. Find 2-3 operator news/traffic URLs that return 200 via live fetch and have >=2 Nov 2026 captures; Digitraffic port calls with correct params as structured ground truth.
3. CREEM loop: POST /v1/sandboxes with custom User-Agent, customerCredits product, debit 2 with idempotency_key, reverse one, 422 path; Playwright on checkout with 4111. Keep FMI CAP + Keenable date-bracketed search as verified evidence sources.

---

## 3. Scarcity Toll — kills 1 (ship), data_ready partly

Concept: seller data priced per row by whether the open web already has it; dated precedence rejects leaks; CREEM credits/discount.

### Skeptic: exists — not killed
- Flaw: buyer can check each row itself for ~$0.004; SourceX already publishes the buyer-side method; buyer-seller haggling is an over-built genre (NEGO, DataLeases, Agora402, Parley, Haggle). Demo evidence staged ("forum.example", planted Reddit leak). CREEM flow has many steps for one bundle price.
- Evidence: 7 searches + 1 fetch; sourcex.si guide (not a product); Vinkius/Uphoff data-moat scorers (self-reported); SpecStream/Tollfair per-row pricing without novelty discount; arXiv 2606.24783; AlphAI/RavenPack novelty scoring of news. No product prices per row by web novelty with leak-vs-prior-art.
- Fix: reframe as escrowed novelty check inside seller sandbox (Arrow information paradox: buyer learns only "public at URL, dated X" or "not found"); drop haggling framing; real data (SaaS benchmark: public list prices vs private negotiated), batch pre-run, only leak row staged and labelled; one visible CREEM path (credit pack, idempotent per-row debit dataset:row:buyer, 422 as 402); Scarcity Audit $149 as second revenue line; one-line field check in pitch.

### Skeptic: apis — not killed
- Flaw: "dated precedence" fails on real data: primary sources undated, copies recently dated, so public facts labelled "leaks"; Time Machine unavailable; two settlement paths (debits + discount code) make the code decorative; 5% revenue through our store is a marketplace (CREEM prohibits; ToS Sec. 10).
- Evidence: st_dates.py/st_dates2.py: STM32F407 lead time 0/10 dated; TPS62130 0/10; SaaS vendor pages undated, 8-9/10 blog copies dated 2026-09 to 2026-11; DigiKey TPS62130 0 CDX captures; supabase.com/pricing captures since 2021-11 (all public); Time Machine and SELECT 401; CREEM customer/wallet/debit/422/race-safety/discount+checkout headless OK; checkout.completed unlock untested; policy 10-creem-policy-fit lines 25 and 76.
- Fix: precedence = first public capture via Wayback CDX (first 200), published_at secondary; never rule "leak" on undated primary; three-way verdict (public-before 10%, public-after = "leaked" flagged, not-found full). Dateable dataset (Kela taxi rates or tender award prices). Single settlement path (per-row debit). Our store sells only $79/mo licence and $149 Audit; no 5% cut. Hour 1: ARCTIC27; LLM matching until SELECT confirmed.

### Skeptic: ship — KILLED
- Flaw: demo beats only work on invented data; green tiles are made-up numbers; leak twist uses a release timestamp the team types (and sellers can backdate); same-fact matching is noisy; sellers will not pay to cut own prices; only the $149 audit is believable and it is a commodity.
- Evidence: STM32F407VGT6 lead time: DigiKey .com/.ca 52 wk, .co.nz 15, cff-chips 18, chip-ic 12, glofell 15, findmychip 15/14, xaipart 12-26; none of 7 product pages had Published date; Reddit r/embedded/r/stm32 posts 2021-22; Time Machine gated; SELECT MCP-only. Market: Datum llms.txt, DataBazaar 3% fee, Data4Agent fixed price, SpecStream/Bright Data $0.0025/record vs $1.50/row.
- Fix: invert so seller is the user: pre-listing Scarcity Audit + auto-pricing tool; per-row Keenable check with URL, found value, agreement count; calibrated P(public) using Emils's error bars; tiered CREEM products via catalog-as-code plus test checkout; real dataset team owns with private rows disclosed; drop buyer-vs-seller and leak twist unless seller release has a third-party timestamp. Still weaker than other main-track ideas: fallback only.

### Probe — data_ready partly
Sources checked:
- Keenable search "servo drive lead time": 5 results, 4 with published_at (2022-05 to 2026-10); no usage.cost field.
- Keenable fetch (max_age_hours 0) Reddit r/PLC thread: Published 2026-06-30, URL redirected to deleted slug.
- Keenable search published_before=2026-06-01: cutoff respected.
- Wayback CDX: creem.io/pricing 5 captures; glentek.com/faq 25 captures/24 digests; austinovo.com none; mid-session "Temporarily Offline".
- CREEM docs discounts: POST /v1/discounts, percentage/fixed, max_redemptions, expiry_date, applies_to_products.
- CREEM debit docs: idempotency_key, 422 insufficient_balance; credits.consumed webhook.
- api.keenable.ai over IPv4: OK.
Not tested: Time Machine, SELECT, Monitors, CREEM sandbox (account creation), checkout-then-webhook chain, 40-row dataset.
Hour-1 test plan:
1. Dates/precedence: 10 facts, search + fetch max_age_hours 0, record published_at; Time Machine /versions on pages with history; pass: >=70% rows usable date and one row stageable as post-release copy.
2. "Same fact" match precision on 10 rows vs hand labels; log cost per row via /v1/billing delta; pass: >=80% precision.
3. CREEM chain headless in 40 min: credit-pack product, customer+credits account, double debit same key, overdraw 422, POST /v1/discounts max_redemptions 1, test checkout with discount (4111), checkout.completed webhook.

---

## 4. Kela Kompass — kills 1 (ship), data_ready partly

Concept: calculator ranking Kela taxi centres by net EUR/km for a driver, re-runs on decree/terms change, CREEM credits per re-run.

### Skeptic: exists — not killed
- Flaw: 13-twists "none normalises VAT bases" is false: logiviesti.fi/blogi/kela-taksi-kilpailutus-2027 (8 Jul 2026) has a VAT-0 normalised table and per-region net/km at 40k km. "Which centre to join" mostly passed (deadlines 30.9-15.11.2026); KSMYK FAQ allows contracts with both providers; ride-share assumption unverifiable.
- Evidence: logiviesti fetch (no calculator, no update date); taksiuutiset.fi pages (no tool); taksiajolupa.fi generic calculators; generic net-per-km apps; nkl.fi 12 Nov statement on draft 2027 max-price decree.
- Fix: change question to "which plan, at which centre(s), this quarter, for my real km" (KSMYK switch every 3 months; Taksi Helsinki 3 plans; Konnektio 2; Joensuun 4). Driver enters km and revenue; recommend "join both + plan X at A, Y at B", break-even km, ride share as slider. Demo: logiviesti table first (credited), then Wael's Kanta-Häme numbers, then decree change re-flow with 1 credit. Fix the false line in 13-twists.md.

### Skeptic: apis — not killed
- Flaw: CREEM bolted on; both centres in a region scale with the cap decree, so re-run barely changes ranking (net per km ~ R(1-c) - F; 89-99 EUR/mo fee ~0.02 EUR/km at 60k km). Decree beat can't be real (2027 decree draft, comment closed 25.11). Risk of double credit (auto-grant + webhook).
- Evidence: scripts in scratchpad tests/kk/; searches 0.28-0.33 s; keskustaksi.fi fetch 4.4 s (1.39 EUR/km class I alv0, commission 5.95%, 89/99 EUR/mo, joining 150 EUR since 1.10); 7 of 9 centres publish terms (gaps: Kymenlaakson Taksi, Otaxi); policy row 13 taxi data allowed.
- Fix: CREEM as meter for verified changes (contract-term watch pack per region, 1 credit per confirmed source change, key = source_url + content_hash; 422 freezes with grey "stale since" badge). Let customerCredits grant; webhook verifies and logs only. Show real history (decree 1255/2025 vs earlier) via Wayback/Time Machine; at most one labelled staged page. Output break-even km and state plainly ranking rarely flips. Hand-verify Kanta-Häme centres; confirm with Wael both-centre signing.

### Skeptic: ship — KILLED
- Flaw: nobody pays: output already free in full detail, real answer is "join both", window mostly closed, no repeat purchase until 2031; decree beat staged and would not change ranking.
- Evidence: logiviesti table (16 commission models, VAT conversion, monthly fees, annex fees, payment days); taksiuutiset.fi guide; KSMYK FAQ quote; Taksi Helsinki 0 EUR join ended 31.10, 250 EUR/car/region after; new order numbers 21.12; decree only at consultation stage; 2 of 17 regions incomplete.
- Fix: pivot to "Kela payout auditor" for fleets/accountants: monthly settlement statement upload; flags commission on wrong VAT base, missed payment days, unapplied rate changes; quotes recoverable euros; CREEM per statement or per fleet subscription. Otherwise drop for a main-track idea with a live repeatable trigger.

### Probe — data_ready partly
Sources checked:
- taksiuutiset.fi/en/kela-taxi-providers-2027 (22 Oct 2026): full region-to-two-centres map; Kanta-Häme = Taksi Helsinki + KSMYK.
- logiviesti.fi blog fetch: per-centre terms for 7 of 9; VAT bases differ (0% vs 13.5%); secondary source, spot-check.
- taksihelsinki.fi primary page: matches blog (8.90/64/179 EUR/mo, 11.9/6.8/1.9%, joining 250 EUR from 1 Nov).
- Valopilkku page: terms not in HTML; PDF rate sheet (41 KB, valid) is tariff not driver-fee terms; Keenable PDF parsing untested.
- 2027 max-fare decree: only consultation (nkl.fi 12 Nov); my guessed valtioneuvosto URL 404.
- Market court / Hilma: hankintatiedot.fi redirects to Hilma site, scrapeable; no Kela taxi ruling found (absence unverified).
- Wayback CDX: 503 on all attempts; availability API gave only a 2025 snapshot.
- kela.fi/taksi guessed URL 404.
Hour-1 test plan:
1. 09:30-10:00 Keenable fetch (max_age_hours 0, prompt) driver terms of all 9 centres incl. PDF; pass: >=6 of 9 with 5 fields from primary sources, Kanta-Häme fully covered.
2. 10:00-10:30 find primary decree page on valtioneuvosto.fi/Finlex; if none, staged labelled beat + Monitor on real page; find Kela award page.
3. Time Machine /versions on a centre terms page (retry CDX on timer); 15-min CREEM check: sandbox, credits wallet, debit with key, 422 on overdraw.

---

## 5. Haggle Line — kills 0, data_ready partly

Concept: inbound sales voice line that fetches the rival's pricing page, works out real cost, cuts price only if claim checks out, texts a floor-capped single-use CREEM checkout link.

### Skeptic: exists — not killed
- Flaw: space crowded and closest_existing misses nearest rivals; name collides with haggl.ai, Devpost "Haggle", a GitHub repo.
- Evidence: haggl.ai (Stripe Marketplace: switching discounts, proof-required claims, price floor, single-use coupon, expiring Checkout Session; buyer-side AI assistant, not voice); Price Matcher (Shopify, same SKU); OpenAgent; Churn-Rescue AI (Devpost 2026-09: voice retention agent live OSINT scrape of competitor pricing, LTV-capped incentives, no payment link/per-seat math); Bouncr; Flux; Lowball (Ramp Builders Cup 2026), Dealwise, Pact (B2B procurement). None combines inbound voice + live rival-page fetch + unlike-plan cost + floor-capped link.
- Fix: build the 90 s around catching the lie ($19 claim vs fetched block with seat minimum and annual billing, "$19 x 3 = $57/mo"); 10-second slide naming haggl.ai, Price Matcher, Churn-Rescue; texted dated receipt (URL, time read, math, why cut or not); one Time Machine beat; rename (e.g. Callcheck / Proof-or-Price); pre-warm Monitors on 2 pages plus decoy; plan-cost math in code, not LLM.

### Skeptic: apis — not killed
- Flaw: the core Keenable step fails on most real SaaS pricing pages (JS-rendered) and takes up to 13 s vs assumed 3 s; honest claims about Slack/Notion/Linear/Jira would be refused; "price changed Tuesday" impossible with Monitors created at hour 1; Time Machine 401.
- Evidence: scripts hl_fetch.py, raw.py, srch.py in scratchpad tests/haggle/. Linear live 7.05 s no price; Notion 2.80 s no prices; Slack 1.21 s none; Jira 8.09 s no prices (cached gave prices but misread minimum seats as 100,000); monday.com 1.39 s correct (9/12/19 annual, 3 seats); ClickUp 1.55 s correct. Raw fetch counts: Linear 1 amount in 2,091 chars; Notion/Slack/Jira none. Search returns first-party prices in ~0.3 s (slack.com/pricing/standard $7.25/$8.75; linear.app/pricing.md $10/$16). CREEM discounts + checkout with discount_code OK (15a). Telephony outside all smoke tests.
- Fix: search with site: filter + published_after first, read snippets; fetch only cached first-party pages known to carry prices; live max_age_hours 0 check in background for follow-up; third-party-only prices capped lower and stated; "can't verify, I'll text within 2 min" instead of refusing; cache competitor list in hour 1; cut Monitors "changed Tuesday" or use Wayback; demo with monday.com/ClickUp or labelled decoy; browser WebRTC call + QR instead of phone/SMS; show both "can't verify" and floor paths.

### Skeptic: ship — not killed
- Flaw: same fetch failure (4 of 6 real pages gave no paid prices; monday.com live read dropped the 3-seat minimum); judge-chosen competitor can only be answered "can't verify" two times in three; timing tight inside 1:30 slot; $49 self-serve product is odd for a phone line.
- Evidence: hl_fetch.py and hl_raw.py (table: Linear 4.86/5.13 s, Notion 3.25/0.88, Slack 1.32/1.67, Jira 8.91/10.63 truncated at 40k chars with $8.48/$15.56 inside a calculator, monday 1.67/1.39, ClickUp 1.31/1.31). 15b: live fetch 4-5 s, Linear no price numbers. digest: no headless checkout pay (human types 4111); 3 min pitch with 1:30 demo; 14-round5 investor lens "crowded voice-agent cluster, small low-ACV buyer".
- Fix: competitor price book (~20 competitors with search fallbacks, Monitor, Wayback snapshot, structured plan cards with URL + acquired_at; fresh fetch re-confirms; else quote card with date); deterministic seat/minimum/billing normalisation; show a refusal on purpose; demo ClickUp/monday.com only; WebRTC with teammate caller; on-screen QR with email pre-filled; one claim + one counter under 60 s; move ICP to annual plans/data products $300-3k/yr; chat-first on checkout/cancel pages (merge strongest part of Exit Receipt #5).

### Probe — data_ready partly
Sources checked:
- Fetch monday.com/pricing live+indexed: 1.3-1.5 s, 9/12/19 annual; seat minimum "not specified".
- Fetch linear/slack: extraction "no price" (5-6 s / 1.4-1.7 s); Slack raw 6000 chars no $; Jira raw 9.2 s no $.
- Raw fetch creem.io/pricing, lemonsqueezy.com/pricing: 0.4 s, real numbers (static pages parse).
- Keenable search (Plausible etc.): 0.27-0.31 s; 973 of 1000 keyless calls left after ~14.
- Lemon Squeezy migration doc: transactions stop 31 Mar 2027 (true; vendor recommends Stripe, not CREEM).
- CREEM create-discount-code doc: expiry_date, max_redemptions, applies_to_products, type; checkout accepts discount_code; 15a proved headlessly.
- Wayback CDX monday.com/pricing 24 monthly captures since 2025; slack.com/pricing 24 (needs price diffing).
Not checked: voice/telephony vendors, keyed Time Machine.
Hour-1 test plan:
1. Pricing-page parse spike (30 min): 10 competitor pages, score prices/billing/seat minimum; use only passers; decoy "Acme" page ($19/seat, 3-seat minimum, annual); record live fetch p50/p95 (0.4-9 s).
2. Voice/telephony path (30 min): WebRTC vs number, turn latency with 3 s stub tool, QR vs SMS.
3. CREEM closing loop (30 min): POST /v1/discounts (max_redemptions 1, 15-min expiry, floor-capped), checkout with discount_code, pay with 4111 (Playwright or human), checkout.completed webhook idempotent, outcome-fee debit. Also fire Time Machine call; if 403 drop "$39 last quarter" or use Wayback with price diffing.

---

## 6. Backlash Ledger — kills 1 (ship), data_ready partly

Concept: match a founder's planned SaaS repricing to dated real cases, measure backlash vs placebo window, write a grandfathered migration (Pro Legacy, GRANDFATHER60) into a CREEM sandbox.

### Skeptic: exists — not killed
- Flaw: each half exists; verdict "grandfather for 60 days" is stock advice; evidence never visibly changes the decision; method taken from Dimension Labs.
- Evidence: dimensionlabs.io (24 price increases, 42-day windows, placebo dates, consumer apps, app-store reviews, sold as service); subscriptionplaybook.com (~62-65 case studies incl. Cursor 16 Jun-4 Jul 2025); PricingSaaS Pulse (~4,273 changes/180 days, no reaction data); pricepilot.cloud and finrite.co Stripe grandfather/cohort migration; genjury, dayclerk, polyhyle, Kinetic Pricing (synthetic/surveys); TestSprite-hackathon proration simulator. No combination found.
- Fix: two live inputs giving different CREEM catalogs ("$20 flat -> credits + overage" yields Legacy + GRANDFATHER60 + spend cap; "+$1 on 12-year-old plan" yields no legacy plan, 30-day notice); derive code expiry and caps from analogue cases; point-in-time backtest with query_time before 16 Jun 2025 predicting Cursor walk-back; pre-empt Dimension Labs/PricePilot in one line; binary claim (walked back, days to walk-back), n~40 as evidence not statistics.

### Skeptic: apis — not killed
- Flaw: counts of results in event vs placebo windows are not measurable (top-k capped at 50, no total count); SELECT 401, Time Machine 401; pre-change Cursor Wayback capture (9 Jun 2025) is a JS shell with no "$20". CREEM migration into an empty sandbox grandfathers nobody; discounts have no customer binding; no webhook on catalog writes.
- Evidence: win.py/win2.py (~60 calls): Cursor, Unity, Heroku all n=50 in event and placebo windows; max_results >50 returns 400; share-based substitute: Unity reddit 20/50 vs 4/50, HN 39 vs 10, Heroku 26 vs 10, Cursor 36 vs 23, but negative control Notion HN 14 vs 7. CDX cursor.com/pricing only 3 captures Mar-Jul 2025 (/en/pricing daily). 07-creem-agent-buyer-flow: discount takes only applies_to_products/expiry/max_redemptions; 15a: paying checkout needs browser.
- Fix: neutral query (company name only) on reddit/HN, 42-day event window and 3 same-length placebo windows, price-complaint share of top 50 via LLM classifier (or SEM_MATCH), show event share vs placebo spread plus negative-control company; headline = walked back, days, mitigation; date changes via windowed search not page diffs; pre-cache Wayback snapshots; ~40 cited cases pre-built. CREEM: human pays test checkouts to seed 3-5 subscribers on "Pro Legacy"; discount restricted to new tier, repeat 2 months, capped at legacy count, expiring at notice end; schedule /subscriptions/{id}/upgrade per legacy subscriber; per-customer status from verified checkout.completed and subscription.* webhooks. Get user OK before POST /v1/sandboxes; ask CREEM at 10:30 whether discount can bind to a customer.

### Skeptic: ship — KILLED
- Flaw: the seismograph line (backlash vs flat placebo) does not exist in real Keenable data; windowed search hits max_results=50 in both windows; complaint share points the wrong way on the hero case (Cursor placebo angrier than event); small SaaS cases have almost no signal; the line would need to be hand-picked or faked. Time Machine out of reach (no key).
- Evidence: bl.py, bl2.py, bl3.py, run1-3.txt in scratchpad tests/backlash/: Cursor event 16 Jun-28 Jul 2025 vs placebo 16 Feb-30 Mar: n=50 both; Unity (Sep-Oct 2023 vs May-Jun 2023) n=50 all; complaint share Cursor 20/50 vs 26/50 (placebo higher), Unity 14 vs 10, Notion made-up window 22 vs 12; Slite 3 of 50 reddit results mention Slite; Time Machine 401 for cursor/unity/canva; test checkouts need a browser (15a).
- Fix: drop seismograph; rebuild on binary documented outcome: pre-run SEM_EXTRACT (or curated fetches) over 25-40 incident write-ups into cited table (company, change type, % change, announce date, walked back, days, mitigation); match planned change to analogues, show walk-back rate and mitigations; date with Wayback CDX; keep CREEM write-out (Pro Legacy, GRANDFATHER60, credit tiers via dry_run then upsert, credits debit per step); checkouts shown as created URL + recorded browser payment, labelled. Gate: if table < 15 clean cases by 11:30, abandon.

### Probe — data_ready partly
Sources checked:
- Wayback CDX cursor.com/pricing: 28 monthly captures; daily around 11 Jun, 27 Jun, 2 Jul, 19 Jul, 29 Jul 2025; many Jun/Jul statuses "-" (a 200-only filter drops them).
- Wayback snapshot 2 Jul 2025 shows "$20 of agent model inference..."; 20 Jun shows "Unlimited agent requests"; fetch ~2.6 s, 185 KB; burst fetches then connection refused ~1 min.
- CDX depth: Heroku 199, Taskade 82, Slite 67, Unity 30 monthly; Slite gaps (no Jun/Aug 2025); canva.com/teams/pricing 0 captures with 200 (canva.com/pricing 24, /teams/ 16).
- Keenable windowed search Cursor Jun-Jul 2025: TechCrunch apology 7 Jul, cursor.com/blog/june-2025-pricing 4 Jul, forum, r/cursor; dated.
- site=reddit.com windowed post vs placebo: works but both hit cap; placebo also had pricing complaints.
- Canva: Fortune 3 Sep 2024 (+300%), PetaPixel 10 Oct 2024 partial walk-back, Pricing Promise 60-day notice.
- CREEM docs/test-api reachable; no sandbox created.
- Time Machine unauth GET 405 (inconclusive); pricingsaas.com 308 not followed.
Hour-1 test plan:
1. 09:30 keyed /time-machine/versions for cursor.com/pricing (key from env, never echoed); if 403 email support@keenable.ai, switch to Wayback; pre-fetch 2 snapshots each for 5 hero cases (Cursor, Canva, Unity, Heroku, Slite/Taskade) at 1 request per 3-5 s.
2. Backlash signal (20 min): Cursor 42-day post vs placebo with SEM_MATCH share; same on 3 more cases; if share separates <3 of 4, drop seismograph and show timeline + walk-back yes/no + days. Pre-run SELECT table (~40 incidents) and cache result_set_id.
3. CREEM migration loop (30 min): human-run POST /v1/sandboxes (custom User-Agent), catalog-as-code dry_run + /v1/catalog/validate for Pro Legacy, GRANDFATHER60, credit tiers; checkout links at both prices; try Playwright with test card, else one human pay.

---

## 7. Deadline (combo-verda) — kills 2 (exists, ship), data_ready partly

Concept: cited-answer API with a latency contract; late calls auto-credited via CREEM; Keenable realtime/pro; Verda router with admission control.

### Skeptic: exists — KILLED
- Flaw: both halves ship, and 13-twists #34 "closest existing" is wrong. Best-so-far with deadline exists (Prefetch, context.dev; failure/timeout costs 0 credits); automatic latency-SLA refunds exist (Gridlock). With best-so-far the server controls the clock so refund fires only on infrastructure failure (hence a staged starved call); real loss (weak answer on time) never refunded. Verda scheduler matters only for the non-top-40 Verda bounty.
- Evidence: docs.prefetch.io/web-data/answers (2026-11-05, timeout_opts return-partial, 0 credits on failure); docs.context.dev/answers/sources-and-deadlines (2026-11-26); grid-lock.tech (realtime <300ms, standard <800ms, batch <5s; 2x/1x/0.25x fee credited); Parallel reasoning.effort; Kimi search timeout_seconds; Towards AI "Deadlines as a First-Class Input" (2026-09-21); github.com/pooriaarab/benchmark-latency-budget; getrev.work, agentkey.app refunds.
- Fix: guarantee quality, not speed: pay only for an answer that is on time AND whose citations verify; signed receipt with server and caller timestamps; cheap Keenable fetch checks each cited claim against its source; failure or lateness yields CREEM compensating credit with reason code (late / unsupported_claim). Demo: judge asks a live question, draft, refinement, one claim struck through with partial refund. Pitch Verda scheduler as engine. Otherwise treat as Verda-bounty-only showcase.

### Skeptic: apis — not killed
- Flaw: 1 s voice tier loses on latency (own demo first draft ~1.2 s; CREEM debit adds 0.3-0.43 s) and price (1 credit ~EUR 0.004 equals Keenable cost of one call; 3-5 speculative searches + LLM per request); 10 rps org limit caps fan-out at ~2 user calls/s; Keenable is commodity search/fetch; policy list restricts "API resellers" and "generative AI".
- Evidence: lat.py: realtime search 0.26-0.34 s (n=10); pro mostly ~0.3 s but 0.99 s and 2.99 s outliers; third burst of 5 parallel searches 429; keyless pool 874/1000 before test; keyless response has no usage field. CREEM debit 201 in ~327 ms (298-430 ms under 10 parallel); idempotency, 422, 409 all OK headless. 14-round5: "unit economics shaky at the 1 s tier", "Keenable only search/fetch".
- Fix: drop 1 s tier; sell 3 s/10 s/30 s priced at/above cost (~5 credits for 3 s); admission control (token buckets for 10 rps and Verda RPM, refuse with 429/503 and no debit); keep CREEM out of timed path (reserve debit idempotency_key = request id; miss -> `${req}-slo` credit with reason code; show via GET entries); show realtime vs pro per tier, published_after, usage.cost margin on a keyed account; measure p99 over ~100 calls on venue wifi (publish measured hit rate honestly); wording "cited-answer data API".

### Skeptic: ship — KILLED
- Flaw: nobody pays; latency of search already solved by Keenable (0.3 s); slow hop is the LLM, which voice builders already run; adds a Verda hop and resells Keenable; refund ~EUR 0.004 per late call; own 1 s tier broken by 1.2 s draft; Verda bounty not top-40; main judges would see Keenable as a plain speed dial (no SELECT, Time Machine, Monitors) and a gimmick refund.
- Evidence: deadline_lat.py: realtime 30 queries p50 0.282 s, p95 0.341 s, max 0.354 s; pro p50 0.319 s, p95 1.796 s, max 3.444 s; one 429 at ~5 rps. Pipecat integration exists (closest_existing). Verda: no key in secrets/.env; inference.verda.com 401 in ~0.11 s; TTFT for Flash/Kimi unmeasured. digest section 2: API resellers and generative AI RESTRICTED; section 1: Verda NOT top-40; section 3: Keenable rewards SELECT/Time Machine/Monitors.
- Fix: size the guarantee to the outcome: per answered caller (conversation fee ~EUR 0.10-0.50) with whole-conversation compensating credit; use 10 s and 30 s tiers with Keenable pro + live fetch (max_age_hours 0) + citations; drop 1 s tier; Verda router as side entry for the bounty; or move Marcus's real-time skills to a main-track idea.

### Probe — data_ready partly
Sources checked:
- 13-twists.md section 34: read.
- Keenable search mode docs: pro/realtime separate SKUs, same price, no published latency figures.
- Keyless timing POST /v1/search/public, 8 queries each: realtime median 0.28 s (max 0.53), pro median 0.30 s (max 0.41); one 429; snippet_max_length must be >=180.
- Keenable fetch timing: indexed 0.28 s, prompt 0.87 s, uncached 2.8 s; max_age_hours must be nested as retrieval.max_age_hours (top-level 400).
- Keenable Pipecat page: KeenableWebSearch in Pipecat 1.8.0+.
- Verda rate limits (rev 02.12.2026): Tier 1 Kimi 60 / Flash 100 / GLM 80 RPM; Tier 2 150/300/150; "not guaranteed"; upgrade via Quotas > Request increase.
- Verda reachability: 401 without key in 0.08 s; no inference latency tested.
- CREEM Customer Credits docs: every write needs idempotency_key; disruption credits a documented use case; test-api 401 in 0.17 s.
Findings: realtime vs pro indistinguishable keyless (mode is not the latency lever); fetch is the slow part; keyless 429 after ~8 rapid calls.
Hour-1 test plan:
1. 09:30-10:00 latency baseline with keys: 100 mixed questions via Keenable realtime/pro (3 parallel) then Verda Flash and Kimi (reasoning low, streaming); p50/p95/p99 and TTFT; pass: search + Flash first token under ~1 s at p95, else sell 3/10/30 s only.
2. 10:00-10:30 CREEM compensating-credit loop: sandbox, customer, credits account, debit with request id, credit back with separate key + reason code, replay both, overdraw 422.
3. 10:00-10:30 Verda limits: enable models, create key, request Tier 2, 70-call burst at Kimi watching 429/headers; router sheds/downgrades to Flash on 429 within 100 ms; ask Noel/Elias at 15:00 if no answer.

---

## 8. Callproof (combo-verda) — kills 0, data_ready yes

Concept: voice agent that fetches the competitor's live fare page inside the turn, prunes its own comparative claims that fail, and texts the caller a receipt; CREEM debit per claim branch.

### Skeptic: exists — not killed
- Flaw: headline "agent stopped itself from saying something false" already exists nearly word for word; business-logic objection that comparative claims should use a curated legal-reviewed reference doc.
- Evidence: Mirror (Plivo Hackathon 2026, github.com/plivo-hackathon-26/vijay-echo-codec: pre-TTS gate, per-sentence receipt, dashboard, own ground truth only); Director-AI VoiceGuard; Zespan guardrails; lablab "Live Fact Checker" and "VoiceClaim Auditor", Mistral realtime-fact-checker, ClaimGate (check someone else's speech); Vinkius competitive-intelligence-prover (offline reports); accelate.ai (2026-08) advises curated reference doc. No agent that fetches competitor pages live inside the turn to prune its own claims and texts a hashed receipt.
- Fix: lead with live competitor evidence ("every comparison cites the rival's own page as of 3 seconds ago, receipt by SMS"); show fetched page with as_of next to claim tree before the branch greys; Q&A line "Mirror/Director-AI gate against your own knowledge base, ours against the rival's live page"; curated table (built with SELECT) is baseline, live fetch can only remove a claim; hour-1 fares check, fall back to movers/cleaners if fares only in-app.

### Skeptic: apis — not killed
- Flaw: CREEM bolted on (only counts checks; only the 422 fallback changes behaviour); customerCredits auto-grant untested and may fund a different cca_ account than the one the code debits (double-credit trap); Time Machine/SELECT 401 and decorative; fare claims depend on conditions (rank vs app, immediate vs pre-order, passengers) so LLM verdicts can be wrong; keyless fetch has no acquired_at/usage.cost; policy: advertising RESTRICTED, telemarketing PROHIBITED.
- Evidence: lat.py in scratchpad tests/callproof/: meneva.fi/en/airport live 1.00/0.42/0.82 s (prompt 1.53 s -> "42 EUR"); taksihelsinki.fi live 1.47/0.91 s (prompt 1.67 s -> "EUR 38.05"); metrotaksi.fi live 502 target_unreachable twice, indexed 0.92 s "42 EUR". Published fares: Menevä 42 EUR from 1 Jan 2026, Taksi Helsinki 38.05, Metro 42; city-to-airport app fares EUR 25-60 by zone. Keyless fetch keys: url, title, content, description, image, favicon, truncated, total_chars, stale. CREEM debits 160-430 ms.
- Fix: settle seam in hour 1 (human pays one customerCredits checkout; GET /v1/customer-credits/accounts?customer_id= to see which account was funded; else webhook-only credit with idempotency_key = checkout_id). Make CREEM visibly matter: keep audible 422 fallback, show cost per call vs debit and margin, sell EUR 49/mo plan (Monitors + ledger) as a subscription. Cut Time Machine/SELECT to stretch. Typed fare table keyed by direction/zone/channel/immediate/passengers; re-read live (2 s budget, 502 -> indexed copy marked stale, timeout drops claim); numbers compared in code, Kimi only extracts. Get key early. Copy "claim-verification software for voice agents".

### Skeptic: ship — not killed
- Flaw: Wael's firm (Wanajan Hohto, small tilataksi in Hämeenlinna) publishes no fixed airport fare; the only published comparison is Helsinki rank fares and Wael does not run there; the prune would be seeded (Helsinki fares don't change on demo day); thin buyer (taxi firms get few "why you vs X" calls; EUR 19 per 200 checks); Kimi verdicts in voice turn risk 1.5-3 s budget for a non-top-40 bounty.
- Evidence: lat.py: live fetch 0.39-0.97 s, with prompt ~1.76 s ("42 EUR", "EUR 38.05"); metrotaksi.fi empty on live fetch; wanajanhohto.fi lists "from 6.90 EUR + 1.09 EUR/min + 1.19 EUR/km"; FLF Helsinki-Vantaa to Hämeenlinna fixed from EUR 253; helsinkiplanner.com (Aug 2026) fixed-fare spread 38.05-42.
- Fix: natural prune (default line "cheapest to the airport"; our fare beats Menevä 42 but loses to Taksi Helsinki 38.05 lane-2, pruned with condition shown; label a demo merchant) or Wanajan's real case (~100 km, EUR 200-215 estimate vs FLF EUR 253); buyer = voice-agent platforms (PropelAI design partner) paying per checked claim; deterministic templates + fetch with prompt (~1.8 s) + spoken filler; Flash for claim extraction, Kimi off the voice turn; cache fallback for JS-empty pages; record real call by 16:30, keep recorded call as backup; SMS only to a consenting judge; Verda strictly optional.

### Probe — data_ready yes
Sources checked:
- Keenable search Helsinki airport taxi fixed price: Menevä 42 EUR, Taksi Helsinki 38.05 EUR, third-party pages; acquired 20-27 Nov 2026.
- Fetch max_age_hours 0 meneva.fi/en/airport: OK (42 EUR flat at rank; prebooked Meet & Greet 60 EUR).
- taksihelsinki.fi/en/book-a-taxi/taxi-to-the-airport: 38.05 EUR fixed (00100-00180, 00220, 1-4 passengers, lane 2), curl 200 in 0.3 s.
- taksihelsinki.fi fixed-price-to-the-airport: per-region table, immediate vs prebooked (e.g. Hermanni 40/45), app rides only.
- Wayback CDX meneva.fi/en/airport: 5 distinct digests since 2025 (latest 2026-03-08, 2026-06-09); first attempt returned "Temporarily Offline".
- Wayback CDX Taksi Helsinki airport page: 7 distinct digests since 2025.
- Verda inference endpoint: 401 invalid_api_key over IPv4; models/latency untested.
- Verda and CREEM docs: 200.
- Lähitaksi/Valopilkku/Bolt homepages 200, fares not extracted (Bolt/Valopilkku grep errored).
Hour-1 test plan:
1. 09:30-10:00 fare-page gate: fetch max_age_hours 0 on Menevä and Taksi Helsinki 3x each, median/p95; confirm extractor returns fare, zone, conditions; if p95 > ~2 s plan Monitors pre-warm + cache + filler.
2. 10:00-10:20 Verda: GET /v1/models + one streaming Flash completion + one Kimi call reasoning low; record 403 subscription_required mode, TTFT, total.
3. 10:20-10:30 write 6 seeded true/false claims; run through fetch plus CDX digests (2026-03-08, 2026-06-09) to confirm an as_of/since claim can be settled; decide the seller fare so one comparison fails visibly.

---

## 9. MPC at a Million: AVX-512 batched QP solver fleet vs OSQP (boat-only) — kills 0, data_ready partly

Concept: one independent MPC QP per AVX-512 lane, boat VM fleet, "cheapest million MPC solves", 10-30x vs looped OSQP. No CREEM/Keenable.

### Skeptic: exists — not killed
- Flaw: originality: batched MPC/QP solving shipped on GPU and CPU; "10-30x vs OSQP" not new; a judge says "WarpMPC on a CPU". Boat judge scores depth (50% measured gain vs real baseline) and demo, not literature novelty. Strawman risk vs single-thread OSQP.
- Evidence: WarpMPC arXiv 2607.11603 (279k solves/s, 3-25x, H100 = 167-270x one CPU core QDLDL); cuPIQP 2610.41021 (4.26x over 8-core PIQP); OSQP-LF 2611.41845; GATO 2510.07625 (18-21x over CPU OSQP); muMPC 2611.34597 (19x over OSQP, no batching); Cyqlone 2512.09058 + tttapa/batmat (across stages of one OCP); FanCyqlone 2611.17221; ProxSuite solve_in_parallel; acados batch. Gap: one independent MPC QP per AVX-512 lane across a CPU VM fleet.
- Fix: compare against GPU SOTA ("CPU fleet X solves/s at $Y per million vs WarpMPC 279k/s on H100", same linear quadrotor sizes, price the H100 hour); baseline ladder at equal tolerance/precision (single-thread OSQP, 16-process OSQP, acados/HPIPM batch, our scalar, AVX-512 fp64 x8 and fp32 x16; honest SIMD gain ~6-12x); per-lane convergence masks, distinct A/B per lane; cpuid check with AVX2 fallback; pre-fork VMs; 1-2 person side bet decided by 11:00.

### Skeptic: apis — not killed
- Flaw: uses neither CREEM nor Keenable so cannot enter main track or top 40; boat part bolted on (AVX-512 kernel is plain x86; boat promises no CPU model); fleet loses to single VM end to end (8k/s x 10-30x = 80k-240k solves/s finishes 10M sweep in ~42-125 s; 40-fork ramp ~200 s on $20 plan, ~80 s on $100); trial cannot run it (2 VMs, no xlarge).
- Evidence: 12-shortlist.md lines 24-35, 44; 03-boat.md lines 10-12, 36-45, 51, 129; challenges/challenge-1-boat.md; digest section 1.
- Fix: before 10:30 ask Kirill for $100/$500 plan + xlarge; lscpu avx512f check and record host; runtime dispatch; baseline ladder with median/min/stdev interleaved; size workload >= 10x ramp (e.g. ~1e9 domain-randomised closed-loop rollouts to tune MPC weights) or switch to "Solver Court"/"Nine Nines" twists; pre-fork from snapshot with paced launcher handling 429; scaling efficiency and $/M solves measured; Marcus alone, go/no-go 11:00.

### Skeptic: ship — not killed
- Flaw: headline rests on fixed-iteration ADMM which does not reach OSQP accuracy within the iteration budget a 10-30x claim needs; looped OSQP is a strawman; batched SIMD MPC exists; fleet capped by starts/min; costs the team Marcus (only C++/MPC person and main-track builder).
- Evidence: admm2.py (condensed 80-variable QP, 12-state/4-input N=20 quadrotor, 12 random x0, 8000-iter reference): rho=3: K=25 median rel gap 2.0e-2 (max 1.8e-1), violation median 0.14 (max 0.53); K=50 1.2e-2/1.3e-1, 0.08/0.40; K=200 1.6e-3/3.6e-2, 0.018/0.17; rho=0.3 worse. Naive prototype (no Ruiz scaling, adaptive rho, Riccati form). keys-status.md Boat row empty; team.md Marcus.
- Fix: time-boxed 1-person side bet with 11:00 go/no-go; first hour scalar C++ prototype with sparse/Riccati, Ruiz scaling, per-lane convergence; gate 1e-3 primal/dual residual in <= ~100 iterations; headline = equal-tolerance ablation scalar vs AVX2 vs AVX-512 (expect 8-14x honest); max (not median) objective gap and constraint-violation histogram vs OSQP at same eps; heterogeneous per-lane dynamics; cpuid fallback; $100+ plan; pre-fork fleet; live side-by-side on same VM in front of Kirill.

### Probe — data_ready partly
Sources checked (all HTTP 200):
- boat docs virtualization: /dev/kvm on every sandbox, QEMU/KVM and Firecracker.
- boat docs limits: starts/min, extra starts cost; xlarge (16 vCPU, $0.20/h) needs $100 plan; ~12/min on $20.
- boat docs index (llms.txt, machines.md, hosting.md) grep: no AVX-512 or CPU-model statement; Ryzen 9950X/9700X claim unconfirmed; verify with lscpu on a live VM.
- osqp/osqp: Apache-2.0, 2240 stars, last push 2026-01-12, v1.0.0; PyPI osqp 1.1.3; qpsolvers 4.13.0.
- acados (push 2026-12-02), giaf/hpipm (2026-11-26), coin-or/qpOASES (2026-11-06) alive.
- tttapa/batmat last push 2026-11-04 (prior art).
- arXiv IDs 2607.11603, 2610.41021, 2611.41845, 2512.09058 resolve.
- Wayback CDX osqp.org: snapshots from 2018.
Hour-1 test plan:
1. First 15 min: boat new --type default (and xlarge if allowed), lscpu avx512 flags, nproc, which Ryzen; else AVX2 fallback (8 lanes fp32, 4 fp64) and cut claim.
2. 15-30 min: pip install osqp 1.1.3, time looping OSQP over ~10k random 12-state/20-step QPs at fixed tolerance, >=5 interleaved repeats pinned with taskset; fix real baseline (~8k solves/s); build HPIPM/acados if <15 min.
3. Parallel 20 min: time boat fork / new --from <snap> ~5 times, record 429 and nextStartAt; check `boat limits`; if $20 tier pre-fork or drop fleet. Gate 11:00: spare Marcus only if single-VM scalar vs AVX-512 ablation shows >= 8x.

---

## 10. Ragged Fleet (boat-only) — kills 1 (ship), data_ready partly

Concept: async Riemannian block-coordinate pose-graph optimisation across 100+ boat VMs, kill -9 survival with steal-time-aware block migration, "beats GTSAM/Ceres" at 1M poses. No CREEM/Keenable.

### Skeptic: exists — not killed
- Flaw: baseline: a tuned single-VM sparse-Cholesky likely beats a first-order async block solver at every graph size fitting one VM's RAM; RBCD needs hundreds to thousands of rounds over public-URL latency; "win" needs a graph sized to OOM the single VM (looks rigged). Originality thinner than doc says.
- Evidence: ASAPP arXiv 2003.03281 (mit-acl/dpgo, Kimera-Multi back-end); BDPGO 2109.04502 (rebalancing, robust to robot failure); MESA 2310.12320; ROBO 2603.03499; CORD 2605.11210; DABA (up to 953.7x over Ceres); MegBA 2112.01349. Single-machine strength: arXiv 2203.15597; cuNLS 100k-pose SE(3) in 541 ms; miniSAM CHOLMOD 0.8-3 s.
- Fix: 30-minute go/no-go: generate 1M and 3M-pose g2o, time GTSAM/Ceres CHOLMOD on largest VM, record peak RSS; if < ~2 min drop "beats GTSAM" and show it as honest reference bar. New headline: "chaos tax" (extra time to 1e-3 gap under 10% kill -9 + injected steal) vs stock mit-acl/dpgo sync/async on same 100 VMs, interleaved, >=5 runs, `make bench`. State novelty up front (first real 100-node chaos measurement; solver ASAPP-style, contribution is steal-aware migration + measured crossover). Keep 3D-tiles kill demo with single-VM CHOLMOD bar on screen. Only if main track is safe.

### Skeptic: apis — not killed
- Flaw: no sponsor integration (CREEM/Keenable "None"); would use Marcus and Olaf on a non-top-40 track; headline likely unprovable with fleet team can have; load-bearing Boat parts unavailable until plan granted.
- Evidence: 13-twists.md #38 (creem_usage None, keenable_usage None); brief lines 45-47; digest line 13; docs.boat.dev/llms.txt: trial 2 sandboxes, 5 starts/min, no large/xlarge; xlarge needs $100 plan; 03-boat.md: $20 plan 100 VMs at 12 starts/min (~8 min ramp), no private network documented; hosting.md: some sandboxes no public IPv4, IPv6 only for raw ports; IP changes on resume/fork. Rough estimate (not measured): 1M-pose graph needs only a few GB so OOM unlikely below ~10M poses. Steal time visibility in guest undocumented. Scope listed: async Riemannian solver, peer networking, block migration, kill recovery, networked DPGO harness, 3D viewer. Files in scratchpad tests/ragged/.
- Fix: strictly time-boxed Boat side bounty (Marcus after main-track loop is demoable; Olaf stays on main pitch); no bolted-on CREEM/Keenable. New claim: under 10% kill -9 and stragglers, async + migration keeps converging while sync DPGO stalls/diverges; single-VM crossover as secondary chart, no staged OOM. First 30 min: iperf3 + ping RTT between VMs over IPv6 and HTTPS URL, `grep steal /proc/stat` under load; if RTT > ~20 ms batch local iterations. Snapshot pre-fork 50-100 VMs with peer registry.

### Skeptic: ship — KILLED
- Flaw: cannot show a measured gain over a real baseline (50% of the score, judged by Kirill): block-coordinate PGO converges slowly on loop-closure-heavy graphs, tuned sparse Cholesky on one xlarge finishes in seconds to minutes; only a graph too big for one VM would "win" and there the fleet also misses 1e-3; scope far beyond 8.5 h for one C++ person; bounty-only splits a 4-person team.
- Evidence: pgo_bcd.py (numpy/scipy, linear stand-in): 100k poses Manhattan grid, 257k edges, 157k loop closures; direct splu ~2.1 s; block-Jacobi over 100 tiles: rel cost gap 0.76 after 100 rounds, 0.36 after 1,000, 0.32 after 3,000 (plateau vs 1e-3); damped 0.5 gap 0.33 after 5,000; trajectory-segment blocks 0.48 after 5,000; at 5-20 ms/round, 5,000 rounds is 25-100 s network latency alone. Fleet limits per digest and research/03; rules digest section 1.
- Fix: if team wants a Boat entry from Marcus, switch to embarrassingly parallel robust PGO: 1M-pose city graph with 5-20% fake loop closures; each VM runs a full GTSAM/Ceres solve on its own loop-closure hypothesis subset or GNC/robust restart (RANSAC-like or PCM sub-cliques); coordinator picks lowest-cost consistent solution; killing VMs only drops hypotheses; baseline = same hypothesis budget on one xlarge with 16 threads; metrics time to correct inlier set and $/solve; cap ~4 h with Marcus alone. Otherwise drop.

### Probe — data_ready partly
Sources checked:
- mit-acl/dpgo README: MIT licence, 208 stars, last push 2024-06; sync/async DPGO; C++ demo is single-process; async/Nesterov/robust only in ROS wrapper dpgo_ros; cross-VM baseline needs our own glue.
- GTSAM (push 2-Dec-2026, 3.8k stars) and Ceres (4.6k stars) active; build from source; not built on a boat VM yet.
- DPGO data directory: city10000.g2o (2D), g2o50k, g2o100k (40 MB), grid3D, sphere2500, ais2klinik, rim, kitti; no public graph above 100k poses (1M must be generated).
- Luca Carlone datasets page: M3500 via fragile Dropbox links; w10000.graph downloaded OK from raw.githubusercontent.com.
- boat limits: $20 plan 100 sandboxes, 12 starts/min (~9 min for 100 VMs); $100 plan 300, 30/min (~4 min); extra starts $0.03-0.07; trial 2 sandboxes.
- boat llms.txt: xlarge 16 vCPU/32 GB/251 GB/$0.20/h, $100 plan; public per-port URLs token-gated unless --public; no private VM-to-VM network; steal-time not documented.
Hour-1 test plan:
1. Fleet plumbing and latency (20 min, needs $100 plan/xlarge): 2 VMs, `grep steal /proc/stat` under load, curl over --public URLs, 1 MB block RTT/throughput, fork latency; if steal always 0 fall back to per-block iteration time; RTT > 50 ms async only.
2. Single-VM baseline ceiling: xlarge, build GTSAM/Ceres, generate 3D pose graphs at 100k/300k/1M, measure time and peak RSS; if 1M fits in 32 GB and solves in minutes the OOM beat disappears.
3. Distributed baseline realism: build mit-acl/dpgo, run multi-robot-example on grid3D and g2o100k; decide wrapper vs single-VM only; confirm $100 plan (or $20 for 100 VMs) with Kirill; 30 starts/min means 100 VMs in ~4 min.

---

## 11. Cascade: cost-per-correct-answer router (verda-only) — kills 2 (exists, ship), data_ready partly

Concept: OpenAI-compatible gateway with cheap-first cascade (Flash -> Kimi), prefix-cache canonicaliser, measured cost per correct answer. No CREEM/Keenable.

### Skeptic: exists — KILLED
- Flaw: both halves and the combination already ship as OSS; only new thing is "runs on Verda"; demo moments already in other READMEs; even reasoning_content replay for cache hits exists.
- Evidence: github.com/darrshangovender/cascade (same name and pitch), vishrk/cascade-router, Tanishpd/llm-cost-optimizer, akincenk/llm-router, ymoslem/CRE-Router (arXiv 2606.27457), LiteLLM issue #50482 (Nov 2026), devpost JOULE (cost per successful outcome vs Always-Frontier). Hackathon winners: ModelGate (KSU 2026, 59% cheaper), Darwin Router (1st, Superlinked x Qwen 2026), REPOMIND v3 (AMD ACT I/II), routing-eval. Cache linters: tejachavali/prefixwise, GBHBY/prompt-cache-deapseak, cachedoctor, contextscope, cache-invariants, prompt-cache-fit (29% to 78%), pydantic WarnOnCacheBusts, arXiv 2610.34817 CacheLint. Verda-specific: ussoewwin/moonshot-shim, opencode-thinking-fix.
- Fix: don't pitch as a product; keep as the inference layer under the main-track build (Kimi plans, Flash bulk-extracts Keenable pages; stable prefix, replay reasoning_content verbatim; log cost per task, cached-token share, p95 in Verda process log from minute 1). Standalone alternative: measured reproducible note on Verda cache TTL, minimum prefix, cached-token reporting, GLM always-on thinking cost, with 2-tier curves at list and promo prices citing prior art; or price output via CREEM credits as cost-per-correct-answer billing with refund on failed verification.

### Skeptic: apis — not killed
- Flaw: no sponsor integration (0 of 20 on CREEM + Keenable criterion, outside top 40); per-turn cached-token share documented only on Anthropic Messages route, not OpenAI-compatible route; Tier 1 limits tighter than digest says; tier upgrade won't arrive before 18:00.
- Evidence: 12-shortlist.md #6; digest.md; Verda anthropic-compat docs (usage.cache_read_input_tokens); OpenAI quickstart mentions only billed input/output tokens; Console shows cached tokens per model per day (UTC); docs.verda.com/inference/rate-limits: Kimi K3.1 Pro 60 RPM / 3M TPM, Flash 60 RPM per this skeptic's reading (digest says 100; probe's later read says 100 — reconfirm), reviewed within one business day; max_tokens reserved against TPM (needs >= 4-8k for reasoning models). Skeptic 1 killed as commodity router (RouteLLM, FrugalGPT, Brick 4.71x); Skeptic 3 honest gain 1.5-2.5x not 3-5x.
- Fix: in first 15 min after key, send two identical long-prefix requests on /v1/chat/completions and /v1/messages and check cached-token field; if only /v1/messages reports it use Anthropic Messages upstream. Cache canonicaliser as headline, router cut to 2 tiers. Offline replay of 300 prompts through each model in parallel then simulate thresholds; request tier upgrade now, ask Noel/Elias at 15:00. Cost gap at list and promo prices. Cap at 1 person or ship as main-track inference layer with CREEM idempotent credit debit per task priced from measured Verda cost.

### Skeptic: ship — KILLED
- Flaw: nobody pays: OpenRouter Auto Router already offers cost-tier routing with cache awareness for free and a coding router tuned for "cost per solved task"; "15% of measured savings" has no buyer; demo is a replay of 300 pre-run prompts and depends on benchmark choice; cache toggle repeats Verda's own marketing; zero top-40 value.
- Evidence: openrouter.ai/docs/model-routing (2026-11-11: weighs rating against live prices, cache status, benchmark performance; "no additional fee"); openrouter.ai/docs/guides/routing/routers (2026-11-18: Auto Code "pass rate, speed, and cost per solved task"); verda.com/blog/verda-inference-in-preview (2026-11-04: 92% input from cache, ~99% reuse); per-request cached_tokens field unconfirmed; secrets/.env has no Verda key and keys-status.md shows Verda unclaimed; inference.verda.com 401 without key; Skeptic 3 estimate 1.5-2.5x; Kimi 60 RPM Tier 1 forces paced replay.
- Fix: fold into main-track build as inference layer on Verda (Verda CPU instance CPU.4V.16G hosts agent + CREEM webhook receiver; Kimi reasoning_effort low plans, deepseek-4-1-flash-1017 bulk-extracts Keenable pages; stable prefix, fixed tool order, full assistant message incl. reasoning_content). First 15 min: check usage.prompt_tokens_details.cached_tokens per request, else Anthropic-compatible cache_read_input_tokens, else Console > Usage. Process log from minute 1 with cost per task, cached-token share, p95, one timestamp-bust before/after; list and promo prices; credit OpenRouter Auto Router as prior art.

### Probe — data_ready partly
Sources checked:
- Verda docs index: model IDs kimi-k3-1-pro, deepseek-4-1-flash-1017, glm-5-4; caching automatic, up to 2 h; preview, SLAs undefined.
- Verda rate limits: Tier 1 Kimi 60 / Flash 100 / GLM 80 RPM, 3M TPM each; Tier 2 150/300/150; upgrades ~1 business day; x-ratelimit-* headers.
- Verda OpenAI-compat vs Anthropic-compat docs: cached-token field documented only on /v1/messages (cache_read_input_tokens); chat/completions reporting unconfirmed.
- Model pages: GLM 5.4 reasoning always high (poor mid-tier); Kimi default max effort; Flash default none; efforts none/low/high/max for Kimi and Flash.
- verda.com/pricing per 1M tokens: Kimi $2.00 in / $0.20 cache / $10.00 out; Flash promo $0.075/$0.003/$0.30 (list $0.30/$0.012/$1.20); GLM promo $0.98/$0.182/$3.08 (list $1.40/$0.26/$4.40); Flash is 6.7x cheaper input and 8.3x output at list (~27x/33x at promo); marketing pages show stale -50% vs live -75%.
- inference.verda.com/v1/models over IPv4: 401 invalid_api_key.
- HF datasets-server: gsm8k test rows and TIGER-Lab/MMLU-Pro (12,102 rows) available keyless.
Not verified (needs key/funded project): cached-token field on chat/completions; difficulty-probe separation; console actions (enable models, $1 minimum, ARCTIC-EXPRESS-2026 coupon, Tier 2). Honest saving 1.5-2.5x at list; 3-5x depends on promo.
Hour-1 test plan:
1. (~10 min) same 3-5k-token prefix twice, 10 s apart, to /v1/chat/completions on kimi-k3-1-pro then deepseek-4-1-flash-1017 (reasoning low/none, max_tokens ~512); dump only usage keys/counts; if absent repeat via /v1/messages; else A/B on console balance deltas.
2. (~20 min) 100 GSM8K and MMLU-Pro rows through Flash (none, low) and Kimi (low) with stream usage; log accuracy, tokens, list-price cost, p95; check Flash accuracy on easy half, whether a confidence/agreement probe separates right from wrong, cost ratio >= 2x; if < 1.5x or probe coin flip drop router headline.
3. (~10 min) read x-ratelimit-* headers to confirm Tier 1 (reconcile Flash 60 vs 100 RPM); file Tier 2 request; 20-turn loop with stable prefix and reasoning_content echo then flip a timestamp into the system prompt to watch cached share collapse; confirm Verda CPU box reaches inference.verda.com. Decide by 10:30 whether Cascade is worth 1-2 people.
