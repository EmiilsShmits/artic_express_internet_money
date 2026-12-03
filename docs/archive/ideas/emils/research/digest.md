> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Decision digest: Arctic Express Ground Hack (3 Dec 2026)
Built from research/00-10 + brief/hackathon-brief.md. Cite = file name. "(?)" = unverified. Team: Emils (ML/Py), Marcus (C++/robotics), Wael (agents/MCP/sales), Olaf (story/video/3D); Wael+Olaf 3rd at Junction (Metra).

## 1. Hard rules and judging per bucket
| Bucket | Rule / scoring | Source |
|---|---|---|
| Main (only one counting for top 40) | Must use BOTH CREEM and Keenable. 5 x 20 pts: technical execution (works, solid code), CREEM+Keenable integration (both central), business logic (would someone pay, pricing sense), creativity, demo (does it run). Traction earns nothing | brief |
| Main prizes | Anthropic credits $2k/$1.5k/$1k; Keenable adds +$10k credits to winner | brief, 02 |
| Submission 18:00 | 2-min YouTube demo (screen recording ok), short description, PUBLIC repo, no prior commits, credit OSS/APIs/models, no data without consent | brief |
| Pitch | Round 1 ~7 rooms x 8 teams: 3 min = demo 1:30 + Q&A 1:30; top 2/room -> 14 finalists, 3 min + 1 min Q, on stage 20:00. Round-1 start time conflicts (18:15 vs 19:30): ask organizers | brief |
| Boat bounty (NOT top-40) | Judged ONLY on technical novelty: 50% depth / pushing the limit (measured gain vs real baseline), 50% explanation + live demo. Judge: Kirill (CTO). $10k/5k/2.5k boat credits. Needs `make bench` style reproducible baseline | 03, 00 |
| Verda bounty (NOT top-40) | Verda service must be load-bearing (runs the solution) + documented process log (idea -> prototype, why each product), summary link in Discord. No published weights. EUR10k/5k/2.5k | 04, 08 |
| Dependencies | Boat/Verda are optional extras on top; do not let them eat main-track time | brief, 03, 04 |

## 2. CREEM
**Basics**: Merchant of Record, 3.9% + 40c, 190+ countries, USD/EUR. Test base `https://test-api.creem.io`, key `creem_test_`, header `x-api-key`. Full OpenAPI, CLI, hosted MCP (27 tools, OAuth, 120 calls/min), npm MCP, SKILL.md v0.3.0 (tell agent to read first). No Python SDK found: use REST. Homebrew broken on our Macs: use npx/curl (01).

**Proven / documented headless (no browser)**
- Keyless sandbox: `POST /v1/sandboxes` returns key + storeId + claimToken, 7-day expiry, custom User-Agent or 403 (01, 07).
- Product upsert by `external_id`, `?dry_run=true`, `POST /v1/catalog/validate` ("catalog as code") (01).
- Create checkout link, poll `GET /v1/checkouts?checkout_id=` (01).
- Webhook create + HMAC-SHA256 verify (`creem-signature`); `creem listen --forward-to` for local dev (01, 07).
- Customers, customer-credits accounts, credit/debit/balance with `idempotency_key`; overdraw = `422 insufficient_balance` (our 402 hook). Best fully-headless core loop (07).
- Meters + `POST /v1/events/ingest` (<=100 events, idempotent by `event_id`) (01, 07). Discounts, refunds, stats (01).

**Needs a browser (or must be tested live)**
- NO "pay"/"simulate payment" API/CLI/MCP exists. Only route: open `checkout_url`, pay with 4111 1111 1111 1111 (any future expiry/CVV). Try Playwright on hosted page or embedded checkout in 15-30 min; anti-bot unknown. Fallback: human pays once, all else API (07).
- Meter settlement needs a LIVE subscription (browser-paid recurring product); settles as prepaid credit debits, not invoices; sandbox behaviour unproven. For demo: debit credits ourselves per request, meter as parallel counter (07).
- Card-on-file `POST /v1/customers/{id}/charge`: needs support enablement + prior browser card payment + one-time product with `top_ups_enabled`; sandbox unknown. Auto top-up threshold: same gate. Prepaid-usage auto-refill consent: no API (07).
- Licenses activate/validate (`{key, instance_name}`) need a paid checkout; splits need real recipient stores (field is `amount`, not `share`) (07).
- Agentic Marketplace (agent buys alone, `creem_agent_` key, `seller_access` webhook): invite-only, live API only, needs real human card. NOT sandbox-usable; narrative only. Agentic Payment Terms (17 Nov) = buyer consent text, not an API (07).

