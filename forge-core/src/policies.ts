import { diffScopeGate, noSecretsGate } from './gates.ts';
import type { Gate, Mode, Policy } from './types.ts';

/**
 * Default policies per project mode. Customers override them per project.
 *
 * Greenfield: the risk is choosing the wrong foundations, so the architect signs the spec
 * (stack, golden-path template) and the agent may write anywhere in the new repo.
 *
 * Brownfield: the risk is breaking what works, so the living spec of the existing system
 * is validated first, the change spec needs architect + tech lead, writes are bounded to
 * the plan, delivery needs security sign-off, and extra gates (existing test suite,
 * characterization) are passed in by the caller.
 */
export function defaultPolicy(mode: Mode, extraGates: Gate[] = []): Policy {
  const base = { allowedModels: ['claude-sonnet-5-5', 'claude-opus-5-5'], separationOfDuties: true };
  if (mode === 'greenfield') {
    return {
      ...base,
      approvals: {
        INTENT: ['product_owner'],
        SPEC: ['architect'],
        PLAN: ['tech_lead'],
        REVIEW: ['tech_lead'],
      },
      gates: [noSecretsGate, ...extraGates],
      maxRepairAttempts: 3,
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
    gates: [diffScopeGate, noSecretsGate, ...extraGates],
    maxRepairAttempts: 2,
  };
}
