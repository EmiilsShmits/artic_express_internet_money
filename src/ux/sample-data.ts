/**
 * SAMPLE DATA. Everything here is invented for the demo:
 * the café, the places near it, every number and every offer.
 * Screens never import this file directly. They go through `lib/api.ts`.
 */
import type {
  Business,
  Findings,
  Partner,
  PastCheckup,
  ResultCard,
  WatchPlan,
} from "./types";

export const SAMPLE_BUSINESS: Business = {
  name: "Kahvila Kaneli",
  kind: "café",
  kindPlural: "cafés",
  area: "Kallio, Helsinki",
  website: "kahvilakaneli.fi",
};

export const RESEARCH_STEPS: string[] = [
  "Reading your website",
  "Looking at your photos and posts",
  "Finding cafés near you",
  "Going back in time to see what they changed",
  "Checking what people around you search for",
  "Writing your plan",
];

/** What was "just looked at" during each step above, in the same order. */
export const RESEARCH_TRAIL: string[][] = [
  ["kahvilakaneli.fi · home page", "kahvilakaneli.fi · menu", "kahvilakaneli.fi · on a phone"],
  ["Your last 24 posts", "Your photos", "What guests wrote about you"],
  ["Roast & Rye · 600 m away", "Pulla Bar · 350 m away", "Nordic Bean House · 900 m away", "9 more cafés in Kallio"],
  ["Roast & Rye in spring 2026", "Pulla Bar's prices in 2024", "Kallio cafés in 2022", "Kallio cafés in 2021"],
  ["“oat latte Kallio”", "“brunch near me”", "“gift card café Helsinki”"],
  ["Sorting by what brings the most guests", "Putting it in plain words"],
];

export const SAMPLE_PARTNERS: Partner[] = [
  {
    id: "walksiin",
    name: "Walksiin",
    does: "Turns your place into a 3D space people can walk through on their phone before they visit.",
    helpsWith: "Stand out",
    offer: "Example offer: 20% off your first 3D space",
    url: "https://walksiin.com",
    // The service's own preview picture, loaded from its site.
    image: "https://walksiin.com/opengraph-image-xge9u7.jpg",
    tint: "lilac",
    icon: "cube",
  },
  {
    id: "lovable",
    name: "Lovable",
    does: "Builds or fixes your website from a plain description. You say what you want, it makes it.",
    helpsWith: "Your website",
    offer: "Example offer: first month free",
    url: "https://lovable.dev",
    // The service's own preview picture, loaded from its site.
    image: "https://lovable.dev/opengraph-image-p98pqg.png",
    tint: "blush",
    icon: "wand",
  },
  {
    id: "creem",
    name: "Creem",
    does: "Lets you take money online: gift cards, deposits and memberships, with the tax side handled.",
    helpsWith: "Getting paid",
    offer: "Example offer: no fees on your first €1,000",
    url: "https://creem.io",
    // The service's own preview picture, loaded from its site.
    image: "https://www.creem.io/banner.png",
    tint: "butter",
    icon: "coins",
  },
  {
    id: "boat",
    name: "Boat",
    does: "Gives you a helper that never sleeps. It answers questions and sends reminders while you work.",
    helpsWith: "Save time",
    offer: "Example offer: first month free",
    url: "https://boat.dev",
    // The service's own preview picture, loaded from its site.
    image: "https://boat.dev/og-boat.png",
    tint: "sky",
    icon: "boat",
  },
  {
    id: "verda",
    name: "Verda",
    does: "Runs the smart part of your helpers in Europe, so your guests' details stay here.",
    helpsWith: "Privacy",
    offer: "Example offer: €50 to start",
    url: "https://verda.com",
    // The service's own preview picture, loaded from its site.
    image: "https://assets.verda.com/releases/23dbfe5fefaf/assets/open-graph-home.DDhhQjpd_ZB1VY4.jpeg",
    tint: "mint",
    icon: "cloud",
  },
  {
    id: "keenable",
    name: "Keenable",
    does: "The research engine behind every check-up. It reads the web as it is today and as it was years ago.",
    helpsWith: "Our research",
    offer: "Already included in every check-up",
    url: "https://keenable.ai",
    // The service's own preview picture, loaded from its site.
    image: "https://framerusercontent.com/images/BzWtoTW95sFebOcWSEVTOtnpm4.png",
    tint: "peach",
    icon: "search",
    behindTheScenes: true,
  },
];

const TODAY = "3 Dec 2026";

