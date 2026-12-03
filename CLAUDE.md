# Hackathon project — NS27 Arctic Express (3–6 Dec 2026)

## Mindset
- This is a hackathon. A working, deployed demo beats clean code. Ship the core story first, polish later.
- Main track (only one that counts for top 40): MUST use both CREEM and Keenable, central to the product.
- Judging: technical execution, CREEM + Keenable integration, business logic (would someone pay? pricing makes sense?), creativity, DEMO — 20 pts each.
- Day 1: dev 09:30 -> submission 18:00. Round 1 is 3 min (1:30 pitch + demo, 1:30 Q&A).
- Train day: ~8 h build (08:40–16:46), connection may drop. Commit small and often.

## Source of truth
- docs/SPEC.md — what we are building. Read it before starting any task.
  If a task changes scope, say so explicitly and propose the SPEC.md change (see Team). Don't silently drift.
- docs/STATUS.md — what actually works right now. Update it after each milestone.
- docs/brief.md — hackathon rules, schedule, judging.
  Sections are marked FIXED, DRAFT or OPEN. Don't build on an OPEN section; ask its owner.
- docs/CONTEXT.md — where the team discussion stands. A snapshot, NOT decisions and NOT requirements. Read it to understand the product; build only from SPEC.md.
- docs/reference/ — CREEM and Keenable API notes and live test results.
- docs/archive/ — material for ideas we are not building. Ignore it.

## Rules (from the organizers)
- Everything is built during the event. Credit every open-source library, API and model in README.md.
- Submission by 18:00: 2-min demo video on YouTube (mandatory), PUBLIC GitHub repo link, short description.

## How to work
- Never mock the core feature of the demo story. Mock everything else if it saves time.
- Keep main always demoable. Risky work goes on a branch or git worktree.
- Commit every ~30 min or after each working step, with a short message. Push often.
- Riskiest part first: in the first hour, get the least-proven integration (usually the sponsor API/MCP) working end to end, before any UI polish.
- Deploy early (first hour) and redeploy after each working feature.
- After changing UI, check it in a real browser (the Claude app's built-in browser) before saying it works.
- The demo story in SPEC.md is the acceptance test. "Done" means the demo story runs end to end, not that a task's checklist is ticked.
- Before each deploy, review the diff in a fresh context (`/code-review` or a new session), then run the demo story once.
- CREEM + Keenable must be load-bearing, not bolted on — that integration is 20 %. Get a CREEM sandbox checkout and a Keenable call working end to end first.
- Prefer boring, well-known libraries. Look up current docs (Context7 MCP if available) instead of guessing APIs.

## Secrets
- Keys live only in .env (gitignored). Never print, log, commit or hard-code them. Use .env.example for names.
- Before every commit check `git status` for .env or key files. If one is staged, stop and tell me.

## Team
- Several people (and several agents) work in parallel. Stay inside the files/modules of your task.
  If you need to change someone else's area, say so first.
- Each session owns one folder, as listed in the work split in SPEC.md. At most 2 sessions per person.
- Don't edit this CLAUDE.md or SPEC.md yourself. Propose the change and let their owner make it.

## Default stack (confirm or change once the challenge is known)
- Frontend + API: Next.js (TypeScript), Tailwind, shadcn/ui
- Python service only if ML/data work needs it: FastAPI
- LLM: Anthropic API (Claude)
- Deploy: Vercel for Next.js; Boat VM or similar for Python (decide before 3 Dec)
