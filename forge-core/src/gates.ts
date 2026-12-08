import { isProtected, isTestFile, isUnder, normalizeRepoPath } from './paths.ts';
import type { Gate } from './types.ts';

/** Every touched file must be inside the signed plan and outside protected paths. */
export const diffScopeGate: Gate = {
  name: 'diff-scope',
  run(ctx) {
    const files = ctx.artefacts.diff?.files ?? [];
    const bad = files.filter((raw) => {
      const f = normalizeRepoPath(raw);
      if (f === null || f === '.') return true;
      if (isProtected(f, ctx.protectedPaths)) return true;
      return !ctx.allowedPaths.some((p) => isUnder(f, p));
    });
    return {
      gate: 'diff-scope',
      passed: bad.length === 0,
      details: bad.length ? `out of scope: ${bad.join(', ')}` : undefined,
    };
  },
};

const SECRET_PATTERNS: RegExp[] = [
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  /\bsk-ant-[A-Za-z0-9_-]{20,}/,
  /\bsk-(proj-)?[A-Za-z0-9]{32,}\b/,
  /\bghp_[A-Za-z0-9]{36}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
];

/** Lines added by a unified diff; plain content is scanned whole. */
export function addedLines(content: string): string[] {
  if (!/^(diff --git|\+\+\+ |@@ )/m.test(content)) return content.split('\n');
  return content
    .split('\n')
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    .map((l) => l.slice(1));
}

/** Secret scan of added lines (stand-in for gitleaks in the sandbox). */
export const noSecretsGate: Gate = {
  name: 'no-secrets',
  run(ctx) {
    const lines = addedLines(ctx.artefacts.diff?.content ?? '');
    for (const line of lines) {
      const hit = SECRET_PATTERNS.find((re) => re.test(line));
      if (hit) return { gate: 'no-secrets', passed: false, details: `possible secret matching ${hit.source}` };
    }
    return { gate: 'no-secrets', passed: true };
  },
};

const DISABLING = [
  /@Disabled\b/,
  /@Ignore\b/,
  /\b(it|test|describe)\.skip\s*\(/,
  /\bx(it|describe|test)\s*\(/,
  /@pytest\.mark\.skip/,
  /\[Ignore\]/,
  /\bt\.Skip\(/,
];

/** The agent must not delete or disable tests to get green gates. */
export const testsRemovedGate: Gate = {
  name: 'tests-removed',
  run(ctx) {
    const diff = ctx.artefacts.diff;
    const deleted = (diff?.deleted ?? []).filter(isTestFile);
    if (deleted.length) return { gate: 'tests-removed', passed: false, details: `deleted tests: ${deleted.join(', ')}` };
    const disabled = addedLines(diff?.content ?? '').find((l) => DISABLING.some((re) => re.test(l)));
    if (disabled) return { gate: 'tests-removed', passed: false, details: `test disabled: ${disabled.trim()}` };
    return { gate: 'tests-removed', passed: true };
  },
};

/**
 * Brownfield: every changed source file must be covered by the existing suite (reported by the
 * runner as `coveredFiles`) or come with a test change in the same diff.
 */
export function characterizationGate(coveredFiles: () => string[]): Gate {
  return {
    name: 'characterization',
    run(ctx) {
      if (ctx.mode !== 'brownfield') return { gate: 'characterization', passed: true, details: 'n/a (greenfield)' };
      const covered = new Set(coveredFiles());
      const files = (ctx.artefacts.diff?.files ?? []).filter((f) => !(ctx.artefacts.diff?.deleted ?? []).includes(f));
      const touchesTests = files.some(isTestFile);
      const uncovered = files.filter((f) => !isTestFile(f) && !covered.has(f));
      const passed = uncovered.length === 0 || touchesTests;
      return {
        gate: 'characterization',
        passed,
        details: passed ? undefined : `no test covers: ${uncovered.join(', ')}`,
      };
    },
  };
}

/** Wrap an external command result (build, tests, semgrep...) as a gate. */
export function commandGate(name: string, exec: () => Promise<{ code: number; output: string }>): Gate {
  return {
    name,
    async run() {
      const { code, output } = await exec();
      return { gate: name, passed: code === 0, details: code === 0 ? undefined : output.slice(-2000) };
    },
  };
}
