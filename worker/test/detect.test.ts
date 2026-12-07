import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { detectInDir, detectProjects } from "../src/ecosystems/detect.js";

describe("detectInDir", () => {
  it("préfère poetry quand poetry.lock est présent", () => {
    const [p] = detectInDir("svc", new Set(["pyproject.toml", "poetry.lock"]));
    expect(p).toMatchObject({ ecosystem: "poetry", language: "python", osvEcosystem: "PyPI", lockfiles: ["poetry.lock"] });
  });
  it("détecte pnpm, yarn et npm selon le lockfile", () => {
    expect(detectInDir(".", new Set(["package.json", "pnpm-lock.yaml"]))[0]!.ecosystem).toBe("pnpm");
    expect(detectInDir(".", new Set(["package.json", "yarn.lock"]))[0]!.ecosystem).toBe("yarn");
    expect(detectInDir(".", new Set(["package.json"]))[0]!.ecosystem).toBe("npm");
  });
  it("ramasse les requirements-*.txt", () => {
    const [p] = detectInDir(".", new Set(["requirements.txt", "requirements-dev.txt"]));
    expect(p!.manifests).toEqual(["requirements.txt", "requirements-dev.txt"]);
  });
  it("détecte plusieurs langages dans le même dossier", () => {
    const ps = detectInDir(".", new Set(["pom.xml", "package.json"]));
    expect(ps.map((p) => p.ecosystem).sort()).toEqual(["maven", "npm"]);
  });
});

describe("detectProjects", () => {
  it("parcourt un monorepo, ignore node_modules et rattache les modules Maven à la racine", async () => {
    const root = await mkdtemp(join(tmpdir(), "detect-"));
    const files: Record<string, string> = {
      "backend/pom.xml": "<project/>",
      "backend/core/pom.xml": "<project/>",
      "web/package.json": "{}",
      "web/package-lock.json": "{}",
      "web/node_modules/x/package.json": "{}",
      "ml/pyproject.toml": "",
      "ml/uv.lock": "",
      "android/build.gradle.kts": "",
    };
    for (const [f, c] of Object.entries(files)) {
      await mkdir(join(root, f, ".."), { recursive: true });
      await writeFile(join(root, f), c);
    }
    const ps = await detectProjects(root);
    expect(ps.map((p) => `${p.path}:${p.ecosystem}`).sort()).toEqual(["android:gradle", "backend:maven", "ml:uv", "web:npm"]);
  });
});
