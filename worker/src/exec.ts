import { spawn } from "node:child_process";
import type { CommandResult } from "./types.js";

export interface RunOptions {
  cwd: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  /** Les codes de sortie considérés comme un succès (osv-scanner sort en 1 s'il trouve des vulnérabilités). */
  okExitCodes?: number[];
}

const MAX_OUTPUT = 2_000_000;

/** Lance une commande sans shell (pas d'injection), capture stdout/stderr. */
export function run(cmd: string, args: string[], opts: RunOptions): Promise<CommandResult> {
  const command = [cmd, ...args].join(" ");
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd: opts.cwd,
      env: { ...process.env, ...opts.env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => { if (stdout.length < MAX_OUTPUT) stdout += d; });
    child.stderr.on("data", (d) => { if (stderr.length < MAX_OUTPUT) stderr += d; });
    const timer = opts.timeoutMs
      ? setTimeout(() => { stderr += `\n[timeout après ${opts.timeoutMs} ms]`; child.kill("SIGKILL"); }, opts.timeoutMs)
      : undefined;
    child.on("error", (err) => {
      if (timer) clearTimeout(timer);
      resolve({ command, exitCode: 127, stdout, stderr: stderr + String(err) });
    });
    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      resolve({ command, exitCode: code ?? 1, stdout, stderr });
    });
  });
}

export function succeeded(r: CommandResult, okExitCodes: number[] = [0]): boolean {
  return okExitCodes.includes(r.exitCode);
}

export function tail(s: string, n = 4000): string {
  return s.length > n ? "…" + s.slice(-n) : s;
}
