import type { Finding, Project, RemediationUnit, Severity } from "../types.js";
import { SEVERITY_RANK } from "../types.js";
import { maxVersion, pickTargetVersion } from "../versions.js";

export interface PlanOptions {
  minSeverity: Severity;
  maxUnits: number;
  /** Les findings SAST de confiance "low" ne donnent pas lieu à une PR. */
  minSastConfidence: "high" | "medium" | "low";
}

const CONF_RANK = { high: 3, medium: 2, low: 1 } as const;

/**
 * Regroupe les findings en unités de remédiation (une unité = une PR) :
 *  - dépendances : une par (projet, paquet), version cible = celle qui corrige TOUTES ses CVE ;
 *  - code : une par finding SAST.
 * Trie par sévérité décroissante puis CVSS, et applique les plafonds.
 */
export function planRemediations(findings: Finding[], projects: Project[], opts: PlanOptions): RemediationUnit[] {
  const byProject = new Map(projects.map((p) => [p.path, p]));
  const units = new Map<string, RemediationUnit>();

  for (const f of findings) {
    if (SEVERITY_RANK[f.severity] < SEVERITY_RANK[opts.minSeverity]) continue;
    const project = byProject.get(f.projectPath);
    if (!project) continue;
    if (f.source === "claude-sast") {
      if (CONF_RANK[f.confidence ?? "low"] < CONF_RANK[opts.minSastConfidence]) continue;
      const key = `code:${project.path}:${f.location?.file}:${f.cwe}:${f.location?.line ?? ""}`;
      units.set(key, { key, kind: "code", project, packageName: f.location?.file ?? f.packageName, installedVersion: "", findings: [f], maxSeverity: f.severity });
      continue;
    }
    const key = `dep:${project.path}:${f.packageName}@${f.installedVersion}`;
    const u = units.get(key) ?? { key, kind: "dependency" as const, project, packageName: f.packageName, installedVersion: f.installedVersion, findings: [], maxSeverity: "UNKNOWN" as Severity };
    u.findings.push(f);
    if (SEVERITY_RANK[f.severity] > SEVERITY_RANK[u.maxSeverity]) u.maxSeverity = f.severity;
    units.set(key, u);
  }

  for (const u of units.values()) {
    if (u.kind !== "dependency") continue;
    const targets = u.findings.map((f) => pickTargetVersion(u.installedVersion, f.fixedVersions)?.version);
    // Si une des CVE n'a pas de correctif connu, on cible quand même les autres ; Claude jugera.
    const known = targets.filter((t): t is string => !!t);
    u.targetVersion = known.length ? maxVersion(known) : undefined;
  }

  const maxCvss = (u: RemediationUnit) => Math.max(0, ...u.findings.map((f) => f.cvss ?? 0));
  return [...units.values()]
    .sort((a, b) => SEVERITY_RANK[b.maxSeverity] - SEVERITY_RANK[a.maxSeverity] || maxCvss(b) - maxCvss(a))
    .slice(0, opts.maxUnits);
}
