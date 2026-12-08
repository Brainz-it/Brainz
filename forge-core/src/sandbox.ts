import { execFileSync, spawn } from 'node:child_process';
import type { Artefact } from './types.ts';

function git(cwd: string, args: string[]): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/**
 * Compute the diff of the workspace against `baseRef`, as the platform sees it.
 * The agent never declares which files it touched: this is the only source.
 */
export function computeDiff(workspace: string, baseRef: string): Artefact {
  git(workspace, ['add', '-A']);
  const status = git(workspace, ['diff', '--cached', '--name-status', '-M', baseRef]);
  const files: string[] = [];
  const deleted: string[] = [];
  for (const line of status.split('\n').filter(Boolean)) {
    const [code = '', ...paths] = line.split('\t');
    if (code.startsWith('R') || code.startsWith('C')) {
      if (code.startsWith('R') && paths[0]) {
        files.push(paths[0]);
        deleted.push(paths[0]);
      }
      if (paths[1]) files.push(paths[1]);
    } else if (paths[0]) {
      files.push(paths[0]);
      if (code === 'D') deleted.push(paths[0]);
    }
  }
  const content = git(workspace, ['diff', '--cached', baseRef]);
  return { type: 'diff', content, files: [...new Set(files)], deleted };
}

/** Run a command with a timeout; output is capped. Used by command gates. */
export function runCommand(
  cmd: string,
  args: string[],
  opts: { cwd: string; timeoutMs?: number; env?: Record<string, string> },
): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd,
      env: { PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '', ...opts.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    const onData = (b: Buffer) => {
      output = (output + b.toString()).slice(-20000);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    const timer = setTimeout(() => child.kill('SIGKILL'), opts.timeoutMs ?? 120000);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? 1, output });
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: 1, output: String(err) });
    });
  });
}
