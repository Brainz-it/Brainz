import { join } from "node:path";
import { run, succeeded } from "./exec.js";
import { adapterFor } from "./ecosystems/index.js";
import type { CommandResult, Project } from "./types.js";

/** Lance installation + build + tests du projet. Une commande facultative absente (code 127) est ignorée. */
export async function verifyProject(repoRoot: string, project: Project, timeoutMs: number): Promise<{ ok: boolean; steps: CommandResult[] }> {
  const dir = join(repoRoot, project.path);
  const steps: CommandResult[] = [];
  for (const c of await adapterFor(project.ecosystem).verifyCommands(project, dir)) {
    const r = await run(c.cmd, c.args, { cwd: dir, timeoutMs });
    if (c.optional && r.exitCode === 127) continue;
    steps.push(r);
    if (!succeeded(r)) return { ok: false, steps };
  }
  return { ok: true, steps };
}

export function describeSteps(steps: CommandResult[]): string {
  return steps.map((s) => `${s.exitCode === 0 ? "✅" : "❌"} \`${s.command}\``).join("\n");
}
