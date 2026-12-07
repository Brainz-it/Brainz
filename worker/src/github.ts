import { Octokit } from "@octokit/rest";

export function parseGithubRemote(url: string): { owner: string; repo: string } | undefined {
  const m = url.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  return m ? { owner: m[1]!, repo: m[2]! } : undefined;
}

/** Ouvre (ou met à jour) une PR brouillon. Compatible GitHub Enterprise Server via baseUrl. */
export class GitHubClient {
  private readonly octokit: Octokit;
  constructor(token: string, private readonly owner: string, private readonly repo: string, baseUrl?: string) {
    this.octokit = new Octokit({ auth: token, ...(baseUrl ? { baseUrl } : {}), userAgent: "brainz-remediation-worker" });
  }

  async upsertPullRequest(p: { head: string; base: string; title: string; body: string; labels: string[] }): Promise<string> {
    const { owner, repo } = this;
    const existing = await this.octokit.pulls.list({ owner, repo, head: `${owner}:${p.head}`, state: "open", per_page: 1 });
    let number: number;
    let url: string;
    if (existing.data[0]) {
      const pr = await this.octokit.pulls.update({ owner, repo, pull_number: existing.data[0].number, title: p.title, body: p.body });
      number = pr.data.number; url = pr.data.html_url;
    } else {
      const pr = await this.octokit.pulls.create({ owner, repo, head: p.head, base: p.base, title: p.title, body: p.body, draft: true, maintainer_can_modify: true });
      number = pr.data.number; url = pr.data.html_url;
    }
    if (p.labels.length) {
      await this.octokit.issues.addLabels({ owner, repo, issue_number: number, labels: p.labels }).catch(() => undefined);
    }
    return url;
  }
}