**Best primitives for a 1-day build** (01 s8, 07): sandbox self-provision; catalog-as-code tiers; checkout link; signed idempotent webhook; product with `customerCredits` feature (auto-grants on checkout; do NOT also credit in webhook = double credit); credits debit per request with `idempotency_key`=request id; meter ingest; discount code.

**Policy prohibitions (10)**: Sell digital goods/SaaS/data reports only. PROHIBITED: physical goods, pharmacy/nutraceutical products, marketplaces / third-party payouts / cashback / referral payouts, scraped lead lists and people-search/background checks, regulated services (lending, medical, licensed), gambling, crypto, resale/grey-market keys, credits spendable outside own product. RESTRICTED (needs track record): services/consulting, job boards, advertising, B2B lead-gen/enrichment, API resellers, "generative AI" (Moderation API mandatory only for image/video). Moves: one store per site; never operate one Lab store selling for others (each customer claims own sandbox at creem.io/claim); do not label store "pharmacy/marketplace/booking/consulting"; sell cited data/report/software, never the regulated thing or resale. Live payments need custom domain; test mode fine for judging.

**Unpublished**: API rate limits, webhook endpoint count. Webhook must 2xx within 15 s, retries 30s/5m/30m/6h, dedupe (01, 09). Ask CREEM at 10:30 workshop: card-on-file enablement, headless checkout, marketplace test mode, customerCredits auto-account, rate limits (07 s9).

## 3. Keenable
| Item | Fact | Source |
|---|---|---|
| Perk | Promo `ARCTIC27` = $300 credit (75k calls at $4/1k), until 6 Dec 23:59 Helsinki; redeem app.keenable.ai -> Billing -> Promo code (human step). Contact George | 02, 08 |
| Search / fetch | `POST /v1/search`, `/v1/fetch` (keyed; fetch up to 20 URLs/call, each page billed). Sub-second. Params `published_after`, `site`, `objective`, `max_age_hours:0` for live. SDKs npm/pip `keenable` | 02 |
| Limits | Key: 10 rps per ORG (all keys share), 25 only after $1k top-ups; 100k free req/mo then $4/1k. Keyless: 10 rps + 1k/hr per IP (shared venue wifi; use a key). 402 = out of credits (do not retry), 429 honor Retry-After | 02, 09 |
| SELECT (SQL over web, DuckDB: WEB_SEARCH, WEB_FETCH, SEM_EXTRACT(+evidence), SEM_MATCH) | $0.10/query. MCP ONLY with API key (`https://select.keenable.ai/mcp`, `X-API-Key`, Streamable HTTP); no REST with key; REST only via x402 ($0.10 USDC Base, needs funded wallet). Seconds-to-minutes per query; 600 s client timeout; big tables return samples + result_set_id (30-day retention, re-query in seconds); 429 if too many concurrent (plan 1-3). Credits may not cover SELECT (?): check `GET /v1/billing` delta | 02, 08 |
| Time Machine | Early Access, REST only (`/v1/time-machine/{search,fetch,versions}`, `as_of` RFC3339), API key, NO SDK/CLI/MCP. 403 `time_machine_not_enabled` until org flagged: fire one call, email support@keenable.ai with request_id + ping George NOW. Versions listing free; search/fetch $4/1k. History depth per page unknown; small SaaS pricing pages may have few/no captures. Fallback: Wayback CDX (keyless; JS pages snapshot empty) or Monitors | 02, 08 |
| Monitors | Free, 100 active max, page-type diff via `/versions`, only sees pages after creation | 02, 09 |
| x402 | $0.01/call, 50 rps/wallet, no account | 02, 09 |
| Their 3 hackathon ideas | NOT published anywhere; ask at 11:30 workshop. Implied: market mapping, pricing/competitor watch, lead enrichment, deep research, historical diff | 02, 08 |

**What impresses Keenable**: use differentiators (SELECT + Time Machine + Monitors, not just `search_web_pages`); many cheap precise queries ("kitchen sink" thesis) with call count/cost shown on screen; every number linked to URL + `acquired_at`/`as_of` (receipts); visible freshness params; cost-per-task from `usage.cost` feeding CREEM margin math; search must drive the output so product visibly degrades without it (02, 05).
**Design rule**: never call SELECT in demo request path: pre-run, cache by result_set_id, render cached; live interactions use search/fetch. One shared gateway holds the single Keenable key (09).

