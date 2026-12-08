import { MapDirectory, Run, defaultPolicy } from '../src/index.ts';
import type { Actor, Artefact, Gate, Mode, Policy } from '../src/index.ts';

export const dir = new MapDirectory({
  alice: ['product_owner'],
  bob: ['architect'],
  carol: ['tech_lead'],
  dan: ['security'],
  erin: ['admin'],
  max: ['product_owner', 'architect', 'tech_lead', 'security', 'admin'],
  tom: ['tech_lead', 'architect'],
});

export const human = (id: string): Actor => ({ kind: 'human', id });
export const agent: Actor = { kind: 'agent', id: 'claude-code' };
export const system: Actor = { kind: 'system' };

export const diff = (files: string[], content = 'diff --git a/x b/x\n+ok\n', deleted: string[] = []): Artefact => ({
  type: 'diff',
  content,
  files,
  deleted,
});

export function policy(mode: Mode, over: Partial<Policy> = {}, extra: Gate[] = []): Policy {
  return { ...defaultPolicy(mode, extra), ...over };
}

/** Brownfield run signed up to EXECUTE, plan scope src/auth. */
export function brownfieldToExecute(p: Policy = policy('brownfield')): Run {
  const run = new Run('b', p, { mode: 'brownfield', directory: dir });
  run.attach(agent, { type: 'context', content: 'living spec' });
  run.approve('bob', 'architect');
  run.transition('INTENT', human('bob'));
  run.attach(human('alice'), { type: 'intent', content: 'fix CVE' });
  run.approve('alice', 'product_owner');
  run.transition('SPEC', human('alice'));
  run.attach(agent, { type: 'spec', content: 'impact: auth' });
  run.approve('bob', 'architect');
  run.approve('carol', 'tech_lead');
  run.transition('PLAN', system);
  run.attach(agent, { type: 'plan', content: 'patch login' }, { allowedPaths: ['src/auth'] });
  run.approve('carol', 'tech_lead');
  run.transition('EXECUTE', human('carol'));
  return run;
}

/** Greenfield run signed up to EXECUTE, plan scope whole repo. */
export function greenfieldToExecute(p: Policy = policy('greenfield')): Run {
  const run = new Run('g', p, { mode: 'greenfield', directory: dir });
  run.attach(human('alice'), { type: 'intent', content: 'booking app' });
  run.approve('alice', 'product_owner');
  run.transition('SPEC', system);
  run.attach(agent, { type: 'spec', content: 'golden path web-ts' });
  run.approve('bob', 'architect');
  run.transition('PLAN', system);
  run.attach(agent, { type: 'plan', content: 'scaffold' }, { allowedPaths: ['.'] });
  run.approve('carol', 'tech_lead');
  run.transition('EXECUTE', system);
  return run;
}
