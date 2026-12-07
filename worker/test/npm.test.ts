import { describe, expect, it } from "vitest";
import { addOverride, bumpDirect } from "../src/ecosystems/npm.js";

describe("npm", () => {
  it("garde le préfixe de la contrainte", () => {
    const pkg = { dependencies: { lodash: "^4.17.15", axios: "0.21.1" }, devDependencies: { minimist: "~1.2.0" } };
    expect(bumpDirect(pkg, "lodash", "4.17.21")).toBe(true);
    expect(bumpDirect(pkg, "axios", "0.21.2")).toBe(true);
    expect(bumpDirect(pkg, "minimist", "1.2.6")).toBe(true);
    expect(pkg).toEqual({ dependencies: { lodash: "^4.17.21", axios: "0.21.2" }, devDependencies: { minimist: "~1.2.6" } });
  });
  it("ne touche pas aux specs git/file/workspace", () => {
    const pkg = { dependencies: { a: "workspace:*", b: "git+https://x/b.git" } };
    expect(bumpDirect(pkg, "a", "1.0.0")).toBe(false);
    expect(bumpDirect(pkg, "b", "1.0.0")).toBe(false);
  });
  it("ajoute un override adapté au gestionnaire", () => {
    const npm: any = {}; addOverride(npm, "npm", "semver", "7.5.2");
    const yarn: any = {}; addOverride(yarn, "yarn", "semver", "7.5.2");
    const pnpm: any = { pnpm: { overrides: { x: "1" } } }; addOverride(pnpm, "pnpm", "semver", "7.5.2");
    expect(npm.overrides).toEqual({ semver: "7.5.2" });
    expect(yarn.resolutions).toEqual({ semver: "7.5.2" });
    expect(pnpm.pnpm.overrides).toEqual({ x: "1", semver: "7.5.2" });
  });
});
