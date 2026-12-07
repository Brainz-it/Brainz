import { join, relative } from "node:path";
import type { Project } from "../types.js";
import type { Command, EcosystemAdapter, UpgradeOutcome, UpgradeRequest } from "./adapter.js";
import { escapeRegExp, exists, findFiles, read, write } from "./fsutil.js";

/** Notation compacte "group:artifact:version" dans build.gradle(.kts). */
export function bumpGradleBuild(content: string, name: string, version: string): { content: string; changed: boolean } {
  let changed = false;
  const re = new RegExp(`(["'])${escapeRegExp(name)}:([^"':$]+)((?::[^"']*)?)\\1`, "g");
  let out = content.replace(re, (m, q, _v, classifier) => { changed = true; return `${q}${name}:${version}${classifier}${q}`; });
  // Notation map : group: 'g', name: 'a', version: '1.0'  /  group = "g", name = "a", version = "1.0"
  const [g, a] = name.split(":");
  const mapRe = new RegExp(`(group\\s*[:=]\\s*["']${escapeRegExp(g!)}["']\\s*,\\s*name\\s*[:=]\\s*["']${escapeRegExp(a!)}["']\\s*,\\s*version\\s*[:=]\\s*)(["'])[^"'$]+\\2`, "g");
  out = out.replace(mapRe, (_m, lhs, q) => { changed = true; return `${lhs}${q}${version}${q}`; });
  return { content: out, changed };
}

/** Catalogue de versions gradle/libs.versions.toml. */
export function bumpVersionCatalog(toml: string, name: string, version: string): { content: string; changed: boolean } {
  let changed = false;
  const [g, a] = name.split(":");
  const refs = new Set<string>();
  const libLine = new RegExp(`^.*(?:module\\s*=\\s*["']${escapeRegExp(name)}["']|group\\s*=\\s*["']${escapeRegExp(g!)}["']\\s*,\\s*name\\s*=\\s*["']${escapeRegExp(a!)}["']).*$`, "gm");
  let out = toml.replace(libLine, (line) => {
    const ref = line.match(/version\.ref\s*=\s*["']([^"']+)["']/);
    if (ref) { refs.add(ref[1]!); return line; }
    return line.replace(/(version\s*=\s*)(["'])[^"']*\2/, (_m, lhs, q) => { changed = true; return `${lhs}${q}${version}${q}`; });
  });
  // Notation compacte dans le catalogue : lib = "g:a:1.0"
  out = out.replace(new RegExp(`(["'])${escapeRegExp(name)}:[^"':]+\\1`, "g"), (_m, q) => { changed = true; return `${q}${name}:${version}${q}`; });
  for (const ref of refs) {
    out = out.replace(new RegExp(`(\\[versions\\][\\s\\S]*?^\\s*${escapeRegExp(ref)}\\s*=\\s*)(["'])[^"']*\\2`, "m"), (_m, lhs, q) => { changed = true; return `${lhs}${q}${version}${q}`; });
  }
  return { content: out, changed };
}

export const gradleAdapter: EcosystemAdapter = {
  async upgrade(req: UpgradeRequest): Promise<UpgradeOutcome> {
    const dir = join(req.repoRoot, req.project.path);
    const builds = await findFiles(dir, ["build.gradle", "build.gradle.kts"]);
    const catalogs = await findFiles(dir, ["libs.versions.toml"]);
    const changed: string[] = [];
    for (const f of builds) {
      const r = bumpGradleBuild(await read(f), req.packageName, req.toVersion);
      if (r.changed) { await write(f, r.content); changed.push(f); }
    }
    for (const f of catalogs) {
      const r = bumpVersionCatalog(await read(f), req.packageName, req.toVersion);
      if (r.changed) { await write(f, r.content); changed.push(f); }
    }
    if (changed.length === 0) {
      // Transitive : la bonne réponse (constraints, platform/BOM, montée du parent) dépend du build => Claude
      return { applied: false, changedFiles: [], note: `\`${req.packageName}\` n'est pas déclaré directement : contrainte Gradle déléguée à Claude.` };
    }
    // Lockfile Gradle éventuel
    if (req.project.lockfiles.includes("gradle.lockfile")) changed.push(join(dir, "gradle.lockfile"));
    return { applied: true, changedFiles: changed.map((f) => relative(req.repoRoot, f)), note: `\`${req.packageName}\` monté en ${req.toVersion}.` };
  },

  async verifyCommands(project: Project, dir: string): Promise<Command[]> {
    const gradle = (await exists(join(dir, "gradlew"))) ? "./gradlew" : "gradle";
    const lock = project.lockfiles.includes("gradle.lockfile") ? ["--write-locks"] : [];
    return [{ cmd: gradle, args: ["build", "--no-daemon", "-q", ...lock] }];
  },

  aiHints(): string {
    return [
      "Projet Java/Kotlin avec Gradle.",
      "Les versions peuvent être dans build.gradle(.kts), gradle/libs.versions.toml ou gradle.properties.",
      "Pour une dépendance transitive, ajoute une contrainte dans le module qui l'utilise : dependencies { constraints { implementation(\"g:a:v\") { because(\"CVE…\") } } }, ou monte le BOM/platform qui la gère.",
      "Si l'API change, adapte le code Java/Kotlin et lance `./gradlew build`.",
    ].join("\n");
  },
};
