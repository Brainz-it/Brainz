#!/usr/bin/env node
import { parseArgs } from "node:util";
import { runPipeline } from "./pipeline.js";
import { SEVERITY_RANK, type Severity } from "./types.js";

const HELP = `brainz-worker — SBOM, scan et remédiation de vulnérabilités (Java, JS/TS, Python)

Usage :
  brainz-worker --repo-dir <chemin>  [options]
  brainz-worker --git-url <url> [--branch <b>] [options]

Options :
  --out <dir>            Dossier des rapports et SBOM (défaut : ./brainz-out)
  --min-severity <s>     CRITICAL | HIGH | MEDIUM | LOW (défaut : HIGH)
  --max-prs <n>          Nombre max de correctifs par exécution (défaut : 5)
  --sast                 Active la revue de sécurité du code par Claude
  --no-ai                Désactive Claude (corrections déterministes uniquement, mode isolé)
  --dry-run              Ne pousse rien, n'ouvre pas de PR (corps de PR écrits dans --out)
  --model <id>           Modèle Claude (défaut : claude-opus-5-5)
  --budget-usd <n>       Budget max par exécution d'agent (défaut : 5)

Environnement :
  GITHUB_TOKEN           Token (GitHub App ou PAT) : clone, push et PR
  GITHUB_API_URL         API GitHub Enterprise Server (ex. https://ghe.example.com/api/v3)
  ANTHROPIC_API_KEY      Clé API Anthropic ; ou CLAUDE_CODE_USE_BEDROCK=1 / CLAUDE_CODE_USE_VERTEX=1
`;

async function main() {
  const { values } = parseArgs({
    options: {
      "repo-dir": { type: "string" },
      "git-url": { type: "string" },
      branch: { type: "string" },
      out: { type: "string", default: "brainz-out" },
      "min-severity": { type: "string", default: "HIGH" },
      "max-prs": { type: "string", default: "5" },
      sast: { type: "boolean", default: false },
      "no-ai": { type: "boolean", default: false },
      "dry-run": { type: "boolean", default: false },
      model: { type: "string", default: "claude-opus-5-5" },
      "budget-usd": { type: "string", default: "5" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help || (!values["repo-dir"] && !values["git-url"])) {
    console.log(HELP);
    process.exit(values.help ? 0 : 2);
  }
  const minSeverity = values["min-severity"]!.toUpperCase() as Severity;
  if (!(minSeverity in SEVERITY_RANK)) throw new Error(`Sévérité inconnue : ${values["min-severity"]}`);

  const report = await runPipeline({
    repoDir: values["repo-dir"],
    gitUrl: values["git-url"],
    branch: values.branch,
    outDir: values.out!,
    minSeverity,
    maxPrs: Number(values["max-prs"]),
    sast: values.sast!,
    ai: !values["no-ai"],
    dryRun: values["dry-run"]!,
    agent: { model: values.model!, maxBudgetUsd: Number(values["budget-usd"]), maxTurns: 60 },
    verifyTimeoutMs: 20 * 60_000,
    githubToken: process.env.GITHUB_TOKEN,
    githubApiUrl: process.env.GITHUB_API_URL,
    log: (m) => console.error(`[brainz] ${m}`),
  });
  const fixed = report.results.filter((r) => r.status === "fixed").length;
  console.error(`[brainz] Terminé : ${report.findings.length} vulnérabilité(s), ${fixed}/${report.results.length} corrigée(s), coût IA ≈ ${report.costUsd.toFixed(2)} $`);
  for (const e of report.errors) console.error(`[brainz] ⚠️  ${e}`);
}

main().catch((e) => {
  console.error(`[brainz] Erreur : ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
