/**
 * forge-guard: the command Claude Code calls from its hooks inside the sandbox.
 *
 *   PreToolUse  -> `forge-guard pre`  : exit 0 allows the tool call, exit 2 blocks it (stderr is the reason)
 *   PostToolUse -> `forge-guard post` : appends the event to the run's event log
 *
 * The scope comes from the signed plan, written by the runner to FORGE_SCOPE (a JSON file the agent
 * cannot modify). In production the same decision is also checked by the Core over the API.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isProtected, isUnder, normalizeRepoPath } from './paths.ts';

export interface GuardScope {
  root: string;
  allowedPaths: string[];
  protectedPaths: string[];
  /** Allowed command prefixes, e.g. "npm test", "mvn -q test". */
  allowedCommands: string[];
}

export interface HookInput {
  hook_event_name?: string;
  tool_name: string;
  tool_input: Record<string, unknown>;
  cwd?: string;
}

export type Decision = { allow: true } | { allow: false; reason: string };

const READ_ONLY_TOOLS = new Set(['Read', 'Grep', 'Glob', 'LS', 'TodoWrite']);
const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const FORBIDDEN_COMMAND = /\b(curl|wget|nc|ncat|ssh|scp|rsync|ftp|telnet|sudo|chmod\s+[0-7]*7)\b|\bgit\s+(push|remote|config)\b/;
const CHAINING = /[;&|`<>]|\$\(/;

export function decide(input: HookInput, scope: GuardScope): Decision {
  const tool = input.tool_name;
  if (READ_ONLY_TOOLS.has(tool) || tool.startsWith('mcp__forge__')) return { allow: true };

  if (WRITE_TOOLS.has(tool)) {
    const raw = String(input.tool_input.file_path ?? input.tool_input.notebook_path ?? '');
    if (!raw) return { allow: false, reason: 'no file path' };
    const abs = isAbsolute(raw) ? raw : resolve(input.cwd ?? scope.root, raw);
    const rel = normalizeRepoPath(relative(scope.root, abs).split('\\').join('/'));
    if (rel === null) return { allow: false, reason: `outside the repository: ${raw}` };
    if (isProtected(rel, scope.protectedPaths)) return { allow: false, reason: `protected path: ${rel}` };
    if (!scope.allowedPaths.some((p) => isUnder(rel, p))) {
      return { allow: false, reason: `not in the signed plan: ${rel}` };
    }
    return { allow: true };
  }

  if (tool === 'Bash') {
    const command = String(input.tool_input.command ?? '').trim();
    if (!command) return { allow: false, reason: 'empty command' };
    if (CHAINING.test(command)) return { allow: false, reason: 'compound commands, pipes and redirections are refused' };
    if (FORBIDDEN_COMMAND.test(command)) return { allow: false, reason: `forbidden command: ${command}` };
    const ok = scope.allowedCommands.some((p) => command === p || command.startsWith(`${p} `));
    return ok ? { allow: true } : { allow: false, reason: `command not allowed by the plan: ${command}` };
  }

  return { allow: false, reason: `tool not allowed: ${tool}` };
}

function main(argv: string[]): number {
  const mode = argv[2];
  const scopeFile = process.env.FORGE_SCOPE;
  let input: HookInput;
  try {
    input = JSON.parse(readFileSync(0, 'utf8')) as HookInput;
  } catch {
    process.stderr.write('forge-guard: invalid hook input\n');
    return 2;
  }
  if (mode === 'post') {
    const log = process.env.FORGE_EVENTS;
    if (log) appendFileSync(log, `${JSON.stringify({ at: new Date().toISOString(), tool: input.tool_name, input: input.tool_input })}\n`);
    return 0;
  }
  if (mode !== 'pre') {
    process.stderr.write('usage: forge-guard pre|post\n');
    return 2;
  }
  if (!scopeFile) {
    process.stderr.write('forge-guard: FORGE_SCOPE is not set, refusing everything\n');
    return 2;
  }
  let scope: GuardScope;
  try {
    scope = JSON.parse(readFileSync(scopeFile, 'utf8')) as GuardScope;
  } catch {
    process.stderr.write('forge-guard: unreadable scope, refusing everything\n');
    return 2;
  }
  const d = decide(input, scope);
  if (d.allow) return 0;
  process.stderr.write(`Brainz Forge: ${d.reason}\n`);
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv));
}
