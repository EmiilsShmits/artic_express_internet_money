> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Callproof: build-ready plan (combo-verda, 3 Dec 2026)
Inputs: 13-twists #15, 14-round5, 16-finalists-attack §8, 15a, 15b, digest. New probe at plan time (Keenable search + live fetch, 3 Dec): rival fixed fares for the **Hämeenlinna ↔ Helsinki-Vantaa** route are published. Prices below were seen on 3 Dec. Re-check them at 09:30.

## 1. Refined pitch
**"Callproof is a drop-in LLM endpoint for voice agents: before the agent says a price comparison out loud, it reads the rival's live price page, drops any claim that fails, and texts the caller a receipt. Each check is paid from a CREEM wallet that sits inside the voice turn."**

| Changed | Why (skeptic flaw in 16 §8) |
|---|---|
| Headline is now "every comparison cites the rival's own page as of 3 s ago" (was "agent stops itself lying") | Mirror and Director-AI already gate claims against your **own** knowledge base. We gate against the **rival's live page** |
| Demo merchant is Wael's real Hämeenlinna firm on the HML↔HEL airport route (was Helsinki rank fares) | Wael does not run in Helsinki. On HML↔HEL, metered local taxis compete with fixed-price transfer sites that publish their fares |
| The prune happens naturally: the template line "cheapest way to the airport" fails against a real €160 page, and "fixed price" fails against our own metered tariff page | Before, the prune was seeded. Now nothing is edited and every page is real |
| The CREEM wallet sits inside the turn: balance decides the evidence tier, each branch is one idempotent debit, 422 gives an audible fallback, the ledger is the product's audit log, top-up is a real checkout | Before, CREEM only counted checks |
| Buyer is now voice-agent platforms plus merchants. Product = one `base_url` swap | Before, the buyer was too thin (one taxi firm) |
| Numbers are compared in code from a typed fare table. Flash only extracts. Kimi is never in the turn | Avoids LLM verdict errors and the latency risk |
| Time Machine and SELECT are cut to stretch goals | Both returned 401 keyless and were decorative |
| Inbound only, AI disclosure on every call, Software & SaaS category | CREEM rules: telemarketing is PROHIBITED, advertising is RESTRICTED |

## 2. User, pain, buyer, pricing
| Item | Answer |
|---|---|
| User | A small service business running an AI phone agent. Reference merchant: Wael's taxi firm (Hämeenlinna, consenting) |
| Pain | "Why you and not X?" is the best closing line, but under Dir. 2006/114 Art. 4(c) a comparison must be objective and verifiable, and the business is liable for what its bot says (Moffatt v Air Canada). Today they either ban comparisons or take the risk |
| Buyer | (a) The merchant, self-serve. (b) Voice-agent platforms (PropelAI = design partner) that point their custom-LLM URL at us |
| Unit cost per live check | Keenable fetch ~$0.004 (+ prompt cost; read `usage.cost`) + Verda Flash ~1.5k in / 150 out tokens (measured) + CREEM debit (free API). Target ≤ €0.01 |
| Starter pack | €19 = 200 proof credits (€0.095/check). Live check = 1 credit. Cache hit (< 6 h) = 0 credits, shown on the receipt |
| Merchant plan | €49/mo = 600 credits + 25 watched rival pages + monthly comparison ledger export (built from CREEM entries) |
| Platform tier | €300 = 10k credits (€0.03/check), one wallet per merchant under the platform's CREEM customer |
| Sizing (honest) | Taxi firm: ~300 AI calls/mo × 25 % comparative × 2 checks = 150 checks, fits €49. Platform with 200 merchants = ~30k checks ≈ €900/mo. A wedge, not a unicorn; next verticals are movers, cleaners, insurance brokers |
| Gross margin | 80-95 % at pack price. Shown live per call on the dashboard |

