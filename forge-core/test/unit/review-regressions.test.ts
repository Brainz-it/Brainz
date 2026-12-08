/**
 * One test per bypass reproduced by the independent review of v0.1 (B1, B2, B3, I1, I2, I3).
 * Each of these used to succeed; each must now be refused.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { Ledger, Run, diffScopeGate, noSecretsGate, characterizationGate } from '../../src/index.ts';
import type { RunContext } from '../../src/index.ts';
import { agent, brownfieldToExecute, diff, dir, human, policy, system } from '../helpers.ts';

test('B1: replacing the plan after signature invalidates the signature', () => {
  const run = new Run('b', policy('greenfield'), { mode: 'greenfield', directory: dir });
  run.attach(human('alice'), { type: 'intent', content: 'x' });
  run.approve('alice', 'product_owner');
  run.transition('SPEC', system);
  run.attach(agent, { type: 'spec', content: 's' });
  run.approve('bob', 'architect');
  run.transition('PLAN', system);
  run.attach(agent, { type: 'plan', content: 'p' }, { allowedPaths: ['src/auth'] });
  run.approve('carol', 'tech_lead');
  run.attach(agent, { type: 'plan', content: 'p2' }, { allowedPaths: ['.'] });
  assert.throws(() => run.transition('EXECUTE', system), /missing approvals to leave PLAN: tech_lead/);
});

test('B1: a diff cannot be replaced after verification or during review', async () => {
  const run = brownfieldToExecute();
  run.attach(system, diff(['src/auth/a.ts', 'src/auth/a.test.ts']));
  run.transition('VERIFY', system);
  await run.verify();
  assert.throws(() => run.attach(system, diff(['src/billing/x.ts'], '+AKIAABCDEFGHIJKLMNOP')), /cannot be attached in VERIFY/);
  run.transition('REVIEW', system);
  assert.throws(() => run.attach(system, diff(['src/billing/x.ts'])), /cannot be attached in REVIEW/);
});

test('B1: an agent cannot supply the diff; only the sandbox (system) can', () => {
  const run = brownfieldToExecute();
  assert.throws(() => run.attach(agent, diff(['src/auth/a.ts'])), /must come from system/);
});

test('B1: nothing can be signed before its artefact exists', () => {
  const run = new Run('g', policy('greenfield'), { mode: 'greenfield', directory: dir });
  assert.throws(() => run.approve('alice', 'product_owner'), /nothing to sign/);
});

test('B2: roles come from the directory, not from the caller', () => {
  const run = new Run('g', policy('greenfield'), { mode: 'greenfield', directory: dir });
  run.attach(human('alice'), { type: 'intent', content: 'x' });
  assert.throws(() => run.approve('bob', 'product_owner'), /does not hold the role/);
  assert.throws(() => run.approve('mallory', 'product_owner'), /not a member/);
});

test('B2: one person holding every role cannot deliver a brownfield run alone', async () => {
  const run = new Run('b', policy('brownfield'), { mode: 'brownfield', directory: dir });
  run.attach(agent, { type: 'context', content: 'c' });
  run.approve('max', 'architect');
  run.transition('INTENT', system);
  run.attach(human('max'), { type: 'intent', content: 'i' });
  run.approve('max', 'product_owner');
  run.transition('SPEC', system);
  run.attach(agent, { type: 'spec', content: 's' });
  run.approve('max', 'architect');
  assert.throws(() => run.approve('max', 'tech_lead'), /already signed SPEC in another role/);
  run.approve('carol', 'tech_lead');
  run.transition('PLAN', system);
  run.attach(agent, { type: 'plan', content: 'p' }, { allowedPaths: ['src/auth'] });
  run.approve('carol', 'tech_lead');
  run.transition('EXECUTE', system);
  run.attach(system, diff(['src/auth/a.ts', 'src/auth/a.test.ts']));
  run.transition('VERIFY', system);
  await run.verify();
  run.transition('REVIEW', system);
  run.approve('carol', 'tech_lead');
  assert.throws(() => run.approve('max', 'security'), /separation of duties/);
  run.approve('dan', 'security');
  run.transition('DELIVERED', system);
  assert.equal(run.state, 'DELIVERED');
});

test('B2: separation of duties is based on who signed the intent, not who attached it', async () => {
  const run = brownfieldToExecute(policy('brownfield', { approvals: { ...policy('brownfield').approvals, REVIEW: ['product_owner', 'security'] } }));
  run.attach(system, diff(['src/auth/a.ts', 'src/auth/a.test.ts']));
  run.transition('VERIFY', system);
  await run.verify();
  run.transition('REVIEW', system);
  assert.throws(() => run.approve('alice', 'product_owner'), /separation of duties/);
});

test('B3: agents cannot change the state of a run', () => {
  const run = brownfieldToExecute();
  assert.throws(() => run.transition('ABORTED', agent, 'I give up'), /agents cannot change the state/);
  assert.throws(() => run.transition('VERIFY', agent), /agents cannot change the state/);
});

test('B3: humans cannot perform platform-only transitions', () => {
  const run = brownfieldToExecute();
  run.attach(system, diff(['src/auth/a.ts']));
  assert.throws(() => run.transition('VERIFY', human('carol')), /platform only/);
});

test('B3: a run can be aborted during execution', () => {
  const run = brownfieldToExecute();
  run.transition('ABORTED', human('carol'), 'agent is looping');
  assert.equal(run.state, 'ABORTED');
});

test('I1: truncating or rewriting the ledger is detected with the signed anchor', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const run = brownfieldToExecute();
  const anchor = run.seal(privateKey);
  const entries = run.audit();
  assert.deepEqual(Ledger.verify(entries, anchor, publicKey), { ok: true });
  assert.equal(Ledger.verify(entries.slice(0, -2), anchor, publicKey).reason, 'length mismatch');
  const forged = new Ledger();
  for (const e of entries) forged.append(e.type, e.actor === 'human:carol' ? 'human:mallory' : e.actor, e.payload);
  assert.equal(Ledger.verify(forged.entries()).ok, true, 'a recomputed chain is self-consistent...');
  assert.notEqual(Ledger.verify(forged.entries(), anchor, publicKey).ok, true, '...but not with the anchor');
});

test('I1: ledger entries are copies; editing them changes nothing', () => {
  const run = brownfieldToExecute();
  const copy = run.audit();
  (copy[0] as { actor: string }).actor = 'mallory';
  assert.equal(run.audit()[0]?.actor, 'system');
  assert.equal(Ledger.verify(copy).ok, false);
});

test('I2: the policy is frozen at run creation', () => {
  const p = policy('greenfield');
  const run = new Run('g', p, { mode: 'greenfield', directory: dir });
  p.approvals.INTENT = [];
  p.maxRepairAttempts = 99;
  run.attach(human('alice'), { type: 'intent', content: 'x' });
  assert.throws(() => run.transition('SPEC', system), /missing approvals to leave INTENT/);
});

test('I3: paths escaping the plan with ".." are out of scope', () => {
  const ctx: RunContext = {
    runId: 'x', mode: 'brownfield', allowedPaths: ['src/auth'], protectedPaths: [],
    artefacts: { diff: { type: 'diff', content: '', files: ['src/auth/../billing/x.ts'] } },
  };
  assert.equal(diffScopeGate.run(ctx) instanceof Promise, false);
  assert.equal((diffScopeGate.run(ctx) as { passed: boolean }).passed, false);
});

test('I3: plans cannot include protected or invalid paths, nor the whole repo in brownfield', () => {
  const run = new Run('b', policy('brownfield'), { mode: 'brownfield', directory: dir });
  run.attach(agent, { type: 'context', content: 'c' });
  run.approve('bob', 'architect');
  run.transition('INTENT', system);
  run.attach(human('alice'), { type: 'intent', content: 'i' });
  run.approve('alice', 'product_owner');
  run.transition('SPEC', system);
  run.attach(agent, { type: 'spec', content: 's' });
  run.approve('bob', 'architect');
  run.approve('carol', 'tech_lead');
  run.transition('PLAN', system);
  for (const bad of [['.github/workflows'], ['../outside'], ['/etc'], ['.'], ['src/CLAUDE.md']]) {
    assert.throws(() => run.attach(agent, { type: 'plan', content: 'p' }, { allowedPaths: bad }), /protected path|invalid path/);
  }
});

test('I3: Java tests are recognised by the characterization gate', () => {
  const gate = characterizationGate(() => []);
  const ctx = (files: string[]): RunContext => ({
    runId: 'x', mode: 'brownfield', allowedPaths: ['src'], protectedPaths: [],
    artefacts: { diff: { type: 'diff', content: '', files } },
  });
  const ok = gate.run(ctx(['src/main/java/auth/Login.java', 'src/test/java/auth/LoginControllerTest.java'])) as { passed: boolean };
  assert.equal(ok.passed, true);
  const ko = gate.run(ctx(['src/main/java/auth/Login.java'])) as { passed: boolean };
  assert.equal(ko.passed, false);
});

test('I3: the secret scanner has no false positive on ordinary identifiers', () => {
  const ctx = (content: string): RunContext => ({
    runId: 'x', mode: 'brownfield', allowedPaths: ['.'], protectedPaths: [],
    artefacts: { diff: { type: 'diff', content, files: ['a.ts'] } },
  });
  assert.equal((noSecretsGate.run(ctx('const name = "task-management-service-impl";')) as { passed: boolean }).passed, true);
  assert.equal((noSecretsGate.run(ctx('key = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz012345"')) as { passed: boolean }).passed, false);
});
