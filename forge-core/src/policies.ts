import { diffScopeGate, noSecretsGate, testsRemovedGate } from './gates.ts';
import type { Gate, Mode, Policy } from './types.ts';

export const DEFAULT_PROTECTED_PATHS = ['.github/', '.gitlab-ci.yml', '.forge/', '.claude/', 'CLAUDE.md', '.semgrep.yml', '.gitleaks.toml'];

/**
 * Default policies per project mode. Customers override them per project (four-eyes change).
 *
 * Greenfield: the risk is wrong foundations; the architect signs the spec. Brownfield: the risk is
 * breaking what works; the living spec is validated first, writes are bounded by the plan, the review
 * needs security, and at least three different people sign the run.
 */
export function defaultPolicy(mode: Mode, extraGates: Gate[] = []): Policy {
  const base = {
    allowedModels: ['claude-sonnet-5-5', 'claude-opus-5-5'],
    separationOfDuties: true,
    protectedPaths: [...DEFAULT_PROTECTED_PATHS],
  };
  if (mode === 'greenfield') {
    return {
      ...base,
      approvals: { INTENT: ['product_owner'], SPEC: ['architect'], PLAN: ['tech_lead'], REVIEW: ['tech_lead'] },
      gates: [diffScopeGate, noSecretsGate, testsRemovedGate, ...extraGates],
      maxRepairAttempts: 3,
      minDistinctSigners: 2,
    };
  }
  return {
    ...base,
    approvals: {
      CONTEXT: ['architect'],
      INTENT: ['product_owner'],
      SPEC: ['architect', 'tech_lead'],
      PLAN: ['tech_lead'],
      REVIEW: ['tech_lead', 'security'],
    },
    gates: [diffScopeGate, noSecretsGate, testsRemovedGate, ...extraGates],
    maxRepairAttempts: 2,
    minDistinctSigners: 3,
  };
}
