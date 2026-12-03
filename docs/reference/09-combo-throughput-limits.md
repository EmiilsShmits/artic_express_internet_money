> **Reference notes.** From an AI-assisted research run on 3 Dec, before the idea was chosen. API facts marked as tested were tested live; re-check anything the demo depends on. Ideas named here are not what we are building: see [docs/SPEC.md](/docs/SPEC.md).

# 09 - Combo throughput ceilings: Boat / Verda x CREEM x Keenable (researched 3 Dec 2026, read-only)

Method: fetched official docs with Keenable (live reads), DNS lookups only (no API calls, no keys, no sign-ups). **Nothing here is measured on a real boat VM or Verda box**; items marked UNVERIFIED need a 5-minute test once accounts exist.

## TL;DR
- **Verda Tier 1 is the first wall, not Keenable.** Kimi K3.1 Pro = 60 RPM (about 1 agent turn/s for the whole project). Keenable = 10 rps. A "fleet of 100-300 agent VMs, each looping LLM + search" is LLM-bound at roughly 6-10 active agents on Tier 1. Request Tier 2+ in the console TODAY (review "typically within one business day").
- **Design rule: search at the edge, work in the fleet.** Keenable calls scale with jobs/customers, not VMs. One shared gateway holds the Keenable key; VMs never call Keenable directly.
- **Keenable `fetch` batches up to 20 URLs per request** (1 request against rps, but each page is billed). So rps is not the limit for bulk reads; money is: promo $300 = 75k billable calls/pages.
- **Webhook receiver must not be a per-VM URL.** boat `--public` URL is stable across stop/resume, but a stopped VM misses CREEM deliveries (retries at 30 s, 5 min, 30 min, 6 h, then give up at 24 h). Use ONE always-on receiver (Verda CPU box, or one boat VM with `--no-auto-stop`).
- **api.keenable.ai and inference.verda.com are IPv4-only (A record, no AAAA).** boat docs say some VMs have no public IPv4 (raw ports IPv6-only). First test on any boat VM: `curl -4 -sI https://api.keenable.ai` and `https://inference.verda.com`.

## 1. Hard-ceiling table

