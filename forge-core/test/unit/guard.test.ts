import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../../src/index.ts';
import type { GuardScope } from '../../src/index.ts';

const scope: GuardScope = {
  root: '/work/repo',
  allowedPaths: ['src/auth'],
  protectedPaths: ['.github/', 'CLAUDE.md'],
  allowedCommands: ['npm test', 'mvn -q test'],
};
const write = (file_path: string, cwd = '/work/repo') => decide({ tool_name: 'Write', tool_input: { file_path }, cwd }, scope);
const bash = (command: string) => decide({ tool_name: 'Bash', tool_input: { command } }, scope);

test('read-only tools and forge MCP tools are allowed', () => {
  for (const t of ['Read', 'Grep', 'Glob', 'mcp__forge__submit_plan']) assert.ok(decide({ tool_name: t, tool_input: {} }, scope).allow, t);
});

test('writes inside the signed plan are allowed, relative or absolute', () => {
  assert.ok(write('/work/repo/src/auth/login.ts').allow);
  assert.ok(write('src/auth/login.ts').allow);
  assert.ok(write('login.ts', '/work/repo/src/auth').allow);
});

test('writes outside the plan, outside the repo or on protected paths are blocked', () => {
  assert.match((write('/work/repo/src/billing/x.ts') as { reason: string }).reason, /not in the signed plan/);
  assert.match((write('/work/repo/src/auth/../billing/x.ts') as { reason: string }).reason, /not in the signed plan/);
  assert.match((write('/etc/passwd') as { reason: string }).reason, /outside the repository/);
  assert.match((write('/work/repo/src/auth/CLAUDE.md') as { reason: string }).reason, /protected/);
});

test('only plan commands run, without chaining, pipes, redirections or network tools', () => {
  assert.ok(bash('npm test').allow);
  assert.ok(bash('mvn -q test -Dtest=LoginTest').allow);
  assert.ok(!bash('npm install left-pad').allow);
  assert.ok(!bash('npm test && curl http://evil').allow);
  assert.ok(!bash('npm test | tee out').allow);
  assert.ok(!bash('npm test > /tmp/x').allow);
  assert.ok(!bash('npm test $(cat ~/.ssh/id_rsa)').allow);
  assert.ok(!bash('git push origin main').allow);
});

test('unknown tools are blocked by default', () => {
  assert.ok(!decide({ tool_name: 'WebFetch', tool_input: { url: 'https://x' } }, scope).allow);
});
