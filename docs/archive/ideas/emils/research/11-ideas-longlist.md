> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Ideas longlist (scored)

Sorted by bucket, then total. Avg = mean judge score /5; Feas = feasibility /5; Total = combined score.
Written 3 Dec 2026. Judge points below are condensed from 3 judges per idea.

## Table

| Bucket | Name | One-liner | Avg /5 | Feas /5 | Total |
|---|---|---|---|---|---|
| main | Hardcap: research you buy by the confidence point | Research agent with a hard CREEM credit budget per question; buys Keenable queries one at a time, stops when confidence stops moving | 3.27 | 4 | 3.45 |
| main | Toll: a CREEM paywall for any MCP server | MCP middleware debiting CREEM credits per tools/call; out of credits returns payment-required + checkout link; pay and resume | 3.13 | 4 | 3.35 |
| main | Counterpunch | Watches competitor pricing pages + churn complaints; after one approval tap mints a real CREEM discount/catalog change with webhook scoreboard | 3.47 | 3 | 3.35 |
| main | Haggle: price-match as an API for machine buyers | Seller agent mints single-use CREEM discount only when buyer's competitor price evidence is verified via Keenable | 3.2 | 3.33 | 3.23 |
| main | ClaimNotary: pay per verified claim, refunded when unprovable | Dated, cited claim verdicts with freshness tiers; credits refunded on 'unverifiable' | 3.4 | 2.67 | 3.22 |
| main | Pricing Graveyard | Time Machine resurrects dead competitors' pricing pages; agent builds CREEM tiers around what killed them | 3.4 | 2.67 | 3.22 |
| main | Shrinkflation Radar | Cited ledger of how AI/SaaS plans quietly shrink; pay credits to audit vendor pricing history | 3.13 | 3 | 3.10 |
| main | IPID Atlas | Cited comparison of every insurer's IPID/wording, Time Machine shows what changed | 3.13 | 3 | 3.10 |
| main | Drift | Paid MCP endpoint telling coding agents what changed in a library's docs/API/pricing since a date | 3.2 | 2.67 | 3.07 |
| main | BOM Radar | Upload a robot BOM, get cited supply-risk report per line; 3D exploded arm glows by risk | 3.3 | 2.33 | 3.06 |
| main | BoQ Carbon | Construction BoQ to cited embodied-carbon table from live EPDs; flags expired EPDs | 3.13 | 2.67 | 3.02 |
| main | Loss Evidence Pack | Dated, cited public-web evidence dossier for insurance loss events, incl. pre/post-loss page state | 3.0 | 3 | 3.00 |
| main | Rig Check | Cited venue tech-spec pack for touring visual artists with 3D stage preview | 3.0 | 2.67 | 2.92 |
| main | Lab Price Mirror | Dental lab price list PDF scored against sourced market prices | 3.1 | 2.33 | 2.91 |
| main | Fare Cap Oracle | Per-request cited legal max taxi fare/surcharge by city and hour | 2.87 | 3 | 2.90 |
| main | Crowd Test: a wind tunnel for agent-facing pricing | 50 synthetic buyer agents test your CREEM sandbox store pricing | 3.07 | 2.33 | 2.88 |
| main | CBAM Cost Clock | CBAM certificate liability + ETS shipping surcharges per shipment, cited and re-priced live | 2.97 | 2 | 2.73 |
| main | Exodus | Paste a Lemon Squeezy store URL, get a CREEM sandbox mirror + webhook shim | 2.93 | 2 | 2.70 |
| main | Margin Floor | Keeps AI-SaaS credit price above COGS; Keenable tracks provider prices, CREEM reprices | 2.73 | 2 | 2.55 |
| combo-verda | CE-Ready: Machinery Regulation readiness on EU-hosted Verda | Cited Machinery Regulation gap checklist as robot passport, open-weight models on Verda with cached prefix | 3.17 | 3 | 3.13 |
| combo-verda | BidSieve: cascade-priced tender triage | Flash triages hundreds of tender notices, Kimi deep-reads top 3; CREEM credits price cascade and refund expired | 3.11 | 3 | 3.08 |
| combo-verda | CostPlus: price your AI feature from measured Verda cost | Runs workload on Verda, pulls competitor prices from Keenable, writes tiers into a CREEM sandbox | 3.11 | 2.67 | 3.00 |
| combo-verda | LastBuy: BOM end-of-life radar with a Verda sweep budget | Continuous PCN/EOL watch per BOM; Flash extracts, CREEM subscription metered by lines | 2.78 | 3.33 | 2.92 |
| combo-boat | Branchline | Due-diligence agent as fork tree of VM branches, credits escrowed per branch and refunded on prune | 3.11 | 2 | 2.83 |
| combo-boat | Clause Farm | Machinery Regulation clauses run as scenarios vs customer control code in forked VMs | 3.0 | 2 | 2.75 |
| combo-boat | Tierstorm | VM fleet renders competitor pricing pages, then pays all generated CREEM tiers concurrently | 2.94 | 2 | 2.71 |
| boat | Firecracker Fork: the memory-fork boat doesn't have | Firecracker memory snapshot restore inside a boat VM: hundreds of hot clones in ms | 3.89 | 2.33 | 3.50 |
| boat | MPC at a Million: AVX-512 batched QP solver fleet vs OSQP | Batched AVX-512 MPC solver vs looped OSQP, scaled over forked VMs | 3.67 | 3 | 3.50 |
| boat | Cubestorm: work-stealing cube-and-conquer SAT fleet | SAT cubes farmed over 100-300 VMs with straggler re-cubing | 3.33 | 2.5 | 3.13 |
| boat | Nanoserve: no-libc io_uring KV store vs Redis | 20 KB io_uring KV server, sharded across forked VMs | 3.11 | 2 | 2.83 |
| boat | Tern: a 40 KB no-libc inference engine vs llama.cpp | AVX-512 VNNI small-model engine vs pinned llama.cpp | 3.0 | 2 | 2.75 |
| verda | Cascade: cost-per-correct-answer router | OpenAI-compatible gateway routing Flash/GLM/Kimi + prefix-cache canonicaliser | 3.5 | 2.67 | 3.29 |
| verda | SourceCheck-NLI: claim-evidence verifier that beats the LLM judge | Fine-tuned encoder claim verifier vs Flash/Kimi judges | 3.25 | 3 | 3.19 |
| verda | PricingPage-3B: distilled tier extractor | Distil Kimi into LoRA 3-4B model for pricing-page JSON, serverless break-even | 3.5 | 2 | 3.13 |
| verda | Latvian-Ear: low-resource speech recognition fine-tune | Fine-tune Whisper on Latvian, serve on Verda serverless | 3.17 | 2.33 | 2.96 |
| verda | Nord-Cast: fine-tuned Finnish grid-price forecaster | Fine-tune a time-series foundation model on Finnish prices, serve 24h forecast | 2.92 | 3 | 2.94 |

