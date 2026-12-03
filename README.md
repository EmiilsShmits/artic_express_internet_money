# Arctic Express — Internet Money

NS27 Arctic Express hackathon (3–6 Dec 2026), main track: CREEM × Keenable.

> Built entirely during the event. Dev started 3 Dec 2026, 09:30.

## What it is
_Still being shaped. Pipeline and plug-in points: [docs/SPEC.md](docs/SPEC.md). Where the discussion stands: [docs/CONTEXT.md](docs/CONTEXT.md)._

## Run it
```bash
npm install
```
```bash
npm run dev
```
Open http://localhost:3000. It runs with no keys: the agents are stubs, payment is a local test page,
and Keenable uses its keyless endpoints. Copy `.env.example` to `.env` to switch on the real services.
`/api/health` shows what is connected.

Needs one always-on Node server with a writable disk (reports are files in `.data/`). Not Vercel or other serverless hosts.
On a host, set `DATA_DIR` to a disk that survives deploys, or every deploy erases the reports and their paid state.

## Where to plug in
| You are | Your files | You get |
|---|---|---|
| Research, or adding a card | `src/agents/<id>/` (copy `_template/`, see `src/agents/README.md`) | `search`, `fetch`, `llm`, `llmJson`, `progress`, your `knowledge.md` and `skills/`, a provider connection |
| UX | `src/screens/` (one file per screen) | The report as props, plus `onStart` / `onUnlock` / `onHelp` callbacks |
| Pipeline | everything else under `src/` | — |

One agent = one folder = one card. It can research, ask the owner extra questions, and hand over to a provider such as Lovable.

The shared data shape is `src/lib/contract.ts`. Details: [docs/SPEC.md](docs/SPEC.md).

## Repo map
| Path | What |
|---|---|
| CLAUDE.md | Rules for the coding agents working in this repo |
| docs/SPEC.md | What we are building (source of truth) |
| docs/STATUS.md | What works right now |
| docs/brief.md, docs/challenges/ | Hackathon rules, schedule, judging, track texts |
| docs/CONTEXT.md | Where the team discussion stands. A snapshot, not decisions |
| docs/card-ingredients.md | Ideas: what goes into a card and how to show it. Not decisions |
| docs/ux/ | The screens: flow, design rules, how they read the report, research notes |
| fixtures/ | Example report in the contract shape, for building screens before the backend works |
| docs/reference/ | CREEM and Keenable API notes and live test results |
| docs/archive/ | Material for ideas we are not building |

## Credits
Open-source libraries, APIs and models used are listed here as they are added.
- CREEM (payments) — https://creem.io
- Keenable (web search for agents) — https://keenable.ai
- Claude (Anthropic) — coding agent and LLM
- Motion (animations) — https://motion.dev
- Google Agent Development Kit (ADK, the agent team in `agent/`) — https://github.com/google/adk-python
- Anthropic Python SDK (how the agent team calls Claude Haiku 5.5 and Claude Sonnet 5.5), FastAPI, Uvicorn and HTTPX (the agent process's service)
- thum.io (pictures of the pages a finding quotes, shown as evidence in the plan) — https://www.thum.io
- LiteLLM and DeepSeek V4.1 Flash 1017 on Verda Inference (optional second model for the agents) — https://verda.com
- Fraunces and Inter typefaces (Google Fonts, SIL Open Font License)
