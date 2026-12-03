# SPEC
Track: main track (CREEM × Keenable).
Team: Emīls, Marcus, Wael, Olaf. Working name: TBD.
Last update: 3 Dec, 13:45.

## How to read this file
Each section has a status.
- **FIXED**: set by the event or agreed by the team.
- **DRAFT**: proposed by the section's owner. Build against it, expect small changes.
- **OPEN**: not decided. Don't build on a guess; ask the owner.

The product itself (what the owner sees, cards, prices, partners) is still being shaped.
Where that discussion stands is in [CONTEXT.md](CONTEXT.md). It moves here when the team agrees.

## Fixed by the event — FIXED
- Must use both CREEM and Keenable, central to the product.
- Submission by 18:00 on 3 Dec: 2-minute video on YouTube, public GitHub repo, short description.
- Everything is built during the event. Round 1: 1:30 pitch and demo together, 1:30 questions.

## Product in one line — OPEN
A local business owner pastes their website and gets a researched result about their business; part is free, the rest is paid.
Details: [CONTEXT.md](CONTEXT.md).

## Who owns what — FIXED (as said on 3 Dec)
| Area | Owner | Delivers |
|---|---|---|
| Pipeline + connections | Emīls | The running skeleton online, the report contract, Keenable / CREEM / model clients, deploy |
| UX / UI | Olaf | The screens and the user flow |
| Research brain | _name to fill in_ | The logic that turns a business URL into findings |

## The pipeline — DRAFT (owner: Emīls)
The pipeline does not know what the cards are about. It moves a report through its stages
and runs the agents. Whatever the team decides to offer fits as an agent.

```mermaid
flowchart TD
  O[Business owner] --> S[Screens<br/>PLUG: UX]
  S --> API[API routes]
  API --> J[Job runner]
  J --> ST[(Report store)]
  J --> R[Research parts of all agents<br/>PLUG: one folder per agent, run in parallel]
  API --> H[Help part of one agent<br/>PLUG: same folder]
  R --> T[Toolbox: search, fetch, model]
  H --> T
  H --> P[Provider connection<br/>e.g. Lovable]
  T --> K[Keenable]
  T --> M[Model]
  API --> PAY[Payments] --> C[CREEM]
```

One customer, in order: paste website → all agents research in parallel → teaser (locked) → pay →
full cards → press an agent's help button on a finding → answer its questions → the agent works →
result and provider link on the card.

## How to plug in — DRAFT
### Agents (research brain, and anyone adding a card)
- **Your folder:** `src/agents/<id>/`. One agent = one folder = one card. How-to and template: `src/agents/README.md`.
- **An agent can have:** a research part (its card), a help part (acts on one finding after payment),
  extra questions for the owner, `knowledge.md` (domain knowledge), `skills/*.md` (task instructions), a provider.
- **You get from the pipeline:** `search`, `fetch` (both Keenable), `llm`, `llmJson`, `progress`, your knowledge and skills,
  and the provider connection. No keys, no hosting, no HTTP to think about.
- **Checked for you:** every agent's output is validated. A failing or slow agent loses its own card only.
- **Demo safety net:** a file `fixtures/prepared/<hostname>.json` is replayed for that website instead of live research.
- **You don't touch:** storage, payment, screens, `src/lib/`.
- The two agents in the repo (`website-check`, `new-website`) are stubs that show the shape. Their content is placeholder.

