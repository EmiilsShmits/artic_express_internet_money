> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# 20 · Price book, verified (two sources per value)

Acquired 2026-12-03 (07:31-07:34 EET). Data: `20-pricebook.json`. Prices USD per seat per month unless noted.

## 1. Score

| Status | Tier rows (of 41) |
|---|---|
| VERIFIED | 27 |
| SINGLE-SOURCE | 3 (Notion Plus, Notion Business, Smartsheet Business monthly) |
| CONFLICT | 0 on prices (1 on seat rules: Airtable) |
| NOT-PUBLISHED | 11 (custom/contact-sales, plus Linear monthly) |

Note: Linear "Enterprise" is VERIFIED as annual-only/custom, so it has no number. Seat-rule status: 10 VERIFIED, 1 SINGLE-SOURCE (Trello), 1 CONFLICT (Airtable).

- demo_safe vendors: **4 of 12** (Asana, Trello, Basecamp, Airtable).
- 03:00 spike: 2/12 strict pass. Now 4/12 (+2).

## 2. Price table

| Vendor | Model | Tier | Monthly | Yearly (per mo) | Status | Seat rules |
|---|---|---|---|---|---|---|
| ClickUp | per-seat | Core | 12 | 9 | **VERIFIED** | none; all members billed, guests free (VERIFIED) |
| ClickUp | | Business | 25 | 17 | **VERIFIED** | |
| ClickUp | | MAX | 120 | 100 | **VERIFIED** | |
| ClickUp | | Enterprise | - | - | NOT-PUBLISHED | |
| monday | banded | Basic | 12 | 9 | **VERIFIED** | min 3, buckets of 5 after 3, >40 quote (VERIFIED) |
| monday | | Standard | 14 | 12 | **VERIFIED** | |
| monday | | Pro | 24 | 19 | **VERIFIED** | |
| monday | | Enterprise | - | - | NOT-PUBLISHED | |
| Asana | banded | Starter | 13.49 | 10.99 | **VERIFIED** | min 2; 2-5, then +5 to 30, +10 to 100, +25 to 500, +50 (VERIFIED) |
| Asana | | Advanced | 30.49 | 24.99 | **VERIFIED** | |
| Asana | | Enterprise | - | - | NOT-PUBLISHED | |
| Linear | per-seat | Basic | - | 10 | **VERIFIED** (yearly only) | all roles billed, no min (VERIFIED) |
| Linear | | Business | - | 16 | **VERIFIED** (yearly only) | |
| Linear | | Monthly billing | - | - | NOT-PUBLISHED | |
| Linear | | Enterprise | - | - | VERIFIED (annual-only, custom) | |
| Notion | per-seat | Plus | 12 | 10 | FLAG: SINGLE-SOURCE | per member, guests free (VERIFIED) |
| Notion | | Business | 24 | 20 | FLAG: SINGLE-SOURCE | |
| Notion | | Enterprise | - | - | NOT-PUBLISHED | |
| Trello | per-seat | Standard | 6 | 5 | **VERIFIED** | none; multi-board guests billed (FLAG: SINGLE-SOURCE) |
| Trello | | Premium | 12.50 | 10 | **VERIFIED** | |
| Trello | | Enterprise | - | 17.50 | **VERIFIED** (yearly only) | |
| Wrike | per-seat | Team | - | 10 | **VERIFIED** (annual-billing only) | 2-15 users; groups of 5/10/25 (VERIFIED) |
| Wrike | | Business | - | 25 | **VERIFIED** (annual-only plan) | 5-200 users |
| Wrike | | Pinnacle/Apex | - | - | NOT-PUBLISHED | |
| Smartsheet | per-seat | Pro | 12 | 9 | **VERIFIED** | max 10 members (VERIFIED) |
| Smartsheet | | Business | 24 | 19 | FLAG: SINGLE-SOURCE (monthly) | min 3 members |
| Smartsheet | | Enterprise | - | - | NOT-PUBLISHED | 10+ members |
| Basecamp | flat | Freelancer | 29 | n/a | **VERIFIED** | no per-user fees; cap 5 users (VERIFIED) |
| Basecamp | | Pro | 79 | n/a | **VERIFIED** | cap 10 |
| Basecamp | | Pro Plus | 99 | n/a | **VERIFIED** | cap 15 |
| Basecamp | | Pro Unlimited | 329 | 199 | **VERIFIED** | unlimited |
| Teamwork | per-seat | Basics | 13.99 | 9.99 | **VERIFIED** | min 3 (VERIFIED) |
| Teamwork | | Accelerate | 29.99 | 24.99 | **VERIFIED** | min 5 |
| Teamwork | | Optimize / Enterprise | - | - | NOT-PUBLISHED | min 5 (Optimize) |
| Airtable | per-seat | Team | 24 | 20 | **VERIFIED** | CONFLICT: Edit (pricing FAQ) vs Commenter+ (help page) |
| Airtable | | Business | 54 | 45 | **VERIFIED** | Editor+ |
| Airtable | | Enterprise Scale | - | - | NOT-PUBLISHED | |
| Jira | banded | Standard | 9.70 (users 1-100, graduated) | annual = flat band totals | **VERIFIED** | graduated monthly; flat annual bands |
| Jira | | Premium | 19.60 (users 1-100, graduated) | annual = flat band totals | **VERIFIED** | |
| Jira | | Enterprise | - | - | NOT-PUBLISHED | |

