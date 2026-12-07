import { run, succeeded, tail } from "./exec.js";

const JUNK = ["**/__pycache__/**", "**/*.pyc", "**/.pytest_cache/**", "**/node_modules/**", "**/target/**", "**/build/**", "**/.gradle/**", "**/dist/**", "**/.venv/**", "**/*.cdx.json"];

/** Opérations git sur la copie de travail. Le token n'est jamais écrit dans .git/config. */
export class Git {
  constructor(private readonly dir: string, private readonly token?: string) {}

  private authArgs(): string[] {
    if (!this.token) return [];
    const basic = Buffer.from(`x-access-token:${this.token}`).toString("base64");
    return ["-c", `http.extraHeader=Authorization: Basic ${basic}`];
  }

  async git(args: string[], auth = false): Promise<string> {
    const r = await run("git", [...(auth ? this.authArgs() : []), ...args], {
      cwd: this.dir,
      timeoutMs: 10 * 60_000,
      env: {
        GIT_TERMINAL_PROMPT: "0",
        GIT_AUTHOR_NAME: process.env.BRAINZ_GIT_NAME ?? "brainz-security-bot",
        GIT_AUTHOR_EMAIL: process.env.BRAINZ_GIT_EMAIL ?? "security-bot@brainz.invalid",
        GIT_COMMITTER_NAME: process.env.BRAINZ_GIT_NAME ?? "brainz-security-bot",
        GIT_COMMITTER_EMAIL: process.env.BRAINZ_GIT_EMAIL ?? "security-bot@brainz.invalid",
      },
    });
    if (!succeeded(r)) throw new Error(`git ${args[0]} a échoué : ${tail(r.stderr || r.stdout, 800).replace(/Basic [A-Za-z0-9+/=]+/g, "Basic ***")}`);
    return r.stdout.trim();
  }

  static async clone(url: string, dir: string, token?: string, branch?: string): Promise<Git> {
    const g = new Git(process.cwd(), token);
    await g.git(["clone", "--depth", "50", ...(branch ? ["--branch", branch] : []), url, dir], true);
    return new Git(dir, token);
  }

  currentBranch() { return this.git(["rev-parse", "--abbrev-ref", "HEAD"]); }
  headSha() { return this.git(["rev-parse", "HEAD"]); }
  remoteUrl() { return this.git(["remote", "get-url", "origin"]); }

  async checkoutNew(branch: string, base: string) {
    await this.git(["checkout", "-B", branch, base]);
  }

  /** Annule toute modification (suivie ou non) sans toucher aux fichiers ignorés (node_modules…). */
  async discardChanges() {
    await this.git(["reset", "--hard", "-q"]);
    await this.git(["clean", "-fdq"]);
  }

  async changedFiles(): Promise<string[]> {
    const out = await this.git(["status", "--porcelain", "-uall"]);
    return out.split("\n").filter(Boolean).map((l) => l.slice(3).split(" -> ").at(-1)!);
  }

  /**
   * Committe les changements en excluant les artefacts de build/test que l'agent a pu créer
   * (au cas où le dépôt client ne les ignorerait pas).
   */
  async commitAll(message: string): Promise<boolean> {
    if ((await this.changedFiles()).length === 0) return false;
    await this.git(["add", "-A", "--", ".", ...JUNK.map((j) => `:(exclude,glob)${j}`)]);
    const staged = await this.git(["diff", "--cached", "--name-only"]);
    if (!staged) return false;
    await this.git(["commit", "-q", "-m", message]);
    return true;
  }

  /** Se place (détaché) sur `ref` en jetant toute modification, sans toucher aux branches existantes. */
  async startFrom(ref: string) {
    await this.git(["checkout", "-q", "-f", "--detach", ref]);
    await this.git(["clean", "-fdq"]);
  }

  /** Abandonne une branche de correctif ratée. */
  async abandon(branch: string, ref: string) {
    await this.startFrom(ref);
    await this.git(["branch", "-D", "-q", branch]).catch(() => undefined);
  }

  async diffStat(base: string) { return this.git(["diff", "--stat", `${base}...HEAD`]); }

  async push(branch: string) {
    await this.git(["push", "--force-with-lease", "-u", "origin", `${branch}:${branch}`], true);
  }
}
