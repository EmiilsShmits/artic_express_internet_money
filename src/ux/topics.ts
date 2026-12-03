/**
 * The four promises we make to an owner, and the things we look at under each.
 *
 * PROVISIONAL: this is the list proposed in the planning chat. It has not
 * been trimmed yet. Edit it here and the start page and the filters on the
 * results screen follow.
 */
import type { ResultCard, Tint } from "./types";

export type TopicGroupId = "lose" | "more" | "competitors" | "new";

export const TOPIC_GROUPS: { id: TopicGroupId; label: string }[] = [
  { id: "lose", label: "Where you lose customers" },
  { id: "more", label: "Get more customers" },
  { id: "competitors", label: "Know your competitors" },
  { id: "new", label: "New services" },
];

export interface Topic {
  id: string;
  group: TopicGroupId;
  title: string;
  /** One plain sentence: what we check. */
  text: string;
  /** Which picture to draw. Names are in components/art/CardArt.tsx. */
  art:
    | "impression"
    | "message"
    | "website"
    | "found"
    | "reviews"
    | "paid"
    | "posts"
    | "ads"
    | "neighbours"
    | "standout"
    | "time";
  tint: Tint;
}

export const TOPICS: Topic[] = [
  {
    id: "impression",
    group: "lose",
    title: "First impression",
    text: "Do you look trustworthy, and the same everywhere people find you?",
    art: "impression",
    tint: "peach",
  },
  {
    id: "message",
    group: "lose",
    title: "Your message",
    text: "Is it clear in five seconds what you sell, for whom, and why you?",
    art: "message",
    tint: "butter",
  },
  {
    id: "website",
    group: "lose",
    title: "Your website",
    text: "Does it work on a phone, and can people book, buy or reach you easily?",
    art: "website",
    tint: "blush",
  },
  {
    id: "found",
    group: "lose",
    title: "Getting found",
    text: "Do you show up on Google and Maps when people nearby search?",
    art: "found",
    tint: "sky",
  },
  {
    id: "reviews",
    group: "lose",
    title: "Reviews and trust",
    text: "Your rating next to places near you, and what people praise or complain about.",
    art: "reviews",
    tint: "butter",
  },
  {
    id: "paid",
    group: "lose",
    title: "Selling and getting paid",
    text: "Booking, ordering, gift cards, and your prices next to the market.",
    art: "paid",
    tint: "mint",
  },
  {
    id: "content",
    group: "more",
    title: "What to post",
    text: "What to post, how often and when, based on what gets attention right now.",
    art: "posts",
    tint: "mint",
  },
  {
    id: "ads",
    group: "more",
    title: "Ads",
    text: "What you and others run, where money is wasted, and the first ad worth trying.",
    art: "ads",
    tint: "lilac",
  },
  {
    id: "competitors",
    group: "competitors",
    title: "Your competitors",
    text: "Who they are, what they changed lately, and what to copy or skip.",
    art: "neighbours",
    tint: "sky",
  },
  {
    id: "standout",
    group: "new",
    title: "Stand out",
    text: "Things nobody near you offers yet, like a 3D walk-through of your place.",
    art: "standout",
    tint: "lilac",
  },
  {
    id: "time",
    group: "new",
    title: "Save time",
    text: "Jobs you do by hand that can run on their own: answers, reminders, follow-ups.",
    art: "time",
    tint: "peach",
  },
];

/** Result cards we know by id. The backend can also send `group` on the card. */
const GROUP_BY_CARD_ID: Record<string, TopicGroupId> = {
  website: "lose",
  impression: "lose",
  message: "lose",
  found: "lose",
  reviews: "lose",
  paid: "lose",
  posts: "more",
  content: "more",
  ads: "more",
  neighbours: "competitors",
  competitors: "competitors",
  standout: "new",
  time: "new",
};

export function groupForCard(card: Pick<ResultCard, "id" | "group">): TopicGroupId {
  return card.group ?? GROUP_BY_CARD_ID[card.id] ?? "more";
}

/**
 * The topic a card is about, guessed from words in its id and title.
 * Real research names its cards freely ("website-check", "Your competitors"),
 * so this picks the drawing and the group for them. Order matters: the first match wins.
 */
const TOPIC_WORDS: [string, RegExp][] = [
  ["neighbours", /compet|rival|neighbo|nearby|around you/],
  ["time", /automat|busywork|save.?time|manual|by hand|hand over/],
  ["reviews", /review|rating|trust|reputation/],
  ["found", /found|search|seo|google|visib|listing|findab/],
  ["posts", /post|content|instagram|social|blog/],
  ["ads", /\bads?\b|advert|campaign/],
  ["paid", /pay|sell|shop|gift|checkout|booking/],
  ["message", /message|headline|brand|wording|copy|story/],
  ["impression", /impression|rebuild|redesign|new.?website|look and feel/],
  ["website", /website|site|page|web/],
  ["standout", /stand.?out|idea|new service|extra/],
];

export function topicFor(text: string): string | undefined {
  const words = text.toLowerCase();
  return TOPIC_WORDS.find(([, pattern]) => pattern.test(words))?.[0];
}

export function groupLabel(id: TopicGroupId): string {
  return TOPIC_GROUPS.find((g) => g.id === id)?.label ?? "";
}
