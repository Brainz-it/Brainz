/** greenfield: new product from an intent. brownfield: change to an existing codebase. */
export type Mode = 'greenfield' | 'brownfield';

export type State =
  | 'CONTEXT'
  | 'INTENT'
  | 'SPEC'
  | 'PLAN'
  | 'EXECUTE'
  | 'VERIFY'
  | 'REPAIR'
  | 'ESCALATED'
  | 'REVIEW'
  | 'DELIVERED'
  | 'REJECTED'
  | 'ABORTED';

/** Roles held by people. Agents and the platform never hold a role. */
export type Role = 'product_owner' | 'architect' | 'tech_lead' | 'security' | 'admin';

/** Who performs an action. Roles are never taken from the caller: they come from the Directory. */
export type Actor = { kind: 'human'; id: string } | { kind: 'agent'; id: string } | { kind: 'system' };

/** Server-side source of truth for organisation members and their roles. */
export interface Directory {
  rolesOf(userId: string): readonly Role[];
}

export type ArtefactType = 'context' | 'intent' | 'spec' | 'plan' | 'diff';

export interface Artefact {
  type: ArtefactType;
  content: string;
  /** diff: every path touched, computed by the sandbox (never declared by an agent). */
  files?: string[];
  /** diff: paths deleted by the change. */
  deleted?: string[];
}

export interface GateResult {
  gate: string;
  passed: boolean;
  details?: string;
}

/** A deterministic check run in the sandbox (build, tests, SAST, diff scope...). */
export interface Gate {
  name: string;
  run(ctx: RunContext): GateResult | Promise<GateResult>;
}

export interface RunContext {
  readonly runId: string;
  readonly mode: Mode;
  readonly artefacts: Readonly<Partial<Record<ArtefactType, Readonly<Artefact>>>>;
  /** Paths the signed plan allows the agent to modify ("." = whole repo). */
  readonly allowedPaths: readonly string[];
  /** Paths no plan may include (CI, gate config, agent settings...). */
  readonly protectedPaths: readonly string[];
}

export interface Policy {
  /** Roles whose signature is required to leave a given state. */
  approvals: Partial<Record<State, Role[]>>;
  gates: Gate[];
  maxRepairAttempts: number;
  allowedModels: string[];
  /** The person who signed the intent cannot sign the review. */
  separationOfDuties: boolean;
  /** Minimum number of different people who must have signed before delivery. */
  minDistinctSigners: number;
  /** Path prefixes ("dir/") or exact paths no plan may include; a bare file name matches at any depth. */
  protectedPaths: string[];
}