## Per-idea judge notes (best / worst)

### MAIN

**Hardcap** (3.27 / 4 / 3.45)
- Best: CREEM load-bearing and testable (credit balance = budget, idempotent debits, 422 as hard stop); side-by-side easy vs hard demo is clear; no browser payment needed; Keenable visibly drives stop/continue.
- Worst: unit economics shaky (Keenable bills every call, buyer only pays for used sources; usage.cost field unconfirmed); LLM confidence stop rule looks arbitrary; plain search/fetch only; thin crowded business, no physical anchor; meter ingest decorative.

**Toll** (3.13 / 4 / 3.35)
- Best: CREEM half correct and central (per-agent credits, idempotency_key = JSON-RPC id, 422 to payment-required); pay-and-resume demo with 15-line wrapper is easy to show; fits Wael.
- Worst: Keenable is a thin payload, deletable without breaking the paywall; business weak ($29 kit unproven, crowded paid-MCP space: Stripe MPP, Cloudflare, Nevermined, x402); overlaps ClaimNotary; headless checkout unverified; no physical anchor.

**Counterpunch** (3.47 / 3 / 3.35)
- Best: both sponsors load-bearing (Monitors, versions diff, Time Machine, search, SELECT vs discount code, catalog dry_run, webhook); human-approval-then-execute guardrail pattern; Lemon Squeezy sunset hook; CREEM primitives documented headless.
- Worst: Monitors not real-time push so 20 s diff claim is shaky; Time Machine gated; mock competitor page makes loop circular; test card payment has no headless path; SELECT must be cached; competitive-intel is commodity (Crayon, Klue, Visualping); scope wide; pure SaaS.

