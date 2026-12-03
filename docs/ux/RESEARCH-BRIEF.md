# Research brief: what Keenable looks up for each card

For the backend session (Keenable research, Creem). Written 3 Dec 2026.
The screens already exist and run on sample data. This file says what the real research should produce so the cards can show it.

## 1. Read this first

### Build order

1. **Test Time Machine** (one call, section 3).
2. **The shared research pass** (section 4). Every card reuses it.
3. Card **`website`** and card **`message`**. Same pages, almost free once the pass exists.
4. Card **`neighbours`** (competitors, with history if Time Machine is on).
5. Card **`time`** (jobs the owner can hand over: the automation card).
6. All other cards are **preview-only**: one cheap check each, no result needed for the demo (section 7).

Assumption: the four cards in steps 3 to 5 are the working ones. The demo needs at least three. The choice is not confirmed yet, and the cards don't depend on each other, so dropping one costs nothing.

### Keenable's docs win over this file

Parts of this file come from a summarised read of the docs on 3 Dec. Open the page before writing a call:

- https://docs.keenable.ai/llms.txt (index)
- https://docs.keenable.ai/api-reference/search.md
- https://docs.keenable.ai/api-reference/fetch-post.md
- https://docs.keenable.ai/api-reference/time-machine.md
- https://docs.keenable.ai/mcp-server.md#point-in-time-search
- https://docs.keenable.ai/rate-limits.md and https://docs.keenable.ai/pricing.md
- https://docs.keenable.ai/select.md (SQL over search results; not read, optional)

### What Keenable can and can't see

| Tool | Gives you | Watch out |
|---|---|---|
| Search `POST /v1/search` | title, url, snippet, `published_at`, `acquired_at` | No page text. Always fetch what you want to quote. Unknown parameters return 400. |
| Fetch `POST /v1/fetch` | page text as markdown, links, image URLs, and your own fields through a JSON `schema`; up to 20 URLs a call | It can't see load speed, phone layout, colours, logos, or what is inside a picture. Don't write findings about those. |
| Time Machine `POST /v1/time-machine/{versions,fetch,search}` | older copies of a page with the date each was saved | Early access, switched on per organisation. Coverage is patchy. |

- A blocked page comes back with an error per URL (`target_blocked`, `target_paywalled`, `page_not_found`, `target_unreachable`, `target_timeout`, `content_not_extracted`). Blocked means "we couldn't look". Only `page_not_found` means the page is gone.
- Instagram, Google Maps, review sites and ad libraries are untested. Try one fetch. If it's blocked, skip that check and ask the owner instead.
- **A booking or chat tool that sits inside the page (loaded by a script or a frame) may not show up in the text or links.** The docs don't settle it. Test once on a site you know has an embedded booking tool. If fetch misses it, every "we didn't find a way to book" line must be worded as a question to confirm, never as a fact.
- Header `X-API-Key: keen_...`. Limit 10 requests a second. The key goes in `.env.local`, never in chat or in the repo.

### Rules against making things up

A paying owner reads the result, and the competitors are real businesses.

1. **Every finding carries its evidence:** the URL, the date, and the words on the page.
2. **Money, customer and hour numbers need a stated basis**, such as an owner's answer ("about 10 booking calls a day, 3 minutes each"). Show the sum. With no basis, use words ("fewer calls to answer").
3. **Competitors:** say what their page said and when. Never guess what it did for them.
4. **Automations:** each one is tied to something seen on the owner's own site or to an owner's answer. "Common in your trade" is supporting colour, never the finding.
5. **Not found is not the same as missing.** Write "We didn't find a way to book on your site", not "You have no online booking".
6. **A check that couldn't run is left out.** Five true findings beat ten shaky ones.
7. **Words for owners are plain.** No SEO, CRM, audit, analytics, conversion, CTA, funnel. Start with what we saw.
8. **Language:** card texts in English. Pieces the owner will paste (headlines, replies, messages) in the language of their site.

## 2. The two stages of a card

| | Preview (free, before payment) | Result (after payment) |
|---|---|---|
| Purpose | Prove we really looked, and show what it costs them | Fix it |
| Contains | the symptom, how many things we found, one or two pieces of evidence, what they gain in words | each fix with what we saw, what to do, and the finished piece where we can make it |
| Never contains | the fix, the rewritten text, tool names, steps | invented numbers |

