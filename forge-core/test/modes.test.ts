import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ledger, Run, characterizationGate, defaultPolicy } from '../src/index.ts';
import type { Actor } from '../src/index.ts';

const po: Actor = { id: 'alice', role: 'product_owner' };
const archi: Actor = { id: 'bob', role: 'architect' };
const lead: Actor = { id: 'carol', role: 'tech_lead' };
const sec: Actor = { id: 'dan', role: 'security' };
const agent: Actor = { id: 'agent', role: 'agent' };

test('greenfield: starts at INTENT and may write anywhere in the new repo', async () => {
  const run = new Run('g1', defaultPolicy('greenfield'), { mode: 'greenfield' });
  assert.equal(run.state, 'INTENT');
  run.attach(po, { type: 'intent', content: 'Build a booking app' });
  run.approve(po);
  run.transition('SPEC', po);
  run.attach(agent, { type: 'spec', content: 'Stack: golden-path template "web-ts"' });
  run.approve(archi);
  run.transition('PLAN', archi);
  run.attach(agent, { type: 'plan', content: 'scaffold + 3 features' }, { allowedPaths: ['.'] });
  run.approve(lead);
  run.transition('EXECUTE', lead);
  run.attach(agent, { type: 'diff', content: 'x', files: ['package.json', 'src/app.ts', 'infra/main.tf'] });
  run.transition('VERIFY', agent);
  assert.ok((await run.verify()).every((g) => g.passed));
  run.transition('REVIEW', agent);
  run.approve(lead);
  run.transition('DELIVERED', lead);
  assert.equal(run.state, 'DELIVERED');
});

test('brownfield: no intent accepted before the living spec is attached and validated', () => {
  const run = new Run('b1', defaultPolicy('brownfield'), { mode: 'brownfield' });
  assert.equal(run.state, 'CONTEXT');
  run.approve(archi);
  assert.throws(() => run.transition('INTENT', archi), /missing artefact "context"/);
  run.attach(agent, { type: 'context', content: '# Living spec of legacy app' });
  run.transition('INTENT', archi);
  assert.equal(run.state, 'INTENT');
});

test('brownfield: change spec needs architect AND tech lead; delivery needs security', async () => {
  const covered = ['src/auth/login.ts'];
  const run = new Run('b2', defaultPolicy('brownfield', [characterizationGate(() => covered)]), {
    mode: 'brownfield',
  });
  run.attach(agent, { type: 'context', content: 'spec' });
  run.approve(archi);
  run.transition('INTENT', archi);
  run.attach(po, { type: 'intent', content: 'Fix CVE in login' });
  run.approve(po);
  run.transition('SPEC', po);
  run.attach(agent, { type: 'spec', content: 'impact: auth module only' });
  run.approve(archi);
  assert.throws(() => run.transition('PLAN', archi), /missing approvals.*tech_lead/);
  run.approve(lead);
  run.transition('PLAN', lead);
  run.attach(agent, { type: 'plan', content: 'patch login' }, { allowedPaths: ['src/auth'] });
  run.approve(lead);
  run.transition('EXECUTE', lead);

  // touches an uncovered legacy file -> characterization gate fails
  run.attach(agent, { type: 'diff', content: 'x', files: ['src/auth/login.ts', 'src/auth/session.ts'] });
  run.transition('VERIFY', agent);
  const r1 = await run.verify();
  assert.equal(r1.find((g) => g.gate === 'characterization')?.passed, false);
  run.transition('REPAIR', agent);

  // repair adds a characterization test first
  run.attach(agent, {
    type: 'diff',
    content: 'x',
    files: ['src/auth/login.ts', 'src/auth/session.ts', 'src/auth/session.test.ts'],
  });
  covered.push('src/auth/session.ts');
  run.transition('VERIFY', agent);
  assert.ok((await run.verify()).every((g) => g.passed));
  run.transition('REVIEW', agent);
  run.approve(lead);
  assert.throws(() => run.transition('DELIVERED', lead), /missing approvals.*security/);
  run.approve(sec);
  run.transition('DELIVERED', sec);
  assert.deepEqual(Ledger.verify(run.ledger.all()), { ok: true });
  assert.equal((run.ledger.all()[0].payload as { mode: string }).mode, 'brownfield');
});
