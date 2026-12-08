import { Ledger, canonical, sha256, type LedgerAnchor, type LedgerEntry } from './ledger.ts';
import { isProtected, normalizeRepoPath } from './paths.ts';
import type {
  Actor,
  Artefact,
  ArtefactType,
  Directory,
  Gate,
  GateResult,
  Mode,
  Policy,
  Role,
  RunContext,
  State,
} from './types.ts';
import type { KeyObject } from 'node:crypto';

/** Allowed transitions of the governed lifecycle. */
export const TRANSITIONS: Record<State, readonly State[]> = {
  CONTEXT: ['INTENT', 'REJECTED', 'ABORTED'],
  INTENT: ['SPEC', 'REJECTED', 'ABORTED'],
  SPEC: ['PLAN', 'INTENT', 'REJECTED', 'ABORTED'],
  PLAN: ['EXECUTE', 'SPEC', 'REJECTED', 'ABORTED'],
  EXECUTE: ['VERIFY', 'ABORTED'],
  VERIFY: ['REVIEW', 'REPAIR', 'ESCALATED', 'ABORTED'],
  REPAIR: ['VERIFY', 'ABORTED'],
  ESCALATED: ['REPAIR', 'PLAN', 'REJECTED', 'ABORTED'],
  REVIEW: ['DELIVERED', 'REPAIR', 'PLAN', 'REJECTED', 'ABORTED'],
  DELIVERED: [],
  REJECTED: [],
  ABORTED: [],
};

const TERMINAL: readonly State[] = ['DELIVERED', 'REJECTED', 'ABORTED'];

/** Artefact a signature covers when leaving a gated state. */
const GATE_ARTEFACT: Partial<Record<State, ArtefactType>> = {
  CONTEXT: 'context',
  INTENT: 'intent',
  SPEC: 'spec',
  PLAN: 'plan',
  REVIEW: 'diff',
};

/** Where and by whom each artefact type may be attached. Diffs only come from the sandbox (system). */
const ATTACH_RULES: Record<ArtefactType, { states: readonly State[]; by: Actor['kind'] }> = {
  context: { states: ['CONTEXT'], by: 'agent' },
  intent: { states: ['INTENT'], by: 'human' },
  spec: { states: ['SPEC'], by: 'agent' },
  plan: { states: ['PLAN'], by: 'agent' },
  diff: { states: ['EXECUTE', 'REPAIR'], by: 'system' },
};

/** Backward moves ("révision") and who may ask for them. */
const REVISIONS: Partial<Record<State, readonly State[]>> = {
  SPEC: ['INTENT'],
  PLAN: ['SPEC'],
  ESCALATED: ['PLAN'],
  REVIEW: ['PLAN', 'REPAIR'],
};

const ORDER: readonly State[] = ['CONTEXT', 'INTENT', 'SPEC', 'PLAN', 'EXECUTE', 'VERIFY', 'REPAIR', 'ESCALATED', 'REVIEW'];

export class GovernanceError extends Error {}

interface Signature {
  userId: string;
  role: Role;
  sha: string;
}

function actorLabel(a: Actor): string {
  return a.kind === 'system' ? 'system' : `${a.kind}:${a.id}`;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
    Object.freeze(o);
  }
  return o;
}

function artefactHash(a: Artefact): string {
  return sha256(canonical(a));
}

/**
 * The Governance Harness: every state change goes through here. It enforces who may act,
 * transitions, artefacts, signatures bound to artefact hashes, distinct signers, deterministic
 * gates, repair budgets and escalation, and records everything in a hash-chained ledger.
 */
export class Run {
  readonly mode: Mode;
  readonly runId: string;
  readonly policyHash: string;
  #policy: Readonly<Omit<Policy, 'gates'>>;
  #gates: readonly Gate[];
  #directory: Directory;
  #ledger: Ledger;
  #state: State;
  #artefacts: Partial<Record<ArtefactType, Readonly<Artefact>>> = {};
  #allowedPaths: readonly string[] = [];
  #signatures = new Map<State, Signature[]>();
  #repairs = 0;
  #extraRepairs = 0;
  #gateResults: { sha: string; results: GateResult[] } | null = null;
  #freshDiff = false;