## 3. Demo story (90 s, one user: the taxi merchant's agent; one task: answer "why you, not a fixed-price transfer?" honestly)
| t (s) | Beat | Live / prepared |
|---|---|---|
| 0-10 | Olaf: "Voice agents close with comparisons. One stale 'we're cheaper' is misleading advertising, and you are liable." | prepared words |
| 10-18 | Dashboard: merchant wallet shows 200 credits. Ledger row "+200, checkout ch_…" from the test checkout paid at 10:15 | PREPARED (real test checkout, shown in the ledger) |
| 18-50 | Judge on speakerphone calls the number. Agent: AI + recording disclosure. Judge: "Two of us from Hämeenlinna to the airport Friday morning. Why you and not a fixed-price transfer?" Agent filler: "Let me check their published prices live." | **LIVE** |
| 22-28 | Screen: 3 branches fork. (1) `cheaper_than(FLF)`: flf.fi fetched as_of hh:mm:ss shows €253 sedan 1-3 pax, our band is €189-211, so it **holds** (direction condition shown). (2) `cheapest_overall`: zonetransfers.com live shows from €160, so it greys out (**pruned**). (3) `fixed_price`: our own tariff page shows a meter, so it is **pruned** and restated as an estimate. Waterfall bar shows ~1.8 s | **LIVE** fetches, real pages |
| 30-50 | Agent says: "It's metered, about €190-210 for the 98 km. FLF's published fixed sedan fare is €253, checked a few seconds ago. I won't say we're the cheapest: one booking site lists from €160." | **LIVE** |
| 50-62 | Judge's phone buzzes (judge consented): receipt with 3 lines, URL, as_of, Keenable cost, CREEM `cct_` id, SHA-256. Dashboard ticker drops by 2 (own page was a cache hit = 0) | **LIVE** (QR fallback) |
| 62-78 | Wallet beat: switch the merchant to its real zero-balance wallet "trial" and repeat the question. CREEM returns 422, and the agent says "I can't compare live right now; our metered estimate is about €200." A "Top up" link opens the CREEM checkout | **LIVE** 422, wallet labelled "empty trial wallet" |
| 78-90 | "This call cost us €0.009 and was billed €0.19. Every comparison has a URL and a timestamp. Change one URL in your voice platform." | live numbers from meter |
Backup: a full recorded call from 16:10, labelled "recorded 16:10" on screen. Never edit a rival page, and never fake a branch.

## 4. Architecture and stack
```mermaid
flowchart LR
  C((Caller phone)) --> VP[Voice platform: telephony + STT + TTS]
  VP -- "custom LLM, OpenAI-compatible, streamed" --> T[Turn engine: FastAPI on Verda CPU box]
  T -- "intent JSON, streamed" --> F[Verda Inference: deepseek Flash]
  T -- "fetch + prompt, max_age_hours 0, 1.6 s timeout" --> K[Keenable gateway + 6 h cache]
  T -- "balance / debit / void credit / meter ingest" --> CR[CREEM test API]
  CR -- "signed webhook checkout.completed" --> T
  T --> DB[(SQLite: fare table, fetch log, receipts)]
  T -- SSE --> W[Next.js dashboard + receipt page, Vercel]
  T --> S[SMS / receipt link]
  T -. "after call" .-> KI[Verda Kimi low: receipt audit + ledger summary]
```
| Layer | Choice |
|---|---|
| Turn engine | FastAPI + httpx async + SQLite on Verda CPU.4V.16G. HTTPS via cloudflared or Caddy. Also hosts the CREEM webhook receiver and the Keenable gateway (single key, token bucket ≤ 8 rps) |
| Endpoints | `POST /v1/chat/completions` (custom LLM, SSE), `GET /events` (dashboard SSE), `POST /webhooks/creem` (HMAC verify), `GET /r/{receipt_id}`, `POST /wallet/{merchant}/topup-link`, `GET /ledger/{merchant}` |
| Turn algorithm | 1) stream the filler line within 300 ms. 2) Flash extracts `{route, direction, pax, when, rivals_named}`. 3) Claim templates × rivals = branches. 4) Read balance once per call; pick a tier per branch (cache < 6 h = 0 cr, live = 1 cr, none if over the per-call cap). 5) Per branch, in parallel: debit `call_id:claim_id`, then fetch with prompt (502 → indexed copy marked stale → claim only with its date; timeout → drop, and void the debit with credit `call_id:claim_id:void`). 6) Compare in code: holds only if our upper bound < rival lower bound, with the same pax/class/weekday (direction mismatch is spoken as a condition). 7) Fixed template sentence per surviving claim. 8) Hash the receipt and send SMS |
| Web | Next.js on Vercel: claim tree, latency waterfall, wallet ticker, margin per call, receipt page |
| Voice | Wael's existing platform that supports a custom-LLM URL and phone numbers (decide at 10:15). Fallback: browser mic page (Web Speech API) hitting the same endpoint |