Example for the website card:

- Preview: "People can't book from your first page. Your menu is a picture, so search can't read it. 2 links lead nowhere. 5 things to fix."
- Result: the new first section with a booking button (design and code), the menu as real text, the two links with their right targets, and so on.

Flow we're aiming for: research → previews → owner picks cards and pays → the helper asks up to three questions per card → results are written with those answers.

**Flow today:** there is no questions screen yet. After payment, write the results straight away from each question's fallback. Don't wait for answers nobody can give. The calls are in section 5.

**Leak to close:** the current UI contract sends `fixes` with the preview, and the `/found` screen draws the first three fix titles blurred. Blurred text is still in the page. For real runs, send `fixes: []` before payment and fill it after `confirmPayment`. The UI side will switch to placeholder bars.

## 3. Check Time Machine first

```
POST https://api.keenable.ai/v1/time-machine/versions
{ "url": "https://<any well-known site>/", "from": "2025-01-01T00:00:00Z", "to": "2026-12-03T00:00:00Z", "collapse": "month" }
```

- **200:** history works. `versions` is free; `fetch` and `search` are paid like normal requests.
- **403 "Feature not enabled":** ask the Keenable people at the event to switch it on for our organisation (or support@keenable.ai). Until then use the fallback in the competitors card: no timeline, only "what they offer today" plus dated news.

Always call `versions` before a Time Machine `fetch`, and only fetch dates that exist. Per-URL status `not_captured` or `no_content` means say nothing about that date.

## 4. The shared research pass (once per business)

Input from the start screen: `website` (required), `instagram`, `maps`, `notes` (optional).

**Step A. The owner's first page.** One fetch: `urls: [website]`, `content: { schema: <Profile>, links: 200, images: 10, max_chars: 20000 }`, `retrieval: { max_age_hours: 0 }`.

**Step B. The owner's other pages.** From the links, keep the same domain only. Pick up to 12 by path or label: about, services or menu, prices, contact, booking, shop, questions, news or blog. One fetch call with the same schema and `links: 100`. Keep the per-URL errors: `page_not_found` on a page the owner links to is a finding.

**Step C. Find competitors.** Three or four searches, written in the site's language and in English: `<kind> <area>`, `best <kind> <area>`, `<main service> <city>`. Use `objective`: "Independent <kind> businesses in <area> that a local customer could choose instead of <name>. Prefer each business's own website over directories and lists." Exclude the owner's domain. If a result is a list page ("10 best cafés in Kallio"), fetch it with a `prompt` asking for business names and website links. Keep 3 to 6 competitors that have their own website and are the same kind in the same area. No chains unless the owner names them.

**Step D. Competitor pages.** One fetch call: each competitor's first page plus its prices or menu page if linked, same schema, `links: 100`.

**Step E. What the web says about the owner.** Search `"<name>" <city>`, owner's domain excluded, `max_results: 20`, long snippets. Keep directory listings (do name, address, hours and phone match the site?), review pages and news. Used by the message, reviews, found and first-impression cards.

**Step F. History (if Time Machine is on).** `versions` for the owner's first page and each competitor's first page and prices page, last 24 months, `collapse: "month"`. Free. Store the lists; the competitors card decides what to fetch.

About 15 to 25 requests in total. **Cache the whole pass by website**, so a demo run is instant and repeatable.

**The `Profile` schema** (one schema for owner and competitors; pass it as `content.schema`):

