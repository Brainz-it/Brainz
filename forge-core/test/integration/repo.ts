import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export interface TempRepo {
  dir: string;
  base: string;
  write(path: string, content: string): void;
  remove(path: string): void;
  cleanup(): void;
}

const LOGIN_V1 = `export function login(user, password) {
  // CVE-2026-1234: accepts an empty password for admin
  if (user === 'admin') return true;
  return password === 'secret';
}
`;

const LOGIN_TEST = `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { login } from '../../src/auth/login.js';

test('a known user with the right password logs in', () => {
  assert.equal(login('bob', 'secret'), true);
});
`;

/** A tiny brownfield project: a vulnerable login and its existing test. */
export function makeRepo(): TempRepo {
  const dir = mkdtempSync(join(tmpdir(), 'forge-it-'));
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=forge', '-c', 'user.email=forge@example.invalid', ...args], { cwd: dir, encoding: 'utf8' });
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  };
  git('init', '-q', '-b', 'main');
  write('package.json', JSON.stringify({ name: 'legacy-app', type: 'module', private: true }, null, 2));
  write('src/auth/login.js', LOGIN_V1);
  write('src/billing/invoice.js', 'export const total = (xs) => xs.reduce((a, b) => a + b, 0);\n');
  write('test/auth/login.test.js', LOGIN_TEST);
  git('add', '-A');
  git('commit', '-q', '-m', 'legacy');
  const base = git('rev-parse', 'HEAD').trim();
  return {
    dir,
    base,
    write,
    remove: (path) => rmSync(join(dir, path)),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

export const LOGIN_FIXED = `export function login(user, password) {
  return Boolean(user) && password === 'secret';
}
`;

export const LOGIN_TEST_FIXED = `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { login } from '../../src/auth/login.js';

test('a known user with the right password logs in', () => {
  assert.equal(login('bob', 'secret'), true);
});

test('CVE-2026-1234: admin without password is refused', () => {
  assert.equal(login('admin', ''), false);
});
`;