## 3. Demo-safe set and exclusions

**Demo-safe (4):** Asana, Trello, Basecamp, Airtable.
(Caveats: Airtable seat-rule CONFLICT, so use editor count; Trello seat rules single-source; Basecamp is flat, not per-seat.)

| Excluded | Reason |
|---|---|
| ClickUp | Keenable mislabels monthly ($12 read as yearly); hand-enter monthly |
| monday | Keenable returns yearly only; geo/A-B variation |
| Linear | Monthly not published; Keenable /pricing returns no amounts |
| Notion | Live fetch returns no prices; monthly single-source |
| Wrike | Keenable returns no prices; no monthly price exists |
| Smartsheet | Keenable glues digits ("129"); Business monthly single-source |
| Teamwork | Keenable misses monthly and seat minimums |
| Jira | Pricing page gives a blended 300-user average, not a seat rate |

## 4. Extraction traps and builder rules

| Vendor | Trap |
|---|---|
| ClickUp | Big number = yearly; struck "Regular price" number = MONTHLY. Ignore "$20 value" credits. |
| monday | Yearly only from Keenable; read currency from JSON-LD, not glyph; cart totals (10 seats) are not per-seat; restrict to Work Management block. |
| Asana | FAQ missing in Keenable ("No user seat limits" is wrong; seats are bucketed); JSON-LD Offer = yearly only; monthly from "billed monthly" text. |
| Linear | No monthly anywhere; never infer it. |
| Notion | Client-rendered; raw HTML only holds yearly defaults; ignore credit and domain add-on prices. |
| Trello | Headline number is annual; monthly in small print; reject "$5USD" glue. |
| Wrike | Single number is annual-billing; Keenable returns nothing; monthly = null. |
| Smartsheet | Digits split across spans, ~13 currencies; parse `monthly-price` / `annual-price` classes in the USD block. |
| Basecamp | No yearly number means not offered; $329 only in FAQ. |
| Teamwork | Take monthly/yearly from JSON-LD category, not position; min seats from comparison row. |
| Airtable | Seat definition conflict (Edit vs Commenter+); ignore legacy Pro Starter Pack entries. |
| Jira | Pricing-page $8.48/$15.56 are blended 300-user averages; use licensing page tables. |

