import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentConfig } from "./claude.js";
import { adapterFor, detectProjects } from "./ecosystems/index.js";
import { Git } from "./git.js";
import { GitHubClient, parseGithubRemote } from "./github.js";
import { aiRemediate, type AiFix } from "./remediation/ai.js";
import { planRemediations } from "./remediation/plan.js";
import { branchName, markdownReport, prBody, prTitle } from "./report.js";
import { sastProject } from "./sast.js";
import { generateSbom, type SbomResult } from "./sbom.js";
import { scanProject } from "./scan.js";
import type { Finding, Project, RemediationResult, RemediationUnit, Severity, VerificationResult } from "./types.js";
import { verifyProject } from "./verify.js";

export interface PipelineOptions {
  repoDir?: string;
  gitUrl?: string;
  branch?: string;
  outDir: string;
  minSeverity: Severity;
  maxPrs: number;
  sast: boolean;
  ai: boolean;
  dryRun: boolean;
  agent: AgentConfig;
  verifyTimeoutMs: number;
  githubToken?: string;
  githubApiUrl?: string;
  log: (msg: string) => void;
}

export interface PipelineReport {
  repository: string;
  baseSha: string;
  projects: Project[];
  sboms: Array<Omit<SbomResult, "project"> & { project: string }>;
  findings: Finding[];
  results: RemediationResult[];
  costUsd: number;
  errors: string[];
}

export async function runPipeline(opts: PipelineOptions): Promise<PipelineReport> {
  const { log } = opts;
  const errors: string[] = [];
  let costUsd = 0;
  await mkdir(opts.outDir, { recursive: true });

  // 1. Copie de travail
  let git: Git;
  let repoDir: string;
  if (opts.gitUrl) {
    repoDir = join(await mkdtemp(join(tmpdir(), "brainz-")), "repo");
    log(`Clonage de ${opts.gitUrl.replace(/\/\/[^@/]+@/, "//***@")}…`);
    git = await Git.clone(opts.gitUrl, repoDir, opts.githubToken, opts.branch);
  } else if (opts.repoDir) {
    repoDir = opts.repoDir;
    git = new Git(repoDir, opts.githubToken);
    if ((await git.changedFiles()).length) throw new Error(`Le dépôt ${repoDir} a des modifications non commitées : le worker a besoin d'une copie propre.`);
  } else throw new Error("--repo-dir ou --git-url requis");
  const baseBranch = await git.currentBranch();
  const baseSha = await git.headSha();

  // 2. Détection
  const projects = await detectProjects(repoDir);
  log(`${projects.length} projet(s) détecté(s) : ${projects.map((p) => `${p.path} [${p.ecosystem}]`).join(", ") || "aucun"}`);

  // 3. SBOM + scan des dépendances
  const sbomDir = join(opts.outDir, "sbom");
  const sboms: SbomResult[] = [];
  const findings: Finding[] = [];
  for (const p of projects) {
    const sbom = await generateSbom(repoDir, p, sbomDir);
    sboms.push(sbom);
    if (!sbom.ok) errors.push(`SBOM ${p.path} [${p.ecosystem}] : ${sbom.error}`);
    log(`SBOM ${p.path} [${p.ecosystem}] : ${sbom.ok ? `${sbom.components} composants` : "échec, scan des lockfiles à la place"}`);
    const scan = await scanProject(repoDir, p, sbom.ok ? sbom.file : undefined);
    if (scan.error) errors.push(`Scan ${p.path} : ${scan.error}`);
    findings.push(...scan.findings);
    log(`Scan ${p.path} : ${scan.findings.length} vulnérabilité(s)`);
  }
  // cdxgen peut laisser des fichiers temporaires dans le dépôt
  await git.discardChanges();

  // 4. Analyse du code par Claude
  if (opts.sast && opts.ai) {
    for (const p of projects) {
      log(`Revue de sécurité du code ${p.path} (Claude)…`);
      const s = await sastProject(repoDir, p, opts.agent);
      costUsd += s.costUsd;
      if (s.error) errors.push(`SAST ${p.path} : ${s.error}`);
      findings.push(...s.findings);
      log(`SAST ${p.path} : ${s.findings.length} faille(s)`);
    }
  }

  // 5. Plan
  const units = planRemediations(findings, projects, { minSeverity: opts.minSeverity, maxUnits: opts.maxPrs, minSastConfidence: "medium" });
  log(`${units.length} correctif(s) planifié(s) (sévérité ≥ ${opts.minSeverity}, max ${opts.maxPrs})`);

  // 6. Remédiation, une branche par unité
  const remote = await git.remoteUrl().catch(() => "");
  const gh = parseGithubRemote(remote);
  const github = gh && opts.githubToken && !opts.dryRun ? new GitHubClient(opts.githubToken, gh.owner, gh.repo, opts.githubApiUrl) : undefined;
  const results: RemediationResult[] = [];
  for (const unit of units) {
    const r = await remediateUnit(unit, { git, repoDir, baseSha, opts, sbomDir });
    costUsd += r.result.costUsd ?? 0;
    if (r.result.status === "fixed") {
      if (github) {
        try {
          const branch = branchName(unit);
          await git.push(branch);
          r.result.pullRequestUrl = await github.upsertPullRequest({ head: branch, base: baseBranch, title: prTitle(unit), body: prBody(r.result, r.extra), labels: ["security", "brainz-bot", unit.kind === "code" ? "sast" : "dependencies"] });
          log(`PR : ${r.result.pullRequestUrl}`);
        } catch (e) {
          errors.push(`PR ${unit.key} : ${e}`);
        }
      } else {
        await writeFile(join(opts.outDir, `${branchName(unit).replace(/\//g, "_")}.md`), prBody(r.result, r.extra));
      }
    }
    results.push(r.result);
    log(`${unit.key} : ${r.result.status}${r.result.strategy ? ` (${r.result.strategy})` : ""}`);
  }
  await git.startFrom(baseSha);
  await git.git(["checkout", "-q", baseBranch]);

  const report: PipelineReport = {
    repository: remote.replace(/\/\/[^@/]+@/, "//"),
    baseSha,
    projects,
    sboms: sboms.map(({ project, ...s }) => ({ ...s, project: `${project.path} [${project.ecosystem}]` })),
    findings,
    results,
    costUsd,
    errors,
  };
  await writeFile(join(opts.outDir, "report.json"), JSON.stringify(report, null, 2));
  await writeFile(join(opts.outDir, "report.md"), markdownReport(results, findings.length));
  return report;
}