## 5. CREEM (each call proven in 15a unless marked)
| Call | Proven | Load-bearing role |
|---|---|---|
| `POST /v1/products` upsert by `external_id`, `?dry_run=true` | yes (2a-2d) | Catalog as code at boot: Pack €19, Plan €49, Platform €300. `description` is required |
| `POST /v1/customers` | yes (4a) | One customer per merchant (or per platform) |
| `POST /v1/customer-credits/accounts` | yes (4b, 409 on duplicate name) | One wallet per merchant. A 409 name conflict is our "one wallet" guard |
| `GET .../balance` | yes (4f, string) | Read once per call and **decides the evidence tier** (live vs cached vs no comparison) |
| `POST .../debit` with `idempotency_key=call_id:claim_id` | yes (4d/4e, 10-parallel race-safe) | One debit per branch before speech. A voice platform retry cannot double-bill |
| 422 `insufficient_balance` | yes (4g) | Audible fallback to non-comparative speech, plus a top-up link |
| `POST .../credit` `call_id:claim_id:void` | yes (4c, 4j) | Voids the debit when a branch timed out before evidence ("pay only for checks that ran") |
| `GET .../entries`, `GET accounts?customer_id=` | yes (4l) | The ledger **is** the comparison audit log that the €49 plan exports. Every receipt line carries its `cct_` id |
| `POST /v1/meters` + `/v1/events/ingest` (`event_id` = branch id), `GET /consumed?customer_id=` | yes (5a-5f) | Counts `keenable_cost_micro` and `verda_tokens`, which feed the margin panel |
| `POST /v1/checkouts` → `checkout_url`, `GET /v1/checkouts?checkout_id=` | yes (3a/3b) | Top-up link (spoken and on screen) |
| Paying the checkout + `checkout.completed` webhook | **not yet**: human pays once at 10:15 | Seam A: a product with the customerCredits feature auto-funds, then `GET accounts?customer_id=` shows which `cca_` got funded. Seam B (default): plain product, and the webhook credits our `cca_` with `idempotency_key=checkout_id`. Never both |
| `POST /v1/discounts` | yes (6a) | Stretch only: platform onboarding code |

## 6. Keenable (proven in 15b / 16 lat.py / plan-time probe)
| Call | Evidence | Use |
|---|---|---|
| `POST /v1/fetch` + `prompt`, `max_age_hours:0` | live fetch 0.4-1.5 s, with prompt ~1.5-1.8 s (meneva, taksihelsinki). zonetransfers.com live with prompt OK today. Pricing pages need a prompt (15b) | In-turn rival and own-tariff read. Prompt: "fixed price EUR by vehicle class, pax, direction, conditions" |
| `max_age_hours:-1` / indexed fetch ~0.3 s | 15b | Fallback when live fails (502 target_unreachable seen on metrotaksi). Marked stale and spoken with its date |
| `POST /v1/search` (~0.3 s p50) | 15b | Build-time: find rival pages per route (flf.fi, zonetransfers, helsinkiairport.taxi, uptransfers). Also in-turn when the caller names an unknown rival |
| Error `page_not_found` | seen today (flf.fi reverse-direction URL) | Branch dropped as "no published fare", never guessed |
| Monitors + `POST /v1/monitors/{id}/trigger` | docs only, untested | Stretch: keep the cache warm. Fallback: a cron on the Verda box re-fetches the 6 rival pages every 30 min |
| Time Machine / SELECT | **401 keyless**, needs key + org flag | Stretch only. SELECT fallback = search + fetch-with-prompt build script → typed fare table. Time Machine fallback = our own fetch-hash log as version history + Wayback CDX prefetched offline (never in the demo path) |
Rule: with the key, log `acquired_at` and `usage.cost` per fetch (keyless lacks both). Without Keenable the agent cannot compare at all.