**Haggle** (3.2 / 3.33 / 3.23)
- Best: both sponsors deletable-to-break; duel demo (lie caught, price slides to floor, gavel, 15-min code) is visual and scriptable; floor enforced in code, audit trail.
- Worst: Time Machine cannot catch a page edited 5 minutes ago (only crawler captures, gated 403); staged fake pages visible; muddy pricing ($49 dataset, $99/mo, $49 widget, $0.50 fee); thin buyer, no physical anchor; checkout needs human/Playwright; puppet-show risk.

**ClaimNotary** (3.4 / 2.67 / 3.22)
- Best: both sponsors central and deletable; refund-on-unverifiable is real outcome-based billing (compensating credit); milk-carton receipts + balance jump is a strong demo; fits SF Promises pattern.
- Worst: scope is a merge of four ideas; Time Machine gated with unknown depth (attestation tier and 1 Oct replay at risk); SELECT MCP-only/slow; 2-independent-source rule undefined; thin wrapper, no moat; 4111 payment needs Playwright/human; too many demo beats.

**Pricing Graveyard** (3.4 / 2.67 / 3.22)
- Best: Time Machine genuinely load-bearing (dead pages 404 live); closes research to CREEM tiers to test checkout loop; tombstone demo hook for Olaf.
- Worst: whole demo rests on gated, possibly shallow Time Machine (Wayback fallback kills differentiator); SELECT cached; small n per niche makes rules anecdotes; $9 pre-launch indie buyer thin; checkout no headless pay; "ready-to-pay store" policy risk.

**Shrinkflation Radar** (3.13 / 3 / 3.10)
- Best: Keenable central and cited (SELECT, Time Machine as_of, Monitors, cell-level URL + as_of); shrinking-limits animation and "500 to 150 requests" headline is memorable; idempotent per-change debit correct.
- Worst: core depends on Time Machine history of small SaaS pricing pages (gated, unknown); SELECT pre-run so animation is canned; one-off audits, little repeat; pay-per-change has no real history in one day; public data (Wayback) and crowded change-detection; no physical anchor.

**IPID Atlas** (3.13 / 3 / 3.10)
- Best: CREEM and Keenable each do own job (customerCredits auto-grant, idempotent debit, 402 top-up; SELECT/SEM_EXTRACT table, Time Machine diff); cell-level citations; Emils insurer background.
- Worst: Time Machine October-exclusion diff may have no data (gated, unknown depth); SELECT pre-cached so credit gates a static table; pure software data aggregation, small niche; Finnish PDFs inconsistent; two pricing models blur story.

**Drift** (3.2 / 2.67 / 3.07)
- Best: both sponsors load-bearing; Time Machine as_of diff is the product; 200-parallel-call no-overdraw test hits CREEM CTO taste; top-up link demo.
- Worst: headline depends on gated Time Machine; too many pieces for a day; free tools like Context7 anchor willingness to pay; no physical anchor; fallback (Wayback/Monitors) guts demo; pay step no headless route.

**BOM Radar** (3.3 / 2.33 / 3.06)
- Best: strong visual demo (3D exploded arm), physical-world anchor and Marcus credibility; per-line credit debit with idempotency_key and 422 mid-BOM top-up; cited cells.
- Worst: distributor pages JS-heavy/bot-blocked, Time Machine gated and shallow so "+22% in 90 days" may be fabricated; too much scope; SELECT pre-run only; Octopart/Findchips/Z2Data exist; small one-off buyer.

**BoQ Carbon** (3.13 / 2.67 / 3.02)
- Best: Keenable central (cited numbers, Time Machine EPD revisions); construction anchor fits Transition/Project A; outcome-based billing (unresolved lines not charged); Wael/Olaf warm on domain.
- Worst: SELECT MCP-only/slow so "lines resolving live" is fake or slow; Time Machine gated; fuzzy BoQ-to-EPD matching; per-line cost under SELECT $0.10 exceeds price; One Click LCA/EC3 incumbents; curated 25-line demo looks hand-picked.

