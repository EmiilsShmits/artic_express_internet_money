> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Shortlist: skeptic-tested ideas

3 Dec 2026. Each idea had 3 skeptics. Rule applied: SURVIVES if fewer than 2 of 3 skeptics killed it (all 12 had 0 or 1 kill votes). Survivors sorted by total; treat 1-kill ideas as "survives with a named fatal-flaw risk", not clean.

| # | Tag | Name | Bucket | Avg | Feas | Total | Kill votes |
|---|---|---|---|---|---|---|---|
| 1 | SURVIVES | MPC at a Million | boat | 3.67 | 3 | 3.50 | 0/3 |
| 2 | SURVIVES | Firecracker Fork | boat | 3.89 | 2.33 | 3.50 | 1/3 |
| 3 | SURVIVES | Hardcap | main | 3.27 | 4 | 3.45 | 1/3 |
| 4 | SURVIVES | Toll | main | 3.13 | 4 | 3.35 | 1/3 |
| 5 | SURVIVES | Counterpunch | main | 3.47 | 3 | 3.35 | 1/3 |
| 6 | SURVIVES | Cascade | verda | 3.5 | 2.67 | 3.29 | 1/3 |
| 7 | SURVIVES | Haggle | main | 3.2 | 3.33 | 3.23 | 1/3 |
| 8 | SURVIVES | ClaimNotary | main | 3.4 | 2.67 | 3.22 | 1/3 |
| 9 | SURVIVES | Pricing Graveyard | main | 3.4 | 2.67 | 3.22 | 1/3 |
| 10 | SURVIVES | SourceCheck-NLI | verda | 3.25 | 3 | 3.19 | 1/3 |
| 11 | SURVIVES | CE-Ready | combo-verda | 3.17 | 3 | 3.13 | 1/3 |
| 12 | SURVIVES | Branchline | combo-boat | 3.11 | 2 | 2.83 | 1/3 |

Context: only the main track (CREEM + Keenable) counts for the top 40. Boat and Verda are bounties; MPC and Firecracker use neither sponsor and take Marcus off the main build.

---

## 1. MPC at a Million: AVX-512 batched QP solver fleet vs OSQP — SURVIVES (0/3 kills)
**Bucket** boat | **Avg** 3.67 | **Feas** 3 | **Total** 3.50

- **One-liner:** Hand-written C++ batched MPC solver solving thousands of small QPs in lock-step with AVX-512, compared with one-at-a-time OSQP on the same boat VM, then scaled across forked VMs.
- **User and pain:** Robotics/control engineers evaluating huge numbers of MPC problems (scenario MPC, policy tuning, batch training) by looping a single-solve solver, wasting SIMD width.
- **Who pays and pricing:** Bounty only. Optional pitch: batch controller evaluation as a service.
- **CREEM usage:** none. **Keenable usage:** none.
- **Bounty usage:** Boat is the fixed compute host and fleet. Baseline OSQP (pinned commit; optionally qpOASES/Eigen) over the same 100k problems on one VM. Solver batches 16 problems per AVX-512 vector, fixed iterations, fused matrix-free ADMM. Report solves/sec, p99 per batch, objective gap vs OSQP. Snapshot fans out to 20-50 VMs for a 10M-solve sweep with scaling efficiency and $ per million solves via make bench.
- **Demo moment:** Counter shows OSQP ~8k solves/s vs ours at 10-30x on one VM, objective-gap histogram proves match; one command forks 40 VMs and counter jumps to millions/s with $ per million.
- **Riskiest assumption:** Fixed-iteration batched ADMM must match OSQP's adaptive quality on a realistic 12-state, 20-step quadrotor, or the speedup looks like cheating.
- **Team fit:** Marcus's strongest ground; Emils problem generator, references, plots. 1-2 people.
- **Policy risk:** none.
- **Judge scores:** avg 3.67, feas 3, total 3.50.

**Judge best/worst**
- Best: deep use of boat selling points, compute-bound, same-VM baseline, one clear number plus correctness gate.
- Worst: strawman baseline (looped OSQP); fleet step embarrassingly parallel, starts/min capped; no CREEM/Keenable and takes Marcus off main; thin buyer story.

**Skeptic 1 — NOT KILLED.** Flaw: concept is not original (WarpMPC, CuPIQP, OSQP-LF GPU batching, acados AcadosOcpBatchSolver, tttapa/batmat + Cyqlone CPU SIMD batching). 10-30x comes from fp32, fixed iterations, shared factorization and multi-core, not the kernel; fork step is just a cost line. Evidence: arXiv 2607.11603, 2610.41021, 2611.41845, 2512.09058. Fix: baseline ladder at equal tolerance and precision (naive OSQP, tuned OSQP/HPIPM batch, ours fp64 8 lanes and fp32 16 lanes); per-lane stopping with masks; heterogeneous problems; cite prior art; frame as "cheapest million MPC solves on CPU fleet vs GPU". Keep it a 1-2 person side bet.

**Skeptic 2 — NOT KILLED.** Flaw: headline from a strawman baseline; fleet likely slower end to end (40 forks at 12 starts/min is ~3.3 min ramp vs ~40-125 s single-VM time for 10M solves); AVX-512 not promised by boat. Evidence: 03-boat.md limits; challenge-1 judges "gains over a real baseline"; digest says bounty must not eat main-track time. Fix: baseline ladder in make bench at equal residual tolerance; problems with different matrices per instance; cpuid check plus AVX2 fallback; get $100+ plan from Kirill; size the sweep so work is 10x ramp, pre-fork fleet; decide by 11:00 whether Marcus can be spared.

**Skeptic 3 — NOT KILLED.** Flaw: most of the 10-30x comes from fixed iterations and skipped factorization (muMPC gets 19x over OSQP without SIMD batching); batching itself published (Cyqlone, acados, WarpMPC, cuPIQP); shared-matrix case is just GEMM. Fix: equal-algorithm scalar vs AVX-512 ablation (honest ~8-14x); add acados/HPIPM and 16-process OSQP baselines; per-lane dynamics with batched Cholesky/Riccati; fleet runs 1M closed-loop domain-randomised quadrotor rollouts tuning MPC weights; pre-fork VMs; Olaf renders rollouts in 3D.

---

## 2. Firecracker Fork: the memory-fork boat doesn't have — SURVIVES (1/3 kills)
**Bucket** boat | **Avg** 3.89 | **Feas** 2.33 | **Total** 3.50

