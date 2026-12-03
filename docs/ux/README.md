# The screens and how they work (UX)

Owner: Olaf. The look is in [DESIGN.md](DESIGN.md). What the research should find is in
[KEENABLE-RESEARCH.md](KEENABLE-RESEARCH.md) (short) and [RESEARCH-BRIEF.md](RESEARCH-BRIEF.md) (long notes, written
before this branch met the pipeline: its data shapes and endpoints are not the ones used here).

## The flow
| Step | Route | What the owner sees |
|---|---|---|
| 1 | `/` | One field for the website, Instagram optional |
| 2 | `/looking` | The research running: one step per card agent, from `report.progress` |
| 3 | `/found` | One picture card per agent (`report.sections`), with titles of what was found |
| 4 | `/results` | The plan: each finding with what we saw, before/after, every source with its date, the partner link, and the agent's help button |
| 5 | `/my-business`, `/partners` | Dashboard and helpers (sample data for now) |

`/pay` and `/pay/demo` (pick and pay per card) exist but are skipped. `/pay/done` is where CREEM sends the owner back to. `/r/<id>` (the pipeline's own placeholder screens) still works.

## Where things are
| Path | What |
|---|---|
| `src/app/<route>/page.tsx` | The screens |
| `src/components/` | Shared parts: buttons, picture cards, the sky, the card drawings |
| `src/ux/api.ts` | The only file the screens call. Talks to `/api/reports` (see docs/SPEC.md) |
| `src/ux/live.ts` | Turns the pipeline's `Report` into the screens' card shapes |
| `src/ux/types.ts` | The screens' shapes |
| `src/ux/brand.ts` | Product name, the sample-data button, and the payment switch |
| `src/screens/HelpPanel.tsx` | The agent's questions and result, restyled; logic unchanged |

## Rules the screens follow
- **One payment opens the whole plan.** "Open all results" asks the server (`openResults` in `src/ux/api.ts`):
  without a CREEM key the pipeline's test unlock (`/api/dev/pay`) opens everything for free; with a CREEM key the
  browser goes to the CREEM checkout and comes back on `/pay/done`, which waits until the server has confirmed the payment.
  Picking and paying per card (`BRAND.payments = true`, the `/pay` screens) is still a demo on sample prices.
- **Locked or open comes from the server** (`report.unlocked`), never from the browser.
- **No invented numbers on real results.** Gains, prices, totals and the research counters show only for the sample café.
- **The sample café never touches the network.** "Try it with a sample café" runs on `src/ux/sample-data.ts`.
- **Card pictures:** the drawing is picked from words in the agent's id and title (`topicFor` in `src/ux/topics.ts`):
  competitor, automation, review, search, post, ad, pay, message, website, and so on. An agent named
  `competitors` or "Your competitors" gets the competitors drawing. Anything else gets a coloured icon.

## Still sample data
Past check-ups, the monthly watch, the helpers list and the "join as a helper" form. The pipeline has no endpoints for them yet.
