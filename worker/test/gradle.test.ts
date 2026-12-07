import { describe, expect, it } from "vitest";
import { bumpGradleBuild, bumpVersionCatalog } from "../src/ecosystems/gradle.js";

describe("gradle", () => {
  it("notation compacte Groovy et Kotlin, avec classifier", () => {
    const g = `implementation 'org.apache.commons:commons-text:1.9'\nimplementation("org.apache.commons:commons-text:1.9:sources")\nimplementation 'org.apache.commons:commons-lang3:3.9'`;
    const r = bumpGradleBuild(g, "org.apache.commons:commons-text", "1.10.0");
    expect(r.content).toBe(`implementation 'org.apache.commons:commons-text:1.10.0'\nimplementation("org.apache.commons:commons-text:1.10.0:sources")\nimplementation 'org.apache.commons:commons-lang3:3.9'`);
  });
  it("notation map", () => {
    const r = bumpGradleBuild(`implementation group: 'com.h2database', name: 'h2', version: '1.4.200'`, "com.h2database:h2", "2.2.220");
    expect(r.content).toContain("version: '2.2.220'");
  });
  it("catalogue de versions avec version.ref", () => {
    const toml = `[versions]\nnetty = "4.1.86.Final"\nkotlin = "1.9.0"\n\n[libraries]\nnetty-codec = { module = "io.netty:netty-codec-http", version.ref = "netty" }\nh2 = { group = "com.h2database", name = "h2", version = "1.4.200" }\n`;
    let r = bumpVersionCatalog(toml, "io.netty:netty-codec-http", "4.1.108.Final");
    r = bumpVersionCatalog(r.content, "com.h2database:h2", "2.2.220");
    expect(r.content).toContain('netty = "4.1.108.Final"');
    expect(r.content).toContain('kotlin = "1.9.0"');
    expect(r.content).toContain('name = "h2", version = "2.2.220"');
  });
});
