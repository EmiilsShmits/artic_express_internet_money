> **Emīls's view, not a team decision.** From an AI-assisted overnight research run (3 Dec 00:55–07:45). Words like "pick", "call" or "recommendation" are proposals. See [docs/archive/README.md](/docs/archive/README.md).

# 06 - Trends & market: agentic commerce x pricing x paid data (as of 3 Dec 2026)

Method: Keenable search (primary), read-only. Dated 2026 sources. "HYP" = my hypothesis, not sourced.
Gotcha: keyless Keenable = 10 req/s shared per IP (got 429s with parallel calls). Use the team API key at the event.

## 1. Landscape in 10 lines

| Area | State (Dec 2026) | Source |
|------|------------------|--------|
| x402 (Coinbase, now Linux Foundation x402 Foundation, op. launch 14 Jul 2026) | 196M+ txns lifetime; >half from a late-2025 PING-token frenzy; 87% of payments are 1c-10c; median ~$0.006-0.01 | [Fireblocks](https://fireblocks.com/blog/agent-economy-numbers-x402-data), [Chainalysis](https://chainalysis.com/blog/north-america-crypto-adoption-2026) |
| Real demand is thin | Bazaar: 34k endpoints, only 420 with 10+ payers; 30d = ~916k paid calls. Allium Q3: agent payments 68M but ~$3.7M value (~5c each) | [dev.to/tanod](https://dev.to/tanod/what-ai-agents-actually-pay-for-over-x402-30-day-data-from-the-bazaar-d6d), Fireblocks |
| What agents buy | Web search 42% of calls (Exa, Firecrawl, Tavily at ~$0.007-0.01), chain reads, company/people enrichment ($0.005-0.28), news. Agents buy inputs, not finished services; they compare 402 quotes and pick the cheaper | [Turnkey](https://turnkey.com/blog/agents-buying-coinbases-x402-bazaar-discovery-layer), [Smarty Labs](https://smartylabs.io/blog/what-ai-agents-actually-buy) |
| Stripe MPP (Machine Payments Protocol) with Tempo, 18 Mar 2026 | HTTP 402 + charge/session/subscription, cards via Shared Payment Tokens or stablecoin; SPT card min $0.50, stablecoin min 0.01 USDC; streaming payments added Apr 2026 | [Stripe MPP explainer](https://looot.ai/blog/machine-payments-protocol-stripe-mpp-explained), [Tempo](https://tempo.com/learn/ai-payment-processing) |
| ACP (OpenAI+Stripe) | Consumer checkout; OpenAI Instant Checkout retired 24 Mar 2026. AP2 (Google) donated to FIDO Alliance 28 Apr 2026, no provider self-reports support | [pinkwallet](https://pinkwallet.com/agentic/learn/x402-vs-ap2-vs-acp), [eco.com](https://eco.com/support/en/articles/14845486-stripe-machine-payments-protocol-mpp) |
| Cloudflare | Monetization Gateway (beta, US only): charge agents for APIs/MCP tools/datasets via x402, USDC on Base, $0.001-$100; Agents SDK `paidTool()` = $0.01/call MCP tool in ~5 lines; Pay Per Crawl | [CF blog](https://blog.cloudflare.com/monetization-gateway-beta), [docs](https://developers.cloudflare.com/agents/tools/payments/x402/charge-for-mcp-tools) |
| AWS | 19 Nov 2026: AWS Marketplace accepts x402 from agents via Bedrock AgentCore, USD on the AWS bill, no wallet | [cryptocadet](https://cryptocadet.io/news/x402-explained-how-ai-agents-can-now-pay-websites-aws-just-turned-it-on) |
| Nevermined, Skyfire-style layers | Paywall + credits for MCP/agent APIs (card or stablecoin, prepaid or PAYG, "burn credits" per call) | [Nevermined](https://nevermined.ai/docs/integrations/mcp) |
| Stripe for coding agents | `stripe agent setup` installs plugin + MCP (mcp.stripe.com) + skills into Claude Code/Cursor/Codex; Stripe Projects provisions 49 providers incl. Metronome from CLI | [soloop](https://soloop.io/blog/stripe-mcp-claude-code), [Stripe](https://stripe.com/blog/stripe-projects-adds-new-agents-providers-developer-controls) |
| CREEM 2.0 (17 Sep 2026) | MoR, 3.9% + 40c, 190+ countries, MCP + CLI + full API, SKILL.md agent onboarding, credits ledger API (credit/debit/reverse, idempotency keys), Moderation API, 1,000+ AI apps | [CREEM 2.0](https://creem.io/blog/introducing-creem-2-0), [AI page](https://creem.io/solutions/ai), [docs](https://docs.creem.io) |

Key read: x402/MPP are crypto-first and price in cents; **CREEM's angle is fiat cards + MoR tax + credit packs** (a buyer prepays $5-20, agent burns credits per call). That fits the sub-$0.50 card-minimum gap that Stripe MPP leaves open (SPT min $0.50). Pitch it as "x402 UX, card rails, VAT handled".

## 2. Time-sensitive hook (very strong for CREEM judges)

- **Lemon Squeezy is being shut down.** Stripe closed sign-ups 16 Nov 2026; payments stop **31 Mar 2027**, no extension. Migration tool for Stripe Managed Payments opens 2 Dec; LS says start by mid-Jan, takes 4-8 weeks. Managed Payments gaps: no license keys/file delivery, no PayPal, fewer countries; links/webhooks/checkout URLs must be replaced by hand. ([Dealroom](https://dealroom.co/news/173924-stripe-to-shut-down-lemon-squeezy-two-years-after-buying-it), [checkoutpage](https://checkoutpage.com/blog/lemon-squeezy-shutting-down), [kanopylabs](https://kanopylabs.com/blog/lemon-squeezy-alternatives-stripe-managed-payments-or-paddle))
- CREEM already published a Lemon Squeezy migration doc, "recommended: with your AI agent", test mode first ([docs.creem.io/getting-started/migrate](https://docs.creem.io/getting-started/migrate)). So a **"migrate-to-CREEM agent" is on CREEM's own roadmap** - differentiate (see idea 2).
- EU dates that drive "why now" in regulated domains: Machinery Regulation 2023/1230 applies **20 Jan 2027** (cybersecurity + self-evolving ML in CE marking, [Certivo](https://certivo.com/blog-details/the-eu-machinery-regulation-lands-in-2027-cybersecurity-and-ai-safety-enter-ce-marking)); AI Act Annex III (life/health insurance pricing, credit scoring) moved to **2 Dec 2027**, Art. 50(2) transparency to **2 Dec 2026** ([actuary.info](https://actuary.info/insights/eu-ai-act-august-2026-carrier-high-risk-compliance-gaps), [Trussed](https://trussed.ai/resources/eu-ai-act-life-health-insurance-pricing-digital-omnibus)); EU pharma package + Critical Medicines Act approved by Parliament 25 Nov 2026 (shortage notification duties, 6 months notice, [Euronews](https://euronews.com/2026/11/25/european-parliament-approves-new-eu-medicines-rules-what-happens-next)); Cyber Resilience Act reporting since 11 Sep 2026.

## 3. AI-native pricing trends (feeds Pricing Lab and "sells to agents")

| Fact | Number | Source |
|------|--------|--------|
| Hybrid (platform fee + usage/credits) is the default | 33% of 75 AI products hybrid, 21% credits, 11% pure seat, 3% outcome (27 Oct 2026) | [Subscription Playbook](https://subscriptionplaybook.com/pricing/ai/reports/october-2026) |
| Credits spreading | PricingSaaS 500: 35 -> 79 firms with credits (end 2024 -> end 2025); 29% use AI credits, 33% more plan to; Oracle/Google/Microsoft/GitHub/HubSpot/Datadog all moved to credits in 12 months | [Falkster](https://falkster.com/blog/the-credit-is-the-new-seat), Poyar survey |
| Outcome pricing is narrow | Only support (Fin $0.99, Zendesk $1.50-2.00, Sierra, HubSpot). Bain: ~10% of AI meters are outcome-based; ~80% of "usage" pricing is really capacity pricing | [Bain](https://bain.com/insights/ai-pricing-a-reality-check-on-effort-usage-and-outcomes) |
| Buyer pain | ~9 in 10 buyers fear unpredictable bills; credits-per-dollar rate often unpublished; unused credits expire ("breakage") | [Oliver Wyman](https://oliverwyman.com/our-expertise/insights/2026/oct/managing-ai-pricing-transition-beyond-seats.html), Falkster |
| Salesforce bought Fin ($3.6B, closed 10 Sep 2026) | Outcome pricing now has serious money behind it | Falkster |
| 2 in 3 Forbes AI 50 use usage-based pricing (was <50%) | | [operatorssaid](https://operatorssaid.com/articles/pricing-ai-products) |

Implication: a pricing tool that outputs **hybrid + credits with a published exchange rate**, backed by sourced competitor numbers, matches where the market is. Include credit-per-dollar and rollover as explicit fields in the table (nobody publishes them).

## 4. The 3 CREEM ideas: crowdedness and gap

### Idea 1: Pricing Lab (competitors -> SELECT table -> Time Machine -> tiers in CREEM sandbox -> test checkouts)

| Who already does parts | Crowded? | Gap |
|------------------------|----------|-----|
| Prisync ($99-399/mo, retail SKUs, API +20%, 3 checks/day, now sells "pricing data for AI agents"), Price2Spy, Competera, Wiser | Very crowded for retail e-commerce | They track SKUs, not SaaS tiers/credit packs; none creates the store |
| Page-change monitors: Visualping (has MCP), PageCrawl, Firecrawl /monitor, Context.dev Monitors, Competely ($39/mo) | Crowded | Detect change, don't decide a price or ship a checkout |
| Kite.ai (AI marketer: pricing teardown + builds pricing page), Apify actors "SaaS Pricing Intelligence", opendirectory `pricing-finder` skill (5 competitors -> pricing strategy report) | Medium, report-only | **Nobody closes the loop: research -> recommended tiers -> live sandbox products -> test checkout proof.** Also nobody shows price history (Time Machine) with sourced cell-level citations |
| Pricing-advice SaaS (Monetizely, PricingSaaS) | Niche | Human consultants |

Verdict: research half is commodity; **the closed loop into a payable CREEM store is the differentiator** and what the demo should be (type URL, 5 min later pay in a store). Risk: pricing recommendation quality is subjective - show evidence table and a "why" per tier. Use SELECT + Time Machine visibly (both named by the sponsors; Time Machine is Early Access, history is only as deep as Keenable captured it - check coverage for target pages before demo).

### Idea 2: "Add payments to my repo" agent

| Who already does it | Crowded? | Gap |
|---------------------|----------|-----|
| Stripe: `stripe agent setup`, MCP, skills, Stripe Projects; many guides "add payments with Claude Code" | Very crowded for Stripe | Stripe path is the default every coding agent already knows |
| CREEM itself: creem.io/SKILL.md ("payments land in one prompt"), CLI, MCP, LS-migration-by-agent doc | Crowded by the sponsor | Judges (CREEM CTO) know SKILL.md; a thin wrapper reads as "bolted on" |
| Boonful, Lovable/Bolt Stripe integrations, Polar/Autumn billing SDKs | Medium | Framework-specific correctness and **webhook test loop** |

Gap to aim at: (a) **verifiable** integration: agent fires signed test webhooks, replays failure cases (duplicate events, out-of-order, bad signature, refund), outputs a PR with a pass/fail report; (b) **Lemon Squeezy -> CREEM migration PR** (deadline 31 Mar 2027, concrete pain, links/webhooks/license-key logic must be rewritten by hand, subscriptions can't be moved by LS to a non-Stripe provider - customers re-subscribe); (c) "agent sells what it builds": per-integration CREEM checkout, the meta-demo. Weakness: smallest "business logic" story and overlaps CREEM's own tooling.

### Idea 3: Agent that sells to agents (paid endpoint, CREEM credits per request)

| Who already does it | Crowded? | Gap |
|---------------------|----------|-----|
| x402 Bazaar: 3,137 web-search endpoints, 3,214 enrichment endpoints (stableenrich, Exa, Tavily, Firecrawl resold at $0.007-0.01) | **Extremely crowded for generic search/enrichment** | Generic = price war; agents compare quotes and take the cheaper |
| Cloudflare Monetization Gateway, Nevermined, Skyfire, AWS Marketplace x402, Stripe MPP | Infrastructure is crowded | Almost all stablecoin-first; **no card/credits/MoR/VAT path with prepaid wallets** except CREEM and Nevermined (card) |
| Vertical data endpoints | **Sparse**: Bazaar long tail is chain reads + generic; niche examples (nautical chart depth, award flights) show small but real traffic | Domain-specific, verified, cited facts (regulatory, price, availability) that need freshness + provenance |

Verdict: infrastructure alone is a loser; **a vertical, provenance-backed endpoint with metered credits** is the win. Hard parts that score technical points: idempotent credit debit, pre-auth hold then capture on success ("upto" pattern), refund on failed/empty result, per-key spend caps, 402-style discovery (publish price in machine-readable form), reliability SLAs. Frequency beats price: penny-priced, composable calls get restocked; >$1 calls barely move.

## 5. Adjacent products to know (web monitoring, paid data)

- Visualping: free 5 pages/150 checks, from $14/mo, API keys + MCP server ([tinyfish](https://tinyfish.ai/blog/competitor-price-tracking)). Firecrawl /monitor ([price scraping guide](https://firecrawl.dev/blog/price-scraping-tools)). TinyFish, Context.dev: AI monitors with plain-English alert rules. => **change detection alone is a commodity; "alert + verdict + action + paid report" is not.**
- Keenable's own pieces: SELECT = DuckDB SQL over live search results, result sets kept 30 days, free account needed; Time Machine = `as_of` search/fetch, list versions costs $0, endpoints moved to /v1/time-machine/ (old paths work until 1 Mar 2027) ([SELECT](https://docs.keenable.ai/select), [changelog](https://docs.keenable.ai/changelog), [guide](https://docs.keenable.ai/guides/historical-research)).
- Pay-per-crawl / pay-per-use (Cloudflare) = publishers charging agents; supply side of paid data is forming (HYP: publishers in music/news/medical are future sellers).

## 6. Fifteen under-served pains: fresh web data + built-in checkout

Format: who pays | why now | Keenable (data) | CREEM (checkout unit). All rows are HYP on willingness to pay unless a source is cited; price points are suggestions.

### Insurance (Emils: ex-BTA)

| # | Pain / product | Who pays | Why now | Keenable x CREEM |
|---|----------------|----------|---------|------------------|
| 1 | **Competitor tariff & product-terms tracker** for small insurers/MGAs/brokers: monthly sourced table of rival premiums, exclusions, deductibles, wording changes (motor, travel, pet, home) | Pricing/product managers at regional insurers, brokers, comparison sites | Aggregators price-shop constantly; AI Act pricing rules (Dec 2027) force documented, explainable pricing inputs for life/health | SELECT over insurer pages + Time Machine for wording diffs; $29-99/mo or credit pack per market report |
| 2 | **Regulatory-change digest per line of business** (EIOPA, national FSAs, IDD, DORA, AI Act Art. 50 on 2 Dec 2026) with "what must I change" and cited paragraphs | Compliance officers at small carriers/brokers | Four overlapping EU regimes live in 2026-27; compliance hires are costly | Search + fetch regulator sites; per-report credit ($15-50), subscription for alerts |
| 3 | **Claims-fraud/vendor due-diligence lookups** for adjusters: verify garage/clinic/company (registry, reviews, sanctions, news) in one cited page | Claims handlers, SIU teams | Fraud rising, adjusters do this by hand across 6 tabs | Search+SELECT; pay-per-lookup credits (also callable by agents - idea 3 vertical) |

### Pharma / health (Wael: pharmacy MSc)

| # | Pain | Who pays | Why now | Keenable x CREEM |
|---|------|----------|---------|------------------|
| 4 | **Drug-shortage + substitute finder** for pharmacies (national shortage lists, EMA, wholesaler notices, alternative ATC-matched products) | Community pharmacies, hospital pharmacists | EU pharma package approved 25 Nov 2026 (shortage notification rules apply 6 months after entry into force); pharmacists spend ~11 h/week on shortages ([PGEU via casrai](https://casrai.org/news/eu-parliament-adopts-critical-medicines-act-supply-chains-2026)) | Fresh lists from many regulator sites; flat $19-49/mo per pharmacy, MoR handles VAT across countries |
| 5 | **Reimbursement/price-list change monitor** (Kela/HILA-type lists, reference price changes) for pharma market-access and distributors | Market-access teams, generics firms | Generic-entry incentives in new law; price cuts announced on public pages | Time Machine diffs of list pages; per-market report credits |
| 6 | **Supplement/OTC claim compliance checker**: scan a seller's product pages and flag unauthorised health claims against current EU/national rules | Small DTC health/pharma brands, marketplaces | Enforcement sweeps; rules change by country | Fetch page + retrieve rules with citations; pay-per-scan ($2-5) - ideal credit-based, agent-callable |

### Dental / medical labs (Olaf: dental lab exit)

| # | Pain | Who pays | Why now | Keenable x CREEM |
|---|------|----------|---------|------------------|
| 7 | **Dental-lab price & turnaround benchmark** (zirconia crown, aligners, implants; EU vs offshore labs, public price lists) | Dental clinics choosing labs; labs setting prices | Offshore/digital labs undercut; price lists are public but unstructured | SELECT builds sourced table; clinic pays per benchmark, lab pays for monthly tracker |
| 8 | **Custom-device/MDR + material-supplier compliance watch** (zirconia/resin vendors' declarations, recalls, field-safety notices) | Small dental/medical labs | Tiny labs lack regulatory staff; recalls published on scattered sites | Monitoring + cited summary; $29/mo |
| 9 | **Lab-test (diagnostics) price transparency**: what a panel costs across private labs/regions, with booking-link checkout | Patients, employers, clinics | Price opacity; HYP: simple retail-style comparison with bookable checkout is rare in Nordics | SELECT table; CREEM sells a booking deposit or "report + referral" |

### Media / music / events (Olaf: visuals, Curl Flow)

| # | Pain | Who pays | Why now | Keenable x CREEM |
|---|------|----------|---------|------------------|
| 10 | **Festival/venue/ticket price radar**: dynamic ticket prices, resale spreads, sell-out signals, lineup news across European events | Promoters, agents, fans, resellers | Dynamic ticketing and resale are contentious; prices change daily (Time Machine shows trajectory) | SELECT across ticketing pages; pay-per-report for promoters, credits for fans' alerts |
| 11 | **Sync/licensing opportunity finder for independent artists** (briefs, playlists, calls for submissions, deadlines, rates) | Indie musicians, small labels, creative studios | Open calls are scattered; deadlines missed. Studios (Curl Flow-type visual artists) also need gig/grant finders | Fresh search; subscription or per-brief unlock |
| 12 | **Venue/event-tech rate card benchmarks for visual/AV creators** (what festivals pay VJs/visual artists, stage-visual vendors) | Freelance visual artists, studios | Opaque rates; HYP: community-sourced + web data fills it | Sourced table sold as a report; MoR sells EU-wide |

### Mobility / taxi (Wael: taxi co.)

| # | Pain | Who pays | Why now | Keenable x CREEM |
|---|------|----------|---------|------------------|
| 13 | **Taxi/ride-hail fare & regulation tracker** by city (tariff caps, licence rules, airport/event surges, competitor Bolt/Uber/local rates) | Small taxi companies, fleet owners, municipalities consultants | Deregulated markets, fare regimes differ per municipality and change by decree; operators price by gut | SELECT over municipal decrees + app/price pages; per-city monthly plan or credits; event-demand alerts |

### Robotics / physical world (Marcus; Transition VCs on panel)

| # | Pain | Who pays | Why now | Keenable x CREEM |
|---|------|----------|---------|------------------|
| 14 | **Machinery Regulation 2023/1230 readiness tracker for robot/AMR builders**: harmonised-standards publication status, notified-body lists, Annex I Part B changes, cybersecurity (CRA) interplay, each with citations and "what changed since last week" | Robotics startups, OEMs, integrators selling into EU | Applies **20 Jan 2027**, no transition; cybersecurity postponement requested but not adopted ([Certivo](https://certivo.com/blog-details/the-eu-machinery-regulation-lands-in-2027-cybersecurity-and-ai-safety-enter-ce-marking)); small teams lack compliance staff | Standards pages change often (Time Machine); $49-199/mo or per-gap-report credits |
| 15 | **Component & robot-hardware price/lead-time benchmark** (lidar, actuators, compute modules, AMR list prices) with change history | Hardware startups, procurement at integrators, Formula Student-type teams | Component pricing/lead times shift; list prices on vendor pages, no unified source | SELECT sourced table + Time Machine history; per-benchmark credits; agents (BOM bots) as machine buyers -> idea 3 vertical |

### Cross-cutting patterns across the 15
- Best fit = **public-but-scattered, changes weekly, wrong answer costs money, buyer is a small team with no analyst**.
- "Credits per query, bought by card, VAT handled" suits EU micro-buyers (pharmacies, labs, taxi firms, indie artists) who cannot do USDC. This is CREEM's real edge over x402.
- Rows 6, 3, 15 are cleanest for the machine-buyer story (agent calls, pays credits, gets a cited fact).
- Rows 14 and 4 have the sharpest "why now" dates (20 Jan 2027; 25 Nov 2026 vote). Row 14 also lands with Transition (AI x physical world) judges, but keep it a cited-answers product, not legal advice.

## 7. Suggested angles to test against judging (5 x 20)

| Angle | Tech execution | CREEM+Keenable | Business logic | Creativity | Demo |
|-------|----------------|----------------|----------------|------------|------|
| A. Pricing Lab for a vertical (e.g. robotics compliance SaaS) | med | high (SELECT+TM+sandbox+checkout) | med | med | high (pay in the store you just made) |
| B. Vertical paid data endpoint for agents (rows 3/6/14/15) with credits, holds, refunds | high | high | high (clear buyer+price) | high | med (needs visible agent buyer; script a second agent) |
| C. LS -> CREEM migration PR agent | med | med (overlaps CREEM SKILL.md) | med | low | med |
| D. Hybrid: B + a small Pricing Lab that prices the endpoint from competitor quotes (Bazaar listings + Keenable) | high | very high | high | high | high |

Option D lets one story cover ideas 1 and 3: the agent researches competing paid endpoints/prices with SELECT, picks a hybrid/credit price, creates CREEM sandbox products, then a second agent buys credits and calls the endpoint. HYP: strongest "both load-bearing" demo; scope carefully.

## 8. Open questions for the CREEM/Keenable workshops (10:30 / 11:30)
- CREEM: is there a per-request debit with hold/capture, or only credit ledger credit/debit? Webhook for low balance? Can a machine buyer (no browser) top up, or is it checkout-link only?
- CREEM: sandbox creation without keys/dashboard - exact CLI/MCP flow; test-webhook firing tool?
- Keenable: SELECT rate/cost per call, max pages; Time Machine Early Access coverage and quotas for the hackathon key.
