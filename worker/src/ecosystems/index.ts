import type { EcosystemId } from "../types.js";
import type { EcosystemAdapter } from "./adapter.js";
import { gradleAdapter } from "./gradle.js";
import { mavenAdapter } from "./maven.js";
import { npmAdapter } from "./npm.js";
import { pythonAdapter } from "./python.js";

export function adapterFor(eco: EcosystemId): EcosystemAdapter {
  switch (eco) {
    case "maven": return mavenAdapter;
    case "gradle": return gradleAdapter;
    case "npm": case "yarn": case "pnpm": return npmAdapter;
    case "pip": case "poetry": case "uv": case "pipenv": return pythonAdapter;
  }
}

export { detectProjects } from "./detect.js";
export type { EcosystemAdapter } from "./adapter.js";
