> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# MPC at a Million: build-ready plan (Boat bounty only, Marcus side bet)
3 Dec 2026. Boat-only: no CREEM/Keenable, no top-40 points. Budget: **Marcus only, max 3.75 h**, two kill gates. Main build has priority at every gate.
Sources: 16-finalists-attack.md s9, 12-shortlist.md s1, 03-boat.md, challenge-1-boat.md. All numbers below marked "target" are guesses until measured.

## 1. Refined pitch + what changed
**One sentence:** On one boat xlarge, a hand-written C++ solver puts one independent quadrotor MPC QP in each AVX-512 lane and, at matched accuracy against an independent 1e-10 reference, beats 16-process OSQP and ProxQP's batch solver on the same VM, then prices CPU solves per million against the published H100 batch number.

| Original | Now | Why (skeptic) |
|---|---|---|
| Fixed-iteration ADMM (K=25-200) | OSQP's own stopping rule per lane, checked every 25 iters, per-lane masks; OSQP's adaptive-rho rule; max_iter 4000; unconverged lanes re-solved by OSQP with the time added | admm2.py: K=200 still 1.6e-3 median gap, 0.17 max violation. Fixed K is not accuracy-matched |
| "10-30x vs looped OSQP" | Baseline ladder, all at equal eps: OSQP 1-proc, **OSQP 16 pinned procs (headline)**, ProxQP dense BatchQP + solve_in_parallel(16), our scalar / AVX2 / AVX-512 from one source | Looped single-thread OSQP is a strawman |
| Shared matrices | Every lane has its own A,B (mass, inertia ±20%), x0, reference: no shared factorization | "Shared-matrix case is just GEMM" |
| Fleet is the hero | Hero = one VM pushed to its limit (allowed by brief). Fleet = secondary, ramp time shown, $/M solves | Starts/min cap; fleet loses end to end on small sweeps |
| "Novel batched MPC" | Say the prior art first (WarpMPC, cuPIQP, acados batch, tttapa/batmat). Claim = matched-accuracy CPU $/M on a commodity VM fleet | "WarpMPC on a CPU" |
| fp32 x16 lanes headline | fp64 x8 headline; fp32 shown only if it passes the same accuracy gate | fp32 floor hides error |
| 1-2 people, whole day | Marcus alone, 0.75 h + 2.5 h + 0.5 h; gates 10:15 and 15:00 | Marcus is the main-track core builder |

## 2. User, pain, buyer, pricing
Judged on technical novelty only; this section is one slide in the README, not a pitch focus.
| Item | Answer |
|---|---|
| User | Controls/robotics engineers who run 1e6-1e9 MPC solves offline: weight tuning, domain-randomised closed-loop validation, scenario MPC, MPC-as-expert data for imitation learning |
| Pain | GPU batch solvers need an H100 (~$2-3/h, assumption; check a price list); CPU loops over OSQP use 1 of 8 fp64 SIMD lanes |
| Break-even maths | WarpMPC paper: 279k solves/s on H100 = 1.0e9 solves/h, at $2.5/h = **$2.5 per billion**. xlarge = $0.20/h, so it ties at **~22k solves/s per xlarge**. Target: 50-100k/s (to measure). Caveat: paper sizes/accuracy differ; label "indicative" |
| Buyer + price (optional) | Open-source library (MIT) + paid batch-eval runs on boat at EUR 0.50 per million solves (compute cost ~EUR 0.001-0.01/M at target rates). Not argued in the demo |

## 3. Demo story (90 s, live for Kirill; same-VM, nothing faked)
User: a controls engineer tuning a quadrotor MPC needs 10M solves of 12-state, 4-input, N=20 QPs, each with different dynamics.
| t | Beat | Live / prepared |
|---|---|---|
| 0-10 s | One line on screen: problem size, `lscpu` model + avx512f flag of this VM | Live (`make whoami`) |
| 10-35 s | `make race`: 16-proc OSQP and our solver on the same 20k QPs, same eps, interleaved, two solves/s counters | **Live** |
| 35-55 s | Accuracy panel from the same run: p99/max objective gap, constraint violation, first-input error vs Clarabel 1e-10 reference; both under OSQP's line; unconverged-lane count | Live check; reference solutions precomputed 14:00 (labelled) |
| 55-70 s | Ablation table: scalar / AVX2 / AVX-512 same source, same eps; ProxQP batch row; achieved GFLOP/s vs peak; zmm instruction count | Prepared by `make bench` 16:00, timestamped, rerunnable |
| 70-85 s | Fleet: 8 xlarge started from snapshot `mpc-base` (ramp time measured and shown); one command dispatches shards; aggregate solves/s, scaling efficiency, $/M | VMs pre-started (labelled with start time); dispatch + counter **live** |
| 85-90 s | Repo URL + `make bench` = rerun everything | Live |