- **One-liner:** Boat snapshots are disk-only, so build hot-process fork inside a boat VM using nested KVM: Firecracker memory snapshots restored in ms into hundreds of live copies, shown on a swarm sim forked into counterfactual branches and benchmarked against boat's own fork.
- **User and pain:** Anyone doing agent rollouts, fuzzing, robotics what-ifs or search who wants to branch a running process tree. Boat's comparison page says memory fork has no documented way and fork/resume is a seconds-long reboot.
- **Who pays and pricing:** Bounty only. Optional pitch: sandbox vendors sell branch-per-attempt.
- **CREEM usage:** none. **Keenable usage:** none.
- **Bounty usage:** /dev/kvm on every boat VM. Boot Firecracker guest with warmed workload (seeded C++ swarm sim at t=120 s), snapshot memory + vmstate, restore N copies with CoW mmap. Baselines: boat fork/new --from p50/p95 over 20 runs, cold Firecracker boot, Docker start. make bench prints restore-to-first-response ms, marginal RSS per clone, clones per xlarge, trace hashes identical before the fork and diverging after.
- **Demo moment:** Sim has run 10 min; key press produces 200 clones in under a second continuing from the same tick under different policies, ms-latency histogram vs boat's seconds, free -m barely moves, trace hashes prove shared past.
- **Riskiest assumption:** Nested-KVM restore on shared vCPUs may be 50-100 ms rather than 5-10 ms; guest kernel, rootfs and networking must come up fast. Test in hour 1.
- **Team fit:** Marcus on Firecracker/KVM, C++ workload, harness; Emils optional; Olaf swarm view. 1-2 people over 6 h.
- **Policy risk:** none.
- **Judge scores:** avg 3.89, feas 2.33, total 3.50.

**Judge best/worst**
- Best: targets the exact gap boat names; measured on one VM against boat's own fork; clean visual.
- Worst: nested KVM restore may be slow/flaky and decides the project; clone identity (RNG, clock, tap) correctness; Marcus single point; bounty not counted for top 40.

**Skeptic 1 — KILLED.** Flaw: memory-fork of running Firecracker VMs with CoW restore already shipped (Morph Infinibranch under 250 ms, CodeSandbox, mitos, Kernflux, PandaStack, kernel.sh); only novelty is nested-in-boat, where published numbers show restore ~247 ms p50 and fan-out collapsing around N=8-12. Boat's own compare page names Morph. Fix: stop pitching "memory fork boat lacks"; pitch "nested CoW fork collapses at N~10 and we scale to N=200": shared UFFD page server prefaulting working set, hugepage memfiles, staggered admission, vsock-only; headline is ready-time vs N curve. Kill test: nested restore above ~150 ms or fan-out dies below N=16 in hour 1.

**Skeptic 2 — NOT KILLED.** Flaw: boat is not truly load-bearing (any KVM host works) and baseline unfair (microVM restore vs full Ubuntu fork); Firecracker snapshot cloning is well-known; plan gaps: trial has no saved snapshots, xlarge needs $100+ plan, trial starts 5/min and 75/day, running-VM fork uses 1-min-stale snapshot, per-clone device identity collisions. Fix: use boat's own fork as transport (write memfile to disk, boat snapshot, boat fork, restore microVM in each fork); honest baselines (cold boot, CRIU, Docker, boat fork + re-warm); add original piece (shared UFFD page server); jailer/netns per clone; inject per-clone seed after restore; gate at hour 1 at ~100 ms.

**Skeptic 3 — NOT KILLED.** Flaw: novelty is thin (Firecracker File backend already MAP_PRIVATE CoW); ms vs seconds compares unlike things; "200 clones in under 1 s" likely 1-5 s on nested; clones inherit tap/MAC/vsock/RNG so branches won't diverge unless handled. Fix: add depth via UFFD page server across fleet (parent serves memfile and diff snapshots over IPv6, children fetch lazily); fair baselines (recompute from tick 0, CRIU, cold boot); MMDS/serial seed injection; gate at 11:00; ask Kirill for xlarge credits first thing.

---

## 3. Hardcap: research you buy by the confidence point — SURVIVES (1/3 kills)
**Bucket** main | **Avg** 3.27 | **Feas** 4 | **Total** 3.45

- **One-liner:** Research agent with a hard credit budget per question. Buys Keenable queries one at a time, stops when more evidence stops moving its confidence, bills only for evidence used, with live unit economics on screen.
- **User and pain:** Agent builders and analysts get unpredictable research bills (9 in 10 AI buyers fear bill shock). Fixed price per question overcharges easy and loses on hard ones.
- **Who pays and pricing:** Buyers deposit credits and set a cap per question (e.g. 40 credits, ~EUR 0.40). 1 credit per distinct source plus 20% margin; confidence under 0.6 refunded down to a floor. Packs $10/$30 with published rate and rollover. Target sub-$0.50 tasks.
- **CREEM usage:** Credits account is the budget. Each source debited as used, idempotency_key = question id + step. 422 insufficient_balance ends loop gracefully with partial answer. Compensating credit for low-confidence refund. Meter ingest for margin analytics; packs via customerCredits checkout. Without CREEM the cap is just a variable.
- **Keenable usage:** Hundreds of cheap search/fetch calls with published_after, site, objective filters. Cost per call from usage.cost beside credits earned, live counters. Search drives stop/continue; answer degrades when calls are capped.
- **Bounty usage:** none.
- **Demo moment:** Two questions side by side. Easy stops at 6 sources and 7 credits; hard hits 40-credit cap and returns partial answer with exact cost. Margin ticker shows Keenable cost vs CREEM revenue ending in positive gross margin.
- **Riskiest assumption:** A confidence signal that stops early must not look arbitrary. Emils mitigates with small hand-labelled eval.
- **Team fit:** Emils stopping rule + eval; Wael agent loop + billing; Marcus rate-limit-aware token bucket (10 rps per org); Olaf ticker UI + video.
- **Policy risk:** Low-medium. Generative AI restricted; describe as cited research data tool. Text-only, no Moderation API.
- **Judge scores:** avg 3.27, feas 4, total 3.45.

**Judge best/worst**
- Best: CREEM load-bearing and testable; clear side-by-side demo; headless, no browser payment.
- Worst: unit economics shaky (Keenable bills discarded calls); LLM confidence looks arbitrary; plain search/fetch only; crowded, no physical anchor.

**Skeptic 1 — KILLED.** Flaw: every core part already ships or is published (hard cost cap per request: DeepAPI maxCostUsd, Exa Agent caps, OpenAI max_tool_calls, SpecStream; confidence ratings and refunds: Parallel, Stophy; stop rule: Google BATS, AnySearch, arXiv 2605.05701; past hackathons Insight per Dollar, Spend-Aware Agent, Nuru). CREEM as cap is required plumbing, not a twist; horizontal research API is crowded. Fix: sell calibrated confidence (buyer sets target confidence and max price; automatic CREEM compensating credit if delivered confidence misses) with an on-screen calibration curve; pick one vertical (e.g. Machinery Regulation readiness); make Keenable load-bearing with Time Machine/published_after freshness. If cannot say how it differs from DeepAPI maxCostUsd + Parallel confidence in one sentence, drop it.