## 4. Verda and Boat
**Verda (04, 09)**
- Fastest load-bearing: Inference API (OpenAI-compatible `https://inference.verda.com/v1`, ~10-30 min). Models: `kimi-k3-1-pro` ($2/$0.20/$10 per 1M, tool-call verifier 100, default reasoning max: set `reasoning_effort` low), `glm-5-4`, `deepseek-4-1-flash-1017` (cheap, promo -75%, budget at LIST). Router: Kimi plans, Flash bulk.
- Add CPU instance (CPU.4V.16G $0.048/h, ssh root@public IPv4) hosting backend + always-on CREEM webhook receiver. HTTPS is DIY (Caddy + domain or cloudflared tunnel; URL changes on restart). Run ufw.
- Setup: console.verda.com account, create project first, redeem `ARCTIC-EXPRESS-2026` (EUR500; each teammate redeems own after joining; may demand a card = human only), click Enable on model page (else 403 `subscription_required`), need >= $1, create inference key (separate from client id/secret).
- LIMITS: Tier 1 = Kimi 60 RPM, Flash 100 RPM, GLM 80 RPM (3M TPM). That caps ~5-6 busy agents. Request Tier 2+ in console TODAY (about one business day) and ask Noel/Elias at 15:00 for same-day. Tier is per account.
- Gotchas: reasoning eats `max_tokens` leaving empty content (set >= 4-8k); non-stream timeout 60 s, stream up to 20 min; resend full assistant message incl. `reasoning_content` + `tool_calls` in multi-turn; `n` must be 1; no embeddings/fine-tuning/batch (404); `stream_options.include_usage`; keep prefix stable for ~10x cache discount. GPU hours burn fast (H100 $5.51/h). Serverless containers cold start tens of seconds to minutes.
- Judges want: real API use (tool calling, streaming, cache-aware, model-per-task by cost), measured tokens/cost/latency, deployed on Verda infra not localhost, process log from minute 1 (screenshots, rationale).

**Boat (03, 09)**
- Full Ubuntu 24.04 VM, root, Docker, `/dev/kvm` everywhere (nested Firecracker/QEMU), Ryzen 9950X/9700X AVX-512, no GPU, vCPUs shared with neighbours. Sizes $0.018-0.200/h; per-second billing. Python SDK `pip install boat-sdk` is SYNCHRONOUS (use to_thread); `boat run --from <snap> --push . -- cmd`; `Idempotency-Key` on create/fork.
- Snapshots are DISK-ONLY (no memory/process fork); fork of running VM uses last 1-min snapshot (stop or `boat snapshot` first). Startup "a few seconds" (no number: measure fork/start latency, candidate headline).
- THE wall is starts/min, never queued: trial 2 VMs/5 per min (no saved snaps); $20: 100 VMs/12 per min; $100: 300/30; $500: 1,000/65 (3x paid overage then 429). Ask Kirill for $100+/$500 tier and xlarge. Workshop 14:00.
- Benchmark hygiene: baseline + contender on SAME VM, interleaved, >=5 runs, median/min/stdev, `taskset`, record `lscpu` host; memory-bound decode is noisiest, compute-bound steadier; ship `make bench`.
- Candidates ranked (03): 1 no-ggml AVX-512 inference engine on small model vs llama.cpp (Marcus, high risk: tokenizer/GGUF eat 3 h; honest goal parity-1.3x on one quant+model); 2 fuzzing swarm with smart seed sync (best demo/risk); 3 cube-and-conquer SAT fleet; 4 VM-per-actor simulation (Marcus home turf, scope risk); 5 no-libc io_uring server / unikernel density. Bounty-only, splits the team: only if main track naturally runs on fleet.
- Boat reachability (09): `api.keenable.ai` and `inference.verda.com` are IPv4-only; some boat VMs have no public IPv4. First test `curl -4` from a VM; if fails, route via Verda box gateway. `--public` URL needed for webhooks; stopped VMs miss CREEM deliveries (use one always-on receiver).

**Combo patterns where Boat/Verda is load-bearing (09 s5)**: #4 agent loop on Kimi + Keenable tools + CREEM per-task billing (strongest main-track fit, simplest; ~6 tasks/min at Tier 1); #3 Verda Flash bulk extraction of Keenable pages priced per 1k pages (price >= $10/1k since Keenable $4/1k pages dominates cost); #5 control plane on Verda CPU + boat workers (build #4 first, fleet as stretch); #1 per-customer isolated agent VM on `subscription.active` (demo 3-5 tenants, do not claim 300). Rule: search at the edge, work in the fleet.

