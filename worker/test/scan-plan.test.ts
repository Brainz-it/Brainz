import { describe, expect, it } from "vitest";
import { planRemediations } from "../src/remediation/plan.js";
import { parseOsvReport } from "../src/scan.js";
import type { Project } from "../src/types.js";

const project: Project = { path: "web", language: "javascript", ecosystem: "npm", osvEcosystem: "npm", manifests: ["package.json"], lockfiles: ["package-lock.json"] };

const report = {
  results: [{
    source: { path: "web/package-lock.json" },
    packages: [
      {
        package: { name: "lodash", version: "4.17.15", ecosystem: "npm" },
        vulnerabilities: [
          { id: "GHSA-35jh-r3h4-6jhm", aliases: ["CVE-2021-23337"], summary: "Command injection", database_specific: { severity: "HIGH" },
            affected: [{ package: { name: "lodash", ecosystem: "npm" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "4.17.21" }] }] }] },
          { id: "GHSA-p6mc-m468-83gw", aliases: ["CVE-2020-8203"], summary: "Prototype pollution", database_specific: { severity: "HIGH" },
            affected: [{ package: { name: "lodash", ecosystem: "npm" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "4.17.19" }] }] }] },
          // Doublon d'une même faille publiée par une autre base : regroupé
          { id: "CVE-2021-23337", summary: "dup", affected: [] },
        ],
        groups: [{ ids: ["GHSA-35jh-r3h4-6jhm", "CVE-2021-23337"], max_severity: "7.2" }, { ids: ["GHSA-p6mc-m468-83gw"], max_severity: "7.4" }],
      },
      {
        package: { name: "minimist", version: "1.2.0", ecosystem: "npm" },
        vulnerabilities: [{ id: "GHSA-xvch-5gv4-984h", summary: "Prototype pollution", database_specific: { severity: "CRITICAL" },
          affected: [{ package: { name: "minimist", ecosystem: "npm" }, ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "0.2.4" }, { introduced: "1.0.0" }, { fixed: "1.2.6" }] }] }] }],
        groups: [{ ids: ["GHSA-xvch-5gv4-984h"], max_severity: "9.8" }],
      },
      {
        package: { name: "debug", version: "2.6.0", ecosystem: "npm" },
        vulnerabilities: [{ id: "GHSA-gxpj-cx7g-858c", summary: "ReDoS", database_specific: { severity: "MODERATE" }, affected: [] }],
        groups: [{ ids: ["GHSA-gxpj-cx7g-858c"], max_severity: "5.3" }],
      },
    ],
  }],
};

describe("parseOsvReport + planRemediations", () => {
  const findings = parseOsvReport(report, project);

  it("normalise et dédoublonne", () => {
    expect(findings).toHaveLength(4);
    expect(findings.find((f) => f.id === "GHSA-xvch-5gv4-984h")).toMatchObject({ severity: "CRITICAL", cvss: 9.8, fixedVersions: ["0.2.4", "1.2.6"] });
    expect(findings.find((f) => f.packageName === "debug")!.severity).toBe("MEDIUM");
  });

  it("une unité par paquet, version qui corrige tout, triée par sévérité, filtrée", () => {
    const units = planRemediations(findings, [project], { minSeverity: "HIGH", maxUnits: 10, minSastConfidence: "medium" });
    expect(units.map((u) => `${u.packageName}@${u.installedVersion}->${u.targetVersion}`)).toEqual([
      "minimist@1.2.0->1.2.6",
      "lodash@4.17.15->4.17.21",
    ]);
    expect(units[1]!.findings).toHaveLength(2);
  });
});
