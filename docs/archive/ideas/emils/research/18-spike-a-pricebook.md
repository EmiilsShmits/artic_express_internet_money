> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# 18 · Spike A (price book) + Spike E (stale claims): Proof or Price
Run 3 Dec 2026, 02:55-03:12 EET. Plan: plans/haggle-line.md §10. Research only, no code.
Method: Keenable `fetch_page_content` + extraction prompt (index copy, then `max_age_hours:0` live for misses) → cross-checked against **raw HTML via curl** (visible text + JSON-LD `Offer` blocks + FAQ JSON-LD), **Wayback** latest capture (CDX, `id_` raw), and vendor help/support pages via Keenable search.

## 1. Score summary
| Measure | Result |
|---|---|
| **Strict PASS** (Keenable prompt == 2nd source, card complete: tiers, monthly + yearly, min seats, free tier) | **2/12** (Trello, Airtable) |
| PARTIAL (headline price right, something missing or mislabelled) | 7/12 |
| FAIL (no price or a **wrong** price) | 3/12 (Notion, Wrike, Smartsheet) |
| Headline paid-tier price correct from Keenable (best of cached / live / .md) | **9/12**: meets plan's ≥8/12 bar on price only |
| Wrong number returned by Keenable | 1/12: Smartsheet "$129" (monthly $12 and yearly $9 glued together) |
| Complete cards reachable with Keenable + raw-HTML JSON-LD/text as 2nd extractor | ~10/12 (all but Notion monthly, Linear monthly) |
| Latency | Not timed in this run (MCP calls); 15b figures stand |

**Verdict:** Keenable prompt alone is good for the **headline yearly price**, weak on **monthly price, seat minimums/buckets, promo labels**. Not a kill (≥5/12), but the price book must be hand-checked in hours 1-3 as planned, and the builder should also read JSON-LD `Offer` data (monday, Teamwork, Jira, Asana FAQ carry it). Never auto-trust a single prompt extraction for minimums. Demo-safe pages: **ClickUp, monday, Asana, Trello, Airtable**.

## 2. Price book (USD per seat per month; "—" = not offered/not shown)
All acquired 3 Dec 2026 03:00-03:12 EET unless noted. K = Keenable, R = raw HTML curl, W = Wayback, S = support/help page.
| # | Vendor | Free tier | Tier: monthly / yearly | Seat min / buckets | Score | Sources |
|---|---|---|---|---|---|---|
| 1 | ClickUp | Free Forever: unlimited members, 60 MB | Core **$12 / $9** · Business $25 / $17 · MAX $120 / $100 · Enterprise custom | None; every member billed (whole workspace) | PARTIAL | K+R https://clickup.com/pricing ; W 20261203000258 |
| 2 | monday.com (work mgmt) | Free: up to 2 seats, 3 boards | Basic **$12 / $9** · Standard $14 / $12 · Pro $24 / $19 · Enterprise custom | **Min 3 seats**; >40 users → sales | PARTIAL | K https://monday.com/pricing (index 21 Nov) ; R JSON-LD + FAQ ; W 20261202060348 |
| 3 | Asana | Personal: 2 users | Starter **$13.49 / $10.99** · Advanced $30.49 / $24.99 · Enterprise custom | Min 2; +1 to 5, +5 to 30, +10 to 100, +25 to 500, +50 after | PARTIAL | K+R https://asana.com/pricing (FAQ JSON-LD) |
| 4 | Linear | Free: unlimited members, 2 teams, 250 issues | Basic ? / **$10** · Business ? / $16 · Enterprise custom, annual only | None stated | PARTIAL | K https://linear.app/pricing.md (index 2 Dec) ; R JSON-LD on /pricing ; S https://linear.app/docs/billing-and-plans (monthly exists, no price) |
| 5 | Notion | Free (limits not extracted) | Plus **$12 / $10** · Business $24* / $20 · Enterprise custom | None; per member | FAIL | K https://www.notion.com/pricing (index 27 Nov; live: no prices) ; W 20261202221151 ($10/$20 yearly) ; S https://notion.com/releases/page/8 (Plus $12 monthly) ; *Business $24 only third-party |
| 6 | Trello | Free: up to 10 collaborators/workspace | Standard **$6 / $5** · Premium $12.50 / $10 · Enterprise — / $17.50 ($210/user/yr) | None shown (Enterprise "est. cost for N users") | **PASS** | K+R https://trello.com/pricing |
| 7 | Wrike | Free $0 | Team — / **$10** · Business — / $25 (annual only) · Enterprise/Pinnacle custom | Team 2-15 users, Business 5-200; sold in groups of 5 (≤30), 10 (30-100), 25 (>100) | FAIL | K https://www.wrike.com/price/ (cached + live: no prices) ; R text + FAQ JSON-LD |
| 8 | Smartsheet | No free plan; 30-day trial | Pro **$12 / $9** · Business $24 / $19 · Enterprise, AWM custom | Pro max 10 members; Business min 3 | FAIL | K https://www.smartsheet.com/pricing ("$129", Business missing) ; R text (Monthly/Yearly toggle) |
| 9 | Basecamp (flat, **not per-seat**) | Free: 1 project | Freelancer $29 (≤5 users) · Pro $79 (≤10) · Pro Plus $99 (≤15) · Pro Unlimited **$329 / $199** (unlimited users) | Plan caps, not per seat | PARTIAL | K+R https://basecamp.com/pricing ; W 20261110 card "$329/mo if billed monthly" |
| 10 | Teamwork.com | Free: 5 projects, 5 users | Basics **$13.99 / $9.99** · Accelerate $29.99 / $24.99 · Optimize, Enterprise "Let's talk" | Not on page (3rd party says min 3 / min 5: unverified) | PARTIAL | K+R https://www.teamwork.com/pricing/ (JSON-LD offers) |
| 11 | Airtable | Free: up to 5 editors, 1,000 records/base | Team **$24 / $20** · Business $54 / $45 · Enterprise Scale custom | None | **PASS** | K https://www.airtable.com/pricing ; R FAQ ; S https://support.airtable.com/docs/en/airtable-plans |
| 12 | Jira | Free: up to 10 users, 2 GB | Standard **$8.48** / tiered · Premium $15.56 / tiered · Enterprise annual only | Free cap 10; per-user price falls with user tier (default shown) | PARTIAL | K https://www.atlassian.com/software/jira/pricing (index: FAIL; live: OK) ; R JSON-LD `P1M` |

