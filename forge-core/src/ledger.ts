import { createHash } from 'node:crypto';

export interface LedgerEntry {
  seq: number;
  at: string;
  type: string;
  actor: string;
  payload: unknown;
  prevHash: string;
  hash: string;
}

const GENESIS = '0'.repeat(64);

function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
    .join(',')}}`;
}

function hashEntry(e: Omit<LedgerEntry, 'hash'>): string {
  return createHash('sha256').update(canonical(e)).digest('hex');
}

/** Append-only, hash-chained audit log. Any edit to a past entry breaks verify(). */
export class Ledger {
  private entries: LedgerEntry[] = [];
  private now: () => Date;

  constructor(now: () => Date = () => new Date()) {
    this.now = now;
  }

  append(type: string, actor: string, payload: unknown): LedgerEntry {
    const prev = this.entries.at(-1);
    const base = {
      seq: this.entries.length,
      at: this.now().toISOString(),
      type,
      actor,
      payload,
      prevHash: prev ? prev.hash : GENESIS,
    };
    const entry = { ...base, hash: hashEntry(base) };
    this.entries.push(entry);
    return entry;
  }

  all(): readonly LedgerEntry[] {
    return this.entries;
  }

  static verify(entries: readonly LedgerEntry[]): { ok: boolean; brokenAt?: number } {
    let prevHash = GENESIS;
    for (const [i, e] of entries.entries()) {
      const { hash, ...base } = e;
      if (e.seq !== i || e.prevHash !== prevHash || hashEntry(base) !== hash) {
        return { ok: false, brokenAt: i };
      }
      prevHash = hash;
    }
    return { ok: true };
  }
}
