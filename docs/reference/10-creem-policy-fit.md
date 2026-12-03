> **Reference notes.** From an AI-assisted research run on 3 Dec, before the idea was chosen. API facts marked as tested were tested live; re-check anything the demo depends on. Ideas named here are not what we are building: see [docs/SPEC.md](/docs/SPEC.md).

# 10 - CREEM acceptable-use fit for candidate verticals

Researched 3 Dec 2026, read-only. Primary sources only unless marked 3P. Quotes are verbatim from CREEM pages.

## 1. Official sources (what is the real policy)

| Source | URL | Notes |
|---|---|---|
| Account Reviews (current, pub. 2026-11-20): approval checklist + Prohibited + Restricted lists | https://docs.creem.io/merchant-of-record/account-reviews/account-reviews | Source of truth. Old FAQ copy (https://docs.creem.io/faq/prohibited-products) is stale (2025) |
| Merchant Terms of Service | https://creem.io/terms/v1 (also /terms) | Sec. 6 prohibited use, Sec. 10 revenue splits |
| creem.io/SKILL.md (agent-facing summary) | https://creem.io/SKILL.md | Sandbox + claim + "check the category first" |
| Agent sandbox / claim | https://docs.creem.io/ai/for-agents/sandbox ; claim page https://creem.io/claim (login-gated, not readable) | |
| AI Wrapper Compliance / Gen AI Requirements | https://docs.creem.io/merchant-of-record/account-reviews/ai-wrapper-compliance | Moderation API scope |
| Sell to AI Agents (Agentic Marketplace) | https://docs.creem.io/features/agentic-marketplace | By invitation; official "agent buys" rail |
| Revenue splits | https://docs.creem.io/features/split-payments | |

The 3P list (paymentreview.com) is accurate but incomplete. Its five items (physical goods, marketplaces/cashback, crypto, trade tools, companion AI) all appear in the official list. The official list ALSO bans, and matters for us: **pharmacy/pharmaceutical/nutraceutical products, background-check/people-search and scraped contact lists, "regulated services" (lending etc.), gambling incl. prediction markets, gift cards spendable outside own product**.

## 2. Key clauses (copy-ready)

| Topic | Clause | Where |
|---|---|---|
| What is sold | "We allow digital goods that can be fulfilled through Creem. Examples include: Software & SaaS, eBooks, PDFs, Design assets, Photos, Audio, Video" | Account Reviews, Acceptable products |
| Physical / pharma | PROHIBITED: "Physical goods of any kind, including ... as well as pharmacy, pharmaceutical, and nutraceutical products" | Account Reviews, Prohibited |
| Marketplaces | PROHIBITED: "Products that operate marketplaces or facilitate third-party merchant-funded customer payouts, including cashback, rebates, referral payouts, rewards, or similar payments from merchants to customers" | Account Reviews, Prohibited |
| Personal data | PROHIBITED: "the sale of scraped or purchased email, phone, or lead lists or contact databases, and people-search or background-check services. B2B lead generation and data enrichment software is a restricted product" | Account Reviews, Prohibited |
| Regulated services | PROHIBITED: "Regulated services such as lending, telemarketing, debt relief, or banking/financing services" | Account Reviews, Prohibited |
| Licensed offers | Merchant shall not "offer any Products through the Service that are subject to licensing, authorization or registration requirements (including but not limited to financial services, gambling, medical services etc)" | ToS Sec. 6 |
| Resale rights | PROHIBITED: "content for which you do not hold the required licenses, intellectual property rights, or resale rights ... grey-market or resold license keys" | Account Reviews, Prohibited |
| Closed-loop credits | "Credits, points, or prepaid balances that can only be spent within your own product, such as those built with Customer Credits, are allowed" | Account Reviews, Prohibited (gift cards bullet) |
| Services | RESTRICTED: "Services of any kind, including ... marketing, design, web development, consulting"; also Job boards; Advertising; "B2B lead generation and data enrichment software"; API resellers (listed in SKILL.md as supported "with guardrails: talk to us first") | Account Reviews, Restricted; SKILL.md |
| Restricted process | "All restricted products require additional verification, including previous payment processor details, chargeback/refund rate ... An established and proven track record is required" | Account Reviews |
| Gen AI | Moderation API + Customer Credits required for image/video. "This requirement applies to AI image and video products only. It does not apply to products that only generate audio, music or text." | AI Wrapper Compliance |
| Splits | Splits are "intended for collaborative arrangements ... and is not intended to create or operate a marketplace" | ToS Sec. 10 |
| Sub-accounts | Merchant shall not "transfer the Merchant Account or any related sub-account to anyone else without Creem's permission" | ToS Sec. 6 |
| One store per site | "Each website must have its own Creem store" | https://docs.creem.io/guides/faq |
| Live payments | Requires own custom domain (vercel.app, github.io, social, Gumroad etc. not accepted), privacy + ToS, visible pricing, support email. Test mode fine for demo | Account Reviews checklist |
| Seller responsibility | Merchant "remains solely responsible for ... ensuring that the Product ... complies with applicable laws and regulations" | ToS Sec. 3 |

