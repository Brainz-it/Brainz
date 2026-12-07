import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { run, succeeded, tail } from "../exec.js";
import type { Project } from "../types.js";
import type { Command, EcosystemAdapter, UpgradeOutcome, UpgradeRequest } from "./adapter.js";
import { escapeRegExp, exists, read, write } from "./fsutil.js";

/** Normalisation PEP 503 : "Django_REST.framework" == "django-rest-framework". */
export function normalizeName(n: string): string {
  return n.toLowerCase().replace(/[-_.]+/g, "-");
}

/** Regex qui reconnaît le nom d'un paquet quelle que soit sa graphie (-, _, ., casse). */
function nameRegex(name: string): string {
  return normalizeName(name).split("-").map(escapeRegExp).join("[-_.]+");
}

/**
 * Met à jour une ligne de requirements.txt :
 *  - "pkg==1.0" -> "pkg==<cible>" ; toute autre contrainte -> "pkg>=<cible>"
 *  - conserve extras ("pkg[security]"), marqueurs d'environnement (";") et commentaires.
 */
export function bumpRequirements(content: string, name: string, version: string): { content: string; changed: boolean } {
  const re = new RegExp(`^(\\s*)(${nameRegex(name)})(\\[[^\\]]*\\])?(?=\\s*(?:[=<>!~;#]|$))\\s*([^;#\\n]*?)(\\s*(?:;[^#\\n]*)?)(\\s*#.*)?$`, "gim");
  let changed = false;
  const out = content.replace(re, (line, indent, pkg, extras = "", spec: string, marker = "", comment = "") => {
    if (/^\s*-/.test(line)) return line; // -r, -e, --hash : on ne touche pas
    const op = spec.trim().startsWith("==") ? "==" : ">=";
    changed = true;
    return `${indent}${pkg}${extras}${op}${version}${marker}${comment}`;
  });
  return { content: out, changed };
}

/** Met à jour une dépendance PEP 621 (`dependencies = ["pkg>=1"]`) ou Poetry (`pkg = "^1.0"`) dans pyproject.toml. */
export function bumpPyproject(content: string, name: string, version: string, poetry: boolean): { content: string; changed: boolean } {
  let changed = false;
  const n = nameRegex(name);
  // PEP 621 / uv / PDM : chaînes "pkg[extra] >=1.0 ; marker"
  let out = content.replace(new RegExp(`(["'])(${n})(\\[[^\\]]*\\])?(?=\\s*(?:[=<>!~;]|["']))\\s*(==|>=|~=|<=|>|<|!=)?\\s*((?:(?!\\1)[^;,])*)((?:(?!\\1)[^\\n])*)\\1`, "gi"),
    (m, q, pkg, extras = "", op, ver, rest) => {
      if (!op && !ver) return m; // nom seul, sans contrainte : rien à faire ici
      changed = true;
      // On garde le marqueur d'environnement mais on retire les autres bornes (ex. ",<2") qui pourraient exclure la cible
      const marker = (rest as string).match(/\s*;.*/)?.[0] ?? "";
      return `${q}${pkg}${extras}${op === "==" ? "==" : ">="}${version}${marker}${q}`;
    });
  if (poetry) {
    // Poetry : pkg = "^1.2"  ou  pkg = { version = "^1.2", extras = [...] }
    out = out.replace(new RegExp(`^(\\s*${n}\\s*=\\s*)(["'])([\\^~>=<]*)[^"']*\\2`, "gim"), (_m, lhs, q, prefix) => {
      changed = true;
      return `${lhs}${q}${prefix || "^"}${version}${q}`;
    });
    out = out.replace(new RegExp(`^(\\s*${n}\\s*=\\s*\\{[^}\\n]*version\\s*=\\s*)(["'])([\\^~>=<]*)[^"']*\\2`, "gim"), (_m, lhs, q, prefix) => {
      changed = true;
      return `${lhs}${q}${prefix || "^"}${version}${q}`;
    });
  }
  return { content: out, changed };
}

function lockCommand(p: Project, name: string): Command | undefined {
  switch (p.ecosystem) {
    case "poetry": return { cmd: "poetry", args: ["lock"] };
    case "uv": return { cmd: "uv", args: ["lock", "--upgrade-package", name] };
    case "pipenv": return { cmd: "pipenv", args: ["lock"] };
    default: return undefined;
  }
}