interface UnitContext { git: Git; repoDir: string; baseSha: string; opts: PipelineOptions; sbomDir: string }

async function remediateUnit(unit: RemediationUnit, ctx: UnitContext): Promise<{ result: RemediationResult; extra: { aiSummary?: string; changes?: string[]; breaking?: string[] } }> {
  const { git, repoDir, baseSha, opts } = ctx;
  const branch = branchName(unit);
  let cost = 0;
  let previousFailure: string | undefined;

  // Étage 1 : déterministe (dépendances avec version corrigée connue)
  if (unit.kind === "dependency" && unit.targetVersion) {
    await git.startFrom(baseSha);
    await git.checkoutNew(branch, baseSha);
    const out = await adapterFor(unit.project.ecosystem).upgrade({
      repoRoot: repoDir, project: unit.project, packageName: unit.packageName,
      fromVersion: unit.installedVersion, toVersion: unit.targetVersion, findings: unit.findings,
    });
    if (out.applied && (await git.commitAll(commitMessage(unit)))) {
      const verification = await verifyAndRescan(unit, ctx);
      if (verification.ok && verification.rescanClean) {
        return { result: { unit, status: "fixed", strategy: "deterministic", changedFiles: out.changedFiles, verification, explanation: out.note }, extra: {} };
      }
      previousFailure = `${out.note}\nVérification : ${verification.ok ? "build/tests OK mais vulnérabilité toujours présente" : "échec"}\n${verification.steps.filter((s) => s.exitCode !== 0).map((s) => `${s.command}\n${s.stderr.slice(-1500) || s.stdout.slice(-1500)}`).join("\n")}`;
    } else {
      previousFailure = out.note;
    }
  }

  // Étage 2 : Claude
  if (!opts.ai) {
    await git.abandon(branch, baseSha);
    return { result: { unit, status: "skipped", changedFiles: [], explanation: `IA désactivée. ${previousFailure ?? "Aucune correction déterministe possible."}` }, extra: {} };
  }
  await git.startFrom(baseSha);
  await git.checkoutNew(branch, baseSha);
  const ai = await aiRemediate(repoDir, unit, previousFailure, opts.agent);
  cost += ai.costUsd;
  const fix: AiFix | undefined = ai.fix;
  if (!fix || fix.status !== "fixed") {
    await git.abandon(branch, baseSha);
    return { result: { unit, status: "failed", strategy: "ai", changedFiles: [], costUsd: cost, explanation: ai.error ?? fix?.reasonIfNotFixed ?? "Correction non trouvée" }, extra: {} };
  }
  if (!(await git.commitAll(commitMessage(unit)))) {
    await git.abandon(branch, baseSha);
    return { result: { unit, status: "failed", strategy: "ai", changedFiles: [], costUsd: cost, explanation: "L'agent n'a produit aucune modification." }, extra: {} };
  }
  const changedFiles = (await git.git(["diff", "--name-only", `${baseSha}..HEAD`])).split("\n").filter(Boolean);
  const verification = await verifyAndRescan(unit, ctx);
  if (!verification.ok || !verification.rescanClean) {
    await git.abandon(branch, baseSha);
    return { result: { unit, status: "failed", strategy: "ai", changedFiles: [], costUsd: cost, verification, explanation: `Correction proposée par Claude rejetée : ${verification.ok ? "vulnérabilité toujours détectée" : "build ou tests en échec"}.` }, extra: {} };
  }
  return {
    result: { unit, status: "fixed", strategy: "ai", changedFiles, costUsd: cost, verification, explanation: fix.summary },
    extra: { changes: fix.changes, breaking: fix.breakingChanges },
  };
}

function commitMessage(u: RemediationUnit): string {
  const ids = u.findings.map((f) => f.aliases.find((a) => a.startsWith("CVE-")) ?? f.id);
  return `${prTitle(u)}\n\nCorrige : ${[...new Set(ids)].join(", ")}`;
}

/** Build + tests, puis nouveau SBOM + scan : les vulnérabilités ciblées doivent avoir disparu. */
async function verifyAndRescan(unit: RemediationUnit, ctx: UnitContext): Promise<VerificationResult> {
  const v = await verifyProject(ctx.repoDir, unit.project, ctx.opts.verifyTimeoutMs);
  if (!v.ok || unit.kind === "code") return { ...v, rescanClean: v.ok };
  const sbom = await generateSbom(ctx.repoDir, unit.project, join(ctx.sbomDir, "rescan"));
  const scan = await scanProject(ctx.repoDir, unit.project, sbom.ok ? sbom.file : undefined);
  await ctx.git.discardChanges(); // artefacts de cdxgen ; le correctif est déjà commité
  if (scan.error) return { ...v, rescanClean: false };
  const targeted = new Set(unit.findings.map((f) => f.id));
  const still = scan.findings.filter((f) => f.packageName === unit.packageName && targeted.has(f.id));
  return { ...v, rescanClean: still.length === 0 };
}
