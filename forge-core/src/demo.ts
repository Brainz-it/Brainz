import { Ledger, Run, diffScopeGate, noSecretsGate } from './index.ts';
import type { Actor, Policy } from './index.ts';

const po: Actor = { id: 'alice', role: 'product_owner' };
const archi: Actor = { id: 'bob', role: 'architect' };
const lead: Actor = { id: 'carol', role: 'tech_lead' };
const agent: Actor = { id: 'agent:developer', role: 'agent' };

const policy: Policy = {
  approvals: { INTENT: ['product_owner'], SPEC: ['architect'], PLAN: ['tech_lead'], REVIEW: ['tech_lead'] },
  gates: [diffScopeGate, noSecretsGate],
  maxRepairAttempts: 2,
  allowedModels: ['claude-sonnet-5-5'],
  separationOfDuties: true,
};

const run = new Run('run-demo', policy);
run.attach(po, { type: 'intent', content: 'Fix CVE-2026-1234 in the auth module' });
run.approve(po);
run.transition('SPEC', po);
run.attach(agent, { type: 'spec', content: '# Living spec ...' });
run.approve(archi);
run.transition('PLAN', archi);
run.attach(agent, { type: 'plan', content: 'Bump lib, patch src/auth' }, { allowedPaths: ['src/auth', 'package.json'] });
run.approve(lead);
run.transition('EXECUTE', lead);

// 1st attempt: the agent wanders outside the plan -> gate fails -> REPAIR
run.attach(agent, { type: 'diff', content: '...', files: ['src/auth/login.ts', 'src/billing/x.ts'] });
run.transition('VERIFY', agent);
console.log('attempt 1', await run.verify());
run.transition('REPAIR', agent);
run.attach(agent, { type: 'diff', content: '...', files: ['src/auth/login.ts', 'package.json'] });
run.transition('VERIFY', agent);
console.log('attempt 2', await run.verify());
run.transition('REVIEW', agent);
run.approve(lead);
run.transition('DELIVERED', lead);

console.log('final state:', run.state);
console.log('ledger entries:', run.ledger.all().length, 'verify:', Ledger.verify(run.ledger.all()));
