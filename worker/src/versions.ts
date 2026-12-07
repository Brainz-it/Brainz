/**
 * Comparaison de versions tolérante, commune à Maven, npm (semver) et PyPI (PEP 440).
 * Suffisante pour choisir la plus petite version corrigée ; pas un remplaçant exhaustif
 * de ComparableVersion (Maven) ou packaging.version (Python).
 */
const QUALIFIER_RANK: Record<string, number> = {
  alpha: -5, a: -5, beta: -4, b: -4, milestone: -3, m: -3, rc: -2, cr: -2, c: -2, pre: -2, preview: -2,
  snapshot: -1, dev: -6, "": 0, final: 0, ga: 0, release: 0, sp: 1, post: 1,
};

type Token = number | string;

/** Qualificatif inconnu (ex. Guava "32.0.0-jre") : traité comme une version finale, départagé lexicalement. */
function rank(q: string): number {
  return QUALIFIER_RANK[q] ?? 0;
}

function tokenize(v: string): Token[] {
  const clean = v.trim().replace(/^v/i, "").split("+")[0]!.toLowerCase();
  const out: Token[] = [];
  for (const part of clean.split(/[.\-_]/)) {
    for (const m of part.matchAll(/(\d+)|([a-z]+)/g)) out.push(m[1] !== undefined ? Number(m[1]) : m[2]!);
  }
  return out;
}

function cmpToken(a: Token | undefined, b: Token | undefined): number {
  if (a === undefined && b === undefined) return 0;
  // Absence : "1.0" == "1.0.0", mais "1.0" > "1.0-rc1" et "1.0" < "1.0.1"
  if (a === undefined) return typeof b === "number" ? Math.sign(0 - b) : Math.sign(0 - rank(b!));
  if (b === undefined) return -cmpToken(b, a);
  if (typeof a === "number" && typeof b === "number") return Math.sign(a - b);
  if (typeof a === "number") return 1; // 1.0.1 > 1.0.rc
  if (typeof b === "number") return -1;
  const c = Math.sign(rank(a) - rank(b));
  return c !== 0 ? c : a < b ? -1 : a > b ? 1 : 0;
}

export function compareVersions(a: string, b: string): number {
  const ta = tokenize(a), tb = tokenize(b);
  for (let i = 0; i < Math.max(ta.length, tb.length); i++) {
    const c = cmpToken(ta[i], tb[i]);
    if (c !== 0) return c;
  }
  return 0;
}

export function isPrerelease(v: string): boolean {
  return tokenize(v).some((t) => typeof t === "string" && rank(t) < 0);
}

function major(v: string): number | undefined {
  const t = tokenize(v)[0];
  return typeof t === "number" ? t : undefined;
}

/**
 * Choisit la plus petite version corrigée strictement supérieure à la version installée,
 * en préférant rester sur la même version majeure (moins de risque de rupture).
 * Les pré-versions sont ignorées.
 */
export function pickTargetVersion(installed: string, fixed: string[]): { version: string; majorBump: boolean } | undefined {
  const candidates = [...new Set(fixed)]
    .filter((f) => !isPrerelease(f) && compareVersions(f, installed) > 0)
    .sort(compareVersions);
  if (candidates.length === 0) return undefined;
  const sameMajor = candidates.find((c) => major(c) === major(installed));
  const version = sameMajor ?? candidates[0]!;
  return { version, majorBump: major(version) !== major(installed) };
}

/** Plusieurs CVE sur un même paquet : il faut une version qui les corrige toutes => la plus grande des cibles. */
export function maxVersion(versions: string[]): string | undefined {
  return [...versions].sort(compareVersions).at(-1);
}