## 7. Verda bounty add-on (make latency/cost inside the turn the story)
| Add | Time | Worth it? |
|---|---|---|
| Turn engine + webhook + gateway on a Verda CPU box (every call turn runs there) | 45 min (Emīls) | Yes. Needed anyway |
| Flash in the turn: streamed structured extraction, stable prefix for cache discount, `max_tokens` ≥ 4k | 1 h | Yes. It is the core |
| Kimi (`reasoning_effort` low) after the call: receipt audit + ledger summary | 30 min | Yes. Shows choosing a model per task by cost |
| Bench: Flash vs GLM vs Kimi-low on 50 labelled turns: extraction accuracy, TTFT p50/p95, € per 1k turns, cache-hit rate. Choose the model from the data | 1.5 h (Emīls eval) | Yes. This is what Verda judges reward |
| Per-turn latency waterfall on the dashboard (STT end → Flash → fetch ∥ debit → compare → TTS) | in web work | Yes |
| Process log `docs/verda-log.md` from 09:30 + Discord summary | 20 min | Mandatory |
| Serverless Whisper STT on Verda GPU | 2-3 h | No. Ask at 15:00 only |
Net extra over the main track: ~2 h. Not a top-40 factor, so capped there.

## 8. Work split (event repo folders)
| Person | Owns | Delivers |
|---|---|---|
| Marcus | `api/turn/`, `api/claims/` | Anytime turn scheduler (deadline, parallel branches, cancel, void), typed fare table + deterministic comparator, pytest on 20 cases |
| Emīls | `infra/`, `api/integrations/` (keenable, verda), `eval/`, `docs/verda-log.md` | Verda box + HTTPS by 11:00, gateway/cache, Flash client, 50-turn bench, deploy owner, technical Q&A |
| Wael | `voice/`, `api/billing/` (catalog, wallet policy, webhook) | Voice platform hookup + number + SMS, CREEM seam test, prompts/templates, the real merchant tariff, business slide |
| Olaf | `web/`, `pitch/`, `video/` | Dashboard (tree, waterfall, ticker, receipt page), pitch, 2-min video, demo rehearsal |