```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "kind": { "type": "string", "description": "Kind of business in 1-3 plain words: café, hair salon, plumber, online shop" },
    "area": { "type": "string", "description": "Neighbourhood and city served, only if stated" },
    "language": { "type": "string" },
    "first_lines": { "type": "string", "description": "The first headline and sentence a visitor reads, word for word" },
    "what_they_sell": { "type": "array", "items": { "type": "string" } },
    "for_whom": { "type": "string", "description": "Who it is for, only if the page says so" },
    "reasons_to_choose": { "type": "array", "items": { "type": "string" }, "description": "Specific reasons stated on the page: years, speciality, awards, guarantee. Skip generic words like quality or passion." },
    "next_steps": { "type": "array", "items": { "type": "object", "properties": {
      "label": { "type": "string" },
      "kind": { "type": "string", "enum": ["book", "buy", "order", "call", "message", "email", "form", "visit", "other"] },
      "target": { "type": "string" } } } },
    "how_to_book_or_order": { "type": "string", "description": "Exactly how the page tells people to book, order or ask for a price" },
    "tools_seen": { "type": "array", "items": { "type": "string" }, "description": "Named booking, shop, payment, newsletter or chat tools linked from the page" },
    "ways_to_pay": { "type": "array", "items": { "type": "string" } },
    "prices": { "type": "array", "items": { "type": "object", "properties": { "item": { "type": "string" }, "price": { "type": "string" } } } },
    "extras": { "type": "array", "items": { "type": "string" }, "description": "Gift cards, delivery, loyalty card, events, memberships, languages offered, virtual tour" },
    "opening_hours": { "type": "string" },
    "phone": { "type": "string" },
    "email": { "type": "string" },
    "address": { "type": "string" },
    "dated_notices": { "type": "array", "items": { "type": "string" }, "description": "Any years or dated notices on the page, word for word" },
    "questions_answered": { "type": "array", "items": { "type": "string" } }
  }
}
```

**Progress for the "looking" screen.** While the pass runs, send real numbers in this shape (the screen already draws it):

```ts
interface ResearchProgress {
  percent: number; step: number; steps: string[];
  counters: { pagesRead: number; placesCompared: number; yearsBack: number };
  year: number;        // the year Time Machine is reading right now
  trail: string[];     // short lines: "Read kahvilakaneli.fi/menu"
  done: boolean; foundCount?: number;
}
```

`pagesRead` = pages fetched without error. `placesCompared` = competitors kept. `yearsBack` = how far the `versions` lists really go; 0 if Time Machine is off.

## 5. Shapes

What the UI reads today:

```ts
interface Fix {
  id: string; title: string;
  saw: string;                              // what we saw, in plain words
  gain: string;                             // words, or a number with its basis
  effort: string;                           // "10 minutes", "one afternoon"
  source: { where: string; when: string };  // URL or page name; date read, or the Time Machine date
  doneForYou?: { by: string; line: string; offer?: string; priceFrom?: string }; // by = partner id or "us"
  diy?: { tool: string; steps: string[]; prompt?: string };  // prompt = ready to paste into Lovable or Claude
}
interface TimelineEntry { when: string; who: string; changed: string; result: string }
type Tint = "butter" | "blush" | "sky" | "mint" | "lilac" | "peach";
type IconName = "shop" | "neighbours" | "posts" | "coins" | "cube" | "clock" | "spark" | "wand" | "cloud" | "boat" | "search";
interface ResultCard {
  id: string; title: string;
  icon: IconName; tint: Tint;               // required; see the id table below
  image?: string;                           // optional real photo URL instead of the drawing
  count: number; countLabel: string;        // 5, "things to fix"
  teaser: string;                           // the preview text: symptom only
  gain: string; price: number;
  group?: "lose" | "more" | "competitors" | "new";
  partnerId?: string;
  fixes: Fix[];                             // [] until paid
  timeline?: TimelineEntry[];               // competitors card, after payment
}
interface Findings {
  checkupId: string;
  business: { name: string; kind: string; kindPlural: string; area: string; website: string };
  cards: ResultCard[];
  totals: { things: number; perMonth: string; hoursPerWeek: string };
}
```

**Card ids.** The picture on a card follows its `id`, so use these ids exactly. `icon` is only the fallback.

| id | title | group | icon | tint | In the UI today |
|---|---|---|---|---|---|
| `website` | Your website | `lose` | `shop` | `blush` | sample card |
| `message` | Your message | `lose` | `spark` | `butter` | topic only, no sample card yet |
| `neighbours` (or `competitors`) | Your competitors | `competitors` | `neighbours` | `sky` | sample card |
| `time` | Save time | `new` | `clock` | `peach` | sample card |
| `found` | Getting found | `lose` | `search` | `sky` | topic only |
| `reviews` | Reviews and trust | `lose` | `spark` | `butter` | topic only |
| `impression` | First impression | `lose` | `wand` | `peach` | topic only |
| `paid` | Selling and getting paid | `lose` | `coins` | `mint` | sample card |
| `posts` (or `content`) | What to post | `more` | `posts` | `mint` | sample card |
| `ads` | Ads | `more` | `spark` | `lilac` | topic only |
| `standout` | Stand out | `new` | `cube` | `lilac` | sample card |

