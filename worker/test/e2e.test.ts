/**
 * Test de bout en bout du pipeline sans IA : vrai dépôt git, vrais npm/pip (réseau requis vers
 * les registres), cdxgen et osv-scanner remplacés par des stubs déterministes.
 * Lancer avec : BRAINZ_E2E=1 npx vitest run test/e2e.test.ts
 */
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPipeline } from "../src/pipeline.js";

const e2e = process.env.BRAINZ_E2E ? describe : describe.skip;

async function makeRepo(): Promise<string> {
  const repo = await mkdtemp(join(tmpdir(), "brainz-e2e-"));
  const sh = (cmd: string, args: string[], cwd = repo) => execFileSync(cmd, args, { cwd, stdio: "pipe" });
  await mkdir(join(repo, "web"));
  await writeFile(join(repo, "web/package.json"), JSON.stringify({ name: "web", version: "1.0.0", private: true, dependencies: { minimist: "1.2.0" }, scripts: { test: "node -e \"require('minimist')(['--a=1'])\"" } }, null, 2) + "\n");
  sh("npm", ["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], join(repo, "web"));
  await mkdir(join(repo, "api"));
  await writeFile(join(repo, "api/requirements.txt"), "idna==2.5  # encodage des noms de domaine\n");
  await writeFile(join(repo, "api/app.py"), "import idna\nprint(idna.encode('example.com'))\n");
  await mkdir(join(repo, "backend/src/main/java/demo"), { recursive: true });
  await writeFile(join(repo, "backend/pom.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0">
    <modelVersion>4.0.0</modelVersion>
    <groupId>demo</groupId>
    <artifactId>backend</artifactId>
    <version>1.0.0</version>
    <properties>
        <maven.compiler.release>17</maven.compiler.release>
    </properties>
    <dependencies>
        <dependency>
            <groupId>org.apache.logging.log4j</groupId>
            <artifactId>log4j-core</artifactId>
            <version>2.14.1</version>
        </dependency>
    </dependencies>
</project>
`);
  await writeFile(join(repo, "backend/src/main/java/demo/App.java"), "package demo;\npublic class App { public static void main(String[] a) { org.apache.logging.log4j.LogManager.getLogger(App.class).info(\"ok\"); } }\n");
  await writeFile(join(repo, ".gitignore"), "node_modules/\ntarget/\n");
  sh("git", ["init", "-q", "-b", "main"]);
  sh("git", ["add", "-A"]);
  sh("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "init"]);
  return repo;
}

e2e("pipeline (sans IA)", () => {
  it("détecte, scanne, corrige npm, pip et Maven sur des branches dédiées, vérifie et produit les rapports", async () => {
    const repo = await makeRepo();
    const out = await mkdtemp(join(tmpdir(), "brainz-out-"));
    process.env.PATH = `${join(__dirname, "stubs")}:${process.env.PATH}`;

    const report = await runPipeline({
      repoDir: repo, outDir: out, minSeverity: "MEDIUM", maxPrs: 5, sast: false, ai: false, dryRun: true,
      agent: { model: "claude-opus-5-5", maxBudgetUsd: 1, maxTurns: 10 }, verifyTimeoutMs: 5 * 60_000,
      log: () => undefined,
    });

    expect(report.projects.map((p) => `${p.path}:${p.ecosystem}`).sort()).toEqual(["api:pip", "backend:maven", "web:npm"]);
    expect(report.findings.map((f) => f.packageName).sort()).toEqual(["idna", "minimist", "org.apache.logging.log4j:log4j-core"]);
    expect(report.errors).toEqual([]);
    const byPkg = Object.fromEntries(report.results.map((r) => [r.unit.packageName, r]));
    expect(byPkg.minimist).toMatchObject({ status: "fixed", strategy: "deterministic" });
    expect(byPkg.minimist!.verification).toMatchObject({ ok: true, rescanClean: true });
    expect(byPkg.idna).toMatchObject({ status: "fixed", strategy: "deterministic" });
    expect(byPkg["org.apache.logging.log4j:log4j-core"]).toMatchObject({ status: "fixed", strategy: "deterministic" });

    const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, encoding: "utf8" });
    // La branche de base est intacte, chaque correctif est sur sa branche
    expect(git("rev-parse", "--abbrev-ref", "HEAD").trim()).toBe("main");
    expect(git("show", "main:web/package.json")).toContain('"minimist": "1.2.0"');
    expect(git("show", "brainz/fix-web-minimist-1-2-6:web/package.json")).toContain('"minimist": "1.2.6"');
    expect(git("show", "brainz/fix-web-minimist-1-2-6:web/package-lock.json")).toMatch(/"node_modules\/minimist":\s*\{\s*"version": "1.2.6"/);
    expect(git("show", "brainz/fix-backend-org-apache-logging-log4j-log4j-core-2-15-0:backend/pom.xml")).toContain("<version>2.15.0</version>");
    expect(git("show", "brainz/fix-api-idna-3-7:api/requirements.txt")).toBe("idna==3.7  # encodage des noms de domaine\n");
    // Un seul commit par branche, sans artefact de build
    expect(git("diff", "--name-only", "main", "brainz/fix-web-minimist-1-2-6").trim().split("\n").sort()).toEqual(["web/package-lock.json", "web/package.json"]);
    expect(git("log", "--format=%s", "main..brainz/fix-api-idna-3-7").trim()).toBe("fix(deps): idna 2.5 → 3.7 (api)");

    const md = await readFile(join(out, "report.md"), "utf8");
    expect(md).toContain("3 corrigée(s)");
    const prBody = await readFile(join(out, "brainz_fix-web-minimist-1-2-6.md"), "utf8");
    expect(prBody).toContain("CVE-2021-44906");
    expect(prBody).toContain("✅ Nouveau scan");
  }, 600_000);
});