### UX
- **Your files:** `src/screens/`, one file per screen: `StartScreen`, `ResearchScreen`, `TeaserScreen`, `ResultsScreen`, `HelpPanel` (an agent's questions, progress and result on a card), `StatusScreens`, `PartnersPage`. Each ships as a plain placeholder.
- **You build:** the inside of each file. Keep the props; change everything else.
- **You get from the pipeline:** the report as props and three callbacks, `onStart`, `onUnlock` and `onHelp`. Which screen shows is decided for you from the report's state.
- **You don't touch:** `src/app/`, `src/lib/`. No API calls, polling or payment code in the screens.
- Addresses: `/` start, `/r/<id>` research + teaser + results (same link, refresh-safe), `/partners`.
- If the screens are built outside this repo (for example in Lovable), they call the API below instead; tell Emīls so he can allow that site.

### Connections (Emīls)
| Connection | Used for | State |
|---|---|---|
| Keenable search + fetch | Agents | In the repo. Worked keyless |
| Keenable Time Machine / SELECT | Optional, if research wants history or tables | Needs a key |
| CREEM checkout | Payment | Checkout creation worked in test mode. Paying it and the webhook are untested |
| CREEM subscription / credits | Optional, if the team wants a recurring plan | Credits worked in test mode. Recurring product untested |
| Model API (Claude) | Agents | In the repo. Not yet run with a real key |
| Lovable (provider) | Help part of an agent | Link handover (Build with URL), no key. Format checked in Lovable's docs on 3 Dec. Their REST API: not used |
| Hosting | Getting it online | OPEN |

Test details: [reference/](reference/).

## Report contract — DRAFT v1
The one thing all areas share. Change it only through Emīls. The code version in `src/lib/contract.ts` is the source of truth.

```ts
type Report = {
  id: string
  status: "queued" | "running" | "done" | "failed"
  progress: { label: string; done: boolean }[]   // waiting screen, one line per agent
  input: { url: string; instagram?: string }
  business?: { name: string; summary: string }
  sections: Section[]                            // the cards, one per agent
  unlocked: boolean                              // true after payment
  agents: Record<string, AgentInfo>              // agents that offer help in this report
  help: Record<string, HelpRun>                  // help requests by finding id; empty while locked
  error?: string                                 // set when status is "failed"
  createdAt: string                              // ISO time
}

type Section = {
  id: string            // the agent's id
  title: string
  summary: string       // teaser line, always visible, e.g. "5 improvements found"
  findings: Finding[]
  agent?: string        // set by the pipeline
}

type Finding = {
  id: string            // "<agent id>.<id the agent chose>"
  title: string         // always visible
  free: boolean         // true = fully visible before payment
  help?: string         // id of the agent that can help with it; always visible
  // Everything below is removed by the server while the report is locked and the finding is not free.
  detail?: string
  sources?: { url: string; title?: string; date?: string }[]
  fix?: { label: string; before?: string; after?: string; url?: string }
  partner?: { name: string; url: string; offer?: string }
}

type AgentInfo = {
  id: string; title: string
  label: string                                  // help button text
  description?: string
  provider?: { id: string; name: string }
  questions: { id: string; label: string; type: "text" | "longtext" | "choice";
               options?: string[]; required: boolean; placeholder?: string }[]
}

type HelpRun = {
  agent: string
  status: "running" | "done" | "failed"
  progress: { label: string; done: boolean }[]
  answers: Record<string, string>
  result?: { summary: string
             blocks: { title: string; text: string }[]
             actions: { kind: "link"; label: string; url: string; provider?: string; note?: string }[] }
  error?: string
  startedAt: string; updatedAt: string
}
```

## API — DRAFT v0
| Method | Path | Body → result |
|---|---|---|
| POST | `/api/reports` | `{ url, instagram? }` → `{ id }`. Starts research |
| GET | `/api/reports/:id` | → `Report`. Poll while `status` is `queued` or `running`. `?confirm=1` after returning from payment |
| POST | `/api/reports/:id/help` | `{ findingId, answers }` → `{ ok }`. Starts that finding's agent. Needs an unlocked report. Poll the report while the run is `running` |
| POST | `/api/checkout` | `{ reportId, plan? }` → `{ checkoutUrl }`. One plan today: `unlock`. Others: OPEN |
| POST | `/api/creem/webhook` | Called by CREEM. Marks the report unlocked |
| POST | `/api/dev/pay` | Stub payment. Only works while no CREEM key is set |
| GET | `/api/health` | What is connected, which agents and providers exist, and problems found in them |

## Demo story — OPEN
Current thinking, following the notebook flow: paste the demo business URL → waiting screen → teaser with one free finding →
pay in a CREEM test checkout → full results. To be agreed with the UX owner.

## Open pipeline questions — OPEN (Emīls)
- Hosting. The skeleton is one Next.js server that must stay running, with a writable disk that survives deploys (reports are files; set `DATA_DIR`). Not serverless. Which host: OPEN.
- Whether the screens live in this repo or in Lovable.
- Help after payment: included in the unlock (how it works now), or paid per agent run through CREEM. OPEN, team decision.
- Help asks its questions in one form. A back-and-forth conversation with an agent is not built.
- Providers: Lovable by link only. Acting inside a provider with a key (their API) is not built.
- Not yet tested with real services: a paid CREEM checkout, CREEM webhook delivery, the model call.
