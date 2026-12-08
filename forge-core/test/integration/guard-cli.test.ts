/**
 * Integration: forge-guard as Claude Code runs it from a hook (stdin JSON, exit code 0 or 2).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const GUARD = resolve(import.meta.dirname, '../../src/guard.ts');
const work = mkdtempSync(join(tmpdir(), 'forge-guard-'));
const scopeFile = join(work, 'scope.json');
const events = join(work, 'events.jsonl');
writeFileSync(scopeFile, JSON.stringify({
  root: '/work/repo',
  allowedPaths: ['src/auth'],
  protectedPaths: ['.github/', 'CLAUDE.md'],
  allowedCommands: ['npm test'],
}));

function hook(mode: string, payload: unknown, env: Record<string, string> = { FORGE_SCOPE: scopeFile }) {
  return spawnSync(process.execPath, [GUARD, mode], {
    input: typeof payload === 'string' ? payload : JSON.stringify(payload),
    env: { PATH: process.env.PATH ?? '', ...env },
    encoding: 'utf8',
  });
}

test('PreToolUse: allowed write exits 0', () => {
  const r = hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: '/work/repo/src/auth/login.ts' }, cwd: '/work/repo' });
  assert.equal(r.status, 0, r.stderr);
});

test('PreToolUse: out-of-plan write exits 2 with the reason for Claude', () => {
  const r = hook('pre', { hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: { file_path: '/work/repo/src/billing/x.ts' }, cwd: '/work/repo' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Brainz Forge: not in the signed plan: src\/billing\/x\.ts/);
});

test('PreToolUse: network command exits 2', () => {
  const r = hook('pre', { tool_name: 'Bash', tool_input: { command: 'curl https://example.com' } });
  assert.equal(r.status, 2);
});

test('fails closed: no scope, unreadable scope or invalid input blocks everything', () => {
  assert.equal(hook('pre', { tool_name: 'Read', tool_input: {} }, {}).status, 2);
  assert.equal(hook('pre', { tool_name: 'Read', tool_input: {} }, { FORGE_SCOPE: join(work, 'missing.json') }).status, 2);
  assert.equal(hook('pre', 'not json').status, 2);
});

test('PostToolUse: events are appended as JSON lines', () => {
  rmSync(events, { force: true });
  assert.equal(hook('post', { tool_name: 'Edit', tool_input: { file_path: 'src/auth/a.ts' } }, { FORGE_EVENTS: events }).status, 0);
  assert.equal(hook('post', { tool_name: 'Bash', tool_input: { command: 'npm test' } }, { FORGE_EVENTS: events }).status, 0);
  const lines = readFileSync(events, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { tool: string });
  assert.deepEqual(lines.map((l) => l.tool), ['Edit', 'Bash']);
});

test('the Claude Code managed settings template wires both hooks to forge-guard', () => {
  const s = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../templates/claude-managed-settings.json'), 'utf8'));
  assert.equal(s.permissions.disableBypassPermissionsMode, 'disable');
  assert.match(s.hooks.PreToolUse[0].hooks[0].command, /guard\.ts pre$/);
  assert.match(s.hooks.PreToolUse[0].matcher, /Edit/);
  assert.match(s.hooks.PostToolUse[0].hooks[0].command, /guard\.ts post$/);
  assert.equal(s.env.ANTHROPIC_BASE_URL.startsWith('http://gateway'), true);
});

test.after(() => rmSync(work, { recursive: true, force: true }));
