import { Ledger } from './ledger.ts';
import type { Actor, Artefact, GateResult, Mode, Policy, RunContext, State } from './types.ts';

/** Allowed transitions of the governed lifecycle. */
export const TRANSITIONS: Record<State, State[]> = {
  CONTEXT: ['INTENT', 'REJECTED'],
  INTENT: ['SPEC', 'REJECTED'],
  SPEC: ['PLAN', 'REJECTED'],
  PLAN: ['EXECUTE', 'REJECTED'],
  EXECUTE: ['VERIFY'],
  VERIFY: ['REVIEW', 'REPAIR', 'REJECTED'],
  REPAIR: ['VERIFY'],
  REVIEW: ['DELIVERED', 'REPAIR', 'REJECTED'],
  DELIVERED: [],
  REJECTED: [],
};

/** Artefact that must exist before entering a state. */
const REQUIRED_ARTEFACT: Partial<Record<State, Artefact['type']>> = {
  INTENT: 'context',
  SPEC: 'intent',
  PLAN: 'spec',
  EXECUTE: 'plan',
  VERIFY: 'diff',
};

export class GovernanceError extends Error {}

/**
 * The Governance Harness: every state change goes through here.
 * It enforces transitions, required artefacts, human approvals,
 * deterministic gates and repair limits, and records everything in the ledger.
 */
export class Run {
  readonly ledger: Ledger;
  readonly ctx: RunContext;
  private policy: Policy;
  readonly mode: Mode;
  private _state: State;
  private approvals = new Map<State, Map<string, Actor>>();
  private repairs = 0;
  private lastGates: GateResult[] = [];
  private intentAuthor?: string;

  /**
   * Greenfield runs start at INTENT. Brownfield runs start at CONTEXT: the existing
   * codebase must be mapped into a validated living spec before any intent is accepted.
   */
  constructor(runId: string, policy: Policy, opts: { mode?: Mode; ledger?: Ledger } = {}) {
    this.policy = policy;
    this.mode = opts.mode ?? 'greenfield';
    this.ledger = opts.ledger ?? new Ledger();
    this._state = this.mode === 'brownfield' ? 'CONTEXT' : 'INTENT';
    this.ctx = { runId, mode: this.mode, artefacts: {}, allowedPaths: [] };
    this.ledger.append('run.created', 'system', {
      runId,
      mode: this.mode,
      policy: describePolicy(policy),
    });
  }

  get state(): State {
    return this._state;
  }

  attach(actor: Actor, artefact: Artefact, opts: { allowedPaths?: string[] } = {}): void {
    if (this._state === 'DELIVERED' || this._state === 'REJECTED') {
      throw new GovernanceError(`run is closed (${this._state})`);
    }
    if (artefact.type === 'intent') this.intentAuthor = actor.id;
    if (artefact.type === 'plan' && opts.allowedPaths) this.ctx.allowedPaths = opts.allowedPaths;
    this.ctx.artefacts[artefact.type] = artefact;
    this.ledger.append('artefact.attached', actor.id, {
      type: artefact.type,
      files: artefact.files,
      allowedPaths: opts.allowedPaths,
      size: artefact.content.length,
    });
  }

  approve(actor: Actor): void {
    const required = this.policy.approvals[this._state] ?? [];
    if (!required.includes(actor.role)) {
      throw new GovernanceError(`role ${actor.role} cannot approve leaving ${this._state}`);
    }
    if (
      this._state === 'REVIEW' &&
      this.policy.separationOfDuties &&
      actor.id === this.intentAuthor
    ) {
      throw new GovernanceError('separation of duties: intent author cannot approve delivery');
    }
    if (actor.role === 'agent') throw new GovernanceError('agents cannot approve');
    const byRole = this.approvals.get(this._state) ?? new Map<string, Actor>();
    byRole.set(actor.role, actor);
    this.approvals.set(this._state, byRole);
    this.ledger.append('approval.granted', actor.id, { state: this._state, role: actor.role });
  }

  /** Run every deterministic gate; all must pass. */
  async verify(): Promise<GateResult[]> {
    this.assertState('VERIFY');
    const results: GateResult[] = [];
    for (const gate of this.policy.gates) {
      let r: GateResult;
      try {
        r = await gate.run(this.ctx);
      } catch (err) {
        r = { gate: gate.name, passed: false, details: `gate crashed: ${String(err)}` };
      }
      results.push(r);
      this.ledger.append('gate.result', 'system', r);
    }
    this.lastGates = results;
    return results;
  }

  transition(to: State, actor: Actor): void {
    const from = this._state;
    if (!TRANSITIONS[from].includes(to)) {
      throw new GovernanceError(`illegal transition ${from} -> ${to}`);
    }
    if (to !== 'REJECTED') {
      const needed = REQUIRED_ARTEFACT[to];
      if (needed && !this.ctx.artefacts[needed]) {
        throw new GovernanceError(`missing artefact "${needed}" to enter ${to}`);
      }
      const forward = !(from === 'REVIEW' && to === 'REPAIR') && to !== 'VERIFY';
      if (forward) {
        const required = this.policy.approvals[from] ?? [];
        const got = this.approvals.get(from) ?? new Map();
        const missing = required.filter((r) => !got.has(r));
        if (missing.length) {
          throw new GovernanceError(`missing approvals to leave ${from}: ${missing.join(', ')}`);
        }
      }
      if (from === 'VERIFY' && to === 'REVIEW') {
        if (!this.lastGates.length || !this.lastGates.every((g) => g.passed)) {
          throw new GovernanceError('gates have not all passed');
        }
      }
      if (to === 'REPAIR') {
        if (this.repairs >= this.policy.maxRepairAttempts) {
          throw new GovernanceError('repair budget exhausted: escalate or reject');
        }
        this.repairs++;
      }
    }
    this.approvals.delete(from);
    if (to === 'VERIFY') this.lastGates = [];
    this._state = to;
    this.ledger.append('state.transition', actor.id, { from, to, repairs: this.repairs });
  }

  private assertState(s: State): void {
    if (this._state !== s) throw new GovernanceError(`expected state ${s}, got ${this._state}`);
  }
}

function describePolicy(p: Policy) {
  return {
    approvals: p.approvals,
    gates: p.gates.map((g) => g.name),
    maxRepairAttempts: p.maxRepairAttempts,
    allowedModels: p.allowedModels,
    separationOfDuties: p.separationOfDuties,
  };
}