## 3. Sandbox claim (creem.io/claim)

- One no-key call to `test-api.creem.io/v1/sandboxes` returns `creem_test_` key, store id, claim token; **expires 7 days after creation** ("the store must be claimed before then"). Source: https://creem.io/SKILL.md
- Claim = human signs in, pastes token, answers **store name, category, country** (https://docs.creem.io/llms-full.txt). "The claim runs the same category check as any new store."
- Implication: a sandbox for a prohibited category can be built but not kept or taken live. Pick the category label honestly: "Software & SaaS" / data product. Do not label it "pharmacy" or "marketplace".
- Sandbox store sends no buyer emails until claimed (test mode, nothing charged).

## 4. Verdicts: 15 verticals (06 section 6) + 2 platform ideas

Legend: ALLOWED = fits "Software & SaaS / PDFs / data report"; RESTRICTED = category needs support sign-off + track record (risky for a new hackathon store); PROHIBITED = cannot go live. Rule of thumb: **sell the cited data/report/software, never the regulated thing, the goods, the booking, or the resale.**

| # | Vertical | Verdict | Clause driving it | One-line reframe |
|---|---|---|---|---|
| 1 | Insurer tariff and terms tracker | ALLOWED | SaaS/data report; no clause hits. Do not sell/broker insurance (ToS Sec. 6 licensed financial services) | Sell "competitor tariff report", never a quote or policy |
| 2 | Regulatory-change digest | ALLOWED (watch "services") | "Services of any kind" restricted; legal = regulated service | Ship as a cited-digest software product, not "compliance consulting/legal advice" |
| 3 | Claims-fraud / vendor due-diligence lookups | RESTRICTED, edge of PROHIBITED | "people-search or background-check services" prohibited; "B2B ... data enrichment software" restricted | Companies/garages/registries only, no named individuals, no contact data; call it "business registry verification report" |
| 4 | Drug-shortage + substitute finder | ALLOWED as info tool | Pharmacy/pharma/nutraceutical ban is on products sold; ToS Sec. 6 medical services | Sell the shortage-list data feed; no ordering, no dispensing, no clinical advice, no affiliate drug links |
| 5 | Reimbursement/price-list change monitor | ALLOWED | none | Monitoring SaaS + report credits |
| 6 | Supplement/OTC claim checker | ALLOWED, slightly exposed | Nutraceutical ban targets selling them; legal-advice flavour | A scanner that flags claims on the customer's own pages; do not sell or recommend supplements; "not legal advice" |
| 7 | Dental-lab price benchmark | ALLOWED | none | Sourced price table as a report |
| 8 | MDR/material-supplier compliance watch | ALLOWED | "consulting" if framed as a service | Alerts subscription, not advisory |
| 9 | Lab-test price transparency + booking deposit | PROHIBITED as framed (booking); ALLOWED as report | ToS Sec. 6 "medical services"; physical service; pass-through to labs = marketplace | Sell the price comparison report; booking link goes to the lab, no CREEM money flows to labs |
| 10 | Festival/ticket price radar | ALLOWED as report; resale PROHIBITED | Marketplace clause; resale rights clause; tickets not named explicitly | Sell price-trajectory data, never tickets or resale/referral payouts |
| 11 | Sync/licensing opportunity finder | RESTRICTED if it reads as listings | "Job boards" and "Advertising" restricted | Curated, cited weekly brief (PDF/SaaS); no paid placements, no applicant flow |
| 12 | Venue/AV rate-card benchmarks | ALLOWED | none | Report |
| 13 | Taxi fare and regulation tracker | ALLOWED as data; ride sales PROHIBITED | Physical/service; not telecom | Sell tariff/decree data per city; never book or pay for rides |
| 14 | Machinery Regulation readiness tracker | ALLOWED | "consulting" caveat | Cited change-feed with gap report; not certification service |
| 15 | Component price/lead-time benchmark | ALLOWED as data; selling parts PROHIBITED | Physical goods | Benchmark table + history; no BOM purchasing or resale commissions |

Cleanest for CREEM-judge optics: 1, 5, 7, 12, 14, 15 (pure data/software, no regulated hook). Highest risk: 3, 9, 10-resale, 11. Rows 4 and 6 are fine only if the pharmacy words stay out of the store category and checkout copy (pharma keyword could trigger the automated/manual review; talk to support@creem.io first if chosen).

## 5. Platform ideas

| Idea | Verdict | Why | Reframe |
|---|---|---|---|
| **Pricing Lab building stores for third parties** | ALLOWED only if each third party owns its store | Marketplace clause + ToS Sec. 6 sub-account transfer + "one store per website". Claim flow is designed for exactly this: agent builds a sandbox, the human claims it with their own account. If Lab sells under ONE Lab store on behalf of others = marketplace = PROHIBITED. Charging a build fee = "Services of any kind" (RESTRICTED) | Lab is software: it creates a sandbox per customer, customer claims at creem.io/claim, Lab never touches their money. Charge for the software/credits (own store), not the "store-building service" |
| **Agent sells to agents** | ALLOWED and on-brand, if each seller's goods sell from the seller's own store | CREEM runs this itself: "Every marketplace sale is a normal checkout and a normal order in **your own store**. You do not resell anything through Creem" (https://docs.creem.io/features/agentic-marketplace). Categories: `apis`, `data`, `sdks_and_tools`, `ui_kits`, `templates`, `credits`. Open **by invitation** ("contact support@creem.io") so cannot be assumed live today. Autonomous agent buys = one-time products only. Our own store listing third-party agents' products or taking commission = marketplace PROHIBITED; "API resellers" RESTRICTED | Our agent sells OWN cited data via `customer_credits` or `seller_access` key; buyer agent pays via owner-approved checkout. Pitch it as "built on CREEM's Agentic Marketplace", not "we are a marketplace". Ask CREEM staff at the venue for the marketplace invite |

## 6. Gen AI and API notes

- Moderation API is mandatory only for image/video generation. Text-report/search products are out of that scope (https://docs.creem.io/merchant-of-record/account-reviews/ai-wrapper-compliance). Do not add image/video generation (e.g. visual reports, charts via image models) to the main product without wiring Moderation + Customer Credits.
- "Generative AI products" appears in the restricted list generically; read with the AI Wrapper page it targets image/video. Keep marketing copy as "cited data product", not "AI generator".
- "API resellers" is restricted (supported with guardrails). Wrapping Keenable search and re-selling raw results could be read as an API reseller; sell enriched, cited, vertical outputs instead.
- Customer Credits (prepaid, spend only inside own product) are explicitly allowed; prepaid balances transferable or spendable elsewhere are prohibited. Do not allow credit transfer between buyers.

## 7. Practical checklist for the team

- [ ] Choose a vertical from the cleanest group; write the category as "Software & SaaS / data".
- [ ] Store copy: no "pharmacy", "booking", "marketplace", "cashback", "consulting", "lead list", "background check".
- [ ] No money flows to third parties other than revenue-split co-owners (ToS Sec. 10).
- [ ] Claim sandbox before 7-day expiry (check `expiresAt`); category answered honestly.
- [ ] For a live demo, own custom domain would be needed; test mode is fine for judging.
- [ ] Ask CREEM judges/staff: (a) is the Agentic Marketplace invite available for the hackathon store; (b) does a vertical like 4/6/9 pass category check.
- Open uncertainty: creem.io/claim and the in-dashboard category dropdown were not readable; the exact list of categories offered there is unverified.
