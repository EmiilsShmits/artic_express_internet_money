# Flexit — less busywork, more customers

NS27 Arctic Express hackathon (3–6 Dec 2026), main track: **CREEM × Keenable**.

> Built entirely during the event. Dev started 3 Dec 2026, 09:30.

**Live demo:** https://135-181-63-198.sslip.io

![Flexit in one picture: paste your website, agents search the live web, fixes with proof, pay to open, get it fixed](docs/overview.png)

## The idea
Owners of cafés, barbershops and repair shops lose customers to small things they never see: no prices on the website,
opening hours that differ between listings, a competitor who takes bookings online. They have no time to look for these
and nobody to fix them.

Flexit does both jobs:

1. **The owner pastes a website address.** Nothing else to fill in.
2. **AI agents research the business on the live web** with Keenable: the owner's own site, review and listing sites, and nearby competitors.
3. **The owner gets a short list of fixes, each with proof.** Every fix quotes the page it comes from, word for word.
4. **The first fix is free. The full list opens through a CREEM checkout.**
5. **Each fix can be done from the same screen:** steps to do it yourself, a ready message to send to whoever runs the website, or a new website built in Lovable from a prepared brief.

## What makes it different
| | |
|---|---|
| **Nothing is invented** | A model suggestion is thrown away in code unless its quote is found word for word in the page it names. The owner sees the source and the date on every fix. |
| **It looks outside the owner's website** | Listings, directories and competitors are read live. A typical finding: "a directory shows your address and hours, your own page shows neither". |
| **It ends in a fix, not a report** | Every finding has a helper that asks three short questions and returns ways to get it done, including a Lovable link with the brief filled in. |
| **Money is built in** | Free look, paid unlock (CREEM), and partners who do the work one click away from each fix. |

## How it works
```mermaid
flowchart LR
  A[Owner pastes a website] --> B[POST /api/reports]
  B --> C{Research engine}
  C -->|built-in| D[Card agents in src/agents<br/>run in parallel]
  C -->|agent team| E[Python agent team in agent/<br/>4 researchers + planner]
  D --> F[Keenable search + page reading]
  E --> F
  F --> G[Evidence check in code:<br/>quote must be in the page]
  G --> H[Report in one contract shape]
  H --> I[Free preview: first fix open, rest locked on the server]
  I --> J[CREEM checkout]
  J --> K[Full results]
  K --> L[Helpers: do it yourself / message to hand over / Lovable]
```

## Partner technology and where it is in the code
| Partner | What we use it for | Where |
|---|---|---|
| **Keenable** | All web research: search for the business, its listings and its competitors, and read pages as clean text. Publish dates from search are kept as evidence dates. Works without a key on the keyless endpoints, with a key on the server. | `src/lib/tools/`, every agent in `src/agents/`, `agent/checkup/keenable.py` |
| **CREEM** | The paid unlock. The server creates a checkout, checks with CREEM on return whether it was paid, and verifies the webhook signature. Locked findings never leave the server before payment. | `src/lib/creem.ts`, `src/lib/payments.ts`, `src/app/api/checkout/`, `src/app/api/creem/webhook/`, `src/lib/public-report.ts` |
| **Claude (Anthropic)** | Reads the pages and proposes fixes in a fixed JSON shape (zod schema), plans the order of fixes, writes the helper answers. Built-in agents: Claude Opus 5.5. Agent team: Haiku 5.5 for research, Sonnet 5.5 for the plan. | `src/lib/tools/` (`llm`, `llmJson`), `agent/checkup/team.py` |
| **Lovable** | Builds the fix. A helper writes a brief and opens Lovable with the brief and the owner's current page as reference ("Build with URL"). The new-website helper offers three different versions, each with its own link. | `src/lib/providers/`, `src/agents/new-website/`, `src/agents/fix-help/` |
| **Verda** | Hosting: one server, one container with three processes (web, worker, agent team), Caddy in front for https. | `Dockerfile`, `deploy/` |

