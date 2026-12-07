import { join } from "node:path";
import { z } from "zod";
import { runAgent, type AgentConfig } from "./claude.js";
import type { Finding, Project, Severity } from "./types.js";

const SastSchema = z.object({
  findings: z.array(z.object({
    title: z.string(),
    severity: z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]),
    cwe: z.string().describe("Identifiant CWE, ex. CWE-89"),
    file: z.string().describe("Chemin relatif au dossier du projet"),
    line: z.number().int().optional(),
    description: z.string().describe("Pourquoi c'est exploitable : source non fiable -> sink dangereux"),
    recommendation: z.string(),
    confidence: z.enum(["high", "medium", "low"]),
  })),
});
type SastOutput = z.infer<typeof SastSchema>;

const LANG_FOCUS: Record<Project["language"], string> = {
  java: "Java (Spring, JAX-RS, servlets) : injection SQL/JPQL/LDAP, désérialisation non sûre, XXE, SSRF, path traversal, Spring Security mal configuré, crypto faible.",
  javascript: "TypeScript/JavaScript (Node, Express, React, Next) : injection SQL/NoSQL, XSS (dangerouslySetInnerHTML, innerHTML), prototype pollution, SSRF, path traversal, child_process, JWT mal vérifiés, auth manquante sur des routes.",
  python: "Python (Django, Flask, FastAPI) : injection SQL (f-strings dans les requêtes), pickle/yaml.load, subprocess shell=True, SSRF, path traversal, Jinja2 sans échappement, DEBUG en prod.",
};

/**
 * Analyse de code source par Claude, en lecture seule (Read/Glob/Grep uniquement).
 * Inspirée de la revue de sécurité de Claude Code (/security-review) : on vise les failles
 * exploitables à haute confiance, pas le style.
 */
export async function sastProject(repoRoot: string, project: Project, config: AgentConfig): Promise<{ findings: Finding[]; costUsd: number; error?: string }> {
  const r = await runAgent<SastOutput>({
    cwd: join(repoRoot, project.path),
    allowedTools: ["Read", "Glob", "Grep"],
    schema: z.toJSONSchema(SastSchema) as Record<string, unknown>,
    config,
    systemAppend: "Tu es un auditeur de sécurité applicative senior. Tu n'as que des outils de lecture.",
    prompt: [
      `Fais une revue de sécurité du code de ce projet (${project.language}, ${project.ecosystem}).`,
      `Points d'attention : ${LANG_FOCUS[project.language]}`,
      "Méthode : repère les points d'entrée (routes, contrôleurs, handlers, CLI), suis les données non fiables jusqu'aux sinks dangereux.",
      "Ne rapporte que des vulnérabilités réellement exploitables, avec un chemin d'attaque concret. Exclus : tests, exemples, code mort, problèmes de style, dépendances vulnérables (traitées ailleurs), déni de service théorique.",
      "Si tu n'es pas sûr, mets confidence à low. Une liste vide est une réponse valable.",
    ].join("\n"),
  });
  if (!r.ok || !r.output) return { findings: [], costUsd: r.costUsd, error: r.error ?? "Sortie structurée absente" };
  const parsed = SastSchema.safeParse(r.output);
  if (!parsed.success) return { findings: [], costUsd: r.costUsd, error: `Sortie SAST invalide : ${parsed.error.message}` };
  return {
    costUsd: r.costUsd,
    findings: parsed.data.findings.map((f, i) => ({
      id: `SAST-${f.cwe}-${i + 1}`,
      aliases: [f.cwe],
      summary: f.title,
      severity: f.severity as Severity,
      projectPath: project.path,
      osvEcosystem: project.osvEcosystem,
      packageName: f.file,
      installedVersion: "",
      fixedVersions: [],
      source: "claude-sast",
      location: { file: f.file, line: f.line },
      cwe: f.cwe,
      recommendation: `${f.description}\n\nRecommandation : ${f.recommendation}`,
      confidence: f.confidence,
    })),
  };
}