  constructor(
    runId: string,
    policy: Policy,
    opts: { mode?: Mode; directory: Directory; ledger?: Ledger },
  ) {
    this.runId = runId;
    this.mode = opts.mode ?? 'greenfield';
    this.#directory = opts.directory;
    this.#ledger = opts.ledger ?? new Ledger();
    const { gates, ...rest } = policy;
    this.#policy = deepFreeze(structuredClone(rest));
    this.#gates = Object.freeze([...gates]);
    const described = { ...this.#policy, gates: this.#gates.map((g) => g.name) };
    this.policyHash = sha256(canonical(described));
    this.#state = this.mode === 'brownfield' ? 'CONTEXT' : 'INTENT';
    this.#ledger.append('run.created', 'system', { runId, mode: this.mode, policy: described, policyHash: this.policyHash });
  }

  get state(): State {
    return this.#state;
  }

  get context(): RunContext {
    return {
      runId: this.runId,
      mode: this.mode,
      artefacts: { ...this.#artefacts },
      allowedPaths: this.#allowedPaths,
      protectedPaths: this.#policy.protectedPaths,
    };
  }

  audit(): LedgerEntry[] {
    return this.#ledger.entries();
  }

  seal(privateKey: KeyObject): LedgerAnchor {
    return this.#ledger.seal(privateKey);
  }

  /** Every model call goes through the gateway, which asks the run whether the model is allowed. */
  recordModelCall(actor: Actor, model: string, usage: { inputTokens: number; outputTokens: number }): void {
    if (!this.#policy.allowedModels.includes(model)) {
      this.#ledger.append('model.refused', actorLabel(actor), { model });
      throw new GovernanceError(`model ${model} is not allowed by the run policy`);
    }
    this.#ledger.append('model.call', actorLabel(actor), { model, ...usage });
  }

  attach(actor: Actor, artefact: Artefact, opts: { allowedPaths?: string[] } = {}): void {
    this.#assertActive();
    const rule = ATTACH_RULES[artefact.type];
    if (!rule.states.includes(this.#state)) {
      throw new GovernanceError(`artefact "${artefact.type}" cannot be attached in ${this.#state}`);
    }
    if (actor.kind !== rule.by) {
      throw new GovernanceError(`artefact "${artefact.type}" must come from ${rule.by}, not ${actor.kind}`);
    }
    if (actor.kind === 'human') this.#assertMember(actor.id);
    const stored: Artefact = structuredClone(artefact);
    if (artefact.type === 'plan') {
      const paths = (opts.allowedPaths ?? []).map((p) => {
        const n = normalizeRepoPath(p);
        if (n === null) throw new GovernanceError(`invalid path in plan: ${p}`);
        if (isProtected(n, this.#policy.protectedPaths) || (n === '.' && this.mode === 'brownfield')) {
          throw new GovernanceError(`protected path in plan: ${p}`);
        }
        return n;
      });
      if (!paths.length) throw new GovernanceError('a plan must list the paths it may modify');
      this.#allowedPaths = Object.freeze(paths);
    }
    if (artefact.type === 'diff') {
      stored.files = (artefact.files ?? []).map((f) => normalizeRepoPath(f) ?? f);
      this.#freshDiff = true;
      this.#gateResults = null;
    }
    this.#artefacts[artefact.type] = deepFreeze(stored);
    const gateType = GATE_ARTEFACT[this.#state];
    if (gateType === artefact.type) this.#signatures.delete(this.#state);
    this.#ledger.append('artefact.attached', actorLabel(actor), {
      state: this.#state,
      type: artefact.type,
      sha256: artefactHash(stored),
      files: stored.files,
      deleted: stored.deleted,
      allowedPaths: artefact.type === 'plan' ? this.#allowedPaths : undefined,
    });
  }

  /** A person signs the artefact of the current gate, in one of the roles the directory gives them. */
  approve(userId: string, role: Role): void {
    this.#assertActive();
    const required = this.#policy.approvals[this.#state] ?? [];
    if (!required.includes(role)) throw new GovernanceError(`role ${role} does not sign ${this.#state}`);
    this.#assertMember(userId);
    if (!this.#directory.rolesOf(userId).includes(role)) {
      throw new GovernanceError(`${userId} does not hold the role ${role}`);
    }
    const type = GATE_ARTEFACT[this.#state];
    const artefact = type ? this.#artefacts[type] : undefined;
    if (!type || !artefact) throw new GovernanceError(`nothing to sign in ${this.#state}`);
    if (this.#state === 'REVIEW' && !this.#gatesPassedOnCurrentDiff()) {
      throw new GovernanceError('the diff under review has not passed the gates');
    }
    const sigs = this.#signatures.get(this.#state) ?? [];
    if (sigs.some((s) => s.userId === userId && s.role !== role)) {
      throw new GovernanceError(`${userId} already signed ${this.#state} in another role`);
    }
    if (this.#state === 'REVIEW' && this.#policy.separationOfDuties) {
      const intentSigners = (this.#signatures.get('INTENT') ?? []).map((s) => s.userId);
      if (intentSigners.includes(userId)) {
        throw new GovernanceError('separation of duties: the intent signer cannot sign the review');
      }
    }
    const sha = artefactHash(artefact);
    const next = sigs.filter((s) => s.role !== role);
    next.push({ userId, role, sha });
    this.#signatures.set(this.#state, next);
    this.#ledger.append('approval.granted', `human:${userId}`, { state: this.#state, role, sha256: sha });
  }

  /** Run every deterministic gate on the current diff; all must pass. Platform only. */
  async verify(): Promise<GateResult[]> {
    if (this.#state !== 'VERIFY') throw new GovernanceError(`expected state VERIFY, got ${this.#state}`);
    const diff = this.#artefacts.diff;
    if (!diff) throw new GovernanceError('no diff to verify');
    const ctx = this.context;
    const results: GateResult[] = [];
    for (const gate of this.#gates) {
      let r: GateResult;
      try {
        r = await gate.run(ctx);
      } catch (err) {
        r = { gate: gate.name, passed: false, details: `gate crashed: ${String(err)}` };
      }
      results.push(r);
      this.#ledger.append('gate.result', 'system', r);
    }
    this.#gateResults = { sha: artefactHash(diff), results };
    return results;
  }

  transition(to: State, actor: Actor, reason?: string): void {
    this.#assertActive();
    const from = this.#state;
    if (!TRANSITIONS[from].includes(to)) throw new GovernanceError(`illegal transition ${from} -> ${to}`);
    if (actor.kind === 'agent') throw new GovernanceError('agents cannot change the state of a run');
    if (actor.kind === 'human') this.#assertMember(actor.id);

    if (to === 'ABORTED') {
      this.#requireHumanRole(actor, ['tech_lead', 'admin'], from);
      this.#requireReason(reason);
    } else if (to === 'REJECTED') {
      const roles = from === 'ESCALATED' ? (['tech_lead'] as Role[]) : (this.#policy.approvals[from] ?? []);
      this.#requireHumanRole(actor, roles, from);
      this.#requireReason(reason);
    } else if (REVISIONS[from]?.includes(to)) {
      const roles = from === 'ESCALATED' ? (['tech_lead'] as Role[]) : (this.#policy.approvals[from] ?? []);
      this.#requireHumanRole(actor, roles, from);
      this.#requireReason(reason);
      this.#reopen(to);
      if (to === 'REPAIR' && from === 'REVIEW') this.#repairs++;
    } else if (from === 'ESCALATED' && to === 'REPAIR') {
      this.#requireHumanRole(actor, ['tech_lead'], from);
      this.#requireReason(reason);
      this.#extraRepairs++;
      this.#repairs++;
    } else {
      this.#forward(from, to, actor);
    }

    this.#state = to;
    if (to === 'EXECUTE' || to === 'REPAIR') this.#freshDiff = false;
    if (to === 'ABORTED' || to === 'REJECTED') this.#allowedPaths = Object.freeze([]);
    this.#ledger.append('state.transition', actorLabel(actor), { from, to, reason, repairs: this.#repairs });
  }

  #forward(from: State, to: State, actor: Actor): void {
    const humanGate = GATE_ARTEFACT[from] && from !== 'REVIEW';
    if (humanGate) {
      if (actor.kind === 'human') {
        const signers = (this.#signatures.get(from) ?? []).map((s) => s.userId);
        if (!signers.includes(actor.id)) throw new GovernanceError(`only a signer of ${from} or the platform may advance it`);
      }
      this.#assertSigned(from);
      return;
    }
    if (actor.kind !== 'system') throw new GovernanceError(`${from} -> ${to} is performed by the platform only`);
    switch (`${from}>${to}`) {
      case 'EXECUTE>VERIFY':
      case 'REPAIR>VERIFY':
        if (!this.#freshDiff) throw new GovernanceError('no new diff produced in this phase');
        this.#gateResults = null;
        return;
      case 'VERIFY>REVIEW':
        if (!this.#gatesPassedOnCurrentDiff()) throw new GovernanceError('gates have not all passed');
        return;
      case 'VERIFY>REPAIR':
      case 'VERIFY>ESCALATED': {
        if (!this.#gateResults) throw new GovernanceError('gates have not run');
        if (this.#gatesPassedOnCurrentDiff()) throw new GovernanceError('gates passed: nothing to repair');
        const budget = this.#policy.maxRepairAttempts + this.#extraRepairs;
        const exhausted = this.#repairs >= budget;
        if (to === 'REPAIR' && exhausted) throw new GovernanceError('repair budget exhausted: escalate');
        if (to === 'ESCALATED' && !exhausted) throw new GovernanceError('repair budget not exhausted');
        if (to === 'REPAIR') this.#repairs++;
        return;
      }
      case 'REVIEW>DELIVERED': {
        if (!this.#gatesPassedOnCurrentDiff()) throw new GovernanceError('gates have not all passed');
        this.#assertSigned('REVIEW');
        const distinct = new Set([...this.#signatures.values()].flat().map((s) => s.userId));
        if (distinct.size < this.#policy.minDistinctSigners) {
          throw new GovernanceError(
            `${distinct.size} distinct signer(s), the policy requires ${this.#policy.minDistinctSigners}`,
          );
        }
        return;
      }
      default:
        throw new GovernanceError(`unsupported transition ${from} -> ${to}`);
    }
  }

  #assertSigned(state: State): void {
    const type = GATE_ARTEFACT[state];
    const artefact = type ? this.#artefacts[type] : undefined;
    if (!artefact) throw new GovernanceError(`missing artefact "${type}" to leave ${state}`);
    const sha = artefactHash(artefact);
    const sigs = (this.#signatures.get(state) ?? []).filter((s) => s.sha === sha);
    const missing = (this.#policy.approvals[state] ?? []).filter((r) => !sigs.some((s) => s.role === r));
    if (missing.length) throw new GovernanceError(`missing approvals to leave ${state}: ${missing.join(', ')}`);
  }

  #gatesPassedOnCurrentDiff(): boolean {
    const diff = this.#artefacts.diff;
    if (!diff || !this.#gateResults) return false;
    return (
      this.#gateResults.sha === artefactHash(diff) &&
      this.#gateResults.results.length === this.#gates.length &&
      this.#gateResults.results.every((g) => g.passed)
    );
  }

  /** Going back to `to` drops every signature from `to` onwards. */
  #reopen(to: State): void {
    const idx = ORDER.indexOf(to);
    for (const s of ORDER.slice(idx)) this.#signatures.delete(s);
    this.#signatures.delete('REVIEW');
    this.#gateResults = null;
    if (to === 'PLAN' || to === 'SPEC' || to === 'INTENT') {
      this.#repairs = 0;
      this.#extraRepairs = 0;
    }
  }

  #requireHumanRole(actor: Actor, roles: readonly Role[], state: State): void {
    if (actor.kind !== 'human') throw new GovernanceError(`only a person may do this in ${state}`);
    const held = this.#directory.rolesOf(actor.id);
    if (!roles.some((r) => held.includes(r))) {
      throw new GovernanceError(`${actor.id} needs one of [${roles.join(', ')}] in ${state}`);
    }
  }

  #requireReason(reason?: string): void {
    if (!reason || reason.trim().length < 3) throw new GovernanceError('a reason is required');
  }

  #assertMember(userId: string): void {
    if (!this.#directory.rolesOf(userId).length) throw new GovernanceError(`${userId} is not a member`);
  }

  #assertActive(): void {
    if (TERMINAL.includes(this.#state)) throw new GovernanceError(`run is closed (${this.#state})`);
  }
}

/** Simple in-memory directory (tests, CLI). Production resolves members from the database. */
export class MapDirectory implements Directory {
  #roles: Map<string, readonly Role[]>;
  constructor(entries: Record<string, Role[]>) {
    this.#roles = new Map(Object.entries(entries).map(([k, v]) => [k, Object.freeze([...v])]));
  }
  rolesOf(userId: string): readonly Role[] {
    return this.#roles.get(userId) ?? [];
  }
}
