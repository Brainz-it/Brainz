import { join } from "node:path";
import { run, tail } from "./exec.js";
import type { Finding, OsvEcosystem, Project, Severity } from "./types.js";

/**
 * Lecture du rapport JSON d'osv-scanner (v2).
 * Structure : { results: [{ source: {path}, packages: [{ package: {name, version, ecosystem}, vulnerabilities: [...], groups: [...] }] }] }
 */
interface OsvReport {
  results?: Array<{
    source?: { path?: string };
    packages?: Array<{
      package: { name: string; version: string; ecosystem: string };
      vulnerabilities?: OsvVuln[];
      groups?: Array<{ ids: string[]; aliases?: string[]; max_severity?: string }>;
    }>;
  }>;
}

interface OsvVuln {
  id: string;
  aliases?: string[];
  summary?: string;
  details?: string;
  severity?: Array<{ type: string; score: string }>;
  database_specific?: { severity?: string };
  affected?: Array<{
    package?: { name?: string; ecosystem?: string };
    ranges?: Array<{ type: string; events: Array<Record<string, string>> }>;
  }>;
}

function severityFromScore(score: number): Severity {
  if (score >= 9) return "CRITICAL";
  if (score >= 7) return "HIGH";
  if (score >= 4) return "MEDIUM";
  if (score > 0) return "LOW";
  return "UNKNOWN";
}

function normalizeSeverity(s?: string): Severity | undefined {
  const u = s?.toUpperCase();
  if (u === "MODERATE") return "MEDIUM";
  return u && ["CRITICAL", "HIGH", "MEDIUM", "LOW"].includes(u) ? (u as Severity) : undefined;
}

function samePackage(a: string | undefined, b: string, eco: OsvEcosystem): boolean {
  if (!a) return false;
  if (eco === "PyPI") return a.toLowerCase().replace(/[-_.]+/g, "-") === b.toLowerCase().replace(/[-_.]+/g, "-");
  return a === b;
}

/** Transforme un rapport osv-scanner en findings normalisés (un par vulnérabilité et par paquet). */
export function parseOsvReport(report: OsvReport, project: Project): Finding[] {
  const findings: Finding[] = [];
  for (const result of report.results ?? []) {
    for (const pkg of result.packages ?? []) {
      const eco = pkg.package.ecosystem as OsvEcosystem;
      const seen = new Set<string>();
      for (const v of pkg.vulnerabilities ?? []) {
        const group = pkg.groups?.find((g) => g.ids.includes(v.id));
        // Un groupe = la même faille publiée par plusieurs bases (GHSA, CVE, PYSEC…) : on garde le premier id
        const groupKey = group?.ids.slice().sort().join(",") ?? v.id;
        if (seen.has(groupKey)) continue;
        seen.add(groupKey);
        const cvss = group?.max_severity ? Number(group.max_severity) : undefined;
        const fixed = (v.affected ?? [])
          .filter((a) => samePackage(a.package?.name, pkg.package.name, eco))
          .flatMap((a) => a.ranges ?? [])
          .filter((r) => r.type === "ECOSYSTEM" || r.type === "SEMVER")
          .flatMap((r) => r.events.map((e) => e.fixed).filter((x): x is string => !!x));
        findings.push({
          id: v.id,
          aliases: [...new Set([...(v.aliases ?? []), ...(group?.aliases ?? [])])].filter((a) => a !== v.id),
          summary: v.summary ?? v.details?.split("\n")[0]?.slice(0, 200) ?? "",
          severity: normalizeSeverity(v.database_specific?.severity) ?? (cvss !== undefined && !Number.isNaN(cvss) ? severityFromScore(cvss) : "UNKNOWN"),
          cvss: cvss !== undefined && !Number.isNaN(cvss) ? cvss : undefined,
          projectPath: project.path,
          osvEcosystem: eco,
          packageName: pkg.package.name,
          installedVersion: pkg.package.version,
          fixedVersions: [...new Set(fixed)],
          source: "osv-scanner",
        });
      }
    }
  }
  return findings;
}

/**
 * Scanne un projet avec osv-scanner. On scanne le SBOM CycloneDX (vue complète, résolue par cdxgen)
 * et, à défaut, les lockfiles/manifestes du dossier.
 * osv-scanner sort en 1 quand il trouve des vulnérabilités : ce n'est pas une erreur.
 */
export async function scanProject(repoRoot: string, project: Project, sbomFile?: string): Promise<{ findings: Finding[]; error?: string }> {
  const args = sbomFile
    ? ["scan", "source", "--format", "json", "-L", sbomFile]
    : ["scan", "source", "--format", "json", "--recursive=false", "."];
  const r = await run("osv-scanner", args, { cwd: join(repoRoot, project.path), timeoutMs: 10 * 60_000 });
  if (r.exitCode !== 0 && r.exitCode !== 1) return { findings: [], error: `${r.command} (code ${r.exitCode}) : ${tail(r.stderr, 1500)}` };
  try {
    return { findings: parseOsvReport(JSON.parse(r.stdout) as OsvReport, project) };
  } catch (e) {
    return { findings: [], error: `Rapport osv-scanner illisible : ${e}` };
  }
}