**Builder rules**
- Never take the first number as monthly; map monthly vs yearly only from labels, JSON-LD category, DOM class or toggled state.
- A missing yearly or monthly figure means null (not offered / not published), never zero and never inferred.
- Do not trust a null from Keenable prompt extraction; check raw HTML, JSON-LD and pricing.md.
- Reject glued digits, currency glue, cart totals, credit/add-on prices and promo "value" figures.
- Read currency from JSON-LD priceCurrency, not the glyph.
- Per-seat comparison engine must skip flat (Basecamp) and band-priced vendors (Jira, Asana, monday) or compute from user count.
- Never feed help-center comparison articles into the price book.
- Notion, Linear, Wrike, Smartsheet: hard-code with citation, do not fetch live on stage.

## 5. Stale-claim lead beat

**Still live: YES (lead_beat_ok = true).** All 12 claims checked 2026-12-03 are still live.

| Source | Shows | Truth |
|---|---|---|
| help.clickup.com vs Monday (40980356364311) | ClickUp Unlimited $7 / Business $12, "verified April 2026"; curl 403, Keenable only | Core $9 / Business $17 yearly |
| help.clickup.com vs Asana (40976728236951) | same | same |
| asana.com best-project-management (pub 27 Oct) | $7 / $12 (quote the ClickUp row only) | same |
| asana.com best-task-management, best-resource-management | $7 / $12 | same |
| asana.com best-team-collaboration | "legacy Unlimited $7" (weakest) | same |
| wrike.com/compare/wrike-vs-clickup | Wrike Team ~$9.80, ClickUp ~$7-$10 | Wrike $10, ClickUp Core $9 |
| community.atlassian.com Jira guide | Standard $7.53 | $8.48 blended; $9.70 marginal |

**New finds**
- **smartsheet.com/s/top-10-pm** (strongest): Smartsheet $7, monday $8, Wrike $9.80, ClickUp $10 in one table. monday Basic rose to $9 on 11 Jan 2024 (monday blog). Smartsheet Pro $7 to $9 sits between Jun 2024 and Oct 2025 captures.
- **notion.com/fr/md/industry-page-parent**: Plus $8/$10, Business $15/$18; true Business $20/$24 since 13 May 2025 release note.
- **atlassian.com test-management article**: Jira Standard $7.53 (edited 11 Sep 2026); true $8.48/$15.56 from 13 Oct 2026.
- **teamwork.com blogs** (project-planning-tools, task-management-tools, best-project-collaboration-tools): ClickUp $7/$12; monday-alternatives says $5.
- smartsheet.com best-spreadsheet-apps guide (2016): weak demo value.
- Caveats: Wayback went unreachable mid-run; Notion Plus $8 to $10 undated; Wrike, Jira community and three Asana pages checked by curl only. No stale-low pages found for Linear, Trello, Airtable.

## 6. Changed since 03:00 spike

- ClickUp: monthly 12/25/120 now confirmed by rendered monthly toggle; seat rule backed by FAQ. Do not model "Business Plus".
- monday: monthly confirmed by JSON-LD + toggle; live "first year discount" and AI-credits lines mean 10-seat totals differ from 10 x seat; bucket detail added.
- Asana: monthly confirmed by "billed monthly" wording; seat buckets confirmed by two first-party sources.
- Linear: yearly 10/16 confirmed twice; monthly still not published; guests billed as members.
- Notion: Business monthly $24 gained first-party promo source, still single-source; Plus $12 from a 2024 release note only.
- Trello: unchanged; added multi-board guest rule.
- Wrike: monthly resolved to NOT-PUBLISHED / not offered; seat bands confirmed.
- Smartsheet: Business monthly $24 downgraded to SINGLE-SOURCE; Pro is new-customers only; mapping proven from DOM classes.
- Basecamp: free plan is 3 users max; annual not offered on three tiers; $329 now only in FAQ.
- Teamwork: seat minimums now first-party VERIFIED (Basics 3, Accelerate 5, Optimize 5).
- Airtable: new CONFLICT on who is billed on Team; free-tier caps precise.
- Jira: $8.48/$15.56 reclassified as blended averages; true marginal $9.70/$19.60; annual flat bands added.
- Overall: no list price changed since the spike; demo-safe went from 2 to 4.