## Technical depth
### One agent = one folder = one card
A card agent is a folder in `src/agents/<id>/` (`agent.ts`, `knowledge.md`, `skills/*.md`) plus one line in `src/agents/index.ts`.
An agent can do research, ask the owner questions, and hand over to a provider. It gets a small toolbox and nothing else:
`search`, `fetch`, `llm`, `llmJson(prompt, zodSchema)`, `progress`, its own `knowledge` and `skill(name)`.
A slow or failing agent is left out; the other cards still show.

| Agent | What it does |
|---|---|
| `website-check` | Reads the owner's customer-facing pages and finds what a customer cannot do or find there. |
| `reviews` | Searches for the business by name, reads what other sites say, finds listings that disagree with the owner's page. |
| `competitors` | Finds businesses of the same kind in the same area, reads their sites, reports what they tell customers that the owner does not. Its helper writes the missing text for the owner. |
| `new-website` | Appears only when the first page leaves out three or more basics (prices, hours, address, contact, booking, what is offered). Its helper returns three versions of a new website for Lovable. |
| `fix-help` | Helper on every finding: asks what the site is built with and who changes it, then returns steps, a Lovable brief, and a message to send by WhatsApp or Gmail, plus a calendar reminder. |

### The evidence rule
Every suggestion from the model must name a source page and quote it. Code then checks the quote against the page text that
Keenable returned (`quoted()` in `src/agents/_shared/business.ts`, the same check in `agent/checkup/tools.py`).
No match, no finding. Directory and social sites can never be counted as competitors. A page that does not name the
business is not used as a page about it. Tests for these rules are in `tests/`.

### Two research engines behind one contract
- **Built-in agents** (TypeScript, in the web server process). Fast: 12–13 findings in 20–27 seconds on six real businesses.
- **Agent team** (Python, `agent/`, switched on with `RESEARCH_ENGINE=adk`). Four researchers run at the same time (website,
  social media, reviews and listings, competitors). Each works in rounds where the model picks the next search or page.
  A planner then orders the findings and drops repeats. About 45 seconds and 11–16 findings per business.
  If the agent process is down, the built-in agents take over, so a check-up never ends empty.

Both return the same shape, `ResearchResult` in `src/lib/contract.ts` (zod). Storage, payment and the screens do not know
which engine ran. A result in the wrong shape fails loudly at that one join.

### Payment that cannot be skipped in the browser
The server strips the detail, sources and fix of every locked finding before the report is sent (`src/lib/public-report.ts`).
The browser only gets them after the server has confirmed payment with CREEM. For the live demo a small demo-unlock switch
(`DEMO_UNLOCK=on`) opens a report without paying.

### Built to survive a live demo
- Time limits per check-up, per agent and per helper run. Call allowances per agent for web and model calls.
- Rate limits per address on new check-ups and helper runs.
- Web and worker can run as two processes with a job queue; a job that was running when the worker died is put back in line.
- Result cache: the same website within 24 hours loads in about 3 seconds. A change in the contract or agent code makes old entries invalid.
- Prepared-result replay for a demo website (`fixtures/prepared/`) as a safety net.
- `/api/health` shows what is connected: keys, payment mode, agents, problems.

### API
| Route | What |
|---|---|
| `POST /api/reports` | Start a check-up for a website. |
| `GET /api/reports/:id` | Progress while it runs, then the report (locked or full). |
| `POST /api/checkout` | Create the CREEM checkout for a report. |
| `POST /api/creem/webhook` | CREEM tells the server about a payment (signature checked). |
| `POST /api/reports/:id/help` | Run a finding's helper with the owner's answers. |
| `GET /api/health` | What is connected. |

## Business model
- **Free:** the look and the first fix. This is the hook.
- **Paid:** the full list of fixes for this business, through CREEM.
- **Next:** a share of the work passed to partners who do the fix (Lovable today), and a watch service that tells the owner when a competitor or listing changes.

