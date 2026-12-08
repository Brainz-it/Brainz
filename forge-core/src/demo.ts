import { generateKeyPairSync } from 'node:crypto';
import { Ledger, MapDirectory, Run, defaultPolicy } from './index.ts';
import type { Actor } from './index.ts';

const directory = new MapDirectory({ alice: ['product_owner'], bob: ['architect'], carol: ['tech_lead'], dan: ['security'] });
const agent: Actor = { kind: 'agent', id: 'claude-code' };
const system: Actor = { kind: 'system' };

const run = new Run('run-demo', defaultPolicy('brownfield'), { mode: 'brownfield', directory });
run.attach(agent, { type: 'context', content: 'Living spec of the legacy app' });
run.approve('bob', 'architect');
run.transition('INTENT', system);
run.attach({ kind: 'human', id: 'alice' }, { type: 'intent', content: 'Fix CVE-2026-1234 in the auth module' });
run.approve('alice', 'product_owner');
run.transition('SPEC', system);
run.attach(agent, { type: 'spec', content: 'Impact: src/auth' });
run.approve('bob', 'architect');
run.approve('carol', 'tech_lead');
run.transition('PLAN', system);
run.attach(agent, { type: 'plan', content: 'Patch login, add test' }, { allowedPaths: ['src/auth', 'test/auth'] });
run.approve('carol', 'tech_lead');
run.transition('EXECUTE', system);

// attempt 1: the sandbox sees a file outside the plan -> gate fails -> REPAIR
run.attach(system, { type: 'diff', content: '+fix', files: ['src/auth/login.ts', 'src/billing/x.ts'] });
run.transition('VERIFY', system);
console.log('attempt 1', await run.verify());
run.transition('REPAIR', system);
run.attach(system, { type: 'diff', content: '+fix', files: ['src/auth/login.ts', 'test/auth/login.test.ts'] });
run.transition('VERIFY', system);
console.log('attempt 2', await run.verify());
run.transition('REVIEW', system);
run.approve('carol', 'tech_lead');
run.approve('dan', 'security');
run.transition('DELIVERED', system);

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const anchor = run.seal(privateKey);
console.log('final state:', run.state);
console.log('ledger entries:', run.audit().length, 'verify with anchor:', Ledger.verify(run.audit(), anchor, publicKey));
