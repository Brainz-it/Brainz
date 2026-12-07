/** Écosystèmes supportés (MVP) : Java (Maven, Gradle), JS/TS (npm, yarn, pnpm), Python (pip, Poetry, uv, Pipenv). */
export type Language = "java" | "javascript" | "python";
export type EcosystemId = "maven" | "gradle" | "npm" | "yarn" | "pnpm" | "pip" | "poetry" | "uv" | "pipenv";

/** Nom d'écosystème au sens OSV (https://ossf.github.io/osv-schema/#affectedpackage-field). */
export type OsvEcosystem = "Maven" | "npm" | "PyPI";

export type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";
export const SEVERITY_RANK: Record<Severity, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, UNKNOWN: 0 };

/** Un projet = un manifeste racine dans le dépôt (monorepo : plusieurs projets). */
export interface Project {
  /** Chemin relatif à la racine du dépôt ("." pour la racine). */
  path: string;
  language: Language;
  ecosystem: EcosystemId;
  osvEcosystem: OsvEcosystem;
  manifests: string[];
  lockfiles: string[];
}

/** Une vulnérabilité trouvée sur un paquet d'un projet. */
export interface Finding {
  id: string; // ex. GHSA-xxxx ou CVE-xxxx
  aliases: string[];
  summary: string;
  severity: Severity;
  cvss?: number;
  projectPath: string;
  osvEcosystem: OsvEcosystem;
  packageName: string; // Maven : "groupId:artifactId"
  installedVersion: string;
  /** Versions corrigées connues (bornes "fixed" OSV). */
  fixedVersions: string[];
  /** Dépendance déclarée directement dans le manifeste (sinon transitive). */
  direct?: boolean;
  source: "osv-scanner" | "claude-sast";
  /** Findings SAST (code source) uniquement. */
  location?: { file: string; line?: number };
  cwe?: string;
  recommendation?: string;
  confidence?: "high" | "medium" | "low";
}

/** Regroupement de findings sur un même paquet d'un même projet => une PR. */
export interface RemediationUnit {
  key: string;
  /** "dependency" : montée de version d'un paquet ; "code" : correction d'une faille dans le code. */
  kind: "dependency" | "code";
  project: Project;
  packageName: string;
  installedVersion: string;
  targetVersion?: string;
  findings: Finding[];
  maxSeverity: Severity;
}

export type RemediationStrategy = "deterministic" | "ai";

export interface RemediationResult {
  unit: RemediationUnit;
  status: "fixed" | "failed" | "skipped";
  strategy?: RemediationStrategy;
  changedFiles: string[];
  verification?: VerificationResult;
  explanation: string;
  costUsd?: number;
  pullRequestUrl?: string;
}

export interface CommandResult {
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface VerificationResult {
  ok: boolean;
  steps: CommandResult[];
  /** Les findings ciblés ont-ils disparu au re-scan ? */
  rescanClean: boolean;
}