**Skeptic 2 — NOT KILLED.** Flaw: margin claim: a used source costs ~$0.008 in Keenable (search + fetch) plus LLM step vs ~$0.012 revenue minus CREEM 3.9% + 40c; refunds hit hard questions; cost-plus on Keenable can read as API reseller (restricted); uses no SELECT/Time Machine/Monitors; cap enforced by app loop so CREEM replaceable by a DB row. Evidence: digest/07 headless credit loop OK; 10 s2/s6 policy. Fix: price per step not per used source; honest margin ticker including LLM + CREEM fees; reserve-and-settle (debit full cap, credit back unused); fetch content.prompt; one cached SELECT/Time Machine differentiator; sell cited vertical answers; verify usage.cost under promo.

**Skeptic 3 — NOT KILLED.** Flaw: business case is a general research reseller in the most crowded segment; LLM confidence looks arbitrary ("why stop at 6?"); economics fail at hundreds of calls; no Keenable differentiators, no physical anchor; 20-item eval statistically meaningless. Fix: one vertical with a deterministic rule (stop when N independent domains agree within tolerance); price each debit at least 2x Keenable list cost; add published_after or Time Machine; show live 422 and refund credit in CREEM dashboard; sell "cited answers for <vertical>".

---

## 4. Toll: a CREEM paywall for any MCP server — SURVIVES (1/3 kills)
**Bucket** main | **Avg** 3.13 | **Feas** 4 | **Total** 3.35

- **One-liner:** Drop-in MCP middleware that makes every tools/call cost CREEM credits. When an agent runs dry, the result carries a structured payment-required error and CREEM checkout link; human pays and agent resumes the same task.
- **User and pain:** Developers publishing MCP tools can't charge per call without building billing, wallet, idempotency and 402 flow; agents need a protocol-native way to say "out of budget, here is the link".
- **Who pays and pricing:** Tool builders pay one-time $29 "Toll starter kit". Buyers pay credits for our own flagship tool (our product only): "is this component or regulation claim still true?" at 1 credit cached or 3 credits live-verified. Packs 100/500/2000 credits at $5/$20/$60. Flagship can be ClaimNotary-lite.
- **CREEM usage:** Per-agent customer with credits account. Each tools/call debits with idempotency_key = JSON-RPC request id. 422 insufficient_balance maps to payment-required. Checkout sells customerCredits pack that auto-grants. Catalog-as-code upsert by external_id, signed idempotent webhook, /v1/sandboxes keyless. Without CREEM no wallet, no 402, no pay-and-resume.
- **Keenable usage:** Flagship tools backed by search_web_pages (published_after/site) and fetch max_age_hours:0 for 3-credit live tier; every response has URL + acquired_at; credit cost derived from Keenable usage cost.
- **Bounty usage:** none.
- **Demo moment:** Claude Desktop or scripted agent calls tool 4 times, credits tick down; call 5 returns payment-required with checkout link; pay with 4111; agent says "credits granted" and finishes. Then Wael paywalls an unrelated MCP server with a 15-line wrapper.
- **Riskiest assumption:** Hosted test checkout completes quickly (human or Playwright); credits auto-grant works in sandbox; judges see middleware as more than glue. Overlaps ClaimNotary.
- **Team fit:** Wael middleware + pitch; Marcus concurrency-safe debit + race tests; Emils claim scoring; Olaf credits visual + video.
- **Policy risk:** Low. Credits only spendable in our own tools; software/SaaS, not marketplace.
- **Judge scores:** avg 3.13, feas 4, total 3.35.

**Judge best/worst**
- Best: CREEM half correct and central; pay-and-resume demo easy; fits Wael.
- Worst: Keenable is a thin payload deletable without breaking; crowded paid-MCP space; $29 kit unproven; overlaps ClaimNotary; headless checkout unverified.

**Skeptic 1 — KILLED.** Flaw: middleware already exists many times over (PayMCP, mcp-monetize, Perly Pay recipe, Tollstile @tollstile/mcp, Stripe agent-toolkit, Cloudflare paidTool, x402 @x402/mcp, xpay.sh, MCPay, Devpost "Meter"); CREEM's own docs publish the credits loop and Aperture reference app; JSON-RPC id as idempotency_key is a bug (client-chosen, replayable). Fix: drop middleware as product; lead with ClaimNotary-style flagship, pricing freshness tiers with receipts; generated per-call idempotency key; debit before call and reverse on failure ("no receipt, no charge"); credits.granted webhook resumes parked call; rename (Tollstile exists).

