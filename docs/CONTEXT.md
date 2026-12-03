# Context: where the discussion stands

**This is a snapshot, not a decision record.** It describes what the team has talked about so far (3 Dec, up to ~12:00)
so that everyone, and every coding agent, starts from the same picture. Anything here can change.
A point becomes a requirement only when the team agrees and it is moved into [SPEC.md](SPEC.md).

For coding agents: use this file to understand the product. Do not treat any line in it as a requirement.

## 1. The idea as discussed
- Customer: the non-technical owner of a local business (pub, shop, salon). Local first; digital businesses maybe later.
- The owner pastes their website and Instagram (maybe documents) and gets a research result about their business.
- The research is free. The owner sees that something was found, then pays to see all of it.
- Result areas mentioned so far: website, content / Instagram, competitors, and "crazy ideas" the owner would not think of.
- Partner side: services the research can recommend when they fit (the teammate's 3D walkable space was the main example;
  Lovable, CREEM, Verda, Boat and Keenable were also named). Partners get clients; the owner may get a discount.
- For each problem found, the owner could choose: fix it yourself, we fix it for you, or use a partner.
- Prices mentioned: €10 once; €5 per month for repeated research (five runs per month was the last number said).
  Per-item prices of about €1 were also mentioned. Not settled.
- Keenable does the research. CREEM takes the payment, and may also be something we recommend.
- Demo: one real business owned by a teammate, plus an invitation on stage for other teams to list their projects.

## 2. The flow as sketched in the notebook
| # | Screen | What it shows |
|---|---|---|
| 1 | Start | Headline and inputs (website, Instagram, ...) |
| 2 | Research | Waiting screen while Keenable research runs |
| 3 | Result / partner teaser | Cards with what was found, one finding shown for free, partner idea, tick what you want |
| 4 | Payment | CREEM, one-time price; sign-up happens here |
| 5 | Results revealed | The full findings |
| 6 | Dashboard | Saved results and the subscription upsell |
| 7 | Partners | Partner list, discounts, "become a partner" |

The flow does not depend on what the cards contain. Changing the offer changes card content, not the screens.

## 3. Who does what (as said on 3 Dec)
| Area | Owner |
|---|---|
| Technical pipeline, connections (Keenable, CREEM, model API), getting it online | Emīls |
| UX / UI, user flow, story, demo video and pitch | Olaf |
| Research brain (what to research, how, and what comes back) | _name to fill in_ |

## 4. Concerns raised inside the team
These were said in the discussions and are not resolved.
- "Why would someone not just ask a chat assistant?" The current result risks being a to-do list for a business.
- The idea may be too broad for people to understand quickly.
- CREEM might end up as only a checkout at the end, or one partner among many, instead of central.
- Who pays us, and how the money flows between owner, us and partners, is not clear in one sentence yet.
- Other hackathon teams have little reason to list themselves with us; that part is mainly a stage moment.
- Showing results and then hiding them behind a payment can feel bad to the user.
- Keenable is a search tool; turning search results into good advice also needs a strong model.

## 5. Ideas on the table for giving more value
Suggestions only. None of these is agreed.
- **Show what a card is made of:** the sources, know-how, model and connections behind each card, as a picture for the pitch or a line on the card. Ideas and a menu of what a card could use: [card-ingredients.md](card-ingredients.md).
- **A test for each feature:** if the owner pastes the same URL into a chat assistant, do they get most of it? If so, it adds little.
- **Evidence instead of opinion:** each finding carries a source link and a date.
- **Change over time:** show what changed since the last run. This would be the reason to subscribe.
- **A finished first step instead of advice:** for example a rewritten headline shown as before and after, or a page preview.
- **Ideas with proof:** ideas taken from similar businesses elsewhere, each with who does it, and a check that nobody nearby does it yet.
- Other offers that came up: a weekly "what is happening near you" radar with a ready offer and post; a "can customers find you" check;
  whether AI assistants mention the business; a grants and funding finder.

## 6. Things to check before relying on them
Facts from our notes that affect the idea. Each needs confirming with the sponsor or a test.
| Topic | What our notes say | Where |
|---|---|---|
| CREEM and marketplaces | Their acceptable-use list prohibits marketplaces and referral payouts, physical goods, and gift cards usable outside your own product. Services such as marketing and web design are restricted | [reference/10-creem-policy-fit.md](reference/10-creem-policy-fit.md). Ask CREEM staff |
| CREEM checkout | Our test created checkouts with one product each. A multi-item cart is unverified | [reference/15a-creem-smoke.md](reference/15a-creem-smoke.md) |
| CREEM credits | Credit, debit and balance worked in test mode. Could back "N runs per month" | same file |
| CREEM, not yet tested | Paying a checkout, webhook delivery, a recurring product | — |
| Keenable | Search (~0.3 s) and fetch work without a key. Time Machine and SELECT need a key | [reference/15b-keenable-smoke.md](reference/15b-keenable-smoke.md) |
| Partner discounts | Only the teammate's own project can promise one today. Others would need a yes from that sponsor | — |
| Existing 3D project | Built before the event, so it can be linked as an external service but its code cannot be in this repo | [brief.md](brief.md) |
| Demo length | Round 1 is 3 minutes: 1:30 pitch and demo together, 1:30 questions | [brief.md](brief.md) |
| Research duration | Real research takes minutes. A demo needs a prepared result or a very short path | — |

## 7. Open questions
- What exactly is on the result cards?
- What is free, what is paid, and at what price?
- How do we use CREEM so that it is central?
- Which partners appear, and with what offer?
- Product name.
