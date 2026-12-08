import { createHash, sign, verify, type KeyObject } from 'node:crypto';

export interface LedgerEntry {
  seq: number;
  at: string;
  type: string;
  actor: string;
  payload: unknown;
  prevHash: string;
  hash: string;
}

/** Signed statement of the chain's length and head, stored outside the database (and timestamped). */
export interface LedgerAnchor {
  length: number;
  head: string;
  signature: string;
}

const GENESIS = '0'.repeat(64);

export function canonical(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
    .join(',')}}`;
}

export function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function hashEntry(e: Omit<LedgerEntry, 'hash'>): string {
  return sha256(canonical(e));
}

function anchorMessage(length: number, head: string): Buffer {
  return Buffer.from(`brainz-forge-ledger:v1:${length}:${head}`);
}

/** Append-only, hash-chained audit log. Entries are only readable as copies. */
export class Ledger {
  #entries: LedgerEntry[] = [];
  #now: () => Date;

  constructor(now: () => Date = () => new Date()) {
    this.#now = now;
  }

  append(type: string, actor: string, payload: unknown): LedgerEntry {
    const prev = this.#entries.at(-1);
    const base = {
      seq: this.#entries.length,
      at: this.#now().toISOString(),
      type,
      actor,
      payload: structuredClone(payload),
      prevHash: prev ? prev.hash : GENESIS,
    };
    const entry = { ...base, hash: hashEntry(base) };
    this.#entries.push(entry);
    return structuredClone(entry);
  }

  entries(): LedgerEntry[] {
    return structuredClone(this.#entries);
  }

  /** Sign the current head (Ed25519). The anchor is meant to be timestamped and kept outside the DB. */
  seal(privateKey: KeyObject): LedgerAnchor {
    const head = this.#entries.at(-1)?.hash ?? GENESIS;
    const length = this.#entries.length;
    return { length, head, signature: sign(null, anchorMessage(length, head), privateKey).toString('base64') };
  }

  /**
   * Check the chain. With an anchor and its public key, also detects truncation and full rewrites.
   */
  static verify(
    entries: readonly LedgerEntry[],
    anchor?: LedgerAnchor,
    publicKey?: KeyObject,
  ): { ok: boolean; brokenAt?: number; reason?: string } {
    let prevHash = GENESIS;
    for (const [i, e] of entries.entries()) {
      const { hash, ...base } = e;
      if (e.seq !== i || e.prevHash !== prevHash || hashEntry(base) !== hash) {
        return { ok: false, brokenAt: i, reason: 'chain' };
      }
      prevHash = hash;
    }
    if (anchor) {
      if (!publicKey) return { ok: false, reason: 'missing public key' };
      const okSig = verify(null, anchorMessage(anchor.length, anchor.head), publicKey, Buffer.from(anchor.signature, 'base64'));
      if (!okSig) return { ok: false, reason: 'bad anchor signature' };
      if (entries.length !== anchor.length) return { ok: false, reason: 'length mismatch' };
      if (prevHash !== anchor.head) return { ok: false, reason: 'head mismatch' };
    }
    return { ok: true };
  }
}