## 5. Judges and what they reward (00, 05)
| Judge(s) | Rewards |
|---|---|
| Vyacheslav Koliyanov (CREEM CTO), Martins Jurkans (CREEM ops) | Billing correctness, reliability, "billing should take a prompt", outcome-based billing for AI era; agent self-provisioning via `/v1/sandboxes` with zero human steps then claim link; catalog-as-code idempotency; signature-verified idempotent webhooks; race-safe credit debits with `idempotency_key`; a real end-to-end test checkout in demo; honest sandbox limits (01, 05) |
| Keenable (George Trushevskij, GTM; others none named) | Search drives the decision, visible evidence trail; SELECT/Time Machine/Monitors; swarm of small queries. Prior "Best Use of Keenable": temporal source retrieval + deterministic claim verification (SF Promises) (05) |
| Verda (Noel Matero, Elias Simojoki, Klaus Julin) | Real inference use, measured latency/cost, EU/zero-retention angle, clean deployed architecture (04, 05) |
| Natalie Chan (Project A) | Technical investor, 13x hackathon winner; likes regulated-industry moats, autonomous work, physical-world intelligence, supply chains; wants a "hard to copy" line (05) |
| David Pacak, Ines Masson (Transition Ventures) | AI x physical world; pure software SaaS scores weak; frame around physical workflow (supply chain, energy, construction, industrial, robotics) (05) |
| Dominik Diak (ex-Entrepreneur First) | Team quality, ambition, learning speed: say why this team (05) |
| Kirill Makarov (Boat CTO) | Technical novelty, measured baselines (00, 03) |
| Iterate / NS27 / Aaltoes | Evidence over claims; live and running; human approval on risky steps; working inside existing tools (05) |
| No public info | Chaplinska, Rosenthal, Fedchin, Pitko, Pavlovic, Backman: write for a mixed technical/VC room (05) |

## 6. Winning patterns from past hackathons (05)
- Agent completes a transaction inside human-set guardrails (limits, approval step, audit trail): Sentinel, AgentPay, midnightx402, Valio mandate-limited ordering.
- Each sponsor has a distinct job and judges can delete one and watch it break (Agentic GTM, Accord: Stripe Connect test-mode payouts + 231 passing tests).
- Visible evidence in demo: verification trail, test counts, benchmarks, real test-mode payment events. "How honestly the demo showed what worked" is explicitly scored (Brainbase). Mark mocks.
- Real task + real data end-to-end beats clever concept; "does it run".
- Novel framing plus physical-world anchor for VC judges; Junction winners iterated via short demos/interviews, not extra hours (05).
- Engage sponsors: bug reports, feedback, use beyond happy path (MariaDB Junction).
- Metra (our Junction 3rd): floor plans -> supplier order + CO2 via MCP = physical workflow + concrete output + quantified side metric + MCP; details unpublished, ask Wael/Olaf what lost to top 2 (05).
- Demo craft: 2-min video recorded by ~16:30: problem 10 s, live flow 80 s, CREEM+Keenable usage 20 s, why now/us 10 s; recorded fallback; one number; no unscripted login (05).