export const SAMPLE_CARDS: ResultCard[] = [
  {
    id: "website",
    title: "Your website",
    icon: "shop",
    tint: "blush",
    count: 5,
    countLabel: "things to fix",
    teaser: "5 small changes so more visitors become guests.",
    gain: "about 9 more bookings a month",
    price: 2,
    fixes: [
      {
        id: "web-1",
        title: "Put your opening hours and a “Book a table” button at the top",
        saw: "On a phone, people scroll past three screens before they see when you are open. There is no way to book at all, so they call or give up.",
        gain: "about 4 more bookings a month",
        effort: "20 minutes",
        source: { where: "Your home page, on a phone", when: TODAY },
        doneForYou: {
          by: "lovable",
          line: "Lovable rebuilds the top of your page with hours and a booking button.",
          offer: "Example offer: first month free",
        },
        diy: {
          tool: "Claude or Lovable",
          steps: [
            "Open Claude or Lovable.",
            "Paste the text below.",
            "Copy what it gives you into your website editor.",
          ],
          prompt:
            "I run a café called Kahvila Kaneli in Kallio, Helsinki. Rewrite the top of my home page so a visitor on a phone sees, without scrolling: our name, one sentence about what makes us special, today's opening hours, and a big “Book a table” button. Keep it warm and short. Give me the text and a simple layout I can copy.",
        },
      },
      {
        id: "web-2",
        title: "Say what makes you special in one sentence",
        saw: "Your first line is “Welcome to our website”. Roast & Rye, 600 m away, opens with “Helsinki's best cinnamon buns, baked every morning”.",
        gain: "people stay and read instead of leaving",
        effort: "10 minutes",
        source: { where: "Your home page and Roast & Rye's", when: TODAY },
        doneForYou: {
          by: "us",
          line: "We write three versions in your voice. You pick one.",
          priceFrom: "€9",
        },
        diy: {
          tool: "Claude",
          steps: [
            "Open Claude.",
            "Paste the text below and answer its two questions.",
            "Put the sentence you like best at the top of your site.",
          ],
          prompt:
            "Help me write one sentence for the top of my café's website. Ask me two questions first: what guests praise most, and what I do that no café nearby does. Then give me five options under 12 words each.",
        },
      },
      {
        id: "web-3",
        title: "Show your menu as text, not as a file to download",
        saw: "Your menu is a PDF. Phones open it badly and Google cannot read it, so you do not show up when someone nearby searches “oat latte Kallio”.",
        gain: "about 3 more bookings a month",
        effort: "30 minutes",
        source: { where: "Your menu page", when: TODAY },
        doneForYou: {
          by: "lovable",
          line: "Lovable turns your PDF into a menu page that is easy to read on a phone.",
          offer: "Example offer: first month free",
        },
        diy: {
          tool: "Your website editor",
          steps: [
            "Open your menu PDF and copy the text.",
            "Make a new page called Menu in your website editor.",
            "Paste the text. Keep prices next to each item.",
          ],
        },
      },
      {
        id: "web-4",
        title: "Add photos of the room, not only the cups",
        saw: "9 of your 10 photos are close-ups of coffee. People choosing a place want to see where they will sit.",
        gain: "about 2 more bookings a month",
        effort: "15 minutes",
        source: { where: "Your home page and gallery", when: TODAY },
        diy: {
          tool: "Your phone",
          steps: [
            "Take three photos in daylight: the room, the counter, the window seats.",
            "Put the best one first on your home page.",
          ],
        },
      },
      {
        id: "web-5",
        title: "Make your page open faster on phones",
        saw: "Your page takes about 6 seconds to appear on a phone. Most people leave after 3.",
        gain: "fewer people leaving before they see you",
        effort: "Done for you in a day",
        source: { where: "Speed test on a phone connection", when: TODAY },
        doneForYou: {
          by: "us",
          line: "We shrink your photos and tidy the page. Nothing changes in how it looks.",
          priceFrom: "€19",
        },
      },
    ],
  },
  {
    id: "neighbours",
    title: "Cafés near you",
    icon: "neighbours",
    tint: "sky",
    count: 3,
    countLabel: "moves worth copying",
    teaser: "3 cafés near you changed something this year, and it is working.",
    gain: "about €310 more a month",
    price: 2,
    timeline: [
      {
        when: "Mar 2026",
        who: "Roast & Rye",
        changed: "Started taking orders ahead online",
        result: "Reviews went from 212 to 388 since then",
      },
      {
        when: "Jun 2026",
        who: "Pulla Bar",
        changed: "Raised cappuccino from €4.20 to €4.90",
        result: "Still full at lunch every day we checked",
      },
      {
        when: "Sep 2026",
        who: "Nordic Bean House",
        changed: "Added a loyalty card: 10th coffee free",
        result: "They now post about regulars every week",
      },
    ],
    fixes: [
      {
        id: "nb-1",
        title: "Raise your cappuccino from €4.00 to €4.50",
        saw: "You are the cheapest of the 12 cafés near you. Pulla Bar raised to €4.90 in June and did not lose guests.",
        gain: "about €310 more a month",
        effort: "5 minutes",
        source: { where: "Menus of 12 cafés in Kallio, 2024 to today", when: TODAY },
        diy: {
          tool: "Your menu",
          steps: [
            "Change the price on your board and your website.",
            "Keep filter coffee where it is, so regulars still have a low-price choice.",
          ],
        },
      },
      {
        id: "nb-2",
        title: "Let people order ahead for the morning rush",
        saw: "Roast & Rye started this in March. Their morning queue moved to their phone, and their reviews nearly doubled.",
        gain: "about 12 more coffees each morning",
        effort: "1 hour to set up",
        source: { where: "Roast & Rye's website, March vs today", when: TODAY },
        doneForYou: {
          by: "creem",
          line: "Creem gives you a pay-ahead link you can put on your site and your door.",
          offer: "Example offer: no fees on your first €1,000",
        },
      },
      {
        id: "nb-3",
        title: "Start a simple loyalty card",
        saw: "Nordic Bean House added one in September. None of the three cafés closest to you has one yet.",
        gain: "regulars come back about one extra time a month",
        effort: "30 minutes",
        source: { where: "Nordic Bean House's website and posts", when: TODAY },
        diy: {
          tool: "A printed card",
          steps: [
            "Print 200 small cards with ten circles.",
            "Stamp one per coffee. The tenth is free.",
          ],
        },
      },
    ],
  },
  {
    id: "posts",
    title: "Your posts",
    icon: "posts",
    tint: "mint",
    count: 4,
    countLabel: "ideas that work now",
    teaser: "4 post ideas that are working for cafés like yours right now.",
    gain: "about twice as many people seeing you",
    price: 2,
    fixes: [
      {
        id: "po-1",
        title: "Film the morning bake. Eight seconds is enough",
        saw: "Short videos of buns coming out of the oven are the most-watched posts at every café near you. You have none.",
        gain: "about twice the views of a photo",
        effort: "5 minutes a day",
        source: { where: "Last 60 posts of 5 cafés near you", when: TODAY },
        diy: {
          tool: "Your phone",
          steps: [
            "Hold the phone still at the oven door.",
            "Film eight seconds as the tray comes out.",
            "Post it before 8:00 with one line: what it is and that it is fresh.",
          ],
        },
      },
      {
        id: "po-2",
        title: "Post at 7:30, not at 14:00",
        saw: "You post in the afternoon. People near you decide where to get coffee between 7:00 and 9:00.",
        gain: "more people seeing each post",
        effort: "No extra time",
        source: { where: "Your last 24 posts", when: TODAY },
      },
      {
        id: "po-3",
        title: "Show faces, not only food",
        saw: "Your two most-liked posts this year both show a person behind the counter. The other 22 show cups.",
        gain: "more likes and more messages",
        effort: "No extra time",
        source: { where: "Your last 24 posts", when: TODAY },
      },
      {
        id: "po-4",
        title: "Get a month of posts written for you",
        saw: "You post about once every nine days. The busiest cafés near you post three times a week.",
        gain: "you stay in people's minds",
        effort: "Done for you",
        source: { where: "Your posts and 5 cafés near you", when: TODAY },
        doneForYou: {
          by: "us",
          line: "We write 12 posts in your voice with a photo idea for each. You approve and post.",
          priceFrom: "€15",
        },
      },
    ],
  },
  {
    id: "paid",
    title: "Getting paid",
    icon: "coins",
    tint: "butter",
    count: 2,
    countLabel: "new ways to earn",
    teaser: "2 easy ways to earn before a guest even walks in.",
    gain: "about €420 more a month",
    price: 1,
    partnerId: "creem",
    fixes: [
      {
        id: "pd-1",
        title: "Sell gift cards online",
        saw: "You sell gift cards only at the counter. In December people look for last-minute gifts on their phone, and 4 cafés near you already sell them online.",
        gain: "about €300 in a month like December",
        effort: "15 minutes",
        source: { where: "Your website and 12 cafés near you", when: TODAY },
        doneForYou: {
          by: "creem",
          line: "Creem makes a gift-card payment link. You add it to your site and your posts.",
          offer: "Example offer: no fees on your first €1,000",
        },
      },
      {
        id: "pd-2",
        title: "Take a small deposit for groups",
        saw: "You take group bookings by phone with no deposit. A table of eight that does not show up costs you a whole evening slot.",
        gain: "about €120 a month in saved no-shows",
        effort: "15 minutes",
        source: { where: "Your booking page", when: TODAY },
        doneForYou: {
          by: "creem",
          line: "Creem makes a €10-per-person deposit link you send with the booking confirmation.",
          offer: "Example offer: no fees on your first €1,000",
        },
      },
    ],
  },
  {
    id: "standout",
    title: "Stand out",
    icon: "cube",
    tint: "lilac",
    count: 1,
    countLabel: "idea nobody near you has",
    teaser: "Let people walk through your café on their phone before they come.",
    gain: "something no café near you offers",
    price: 1,
    partnerId: "walksiin",
    fixes: [
      {
        id: "so-1",
        title: "A 3D walk-through of your café",
        saw: "None of the 12 cafés near you has one. People planning a birthday or a first date want to see the room before they choose.",
        gain: "more group and event bookings",
        effort: "One visit, about an hour",
        source: { where: "Websites of 12 cafés in Kallio", when: TODAY },
        doneForYou: {
          by: "walksiin",
          line: "Walksiin scans your room once and gives you a link for your site and your Google page.",
          offer: "Example offer: 20% off your first 3D space",
        },
      },
    ],
  },
  {
    id: "time",
    title: "Save time",
    icon: "clock",
    tint: "peach",
    count: 3,
    countLabel: "jobs that can run alone",
    teaser: "3 jobs you do by hand that can run on their own.",
    gain: "about 5 hours back every week",
    price: 2,
    fixes: [
      {
        id: "ti-1",
        title: "Answer the same five questions automatically",
        saw: "Most messages you get ask the same things: hours, oat milk, dogs, laptops, group tables. You answer each one by hand.",
        gain: "about 2 hours back a week",
        effort: "Done for you in a day",
        source: { where: "Your public comments and reviews", when: TODAY },
        doneForYou: {
          by: "boat",
          line: "Boat sets up a helper that answers these on your site and in your messages, day and night.",
          offer: "Example offer: first month free",
        },
      },
      {
        id: "ti-2",
        title: "Send booking reminders without lifting a finger",
        saw: "You call or text each booking the day before. That is about 20 minutes every evening.",
        gain: "about 2 hours back a week",
        effort: "30 minutes to set up",
        source: { where: "What you told us and your booking page", when: TODAY },
        doneForYou: {
          by: "us",
          line: "We set up reminders that go out by themselves the day before.",
          priceFrom: "€19",
        },
      },
      {
        id: "ti-3",
        title: "Ask happy guests for a review, automatically",
        saw: "You have 96 reviews. Roast & Rye has 388. They ask every guest who orders ahead.",
        gain: "about 8 new reviews a month",
        effort: "20 minutes",
        source: { where: "Review counts of 12 cafés near you", when: TODAY },
        diy: {
          tool: "A small sign",
          steps: [
            "Print a small card for each table: “Liked it? Tell others”, with your review link as a code to scan.",
            "Put one by the till too.",
          ],
        },
      },
    ],
  },
];