**Skeptic 2 — NOT KILLED.** Flaw: Keenable not central (demo's last beat shows deleting it changes nothing); flagship pricing is markup on Keenable fetches (API-reseller policy flag); JSON-RPC id idempotency collides across sessions (reused ids dedupe or 409); unverified whether auto-granted customerCredits land in same account you debit. Fix: make the flagship the product with several Keenable calls per answer, priced per verified outcome; server-side UUID per call; test in hour 1 whether checkout credits the same account (else manual credit in signed idempotent webhook, one path only); poll balance before resume; record fallback video.

**Skeptic 3 — NOT KILLED.** Flaw: headline product commodity and doesn't need Keenable; two muddled revenue lines; CREEM's own example idea ("an agent that sells to agents") so look-alikes expected; no physical anchor. Fix: swap product and plumbing: paid vertical tool (e.g. Machinery Regulation/component claims) as product, Toll as open-source delivery layer, drop $29 kit; Keenable-priced hold-then-capture; spike auto-grant with webhook fallback; record loop video by 16:30; shorten the unrelated-server beat.

---

## 5. Counterpunch — SURVIVES (1/3 kills)
**Bucket** main | **Avg** 3.47 | **Feas** 3 | **Total** 3.35

- **One-liner:** Watches competitors' pricing pages and mines public complaints for why their customers leave. When a competitor moves, drafts a counter-offer and, after one human approval tap, executes it as a real CREEM discount code and catalog change, with a webhook scoreboard of which offer converts. Merges Switch Kit.
- **User and pain:** Solo SaaS founders learn of a competitor's price cut or sunset three weeks late; no analyst or playbook; "we are cheaper" is weak without evidence. Why now: Lemon Squeezy sunsetting.
- **Who pays and pricing:** $19/mo per 3 watched competitors via CREEM subscription; $0.50 credits per drafted response; $29 "switch kit" per competitor; higher tier adds Slack/webhook alerts.
- **CREEM usage:** Discount codes on approval (percent, duration, max redemptions, expiry; SWITCH-PRICE, SWITCH-OUTAGE); catalog upsert + dry_run for price-match tier; checkout links with code pre-applied; signed webhook counts redemptions; subscription and credits sold via CREEM. Without CREEM it's an alert email.
- **Keenable usage:** Free Monitors (up to 100) with /versions diffs as trigger; Time Machine as_of baseline and "last 4 changes"; search published_after for the reason (launch post, funding, HN); SELECT SEM_EXTRACT ranks churn reasons across forums, changelogs, status pages with URLs.
- **Bounty usage:** none.
- **Demo moment:** Edit a labelled mock competitor page ("AcmeSend") from $19 to $12; ~20 s later dashboard shows diff, cited context, ranked churn reasons, proposed 3-month 20% code plus price-match tier. Approve, CREEM discount appears, test card pays, scoreboard +1 from webhook. Real historical hike replayed via Time Machine.
- **Riskiest assumption:** Monitors only see changes after creation so live trigger needs a mock page; review sites may be anti-bot, leaving Reddit/HN/blogs.
- **Team fit:** Wael agent + approval flow + pitch; Emils churn extraction + revenue heuristic; Marcus idempotent pipeline + scoreboard; Olaf diff visual + story.
- **Policy risk:** Low-medium. Discounts on founder's own product, no referral; aggregated themes only; describe as competitive research software.
- **Judge scores:** avg 3.47, feas 3, total 3.35.

**Judge best/worst**
- Best: both sponsors load-bearing with distinct jobs; human-approved executed action with conversion scoreboard; documented headless CREEM primitives; Lemon Squeezy hook.
- Worst: Monitors not real-time so "20 s" shaky; mock page makes loop circular; Time Machine gated; test-card payment no headless path; SELECT cached; commodity competitive intel; wide scope.

**Skeptic 1 — KILLED.** Flaw: nearly every piece ships (marketagent.ai, pricepul, saastrack, pricecopilot, Visualping workflow, competitor-intel-agent repo, approval-gated repricing Kwanta/Coordinsights, Stripe repricing MCP); Keenable's own competitor-watch recipe; CREEM already courts Lemon Squeezy switchers; Monitors run at most hourly; scoreboard +1 is our own test card; a code nobody sees converts nobody. Fix: deliver a cited "Switching from X?" page plus one CREEM checkout link per churn reason with conversion measured; margin guard from Time Machive history; drive live trigger with fetch max_age_hours:0 polling; drop Lemon Squeezy as why-now.

**Skeptic 2 — NOT KILLED.** Flaw: live loop runs against fictional "AcmeSend", so published_after search and SELECT churn themes have nothing real; 20 s claim relies on unchecked Monitor timing; Time Machine replay gated (403). CREEM side holds up (discounts need applies_to_products). Fix: labelled replica of a real competitor; pre-run SELECT churn themes cached; poll with fetch max_age_hours:0 and own diff, Monitors as always-on layer; fire Time Machine request at minute 1, Wayback fallback; attribute conversions by checkout metadata; two sandboxes; human types 4111, record fallback.

**Skeptic 3 — NOT KILLED.** Flaw: fictional competitor makes most important output not real; Time Machine replay unsecured; price moves are rare so $19/mo churns; change alerts commodity (Visualping $14/mo). Evidence: monitors/trigger API with live source could make 20 s feasible; versions judge change size. Fix: back the stand-in with a real category competitor's public data; probe /versions on 3-5 pages with known hikes; add frequent triggers (status incidents, sunset posts, complaint spikes); price against recovered MRR; run Monitor trigger and own live-fetch diff in parallel.

---

## 6. Cascade: cost-per-correct-answer router — SURVIVES (1/3 kills)
**Bucket** verda | **Avg** 3.5 | **Feas** 2.67 | **Total** 3.29

- **One-liner:** OpenAI-compatible gateway on a Verda CPU box routing across Flash, GLM and Kimi with a cheap difficulty probe, escalating on low confidence, and canonicalising agent conversations so Verda's prefix cache hits. Replayed benchmark shows Kimi-level accuracy at a fraction of the cost. Merges PrefixGuard.
- **User and pain:** Teams default to the frontier model for everything; long tool loops silently bust the cache (timestamps, reordered tool schemas, dropped reasoning_content), paying up to ~10x more on input tokens.
- **Who pays and pricing:** Engineering teams with 4-6 figure monthly LLM spend; hypothetical 15% of measured savings or flat fee per 1M routed tokens. Bounty-only.
- **CREEM usage:** none. **Keenable usage:** none.
- **Bounty usage:** Verda Inference API is the product: deepseek-4-1-flash, glm-5-4, kimi-k3-1-pro behind one router, reasoning_effort per tier, stream_options.include_usage for cost accounting; stable system/tool prefix, deterministic tool order, full assistant messages incl. reasoning_content; deployed on Verda CPU instance; process log with Kimi-only baseline, naive router, cascade iterations, cache-breaking mutations.
- **Demo moment:** Split screen replays 300 public benchmark prompts with Kimi-only vs Cascade tickers ($ and p95); bars land at ~equal accuracy at 3-5x lower cost per correct answer; 50-turn agent run shows cached-token share per turn and a timestamp toggle collapses hit rate.
- **Riskiest assumption:** Cheap probe must separate easy from hard; usage must expose cached-token counts; Kimi 60 RPM Tier 1 means paced replay.
- **Team fit:** Emils eval + probe; Wael gateway; Marcus canonicaliser + harness. 1-2 people.
- **Policy risk:** none.
- **Judge scores:** avg 3.5, feas 2.67, total 3.29.

**Judge best/worst**
- Best: Verda is the product; cache-bust toggle is a crisp moment; maps to Verda judging asks.
- Worst: no CREEM/Keenable so no top-40; probe unproven; 60 RPM; cached-token reporting unconfirmed; RouteLLM-style familiar.

**Skeptic 1 — KILLED.** Flaw: every part exists (RouteLLM, FrugalGPT, CRE-Router, Brick with 4.71x cheaper than always-Kimi, Prefixwise, cachedoctord, prompt-cache-lens, cache-aware routing from DigitalOcean/vLLM Semantic Router; hackathon winners ModelGate, Darwin Router). Fix: do not pitch a router; use Verda tiering inside the main-track product and report measured cost per task, cached-token share, p95 in the Verda process log; or publish a reproducible note on Verda cache behaviour.

**Skeptic 2 — NOT KILLED.** Flaw: PrefixGuard half needs per-request cached-token counts not confirmed in research; model ID wrong (deepseek-4-1-flash-1017); 3-5x relies on promo prices; GLM always thinks; scores zero toward top 40. Fix: test cached-token field in first 15 min (else controlled A/B via console balance); show list and promo cost; exact model ID; benchmark GLM at low effort vs Kimi, consider 2-tier; set reasoning_effort and max_tokens; request Tier 2; pre-run replay; 1-2 people only, ideally as the main track's LLM gateway.

**Skeptic 3 — NOT KILLED.** Flaw: bounty-only; router is commodity; 3-5x at equal accuracy fragile (Flash only ~6.7-8.3x cheaper at list, escalations pay twice; honest 1.5-2.5x). Evidence: Verda Anthropic-compat docs say usage.cache_read_input_tokens reports cache reads and Console shows cached tokens, so the cache half is measurable; cache lives up to 2 h. Fix: make cache canonicaliser the headline, router secondary; cut to 2-tier cascade with full cost-accuracy curve on checkable public set; run as inference layer under the main-track agent; start process log at minute 1.

---

## 7. Haggle: price-match as an API for machine buyers — SURVIVES (1/3 kills)
**Bucket** main | **Avg** 3.2 | **Feas** 3.33 | **Total** 3.23

- **One-liner:** Seller agent sells a digital dataset to buyer agents and mints a single-use CREEM discount code only when the buyer's competitor price evidence is verified live and historically with Keenable. Negotiation shown as a duel, settles on the buyer's checkout. Merges Haggle Arena.
- **User and pain:** Agent procurement is coming; sellers ignore price-matching, get gamed by fabricated quotes, or hand out blanket coupons that kill margin. Need machine-readable matching within a floor.
- **Who pays and pricing:** Buyer agents buy a weekly component-price benchmark at $49 list, matched down to $29 floor enforced in code. Sellers license Haggle at $99/mo, or $49/mo widget plus $0.50 credits success fee per closed haggle.
- **CREEM usage:** POST /v1/discounts (max_redemptions 1, 15-min expiry, applies_to_products, capped amount); checkout with discount_code; GET /v1/checkouts polling plus checkout.completed webhook; catalog-as-code list/floor prices; credits debited per closed haggle with idempotency_key.
- **Keenable usage:** Buyer submits competitor URL + price; seller verifies live price with fetch max_age_hours:0; Time Machine /versions catches a recently edited price; search finds a second independent source.
- **Bounty usage:** none.
- **Demo moment:** Split-screen duel: buyer lies with an edited-page claim, seller catches it with page-version diff; buyer cites a real page, price meter slides toward floor, gavel drops, 15-minute code minted; discounted test checkout paid with floor check.
- **Riskiest assumption:** Believable fake and real competitor pages that Time Machine and fetch handle predictably; judges accept discount minting as real negotiation.
- **Team fit:** Wael personas + protocol + guardrails; Emils evidence scoring + floor logic; Marcus race-safe minting; Olaf duel visual + video.
- **Policy risk:** Low. Own digital product, no payouts; avoid referral/cashback language.
- **Judge scores:** avg 3.2, feas 3.33, total 3.23.

**Judge best/worst**
- Best: both sponsors deletable-to-break; visual scripted duel; floor enforced in code.
- Worst: Time Machine can't show a page edited 5 min ago (gated, crawl captures only); staged pages; muddled pricing; thin buyer; no headless pay.

**Skeptic 1 — KILLED.** Flaw: shipping products and hackathon entries cover it (Flux AI Negotiation, Price Matcher, Mint Price Match with allowlist, Zipchat, NEGO, dzuluaga/agentcommerce with search-verified price matching, Capy vs Capy, PACT); edited-page attack is staged and allowlists already block it. Fix: verify claims about the past (rival priced X last week, via Time Machine as_of / SELECT history), or flip to a 30-day lowest-price guarantee where a Monitor triggers automatic CREEM refund/credit with a Keenable receipt. Check Paribus/Earny first.

**Skeptic 2 — NOT KILLED.** Flaw: "Time Machine catches page edited 5 min earlier" cannot work (crawl captures weeks apart, 403 until enabled, never reads live); buyer payment no headless route; second-source check may reject honest quote. Fix: base lie detection on live fetch vs claimed price, or stored copy vs live read, or Monitor baseline created in hour 1; Time Machine as bonus on 2-3 big pages; pre-confirm honest quote has two indexed sources; Playwright spike with human fallback; cap CREEM discount object itself.

**Skeptic 3 — NOT KILLED.** Flaw: demo centrepiece impossible with Keenable as written; price-matching targets physical SKUs (prohibited), forced onto a made-up dataset; equivalence of digital goods unaddressed; $0.50 fee thin. Fix: rebuild lie beat on empty Time Machine history / no independent second source / live vs indexed disagreement; use Time Machine on real deep-history pages; sell "verified competitive-switch discount" for SaaS/data merchants tied to Lemon Squeezy shutdown; charge share of margin kept; spike discount-checkout-webhook path in hour 1.

---

## 8. ClaimNotary: pay per verified claim, refunded when unprovable — SURVIVES (1/3 kills)
**Bucket** main | **Avg** 3.4 | **Feas** 2.67 | **Total** 3.22

- **One-liner:** Paid endpoint where agents submit a factual claim (price, spec, regulation status, lead time) and get a dated, cited verdict with a use-by date. Freshness priced in tiers (cached, live, hashed point-in-time attestation); credits come back automatically when "unverifiable". Merges Best Before, Proof of Page, Claimcheck and Receipts Oracle ledger side.
- **User and pain:** Procurement, quoting, compliance agents act on stale or hallucinated web facts; no way to cost or guarantee a fact; screenshots and Wayback make poor receipts.
- **Who pays and pricing:** Packs $10/$40/$150 with published rate and rollover. Cached verdict (24h) 1 credit, live (max_age_hours:0) 4, point-in-time attestation (sha256 + as_of) 8. Fewer than 2 independent sources = unverifiable, refunded. Keenable ~$4/1k calls so margin shown.
- **CREEM usage:** Customer-credits account per agent; debit idempotency_key = claim id; compensating credit (reference = claim id) on unverifiable; 422 to HTTP 402 with checkout link; customerCredits packs; signed idempotent top-up webhook; per-verdict meter event; keyless sandboxes; catalog-as-code.
- **Keenable usage:** Search published_after/site; fetch for exact text; max_age_hours:0 for live tier; Time Machine /versions + as_of for attestation; pre-run SELECT SEM_EXTRACT for cached tier in one vertical (robot-component specs); every verdict URL + acquired_at/as_of.
- **Bounty usage:** none (optional Verda cascade for stance extraction if cost-per-claim shown in under 1 hour).
- **Demo moment:** Buyer agent drafting a robot-cell BOM fires 6 claims: five green "milk carton" receipts, one UNVERIFIABLE with visible balance jump back; replay as of 1 Oct with hashed attestation; balance hits 0, 402, pay 4111, run resumes.
- **Riskiest assumption:** Time Machine enabled with history on demo pages (fallback Wayback CDX); 2-source rule must hold on ~20 scripted claims; no headless pay.
- **Team fit:** Emils extraction + scoring eval; Wael client + refund flow; Marcus vertical + idempotent debit; Olaf carton visuals + video.
- **Policy risk:** Low-medium. Sell cited data/verification reports as software; avoid lead-gen, enrichment, people/background checks, "legal evidence"; products, prices, regulations only.
- **Judge scores:** avg 3.4, feas 2.67, total 3.22.

**Judge best/worst**
- Best: both sponsors central and deletable; refund-on-unverifiable is real outcome-based billing; strong carton demo.
- Worst: scope merges four ideas; Time Machine gated; SELECT slow; 2-source rule undefined; thin wrapper no moat; 4111 needs Playwright.

**Skeptic 1 — KILLED.** Flaw: almost feature-for-feature exists (VerifyAPI $0.02 per claim with free unverifiable, tiers, Ed25519 receipts and auto top-up; ClaimGate; VERITY; 402oracle; Parallel Decisions API; point-in-time attestation tools jurat, witnessd, PageVerified); Keenable's own fact-check recipe; SF Promises already won. Fix: turn the use-by date into a warranty (Monitor per sold verdict; if source changes or Time Machine shows it wrong before expiry, CREEM auto-issues compensating credit and webhook alert); anchor in robot BOM / Machinery Regulation pack; name competitors in the pitch; drop hashed attestation as headline.

**Skeptic 2 — NOT KILLED.** Flaw: claims where freshness matters most (stock, lead time, distributor prices) are what Keenable handles worst (JS/anti-bot, Time Machine gated and shallow, Wayback empty); 2-source rule rarely holds for one vendor's stock; customerCredits + top-up webhook double-credit trap. Fix: fire Time Machine call in hour 1 and pick static pages with confirmed captures (EUR-Lex, datasheets); keep stock claim as the deliberate UNVERIFIABLE beat; publish expected refund rate and margin after refunds; single credit path; use native /reverse; ask CREEM at 10:30 workshop about account auto-creation.

**Skeptic 3 — NOT KILLED.** Flaw: 2-independent-source rule doesn't fit vendor-specific price/stock/lead time claims (would refund most and earn near zero); point-in-time replay needs a capture near that date; scope merges 4 ideas; credit rate unpublished (live verdict ~$0.016-0.03 cost). Fix: verdict rule by claim type (vendor claims against the one authoritative source, consensus claims need independent sources); non-refunded attempt floor; publish rate ($10 = 100 credits); probe /versions on ~20 pages; cut scope (drop meter and Verda, 1 vertical of ~20 pre-run claims, carton receipts only); record fallback by 16:30.

---

## 9. Pricing Graveyard — SURVIVES (1/3 kills)
**Bucket** main | **Avg** 3.4 | **Feas** 2.67 | **Total** 3.22

- **One-liner:** Before you price, see how dead competitors in your niche priced. Time Machine resurrects their vanished pricing pages; the agent builds your CREEM tiers around what killed them.
- **User and pain:** Pre-launch indie hackers copy survivors' pricing and miss what failed (unlimited AI plans, heavy-COGS free tiers, annual-only). Dead products' pages are gone, so benchmarks have survivorship bias.
- **Who pays and pricing:** $9 per graveyard report in CREEM credits, or $29 for report plus ready-to-pay CREEM store.
- **CREEM usage:** Report via checkout and credits, debited with idempotency_key; recommended tiers as catalog-as-code (validate, dry_run, upsert by external_id); test checkout; discount code on early-adopter tier; webhooks gate the full report.
- **Keenable usage:** Search with published_after/site finds shutdown posts; Time Machine /versions and as_of recover dead pricing pages (load-bearing: live fetch 404s); SELECT SEM_EXTRACT turns ~30 postmortems into one sourced table (model, last price, months to death, cause, URL).
- **Bounty usage:** none.
- **Demo moment:** Olaf's 3D fog graveyard; tombstones rise per dead competitor with price at death, Time Machine snapshot and live 404; clicking "Unlimited, $19/mo, dead 9 months later" explains the learned rule; CREEM store with three tiers appears and test checkout is paid.
- **Riskiest assumption:** Time Machine captures of small dead SaaS pages (depth unknown, gated); enough dead competitors per niche; small n means "evidenced patterns, not statistics". Wayback fallback.
- **Team fit:** Olaf graveyard + story; Emils pattern mining; Wael agent + CREEM; Marcus caching, token bucket, pipeline.
- **Policy risk:** Low. Cited data report plus software; avoid "consulting".
- **Judge scores:** avg 3.4, feas 2.67, total 3.22.

**Judge best/worst**
- Best: Time Machine genuinely load-bearing; closes research-to-tiers-to-checkout loop; tombstone hook.
- Worst: whole demo on gated/shallow Time Machine; SELECT cached; thin $9 buyer; "ready-to-pay store" policy risk; no headless pay.

**Skeptic 1 — NOT KILLED.** Flaw: no exact product, but each piece exists (Loot Drop, Failbunny, Debriefing pricing history, BigIdeasDB Pricing History Lab, SaaS Pricing Archive, graveyard hackathon visuals Lychgate etc.); causal claim "what killed them" is weak (few deaths caused by pricing); archive coverage thin (192 of 2,273 with pricing captured at two dates). Fix: controlled comparisons (dead vs surviving competitor same niche same date); pre-pick a niche with documented pricing deaths and real archive coverage, probe in hour 1; make the CREEM guardrailed tier output the twist; reframe as "survivor-matched pricing for AI products".

**Skeptic 2 — NOT KILLED.** Flaw: Keenable half can't be checked before 09:30 and is partly miswired (Time Machine gated; SELECT only reads live web, not as_of snapshots); $29 "ready-to-pay store" is policy risk (marketplace/services); test checkout no headless pay. Fix: fire Time Machine call at 09:30, probe versions on 30-50 candidate URLs, choose niche from hits; SELECT only for postmortems, get prices via Time Machine fetch as_of + LLM; tag price source; sell only report credits, write tiers into a per-founder sandbox with claim link; Playwright test in hour 1.

**Skeptic 3 — KILLED.** Flaw: product claims to know what killed them but postmortems almost never name pricing; Time Machine probably does no real work (gated, Wayback fills in). Evidence: of ~12 shutdown posts only 1 mentions pricing (and that case cuts against the pitch); niche query returned 15 results all about Mem; Keenable copies not_stored for several dead pricing pages; Wayback had 2 of 5; supp/changebot serve notices not 404s; keys-status shows Keenable unclaimed. Fix: drop the causality claim; sell a survivorship-corrected benchmark (dead and alive, how long each lasted, stated cause as separate column); SELECT over shutdown aggregators; Time Machine only as bonus after confirming ≥1 capture on ≥6 targets; broad pre-probed category; treat as fallback, not lead idea.

---

## 10. SourceCheck-NLI: a claim-evidence verifier that beats the LLM judge — SURVIVES (1/3 kills)
**Bucket** verda | **Avg** 3.25 | **Feas** 3 | **Total** 3.19

- **One-liner:** Fine-tune ModernBERT-large or DeBERTa-v3-large as a claim-vs-evidence verifier (supports, refutes, not enough info) on FEVER, VitaminC, SciFact plus synthetic numeric/date hard negatives; served on Verda and benchmarked against zero-shot Flash and Kimi judges on accuracy, p95 latency and cost per 10k checks.
- **User and pain:** Teams shipping cited AI answers need a check on every sentence; LLM judges are slow (1-5 s), costly and drift; off-the-shelf NLI fails on numbers and dates in short snippets.
- **Who pays and pricing:** $0.40 per 1k verifications vs ~$0.02 GPU cost, free 5k/month tier. No payment flow built.
- **CREEM usage:** none. **Keenable usage:** none.
- **Bounty usage:** GPU instance (A100/L40S) full fine-tune ~25-40 min on ~300k pairs; Inference API (Kimi, Flash) provides LLM-judge baselines and synthetic hard negatives; serverless container serves /verify. Macro-F1 on 1,000 held-out pairs split plain/numeric/date for base encoder, tuned encoder, LLM judges; process log records ablations.
- **Demo moment:** Paste AI paragraph and sources; each sentence lights green/amber/red in ~40 ms; swapped "12%" vs "21%" caught live; macro-F1 0.61 to ~0.88 vs ~0.85 Kimi; 40x faster, 50x cheaper.
- **Riskiest assumption:** Tuned encoder must match/beat a frontier judge on numeric/date subsets; public datasets may not transfer to messy web snippets. Fallback: cheap first-pass filter.
- **Team fit:** Emils training/eval; Marcus latency; Wael MCP wrapper (could power ClaimNotary); Olaf highlight UI.
- **Policy risk:** none.
- **Judge scores:** avg 3.25, feas 3, total 3.19.

**Judge best/worst**
- Best: Verda is the substrate; measurable accuracy/latency/cost table; Emils owns it.
- Worst: zero main-track integration, pulls whole team; routine NLI fine-tune; invented numbers; self-generated negatives; cold starts and Kimi 60 RPM.

**Skeptic 1 — KILLED.** Flaw: thesis already published and shipping (MiniCheck, Bespoke-MiniCheck API, Vectara HHEM, LettuceDetect, Qualifire Paladin, attest-grounding-large with the same chart, groundcheck ModernBERT for number/date flips, Factiverse arXiv 2606.08605); no CREEM/Keenable so zero main-track integration. Fix: don't run standalone; make it the verifier stage inside ClaimNotary (Keenable evidence, Verda /verify, CREEM per-1k debit); or benchmark against MiniCheck/HHEM/LettuceDetect/attest-grounding on LLM-AggreFact plus new numeric/date pairs from real Keenable-fetched snippets.

**Skeptic 2 — NOT KILLED.** Flaw: no CREEM/Keenable and whole team assigned (brief: everyone builds with both; Verda optional extras); numeric/date held-out subsets built by same swap generator as training negatives, so win is circular; MiniCheck prior art. Verda plan itself available (GPU A100 $2.55/h, L40S $2.08/h; Tier 1 Kimi 60 RPM, Flash 100 RPM). Fix: subsystem of main-track product (Emils + part of Marcus only); train on FEVER/VitaminC/synthetic, test on VitaminC real revisions, LLM-AggreFact, 150-300 hand-labelled Keenable snippets; add MiniCheck baseline; Kimi low reasoning and streaming; regex-generated swaps; Tier 2 at minute 1; min replicas 1; drop SciFact (CC BY-NC).

**Skeptic 3 — NOT KILLED.** Flaw: "beats the LLM judge" is old news and circular; 0.61 base is a strawman vs free MoritzLaurer DeBERTa/MiniCheck/HHEM checkpoints; Kimi catches 12% vs 21% anyway; no top-40 path. Fix: honest baselines (off-the-shelf checkers, Flash/Kimi with explicit reasoning_effort and max_tokens ≥4k), start from NLI-pretrained checkpoint; out-of-distribution eval with a different generator for test negatives; reframe headline as Verda cascade (encoder checks all, escalate low-confidence to Kimi) with Pareto chart; check GPU/coupon at 09:30; staff Emils + Marcus only.

---

## 11. CE-Ready: Machinery Regulation readiness on EU-hosted Verda — SURVIVES (1/3 kills)
**Bucket** combo-verda | **Avg** 3.17 | **Feas** 3 | **Total** 3.13

- **One-liner:** Robot and machine builders upload a BOM or datasheet and get a cited EU Machinery Regulation gap checklist as a "robot passport" with readiness score and countdown to 20 Jan 2027. Watch tier re-runs when standards/guidance change. Open-weight models on EU-hosted Verda read it with the regulation text in a cached prompt prefix. Merges Machinery Reg Clock, Regulation Clock, Robot Passport.
- **User and pain:** Small EU robotics/AMR/cobot/machinery firms facing a hard deadline with no compliance analyst; standards (ISO 10218, ISO 13849, EN 60204) scattered and changing; BOMs confidential so they won't paste into US chat tools.
- **Who pays and pricing:** EUR 19 per report or EUR 69 for 5-pack; "regulation changed, re-run" refresh 1 credit; $49/mo Watch tier per product line. Cost ~EUR 0.05-0.15 per report (cached prefix + ~15 Keenable calls), margin >85% shown; vs EUR 5-20k consultant.
- **CREEM usage:** Digital-product checkout with customerCredits on 5-pack (auto-grant, no double credit); debit per report/refresh with idempotency_key; subscription Watch tier via subscription.active webhook, change-triggered re-runs debit credits; signed webhook triggers generation; /v1/catalog/validate; CREEM as MoR handles EU VAT.
- **Keenable usage:** Search on eur-lex.europa.eu, ec.europa.eu, standards lists, notified-body pages with published_after; fetch up to 20 URLs per call; SELECT SEM_EXTRACT/SEM_MATCH maps requirements to standards and OJEU status; Time Machine as_of = user's last review date for "changed since" diff; Monitors drive paid refresh.
- **Bounty usage:** Verda Inference long-context reading: Flash bulk clause extraction, Kimi (low reasoning) gap analysis; byte-stable regulation prefix for ~10x cache-read discount, measured cached-vs-uncached cost per report as headline; EU-hosted zero-retention privacy argument; CPU instance hosts app and webhook receiver.
- **Demo moment:** Marcus pastes datasheet for fictional "Aalto-Arm 7" AMR; 3D arm with requirement badges igniting, each with source and as_of; panel "cached prefix hit 94%, cost EUR 0.06, price EUR 19"; Time Machine toggle shows "requirement text changed on 14 Oct" and 3 rows go red; passport stamps "Ready 71%"; Watch subscription bought.
- **Riskiest assumption:** Time Machine gated/shallow on EUR-Lex pages (pre-seed 3 changes honestly); cache claim depends on Verda exposing discount; compliance framing can read as regulated service.
- **Team fit:** Marcus domain + datasheets; Emils clause extraction + cache-aware layout + cost measurement; Wael agent + CREEM; Olaf passport + 3D + countdown.
- **Policy risk:** Medium. Consulting/regulated services edge; frame as software-generated checklist, "not legal advice", never certification; Software & SaaS category.
- **Judge scores:** avg 3.17, feas 3, total 3.13.

**Judge best/worst**
- Best: strong why-now and physical-world framing; EU-hosted privacy argument; Keenable differentiators and customerCredits headless.
- Worst: Time Machine/Monitors/SELECT gated or slow so Watch tier rests on pre-seeded changes; Verda cache stats unconfirmed; LLM compliance hallucination and policy risk; no baseline for gap correctness.

**Skeptic 1 — KILLED.** Flaw: already exists (Apify "EU Machinery Regulation 2023/1230 Technical File Gap Checker", KollGuard physical-AI with countdown and readiness score, CE-Copilot EUR 119/mo with weekly OJEU comparison, Certivo, Reglyr, Roboticks standards feed, REGMAC on-prem LLMs; open-source openconformity); standards paywalled; value drops after 20 Jan 2027. Fix: drop generic checklist; narrow angle of an Art. 18 "substantial modification" gate per firmware/ML release (decide whether update triggers new conformity assessment; per-release CREEM credits with idempotency_key = release SHA); check Roboticks first. If kept, name Apify/KollGuard/CE-Copilot in the pitch and show a measured advantage.

**Skeptic 2 — NOT KILLED.** Flaw: Keenable close to bolted-on (regulation text is static cached prefix; only "changed since" depends on Keenable, resting on gated Time Machine and Monitors-only-forward); "requirement text changed on 14 Oct" would be a pre-seeded fake; cost panel understated (realistic EUR 0.20-0.50); zero-retention unsupported by research; standards paywalled; SELECT slow. Fix: per-component DoC and standards citation status via Keenable search/fetch in every report; Annex III only in prefix; recast "changed since" as new documents since as_of via published_after; Time Machine as bonus; pre-run SELECT table; measure real cost at list; say "EU-hosted" not "zero-retention".

**Skeptic 3 — NOT KILLED.** Flaw: flagship demo beat invented (regulation text hasn't changed; Keenable deletion doesn't break checklist) and near-identical tools exist (Apify actor, MachineSafe, ArtemLEX, CERTAIN, MVO-GO!, Safexpert, CEM4). Evidence: Decision (EU) 2026/2015 of 4 Sep 2026 adds 67 references incl. EN ISO 10218-1/-2:2025 and repeals 2023/1586 effective 20 Jan 2027; as of late Nov no harmonised standard cited under the Regulation; first list expected before year end; NANDO PDF indexed. Fix: per-BOM-line live citation status with URL and acquired_at as the demo ("0 cited standards as of today, checked live"); Watch tier sold on the real coming Commission list; Monitor on that page; Time Machine only if versions return depth; cut SELECT and simplify 3D; prep a one-liner vs Apify/ArtemLEX.

---

## 12. Branchline — SURVIVES (1/3 kills)
**Bucket** combo-boat | **Avg** 3.11 | **Feas** 2 | **Total** 2.83

- **One-liner:** Due-diligence agent treating a claim as a fork tree. Each hypothesis gets its own VM branch with evidence folder and hash-signed receipt; branches finding nothing are pruned; buyer's CREEM credits escrowed per branch and refunded on prune. Grafts Receipts Oracle isolation and receipts.
- **User and pain:** Procurement and VC analysts checking claims ("ISO-certified", "used by 40 hospitals", "SOC2 since 2023"); one sequential agent anchors on first answer and leaves no audit trail.
- **Who pays and pricing:** Quick case 40 credits ($4) for 8 branches; Deep 200 credits ($20) for 40 branches; debited per branch spawn, returned on prune; published rate.
- **CREEM usage:** Prepaid customerCredits; each branch one debit idempotency_key = branch_id; 422 stops tree growth; prune credits back with own idempotency key; checkout top-up; signed webhook grants credits.
- **Keenable usage:** Each branch runs search/fetch with published_after and max_age_hours:0; Time Machine as_of checks claim existed on claimed date; SELECT SEM_MATCH checks claim against many pages; every verdict URL + as_of.
- **Bounty usage:** Fork-tree semantics fit boat's disk-only snapshots (branch state is a git repo of evidence files); branch VM does CPU work (headless render, PDF/table parsing, extraction, isolated buyer code). Benchmark vs sequential agent and thread pool at equal token budget on 20-claim set with seeded false claims: time-to-verdict, recall, fork latency, cost per verdict.
- **Demo moment:** Type "Acme Robotics claims SOC2 and 40 hospital customers"; tree grows live, branches go green/grey, balance ticker drains and refunds; planted forged claim caught by Time Machine branch; tree 70 s vs 9 min sequential plus offline hash-verifiable receipt.
- **Riskiest assumption:** Fleet speedup must not be capped by Keenable 10 rps or Verda Tier 1; fallback show CPU-bound branch work and cap at ~8 branches.
- **Team fit:** Wael agent + MCP + credit mechanic; Emils 20-claim benchmark; Marcus scheduler + prune + isolation; Olaf tree render + video.
- **Policy risk:** Low-medium. Claims limited to companies and products, never individuals; avoid enrichment wording.
- **Judge scores:** avg 3.11, feas 2, total 2.83.

**Judge best/worst**
- Best: deep CREEM/Keenable use, live tree demo with balance ticker, receipts.
- Worst: boat leg bolted on (I/O-bound, thread pool matches); scope far too big; refund-on-prune odd pricing; fake "Acme" and Time Machine cannot be caught; crowded diligence space.

**Skeptic 1 — KILLED.** Flaw: every judged part already exists (Parallel.ai vendor validation, Coverbase Claim Check, Vective, QUORUM, algorithm.reviews signed receipts, SF Promises Keenable winner with SHA-256 receipts, Multiverse fork-tree hackathon, Morph Infinibranch, hypotree, Arbor, pipeworx archive tools); CREEM escrow is standard reserve/confirm; refunding pruned branches biases toward "verified"; VM per branch unjustified (I/O-bound); public web can't settle SOC2. Fix: narrow to claims public web can settle (certification registries, customer logos, price/spec on supplier pages); make Time Machine the core detection of backdated/edited claims; charge per verdict regardless, refund only "could_not_verify"; remove boat from main track unless branch work is truly CPU-bound. Prefer a different concept.

**Skeptic 2 — NOT KILLED.** Flaw: demo moment cannot work ("planted forged claim" on fictional Acme vs Time Machine which only returns real crawls and is 403-gated); 70 s vs 9 min comes from parallel LLM/search a thread pool also gets, capped by Keenable 10 rps and Verda 60 RPM; boat starts capped (trial 5/min, $20 12/min). Also customerCredits + webhook double-grant; "escrow" isn't a primitive; vertical #3 diligence lookups "RESTRICTED, edge of PROHIBITED". Fix: real companies with real page changes and dated false claims; probe versions after flag; pre-run SEM_MATCH once; single credit path, /reverse for prunes; refund only duplicates/budget cutoffs; packs ≥$20; build thread-pool tree first, boat only for CPU/untrusted work with saved-snapshot template and $100+ plan; cap live tree at 8 branches.

**Skeptic 3 — NOT KILLED.** Flaw: VM-per-hypothesis will tie or lose to thread pool; "Acme Robotics" planted claim can't be caught (no captures, not indexed); refunding pruned branches muddies economics. Evidence: boat fork disk-only, starts per minute limits, IPv4-only Keenable/Verda endpoints, SEM_MATCH via SELECT slow. Fix: asyncio branch tree with per-branch evidence folder and hash receipts; real well-known company whose page changed, probe versions in hour 1, Wayback fallback marked; SEM_MATCH as cached pre-step; flat price per case, refund only never-run branches; headline recall on seeded-false-claim benchmark vs single-chain agent at equal token budget, not fleet speedup.