export const pythonAdapter: EcosystemAdapter = {
  async upgrade(req: UpgradeRequest): Promise<UpgradeOutcome> {
    const dir = join(req.repoRoot, req.project.path);
    const changed: string[] = [];
    const isPoetry = req.project.ecosystem === "poetry";

    for (const m of req.project.manifests) {
      const file = join(dir, m);
      const content = await read(file);
      const res = m === "pyproject.toml"
        ? bumpPyproject(content, req.packageName, req.toVersion, isPoetry)
        : m.endsWith(".txt") || m.endsWith(".in")
          ? bumpRequirements(content, req.packageName, req.toVersion)
          : { content, changed: false };
      if (res.changed) { await write(file, res.content); changed.push(file); }
    }

    if (changed.length === 0) {
      // Dépendance transitive : on ne sait l'épingler de façon sûre que dans un requirements.txt
      if (req.project.ecosystem === "pip" && req.project.manifests.includes("requirements.txt")) {
        const file = join(dir, "requirements.txt");
        const content = await read(file);
        await write(file, `${content.replace(/\n*$/, "\n")}${req.packageName}>=${req.toVersion}  # brainz: correctif de sécurité (dépendance transitive)\n`);
        changed.push(file);
      } else {
        return { applied: false, changedFiles: [], note: `\`${req.packageName}\` n'est pas déclaré directement : épinglage transitif délégué à Claude.` };
      }
    }

    const lock = lockCommand(req.project, req.packageName);
    if (lock) {
      const r = await run(lock.cmd, lock.args, { cwd: dir, timeoutMs: 10 * 60_000 });
      if (!succeeded(r)) return { applied: false, changedFiles: [], note: `Échec de \`${r.command}\` :\n${tail(r.stderr || r.stdout, 1500)}` };
      changed.push(...req.project.lockfiles.map((l) => join(dir, l)));
    }
    return {
      applied: true,
      changedFiles: changed.map((f) => relative(req.repoRoot, f)),
      note: `\`${req.packageName}\` monté en ${req.toVersion}.`,
    };
  },

  async verifyCommands(project: Project, dir: string): Promise<Command[]> {
    const hasTests = (await exists(join(dir, "tests"))) || (await exists(join(dir, "test"))) || (await exists(join(dir, "pytest.ini"))) || (await exists(join(dir, "conftest.py")));
    switch (project.ecosystem) {
      case "poetry":
        return [{ cmd: "poetry", args: ["install", "--no-interaction"] }, ...(hasTests ? [{ cmd: "poetry", args: ["run", "pytest", "-q"] }] : [])];
      case "uv":
        return [{ cmd: "uv", args: ["sync"] }, ...(hasTests ? [{ cmd: "uv", args: ["run", "pytest", "-q"] }] : [])];
      case "pipenv":
        return [{ cmd: "pipenv", args: ["install", "--dev", "--deploy"] }, ...(hasTests ? [{ cmd: "pipenv", args: ["run", "pytest", "-q"] }] : [])];
      default: {
        // Environnement virtuel isolé HORS du dépôt (pour ne jamais le committer)
        const venv = join(tmpdir(), `brainz-venv-${createHash("sha1").update(dir).digest("hex").slice(0, 12)}`);
        const py = join(venv, "bin", "python");
        const cmds: Command[] = [{ cmd: "python3", args: ["-m", "venv", "--clear", venv] }];
        for (const m of project.manifests.filter((f) => f.endsWith(".txt"))) cmds.push({ cmd: py, args: ["-m", "pip", "install", "-q", "-r", m] });
        if (project.manifests.some((m) => m === "pyproject.toml" || m === "setup.py")) cmds.push({ cmd: py, args: ["-m", "pip", "install", "-q", "."] });
        if (hasTests) cmds.push({ cmd: py, args: ["-m", "pip", "install", "-q", "pytest"] }, { cmd: py, args: ["-m", "pytest", "-q"] });
        else cmds.push({ cmd: py, args: ["-c", "import ast,pathlib\nfor p in pathlib.Path('.').rglob('*.py'):\n    ast.parse(p.read_bytes(), str(p))"] });
        return cmds;
      }
    }
  },

  aiHints(project: Project): string {
    return [
      `Projet Python géré avec ${project.ecosystem}.`,
      "Modifie la contrainte dans le manifeste (requirements*.txt, pyproject.toml, Pipfile) et régénère le lockfile avec l'outil du projet (poetry lock, uv lock, pipenv lock).",
      "Pour une dépendance transitive, ajoute une contrainte minimale explicite dans le manifeste.",
      "Si l'API change, adapte les imports et appels Python, puis lance pytest.",
    ].join("\n");
  },
};
