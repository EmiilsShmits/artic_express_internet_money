/**
 * Lovable connection, mode "link": needs no key. Owner: pipeline.
 *
 * Uses Lovable's documented "Build with URL" format:
 *   https://lovable.dev/#prompt=<text>&html=<page>&images=<image>
 * The parameters come after "#", not "?". Every value is URL-encoded. "html" (a public page used as
 * reference) and "images" (a public JPEG, PNG or WebP whose address ends in that file ending) can be
 * repeated, at most 10 references in total. Lovable discards the whole link if the prompt is longer
 * than 50,000 characters.
 *
 * The link opens Lovable with the prompt filled in. The person presses send there and is asked to
 * sign up or log in. Nothing is built until they do.
 *
 * Later: an "api" mode can be added on top of Lovable's REST API (create the project with a server
 * key and return its editor link). Not built today.
 */
import type { Action } from "../contract";
import type { Brief, Provider } from "./types";

const HOMEPAGE = "https://lovable.dev";

/** Far below Lovable's 50,000 limit, so the link stays a sane length for browsers and chat apps. */
export const LOVABLE_MAX_PROMPT = 12_000;
const MAX_REFERENCES = 10;
const IMAGE_ENDING = /\.(png|jpe?g|webp)$/i;
const CUT_NOTE = "\n\n(This brief was shortened to fit in a link. Ask me for anything that is missing.)";

// Half of a character pair (possible after cutting text) makes encodeURIComponent throw.
const BROKEN_CHARACTER = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

function encode(value: string): string {
  return encodeURIComponent(value.replace(BROKEN_CHARACTER, ""));
}

/** The address if it is a public http(s) address, otherwise null. */
function publicAddress(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  // Lovable has to be able to open it: no localhost, no bare machine names, no logins in the address.
  if (!url.hostname.includes(".") || url.username || url.password) return null;
  return url;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/** Title and prompt as one text, at most LOVABLE_MAX_PROMPT characters, cut at a word boundary. */
export function lovablePrompt(brief: Brief): string {
  const title = brief.title.trim();
  const body = brief.prompt.replace(/\r\n?/g, "\n").trim();
  if (!body) throw new Error("The brief for Lovable is empty.");

  const text = title && !body.startsWith(title) ? `${title}\n\n${body}` : body;
  if (text.length <= LOVABLE_MAX_PROMPT) return text;

  const room = LOVABLE_MAX_PROMPT - CUT_NOTE.length;
  let cut = text.slice(0, room);
  const lastGap = cut.search(/\s\S*$/); // start of the last, possibly half, word
  if (lastGap > room * 0.8) cut = cut.slice(0, lastGap);
  return cut.trimEnd() + CUT_NOTE;
}

/** The prepared link. Reference pages and images that Lovable would refuse are left out. */
export function lovableLink(brief: Brief): string {
  const pages = unique(
    (brief.referencePages ?? []).flatMap((page) => {
      const url = publicAddress(page);
      return url ? [url.toString()] : [];
    }),
  );
  const images = unique(
    (brief.referenceImages ?? []).flatMap((image) => {
      const url = publicAddress(image);
      // The address itself must end in the file ending, so nothing may follow the path.
      return url && !url.search && !url.hash && IMAGE_ENDING.test(url.pathname) ? [url.toString()] : [];
    }),
  );

  const references = [
    ...pages.map((page) => ({ key: "html", value: page })),
    ...images.map((image) => ({ key: "images", value: image })),
  ].slice(0, MAX_REFERENCES);

  const parts = [
    `prompt=${encode(lovablePrompt(brief))}`,
    ...references.map((reference) => `${reference.key}=${encode(reference.value)}`),
  ];
  return `${HOMEPAGE}/#${parts.join("&")}`;
}

export const lovable: Provider = {
  id: "lovable",
  name: "Lovable",
  homepage: HOMEPAGE,

  mode() {
    return "link";
  },

  async start(brief: Brief): Promise<Action[]> {
    return [
      {
        kind: "link",
        label: "Open in Lovable",
        url: lovableLink(brief),
        provider: "lovable",
        note: "Opens Lovable with your brief already filled in. Press send there; Lovable will ask you to sign up or log in.",
      },
    ];
  },
};