| System | Ceiling | Number | Raisable? | Source |
|---|---|---|---|---|
| Keenable (key) | search+fetch+MCP, per ORG, all keys share | **10 rps**, no hourly cap | 25 rps only after $1,000 top-ups within 90 days (effective ~5 min after payment, lasts 90 d); more than 25 or custom = contact Keenable. "A limit agreed with Keenable applies instead." No hackathon-specific raise documented; ask George. Promo credits probably do NOT count as top-ups (UNVERIFIED) | https://docs.keenable.ai/rate-limits.md |
| Keenable (key) | per-type sub-limits (search / realtime / fetch) | equal org limit by default; Time Machine 20 rps (still capped by org limit) | plan can set lower | same |
| Keenable (key) | Monitors API | 120 req/min per org, max 10 creates/min, **100 active monitors**; free for now | no | same + https://docs.keenable.ai/pricing.md |
| Keenable (keyless) | per IP, per endpoint | 10 rps + 1,000/h (`/v1/search/public`, `/v1/fetch/public` separate pools; MCP is one shared pool) | no | same |
| Keenable x402 (no account) | per wallet / per IP | 50 paid rps/wallet, 100 rps/IP, no hourly cap; **$0.01 per call** (2.5x key price), USDC on Base | n/a. ZeroClick prepaid: 50 rps per agent, $0.50 min balance | https://docs.keenable.ai/rate-limits.md , pricing.md |
| Keenable cost | with key | 100k free req/month then $4/1k; a 20-URL fetch = 1 request for rps but each page billed; SELECT query $0.10; promo ARCTIC27 = $300 = 75k calls (see 02-keenable.md) | auto top-up needs card | pricing.md |
| Keenable retry | | 429 + `Retry-After`; 402 = out of credits, do not retry. MCP over-limit returns `isError` text "Retry after: Ns" | | rate-limits.md |
| Verda Inference | per model, per project, resets each minute; TPM reserves input + `max_tokens` until request ends | see tier table below | request tier in Console (Upgrade on model page, or Account settings > Quotas); custom limits via support | https://docs.verda.com/inference/rate-limits/index.md |
| Verda Inference | timeouts | non-stream 60 s; stream up to 20 min | | https://docs.verda.com/inference/openai-compatibility/index.md |
| Verda Inference | enable | >= $1 balance to enable a model, $20 min top-up, 403 `subscription_required` until Enable, 402 = balance low | | https://docs.verda.com/inference/faq/index.md |
| CREEM API | rate limits | **unpublished** ("contact support", back off on 429, honor `Retry-After`) | ask at CREEM workshop | docs.creem.io/skills/creem-api/REFERENCE (via 01-creem.md) |
| CREEM hosted MCP | per connection / per store | 120 calls/min (30 writes) / 300 per min (60 writes) | no | 01-creem.md |
| CREEM meters | `POST /v1/events/ingest` | max 100 events per call | | 01-creem.md |
| CREEM webhooks | delivery | must answer 2xx within **15 s**; 5 attempts (now, +30 s, +5 min, +30 min, +6 h); stop after 24 h; duplicates possible so be idempotent | resend manually from dashboard | https://docs.creem.io/code/webhooks |
| CREEM sandbox create | `POST test-api.creem.io/v1/sandboxes` keyless | 429 -> `Retry-After`; custom User-Agent or 403 | | 01-creem.md |
| boat | concurrent VMs / starts per min | $20: 100 / 12; $100: 300 / 30; $500: 1,000 / 65; $2000: 2,000 / 90. Paid overage starts up to 3x/min ($0.03-0.07 each), 429 beyond, **never queued** | ask Kirill for $500 tier | https://docs.boat.dev/llms.txt , 03-boat.md |
| boat | REST | 10,000 req / 60 s per IP; webhooks max 10 | | llms.txt |
| boat | public URL | `https://<sandbox-subdomain>-<port>.on.boat.dev`, up to 50 ports/VM, token-gated by default (`_token`), `--public` removes token; no custom domains; URL stable across stop/resume (app must be restarted); `--public` unavailable if outbound network policy is set | | https://docs.boat.dev/hosting.md |
| boat | auto-stop | default 1 h after create/resume; `--no-auto-stop` for a receiver | | llms.txt |
| Verda CPU | price | CPU.4V.16G $0.048/h; 8V.32G $0.096/h; 16V.64G $0.192/h (spot 40%) | | https://verda.com/pricing |

### Verda Inference rate-limit tiers (RPM / TPM, per model; new accounts = Tier 1)
| Tier | Kimi K3.1 Pro | DeepSeek V4.1 Flash 1017 | GLM 5.4 |
|---|---|---|---|
| 1 | 60 / 3M | 100 / 3M | 80 / 3M |
| 2 | 150 / 6M | 300 / 10M | 150 / 6M |
| 3 | 300 / 10M | 500 / 50M | 300 / 10M |
| 4 | 500 / 20M | 750 / 100M | 500 / 20M |
Limits are "maximum, not guaranteed"; a busy model can 429 even inside limits. Response headers `x-ratelimit-{limit,remaining,reset}-{requests,tokens}` show live values. Tier is per account (shared by all models and projects), so one teammate's request lifts everything for that account.