export const SAMPLE_FINDINGS: Findings = {
  checkupId: "demo-checkup",
  business: SAMPLE_BUSINESS,
  cards: SAMPLE_CARDS,
  totals: {
    things: SAMPLE_CARDS.reduce((n, c) => n + c.count, 0),
    perMonth: "€730",
    hoursPerWeek: "5",
  },
};

export const SAMPLE_PAST_CHECKUPS: PastCheckup[] = [
  {
    id: "demo-checkup",
    date: "3 Dec 2026",
    things: 18,
    fixed: 0,
    note: "Your first check-up",
  },
];

export const WATCH_PLANS: WatchPlan[] = [
  {
    id: "weekly",
    label: "Every week",
    pricePerMonth: 5,
    line: "One short message each Monday.",
  },
  {
    id: "daily",
    label: "Every day",
    pricePerMonth: 9,
    line: "A note the same morning something changes.",
  },
];

/** What a weekly message looks like. Shown in the "keep watch" preview. */
export const SAMPLE_WATCH_MESSAGES: string[] = [
  "Good morning! Pulla Bar started a €6.50 lunch deal on Friday.",
  "Your soup + bun is €7.20. Want a matching offer? I wrote one for you.",
  "Also: “glögi near me” searches doubled this week. Put yours on the board.",
];
