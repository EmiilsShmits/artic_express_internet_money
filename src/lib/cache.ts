/**
 * Stored research results, so a second check-up of the same website on the same day does not
 * run the whole research again. Owner: pipeline.
 *
 * What is stored: the research result for one website (plus the Instagram name, if given), as
 *   <DATA_DIR>/cache/<key>.json   { stamp, savedAt, result }
 * Every check-up is still its own report: payment and unlocking are never shared.
 *
 * Format changes: `stamp` is made of FORMAT_VERSION, the research engine, the content of the
 * report contract and the agent team's code, and the id of the build that is running. When any of these change, the stamp changes, old files
 * no longer match, research runs live and the file is overwritten. A stored result that no longer
 * passes the report contract is ignored the same way. Nothing has to be deleted by hand.
 *
 * CACHE=off switches it off. CACHE_HOURS (default 24) is how long a stored result is used.
 */
import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { ResearchResultSchema, type ResearchInput, type ResearchResult } from "./contract";
import { DATA_DIR } from "./store";

/** Raise this by hand to throw away every stored result. */
const FORMAT_VERSION = 1;

const CACHE_DIR = path.join(DATA_DIR, "cache");
const cacheHours = Number(process.env.CACHE_HOURS);
const MAX_AGE_MS = (Number.isFinite(cacheHours) && cacheHours > 0 ? cacheHours : 24) * 60 * 60_000;

type Stored = { stamp: string; savedAt: string; result: ResearchResult };

export function cacheEnabled(): boolean {
  return process.env.CACHE !== "off";
}

let stamp: Promise<string> | undefined;

/** Changes whenever the report format or the research code changes. Worked out once per process. */
function formatStamp(): Promise<string> {
  stamp ??= (async () => {
    const hash = createHash("sha256").update(`v${FORMAT_VERSION}|${process.env.RESEARCH_ENGINE ?? "built-in"}`);
    const root = process.cwd();
    // .next/BUILD_ID is new with every build, so every deploy starts with fresh results.
    const files = [path.join(root, "src", "lib", "contract.ts"), path.join(root, ".next", "BUILD_ID")];
    try {
      const team = path.join(root, "agent", "checkup");
      for (const name of (await fs.readdir(team)).filter((file) => file.endsWith(".py")).sort()) files.push(path.join(team, name));
    } catch {
      // No agent folder here: the contract and the version number still count.
    }
    for (const file of files) {
      try {
        hash.update(await fs.readFile(file));
      } catch {
        // A file that is not shipped does not count.
      }
    }
    return hash.digest("hex").slice(0, 16);
  })();
  return stamp;
}

function keyFor(input: ResearchInput): string | null {
  try {
    const url = new URL(input.url);
    const site = url.hostname.toLowerCase().replace(/^www\./, "") + url.pathname.replace(/\/+$/, "");
    return createHash("sha256").update(`${site}|${(input.instagram ?? "").toLowerCase()}`).digest("hex").slice(0, 32);
  } catch {
    return null;
  }
}

/** The stored result for this website, or null when there is none that is fresh and in today's format. */
export async function readCached(input: ResearchInput): Promise<ResearchResult | null> {
  const key = keyFor(input);
  if (!cacheEnabled() || !key) return null;
  try {
    const stored = JSON.parse(await fs.readFile(path.join(CACHE_DIR, `${key}.json`), "utf8")) as Stored;
    if (stored.stamp !== (await formatStamp())) return null;
    if (!(Date.now() - Date.parse(stored.savedAt) < MAX_AGE_MS)) return null;
    const parsed = ResearchResultSchema.safeParse(stored.result);
    return parsed.success ? parsed.data : null;
  } catch {
    return null; // no file, or one that cannot be read: research runs live and writes a new one
  }
}

/** Stores a finished result, replacing whatever was stored for this website before. */
export async function writeCached(input: ResearchInput, result: ResearchResult): Promise<void> {
  const key = keyFor(input);
  if (!cacheEnabled() || !key) return;
  await fs.mkdir(CACHE_DIR, { recursive: true });
  const stored: Stored = { stamp: await formatStamp(), savedAt: new Date().toISOString(), result };
  const file = path.join(CACHE_DIR, `${key}.json`);
  await fs.writeFile(`${file}.${process.pid}.tmp`, JSON.stringify(stored), "utf8");
  await fs.rename(`${file}.${process.pid}.tmp`, file);
}
