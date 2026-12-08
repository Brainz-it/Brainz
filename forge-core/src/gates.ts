import type { Gate } from './types.ts';

/** The diff may only touch files the approved plan allowed. */
export const diffScopeGate: Gate = {
  name: 'diff-scope',
  run(ctx) {
    const files = ctx.artefacts.diff?.files ?? [];
    const outside = files.filter(
      (f) => !ctx.allowedPaths.some((p) => p === '.' || f === p || f.startsWith(p.endsWith('/') ? p : `${p}/`)),
    );
    return {
      gate: 'diff-scope',
      passed: outside.length === 0,
      details: outside.length ? `out of scope: ${outside.join(', ')}` : undefined,
    };
  },
};

const SECRET_PATTERNS = [
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |EC )?PRIVATE KEY-----/,
  /sk-[A-Za-z0-9_-]{20,}/,
];

/** Naive secret scan of the diff (stand-in for gitleaks in the sandbox). */
export const noSecretsGate: Gate = {
  name: 'no-secrets',
  run(ctx) {
    const diff = ctx.artefacts.diff?.content ?? '';
    const hit = SECRET_PATTERNS.find((re) => re.test(diff));
    return { gate: 'no-secrets', passed: !hit, details: hit ? `matched ${hit}` : undefined };
  },
};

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

/**
 * Brownfield: changed files that already had tests must still be covered by a test change
 * or by the existing suite (reported by the runner as `coveredFiles`). Stand-in for a real
 * coverage diff; the existing test suite itself runs as a commandGate.
 */
export function characterizationGate(coveredFiles: () => string[]): Gate {
  return {
    name: 'characterization',
    run(ctx) {
      if (ctx.mode !== 'brownfield') return { gate: 'characterization', passed: true, details: 'n/a (greenfield)' };
      const covered = new Set(coveredFiles());
      const uncovered = (ctx.artefacts.diff?.files ?? []).filter(
        (f) => !covered.has(f) && !/\.(test|spec)\.[jt]sx?$/.test(f),
      );
      return {
        gate: 'characterization',
        passed: uncovered.length === 0,
        details: uncovered.length ? `no test covers: ${uncovered.join(', ')}` : undefined,
      };
    },
  };
}
