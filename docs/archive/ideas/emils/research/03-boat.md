> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# 03 — Boat (boat.dev, YC F26) deep-dive + "absurdly technical" candidates
Researched 3 Dec 2026, read-only. Primary sources: docs.boat.dev (every page also at `.md`; index https://docs.boat.dev/llms.txt), https://boat.dev.
Challenge is judged ONLY on technical novelty: 50% depth/pushing limit (measured gain vs real baseline), 50% explanation + live demo. Kirill (CTO) judges Thu. Does NOT count toward top 40 (see challenges/challenge-1-boat.md).

## 1. What boat actually is
| Item | Fact (source) |
|---|---|
| VM | Full Ubuntu 24.04, Linux 6.8, x86_64, own kernel, root + passwordless sudo, real systemd, Docker+BuildKit (https://docs.boat.dev/machines.md) |
| Nested virt | `/dev/kvm` on EVERY sandbox: QEMU/KVM, Firecracker run "at full speed" (https://docs.boat.dev/machines/virtualization.md). Unikernel / microVM-in-VM is feasible. |
| Hardware | Dedicated boat hosts: AMD Ryzen 9 9950X / Ryzen 7 9700X (Zen 5/4, AVX-512). vCPUs are NOT dedicated cores; sandboxes on same host share CPU time; boat "does not promise a CPU model". Regions: Germany, Finland, France only. |
| Sizes | small 2vCPU/4GB/51GB $0.018/h; default 4/8/51 $0.036/h; large 8/16/111 $0.072/h; xlarge 16/32/251 $0.200/h (needs $100+ plan). No GPU. |
| Billing | Per second while running; stopped = $0 compute; no egress billing. Plans $20/$100/$500/$2000 per month = same dollars back as VM time. 7-day trial needs card: 25 h, 2 VMs, max default size, no saved snapshots. |
| Network | Public IPv6 on every sandbox + outbound IPv4 (some VMs have no own IPv4; raw ports IPv6-only). IP changes on every resume/fork. Public HTTPS URL per port: `https://<sandbox>-<port>.on.boat.dev` (token-gated by default, `--public` to open); raw TCP/UDP ports possible (https://docs.boat.dev/hosting.md). `boat network set ... allow/deny` egress firewall. |
| Perf datapoint | boat's own claim: V8 Web Tooling Benchmark, 4vCPU, 28.06 runs/s, 2nd of 13 providers (StarSling run 3 Oct 2026; Brezel 30.06 first). https://boat.dev |
| Built-in agents | `boat prompt` runs Claude Code / Codex / OpenCode / pi inside a VM; needs AI key or subscription configured first (`provider_not_configured` otherwise). |

## 2. Interfaces
| Surface | Notes |
|---|---|
| CLI | `boat new [--type T] [--from <saved-snap>] [--no-auto-stop]`, `exec <id> [--detach] [--timeout 0]`, `ssh`, `scp -r`, `host <id> <port>`, `fork`, `snapshot <id> <name>`, `stop`, `resume --type`, `prompt`, `limits`, `list`, `delete`, `run --from <snap> --push . -- cmd` (create+copy+run+cost+delete in one go). Any command takes `--json` (JSONL). `current` = last sandbox in this terminal. |
| REST | `https://boat.dev/api/v1`, Bearer `boat_...` key (`boat api-key create NAME --preset ci`). `Idempotency-Key` header on create/fork (retry-safe, otherwise you pay twice). 10,000 req / 60 s per IP. Command API: default 30 s, max 600 s waiting; detached = unlimited. 8 MiB output per waiting stream; non-waiting process output 64 KiB/s/process. |
| Python SDK | `pip install boat-sdk` (3.9+). `BoatApi(client)`; `create(create_sandbox_request=CreateSandboxRequest(ttl_seconds=..))`, `wait_until_ready`, `command(id, CommandRequest(...))` -> `.actual_instance`, `fork(id, fork_request=ForkRequest(ttl_seconds=..))`, `run_command`/`follow_command`/`stream_command`, `host_port`, `stop_and_remove`. Client is SYNCHRONOUS: use `asyncio.to_thread` to fan out. https://docs.boat.dev/sdks/python.md |
| TS SDK | `sandbox.command({sandboxId, command, cwd, detached})`, `sandbox.hostPort(...)`; also `@boatdev/convex` component. https://docs.boat.dev/sdks/overview |
| Webhooks | events: ready, error, archived(=stopped), hydrated, degraded, recovered; max 10 per account. |

## 3. Fork / snapshot / resume semantics (the part that shapes designs)
- **Disk-only.** Memory and running processes are NOT in a snapshot. A fork/resume is "like a reboot" (https://boat.dev/compare/boat-vs-cloudflare-sandbox). Comparison page lists "Memory fork: no documented way". => NO CRIU-style "fork a hot process tree" magic; fork-tree state must live on disk (or be rebuilt on boot). Enabled systemd services restart on resume.
- Snapshots: automatic every 1 min while running + one at each stop; only newest is used. Stopped disk kept >=14 days.
- **Fork of a RUNNING VM** uses last 1-min background snapshot: last ~minute of writes can be missing. For exact copy: `stop` source first (fork of stopped VM is exact), or `boat snapshot <id> <name>` (takes a fresh snapshot of running VM), then `boat new --from <name>`.
- Docs recommend saved snapshot (template) over repeated forks for N identical copies ("each fork gets a slightly different disk"). Saved snapshots: 10 per $20 of plan per seat; extra $0.056/day each; none on trial.
- Fork inherits size of source (can pass a new size on fork); never copies auto-stop (set `ttl_seconds`). Prompts to a fork queue while it starts.
- 10-minute window after stop: resume "usually gets the same machine with memory and processes alive" (https://docs.boat.dev/llms.txt). Not guaranteed; do not build on it.
- **Startup**: "ready in a few seconds, whatever the disk size" for new/resume/fork (https://docs.boat.dev/snapshots/resume-and-fork). No hard number published. Files stream in the background (reads block per-file until fetched); Docker, services ~2-5 s after `ready`. Data point: 16 GB Wine snapshot: sandbox ready in seconds, fork desktop ~2 min, stop 4 s, resume 20-32 s on a different machine. => MEASURE fork latency yourself on day 1; it is a candidate headline number.
- A command sent while VM starts is held up to 60 s; first outbound connection in first second after `ready` can fail (retry).

## 4. Limits that bound any "hundreds of VMs" plan  (https://docs.boat.dev/limits.md)
| Plan | VMs at once | Starts /min / hr / day (create+fork+resume each = 1 start) | Max starts/day | Saved snaps |
|---|---|---|---|---|
| Trial | 2 | 5/25/75 | 75 | 0 |
| $20 | 100 | 12/60/200 | 1,200 | 10 |
| $100 | 300 | 30/210/840 | 5,040 | 50 |
| $500 | 1,000 | 65/420/1,680 | 10,080 | 250 |
| $2000 | 2,000 | 90/600/2,400 | 14,400 | 1,000 |
- Extra starts above included cost $0.03-0.07 each (wallet); hard fail with 429 above 3x/min, 6x/hr/day. **boat never queues a start**; 429 body has `nextStartAt`/`retryAfterSeconds` -> write a paced launcher with backoff.
- Consequence: **starts/min, not VM count, is the real ceiling.** $100 plan: 30/min included, 90/min max (paid) => 300 VMs in ~3.5-10 min. $20 plan: 12/min (36 max) => 100 VMs ~3-8 min. Plan the fleet ramp in the demo (or pre-fork before the pitch).
- Cost sanity: 300 x default x 1 h = $10.8; 100 x xlarge x 1 h = $20 (needs $100+ plan). Prize/credits come via Kirill: **ask him for the $500 tier (1,000 VMs, 65 starts/min) and xlarge access** — he said contact him. The brief says boat provides plans + credits.
- Auto-stop default 1 h (set `ttl_seconds`/`--ttl`; trial max 2 h). Webhooks 10 max. Seats in orgs add limits (20% each below $2000 plan).
- No inter-VM private network documented; assume public IPv6/IPv4 between VMs (egress free). Unknown: intra-region latency/bandwidth -> measure (iperf3) before designing sync-heavy things.

## 5. Gotchas for benchmarking (important for "show numbers")
- vCPUs shared with other tenants on the same host; run baseline and your contender **on the same VM, interleaved, >=5 repeats, report median+min+stdev**, pin with `taskset`, record `lscpu` (9950X vs 9700X differ: record which host).
- Memory-bandwidth-bound workloads (LLM decode) are the noisiest on shared hosts; compute-bound (prefill, SAT, fuzz exec/s) are steadier.
- Judges "rerun a script": ship `make bench` that builds baseline from a pinned commit, runs both, prints a table. Use `boat run --from <snap>` / saved snapshot so reruns start identical.
- IPs change on resume/fork: use `boat host` URLs or API for addressing, not stored IPs.

## 6. Candidate projects (8 h, CPU-only). Baseline / measure / realistic gain / risk / Marcus fit
Context: Marcus = C++, ROS, SLAM, MPC (<1 ms solves), Kalman, DAG-scheduled simulation architecture (team.md). Others: Emils = Python/ML; Wael = agents/MCP; Olaf = demo.

### A. Massive-parallel fuzzing or search swarm on a fork fleet  [best demo/risk ratio]
- Baseline: single-VM AFL++ (or libFuzzer) on a real target (libpng/ freetype/ sqlite/ a CVE-seeded old version), and AFL++ `-M/-S` on 1 xlarge (16 vCPU). Known: AFL++ parallel is a shared sync dir; diminishing returns past 32-64 cores/machine due to sync overhead (https://aflplusplus-aflplusplus.mintlify.app/advanced/parallel-fuzzing). Research frontier: seed/worker scheduling gives +12-21% coverage (SimiFuzz 2026, FlexFuzz 2025) — shows sync policy is where the headroom is.
- Build: N VMs from one saved snapshot (target+AFL++ prebuilt), cross-VM seed sync (rsync/HTTP over IPv6, or a small C++ hub), dedupe by edge coverage.
- Measure: time-to-first-crash on a seeded-bug target and edges covered at T=15/30/60 min vs 1 VM, vs 1 xlarge, vs N VMs without sync. Plot speedup curve (VMs on x axis).
- Realistic gain: near-linear execs/s; coverage/time-to-crash 3-10x at 50-100 VMs on targets with plateau; sync-policy win of +10-25% coverage vs naive shared corpus is believable.
- Risks: coverage curves are noisy (need >=3 trials = more $); starts/min ramp; hunting a real new CVE is luck (don't promise). Use a known-bug benchmark (Magma/FuzzBench target) for a deterministic story.
- Fit Marcus: medium-high (C++ hub, scheduling = DAG/partition thinking). Wael/Emils can run orchestration in Python SDK.

### B. Distributed SAT / cube-and-conquer on a fork fleet
- Baseline: Kissat/CaDiCaL single core and on xlarge (portfolio); `mallob` (MallobSat) is the state of the art cloud solver (cube/clause-sharing; 40-400x at 3000 cores over sequential, https://link.springer.com/content/pdf/10.1007/s10817-025-09725-w.pdf). Cube&Conquer gives near-linear speedup if cubes are balanced (https://satlecture.github.io/kit2024/slides/l05-parallelsat.pdf); Proofix static partitions + 32 cores give 10-100x on some competition UNSAT instances (https://cs.cmu.edu/~mheule/publications/proofix-SAT25.pdf).
- Task: pick a hard-but-finite instance (e.g. SAT-competition UNSAT that takes CaDiCaL 1000-5000 s; Ramsey/van der Waerden small cases; a combinatorial puzzle), cube with `march_cu`, farm cubes across 100-300 small VMs via a work-stealing queue, aggregate UNSAT.
- Measure: wall-clock vs cadical 1 core, vs kissat on xlarge, vs "local 8-core laptop"; CPU-seconds total (overhead ratio); cube-time histogram.
- Realistic gain: 20-100x wall-clock vs 1 core on a fitting instance; real "fleet does what no laptop can" story, hard to fake, verifiable (DRAT proof optional).
- Risks: instance choice (bad cubing => skew, zero gain); 600 s command cap (use detached); orchestrator dev time. Existing solvers do the heavy lifting, so "depth" score = the scheduler/stealing and sync design; judge may see it as "glue" unless you add original element (e.g. dynamic re-cubing of straggler cubes).
- Fit Marcus: high on the algorithmic/scheduling side; low on novelty unless he writes the cuber/work-stealer in C++.

### C. "Delete the stack": LLM inference beating llama.cpp on a boat VM
- Baseline: pinned llama.cpp (build with `-DGGML_AVX512=ON -DGGML_AVX512_VNNI=ON -DGGML_AVX512_BF16=ON`, pinned thread count) via `llama-bench -p 512 -n 128 -r 5` on same VM size. Also ik_llama.cpp (`-rtr`) is often faster than mainline but not always (issue shows 1.5-2x slower on one MoE config: https://github.com/ikawrakow/ik_llama.cpp/issues/1699).
- Physics: decode is memory-bandwidth-bound — tok/s ~= effective GB/s / model bytes; effective ~52-60 GB/s on a 9950X even with 16 threads, saturated at ~6 threads (https://wthrajat.com/blogs/v-cache-llm-inference). Zen5 desktop dual-channel DDR5 ~60-95 GB/s peak. AVX-512 gives ~+45% prefill but ~0% decode. Prefill is compute-bound (llama.cpp prefill ~100-200 tok/s on 8B Q4 on 9950X; AMX not present on Zen).
- So where can you beat it? (1) Prefill: hand-tuned AVX-512 VNNI/BF16 int8 GEMM microkernels, bigger/better tiling => 1.2-2x plausible on prefill; (2) decode on SMALL models that fit L3 (64 MB on 9950X): a 135M-class Q4_0 (88 MB) hits ~1050 tok/s (~92 GB/s effective) in llama.cpp; a purpose-built fused-layer kernel with barrier elimination could reach 2-3x (the 2026 paper reports 2.8-3.2x for an L3-resident small ternary model by fixing sync: http://arxiv.org/abs/2610.28620v1); (3) speculative decoding with n-gram/lookup (reported 20.78->24.67 tok/s on 30B-A3B, https://github.com/synchopate/llama-modchip/issues/5) — but that is a flag in llama.cpp already, weak novelty.
- Measure: identical GGUF, same prompt, `llama-bench` for baseline vs your engine, report pp512 + tg128 with stdev; assert logits/perplexity match (correctness gate).
- Realistic gain in 8 h from scratch: parity to 1.3x on ONE quant format + ONE small model (e.g. SmolLM2-135M/360M Q4_0 or Qwen-0.6B) in pure C++ no-libc/no-ggml; beating ggml on general models is NOT realistic. Honest framing: "single-file, <2k LOC, no libc/ggml, matches/beats llama.cpp by X% on this model on this VM".
- Risks: HIGH. Shared-host bandwidth noise, correctness bugs (tokenizer, RoPE, quant layout), GGUF parse + tokenizer eat the first 3 h. Strong "how is that possible" if it lands; embarrassing if parity not reached.
- Fit Marcus: VERY HIGH (C++, SIMD/MPC-style hot-loop tuning, real-time mindset). Emils can provide model/quant/tokenizer/ppl-check. Best "personal strength" candidate.

### D. No-libc / raw-syscall server beating nginx/Redis-class baseline
- Baseline: nginx (or a Go net/http, or `wrk` hello-world) / Redis `redis-benchmark` on same VM; measure req/s, p99, RSS, binary size. Known art: io_uring, SO_REUSEPORT, per-core shards.
- Build: static binary, `-nostdlib`, raw syscalls + io_uring (kernel 6.8 supports multishot accept/recv, registered buffers), thread-per-core, kernel-bypass not possible (no DPDK in VM presumably; virtio-net). Binary <10-20 KB.
- Measure: `wrk -t16 -c1024` from a SECOND boat VM (private-ish link) so client doesn't steal CPU; req/s, p50/p99, binary bytes, RSS.
- Realistic gain: 1.3-3x req/s over nginx on trivial static responses; 100-1000x smaller binary (size win is guaranteed); but ceiling is virtio-net + shared vCPU, so absolute req/s numbers vary run to run.
- Risks: MEDIUM. Impressive on size, "so what" on speed; HTTP proxies/clients stress isolation; benchmark noise from neighbours. Easy 4h core + 4h polish.
- Fit Marcus: HIGH (C++/systems). Lower "wow" than C or E unless paired with a fleet dimension (e.g. a no-libc KV store sharded over 100 VMs).

### E. Real-world simulation: every VM is an actor (Marcus's home turf)
- Idea: DAG-scheduled multi-agent sim (robots/vehicles/market/traffic) where each actor is its own VM with own process/network/state; deterministic time-sync across VMs (conservative lookahead / Chandy-Misra or Time Warp); fork-tree for "what-if" branches (fork world at t, run different policy per fork).
- Baseline: single-process simulation of same model (e.g. a C++ discrete-event sim, or SUMO/ Gazebo-lite) on 1 laptop/1 xlarge; or naive lock-step sync.
- Measure: sim-seconds per wall-second vs actor count (scaling to 100-500 actors), sync overhead %, determinism check (same seed -> bit-identical trace), speed of branching what-if via fork.
- Realistic gain: scale beyond single box (e.g. 500 vehicles with per-actor heavy planner like MPC at 10 Hz — 500 x ~1 ms solves is trivial on a laptop though, so pick expensive actors: SLAM per robot, LLM-agent actors, or full OS-level actors) ; the gain argument must be that actors are heavy. Weak if actors are cheap (laptop wins).
- Risks: HIGH on design/demo clarity: network latency between VMs (tens of ms across IPv6) forces large lookahead; fork-of-running is minute-stale and memory-less so branching must be from stopped/saved snapshots (state on disk); judges want a clear "baseline vs fleet" chart which needs heavy actors.
- Fit Marcus: HIGHEST domain fit (simulation architecture, DAG scheduling, ROS-style nodes). Biggest "scope creep" risk; pre-agree a minimal world (e.g. 2-D traffic or swarm-of-drones) and a single hero chart.

### F. Fork-tree search: parallel MCTS / compile / test farm
- Fork-tree compile: distribute a big build (e.g. Linux kernel/LLVM subset/Chromium component) across 100 forks via a content-addressed cache; baseline `make -j16` / ccache / distcc on xlarge; metric = wall-clock to build + $; realistic gain 3-8x vs xlarge, limited by link step and cache transfer. Many commercial products (e.g. Bazel remote exec) — low novelty.
- Parallel MCTS (e.g. chess/Go/LLM-agent tree search) with root-parallel + shared tree on a hub: baseline single-process MCTS at same total node budget; measure Elo vs time or win-rate; cross-VM latency harms tree-parallel (virtual loss) — expect root-parallel only. Medium risk; the "needs fork" angle is weak (disk-only fork).
- Fit Marcus: medium.

### G. Swarm sync (idea from boat's list): keep hundreds of agent VMs + laptop on one state
- Baseline: rsync/ git pull loops, Syncthing, Mutagen; measure convergence time for 100-300 VMs after a write at the laptop, bytes moved, conflict handling. Tech: content-defined chunking + Merkle tree + gossip/fan-out tree rather than star; or overlay on boat's disk-snapshot fork.
- Realistic gain: log-depth fan-out beats star rsync ~5-20x for 300 nodes on 1 GB tree; correctness under concurrent writes is the hard part.
- Risks: MEDIUM-HIGH; also the main track is an agent product so Wael's agents could dogfood it, but novelty vs git/Syncthing is hard to argue; boat's disk-only snapshot model already exists.
- Fit Marcus: medium (distributed systems more than his stack).

### H. Unikernel / microVM-in-VM using /dev/kvm
- Firecracker/QEMU microVM with a hand-written unikernel (Rust/C, e.g. via Unikraft/OSv/Nanos) vs same server in the Ubuntu VM or in Docker: measure boot-to-first-request (ms), memory footprint, req/s. Unique boat angle: nested KVM is enabled everywhere (https://docs.boat.dev/machines/virtualization.md) so "VMs inside VMs" works.
- Realistic: unikernel boots in 5-50 ms vs Docker ~300-1000 ms, vs Ubuntu VM boot seconds; req/s parity-ish. Nested virt adds overhead and noise; networking (tap/bridge) setup eats hours.
- Risk: MEDIUM-HIGH; good only combined with D (no-libc server as the unikernel payload) => "fork 100 VMs, each hosts 50 unikernels = 5,000 isolated servers" is a striking density demo.
- Fit Marcus: high.

## 7. Ranking for THIS team (technical-novelty-only judging, 8 h, 4 people)
| # | Candidate | Why | Biggest risk |
|---|---|---|---|
| 1 | C. no-ggml AVX-512 inference engine on a small model (+ optional fleet of VMs serving it) | Hits "go down the stack" + named llama.cpp target; measurable with `llama-bench`; Marcus's skills; Emils supplies model plumbing | Parity not reached; tokenizer/GGUF time sink; noisy host |
| 2 | A. fuzzing swarm with smart seed sync | Clear speedup curve, uses fleet + snapshots naturally; low algorithmic risk | Noisy coverage; looks like "orchestration" unless sync policy is original |
| 3 | B. cube-and-conquer fleet | Hard to fake "no laptop could"; near-linear scaling plot | Instance selection; glue-only perception |
| 4 | E. VM-per-actor simulation | Domain fit best | Scope + heavy-actor justification |
| 5 | D+H. no-libc io_uring server / unikernel density | Guaranteed size win; strong on "delete the stack" | Speed win modest and noisy |
- Hedge idea: C as the core (one VM pushed to limit) + a thin fleet layer that serves/benchmarks it across forks (shows both "one VM at its limit" and "fork many"). Do NOT start before deciding if it competes with main-track focus: challenge is bounty-only (not top-40) and splits the team; CLAUDE.md "Our read": only worth it if main-track naturally runs on boat fleet.
- Natural synergy with main track (CREEM + Keenable): none inherent. A cheap link: expose the benchmark/result runner as a paid API (CREEM checkout) or an agent that uses Keenable to fetch target repos / CVE advisories for the fuzzer — only if it costs <1 h.

## 8. Day-1 checklist (cheap, de-risks everything)
1. Contact Kirill (CTO) for credits/plan: ask for $100+ (xlarge) or $500 tier (1,000 VMs, 65 starts/min). Trial alone (2 VMs, 25 h, no large) cannot do a fleet. Boat workshop 14:00 on 3 Dec.
2. `curl -fsSL https://boat.dev/install | sh`, `boat new --type xlarge`; `lscpu`, `test -e /dev/kvm`, `iperf3` between two VMs, `nproc`, STREAM/`mbw` for memory bandwidth (sets the ceiling for any decode claim).
3. Time `boat fork` and `boat new --from <snap>` x20 (median/p95) via Python SDK; log 429s to confirm starts/min.
4. Pin baselines as git submodules/commits; write `make bench` first, then optimise.
5. Tell Marcus: pick C or E by ~11:00; skip anything needing memory-fork semantics.

## Unknowns (not found in public docs)
- Exact fork/boot latency in ms; inter-VM bandwidth/latency; whether hackathon plans lift start-rate limits (docs say limits raised only on custom plans > $2000; ask Kirill); exact CPU host per VM; whether boat exposes huge pages / MSRs / perf counters (try `perf stat`).
