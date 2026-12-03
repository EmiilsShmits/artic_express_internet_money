# SPEC
Track: main track (CREEM × Keenable).
Team: Emīls, Marcus, Wael, Olaf. Working name: TBD.
Last update: 3 Dec, 12:00.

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
The pipeline does not know what the findings are about. It moves a report through five stages.
Whatever the team decides to offer fits as content inside the report.

```mermaid
flowchart LR
  A[1 Intake<br/>url, instagram] --> B[2 Research<br/>PLUG: research brain]
  B --> C[3 Store<br/>report by id]
  C --> D[4 Screens<br/>PLUG: UX]
  D --> E[5 Payment<br/>CREEM]
  E -->|unlock| C
  B -.uses.-> K[Keenable client]
  B -.uses.-> M[Model client]
```

## How to plug in — DRAFT
### Research brain
- **You write:** one function. Input `{ url, instagram? }`. Output: a list of `sections` in the report shape below.
- **You get from the pipeline:** `search(query)`, `fetch(url)` (both Keenable), `llm(prompt)`, and `progress(label)` to update the waiting screen.
  No keys, no hosting, no HTTP to think about.
- **You don't touch:** storage, payment, screens.
- Language and folder: OPEN, tell Emīls what you prefer.

### UX
- **You build:** the screens.
- **You get from the pipeline:** the API below and [`fixtures/example-report.json`](../fixtures/example-report.json), so screens can be built before research or payment work.
- **You don't touch:** research, storage, payment logic. The Unlock button only calls `POST /api/checkout` and follows the returned link.
- Where the screens are built (in this repo, or in Lovable calling the API): OPEN, tell Emīls.

### Connections (Emīls)
| Connection | Used for | State |
|---|---|---|
| Keenable search + fetch | Research | Worked in a keyless test. Not in this repo yet |
| Keenable Time Machine / SELECT | Optional, if research wants history or tables | Needs a key |
| CREEM checkout | Payment | Checkout creation worked in test mode. Paying it and the webhook are untested |
| CREEM subscription / credits | Optional, if the team wants a recurring plan | Credits worked in test mode. Recurring product untested |
| Model API (Claude) | Research | Not in this repo yet |
| Hosting | Getting it online | OPEN |

Test details: [reference/](reference/).

## Report contract — DRAFT v0
The one thing all three areas share. Change it only through Emīls.

```ts
type Report = {
  id: string
  status: "queued" | "running" | "done" | "failed"
  progress: { label: string; done: boolean }[]   // lines on the waiting screen
  input: { url: string; instagram?: string }
  business?: { name: string; summary: string }
  sections: Section[]                            // the cards; any number, any topic
  unlocked: boolean                              // true after payment
  createdAt: string                              // ISO time
}

type Section = {
  id: string            // "website", "competitors", ... chosen by research
  title: string
  summary: string       // teaser line, always visible, e.g. "5 improvements found"
  findings: Finding[]
}

type Finding = {
  id: string
  title: string         // always visible
  free: boolean         // true = fully visible before payment
  // Everything below is removed by the server while the report is locked and the finding is not free.
  detail?: string
  sources?: { url: string; title?: string; date?: string }[]
  fix?: { label: string; before?: string; after?: string; url?: string }
  partner?: { name: string; url: string; offer?: string }
}
```

## API — DRAFT v0
| Method | Path | Body → result |
|---|---|---|
| POST | `/api/reports` | `{ url, instagram? }` → `{ id }`. Starts research |
| GET | `/api/reports/:id` | → `Report`. Poll while `status` is `queued` or `running` |
| POST | `/api/checkout` | `{ reportId, plan }` → `{ checkoutUrl }`. Plans: OPEN |
| POST | `/api/creem/webhook` | Called by CREEM. Marks the report unlocked |

## Demo story — OPEN
Current thinking, following the notebook flow: paste the demo business URL → waiting screen → teaser with one free finding →
pay in a CREEM test checkout → full results. To be agreed with the UX owner.

## Open pipeline questions — OPEN (Emīls)
- Stack and hosting. Research may run for minutes, which rules out plain short-lived serverless functions without a job runner.
- Where reports are stored.
- Whether the screens live in this repo or in Lovable.
- Which language the research brain is written in.