## 4. Architecture and stack
```mermaid
flowchart LR
  L[Laptop: boat CLI, make race / make fleet] -->|boat exec --json| V0[xlarge VM 0: bench box]
  V0 --> G[gen.py: seeded quadrotor QPs, condensed + sparse forms]
  G --> F[(shard_k.npz, 20k QPs)]
  F --> O[baseline_osqp.py: 1 and 16 pinned procs]
  F --> P[baseline_proxqp.py: BatchQP, 16 threads]
  F --> S[mpcbatch C++: SoA lanes x8, OpenMP 16]
  F --> R[ref_clarabel.py: tol 1e-10]
  O --> C[check.py: accuracy + timing JSONL]
  P --> C
  S --> C
  R --> C
  V0 -->|boat snapshot mpc-base| SN[(saved snapshot)]
  SN -->|boat new --from, paced on 429| W[8 xlarge workers, own seed per shard]
  W -->|stdout JSON| L
  C --> T[table.py: terminal table + plot.png]
```
| Layer | Choice | Note |
|---|---|---|
| Solver | C++20, GCC 13, OpenMP, `-O3 -march=native`; lanes = template param (1/4/8) | SoA: `M[i][j][LANE]`, every scalar op becomes one zmm op; branch-free Cholesky; masks via blend |
| Problem | Linearised quadrotor, dt 0.05, N=20, condensed: n=80 vars, m=140 rows (80 input box + 60 tilt/vz rows) | ~90 KB per QP; 20k per shard = 1.8 GB RAM |
| Baselines | Python 3.12, osqp==1.1.3, proxsuite, clarabel, numpy; lockfile at 09:45 | Default stack (Next.js/FastAPI) not used: Kirill wants terminal + numbers |
| Fleet | boat CLI + `boat-sdk` (sync client, `asyncio.to_thread`), Idempotency-Key on creates | No VM-to-VM network needed: results come back on stdout |
| Repo | Separate public repo `mpc-at-a-million`, created at the event | `make whoami / gen / ref / race / bench / fleet` |

**Exact baseline script** `bench/baseline_osqp.py` (spec, written at the event):
| Setting | Value |
|---|---|
| Version | osqp 1.1.3 from PyPI, pinned in `requirements.lock` |
| Formulation | Run both sparse (x and u as variables, 332 vars, dynamics as equalities) and condensed; **headline uses whichever is faster** |
| Settings | OSQP defaults except `eps_abs = eps_rel = E`, `max_iter = 4000`, `verbose = False`; polishing off (default); warm start off (problems independent) |
| Per problem | new OSQP object, setup + solve (each QP has its own matrices, so factorisation is real work) |
| Timer | sum of OSQP's own C timers `setup_time + solve_time` (drops Python overhead, favours OSQP); wall clock reported too |
| Parallel | `multiprocessing` 16 procs, each pinned with `os.sched_setaffinity`, contiguous chunks; throughput = N / wall time of the pool |
| Status | record status per QP; anything not "solved" counts as a failure and enters max error |
| Repeats | 5, interleaved ABAB with ours, same VM, same minute; report median, min, stdev; log `lscpu`, steal from `/proc/stat` |
| Output | `results/<run>.jsonl`: solver, E, procs, N, wall, solves/s, per-QP iters/status/x |

**Matched-accuracy rule (fixes the fixed-iteration flaw)**
- Reference: Clarabel (interior point, independent of ADMM), tolerances 1e-10, sparse form. Non-solved reference: drop and regenerate, count shown.
- Per QP: e_obj = abs(f - f*) / max(1, abs(f*)); e_viol = max violation of l <= Ax <= u in original units; e_u0 = max abs(u0 - u0*) / u_max (the input the robot actually applies).
- Sweep E in {1e-2, 3e-3, 1e-3, 3e-4, 1e-4, 1e-5} for every solver; chart solves/s vs max e_u0 (Pareto).
- Headline ratio = our cheapest E whose **p99 and max** of all three errors are <= OSQP's at E=1e-3 (OSQP defaults), vs OSQP 16-proc at E=1e-3. Second number at OSQP E=1e-5 (strict).
- Ours stops each lane by OSQP's criterion: primal residual <= eps_abs + eps_rel * max(norm(Ax), norm(z)), dual the same with P, q, A'y; checked every 25 iters. Lane utilisation % reported (wasted lanes after convergence).

