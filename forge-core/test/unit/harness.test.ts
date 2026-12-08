import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GovernanceError, Ledger, Run } from '../../src/index.ts';
import { agent, brownfieldToExecute, diff, dir, greenfieldToExecute, human, policy, system } from '../helpers.ts';

test('greenfield happy path: delivered with 3 signers and a valid ledger', async () => {
  const run = greenfieldToExecute();
  run.attach(system, diff(['package.json', 'src/app.ts']));
  run.transition('VERIFY', system);
  assert.ok((await run.verify()).every((g) => g.passed));
  run.transition('REVIEW', system);
  run.approve('carol', 'tech_lead');
  run.transition('DELIVERED', system);
  assert.equal(run.state, 'DELIVERED');
  assert.deepEqual(Ledger.verify(run.audit()), { ok: true });
});

test('brownfield happy path: starts at CONTEXT, needs tech lead and security at review', async () => {
  const run = brownfieldToExecute();
  run.attach(system, diff(['src/auth/login.ts', 'src/auth/login.test.ts']));
  run.transition('VERIFY', system);
  await run.verify();
  run.transition('REVIEW', system);
  run.approve('carol', 'tech_lead');
  assert.throws(() => run.transition('DELIVERED', system), /missing approvals.*security/);
  run.approve('dan', 'security');
  run.transition('DELIVERED', system);
  assert.equal(run.state, 'DELIVERED');
  assert.equal((run.audit()[0]?.payload as { mode: string }).mode, 'brownfield');
});

test('brownfield: no intent before the living spec is attached and signed', () => {
  const run = new Run('b', policy('brownfield'), { mode: 'brownfield', directory: dir });
  assert.equal(run.state, 'CONTEXT');
  assert.throws(() => run.approve('bob', 'architect'), /nothing to sign/);
  assert.throws(() => run.transition('INTENT', system), /missing artefact "context"/);
  run.attach(agent, { type: 'context', content: 'spec' });
  assert.throws(() => run.transition('INTENT', system), /missing approvals/);
  run.approve('bob', 'architect');
  run.transition('INTENT', system);
});

test('illegal transitions are refused', () => {
  const run = new Run('g', policy('greenfield'), { mode: 'greenfield', directory: dir });
  assert.throws(() => run.transition('EXECUTE', system), /illegal transition/);
  assert.throws(() => run.transition('DELIVERED', system), /illegal transition/);
});

test('repair loop then escalation, extra attempt granted by the tech lead with a reason', async () => {
  const run = brownfieldToExecute();
  const bad = diff(['src/billing/x.ts']);
  run.attach(system, bad);
  run.transition('VERIFY', system);
  await run.verify();
  assert.throws(() => run.transition('ESCALATED', system), /not exhausted/);
  for (let i = 0; i < 2; i++) {
    run.transition('REPAIR', system);
    assert.throws(() => run.transition('VERIFY', system), /no new diff/);
    run.attach(system, diff(['src/billing/x.ts'], `+try ${i}`));
    run.transition('VERIFY', system);
    await run.verify();
  }
  assert.throws(() => run.transition('REPAIR', system), /budget exhausted/);
  run.transition('ESCALATED', system);
  assert.throws(() => run.transition('REPAIR', human('carol')), /reason/);
  run.transition('REPAIR', human('carol'), 'one more try on the auth module only');
  run.attach(system, diff(['src/auth/a.ts', 'src/auth/a.test.ts']));
  run.transition('VERIFY', system);
  assert.ok((await run.verify()).every((g) => g.passed));
  run.transition('REVIEW', system);
});

test('revision: back to PLAN drops later signatures and resets the repair budget', async () => {
  const run = brownfieldToExecute();
  run.attach(system, diff(['src/auth/a.ts', 'src/auth/a.test.ts']));
  run.transition('VERIFY', system);
  await run.verify();
  run.transition('REVIEW', system);
  run.approve('carol', 'tech_lead');
  run.transition('PLAN', human('carol'), 'scope must include the session service');
  assert.equal(run.state, 'PLAN');
  assert.throws(() => run.transition('EXECUTE', system), /missing approvals to leave PLAN/);
  run.attach(agent, { type: 'plan', content: 'v2' }, { allowedPaths: ['src/auth', 'src/session'] });
  run.approve('carol', 'tech_lead');
  run.transition('EXECUTE', system);
});

test('abort from any active state, by tech lead or admin only, with a reason', () => {
  const run = brownfieldToExecute();
  assert.throws(() => run.transition('ABORTED', human('alice'), 'stop'), /needs one of/);
  assert.throws(() => run.transition('ABORTED', human('carol')), /reason/);
  run.transition('ABORTED', human('erin'), 'emergency freeze');
  assert.equal(run.state, 'ABORTED');
  assert.throws(() => run.attach(system, diff(['src/auth/a.ts'])), /closed/);
});

test('reject needs a signer role of the current gate and a reason', () => {
  const run = new Run('g', policy('greenfield'), { mode: 'greenfield', directory: dir });
  assert.throws(() => run.transition('REJECTED', human('bob'), 'nope'), /needs one of/);
  run.transition('REJECTED', human('alice'), 'not a priority');
  assert.equal(run.state, 'REJECTED');
});

test('model allowlist is enforced and every call is logged', () => {
  const run = greenfieldToExecute();
  run.recordModelCall(agent, 'claude-sonnet-5-5', { inputTokens: 10, outputTokens: 5 });
  assert.throws(() => run.recordModelCall(agent, 'some-other-model', { inputTokens: 1, outputTokens: 1 }), GovernanceError);
  const types = run.audit().map((e) => e.type);
  assert.ok(types.includes('model.call') && types.includes('model.refused'));
});

test('minimum distinct signers is enforced at delivery', async () => {
  const run = greenfieldToExecute(policy('greenfield', { minDistinctSigners: 4 }));
  run.attach(system, diff(['src/app.ts']));
  run.transition('VERIFY', system);
  await run.verify();
  run.transition('REVIEW', system);
  run.approve('carol', 'tech_lead');
  assert.throws(() => run.transition('DELIVERED', system), /3 distinct signer\(s\), the policy requires 4/);
});
