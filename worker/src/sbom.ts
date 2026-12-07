import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { run, succeeded, tail } from "./exec.js";
import type { Project } from "./types.js";

const CDXGEN_TYPE: Record<Project["language"], string> = { java: "java", javascript: "js", python: "python" };

export interface SbomResult {
  project: Project;
  file: string;
  components: number;
  ok: boolean;
  error?: string;
}

/**
 * Génère un SBOM CycloneDX par projet avec cdxgen (OWASP), qui couvre Maven, Gradle, npm/yarn/pnpm,
 * pip/Poetry/uv/Pipenv. `--required-only` n'est pas utilisé : on veut aussi les dépendances de dev.
 */
export async function generateSbom(repoRoot: string, project: Project, outDir: string): Promise<SbomResult> {
  await mkdir(outDir, { recursive: true });
  const file = join(outDir, `sbom-${project.path.replace(/[\/.]+/g, "_") || "root"}-${project.ecosystem}.cdx.json`);
  const r = await run("cdxgen", ["-t", CDXGEN_TYPE[project.language], "--spec-version", "1.6", "--no-recurse", "-o", file, "."], {
    cwd: join(repoRoot, project.path),
    timeoutMs: 15 * 60_000,
    env: { CDXGEN_NO_BANNER: "true", FETCH_LICENSE: "false" },
  });
  if (!succeeded(r)) return { project, file, components: 0, ok: false, error: tail(r.stderr || r.stdout, 1500) };
  try {
    const bom = JSON.parse(await readFile(file, "utf8"));
    return { project, file, components: bom.components?.length ?? 0, ok: true };
  } catch (e) {
    return { project, file, components: 0, ok: false, error: `SBOM illisible : ${e}` };
  }
}
