# What goes into a card: ideas

**Ideas from 3 Dec, not decisions.** Nothing here is agreed or required. Build only from [SPEC.md](SPEC.md).
For coding agents: use this page to understand the thinking. Do not treat any line as a requirement.

## Why show this at all
The first analysis gives the owner cards to work on. Each card covers one side of the business,
for example the website or the competitors. Showing what a card is made of answers
"why not just ask a chat assistant?", for the owner and for the judges.

## The hub
One card in the middle, everything that feeds it around it.
Solid arrows: in the skeleton today. Dashed arrows and boxes: could be added next.

```mermaid
flowchart TD
  subgraph FACTS["Facts about the business"]
    own["Their own pages<br/>website, Instagram"]
    ks["Keenable search<br/>fresh web results"]
    kp["Keenable pages<br/>rivals, reviews"]
    ans["Owner's answers<br/>asked by the card"]
    tm["Keenable Time Machine<br/>past versions"]:::next
    sel["Keenable SELECT<br/>tables of prices"]:::next
    up["Owner's uploads<br/>logo, menu, photos"]:::next
  end

  subgraph KNOW["Know-how and reasoning"]
    kn["Knowledge file<br/>domain know-how"]
    sk["Skill files<br/>one per task"]
    cl["Claude model<br/>compares, writes"]
    vis["Claude vision<br/>reads screenshots"]:::next
    mcp["MCP connections<br/>model picks tools"]:::next
  end

  card(["One card<br/>findings and fixes<br/>unlocked through CREEM"])

  subgraph ACT["Action and money"]
    ll["Lovable link<br/>brief filled in"]
    lp["Lovable preview<br/>built site in the card"]:::next
    ho["More hand-overs<br/>WhatsApp, calendar"]:::next
    cc["CREEM credits<br/>pay per agent run"]:::next
  end

  own --> card
  ks --> card
  kp --> card
  ans --> card
  tm -.-> card
  sel -.-> card
  up -.-> card
  kn --> card
  sk --> card
  cl --> card
  vis -.-> card
  mcp -.-> card
  card --> ll
  card -.-> lp
  card -.-> ho
  card -.-> cc

  classDef next stroke-dasharray: 5 4
```

## The menu
"In the skeleton" means the code path exists. It does not mean it was run with real keys; see [STATUS.md](STATUS.md).

| Kind | Thing | What a card would do with it | State on 3 Dec |
|---|---|---|---|
| Facts | Keenable search and page reading | Find and read competitors, reviews, prices, with dated sources | In the skeleton |
| Facts | Keenable Time Machine | "What did the competitor's price page say three months ago?" | Needs a Keenable key. Not wired |
| Facts | Keenable SELECT | Pull tables, such as a price list across competitors | Needs a Keenable key. Not wired |
| Facts | Owner's answers | Goals, style, must-haves, asked by the card | In the skeleton |
| Facts | Owner's uploads | Logo, menu photo, price list | Not built |
| Know-how | Knowledge file, skill files | Domain rules and task instructions per card | In the skeleton |
| Reasoning | Claude model | Compare, judge, write. Returns checked data | In the skeleton. Not yet run with a key |
| Reasoning | Claude reading images | Judge a screenshot of their website or Instagram grid | Not wired. Needs a screenshot source |
| Connections | Keenable MCP, Lovable MCP | Let the model call those tools itself while it works | Both servers exist. Not wired into our code |
| Connections | CREEM plugin | The same idea for payments | Exists. Not tested by us |
| Action | Lovable link | Opens Lovable with the brief filled in | In the skeleton. Opened once, it works |
| Action | Lovable API | Show a preview of the built site inside the card | In Lovable's docs. Needs a key. Untested |
| Action | Other hand-over links | A drafted WhatsApp message or a calendar entry, opened by link | Not built. Link formats need checking |
| Money | CREEM checkout | Unlock the report | In the skeleton. Paid flow untested |
| Money | CREEM credits | Pay per agent run, or a number of re-runs per month | Credits worked in our test-mode check. Not wired |

## Ways to show it
| # | Idea | Where | Cost |
|---|---|---|---|
| 1 | The hub as a picture | Pitch slide | Low: the diagram above |
| 2 | A "what went into this card" line on every card, with real numbers, e.g. "6 searches · 9 pages read · 2 skills · 3 sources from this week" | Results screen | Low: the skeleton already counts searches, page reads and model calls per card |
| 3 | A live hub on the waiting screen: each spoke lights up when the card really uses it | Research screen | Medium: the pipeline must report each tool call as it happens, plus a designed screen |
| 4 | An assembly line, left to right: website → Keenable gathers → knowledge and skills → Claude writes → card → pay with CREEM → Lovable builds | 2-minute video | Low: a drawing |

Suggestion, not agreed: 1 for the pitch and 2 in the product. 3 only if the UX owner has time.

## Cautions
- Draw a solid spoke only for something the demo really uses. The two cards in the repo are stubs, so real numbers stay near zero until a real card exists.
- "MCP" on a slide invites the question "what does it do?". Today the product calls Keenable and Claude directly and hands over to Lovable by link. Name the service, or keep MCP dashed.
- Lovable's MCP would act on our Lovable account, not the customer's. The link gives the customer their own project.
- CREEM's rules exclude marketplaces and referral payouts ([reference/10-creem-policy-fit.md](reference/10-creem-policy-fit.md)). Keep partner mentions free of commission wording.

## If only two things get added today
Suggestion, not agreed:
- **CREEM credits per agent run.** Makes CREEM part of the product logic, not only the unlock.
- **Keenable Time Machine.** The clearest answer to "why not just ask Claude".