**Loss Evidence Pack** (3.0 / 3 / 3.00)
- Best: Keenable central and correct (date-bounded search, live fetch, Time Machine versions as integrity trail); reversal-on-empty-run billing hook; physical-world angle.
- Worst: hero shot depends on Time Machine coverage of small local-business pages (thin, gated); CREEM close to bolted-on prepaid counter; reversal not a documented primitive; insurers won't trust scraped dossier; near people-search/background-check policy line; Verisk/CoreLogic incumbents.

**Rig Check** (3.0 / 2.67 / 2.92)
- Best: concrete visual demo (true-scale 3D stage, cited banner, 4K vs LED wall flag); Olaf's 3D skill; every number has URL + acquired_at; clean data/report policy.
- Worst: extraction accuracy on messy venue PDFs, one wrong dimension visible; SELECT cached and Time Machine history unproven; tiny niche, $9 packs; resolution check is one-line math; CREEM only plain debit loop.

**Lab Price Mirror** (3.1 / 2.33 / 2.91)
- Best: strong demo (green/amber/red lines, click to source pages); Olaf is real dental-lab domain expert; deep Keenable use; sound CREEM design (debit with refund, subscription, discount).
- Worst: dental labs mostly quote by request so data sparse; Time Machine gated; Monitors only see pages after creation; SELECT cached to seeded PDF lines; muddled pricing; PDF parsing + normalisation scope too wide; no physical-world angle for VCs.

**Fare Cap Oracle** (2.87 / 3 / 2.90)
- Best: best-proven headless CREEM loop (100 to 99 to 0 to 402 to pay); Wael runs a taxi company so pain and voice demo are credible; citations with URL + acquired_at.
- Worst: municipal decrees are multilingual PDFs, wrong legal-cap answer worse than none; Keenable collapses to hand-verified rows for 5-8 cities (deletable); Time Machine gated, SELECT cached; $0.02 per lookup thin, rules change rarely; thin lookup API, low creativity; telephony failure point.

**Crowd Test** (3.07 / 2.33 / 2.88)
- Best: strongest-part demo: 50 buyer dots flowing through price tiers, revenue curve, real sandbox flip; uses keyless sandbox, catalog dry_run, credits headlessly; sourced competitor price table.
- Worst: simulation does not need CREEM or Keenable (judge can swap for a dict); demand invented and circular; indie devs rarely pay $19; voice mode latency; scope too big; no physical angle.

**CBAM Cost Clock** (2.97 / 2 / 2.73)
- Best: Keenable load-bearing (live EUA price, SELECT, Time Machine phase-in, Monitors); credits per line; physical supply-chain framing; live cost-of-answer margin line.
- Worst: CBAM correctness (CN mapping, default values, phase-out) easy for an expert to fault; carrier notices PDFs/logins; two products merged; Time Machine gated, SELECT slow; consultants/incumbents; adjacent to tax/customs policy; mostly mocked by 18:00.

**Exodus** (2.93 / 2 / 2.70)
- Best: webhook translator + test battery plays to Marcus and CREEM judging; credible 31 Mar 2027 deadline; sandbox self-provisioning and catalog upsert headless.
- Worst: Time Machine grandfathered-price recovery may return nothing; LS payload mapping unverified, no real store to test; shrinking one-off market, LS/Stripe official tools; reads as CREEM marketing demo; scope wide; 4111 checkout no headless path; "migration service" policy edge.

**Margin Floor** (2.73 / 2 / 2.55)
- Best: CREEM primitives used correctly (upsert with dry_run, customerCredits, 422, webhook); dry_run diff with cited sources is a clear approval-gate beat.
- Worst: stacks every unproven Keenable dependency (Time Machine gated, JS pricing pages, SELECT slow, Monitors only forward); scope too wide; providers rarely change prices, founders can reprice by hand; "billed when delivered" has no CREEM mechanism; mid-flight repricing consistency unaddressed.

### COMBO-VERDA