Sample prices are 1 or 2 euros a card.

**Partner ids** for `partnerId` and `doneForYou.by`: `walksiin`, `lovable`, `creem`, `boat`, `verda`, `keenable`, or `"us"`. What Boat and Verda do is not confirmed; don't write claims about them.

**The calls the screens make today**

| When | UI function | Suggested endpoint | Must return |
|---|---|---|---|
| Start | `startCheckup(input)` | `POST /api/checkups` | `{ id }`, the check-up id |
| Looking screen | `watchResearch(id, onProgress)` | a stream or polling | `ResearchProgress` until `done` |
| Cards screen | `getFindings(id)` | `GET /api/checkups/:id/findings` | `Findings` with previews; `fixes: []` for unpaid cards |
| Pay | `createCheckout({ checkupId, cardIds, email })` | `POST /api/checkout` | `{ url }` = Creem checkout that returns to `/pay/done` |
| Back from Creem | `confirmPayment(id, cardIds)` | `GET /api/checkups/:id/unlocked` | the paid card ids (set by the Creem webhook) |
| Plan screen | `getFindings(id)` again | same as above | the same `Findings`, now with `fixes` (and `timeline`) filled for paid cards |

So the paid result travels through the second `getFindings` call. Write the result as soon as the webhook marks a card paid; if writing takes a while, the plan screen needs to wait, so say so and the UI side will add a waiting state.

Proposed additions. They are **not in the UI yet**; send them and the UI side will pick them up:

```ts
interface Evidence { what: string; where: string; when: string; quote?: string } // quote = words from the page
interface Question {
  id: string; cardId: string; text: string;
  kind: "choice" | "text" | "number"; options?: string[];
  fallback: string;                         // what we assume if the owner skips it
}
interface Delivered {                       // a finished piece the owner can use at once
  id: string; kind: "text" | "section" | "table" | "plan" | "template";
  title: string;
  body?: string;                            // texts, plans, templates (markdown)
  html?: string;                            // "section": one self-contained block, see below
  where?: string;                           // where it goes: "Top of your first page"
}
// ResultCard gets: evidence?: Evidence[]   (shown in the preview, max 2)
// Fix gets:        delivered?: Delivered[]; needs: "nothing" | "answer" | "login"
```

`totals.perMonth` and `totals.hoursPerWeek` are invented in the sample data. For real runs send words or an empty string until an owner's answer gives a basis.

**A delivered website section** is one HTML block with its own `<style>`, no scripts, no outside files except the owner's own image URLs, class names starting `fx-`, under about 150 lines, text in the site's language. The UI shows it in a sandboxed frame with a "Copy code" button, so an owner with a web person can hand it straight over. Put the same request as a ready prompt in `diy.prompt` for owners who use Lovable.

## 6. The working cards

### Card `message`: "Your message"

Is it clear in five seconds what you sell, for whom, and why you?

**Research calls:** none new. Owner's `Profile` (first page, about page), competitors' `first_lines`, the snippets from step E.

**Checks**
1. Do the first lines say what they sell? Who it's for? Where?
2. Is there a specific reason to choose them, or only words anyone could use?
3. Is there one clear next step near the top (book, call, order, visit)?
4. Does the business describe itself the same way on its own pages and in the listings found in step E?
5. Next to 3 competitors' first lines: what do theirs promise that the owner's doesn't?

**Preview:** which of the three (what, for whom, where) a new visitor can't tell, plus one comparison. "From your first lines a visitor can't tell who you're for. 3 of 5 places near you say it in one sentence." The owner's own first lines may be quoted. `count` = failed checks.

**Result:** one fix per failed check, each with the finished text.

