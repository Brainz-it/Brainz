import { posix } from 'node:path';

/** Normalise a repo-relative path; returns null if it is absolute or escapes the repo. */
export function normalizeRepoPath(p: string): string | null {
  if (!p || p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p)) return null;
  const n = posix.normalize(p.replace(/\\/g, '/'));
  if (n === '..' || n.startsWith('../')) return null;
  return n === '.' ? '.' : n.replace(/\/$/, '');
}

/** True if `file` equals `entry` or is inside the directory `entry`. "." covers everything. */
export function isUnder(file: string, entry: string): boolean {
  const e = normalizeRepoPath(entry);
  if (e === null) return false;
  if (e === '.') return true;
  return file === e || file.startsWith(`${e}/`);
}

/** Protected entries: "dir/" or "a/b.txt" match by path; a bare name ("pom.xml") matches at any depth. */
export function isProtected(file: string, protectedPaths: readonly string[]): boolean {
  return protectedPaths.some((p) => {
    if (!p.includes('/')) return file === p || file.endsWith(`/${p}`);
    return isUnder(file, p);
  });
}

const TEST_PATTERNS = [
  /(^|\/)(test|tests|__tests__|spec)\//,
  /\.(test|spec)\.[cm]?[jt]sx?$/,
  /Tests?\.(java|kt|cs)$/,
  /(^|\/)test_[^/]*\.py$/,
  /_test\.(py|go)$/,
];

export function isTestFile(file: string): boolean {
  return TEST_PATTERNS.some((re) => re.test(file));
}