## 7. Market gaps and crowded areas (06, 10)
| Area | Status | Gap |
|---|---|---|
| Generic paid search/enrichment for agents (x402 Bazaar: 3k+ search endpoints at ~$0.007-0.01) | Extremely crowded, price war | None generic. Vertical, provenance-backed endpoint with metered credits wins; agents buy inputs, frequency beats price |
| Payments infra (Stripe MPP/ACP, Cloudflare Monetization Gateway, AWS x402, Nevermined) | Crowded, mostly stablecoin-first | CREEM = card rails + MoR VAT + prepaid credits ("x402 UX, card rails"); Stripe SPT card min $0.50 leaves sub-$0.50 gap. Real demand thin (~5c avg payment) |
| Pricing intel (Prisync etc., Visualping/Firecrawl change monitors, Kite.ai, pricing-finder skills) | Research/change-detection is commodity | Nobody closes loop: research -> recommended tiers -> live CREEM sandbox products -> test checkout proof, with cell-level citations and price history |
| "Add payments to my repo" agent | Very crowded (Stripe agent setup, CREEM's own SKILL.md and Lemon Squeezy migration doc) | Verifiable webhook test loop (duplicates, out-of-order, bad signature, refund) and LS->CREEM migration PR; weakest business story |
| Time hook | Lemon Squeezy shuts down 31 Mar 2027 (sign-ups closed 16 Nov); EU Machinery Regulation applies 20 Jan 2027; EU pharma package voted 25 Nov; AI Act Art. 50 on 2 Dec 2026 | Strong "why now" |
| AI pricing trend | Hybrid + credits default (33% hybrid, 21% credits); 9/10 buyers fear unpredictable bills; credit-per-dollar rates rarely published; outcome pricing narrow (~10%) | Output hybrid+credits with published exchange rate and rollover |
| Best-fit verticals (15 listed in 06) | Public-but-scattered, changes weekly, wrong answer costs money, small buyer with no analyst | CREEM-clean (10): 1 insurer tariff tracker (Emils), 5 reimbursement/price-list monitor, 7 dental-lab benchmark (Olaf), 12 AV rate cards, 14 Machinery Regulation readiness for robot builders (Marcus; hits Transition judges), 15 component price/lead-time benchmark. Risky: 3 (people-search edge), 9 booking, 10 resale, 11 job-board-like. 4/6 pharma only if pharmacy words stay out of store category |
| Angle D (06 s7) | Hybrid: agent researches competing paid endpoints with SELECT, picks hybrid/credit price, creates CREEM sandbox products, second agent buys credits and calls the cited-data endpoint | Covers Pricing Lab + sell-to-agents; strongest both-load-bearing story, scope carefully |

## 8. Top 10 risks for a one-day build
1. **No headless payment**: no pay/simulate API in CREEM; Pricing Lab "test checkouts per tier" depends on Playwright on hosted page (anti-bot unknown). Test in first hour; keep recorded fallback; assert via `catalog/validate` + checkout-session price as headless evidence (07).
2. **Time Machine gated + shallow**: 403 until enabled, depth unknown for small SaaS pages. Fire request_id email at minute 1; probe `versions` before designing; Wayback/Monitors fallback (08).
3. **SELECT access and latency**: MCP-only with key (no REST), seconds-to-minutes, concurrency 429, credits-cover-SELECT unconfirmed. Spike MCP client in 15 min; pre-run and cache result sets (08).
4. **Verda Tier 1 rate limits** (Kimi 60 RPM): fleet of LLM agents capped ~5-6; request Tier 2+ today; use Flash for bulk; set `reasoning_effort` low and stream (09, 04).
5. **Keenable 10 rps per org shared by all keys** and promo $300 = 75k calls; keyless pool shared on venue wifi: one gateway, token bucket, small rehearsals (02, 09).
6. **Webhook plumbing**: CREEM needs public HTTPS, 15 s ack, retries then give up at 24 h; boat VMs auto-stop/IPv6-only; Verda HTTPS is DIY. Use one always-on receiver, `creem listen` locally, idempotent handlers (01, 09).
7. **CREEM policy fit**: marketplace/resale/pharma/background-check/consulting framing can fail category check or read as prohibited; Agentic Marketplace is invite-only and live-only. Pick CREEM-clean vertical, label "Software & SaaS / data", mock the marketplace as narrative (10, 07).
8. **Credits/meters surprises**: double-credit if both feature and webhook grant; meters need a live subscription; card-on-file needs support enablement; sandbox unclaimed sends no emails and expires in 7 days. Use manual credit/debit with `idempotency_key` as proven core, ask workshop (07).
9. **Integration-as-afterthought scoring**: Keenable bolted on as search tool or CREEM as just a checkout button loses the 20-pt integration criterion; judges must be able to delete a sponsor and see it break (05).
10. **Time and scope**: 8.5 h dev, submission 18:00, video by ~16:30, public repo with commits only from today, Boat/Verda bounties don't count toward top 40 and split a 4-person team; Boat fleet capped by starts/min and noisy shared CPUs. Build #4 loop first, add Verda CPU + extras only if <1 h (03, 04, 09).

## First-hour actions (all sources)
Redeem ARCTIC27 + create Keenable key; fire Time Machine call and email support@keenable.ai/George; create CREEM sandbox (`/v1/sandboxes`, UA header); Verda account, coupon, Enable models, request Tier 2; test Playwright on CREEM hosted checkout; ask CREEM 10:30 / Keenable 11:30 questions in 01 s10, 07 s9, 06 s8; ask Keenable for their 3 ideas.
