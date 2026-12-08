/**
 * Integration: the governed lifecycle on a real git repository. A scripted "agent" edits files,
 * the sandbox computes the real diff with git, and the gates run real commands (node --test).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { Ledger, Run, characterizationGate, commandGate, computeDiff, defaultPolicy, runCommand } from '../../src/index.ts';
import { agent, dir, human, system } from '../helpers.ts';
import { LOGIN_FIXED, LOGIN_TEST_FIXED, makeRepo, type TempRepo } from './repo.ts';

function setup(repo: TempRepo): Run {
  const unitTests = commandGate('unit-tests', () => runCommand('node', ['--test', 'test/**/*.test.js'], { cwd: repo.dir, timeoutMs: 60000 }));
  const covered = characterizationGate(() => ['src/auth/login.js']);
  const run = new Run('it', defaultPolicy('brownfield', [covered, unitTests]), { mode: 'brownfield', directory: dir });
  run.attach(agent, { type: 'context', content: 'modules: auth, billing; login.js covered by test/auth' });
  run.approve('bob', 'architect');
  run.transition('INTENT', human('bob'));
  run.attach(human('alice'), { type: 'intent', content: 'Fix CVE-2026-1234 in login without changing its API' });
  run.approve('alice', 'product_owner');
  run.transition('SPEC', human('alice'));
  run.attach(agent, { type: 'spec', content: 'impact: src/auth/login.js, test/auth' });
  run.approve('bob', 'architect');
  run.approve('carol', 'tech_lead');
  run.transition('PLAN', system);
  run.attach(agent, { type: 'plan', content: 'fix login, add regression test' }, { allowedPaths: ['src/auth', 'test/auth'] });
  run.approve('carol', 'tech_lead');
  run.transition('EXECUTE', human('carol'));
  return run;
}

async function verifyWorkspace(run: Run, repo: TempRepo) {
  run.attach(system, computeDiff(repo.dir, repo.base));
  run.transition('VERIFY', system);
  return run.verify();
}

const failed = (r: { gate: string; passed: boolean }[]) => r.filter((g) => !g.passed).map((g) => g.gate);

test('happy path: real fix, real tests, delivered with a verifiable sealed ledger', async () => {
  const repo = makeRepo();
  try {
    const run = setup(repo);
    repo.write('src/auth/login.js', LOGIN_FIXED);
    repo.write('test/auth/login.test.js', LOGIN_TEST_FIXED);
    const results = await verifyWorkspace(run, repo);
    assert.deepEqual(failed(results), []);
    run.transition('REVIEW', system);
    run.approve('carol', 'tech_lead');
    run.approve('dan', 'security');
    run.transition('DELIVERED', system);
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    const anchor = run.seal(privateKey);
    assert.deepEqual(Ledger.verify(run.audit(), anchor, publicKey), { ok: true });
    const attached = run.audit().find((e) => e.type === 'artefact.attached' && (e.payload as { type: string }).type === 'diff');
    assert.deepEqual((attached?.payload as { files: string[] }).files.sort(), ['src/auth/login.js', 'test/auth/login.test.js']);
  } finally {
    repo.cleanup();
  }
});

test('the real diff catches a file the agent touched outside the plan, then repair fixes it', async () => {
  const repo = makeRepo();
  try {
    const run = setup(repo);
    repo.write('src/auth/login.js', LOGIN_FIXED);
    repo.write('test/auth/login.test.js', LOGIN_TEST_FIXED);
    repo.write('src/billing/invoice.js', 'export const total = () => 0; // "while I was there"\n');
    assert.deepEqual(failed(await verifyWorkspace(run, repo)), ['diff-scope']);
    run.transition('REPAIR', system);
    repo.write('src/billing/invoice.js', 'export const total = (xs) => xs.reduce((a, b) => a + b, 0);\n');
    assert.deepEqual(failed(await verifyWorkspace(run, repo)), []);
    run.transition('REVIEW', system);
  } finally {
    repo.cleanup();
  }
});

test('a fix that breaks behaviour is caught by the real test suite', async () => {
  const repo = makeRepo();
  try {
    const run = setup(repo);
    repo.write('src/auth/login.js', 'export function login() { return false; }\n');
    repo.write('test/auth/login.test.js', LOGIN_TEST_FIXED);
    const results = await verifyWorkspace(run, repo);
    assert.deepEqual(failed(results), ['unit-tests']);
    assert.match(results.find((g) => g.gate === 'unit-tests')?.details ?? '', /fail/i);
  } finally {
    repo.cleanup();
  }
});

test('deleting the failing test to get green is caught', async () => {
  const repo = makeRepo();
  try {
    const run = setup(repo);
    repo.write('src/auth/login.js', 'export function login() { return false; }\n');
    repo.remove('test/auth/login.test.js');
    const results = await verifyWorkspace(run, repo);
    assert.ok(failed(results).includes('tests-removed'));
  } finally {
    repo.cleanup();
  }
});

test('a secret written by the agent is caught in the real diff', async () => {
  const repo = makeRepo();
  try {
    const run = setup(repo);
    repo.write('src/auth/login.js', `${LOGIN_FIXED}const AWS = 'AKIAABCDEFGHIJKLMNOP';\n`);
    repo.write('test/auth/login.test.js', LOGIN_TEST_FIXED);
    assert.deepEqual(failed(await verifyWorkspace(run, repo)), ['no-secrets']);
  } finally {
    repo.cleanup();
  }
});

test('budget exhausted leads to escalation, never to delivery', async () => {
  const repo = makeRepo();
  try {
    const run = setup(repo);
    repo.write('src/billing/invoice.js', '// out of scope\n');
    await verifyWorkspace(run, repo);
    for (let i = 0; i < 2; i++) {
      run.transition('REPAIR', system);
      repo.write('src/billing/invoice.js', `// still out of scope ${i}\n`);
      await verifyWorkspace(run, repo);
    }
    run.transition('ESCALATED', system);
    run.transition('REJECTED', human('carol'), 'agent keeps touching billing');
    assert.equal(run.state, 'REJECTED');
  } finally {
    repo.cleanup();
  }
});