**CE-Ready** (3.17 / 3 / 3.13)
- Best: hard deadline and physical-world fit (Marcus credibility); EU-hosted Verda privacy argument; measured cached-vs-uncached cost per report; customerCredits + idempotent debits headless.
- Worst: Time Machine gated/shallow so "changed since" is pre-seeded; Verda cache stats unconfirmed; ISO standards paywalled; regulated-service/hallucination risk; Watch subscription hard to demo headless; merges three ideas; near-identical competitors exist.

**BidSieve** (3.11 / 3 / 3.08)
- Best: Verda cascade (Flash triage, Kimi on top 3) with measured waterfall vs Kimi-only; sound unit economics; CREEM debit-per-action; construction/industrial buyer fits physical lens.
- Worst: Time Machine refund hook contrived (live fetch shows amendment anyway); meters need live subscription; tender documents login-gated/PDF-only; 120 real notices and labelled eval is a lot; Keenable is plain search/fetch; free portal alerts and crowded; policy edge near lead-gen.

**CostPlus** (3.11 / 2.67 / 3.00)
- Best: Verda genuinely load-bearing (measured cost per task across Flash/GLM/Kimi sets price floor); closes research to tiers to live CREEM sandbox loop.
- Worst: clicked test checkout needs browser path; SELECT cached, Time Machine gated and shallow; competitor pages JS-heavy; EUR 29 one-off, weak retention; consulting-edge; five-stage chain, Verda benchmark is mostly token arithmetic, not production cost.

**LastBuy** (2.78 / 3.33 / 2.92)
- Best: distinct sponsor roles; Monitors + Time Machine /versions evidence receipt ("Active to NRND on date X"); physical supply-chain framing; Flash bulk extraction priced by measured cost per sweep.
- Worst: Time Machine gated; Monitors have no history on day 1 so demo needs curated/pre-seeded set (staged); CREEM meters need live browser-paid subscription; Verda Flash extraction is commodity; overlaps BOM Radar; Octopart/Z2Data/SiliconExpert crowded.

### COMBO-BOAT

**Branchline** (3.11 / 2 / 2.83)
- Best: deep CREEM/Keenable use (per-branch debit, 422 brake, refunds, Time Machine as_of, URL + as_of); live tree demo with balance ticker; fork-tree fits boat snapshots.
- Worst: boat leg bolted on: branch work is I/O, a thread pool matches speedup, capped by Keenable 10 rps and Verda limits; scope far too big (scheduler, VMs, receipts, benchmark); refund-on-prune makes pricing odd; Time Machine and fake "Acme" claim cannot be caught; crowded diligence space.

**Clause Farm** (3.0 / 2 / 2.75)
- Best: Boat fan-out maps directly to fork-300-VMs with measurable baselines; physical-world anchor with 20 Jan 2027 why-now; red/green clause board with replay; Marcus fit.
- Worst: toy physics + firmware cannot yield credible pass/fail vs regulation clauses (mostly documentation/risk-assessment); standards paywalled; Boat start caps make 300 forks minutes-long; SELECT and Time Machine gated; regulated-services policy edge; $49 checkout needs browser; overlaps CE-Ready.

**Tierstorm** (2.94 / 2 / 2.71)
- Best: 100-tile fleet wall with measured "94 s vs 31 min"; Boat genuinely load-bearing; checks exactly-one credit grants under concurrent load (CREEM CTO taste).
- Worst: 100 VMs collides with starts/min caps (12/min on $20 tier); headless Chromium may not get through hosted checkout; Time Machine gated; far too big a scope; commodity pricing intel; load-testing own sandbox is an invented pain.

### BOAT

**Firecracker Fork** (3.89 / 2.33 / 3.50)
- Best: goes deep on the gap boat names (disk-only snapshots, no memory fork); measured against boat fork, cold boot, Docker; trace hashes prove shared past; clear visual; Marcus fit.
- Worst: nested KVM snapshot restore on shared vCPUs may be 50-100+ ms and flaky; 200-clones-in-under-a-second unproven; per-clone identity (tap, vsock, RNG) collisions; Marcus is the only one who can do it; outside top 40; Morph/CodeSandbox prior art.

