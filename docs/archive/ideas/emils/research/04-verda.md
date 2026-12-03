> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Verda deep-dive (researched 3 Dec 2026, read-only)

## TL;DR
- Verda = DataCrunch renamed (same company, Verda Cloud Oy, Helsinki; verda.com since 17 Nov 2025; datacrunch.io redirects). [blog](https://verda.com/blog/datacrunch-is-changing-its-name-to-verda)
- **Fastest load-bearing path: Verda Inference API** (OpenAI-compatible, per token, 3 models, GLM-5.4 added yesterday 2 Dec). Change `base_url`, done. Runs in Germany on Verda GPUs.
- Add a **CPU instance** (~$0.10/h) to host the app/agent backend => "at least one Verda service runs the solution" is satisfied twice over.
- €500 credit = enough for days of inference + a CPU box; GPU hours burn fast (H100 $5.5/h).
- Bounty is Ground Hack only, does NOT count toward top 40. Keep it cheap; do not let it eat main-track time.

## Products
| Product | Facts | Hackathon fit |
|---|---|---|
| **Inference API** (preview since 4 Nov 2026) | `https://inference.verda.com/v1`; Chat Completions, Responses, Anthropic Messages API; tool calling, JSON mode, reasoning, image input; streaming (non-stream timeout 60s, stream up to 20 min). NO embeddings / fine-tuning / batch yet. Preview: usage limits, 429s possible, higher tier requestable in console. | Best. 10 min setup |
| **CPU instances** | CPU.4V.16G $0.048/h; 8V.32G $0.096/h; 16V.64G $0.192/h; spot = 40% of that. Plain Linux VM, SSH. | Host agent/app backend (+ CREEM webhook endpoint, Keenable calls) |
| **GPU instances** | 1x-8x. B300 268GB $13.31/h; B200 $10.19; H200 $7.18; H100 80GB $5.51; A100 80GB $2.55; RTX PRO 6000 96GB $3.04; L40S $2.08; A6000 $0.93; V100 $0.27. Spot = 50%. Prices were raised Aug-Oct 2026. [pricing](https://verda.com/pricing) | Only if fine-tuning/serving custom model |
| **Instant Clusters** | Multi-node, InfiniBand, K8s or Slurm, ~20 min provisioning, 2x-18x nodes; H200 $7.04/GPU/h, B200 $9.75, B300 $13.05. | Overkill for 1 day. Skip |
| **Serverless Containers** | Any HTTP container image, any registry. Queue-based autoscaling, min/max replicas, scale to zero. Billed per replica in 10-min intervals, spot ~50%. GPU prices/GPU/h: H100 $6.06, H200 $7.90, B200 $11.21, RTX PRO 6000 $3.35, L40S $2.29; CPU from $0.106/h. Batch jobs via `tasks.verda.com/<name>`. | Good "scale + cost" demo story |
| Others | Managed K8s (limited pilot), confidential computing (B200/B300/RTX PRO 6000, CPU), storage, private networks | Ignore |

Inference models (per 1M tokens, list prices; pricing page shows promo -30%/-75% on GLM and DeepSeek):
| Model ID | Context | In / cache / out | Notes |
|---|---|---|---|
| `kimi-k3-1-pro` | 1M | $2.00 / $0.20 / $10.00 | 2.8T MoE, 104B active, text+image, reasoning effort none/low/high/max (default max), tool-call score 100 on Moonshot verifier |
| `glm-5-4` | 1M (128K out) | $0.98 / $0.18 / $3.08 (promo; list $1.40/$0.26/$4.40) | Z.ai flagship, multimodal, thinking always on (set `reasoning_effort` low/high) |
| `deepseek-4-1-flash-1017` | 1M | $0.075 / $0.003 / $0.30 (promo; list $0.30/$0.012/$1.20; blog said $0.15/$0.006/$0.60) | 16B active, cheap, default no reasoning, tool calling, images |
Prices inconsistent between blog and pricing page: verify in console before budgeting. Reasoning tokens bill as output. Cache read for repeated prompt prefix is ~10x cheaper: keep system prompt/tool defs stable at front.
Sources: [FAQ](https://docs.verda.com/inference/faq/), [Kimi](https://docs.verda.com/inference/models/kimi-k3-1-pro/), [DeepSeek](https://docs.verda.com/inference/models/deepseek-4-1-flash-1017/), [GLM blog](https://verda.com/blog/glm-5-4).

## Getting started (steps and gotchas)
1. Create account in console.verda.com (human step, not done here). Create project BEFORE redeeming; invite teammates first, each redeems own coupon after accepting. Coupon is once per account and credits go to the project where redeemed. [docs](https://docs.verda.com/account/billing/how-to-redeem-credits/)
2. Redeem: Project Dashboard -> Billing -> Top-up -> Credit coupon -> Add coupon -> code `ARCTIC-EXPRESS-2026` -> Verify (from challenge file: =EUR 500). Some coupons demand a payment card first ("You must add a payment method"). Do not enter card details via agent: a human does it.
3. Inference: on the model page click **Enable** (else `403 subscription_required`); need >= $1 balance to enable; min top-up $20; `402` = balance too low. Create an **inference API key** (separate from cloud API credentials client id/secret). Send `Authorization: Bearer <key>`.
4. Call: OpenAI SDK with `base_url="https://inference.verda.com/v1"`, `model="kimi-k3-1-pro"`. Docs say Python/Node quickstart at docs.verda.com (quickstart URL guessed `/quickstart/` returned 404 on fetch; find it from docs nav).
5. Gotchas: reasoning can consume all `max_tokens` and leave `content` empty (finish_reason `length`): set `max_tokens` >= 4-8k or `reasoning_effort` low/none. In multi-turn tool calls send back full assistant message incl. `reasoning_content` and `tool_calls`. Add `stream_options.include_usage` to get usage when streaming. Failed/interrupted requests not billed.

## SDKs / tooling
- Python SDK `pip install verda` ([repo](https://github.com/verda-cloud/sdk-python)); uses `VERDA_CLIENT_ID` / `VERDA_CLIENT_SECRET`; `VerdaClient().instances.create(...)`, `.containers.create_deployment(...)` (SGLang example in repo `examples/containers/`). Go SDK, Terraform/OpenTofu provider, Verda CLI, dstack, SkyPilot integrations. REST API: https://api.verda.com.
- Docs also have a Coding agents page (Claude Code etc. pointed at Verda inference, since Anthropic Messages API is supported) and a RAG tutorial (embedding + vLLM on Serverless Containers + pgvector on CPU instance): [tutorial](https://docs.verda.com/containers/tutorials/guide-rag-application/index.md).
- Serverless cold start: "tens of seconds to a few minutes" depending on model size; cache weights on `/data`; min replicas >= 1 removes cold start. Scaling metric: queue length / replicas. [docs](https://docs.verda.com/serverless-containers)

## What the Verda judges care about
(from research/00-judges.md: Noel Matero and Elias Simojoki = LLM inference @ Verda; Klaus Julin = Staff SWE @ Verda). Challenge text: Verda must be part of how the project works, document process (idea -> prototype, why each product), post summary link in Discord. No published scoring weights.
Inference (mine, not published):
- They run an inference product. They will likely value: real use of the API beyond a toy chat call (tool calling, structured output, long context, prompt-cache-aware design, streaming, picking model per task by cost/quality), measured numbers (tokens, cost per request, latency, cache hit rate), and honest trade-off reasoning.
- Staff SWE: clean architecture, sane scaling/cost story, observability, no hacks; a working deployed thing on Verda infra (not localhost).
- Process doc is a hard requirement: keep a running log from minute 1 (screenshots of console, model choice rationale).

## Recommended minimal setups (ranked: value / setup time)
| # | Setup | Time | Load-bearing? | Notes |
|---|---|---|---|---|
| A | **Inference API as the app's LLM** (Kimi K3.1 Pro for agent reasoning + tool calls; DeepSeek V4.1 Flash for cheap high-volume steps like summarising Keenable results). Keenable tool results -> Verda model -> CREEM checkout/webhook. | 30 min | Yes: the product's brain | Do this first. Router: heavy model for planning, Flash for bulk |
| B | **A + CPU instance** hosting the backend (agent loop, CREEM webhook receiver, Keenable calls) behind a domain/HTTPS; Verda CPU.4V.16G (~$35/month, ~$1.15/day) | +45-60 min | Yes: runs the whole solution | Public IP needed for CREEM webhooks: gives real reason for Verda hosting. Use Caddy/uvicorn + systemd |
| C | Serverless container serving a small open model (vLLM/SGLang, e.g. 7-8B on L40S $2.29/h or RTX PRO 6000) with scale-to-zero + a load test chart | 2-3 h | Only if there is a reason for own model (privacy, cheap classification, fine-tuned) | Strong demo ("handles load", cost curve) but cold starts + image/weights setup eat time |
| D | Fine-tune small model on GPU instance (A6000 $0.93/h or A100) with data from another challenge | 3+ h | Only if a data challenge is in our track | No fine-tuning in Inference API; need own GPU box. Risky for 1 day |
Recommendation: **A + B**. Optionally add C as a stretch for "show it handling load" if the product has a high-volume sub-task (e.g. embeddings/classification of Keenable pages) that a small served model can do cheaper than the API (Inference API has no embeddings).
Keep Verda use honest: describe in docs why Inference API (frontier open weights, EU-hosted in Germany, cache pricing) and why CPU instance (webhook endpoint, always-on agent).

## Budget check (EUR 500 ~ $540)
- 1x CPU.8V.32G for 4 days: ~$9. Inference: Kimi at 1M tokens in + 200k out per dev hour is ~$4; a day of heavy agent testing ~ $20-60. Flash is ~30x cheaper than Kimi on output.
- One H100 for a full day = $132. Serverless L40S replica warm for 8h = $18.
- Wait: balance must be topped up; the €500 coupon is one per account, so each teammate can redeem into the shared project only if allowed; docs say each redeems their own coupon after joining the project (stack up to 4 x EUR 500, check console).

## Open questions / verify at workshop (15:00)
- Exact rate limits per model in preview (page is in the console, doc URL `rate-limits` not found by direct fetch).
- Whether the ARCTIC-EXPRESS-2026 coupon requires a card and whether it is valid for Inference spend (docs: credits apply to project incl. Inference, Containers, Storage).
- Whether there is an event-specific model/key allocation, or higher tier for hackathon.
- Promo prices vs list (GLM -30%, DeepSeek -75%) may end; check at billing time.
- Which inference model Verda staff prefer to see (ask Noel/Elias at workshop).
