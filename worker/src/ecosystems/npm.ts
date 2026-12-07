import { join, relative } from "node:path";
import { run, succeeded, tail } from "../exec.js";
import type { Project } from "../types.js";
import type { Command, EcosystemAdapter, UpgradeOutcome, UpgradeRequest } from "./adapter.js";
import { exists, read, write } from "./fsutil.js";

const DEP_SECTIONS = ["dependencies", "devDependencies", "optionalDependencies"] as const;

type PackageJson = Record<string, any>;

/** Met à jour la contrainte d'une dépendance directe en conservant le préfixe (^, ~, exact). */
export function bumpDirect(pkg: PackageJson, name: string, version: string): boolean {
  let changed = false;
  for (const section of DEP_SECTIONS) {
    const spec: unknown = pkg[section]?.[name];
    if (typeof spec !== "string") continue;
    // Les specs non-semver (git, file:, workspace:, alias npm:) ne sont pas modifiées automatiquement
    if (/^(git|file:|link:|workspace:|npm:|https?:)/.test(spec)) continue;
    const prefix = spec.match(/^\s*(\^|~|>=)?/)?.[1] ?? "";
    pkg[section][name] = `${prefix}${version}`;
    changed = true;
  }
  return changed;
}

/** Force une version de dépendance transitive (overrides npm, resolutions yarn, pnpm.overrides). */
export function addOverride(pkg: PackageJson, ecosystem: Project["ecosystem"], name: string, version: string): void {
  if (ecosystem === "yarn") {
    pkg.resolutions = { ...(pkg.resolutions ?? {}), [name]: version };
  } else if (ecosystem === "pnpm") {
    pkg.pnpm = { ...(pkg.pnpm ?? {}), overrides: { ...(pkg.pnpm?.overrides ?? {}), [name]: version } };
  } else {
    pkg.overrides = { ...(pkg.overrides ?? {}), [name]: version };
  }
}

function lockCommand(ecosystem: Project["ecosystem"]): Command {
  switch (ecosystem) {
    case "pnpm": return { cmd: "pnpm", args: ["install", "--lockfile-only", "--ignore-scripts"] };
    case "yarn": return { cmd: "yarn", args: ["install", "--ignore-scripts"] };
    default: return { cmd: "npm", args: ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"] };
  }
}

function detectIndent(raw: string): string {
  return raw.match(/^[ \t]+(?=")/m)?.[0] ?? "  ";
}

export const npmAdapter: EcosystemAdapter = {
  async upgrade(req: UpgradeRequest): Promise<UpgradeOutcome> {
    const dir = join(req.repoRoot, req.project.path);
    const file = join(dir, "package.json");
    const raw = await read(file);
    const pkg = JSON.parse(raw) as PackageJson;
    const direct = bumpDirect(pkg, req.packageName, req.toVersion);
    if (!direct) addOverride(pkg, req.project.ecosystem, req.packageName, req.toVersion);
    await write(file, JSON.stringify(pkg, null, detectIndent(raw)) + (raw.endsWith("\n") ? "\n" : ""));

    const lock = lockCommand(req.project.ecosystem);
    const r = await run(lock.cmd, lock.args, { cwd: dir, timeoutMs: 10 * 60_000 });
    if (!succeeded(r)) {
      return { applied: false, changedFiles: [], note: `Échec de la régénération du lockfile (${r.command}) :\n${tail(r.stderr || r.stdout, 1500)}` };
    }
    const changed = [file, ...req.project.lockfiles.map((l) => join(dir, l))].map((f) => relative(req.repoRoot, f));
    return {
      applied: true,
      changedFiles: changed,
      note: direct
        ? `Dépendance directe \`${req.packageName}\` montée en ${req.toVersion}.`
        : `Dépendance transitive \`${req.packageName}\` forcée en ${req.toVersion} (${req.project.ecosystem === "yarn" ? "resolutions" : req.project.ecosystem === "pnpm" ? "pnpm.overrides" : "overrides"}).`,
    };
  },

  async verifyCommands(project: Project, dir: string): Promise<Command[]> {
    const pkg = JSON.parse(await read(join(dir, "package.json"))) as PackageJson;
    const pm = project.ecosystem === "npm" ? "npm" : project.ecosystem;
    const cmds: Command[] = [];
    if (pm === "npm") cmds.push((await exists(join(dir, "package-lock.json"))) ? { cmd: "npm", args: ["ci", "--ignore-scripts", "--no-audit", "--no-fund"] } : { cmd: "npm", args: ["install", "--ignore-scripts", "--no-audit", "--no-fund"] });
    else if (pm === "pnpm") cmds.push({ cmd: "pnpm", args: ["install", "--frozen-lockfile", "--ignore-scripts"] });
    else cmds.push({ cmd: "yarn", args: ["install", "--ignore-scripts"] });
    const scripts = pkg.scripts ?? {};
    if (scripts.build) cmds.push({ cmd: pm, args: ["run", "build"] });
    else if (await exists(join(dir, "tsconfig.json"))) cmds.push({ cmd: "npx", args: ["--no-install", "tsc", "--noEmit"], optional: true });
    if (scripts.test && !/no test specified/.test(scripts.test)) cmds.push({ cmd: pm, args: ["test"] });
    return cmds;
  },

  aiHints(project: Project): string {
    return [
      `Projet JavaScript/TypeScript géré avec ${project.ecosystem}.`,
      "Pour une dépendance directe : modifie package.json puis régénère le lockfile avec le gestionnaire du projet (jamais à la main).",
      "Pour une dépendance transitive : préfère monter la dépendance directe qui la tire ; à défaut utilise overrides (npm), resolutions (yarn) ou pnpm.overrides.",
      "Si la nouvelle version change l'API (version majeure), adapte le code TypeScript/JavaScript appelant et vérifie avec tsc et les tests.",
    ].join("\n");
  },
};
