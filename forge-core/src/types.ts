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
  | 'REVIEW'
  | 'DELIVERED'
  | 'REJECTED';

export type Role = 'product_owner' | 'architect' | 'tech_lead' | 'security' | 'agent' | 'system';

export interface Actor {
  id: string;
  role: Role;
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

export interface Artefact {
  type: 'context' | 'intent' | 'spec' | 'plan' | 'diff' | 'report';
  content: string;
  /** Files the agent touched (for diff artefacts). */
  files?: string[];
}

export interface RunContext {
  runId: string;
  mode: Mode;
  artefacts: Partial<Record<Artefact['type'], Artefact>>;
  /** Paths the approved plan allows the agent to modify ("." = whole repo). */
  allowedPaths: string[];
}

export interface Policy {
  /** Roles required to approve leaving a given state. */
  approvals: Partial<Record<State, Role[]>>;
  gates: Gate[];
  maxRepairAttempts: number;
  allowedModels: string[];
  /** If true, the actor who signed the intent cannot approve REVIEW. */
  separationOfDuties: boolean;
}
