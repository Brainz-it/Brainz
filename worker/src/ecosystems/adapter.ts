import type { Finding, Project } from "../types.js";

export interface UpgradeRequest {
  repoRoot: string;
  project: Project;
  packageName: string;
  fromVersion: string;
  toVersion: string;
  findings: Finding[];
}

export interface UpgradeOutcome {
  /** false => l'adaptateur ne sait pas faire ce cas de façon sûre ; on passe la main à Claude. */
  applied: boolean;
  changedFiles: string[];
  note: string;
}

export interface Command {
  cmd: string;
  args: string[];
  /** Commande facultative : on l'ignore si l'outil ou la cible n'existe pas. */
  optional?: boolean;
}

/** Adaptateur par écosystème : la seule partie spécifique au langage. */
export interface EcosystemAdapter {
  /** Montée de version déterministe (sans IA) du paquet vulnérable. */
  upgrade(req: UpgradeRequest): Promise<UpgradeOutcome>;
  /** Commandes de vérification (installation, build, tests) lancées dans le dossier du projet. */
  verifyCommands(project: Project, projectDir: string): Promise<Command[]>;
  /** Consignes spécifiques données à Claude pour cet écosystème. */
  aiHints(project: Project): string;
}
