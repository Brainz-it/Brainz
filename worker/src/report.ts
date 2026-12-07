import type { Finding, RemediationResult, RemediationUnit } from "./types.js";
import { describeSteps } from "./verify.js";

const SEV_ICON = { CRITICAL: "🟥", HIGH: "🟧", MEDIUM: "🟨", LOW: "🟦", UNKNOWN: "⬜" } as const;

function advisoryLink(f: Finding): string {
  if (f.source === "claude-sast") return f.id;
  return `[${f.id}](https://osv.dev/vulnerability/${encodeURIComponent(f.id)})`;
}

export function branchName(u: RemediationUnit): string {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50);
  const where = u.project.path === "." ? "" : `${slug(u.project.path)}-`;
  return u.kind === "code"
    ? `brainz/fix-${where}${slug(u.findings[0]!.cwe ?? "code")}-${slug(u.packageName)}`
    : `brainz/fix-${where}${slug(u.packageName)}-${slug(u.targetVersion ?? "patch")}`;
}

export function prTitle(u: RemediationUnit): string {
  const scope = u.project.path === "." ? "" : ` (${u.project.path})`;
  if (u.kind === "code") return `fix(security): ${u.findings[0]!.summary} — ${u.findings[0]!.cwe}${scope}`;
  return `fix(deps): ${u.packageName} ${u.installedVersion} → ${u.targetVersion ?? "version sûre"}${scope}`;
}

export function prBody(r: RemediationResult, extra: { aiSummary?: string; changes?: string[]; breaking?: string[] }): string {
  const u = r.unit;
  const lines: string[] = [];
  lines.push(`## ${SEV_ICON[u.maxSeverity]} Correctif de sécurité — sévérité ${u.maxSeverity}`, "");
  if (u.kind === "dependency") {
    lines.push(`**Paquet** : \`${u.packageName}\` (${u.project.osvEcosystem}) — \`${u.installedVersion}\` → \`${u.targetVersion ?? "voir changements"}\``);
  } else {
    const f = u.findings[0]!;
    lines.push(`**Fichier** : \`${f.location?.file}${f.location?.line ? `:${f.location.line}` : ""}\` — ${f.cwe} — confiance ${f.confidence}`);
  }
  lines.push(`**Projet** : \`${u.project.path}\` (${u.project.language}, ${u.project.ecosystem})`, "");
  lines.push("### Vulnérabilités corrigées", "", "| Id | Sévérité | Résumé |", "|---|---|---|");
  for (const f of u.findings) lines.push(`| ${advisoryLink(f)}${f.aliases.length ? `<br><sub>${f.aliases.join(", ")}</sub>` : ""} | ${f.severity}${f.cvss ? ` (${f.cvss})` : ""} | ${f.summary.replace(/\|/g, "\\|")} |`);
  lines.push("", "### Ce qui a été fait", "");
  lines.push(r.strategy === "ai" ? "Correction réalisée par **Claude** (agent de code), puis vérifiée par la plateforme." : "Montée de version **automatique** (sans IA), puis vérifiée par la plateforme.");
  lines.push("", r.explanation);
  if (extra.aiSummary) lines.push("", extra.aiSummary);
  if (extra.changes?.length) lines.push("", ...extra.changes.map((c) => `- ${c}`));
  if (extra.breaking?.length) lines.push("", "### ⚠️ Points à vérifier par le relecteur", "", ...extra.breaking.map((c) => `- ${c}`));
  if (r.verification) {
    lines.push("", "### Vérifications", "", describeSteps(r.verification.steps));
    lines.push(u.kind === "dependency" ? `${r.verification.rescanClean ? "✅" : "⚠️"} Nouveau scan : ${r.verification.rescanClean ? "vulnérabilités absentes" : "vulnérabilités encore détectées"}` : "ℹ️ Faille de code : pas de re-scan automatique, relecture humaine requise.");
  }
  lines.push("", "---", "_PR ouverte en brouillon par Brainz Security. Relisez avant de fusionner : aucune fusion automatique._");
  return lines.join("\n");
}

export function markdownReport(results: RemediationResult[], findingsCount: number): string {
  const rows = results.map((r) => `| ${SEV_ICON[r.unit.maxSeverity]} ${r.unit.maxSeverity} | \`${r.unit.project.path}\` | ${r.unit.kind === "code" ? `${r.unit.findings[0]!.cwe} ${r.unit.packageName}` : `${r.unit.packageName} ${r.unit.installedVersion} → ${r.unit.targetVersion ?? "?"}`} | ${r.status}${r.strategy ? ` (${r.strategy})` : ""} | ${r.pullRequestUrl ?? "—"} |`);
  return [
    "# Rapport de remédiation", "",
    `${findingsCount} vulnérabilité(s) détectée(s), ${results.length} unité(s) traitée(s), ${results.filter((r) => r.status === "fixed").length} corrigée(s).`, "",
    "| Sévérité | Projet | Cible | Statut | PR |", "|---|---|---|---|---|", ...rows,
  ].join("\n");
}