| We hand over at once | Needs an answer | Needs their login |
|---|---|---|
| New headline and first sentence (3 versions), "why us" in 3 points built from facts on their own pages, a short about text, a one-line description for their Google listing and Instagram, and where each goes | What makes them different, if their pages don't say | Putting the texts on the site and in the listings |

**Questions**
1. "Who is your favourite kind of customer?" Fallback: who the pages speak to.
2. "What do people thank you for most?" Fallback: reasons found on the site and in review snippets; if none, skip the "why us" piece.
3. "What should a new visitor do first: book, call, order or drop in?" Fallback: the most prominent next step on the site.

### Card `website`: "Your website"

Can people book, buy or reach you easily, and is everything still true?

**Research calls:** owner's pages from steps A and B, with their links and errors. Competitors' page lists from step D.

**Checks** (text and links only)
1. **Can a visitor act from the first page?** A booking, order or buy link, a phone number, an email or form, an address, opening hours. On the first page, or only deeper?
2. **Prices or menu as real text?** Or only a PDF or picture link (link ends `.pdf`, or the menu page has images and almost no text).
3. **Dead ends:** links from the owner's own pages that return `page_not_found`. Blocked or timed-out links don't count.
4. **Out of date:** `dated_notices` in the past (old holiday hours, last year's event), a news section whose newest `published_at` is long ago, hours that differ between pages.
5. **Pages competitors have and the owner doesn't:** prices, questions and answers, about or team, booking, gallery.
6. **Reasons to trust:** customer quotes, photos of the place or people (image count), address and company details.
7. **Social links** go where they should. If the fetch is blocked, mark unknown.

Not possible with Keenable: speed and phone layout. Google's PageSpeed Insights API could add both (it is not Keenable; add only if there's time left and check its docs first).

**Preview:** the two or three strongest symptoms and the count. No fixes.

**Result:** one fix per finding, with the finished piece.

| We hand over at once | Needs an answer | Needs their login |
|---|---|---|
| Redesigned sections as design plus code: the top of the first page with headline and action button; a "find us" block with hours, phone and map link; prices or menu as a text table; a questions-and-answers section written from their own pages. Also the list of dead links with the right targets, a ready Lovable prompt to rebuild the page, and the hidden business-details block for search engines (JSON-LD LocalBusiness) | The right hours when pages disagree; prices when the menu is a picture; their main colour | Publishing it. Three ways: their web person copies the code, a partner builds it, or we do it once they invite us |

**Questions**
1. "Who looks after your website today: you, someone you pay, or nobody?" Fallback: nobody. Decides whether the lead piece is code or a Lovable prompt.
2. "How do people book or order today: phone, message, a booking tool, or they just walk in?" Fallback: what the site shows.
3. "What is your main colour?" Fallback: a calm neutral design.

### Card `neighbours`: "Know your competitors"

Who you're compared with, what they offer that you don't, and what they changed.

**Research calls**
- Competitor `Profile`s from step D.
- **History:** for each competitor's first page and prices page, take the `versions` list from step F and choose up to 4 dates that exist: oldest, about 12 months ago, about 6 months ago, newest. `time-machine/fetch` with `as_of` for each (max 10 URLs a call). Compare the copies: new services, prices changed, a booking tool added, a new offer, new first lines.
- **News:** search `"<competitor name>" <city>` with `published_after` 12 months ago.
- Instagram: try one fetch of each profile. If blocked, leave posting out.

**Checks**
1. Who they are and why each counts as a competitor (kind, area).
2. What each offers that the owner doesn't, and where the owner is ahead: services, `extras`, hours, ways to book and pay, languages.
3. Prices, only where both sides publish them as text. Exact figures with URL and date. Otherwise "not published".
4. How each describes itself in its first lines.
5. What changed and when (history).

**Timeline entries:** `when` = the saved-copy date. `who` = the competitor. `changed` = "prices page showed X in March, shows Y now". `result` = only something a page states, or "still on their site today". Never a guessed effect.

**If Time Machine is off (403):** no timeline. Use dated news and blog posts (`published_at`, `published_after`) for anything with a date, and call the rest "what they offer today".

**Preview:** competitor names (proof we looked) and counts, not the content. "We compared you with 5 places near you. 3 offer something you don't. 2 changed their prices this year." `count` = differences worth acting on.