## Run it
```bash
npm install
```
```bash
npm run dev
```
Open http://localhost:3000. It runs with no keys: payment is a local test page and Keenable uses its keyless endpoints.
Copy `.env.example` to `.env` to switch on the real services: `ANTHROPIC_API_KEY`, `KEENABLE_API_KEY`, `CREEM_API_KEY`,
`CREEM_PRODUCT_UNLOCK`, `CREEM_WEBHOOK_SECRET`, `APP_URL`. Keys live only in `.env`, which is not in the repo.

```bash
node --test tests/*.test.mjs
```

Needs one always-on Node server with a writable disk (reports are files in `.data/`). Not Vercel or other serverless hosts.
On a host, set `DATA_DIR` to a disk that survives deploys.

## What is real and what is not
The honest list is kept in [docs/STATUS.md](docs/STATUS.md). In short:
- **Real:** live Keenable research, Claude findings with the evidence check, CREEM test-mode checkout and return check, Lovable links, the deployed server.
- **Not yet checked:** CREEM webhook delivery on the server; whether every listing an agent used belongs to the right business.
- **Branches:** the deployed version is branch `feature/competitors-agent`. The agent team (`agent/`), deploy scripts (`deploy/`),
  the queue and cache (`src/lib/queue.ts`, `src/lib/cache.ts`) and the `fix-help` agent are on that branch if they are not on `main` yet.

## Repo map
| Path | What |
|---|---|
| `src/agents/` | The card agents. How to add one: `src/agents/README.md` |
| `src/lib/contract.ts` | The one data shape between research, storage, payment and screens |
| `src/lib/agents/`, `src/lib/jobs.ts` | The pipeline: runs agents, checks results, runs helpers |
| `src/lib/tools/` | The agents' toolbox: Keenable and Claude |
| `src/lib/creem.ts`, `src/lib/payments.ts` | CREEM checkout, return check, webhook |
| `src/app/`, `src/ux/`, `src/components/` | The screens |
| `agent/` | The Python agent team |
| `deploy/`, `Dockerfile` | Server setup and release scripts |
| `tests/` | Tests for the evidence rules and helpers |
| `docs/SPEC.md` | What we are building (source of truth) |
| `docs/STATUS.md` | What works right now |
| `docs/ux/` | The screens: flow, design rules, research notes |
| `docs/reference/` | CREEM and Keenable API notes and live test results |
| `CLAUDE.md` | Rules for the coding agents working in this repo |

## Team
Emīls Šmits, Marcus Öberg, Olaf, Wael Al-Abbasi.

## Credits
Open-source libraries, APIs and models used:
- CREEM (payments) — https://creem.io
- Keenable (web search for agents) — https://keenable.ai
- Claude (Anthropic) — coding agent and LLM
- Lovable (builds the websites) — https://lovable.dev
- Next.js, React, TypeScript, zod
- Motion (animations) — https://motion.dev
- Google Agent Development Kit (ADK, the agent team in `agent/`) — https://github.com/google/adk-python
- Anthropic Python SDK (how the agent team calls Claude Haiku 5.5 and Claude Sonnet 5.5), FastAPI, Uvicorn and HTTPX (the agent process's service)
- thum.io (pictures of the pages a finding quotes, shown as evidence in the plan) — https://www.thum.io
- LiteLLM and DeepSeek V4.1 Flash 1017 on Verda Inference (optional second model for the agents) — https://verda.com
- Fraunces and Inter typefaces (Google Fonts, SIL Open Font License)
- Google Agent Development Kit (ADK, the agent team in `agent/`) — https://github.com/google/adk-python
- Anthropic Python SDK (how the agent team calls Claude Haiku 5.5 and Claude Sonnet 5.5), FastAPI, Uvicorn and HTTPX (the agent process's service)
- thum.io (pictures of the pages a finding quotes, shown as evidence in the plan) — https://www.thum.io
- LiteLLM and DeepSeek V4.1 Flash 1017 on Verda Inference (optional second model for the agents) — https://verda.com