## 2. Verda details the earlier notes lacked
- **Real quickstart URL** (the guessed `/quickstart/` 404 was just a path issue): https://docs.verda.com/inference/quickstart/index.md . Index of all docs: https://docs.verda.com/llms.txt . Rate limits page: https://docs.verda.com/inference/rate-limits/index.md (revision 02.12.2026).
- Env: `OPENAI_BASE_URL=https://inference.verda.com/v1`, key = inference key (not cloud client id/secret). Quickstart example uses Kimi with `max_tokens` 8192; add `reasoning_effort: "low"` for faster, cheaper.
- **Streaming:** `stream: true` SSE ending `data: [DONE]`; add `stream_options.include_usage: true` for usage in the last chunk; reasoning arrives in `delta.reasoning_content`. Stream anything long (non-stream dies at 60 s; Kimi at default `max` effort can reason for a long time).
- **Tool calling:** standard `tools` / `tool_choice`, available on both models (and GLM). Docs do not mention parallel tool calls or strict mode (UNVERIFIED: test). Kimi passed Moonshot's Tool Call verifier at 100 (https://docs.verda.com/inference/models/kimi-k3-1-pro/). With reasoning on, you MUST send back the full assistant message including `reasoning_content` and `tool_calls` on the next turn (grows TPM use per turn).
- **Params:** `n` must be 1; a body field literally named `extra_body` is rejected 400; unsupported params are ignored or 400 `unsupported_parameter`; embeddings/images/audio = 404 `endpoint_not_supported`; also Anthropic Messages API supported. DeepSeek ignores `thinking`; use `reasoning_effort` (default none for Flash; default max for Kimi, so set it explicitly).
- **Price now (https://verda.com/pricing, fetched live 3 Dec; no promo end date shown):**

| Model | In | Cache read | Out |
|---|---|---|---|
| Kimi K3.1 Pro | $2.00 | $0.20 | $10.00 (no promo) |
| DeepSeek V4.1 Flash 1017 | **$0.075 promo** (list $0.30) | $0.003 (list $0.012) | **$0.30 promo** (list $1.20) = -75% |
| GLM 5.4 | $0.98 promo (list $1.40) | $0.182 (list $0.26) | $3.08 promo (list $4.40) = -30% |
  Budget at LIST for anything you want to claim as unit economics in the pitch (promo can vanish); mention promo as upside.
- **CPU instance:** create flow has startup script + SSH key, billed in prepaid 10-min increments; page meta says deploy "in around thirty seconds" (doc claim, https://docs.verda.com/instances/create-an-instance/index.md; UNVERIFIED). Connect = `ssh root@<public IPv4 shown in console>` (https://docs.verda.com/instances/connecting-to-your-instance/index.md), so a standard instance has a public IPv4. Private-network instances get public IPv4 only if "Public + Private IP" is chosen, and "Verda does not filter inbound traffic" there (https://docs.verda.com/private-networks/internet-access/index.md); assume the same for plain instances and run `ufw` (https://docs.verda.com/instances/secure-your-instance/index.md; allow 22, 80, 443).
- **HTTPS for CREEM webhook on Verda: DIY.** No managed HTTPS or domain documented. Options: Caddy + a domain A record (needs a domain), or `cloudflared` quick tunnel (outbound only, no inbound config; the URL changes on restart so re-register the webhook). CREEM needs a public HTTPS URL, so plain IP:port will not do (UNVERIFIED whether CREEM accepts http).
- Serverless Containers / GPU not covered here (see 04-verda.md); they do not change the combo ceilings above.

## 3. boat reachability (to Keenable / CREEM / Verda)
| Target | DNS (checked 3 Dec, `dig`) | Implication for boat VM |
|---|---|---|
| api.keenable.ai | A 34.107.249.55 only, **no AAAA** | needs outbound IPv4 |
| inference.verda.com | A 217.177.41.11 only, **no AAAA** | needs outbound IPv4 |
| test-api.creem.io / api.creem.io | A and AAAA (Cloudflare) | works over IPv4 or IPv6 |
| boat.dev (API) | A and AAAA (Cloudflare) | either |
- boat docs headline says VMs have "a public IPv4", but hosting.md says "Some sandboxes have no public IPv4 address ... `ip` is an IPv6 address" for raw ports. Outbound IPv4 for IPv6-only VMs is **not documented in docs.boat.dev**; earlier note 03-boat.md says "outbound IPv4" without a primary quote. TEST on the first VM: `curl -4 -sS -o /dev/null -w '%{http_code}\n' https://api.keenable.ai/v1/search/public -X POST -H 'X-Keenable-Title: boat-test' -H 'Content-Type: application/json' -d '{"query":"test","max_results":1}'` (one keyless call) and a `-I` against inference.verda.com. If it fails: route Keenable/Verda calls through the gateway on a Verda box (Verda is IPv4).
- Egress IP may be shared (NAT) across VMs, which matters for keyless per-IP limits (1,000/h): do not plan on keyless per VM; UNVERIFIED either way.
- **`--public` HTTPS URL as CREEM webhook target:** works in principle (public, stable URL, HTTPS cert for on.boat.dev). Gotchas: (1) default URL needs `_token`, and a write (POST) with `_token` in the query gets a redirect, not your app, so webhooks MUST use `--public` and HMAC-verify `creem-signature`; (2) app must be running (restart after resume; use systemd); (3) auto-stop after 1 h unless `--no-auto-stop`; (4) outbound network policy forbids `--public`; (5) `inbound: boat-only` blocks it too. Source: https://docs.boat.dev/hosting.md . Verdict: fine for demo; production-grade receiver belongs on the Verda CPU box.

## 4. Fleet arithmetic (what actually fits)
| Design | Load | Fits? |
|---|---|---|
| N VMs each doing 1 search / 10 s | N x 0.1 rps | N <= 100 at 10 rps; <= 250 at 25 rps |
| N agents in lockstep, 1 LLM turn + 1 search per ~5 s | Kimi N x 12 RPM, Keenable N x 0.2 rps | **Kimi Tier 1 (60 RPM) caps N at 5**; Tier 4 (500 RPM) caps N at ~40; Keenable 10 rps caps N at 50. They align near Tier 4 |
| 300 VMs 1 search/s each | 300 rps | No (30x over, even 12x at 25 rps) |
| Fleet ramp 300 VMs on $100 plan | 30 starts/min included, up to 90 paid | 10 min included, ~3.5 min paid |
| 1k pages extracted with Flash, 5 pages/request | 200 requests | Tier 1 Flash (100 RPM) = 2 min. 1M pages/day would need Tier 3+ |
| CREEM meter events, 300 VMs reporting every 30 s | 10 events/s | Batch 100/call = 0.1 call/s. Fine even if API limit is ~1 rps (unpublished) |
| CREEM hosted MCP writes | 30/min per connection | Do not drive per-event writes through MCP; use REST ingest |

## 5. Combo patterns where Boat or Verda is load-bearing AND the numbers fit
| # | Pattern | Why boat/Verda is load-bearing | Binding number | Main-track fit (CREEM + Keenable) | Risk |
|---|---|---|---|---|---|
| 1 | **Per-customer isolated agent VM, sold by CREEM subscription.** `subscription.active` webhook -> boat `create` with `Idempotency-Key` + `--public` URL; `canceled` -> stop/delete. Agents call a gateway (one Keenable key, per-tenant token bucket + CREEM usage meter), not Keenable directly | Real isolation (root, Docker, own disk) per paying customer is the product; boat start is "a few seconds" | boat starts 12/min ($20) to 30/min ($100); VMs 100/300; Keenable budget **0.1 rps per tenant at 100 tenants**; Verda Kimi 60 RPM Tier 1 = ~5 busy tenants (ask Tier 2/3) | CREEM subscription + meter = core. Keenable inside the agent via gateway = load-bearing if the agent is a researcher | Demo shows 3-5 live tenants, not 300; do NOT claim fleet scale. Webhook must be idempotent (5 deliveries possible) |
| 2 | **Keenable-fed fuzz/SAT jobs priced per CPU-minute.** Keenable (search + fetch 20 URLs per call, Time Machine for old versions) finds advisories/commits/seed corpora once per job; 100-300 boat VMs from one saved snapshot burn CPU; CREEM meter = CPU-minutes | Compute fleet is the point (matches Boat novelty judging: speedup curve vs 1 VM / xlarge) | **Starts/min** (30/min -> 300 VMs in ~10 min). Keenable: ~20 calls/job, so 30 jobs/min fits 10 rps. Meter: 300 VMs/30 s = 10 events/s = 1 batched call per 10 s | Keenable is feed-in, weaker "load-bearing" story; CREEM meter easy | Judges for main track may see compute as unrelated; best as boat-bounty-first, main-track-second |
| 3 | **Verda-served bulk extraction of Keenable pages, priced per 1k pages (CREEM meter or prepaid credits).** Keenable search -> fetch 20 URLs/call -> Flash (or Kimi for hard docs) extracts structured JSON -> customer pays per page | Verda is the extraction engine; cheap per token, EU-hosted | **Verda Flash Tier 1 100 RPM** (batch 5 pages/request = ~500 pages/min); Keenable 200 pages/s theoretical but **$4/1k pages** | CREEM prepaid credits (`customer_credits.exhausted`) + Keenable fetch/SELECT are both core | Cost: Keenable $4/1k pages dwarfs Flash ($0.3/1k pages at promo, ~$1.1 at list, 3k tok/page, 200 tok out). Price at >= $10/1k pages. Promo $300 = 75k pages total, so rehearse small |
| 4 | **Agent loop on Kimi with Keenable tools and CREEM per-task billing** (no boat fleet). One task = ~10 Kimi turns + ~10 searches | Verda Kimi tool-calling is the brain (verifier score 100) | **Verda Kimi 60 RPM = ~6 tasks/min**; Keenable 10 rps would allow ~60 tasks/min. Use Flash for sub-steps (100 RPM) | Strongest fit on both load-bearing criteria; simplest | Reasoning default `max` burns time/TPM: set `reasoning_effort` low; echo `reasoning_content` back; stream |
| 5 | **Control plane on Verda CPU, workers on boat ("Verda hosts, boat executes").** Verda CPU.4V.16G ($0.048/h) runs the CREEM webhook receiver (HTTPS via Caddy/cloudflared), job queue, Keenable gateway, Flash/Kimi calls; boat VMs run untrusted/heavy per-job work | Hits both bounties honestly; receiver is always-on (fixes the stopped-VM missed-webhook problem) | Webhook must ack < 15 s (enqueue, then 200); boat starts/min as in #1; no CREEM rate number known | Natural: CREEM event -> queue -> boat worker -> Keenable/Verda -> CREEM meter | Most moving parts for 1 day; build #4 first, add the fleet as a stretch |

Honest note on #1/#2: 03-boat.md found "no inherent synergy" with the main track; this table says fleet-per-customer (#1) and compute-priced-by-CPU-minute (#2) are the only two where boat is the product, and both hold only if Keenable is **centralized** and Verda tier is raised. A "each VM is a researcher" demo is capped near 5 agents on Tier 1.

## 6. Actions (in order, cheap first)
1. At Keenable workshop / to George: ask for a hackathon rps raise (10 -> 25+), confirm whether promo credits count toward the $1,000 top-up threshold, confirm keyless egress-IP sharing from boat VMs.
2. In Verda console right after account + coupon: enable models, then click Upgrade for Tier 2 on Kimi and Flash (reviewed in about a business day, so tonight/tomorrow). Ask Noel/Elias at 15:00 for same-day approval for a hackathon.
3. Ask CREEM at their workshop for API rate limits and max webhook endpoints; until then cap at ~5 REST calls/s and batch meter events.
4. First 10 minutes on boat: run the IPv4 reachability test in section 3; if it fails, centralize all outbound calls on the Verda box.
5. Whatever idea is chosen: write the gateway (single Keenable key, token bucket per tenant, 429 `Retry-After` backoff, session id header `X-Keenable-Session-Id`) before building fleet features.

## Unverified / not found
- Per-key vs per-org Keenable limit: docs say limits are **per org, all keys share** (no per-key limit exists). Hackathon-specific raise: not documented.
- Verda promo end dates: not shown. Verda provisioning time measured: no (doc claim ~30 s). Verda parallel-tool-call / strict support: not documented.
- boat outbound IPv4 for IPv6-only VMs and shared egress IPs: not documented.
- CREEM API rate limits and webhook endpoint count: not published.