**Result:** the side-by-side table, the timeline, and three short lists: worth copying, not worth copying, where you're ahead.

| We hand over at once | Needs an answer | Needs their login |
|---|---|---|
| The comparison table; a ready text for an offer that answers theirs; 5 post ideas with captions drawn from what competitors talk about | Their own prices if not on the site; competitors we missed | Nothing |

**Questions**
1. "Who do you lose customers to? Names or links." Fallback: the ones we found.
2. "What do your three best sellers cost?" Fallback: prices on the site; if none, skip the price comparison.
3. "Are you cheaper, about the same, or more expensive on purpose?" Fallback: about the same.

### Card `time`: "Hand over the busywork" (the automation card)

Jobs the owner still does by hand that others in the same trade have handed to software or an assistant.

One card, one fix per job. Tag each fix with its job (`bookings`, `answers`, `paperwork`, `selling`, `posting`) so the UI can split it into several cards later.

**Research calls**
1. **Signals on the owner's site** (from `Profile`): `how_to_book_or_order` ("call to book", "message us", "ask for a quote", "email for availability"), `tools_seen`, `ways_to_pay`, `questions_answered`, menu or timetable as a picture or PDF, no newsletter sign-up, no gift cards.
2. **The same fields for each competitor.** This gives the strongest line: "4 of 6 places near you take bookings online. We didn't find a way to book on your site."
3. **Trade scan:** two or three searches with `published_after` 12 months ago, in the site's language and in English: `<kind> automation`, `<kind> booking software <country>`, `<kind> AI assistant`. Fetch the top 5 with a `prompt`: "List the specific jobs in a <kind> business that software or AI assistants now do. Name the tools and any prices mentioned." Keep URL and date. Use it for one supporting line and for tool names, not as the finding.
4. **Tool prices:** fetch the pricing page of each tool you're about to recommend. Quote the price with the date.
5. **History (optional):** from the competitors' saved copies, when a booking or shop link first appeared. "Café X added online booking in March 2025."

**Starting points by trade.** Check each against the owner's site before using it.

| Trade | By-hand job, and the signal on their site | What takes it over | What we can hand over at once |
|---|---|---|---|
| Café, restaurant | "Call to reserve"; menu as PDF or picture; the same questions again (hours, allergies, dogs, groups); catering by email | Online table booking; menu as real text; an assistant that answers common questions; a request form for groups | Menu as a text section; answers to common questions; group-request form; auto-reply texts |
| Hair, beauty, wellness | "Book by phone or message"; no reminders; no rebooking | Online booking with reminders and deposits; a nudge to rebook; gift cards online | Service list with times and prices ready to load into a booking tool; reminder and rebooking messages |
| Trades: plumber, electrician, builder, cleaner | "Call for a quote"; no form; no prices | A quote form with photos; rough price ranges; a follow-up after each quote; invoices sent on their own | Quote form section; quote and follow-up templates; price-range table |
| Shop, online shop | Orders by email or message; "ask if in stock"; no order updates | A proper checkout; order-status messages; a reminder for unfinished orders; product texts | Product descriptions; order-status and reminder messages |
| Studio, gym, classes | Sign-up by email; timetable as a picture; membership by invoice | Class booking with a waiting list; monthly payments that run themselves; renewal reminders | Timetable as text; sign-up form; renewal messages |
| Accountant, lawyer, consultant, agency | "Email us"; documents by email; no first-contact form | A first-contact form; meeting booking; a document checklist; proposal templates | The form; the checklist; a proposal template |
| Rooms, tours, rentals | "Email for availability" | Live availability and booking; messages before arrival | Before-arrival message set; answers to common questions |

Payments that run themselves, deposits and gift cards point to Creem as the partner.

**Preview:** how many by-hand jobs we found and the competitor count. "We found 4 jobs you still do by hand. 4 of 6 places near you already take bookings online." No tool names, no steps.

**Result:** per job: what we saw, what takes it over, the named tool with its price and date, five setup steps at most, and the finished pieces.