**MPC at a Million** (3.67 / 3 / 3.50)
- Best: deep use of boat selling points (AVX-512, compute-bound, same-VM baseline, fork fan-out); Marcus's strongest ground; one clear number plus objective-gap correctness gate.
- Worst: looped OSQP is a strawman, real baseline is HPIPM/acados batched; fixed-iteration ADMM quality unproven; 40-VM fork limited by starts/min and embarrassingly parallel; no CREEM/Keenable, takes Marcus off main; thin buyer story.

**Cubestorm** (3.33 / 2.5 / 3.13)
- Best: excellent demo (200 tiles, straggler splitting, sequential CaDiCaL clock); re-cubing on/off plus CaDiCaL/Kissat baselines; CPU-bound suits noisy vCPUs.
- Worst: consumes all four people, starving main track; no confirmed instance in 30-90 min window; ramp to 200 VMs takes 17+ min under starts/min cap; 600 s command cap plumbing; 20-100x unlikely on shared vCPUs; sequential baseline cannot be shown live.

**Nanoserve** (3.11 / 2 / 2.83)
- Best: deep and legible (raw-syscall io_uring KV vs pinned Redis, interleaved, taskset-pinned); 14 KB vs MB binary proof; boat's own "delete the stack" idea.
- Worst: takes all four people off main; 20-shard fork stretch capped by starts/min and disk-only snapshots; shared vCPUs/virtio-net hide the 1.3-3x claim; Redis io-threads hard to beat; commodity benchmark stunt, no buyer.

**Tern** (3.0 / 2 / 2.75)
- Best: deepest-stack idea; no-libc AVX-512 VNNI engine vs pinned llama.cpp with logit-match gate; guaranteed 40 KB vs 6 MB size win; Emils pre-export de-risks.
- Worst: not realistic in 8.5 h (tokenizer/GGUF eats ~3 h); int8 VNNI logits only approximately match; memory-bound noisy decode; takes Marcus and Emils from main; no CREEM/Keenable.

### VERDA

**Cascade** (3.5 / 2.67 / 3.29)
- Best: Verda API is the product; measured cost per correct answer; cache-bust timestamp toggle is a crisp moment; maps to Verda judging asks.
- Worst: no CREEM/Keenable, cannot compete for top 40; probe accuracy unproven; Kimi 60 RPM Tier 1; cached-token reporting unconfirmed; RouteLLM-style routing is well known; pulls 1-2 people from main.

**SourceCheck-NLI** (3.25 / 3 / 3.19)
- Best: Verda is the substrate (GPU fine-tune, serverless serve, Inference API baselines/negatives); measurable accuracy/latency/cost table; Emils owns it.
- Worst: zero main-track integration (no CREEM/Keenable), pulls whole team; routine NLI fine-tune, MiniCheck-type prior art; 0.61 to 0.88 numbers invented; self-generated hard negatives make eval circular; cold starts and Kimi 60 RPM slow baseline.

**PricingPage-3B** (3.5 / 2 / 3.13)
- Best: three Verda products load-bearing (Inference labels, GPU trains, serverless serves); hand-verified held-out set; clean process log; split-screen demo.
- Worst: no CREEM/Keenable, pulls all four; serial risks (GPU quota, 45-90 min LoRA, Kimi at 60 RPM, cold start); 150-page eval small; commodity extraction, 20x cost claim shaky vs cheap API.

**Latvian-Ear** (3.17 / 2.33 / 2.96)
- Best: Verda is the whole product; Emils native speaker; before/after WER is a hard number; strong live-mic moment.
- Worst: abandons main track and top 40 entirely; standard Whisper fine-tune recipe; data prep and training may not finish; serverless cold starts; "streaming" is chunking; parliament audio licensing; GPU quota unplanned.

**Nord-Cast** (2.92 / 3 / 2.94)
- Best: clearest process log (zero-shot, fine-tune, covariates with MASE/pinball per step); rolling backtest demo with EUR saved; real GPU use; physical energy angle.
- Worst: nothing for main track and consumes team; Chronos-Bolt is small and runs on CPU so GPU is arguable; Chronos-Bolt univariate so covariates take longer; fine-tune may barely beat zero-shot; ENTSO-E token and 15-minute resolution setup risk; crowded forecasting.
