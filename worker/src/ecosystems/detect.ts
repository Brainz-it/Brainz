import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import type { EcosystemId, Language, OsvEcosystem, Project } from "../types.js";

const IGNORED_DIRS = new Set([
  ".git", "node_modules", ".venv", "venv", "env", "__pycache__", "target", "build", "dist", "out",
  ".gradle", ".idea", ".mvn", ".tox", ".mypy_cache", ".pytest_cache", "site-packages", ".next", ".wasp", "coverage",
]);

interface Rule {
  ecosystem: EcosystemId;
  language: Language;
  osv: OsvEcosystem;
  manifests: string[];
  lockfiles: string[];
  /** Fichier dont la présence est requise pour retenir la règle (en plus d'un manifeste). */
  requires?: string;
}

/**
 * Ordre important : la première règle qui correspond dans un dossier l'emporte par langage
 * (ex. un pyproject.toml avec poetry.lock => poetry, pas pip).
 */
const RULES: Rule[] = [
  { ecosystem: "maven", language: "java", osv: "Maven", manifests: ["pom.xml"], lockfiles: [] },
  { ecosystem: "gradle", language: "java", osv: "Maven", manifests: ["build.gradle.kts", "build.gradle", "settings.gradle.kts", "settings.gradle"], lockfiles: ["gradle.lockfile", "gradle/libs.versions.toml"] },
  { ecosystem: "pnpm", language: "javascript", osv: "npm", manifests: ["package.json"], lockfiles: ["pnpm-lock.yaml"], requires: "pnpm-lock.yaml" },
  { ecosystem: "yarn", language: "javascript", osv: "npm", manifests: ["package.json"], lockfiles: ["yarn.lock"], requires: "yarn.lock" },
  { ecosystem: "npm", language: "javascript", osv: "npm", manifests: ["package.json"], lockfiles: ["package-lock.json", "npm-shrinkwrap.json"] },
  { ecosystem: "poetry", language: "python", osv: "PyPI", manifests: ["pyproject.toml"], lockfiles: ["poetry.lock"], requires: "poetry.lock" },
  { ecosystem: "uv", language: "python", osv: "PyPI", manifests: ["pyproject.toml"], lockfiles: ["uv.lock"], requires: "uv.lock" },
  { ecosystem: "pipenv", language: "python", osv: "PyPI", manifests: ["Pipfile"], lockfiles: ["Pipfile.lock"] },
  { ecosystem: "pip", language: "python", osv: "PyPI", manifests: ["requirements.txt", "requirements.in", "pyproject.toml", "setup.py", "setup.cfg"], lockfiles: [] },
];

/** Détecte les projets dans un dossier donné, à partir de la liste de ses fichiers. */
export function detectInDir(relPath: string, files: Set<string>): Project[] {
  const found = new Map<Language, Project>();
  for (const rule of RULES) {
    if (found.has(rule.language)) continue;
    if (rule.requires && !files.has(rule.requires)) continue;
    const manifests = rule.manifests.filter((m) => files.has(m));
    if (manifests.length === 0) continue;
    // Gradle : un settings.gradle seul n'est un projet que s'il n'y a pas de pom.xml
    found.set(rule.language, {
      path: relPath || ".",
      language: rule.language,
      ecosystem: rule.ecosystem,
      osvEcosystem: rule.osv,
      manifests,
      lockfiles: rule.lockfiles.filter((l) => files.has(l)),
    });
  }
  // Fichiers requirements-*.txt (requirements-dev.txt, …)
  const py = found.get("python");
  if (py?.ecosystem === "pip") {
    for (const f of files) if (/^requirements[-_.].*\.txt$/.test(f) && !py.manifests.includes(f)) py.manifests.push(f);
  }
  return [...found.values()];
}

/**
 * Parcourt le dépôt et retourne les projets Java / JS-TS / Python.
 * Les sous-modules d'un projet Maven/Gradle multi-modules sont rattachés au projet racine
 * (le build se lance depuis la racine).
 */
export async function detectProjects(root: string, maxDepth = 6): Promise<Project[]> {
  const projects: Project[] = [];
  const javaRoots: string[] = [];

  async function walk(dir: string, depth: number) {
    const entries = await readdir(dir, { withFileTypes: true });
    const files = new Set(entries.filter((e) => e.isFile()).map((e) => e.name));
    const rel = relative(root, dir);
    for (const p of detectInDir(rel, files)) {
      if (p.language === "java" && javaRoots.some((r) => r === "." || rel === r || rel.startsWith(r + "/"))) continue;
      if (p.language === "java") javaRoots.push(p.path);
      projects.push(p);
    }
    if (depth >= maxDepth) return;
    for (const e of entries) {
      if (e.isDirectory() && !IGNORED_DIRS.has(e.name) && !e.name.startsWith(".")) {
        await walk(join(dir, e.name), depth + 1);
      }
    }
  }

  if (!(await stat(root)).isDirectory()) throw new Error(`${root} n'est pas un dossier`);
  await walk(root, 0);
  return projects;
}
