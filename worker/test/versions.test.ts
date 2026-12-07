import { describe, expect, it } from "vitest";
import { compareVersions, isPrerelease, maxVersion, pickTargetVersion } from "../src/versions.js";

describe("compareVersions", () => {
  it.each([
    ["1.2.3", "1.2.10", -1],
    ["1.0", "1.0.0", 0],
    ["1.0.0-rc1", "1.0.0", -1],
    ["2.0.0a1", "2.0.0", -1],
    ["5.3.18.RELEASE", "5.3.9.RELEASE", 1],
    ["32.0.0-jre", "31.1-jre", 1],
    ["v1.2.3", "1.2.3", 0],
    ["1.0.post1", "1.0", 1],
  ])("%s vs %s", (a, b, expected) => {
    expect(compareVersions(a, b)).toBe(expected);
  });
});

describe("pickTargetVersion", () => {
  it("préfère la plus petite version corrigée de la même majeure", () => {
    expect(pickTargetVersion("2.14.1", ["2.15.0", "2.12.2", "3.0.0"])).toEqual({ version: "2.15.0", majorBump: false });
  });
  it("accepte une montée majeure si c'est la seule option", () => {
    expect(pickTargetVersion("1.4.0", ["2.0.1"])).toEqual({ version: "2.0.1", majorBump: true });
  });
  it("ignore les pré-versions et les versions inférieures", () => {
    expect(pickTargetVersion("1.2.0", ["1.1.0", "1.3.0-rc1"])).toBeUndefined();
    expect(isPrerelease("1.3.0-rc1")).toBe(true);
    expect(isPrerelease("32.0.0-jre")).toBe(false);
  });
  it("maxVersion choisit la version qui corrige tout", () => {
    expect(maxVersion(["2.15.0", "2.17.1", "2.16.0"])).toBe("2.17.1");
  });
});