## 3. Failure reasons (what Keenable got wrong or missed)
| Vendor | Score | Reason |
|---|---|---|
| ClickUp | PARTIAL | Prices right, but labelled $12/$25/$120 "promo, regular price"; they are the **monthly-billing** prices (toggle; "save up to 33%" = $17 vs $25). Called seats "pooled" (that is AI credits) |
| monday | PARTIAL | Yearly right; monthly "not shown" (JSON-LD has 12/14/24); missed "Plans start from 3 users". "Special offer" = flat −$10/−$20/−$30 per month at 10 seats, equal to the included AI-credit value ("1,000 credits = $10, special monthly discount −$10"), per index snippet |
| Asana | PARTIAL | Prices right; said "no user seat limits", missed the seat buckets (a 8-person team buys 10 seats) |
| Linear | PARTIAL | /pricing returns no amounts (number-flow widget); .md works, yearly only. Monthly price not published on any first-party page found |
| Notion | FAIL | Cached, live and /us variant all return "no pricing". Prices only in Wayback raw HTML and search snippets |
| Wrike | FAIL | Cached and live: no prices (Angular page). Live got only seat-group FAQ |
| Smartsheet | FAIL | **Dangerous**: returned "$129 per Member/month" (DOM renders "$ 12 9"); Business price missing. Would mislead the engine |
| Basecamp | PARTIAL | Cards right but flat pricing (engine N/A); missed that Pro Unlimited monthly is $329 (now only in FAQ) |
| Teamwork | PARTIAL | Yearly right, monthly missed (in JSON-LD) |
| Jira | PARTIAL | Index copy returned nothing; live OK. Annual is tiered by user band, no per-seat yearly figure |

## 4. Spike E: live stale claims (old LOWER price still published)
| # | Claim (stale) | True today | Where (live check 3 Dec) | Dated evidence | Demo fit |
|---|---|---|---|---|---|
| 1 | ClickUp "Unlimited $7/user/mo, Business $12" (billed annually) | Core $9, Business $17 yearly ($12 / $25 monthly) | First-party help center: https://help.clickup.com/hc/en-us/articles/40980356364311 and .../40976728236951 ("verified April 2026"); Keenable live fetch OK, curl 403 | $7 on pricing page until ≥27 Oct (W 20261027010420), gone by 20261101112332 | **Best: lead beat** |
| 2 | Asana's own comparison guides: "ClickUp $7 Unlimited, $12 Business" (one also says "$8 Core", also wrong) | ClickUp Core $9 | Competitor first-party: https://asana.com/resources/best-project-management-software (pub 27 Oct 2026, $7 live by curl 3 Dec); also .../best-task-management-software, .../best-resource-management-software, .../best-team-collaboration-software ("$8 Core") | Index copies 21-28 Nov | **Strong**: "even Asana's page says $7", realistic buyer source |
| 3 | Wrike compare page: ClickUp "~$7-$10/user", Wrike Team "~$9.80/user" | ClickUp $9; Wrike Team $10 | First-party: https://www.wrike.com/compare/wrike-vs-clickup/ (pub 14 Aug 2024, $9.80 + $7 live by curl 3 Dec) | 2018 Wrike price page showed $9.80 | Good 2nd example (stale on both vendors) |
| 4 | Jira Standard "from $7.53", Premium "$13.53" per user/mo | $8.48 / $15.56 (pricing page JSON-LD, monthly, default tier) | Quasi-first-party: https://community.atlassian.com/forums/discussion/2955217/the-ultimate-jira-setup-guide-2026 (pub 25 Feb 2025, live by curl 3 Dec) | Jira price varies by user band: caveat on stage | Backup only |
| — | Third-party ClickUp $7 still live (not first-party) | — | techpresso.co, onethreadapp.com, rock.so, kavanah.ai (Oct-Nov 2026) | toolsgavel.com and workspace369.com document the Oct 7-Nov 1 switch | Shows why buyers say "$7" |
Checked and **not** stale: clickup.com/compare/asana-vs-clickup and /monday-vs-clickup (now $9 live), ClickUp blog cards ($9), monday use-case/blog pages ($9/$12/$19), Notion pages ($10/$20). Basecamp Pro Unlimited fell $299 → $199 yearly (Oct→Nov 2026), so old pages show a *higher* price: wrong direction for the demo.

## 5. Actions for 09:30
- Keep ClickUp $7 → $9 as the lead beat; re-check the help article live at 09:45. Add Asana's guide as the "where the buyer saw $7" card.
- Price book: hand-enter monthly prices and minimums for monday, Asana, Teamwork, Wrike, Smartsheet from the raw/JSON-LD values above; exclude Basecamp (flat) and Notion/Linear monthly (unknown) from automatic matching.
- Builder rule (pseudocode): if a prompt result has a number with no billing period, or digits glued ("129"), reject the card and fall back to JSON-LD/raw text.
