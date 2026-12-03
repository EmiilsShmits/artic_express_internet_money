> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# Ideas
Score each idea 1–5 per judging criterion (each worth 20 pts). Feasible = demoable by 18:00 on day 1.
Every idea must use both CREEM and Keenable. Bonus column: could it also enter Boat / Verda?
Overnight run 3 Dec 00:55–03:xx: 102 ideas → 36 + 40 judged → 11 finalists attacked → 4 build-ready plans. Full trail in research/ (start at research/17-recommendation.md).

## Final 4 (3 independent final judges, scores /5 = judges' mean /20 ÷ 4)
| Idea | Tech execution | CREEM + Keenable | Business logic | Creativity | Demo | Feasible by 18:00? | Boat/Verda? | Total /100 |
|------|----------------|------------------|----------------|------------|------|--------------------|-------------|-------|
| **Proof or Price** (was Haggle Line) — PICK | 3.8 | 4.5 | 3.8 | 3.4 | 4.3 | yes (chat-first, voice on top) | Verda light | **79.0** |
| **Witness** — BACKUP | 4.0 | 4.0 | 3.8 | 3.7 | 3.9 | yes, if hour-1 event checks pass | Verda light | **77.7** |
| Shelf Life | 3.3 | 4.0 | 2.7 | 4.5 | 2.9 | partly (thin change data) | — | 68.7 |
| Callproof | 3.2 | 3.4 | 2.4 | 3.7 | 3.3 | risky (voice turn latency) | Verda (combo) | 64.0 |

Side quests: Verda light = GO (backend on a Verda CPU box + process log). Boat "MPC at a Million" = NO-GO by default (gates in research/17-recommendation.md §4).

## Notes per idea
- **Proof or Price** — sales line (chat first, voice on top) for seat-based SaaS. Buyer says "X is cheaper"; Keenable checks X's real price live (price book + live re-check + dated snapshot); deterministic code computes the verified gap; it cuts only by that gap and never below the floor; closes with a single-use CREEM discount checkout; merchant pays $149/mo + 3% outcome fee from CREEM credits. Plan: research/plans/haggle-line.md
- **Witness** — evidence engine for Nordic/Baltic travel-insurance disruption claims (ferry cancellations, strikes, closures): VERIFIED / CONTRADICTED / INCONCLUSIVE + "was it public before the policy was bought?" flag, with dated receipts. Insurer pays 2 CREEM credits per sourced receipt. Fits Emīls's insurance background. Plan: research/plans/witness.md
- **Shelf Life** — cited facts sold with a best-before date priced from how often the value changed; fee refunded in credits if it changes early. Most original, weakest business case. Plan: research/plans/shelf-life.md
- **Callproof** — voice agent checks a rival's live price before saying a comparison aloud; CREEM-paid checks; runs on Verda. Plan: research/plans/callproof.md
- Killed or dropped and why: research/16-finalists-attack.md (finalists), research/14-round5-scores.md (40 round-4 ideas), research/11-ideas-longlist.md (36 round-2 ideas).
