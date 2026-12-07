import { join } from "node:path";
import { z } from "zod";
import { runAgent, type AgentConfig } from "../claude.js";
import { adapterFor } from "../ecosystems/index.js";
import type { Project, RemediationUnit } from "../types.js";

export const AiFixSchema = z.object({
  status: z.enum(["fixed", "not_fixed"]),
  summary: z.string().describe("Résumé en français, pour le corps de la PR"),
  changes: z.array(z.string()).describe("Liste des changements effectués, un par ligne"),
  breakingChanges: z.array(z.string()).describe("Changements d'API ou de comportement que le relecteur doit vérifier"),
  reasonIfNotFixed: z.string().optional(),
});
export type AiFix = z.infer<typeof AiFixSchema>;

/** Binaires que l'agent peut lancer, par écosystème (installation, lockfile, build, tests). */
const BASH_ALLOW: Record<Project["ecosystem"], string[]> = {
  npm: ["npm", "npx"], yarn: ["yarn", "npx"], pnpm: ["pnpm", "npx"],
  maven: ["mvn", "./mvnw"], gradle: ["gradle", "./gradlew"],
  pip: ["python3", "python", "pip", "pip3", "pytest"], poetry: ["poetry", "python3", "pytest"],
  uv: ["uv", "python3", "pytest"], pipenv: ["pipenv", "python3", "pytest"],
};

function describeUnit(u: RemediationUnit): string {
  if (u.kind === "code") {
    const f = u.findings[0]!;
    return [
      `Faille dans le code : ${f.summary} (${f.cwe}, sévérité ${f.severity})`,
      `Fichier : ${f.location?.file}${f.location?.line ? `, ligne ${f.location.line}` : ""}`,
      `Analyse : ${f.recommendation ?? ""}`,
    ].join("\n");
  }
  const cves = u.findings.map((f) => `- ${f.id}${f.aliases.length ? ` (${f.aliases.join(", ")})` : ""} [${f.severity}] : ${f.summary} ; corrigé en : ${f.fixedVersions.join(", ") || "aucune version connue"}`);
  return [
    `Dépendance vulnérable : ${u.packageName}@${u.installedVersion} (écosystème ${u.project.osvEcosystem})`,
    u.targetVersion ? `Version cible suggérée : ${u.targetVersion} (corrige toutes les vulnérabilités ci-dessous)` : "Aucune version corrigée connue : cherche une alternative sûre (montée du parent, remplacement, mitigation dans le code).",
    "Vulnérabilités :",
    ...cves,
  ].join("\n");
}

/** Remédiation par Claude Code (Agent SDK), pour ce que l'étage déterministe ne sait pas faire. */
export async function aiRemediate(repoRoot: string, unit: RemediationUnit, previousAttempt: string | undefined, config: AgentConfig): Promise<{ fix?: AiFix; costUsd: number; error?: string }> {
  const adapter = adapterFor(unit.project.ecosystem);
  const verify = await adapter.verifyCommands(unit.project, join(repoRoot, unit.project.path));
  const bins = BASH_ALLOW[unit.project.ecosystem];
  const r = await runAgent<AiFix>({
    cwd: join(repoRoot, unit.project.path),
    allowedTools: ["Read", "Edit", "Write", "Glob", "Grep", ...bins.map((b) => `Bash(${b}:*)`)],
    schema: z.toJSONSchema(AiFixSchema) as Record<string, unknown>,
    config,
    systemAppend: `Tu corriges des vulnérabilités de sécurité.\n${adapter.aiHints(unit.project)}`,
    prompt: [
      describeUnit(unit),
      previousAttempt ? `\nUne correction automatique simple a été tentée et a échoué :\n${previousAttempt}\n` : "",
      "Objectif : supprimer la vulnérabilité avec le changement le plus petit et le plus sûr possible, sans casser le build ni les tests.",
      `Avant de conclure, vérifie avec : ${verify.map((c) => `\`${[c.cmd, ...c.args].join(" ")}\``).join(", ")}.`,
      "Si tu ne peux pas corriger proprement (pas de version corrigée, changement trop risqué), ne laisse aucune modification et réponds status=not_fixed avec la raison.",
    ].join("\n"),
  });
  if (!r.ok) return { costUsd: r.costUsd, error: r.error };
  const parsed = AiFixSchema.safeParse(r.output);
  if (!parsed.success) return { costUsd: r.costUsd, error: `Sortie de l'agent invalide : ${parsed.error.message}` };
  return { fix: parsed.data, costUsd: r.costUsd };
}
