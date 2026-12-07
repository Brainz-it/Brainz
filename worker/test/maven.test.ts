import { describe, expect, it } from "vitest";
import { addDependencyManagement, bumpPomDependency, bumpPomProperty } from "../src/ecosystems/maven.js";

const POM = `<?xml version="1.0" encoding="UTF-8"?>
<project>
    <modelVersion>4.0.0</modelVersion>
    <properties>
        <jackson.version>2.9.8</jackson.version>
    </properties>
    <dependencies>
        <dependency>
            <groupId>org.apache.logging.log4j</groupId>
            <artifactId>log4j-core</artifactId>
            <version>2.14.1</version>
        </dependency>
        <dependency>
            <artifactId>jackson-databind</artifactId>
            <groupId>com.fasterxml.jackson.core</groupId>
            <version>\${jackson.version}</version>
        </dependency>
        <dependency>
            <groupId>org.apache.logging.log4j</groupId>
            <artifactId>log4j-api</artifactId>
            <version>2.14.1</version>
        </dependency>
    </dependencies>
</project>
`;

describe("maven", () => {
  it("met à jour la seule dépendance visée", () => {
    const r = bumpPomDependency(POM, "org.apache.logging.log4j:log4j-core", "2.17.1");
    expect(r.changed).toBe(true);
    expect(r.content).toContain("<artifactId>log4j-core</artifactId>\n            <version>2.17.1</version>");
    expect(r.content).toContain("<artifactId>log4j-api</artifactId>\n            <version>2.14.1</version>");
  });
  it("suit une propriété ${…} (balises dans n'importe quel ordre)", () => {
    const r = bumpPomDependency(POM, "com.fasterxml.jackson.core:jackson-databind", "2.12.7.1");
    expect(r.changed).toBe(false);
    expect(r.properties).toEqual(["jackson.version"]);
    const p = bumpPomProperty(POM, "jackson.version", "2.12.7.1");
    expect(p.content).toContain("<jackson.version>2.12.7.1</jackson.version>");
  });
  it("ajoute un dependencyManagement pour une transitive, avant <dependencies>", () => {
    const out = addDependencyManagement(POM, "org.yaml:snakeyaml", "2.0");
    expect(out.indexOf("<dependencyManagement>")).toBeLessThan(out.indexOf("    <dependencies>"));
    expect(out).toContain("<groupId>org.yaml</groupId>\n                <artifactId>snakeyaml</artifactId>\n                <version>2.0</version>");
    // Réappliqué sur un dependencyManagement existant : insertion dans la liste existante
    const twice = addDependencyManagement(out, "commons-io:commons-io", "2.14.0");
    expect(twice.match(/<dependencyManagement>/g)).toHaveLength(1);
  });
});