| We hand over at once | Needs an answer | Needs their login |
|---|---|---|
| Auto-reply texts for missed calls, messages and email; answers to common questions written from their own pages; a booking or quote request section (design and code); reminder and follow-up messages; a ready instruction sheet for an assistant that answers their customers (hours, prices, rules, tone, all taken from their pages) | How many calls and messages a day (the only basis for an hours number); tools they already use | Connecting a booking tool, calendar, inbox or payments. Done by them with our steps, by a partner, or by us after they invite us. We never ask for a password |

**Questions**
1. "What eats most of your week that isn't your real work: bookings, answering messages, invoices and paperwork, posting online, or ordering stock?" Fallback: the strongest signal on the site.
2. "About how many booking or question calls and messages do you get a day?" Fallback: no hour numbers, words only.
3. "What do you already use: a calendar, a booking tool, a till, bookkeeping software?" Fallback: only what we saw on the site.

## 7. Preview-only cards

One cheap check each, enough for an honest preview line. No result needed for the demo. If a check can't run, show the card with its general text and no count.

| Card id | The one check | Honest preview line | What the result would hand over |
|---|---|---|---|
| `found` "Getting found" | Run 5 searches a local customer would type (`<kind> <area>`, `best <kind> <city>`, `<service> near <area>`), `max_results: 20`. Is the owner's domain there? Who is? | "For 4 of 5 searches a customer nearby would type, you weren't in the first 20 web results. These places were." Say "web search", never "Google": Keenable's ranking is its own. | Page titles and descriptions rewritten; listing description; the business-details block; phrases to use on each page |
| `reviews` "Reviews and trust" | Search `"<name>" reviews` (and the local word). Fetch what opens. If the owner gave a Maps link, try one fetch. | Only if a page opened: the rating and count it shows, with date. If blocked: ask the owner to paste 5 recent reviews. | What people praise and complain about; a drafted reply to each review (posting needs their login) |
| `impression` "First impression" | From step E: do name, address, hours and phone match across the site and the listings found? | "Your opening hours differ in 2 of 4 places we found you." Looks and logo can't be judged from text. | One correct set of details and the list of places to fix |
| `paid` "Selling and getting paid" | `ways_to_pay`, `extras` and shop links for owner and competitors. | "3 of 5 places near you sell gift cards online. We didn't find a way to buy anything on your site." | A product list with names, prices and descriptions ready for Creem; the owner opens the Creem account |
| `posts` "What to post" | Try one fetch of the Instagram link. If blocked, use the news or blog dates on the owner's site. | Only what was seen: "Your last news post is from May 2025." | A two-week plan with every caption written |
| `ads` "Ads" | Untested. One search for the competitors' names plus "offer"; no ad-library claims unless a fetch really opens it. | General text, no count. | 3 ad texts, who to show them to, and a starting budget from the owner's answer |
| `standout` "New services" | Competitors' `extras` against the partner list (Walksiin 3D tours, Lovable, Creem, and others). | "None of the 5 places near you lets people look inside before they visit." | The partner offer with its discount link |

`found` is the easiest to turn into a fifth working card: it needs only search, and Keenable is at its centre.

## 8. The helper's questions

A mascot will ask the questions so the result fits this business. Backend rules:

- **When:** after payment, before the result is written. (Open: one question could move before payment to make previews personal.)
- **How many:** at most 3 per card and 6 per purchase. Pick the ones that change the result most.
- **Never block:** every question has a `fallback`. Skipped means use the fallback and say so in the result ("We assumed nobody looks after your site").
- **Don't ask what research already answered.** Turn it into a confirmation: "We saw you take bookings through Timma. Still right?"
- **Answers are evidence too:** a fix built on an answer says so in `source.where` ("Your answer").
- **The UI doesn't have this screen or a call for it yet.** Until it does, every result is written from the fallbacks. The `Question` shape is in section 5; an answer is `{ questionId, value | null }`. Build the result writer so answers are an optional input, and the questions step can be added without rework.

## 9. For the demo

- Pick the demo business now and run the pass once, so its result is cached. A site in English makes the delivered texts readable for the judges.
- Keep a saved copy of that full result as a fallback in case the network drops.
- The demo payment stand-in returns to `/pay/done`; the real Creem checkout URL must return to the same route.
