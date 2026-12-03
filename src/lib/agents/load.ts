/**
 * Reads an agent's knowledge.md and skills/<name>.md from its folder. Owner: pipeline.
 * Server-side only. The files must be on the server's disk next to the code (src/agents/).
 */
import { existsSync, readdirSync, readFileSync } from "fs";
import path from "path";

const AGENTS_DIR = path.join(process.cwd(), "src", "agents");
const NAME = /^[a-z0-9][a-z0-9-]*$/;

// Cached in production. In development the files are re-read, so edits show up without a restart.
const cache = new Map<string, string | null>();

function read(file: string): string | null {
  const useCache = process.env.NODE_ENV === "production";
  if (useCache && cache.has(file)) return cache.get(file) ?? null;
  let text: string | null = null;
  try {
    text = readFileSync(file, "utf8").trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (useCache) cache.set(file, text);
  return text;
}

function folder(agentId: string): string {
  if (!NAME.test(agentId)) throw new Error(`Invalid agent id "${agentId}".`);
  return path.join(AGENTS_DIR, agentId);
}

/** Text of src/agents/<id>/knowledge.md, or "" if the agent has none. */
export function loadKnowledge(agentId: string): string {
  return read(path.join(folder(agentId), "knowledge.md")) ?? "";
}

/** Text of src/agents/<id>/skills/<name>.md. Throws, naming the file, if it is missing. */
export function loadSkill(agentId: string, name: string): string {
  if (!NAME.test(name)) throw new Error(`Invalid skill name "${name}".`);
  const text = read(path.join(folder(agentId), "skills", `${name}.md`));
  if (text === null) throw new Error(`Agent "${agentId}" has no skill file src/agents/${agentId}/skills/${name}.md`);
  return text;
}

/** Names of the skills in src/agents/<id>/skills/. */
export function listSkills(agentId: string): string[] {
  const dir = path.join(folder(agentId), "skills");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.slice(0, -3))
    .sort();
}
