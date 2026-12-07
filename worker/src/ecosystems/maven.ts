import { join, relative } from "node:path";
import type { Project } from "../types.js";
import type { Command, EcosystemAdapter, UpgradeOutcome, UpgradeRequest } from "./adapter.js";
import { escapeRegExp, exists, findFiles, read, write } from "./fsutil.js";

/**
 * Édition de pom.xml par expressions ciblées (et non par re-sérialisation XML)
 * pour conserver la mise en forme et les commentaires : la PR ne montre que la ligne utile.
 */

function splitCoordinates(name: string): { groupId: string; artifactId: string } {
  const [groupId, artifactId] = name.split(":");
  if (!groupId || !artifactId) throw new Error(`Coordonnées Maven invalides : ${name}`);
  return { groupId, artifactId };
}

function dependencyBlockRegex(groupId: string, artifactId: string): RegExp {
  // <dependency> … <groupId>g</groupId> … <artifactId>a</artifactId> … </dependency> (ordre libre)
  const g = `<groupId>\\s*${escapeRegExp(groupId)}\\s*</groupId>`;
  const a = `<artifactId>\\s*${escapeRegExp(artifactId)}\\s*</artifactId>`;
  return new RegExp(`<dependency>(?:(?!</dependency>)[\\s\\S])*?(?:${g}(?:(?!</dependency>)[\\s\\S])*?${a}|${a}(?:(?!</dependency>)[\\s\\S])*?${g})(?:(?!</dependency>)[\\s\\S])*?</dependency>`, "g");
}

export interface PomEdit {
  content: string;
  changed: boolean;
  /** Propriétés ${…} référencées par la dépendance, à mettre à jour éventuellement dans un autre pom (parent). */
  properties: string[];
}

/** Met à jour la version d'une dépendance déclarée (dependencies ou dependencyManagement). */
export function bumpPomDependency(pom: string, name: string, version: string): PomEdit {
  const { groupId, artifactId } = splitCoordinates(name);
  let changed = false;
  const properties: string[] = [];
  const content = pom.replace(dependencyBlockRegex(groupId, artifactId), (block) =>
    block.replace(/<version>\s*([^<]+?)\s*<\/version>/, (m, current: string) => {
      const prop = current.match(/^\$\{(.+)\}$/);
      if (prop) { properties.push(prop[1]!); return m; }
      changed = true;
      return `<version>${version}</version>`;
    }),
  );
  return { content, changed, properties };
}

/** Met à jour une propriété <properties><x.version>…</x.version></properties>. */
export function bumpPomProperty(pom: string, property: string, version: string): { content: string; changed: boolean } {
  let changed = false;
  const re = new RegExp(`(<properties>[\\s\\S]*?<${escapeRegExp(property)}>)\\s*[^<]*?\\s*(</${escapeRegExp(property)}>)`);
  const content = pom.replace(re, (_m, open, close) => { changed = true; return `${open}${version}${close}`; });
  return { content, changed };
}

/**
 * Dépendance transitive : on fixe la version via <dependencyManagement> du pom racine
 * (mécanisme standard Maven, s'applique à tout le graphe).
 */
export function addDependencyManagement(pom: string, name: string, version: string): string {
  const { groupId, artifactId } = splitCoordinates(name);
  const indentUnit = pom.match(/\n([ \t]+)<modelVersion>/)?.[1] ?? "    ";
  const i = (n: number) => indentUnit.repeat(n);
  const dep = [
    `${i(3)}<!-- brainz: correctif de sécurité (dépendance transitive) -->`,
    `${i(3)}<dependency>`,
    `${i(4)}<groupId>${groupId}</groupId>`,
    `${i(4)}<artifactId>${artifactId}</artifactId>`,
    `${i(4)}<version>${version}</version>`,
    `${i(3)}</dependency>`,
  ].join("\n");

  // dependencyManagement existant au niveau projet : on insère en tête de sa liste
  const dm = pom.match(/<dependencyManagement>\s*<dependencies>/);
  if (dm && dm.index !== undefined) {
    const at = dm.index + dm[0].length;
    return `${pom.slice(0, at)}\n${dep}${pom.slice(at)}`;
  }
  const block = [`${i(1)}<dependencyManagement>`, `${i(2)}<dependencies>`, dep, `${i(2)}</dependencies>`, `${i(1)}</dependencyManagement>`, ""].join("\n");
  // Avant le <dependencies> de premier niveau s'il existe, sinon avant </project>
  const topDeps = pom.match(new RegExp(`\\n${escapeRegExp(i(1))}<dependencies>`));
  if (topDeps && topDeps.index !== undefined) return `${pom.slice(0, topDeps.index + 1)}${block}${pom.slice(topDeps.index + 1)}`;
  const end = pom.lastIndexOf("</project>");
  return `${pom.slice(0, end)}${block}${pom.slice(end)}`;
}

export const mavenAdapter: EcosystemAdapter = {
  async upgrade(req: UpgradeRequest): Promise<UpgradeOutcome> {
    const dir = join(req.repoRoot, req.project.path);
    const poms = await findFiles(dir, ["pom.xml"]);
    const contents = new Map<string, string>();
    for (const p of poms) contents.set(p, await read(p));

    const changed = new Set<string>();
    const props = new Set<string>();
    for (const [p, c] of contents) {
      const r = bumpPomDependency(c, req.packageName, req.toVersion);
      r.properties.forEach((x) => props.add(x));
      if (r.changed) { contents.set(p, r.content); changed.add(p); }
    }
    for (const prop of props) {
      for (const [p, c] of contents) {
        const r = bumpPomProperty(c, prop, req.toVersion);
        if (r.changed) { contents.set(p, r.content); changed.add(p); }
      }
    }
    let note = `\`${req.packageName}\` monté en ${req.toVersion}${props.size ? ` (propriété ${[...props].join(", ")})` : ""}.`;
    if (changed.size === 0) {
      const root = join(dir, "pom.xml");
      contents.set(root, addDependencyManagement(contents.get(root)!, req.packageName, req.toVersion));
      changed.add(root);
      note = `Dépendance transitive \`${req.packageName}\` fixée en ${req.toVersion} via <dependencyManagement>.`;
    }
    for (const p of changed) await write(p, contents.get(p)!);
    return { applied: true, changedFiles: [...changed].map((f) => relative(req.repoRoot, f)), note };
  },

  async verifyCommands(_project: Project, dir: string): Promise<Command[]> {
    const mvn = (await exists(join(dir, "mvnw"))) ? "./mvnw" : "mvn";
    return [{ cmd: mvn, args: ["-B", "-q", "-ntp", "verify"] }];
  },

  aiHints(): string {
    return [
      "Projet Java avec Maven.",
      "Pour une dépendance directe, mets à jour <version> (ou la propriété ${…} qu'elle référence, éventuellement dans le pom parent).",
      "Pour une dépendance transitive, préfère monter la dépendance directe qui l'apporte ou le BOM (ex. spring-boot-dependencies) ; sinon ajoute-la dans <dependencyManagement> du pom racine.",
      "Si l'API change (ex. javax -> jakarta, méthodes supprimées), adapte le code Java et lance `mvn -B verify`.",
    ].join("\n");
  },
};
