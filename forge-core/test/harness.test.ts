import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GovernanceError, Ledger, Run, diffScopeGate, noSecretsGate } from '../src/index.ts';
import type { Actor, Policy } from '../src/index.ts';

const po: Actor = { id: 'alice', role: 'product_owner' };
const archi: Actor = { id: 'bob', role: 'architect' };
const lead: Actor = { id: 'carol', role: 'tech_lead' };
const agent: Actor = { id: 'agent', role: 'agent' };

const policy = (over: Partial<Policy> = {}): Policy => ({
  approvals: { INTENT: ['product_owner'], SPEC: ['architect'], PLAN: ['tech_lead'], REVIEW: ['tech_lead'] },
  gates: [diffScopeGate, noSecretsGate],
  maxRepairAttempts: 1,
  allowedModels: ['m'],
  separationOfDuties: true,
  ...over,
});

function toExecute(p = policy()) {
  const run = new Run('r1', p);
  run.attach(po, { type: 'intent', content: 'x' });
  run.approve(po);
  run.transition('SPEC', po);
  run.attach(agent, { type: 'spec', content: 's' });
  run.approve(archi);
  run.transition('PLAN', archi);
  run.attach(agent, { type: 'plan', content: 'p' }, { allowedPaths: ['src/auth'] });
  run.approve(lead);
  run.transition('EXECUTE', lead);
  return run;
}

test('happy path delivers with a valid ledger', async () => {
  const run = toExecute();
  run.attach(agent, { type: 'diff', content: 'ok', files: ['src/auth/a.ts'] });
  run.transition('VERIFY', agent);
  assert.ok((await run.verify()).every((g) => g.passed));
  run.transition('REVIEW', agent);
  run.approve(lead);
  run.transition('DELIVERED', lead);
  assert.equal(run.state, 'DELIVERED');
  assert.deepEqual(Ledger.verify(run.ledger.all()), { ok: true });
});

test('cannot leave a state without the required approval', () => {
  const run = new Run('r', policy());
  run.attach(po, { type: 'intent', content: 'x' });
  assert.throws(() => run.transition('SPEC', po), /missing approvals/);
});

test('wrong role and agents cannot approve', () => {
  const run = new Run('r', policy({ approvals: { INTENT: ['product_owner', 'agent'] } }));
  assert.throws(() => run.approve(archi), GovernanceError);
  assert.throws(() => run.approve(agent), /agents cannot approve/);
});

test('illegal transitions and missing artefacts are refused', () => {
  const run = new Run('r', policy());
  assert.throws(() => run.transition('EXECUTE', po), /illegal transition/);
  run.approve(po);
  assert.throws(() => run.transition('SPEC', po), /missing artefact "intent"/);
});

test('out-of-scope diff fails gates and blocks REVIEW; repair budget is enforced', async () => {
  const run = toExecute();
  run.attach(agent, { type: 'diff', content: 'x', files: ['src/billing/b.ts'] });
  run.transition('VERIFY', agent);
  const res = await run.verify();
  assert.equal(res.find((r) => r.gate === 'diff-scope')?.passed, false);
  assert.throws(() => run.transition('REVIEW', agent), /gates have not all passed/);
  run.transition('REPAIR', agent);
  run.transition('VERIFY', agent);
  assert.throws(() => run.transition('REVIEW', agent), /gates have not all passed/);
  await run.verify();
  assert.throws(() => run.transition('REPAIR', agent), /repair budget exhausted/);
  run.transition('REJECTED', lead);
  assert.equal(run.state, 'REJECTED');
});

test('secrets in diff are caught', async () => {
  const run = toExecute();
  run.attach(agent, { type: 'diff', content: 'key=AKIAABCDEFGHIJKLMNOP', files: ['src/auth/a.ts'] });
  run.transition('VERIFY', agent);
  const res = await run.verify();
  assert.equal(res.find((r) => r.gate === 'no-secrets')?.passed, false);
});

test('separation of duties: intent author cannot approve delivery', async () => {
  const run = toExecute(policy({ approvals: { INTENT: ['product_owner'], SPEC: ['architect'], PLAN: ['tech_lead'], REVIEW: ['product_owner'] } }));
  run.attach(agent, { type: 'diff', content: 'ok', files: ['src/auth/a.ts'] });
  run.transition('VERIFY', agent);
  await run.verify();
  run.transition('REVIEW', agent);
  assert.throws(() => run.approve(po), /separation of duties/);
});

test('tampering with any ledger entry is detected', () => {
  const run = toExecute();
  const entries = run.ledger.all().map((e) => ({ ...e }));
  assert.equal(Ledger.verify(entries).ok, true);
  (entries[3] as { actor: string }).actor = 'mallory';
  assert.deepEqual(Ledger.verify(entries), { ok: false, brokenAt: 3 });
});