## 5. CREEM
n/a (boat-only). Do not bolt one on; Kirill scores depth and demo only.

## 6. Keenable
n/a. One allowed research use: fetch the WarpMPC arXiv page in hour 1 to copy its quadrotor nx/nu/N and H100 figure into the README (cited).

## 7. Bounty add-on
| Add-on | Time | Worth it? |
|---|---|---|
| Fleet of 8 xlarge from snapshot, paced launcher, $/M, scaling efficiency | 30 min inside the 2.5 h block | Yes if gate 2 passes: "fork many" is half of Boat's pitch |
| 100M-solve end-to-end run (fleet vs single VM incl. ramp) | 15 min wall, unattended at 16:00 | Yes: answers "fleet loses end to end" (single ~20 min at 80k/s vs fleet ~3 min + ~1 min ramp, target) |
| fp32 x16 lanes | 15 min | Only if fp64 is done; report only if it passes the accuracy gate |
| HPIPM/acados batch rung | 45+ min build | No: cite it, ProxQP batch is the CPU batch rung |
| Verda | - | No |

## 8. Work split
| Person | Boat time | Owns | Tasks |
|---|---|---|---|
| Marcus | 3.75 h max | `mpc-at-a-million/` repo: `gen/`, `solver/`, `bench/`, `fleet/`, `README.md`, `Makefile` | Everything below; uses Claude Code for gen/baselines/check scripts, writes the SoA kernel himself |
| Emīls | 10 min | none | 15:00: read check.py metric definitions once (stats sanity) |
| Wael | 5 min | none | 09:05: ask Kirill (Discord/in person) for $100+ plan + xlarge; ask how the boat entry is submitted |
| Olaf | 0 | none | Main-track pitch/video only |

## 9. Hour plan
| Time | Main team (context) | Marcus | Boat checkpoint |
|---|---|---|---|
| 09:00-09:30 | Challenge reveal | Listens; Wael asks Kirill | Plan + submission route known |
| 09:30-10:15 | Repo, skeleton, deploy | **Boat hour-1 (0.75 h)**, s10 | **Gate 1, 10:15** |
| 10:15-11:00 | Deploy by 11:00 | Main track | - |
| 10:30 / 11:30 | CREEM / Keenable workshops | Main track | - |
| 11:00-13:30 | Core loop, lunch | Main track until main demo path works on the deployed URL | Release check 13:30: main demo runs end to end, else boat dropped |
| 13:30-16:00 | Polish, pitch draft | **Boat block (2.5 h)**: SoA kernel, ablation, 16 threads, fleet; 14:00 Boat workshop 15 min only | **Gate 2, 15:00** |
| 15:00 | Verda workshop (n/a) | - | - |
| 16:00-16:30 | Feature freeze 16:30 | `make bench` + 100M fleet run unattended; record 2-min screen capture (s14) | Repo public, README numbers filled |
| 16:30-17:30 | Main video | Main video help / dinner | - |
| 17:30-18:00 | Submit main | Submit boat entry if route requires | 18:00 |
| ~18:00-19:30 | - | Live demo to Kirill (pre-start fleet 10 min before) | Delete VMs after |

## 10. Hour-1 de-risk (09:30-10:15) and kill criteria
| # | Check (time) | Pass | Kill / pivot |
|---|---|---|---|
| 1 | Plan from Kirill; `boat new --type xlarge`; `lscpu`, `grep avx512f /proc/cpuinfo`, `nproc`, `boat limits` (5 min) | xlarge + avx512f | No plan by 10:15 = trial (2 default VMs, 4 vCPU): single-VM only, no fleet. No avx512f: AVX2 x4 fp64, claim cut, keep going only if gate 2 passes |
| 2 | gen.py (Claude Code) + Clarabel ref on 1k QPs (10 min) | >= 99% reference solved | Model fix or drop tilt rows |
| 3 | baseline_osqp.py, 1k QPs, E=1e-3, 1 proc and 16 procs (10 min) | Rate recorded, both forms | OSQP 16-proc > 150k/s: our target is unreachable, kill |
| 4 | numpy batched prototype of our exact ADMM (vectorised over lanes) on 1k QPs (15 min) | p99 iters <= 3x OSQP p99 iters; < 0.5% unconverged at 4000; errors <= OSQP at matched E | Fails: kill (algorithm, not SIMD, is the problem) |
| 5 | 10-line SoA microbench: 80x80 Cholesky solve x8 lanes, scalar vs `-march=native` (5 min) | >= 5x | < 3x: kill |
| 6 | `boat snapshot` + `boat new --from` x3, timed (in background) | Start time and 429 behaviour logged | Ramp > 2 min for 8 VMs: fleet becomes table-only |
**Gate 1 (10:15):** all of 2-5 pass, else Marcus goes 100% main track and the boat repo is left private. **Gate 2 (15:00):** C++ AVX-512 vs scalar >= 4x at matched accuracy AND >= 2x vs 16-proc OSQP on the full 20k set; else stop, no entry.

