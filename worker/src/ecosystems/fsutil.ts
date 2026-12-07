import { readdir, readFile, writeFile, access } from "node:fs/promises";
import { join } from "node:path";

const SKIP = new Set(["node_modules", ".git", "target", "build", ".gradle", ".venv", "venv", "dist"]);

/** Trouve récursivement les fichiers portant un des noms donnés (modules Maven/Gradle). */
export async function findFiles(dir: string, names: string[], maxDepth = 5): Promise<string[]> {
  const out: string[] = [];
  async function walk(d: string, depth: number) {
    for (const e of await readdir(d, { withFileTypes: true })) {
      if (e.isFile() && names.includes(e.name)) out.push(join(d, e.name));
      else if (e.isDirectory() && depth < maxDepth && !SKIP.has(e.name) && !e.name.startsWith(".")) await walk(join(d, e.name), depth + 1);
    }
  }
  await walk(dir, 0);
  return out;
}

export async function exists(p: string): Promise<boolean> {
  try { await access(p); return true; } catch { return false; }
}

export const read = (p: string) => readFile(p, "utf8");
export const write = (p: string, s: string) => writeFile(p, s, "utf8");

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