## 9. Hour plan
| Time | Marcus | Emīls | Wael | Olaf |
|---|---|---|---|---|
| 09:30-10:30 | comparator + fare schema | keys, fetch gate, Verda TTFT | voice hookup, CREEM seam | Next.js skeleton on Vercel, log screenshots |
| 10:30-11:00 | scheduler skeleton | Verda box + HTTPS live | **CREEM workshop** | SSE wiring |
| 11:00 | **DEPLOYED**: echo turn via phone → Verda box → dashboard | | | |
| 11:00-13:00 (lunch in shifts) | branches + void | gateway, cache; **Keenable workshop 11:30** | templates, SMS | tree + ticker |
| 13:00-15:00 | end-to-end call path | bench (50 turns) | wallet tiers, 422 path, top-up | receipt page, waterfall |
| 15:00-16:30 | hardening, timeouts | **Verda workshop 15:00**, log | rehearse 10 calls, record call 16:10 | pitch draft |
| **16:30** | **FEATURE FREEZE** | | | |
| 16:30-17:30 | bugfix only | README + credits | dinner shift | **video** (with Wael's voice) |
| 17:30-18:00 | | repo public check | Discord Verda summary | upload YouTube, submit 17:45 |

## 10. Hour-1 de-risk (09:30-10:30)
| # | Check (owner) | Pass | Kill / pivot |
|---|---|---|---|
| 1 | Human: Keenable key + ARCTIC27, Verda account + coupon + Enable models + inference key + Tier-2 request (Emīls, 15 min) | keys work | Keyless Keenable stays the fallback (1k/h/IP) |
| 2 | Live fetch + prompt ×3 on the own tariff page, flf.fi, zonetransfers, helsinkiairport.taxi, uptransfers (Emīls) | ≥ 4/5 extract the right fare, p95 ≤ 2.0 s | p95 > 2.5 s: cache-first, live on 1 branch. < 3 pages extract: switch to the Helsinki fixed fares (Menevä 42 vs Taksi Helsinki 38.05) as a labelled demo merchant |
| 3 | Wael confirms the firm runs airport trips and that the 6.90 + 1.09/min + 1.19/km tariff is current | yes | Use the labelled demo merchant (as in #2) |
| 4 | Custom-LLM URL on the voice platform speaks a streamed reply from our tunnel (Wael) | heard on a real call by 10:15 | Browser mic page + recorded phone call as backup |
| 5 | Verda Flash streamed JSON extraction, 10 utterances: TTFT p95, accuracy (Emīls) | p95 TTFT ≤ 0.8 s, ≥ 9/10 correct | GLM. If still slow: regex grammar in turn, Verda only as host + Kimi off-turn (the bounty gets weaker; say so) |
| 6 | Human pays one test checkout (4111…) in the browser (Wael) | webhook received; seam A or B decided | No webhook: credit on `GET /v1/checkouts` status poll |
| Gate 10:30 | #2 and #4 both failing → drop Callproof for the next finalist | | |

## 11. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Turn exceeds budget | Filler first; 1.6 s per-branch timeout; drop the claim, never guess; cache-first with 6 h freshness |
| LLM misreads fare conditions | Code compares typed fields (route, direction, pax, class, weekday); Flash only extracts; mismatched conditions are spoken or the claim is dropped |
| Double credit | Exactly one seam (A or B), decided at 10:15, tested twice with the same `checkout_id` |
| Venue wifi / phone audio noise | Wired laptop + hotspot; judge on speakerphone in a quiet corner; recorded backup |
| Rival page changes or 404 at 18:15 | That is the product: the branch drops live and we show it. Re-run the fare table at 17:30 |
| Judge says "exists" (Mirror, Director-AI) | "They gate against your own KB; we gate against the rival's live page, bill per check, and hand the caller a receipt" |
| Policy (advertising RESTRICTED, telemarketing PROHIBITED) | Inbound only; "claim-verification software for voice agents"; prices and facts only, no adjectives about rivals; names, no logos |
| Consent/data | SMS only to a judge who agrees on the spot; transcripts on Verda (EU), not stored past 24 h |
| Rate limits | Keenable 10 rps per org, gateway at 8 rps; Verda Tier 1 Flash 100 RPM is enough for demo |

## 12. 90-second pitch (~200 words, spoken over the live demo)
"Voice agents now answer the phone for small businesses, and the line that closes a sale is a comparison: 'we're cheaper than them.' In the EU, a comparison has to be objective and verifiable, and the business answers for what its bot says. So most owners just ban comparisons.

This is a real taxi firm in Hämeenlinna. You're calling it. *[live call]* While you wait one second, Callproof splits the agent's answer into claims and reads each rival's own price page live through Keenable. 'Cheaper than FLF' holds: their page says €253, ours is about €200. 'Cheapest overall' just went grey, because a booking site lists €160. 'Fixed price' is gone too: our own tariff is metered. So the agent only said what it could prove, and your phone has the receipt: URL, timestamp, hash.

Every check is one CREEM credit debited inside the turn. An empty wallet means no comparisons, and you heard that. The ledger is the audit log. The models run on Verda in the EU: this call cost us under one cent, and we bill nineteen.

For platforms it's one URL change. Wael runs a voice-agent company and this taxi firm; he is our first customer."

## 13. Likely judge questions
| Q | Short answer |
|---|---|
| Mirror / Director-AI already do this? | They check against your own knowledge base. We check against the rival's live page, inside the turn, and bill per check with a receipt |
| Why not a curated, legally reviewed table? | We have one. It is the baseline. A live fetch can only remove a claim, never add one |
| Why would anyone pay €0.095 per check? | One misleading comparison is a regulator complaint. €49/mo covers a small firm. Platforms pay €0.03 |
| Isn't the prune staged? | No page was edited. €160 and €253 are on the rivals' sites right now. Open the receipt link |
| What if the page is slow or down? | Indexed copy spoken with its date, or the claim is dropped. Never guessed. The debit is voided |
| Why does CREEM matter, beyond billing? | Balance picks the evidence tier, the 422 changes speech, idempotent debits survive voice retries, and the ledger is the compliance log |

## 14. 2-minute video shot list
| # | s | Shot |
|---|---|---|
| 1 | 0-10 | Olaf on camera: the problem line plus the Air Canada headline |
| 2 | 10-20 | Dashboard: merchant, wallet 200, catalog products in the CREEM test store |
| 3 | 20-65 | Screen + phone audio: full call, claim tree forks, two branches grey, waterfall ~1.8 s |
| 4 | 65-75 | Phone close-up: SMS receipt, then the receipt page with URLs, as_of, `cct_` ids, hash |
| 5 | 75-88 | Empty-wallet call: 422 → fallback sentence → top-up checkout paid with the test card → balance back |
| 6 | 88-103 | Verda panel: model bench table, cost per turn, cache-hit rate. Keenable cost per call |
| 7 | 103-113 | Architecture diagram, "change one URL" |
| 8 | 113-120 | Team + "Wael's firm is customer #1" + repo URL |
