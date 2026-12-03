# Challenge 1: Boat. Anti-SaaS: build something absurdly technical
Sponsor: boat (YC F26)
Announced: 3 Dec 2026, Iterate Resources tab
Source link: https://iterate.inc/arctic-express-hackathon?tab=resources

## Description (copy exactly as published)
Build the opposite of a B2B SaaS. We want the project that makes another engineer stop and ask "how is that even possible?" Go down the stack, remove layers, beat the baseline everyone uses, or put a fleet of machines to work on something no single laptop could do. Use boat sandboxes as your compute: one VM pushed to its limit, or hundreds of them forked and working together. A business case is welcome, but this challenge is judged only on technical novelty.

boat provides plans and credits for the hackathon: contact Kirill and he will set you up.

What boat gives you
- Full Ubuntu virtual machines, available and ready in seconds. Not containers. Docker, Node, Python, Go, Rust and the usual coding agents come installed
- Sizes up to xlarge (16 vCPU, 32 GB RAM, 251 GB disk). No size has a GPU, so this is a CPU game
- Fork one sandbox into many and prompt each one, plus stop and resume with snapshots
- A public IPv6 address and public URLs for ports on every sandbox, and no egress billing
- CLI, REST API, and Python and TypeScript SDKs

Ideas (optional, steal them)
- Sync for massive swarms: advanced cloud-local synchronization that keeps hundreds of agents in the cloud and your local machine working on the same state
- Real-world simulation: a simulation where every cloud VM is an actor, with its own process, network and state
- Delete the stack: an inference engine, database or server written without the usual layers (raw assembly, no libc, a unikernel) that beats the standard tool on the same boat VM. llama.cpp on CPU is a fair target

## Requirements / must-use tech
- boat is part of how the project works: the compute, the fleet or the fork tree runs on boat, not only the demo
- Show numbers: every claim of "faster", "smaller" or "more" comes with a baseline and a script we can rerun
- Built during the hack

## Judging specifics for this challenge
- Technical depth and pushing the limit (50%): how hard this was and how far down the stack you went. Measured gains over a real baseline: speed, size, scale, parallelism
- Explanation and demonstration (50%): how clearly you explain and justify the result, and prove it with a live demonstration
- Kirill (CTO, boat) judges every entry on Thu 3 Dec before the first-round pitches at 19:30. Winner announced on stage.

## Prize
1st $10K, 2nd $5K, 3rd $2.5K in boat credits per team, plus 1 year of boat plan and a complementary item for each winning team.
**Does not count toward the top 40.**

## Our read
- Fit: Marcus (C++, real-time, simulation/DAG scheduling) — "real-world simulation" or "delete the stack" are close to his work.
- Only worth it if the main-track product naturally runs on a boat fleet; otherwise it splits focus.
