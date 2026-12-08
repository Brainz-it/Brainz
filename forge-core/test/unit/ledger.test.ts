import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { Ledger, canonical } from '../../src/index.ts';

test('canonical JSON is key-order independent', () => {
  assert.equal(canonical({ b: 1, a: [1, { d: 2, c: 3 }] }), canonical({ a: [1, { c: 3, d: 2 }], b: 1 }));
});

test('chain verifies, and any edit breaks it at the edited entry', () => {
  const l = new Ledger(() => new Date('2027-01-04T09:00:00Z'));
  l.append('a', 'system', { n: 1 });
  l.append('b', 'human:bob', { n: 2 });
  l.append('c', 'system', { n: 3 });
  const e = l.entries();
  assert.deepEqual(Ledger.verify(e), { ok: true });
  (e[1] as { payload: unknown }).payload = { n: 99 };
  assert.deepEqual(Ledger.verify(e), { ok: false, brokenAt: 1, reason: 'chain' });
});

test('payloads are copied at append time', () => {
  const l = new Ledger();
  const p = { files: ['a'] };
  l.append('x', 'system', p);
  p.files.push('b');
  assert.deepEqual((l.entries()[0]?.payload as { files: string[] }).files, ['a']);
});

test('anchor: wrong key or appended entries are detected', () => {
  const k1 = generateKeyPairSync('ed25519');
  const k2 = generateKeyPairSync('ed25519');
  const l = new Ledger();
  l.append('a', 'system', {});
  const anchor = l.seal(k1.privateKey);
  assert.equal(Ledger.verify(l.entries(), anchor, k2.publicKey).reason, 'bad anchor signature');
  l.append('b', 'system', {});
  assert.equal(Ledger.verify(l.entries(), anchor, k1.publicKey).reason, 'length mismatch');
  assert.equal(Ledger.verify(l.entries(), anchor).reason, 'missing public key');
});
