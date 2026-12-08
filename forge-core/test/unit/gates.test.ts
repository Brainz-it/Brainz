import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedLines, commandGate, diffScopeGate, isProtected, isTestFile, normalizeRepoPath, testsRemovedGate } from '../../src/index.ts';
import type { GateResult, RunContext } from '../../src/index.ts';

const ctx = (o: Partial<RunContext> & { files?: string[]; content?: string; deleted?: string[] }): RunContext => ({
  runId: 'x',
  mode: o.mode ?? 'brownfield',
  allowedPaths: o.allowedPaths ?? ['src/auth'],
  protectedPaths: o.protectedPaths ?? ['.github/', 'CLAUDE.md'],
  artefacts: { diff: { type: 'diff', content: o.content ?? '', files: o.files ?? [], deleted: o.deleted ?? [] } },
});
const passed = (r: GateResult | Promise<GateResult>) => (r as GateResult).passed;

test('normalizeRepoPath refuses absolute paths and escapes', () => {
  assert.equal(normalizeRepoPath('src/./auth/x.ts'), 'src/auth/x.ts');
  assert.equal(normalizeRepoPath('src/auth/../x.ts'), 'src/x.ts');
  assert.equal(normalizeRepoPath('../x'), null);
  assert.equal(normalizeRepoPath('/etc/passwd'), null);
  assert.equal(normalizeRepoPath('C:\\x'), null);
});

test('isProtected matches directories, exact paths and bare names at any depth', () => {
  assert.ok(isProtected('.github/workflows/ci.yml', ['.github/']));
  assert.ok(isProtected('docs/CLAUDE.md', ['CLAUDE.md']));
  assert.ok(!isProtected('src/claude.ts', ['CLAUDE.md']));
});

test('isTestFile knows JS, Java, Python, C# and Go conventions', () => {
  for (const f of ['a.test.ts', 'src/__tests__/a.js', 'src/test/java/A.java', 'LoginTest.java', 'tests/test_a.py', 'a_test.go', 'FooTests.cs']) {
    assert.ok(isTestFile(f), f);
  }
  assert.ok(!isTestFile('src/latest.ts'));
});

test('diff-scope: inside plan passes; outside, protected or escaping fails', () => {
  assert.ok(passed(diffScopeGate.run(ctx({ files: ['src/auth/login.ts'] }))));
  assert.ok(!passed(diffScopeGate.run(ctx({ files: ['src/authx/login.ts'] }))));
  assert.ok(!passed(diffScopeGate.run(ctx({ files: ['src/auth/CLAUDE.md'] }))));
  assert.ok(!passed(diffScopeGate.run(ctx({ allowedPaths: ['.'], files: ['.github/workflows/x.yml'] }))));
});

test('addedLines only keeps added lines of a unified diff', () => {
  const d = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1 +1 @@\n-old secret\n+new line\n';
  assert.deepEqual(addedLines(d), ['new line']);
});

test('tests-removed: deleting or disabling tests fails', () => {
  assert.ok(!passed(testsRemovedGate.run(ctx({ deleted: ['src/auth/login.test.ts'] }))));
  assert.ok(!passed(testsRemovedGate.run(ctx({ content: 'diff --git a/x b/x\n+  it.skip("works", () => {})' }))));
  assert.ok(!passed(testsRemovedGate.run(ctx({ content: 'diff --git a/x b/x\n+  @Disabled' }))));
  assert.ok(passed(testsRemovedGate.run(ctx({ content: 'diff --git a/x b/x\n-  it.skip("x")\n+  it("x")', deleted: ['src/old.ts'] }))));
});

test('commandGate maps exit codes and keeps the end of the output', async () => {
  const ok = await commandGate('build', async () => ({ code: 0, output: 'fine' })).run(ctx({}));
  const ko = await commandGate('build', async () => ({ code: 1, output: 'x'.repeat(5000) + 'BOOM' })).run(ctx({}));
  assert.equal(ok.passed, true);
  assert.equal(ko.passed, false);
  assert.ok(ko.details?.endsWith('BOOM') && ko.details.length === 2000);
});

test('a crashing gate fails closed', async () => {
  const { Run, MapDirectory } = await import('../../src/index.ts');
  const { greenfieldToExecute, policy, system, diff } = await import('../helpers.ts');
  const boom = { name: 'boom', run: () => { throw new Error('kaboom'); } };
  const run: InstanceType<typeof Run> = greenfieldToExecute(policy('greenfield', {}, [boom]));
  void MapDirectory;
  run.attach(system, diff(['src/a.ts']));
  run.transition('VERIFY', system);
  const r = await run.verify();
  assert.equal(r.find((g) => g.gate === 'boom')?.passed, false);
  assert.throws(() => run.transition('REVIEW', system), /gates have not all passed/);
});