## 11. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Starves main build | Hard budget 3.75 h; boat block starts only after 13:30 release check; two gates |
| Accuracy mismatch claim | Independent Clarabel reference, p99 + max (not median), Pareto sweep, unconverged lanes counted and re-solved |
| Strawman baseline | OSQP defaults, best formulation, own C timer, 16 pinned procs, plus ProxQP batch; prior art stated first |
| No AVX-512 / different host per VM | `lscpu` logged per run and per fleet VM; runtime dispatch via lanes template (8/4/1); report host mix |
| Noisy neighbours | Interleaved ABAB, 5 repeats, median/min/stdev, steal logged |
| Lane divergence (slow lanes hold batch) | Utilisation % reported; stretch: refill converged lanes with the next QP |
| No plan from Kirill | Single 4-vCPU VM story; still same-VM baseline |
| Fleet ramp / 429 | Paced launcher reads `nextStartAt`; pre-start 10 min before demo; ramp shown, not hidden |
| RAM: 20k QPs = 1.8 GB per shard | Fits 32 GB; fleet shards generated on-VM from seed (no data transfer) |

## 12. 90-second pitch (for Kirill)
Batched QP solving is not new: WarpMPC does 279 thousand MPC solves a second on an H100. The question we asked is what a boat CPU does at the same accuracy, for the price. Every one of these 20,000 problems is a different quadrotor: its own mass, inertia, start state. Twelve states, four inputs, twenty steps. Our solver gives each problem one AVX-512 lane and runs eight in lock-step through the same ADMM steps, including the Cholesky factorisation, with no branches. Here is OSQP on the same VM with sixteen pinned processes and its default settings, and here we are, live. We did not cheat on iterations: every lane stops on OSQP's own stopping rule, and both are checked against an interior-point reference at ten to the minus ten. Look at the max error, not the median: ours is under OSQP's line. Same source compiled scalar, AVX2 and AVX-512 shows where the speed comes from. Now eight xlarge machines from one snapshot: the counter shows the fleet rate, and this is the price per million solves next to the H100 figure. All of it reruns with make bench.

## 13. Likely judge questions
| Q | A |
|---|---|
| Isn't this WarpMPC/acados batch on a CPU? | Yes in method; we say so first. New: matched-accuracy comparison with independent reference, per-lane distinct dynamics, and $/M on a commodity CPU fleet vs the H100 paper number |
| Fixed iterations inflate speed? | No fixed iterations: OSQP's stopping rule per lane, max_iter 4000, failures re-solved and timed. Max error vs Clarabel 1e-10 is on screen |
| OSQP is the wrong baseline | OSQP gets its best formulation, defaults, its own C timer, 16 procs. ProxQP's parallel batch solver is the CPU batch rung. HPIPM cited, not run |
| Where does the speed come from? | Ablation on one source: scalar vs AVX2 vs AVX-512 at the same E, plus GFLOP/s vs peak and zmm count from objdump |
| Why a fleet if one VM does it? | One VM is the headline. The fleet only wins on big sweeps: 100M-solve run incl. ramp is in the repo; small sweeps it loses, and we show that |
| Boat promises no CPU model | Each run logs `lscpu`; lanes are a template, so AVX2 hosts run x4; fleet table shows host mix |

## 14. 2-minute video shot list (Marcus, screen capture 16:00-16:25)
| # | Time | Shot |
|---|---|---|
| 1 | 0-10 s | Title card: "MPC at a Million: matched-accuracy batch MPC on boat CPUs" + prior-art line |
| 2 | 10-20 s | Terminal `make whoami`: xlarge, CPU model, avx512f |
| 3 | 20-50 s | `make race`: OSQP 16-proc vs ours counters, same 20k QPs, same eps |
| 4 | 50-70 s | Accuracy table: p99/max e_obj, e_viol, e_u0 vs Clarabel; unconverged count |
| 5 | 70-85 s | Pareto plot solves/s vs max e_u0, all rungs |
| 6 | 85-95 s | Ablation table scalar / AVX2 / AVX-512 + ProxQP batch |
| 7 | 95-110 s | Fleet: snapshot, 8 VMs ramp time, aggregate rate, $/M vs H100 (indicative) |
| 8 | 110-120 s | README: `make bench`, prior-art credits, repo URL |
