const GH_API = "https://api.github.com";
const REMOTE_RE = /github\.com[:/]([^/]+)\/([^/.]+?)(?:\.git)?$/;
const PATCH_MAX_CHARS = 2000;

export function parseRemote(gitRemote: string | null | undefined): [string, string] | null {
  if (!gitRemote) return null;
  const m = gitRemote.match(REMOTE_RE);
  if (!m) return null;
  return [m[1], m[2]];
}

// Accepts '7d', '2w', '1m', or ISO date. Defaults to 7 days ago.
export function parseSince(since?: string | null): Date {
  const now = new Date();
  if (!since) return new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  const m = since.trim().match(/^(\d+)([dwm])$/);
  if (m) {
    const n = parseInt(m[1], 10);
    const unit = m[2];
    if (unit === "d") return new Date(now.getTime() - n * 24 * 3600 * 1000);
    if (unit === "w") return new Date(now.getTime() - n * 7 * 24 * 3600 * 1000);
    if (unit === "m") return new Date(now.getTime() - n * 30 * 24 * 3600 * 1000);
  }
  const parsed = new Date(since.replace("Z", "+00:00"));
  if (!isNaN(parsed.getTime())) return parsed;
  return new Date(now.getTime() - 7 * 24 * 3600 * 1000);
}

export function truncatePatch(patch: string | null | undefined): string | null {
  if (!patch) return null;
  if (patch.length <= PATCH_MAX_CHARS) return patch;
  return patch.slice(0, PATCH_MAX_CHARS) + "\n[truncated]";
}

export function ghHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function gh<T = unknown>(
  path: string,
  init?: RequestInit & { searchParams?: Record<string, string | number | undefined> },
): Promise<T> {
  const url = new URL(`${GH_API}${path}`);
  if (init?.searchParams) {
    for (const [k, v] of Object.entries(init.searchParams)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }
  }
  const res = await fetch(url, {
    ...init,
    headers: { ...ghHeaders(), ...(init?.headers ?? {}) },
    signal: init?.signal ?? AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const err = new Error(`GitHub ${res.status}: ${body}`) as Error & { status: number };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export function isGhStatus(err: unknown, status: number): boolean {
  return (
    err !== null &&
    typeof err === "object" &&
    "status" in err &&
    (err as { status: unknown }).status === status
  );
}

// Returns null if the resource is missing (404). Throws on other errors.
async function ghOptional<T>(
  path: string,
  init?: RequestInit & { searchParams?: Record<string, string | number | undefined> },
): Promise<T | null> {
  try {
    return await gh<T>(path, init);
  } catch (err) {
    if (isGhStatus(err, 404)) return null;
    throw err;
  }
}

// ── Activity feeds (mirrors GitHubClient methods) ─────────────────────────────

export interface ActivityItem {
  id: string;
  type: "commit" | "pr" | "issue" | "release";
  title: string | null;
  body: string;
  author: string;
  date: string | null;
  url: string | null;
  number?: number;
  state?: string;
  labels?: string[];
  milestone?: string | null;
  tag?: string | null;
}

interface RawCommit {
  sha?: string;
  html_url?: string | null;
  commit?: {
    message?: string;
    author?: { date?: string; name?: string };
  };
  author?: { login?: string } | null;
}

function shapeCommit(c: RawCommit): ActivityItem {
  const commit = c.commit ?? {};
  const authorObj = c.author ?? {};
  const commitAuthor = commit.author ?? {};
  const message = commit.message ?? "";
  return {
    id: c.sha ?? "",
    type: "commit",
    title: message.split("\n", 1)[0],
    body: message,
    author: authorObj.login ?? commitAuthor.name ?? "unknown",
    date: commitAuthor.date ?? null,
    url: c.html_url ?? null,
  };
}

export async function listCommits(
  owner: string,
  repo: string,
  since: Date,
  limit = 30,
): Promise<ActivityItem[]> {
  const data = await ghOptional<RawCommit[]>(`/repos/${owner}/${repo}/commits`, {
    searchParams: { since: since.toISOString().replace(/\.\d{3}Z$/, "Z"), per_page: limit },
  });
  return (data ?? []).map(shapeCommit);
}

interface RawPR {
  number?: number;
  title?: string | null;
  body?: string | null;
  user?: { login?: string } | null;
  updated_at?: string | null;
  merged_at?: string | null;
  state?: string;
  html_url?: string | null;
  labels?: Array<{ name?: string }> | null;
  milestone?: { title?: string } | null;
}

export async function listPullRequests(
  owner: string,
  repo: string,
  since: Date,
  limit = 30,
): Promise<ActivityItem[]> {
  const data = await ghOptional<RawPR[]>(`/repos/${owner}/${repo}/pulls`, {
    searchParams: { state: "all", sort: "updated", direction: "desc", per_page: limit },
  });
  if (!data) return [];
  const out: ActivityItem[] = [];
  for (const pr of data) {
    if (pr.updated_at && new Date(pr.updated_at.replace("Z", "+00:00")) < since) continue;
    const user = pr.user ?? {};
    const state = pr.merged_at ? "merged" : (pr.state ?? "open");
    out.push({
      id: `pr-${pr.number}`,
      number: pr.number,
      type: "pr",
      title: pr.title ?? null,
      body: pr.body ?? "",
      author: user.login ?? "unknown",
      date: pr.updated_at ?? null,
      url: pr.html_url ?? null,
      state,
      labels: (pr.labels ?? []).map((l) => l?.name).filter((n): n is string => !!n),
      milestone: pr.milestone?.title ?? null,
    });
  }
  return out;
}

interface RawIssue {
  number?: number;
  title?: string | null;
  body?: string | null;
  user?: { login?: string } | null;
  state?: string;
  updated_at?: string | null;
  created_at?: string | null;
  closed_at?: string | null;
  html_url?: string | null;
  labels?: Array<{ name?: string }> | null;
  assignees?: Array<{ login?: string }> | null;
  milestone?: { title?: string } | null;
  pull_request?: unknown;
}

export async function listIssues(
  owner: string,
  repo: string,
  since: Date,
  limit = 30,
): Promise<ActivityItem[]> {
  const data = await ghOptional<RawIssue[]>(`/repos/${owner}/${repo}/issues`, {
    searchParams: {
      state: "all",
      sort: "updated",
      direction: "desc",
      since: since.toISOString().replace(/\.\d{3}Z$/, "Z"),
      per_page: limit,
    },
  });
  if (!data) return [];
  const out: ActivityItem[] = [];
  for (const i of data) {
    if (i.pull_request) continue; // skip PRs that come back from issues endpoint
    const user = i.user ?? {};
    out.push({
      id: `issue-${i.number}`,
      number: i.number,
      type: "issue",
      title: i.title ?? null,
      body: i.body ?? "",
      author: user.login ?? "unknown",
      date: i.updated_at ?? null,
      url: i.html_url ?? null,
      state: i.state,
      labels: (i.labels ?? []).map((l) => l?.name).filter((n): n is string => !!n),
      milestone: i.milestone?.title ?? null,
    });
  }
  return out;
}

interface RawRelease {
  id?: number;
  name?: string | null;
  tag_name?: string | null;
  body?: string | null;
  published_at?: string | null;
  created_at?: string | null;
  html_url?: string | null;
  author?: { login?: string } | null;
}

export async function listReleases(
  owner: string,
  repo: string,
  since: Date,
  limit = 30,
): Promise<ActivityItem[]> {
  const data = await ghOptional<RawRelease[]>(`/repos/${owner}/${repo}/releases`, {
    searchParams: { per_page: limit },
  });
  if (!data) return [];
  const out: ActivityItem[] = [];
  for (const r of data) {
    const published = r.published_at ?? r.created_at;
    if (published && new Date(published.replace("Z", "+00:00")) < since) continue;
    out.push({
      id: `release-${r.id}`,
      type: "release",
      title: r.name ?? r.tag_name ?? null,
      body: r.body ?? "",
      author: r.author?.login ?? "unknown",
      date: published ?? null,
      url: r.html_url ?? null,
      tag: r.tag_name ?? null,
    });
  }
  return out;
}

// ── Repo summary ──────────────────────────────────────────────────────────────

interface RawRepo {
  full_name?: string;
  description?: string | null;
  language?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  open_issues_count?: number;
  default_branch?: string;
}

interface RawContributor {
  login?: string;
  contributions?: number;
}

export interface RepoSummary {
  name: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  open_issues: number;
  commits_last_week: number;
  top_contributors: Array<{ login: string; contributions: number }>;
  latest_release: { tag: string | null; name: string | null; date: string | null } | null;
  default_branch: string | null;
}

export async function getRepoSummary(owner: string, repo: string): Promise<RepoSummary | null> {
  const repoData = await ghOptional<RawRepo>(`/repos/${owner}/${repo}`);
  if (!repoData) return null;

  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [contribs, recentCommits, latestRelease] = await Promise.all([
    ghOptional<RawContributor[]>(`/repos/${owner}/${repo}/contributors`, {
      searchParams: { per_page: 5 },
    }),
    ghOptional<RawCommit[]>(`/repos/${owner}/${repo}/commits`, {
      searchParams: {
        since: weekAgo.toISOString().replace(/\.\d{3}Z$/, "Z"),
        per_page: 100,
      },
    }),
    ghOptional<RawRelease>(`/repos/${owner}/${repo}/releases/latest`),
  ]);

  return {
    name: repoData.full_name ?? `${owner}/${repo}`,
    description: repoData.description ?? "",
    language: repoData.language ?? "Unknown",
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    open_issues: repoData.open_issues_count ?? 0,
    commits_last_week: (recentCommits ?? []).length,
    top_contributors: (contribs ?? []).map((c) => ({
      login: c.login ?? "unknown",
      contributions: c.contributions ?? 0,
    })),
    latest_release: latestRelease
      ? {
          tag: latestRelease.tag_name ?? null,
          name: latestRelease.name ?? latestRelease.tag_name ?? null,
          date: latestRelease.published_at ?? latestRelease.created_at ?? null,
        }
      : null,
    default_branch: repoData.default_branch ?? null,
  };
}

// ── Diffs ─────────────────────────────────────────────────────────────────────

export interface DiffFile {
  filename: string | null;
  status: string;
  additions: number;
  deletions: number;
  patch: string | null;
}

interface RawCommitWithFiles {
  files?: Array<{
    filename?: string;
    status?: string;
    additions?: number;
    deletions?: number;
    patch?: string | null;
  }>;
}

function shapeFile(f: {
  filename?: string;
  status?: string;
  additions?: number;
  deletions?: number;
  patch?: string | null;
}): DiffFile {
  return {
    filename: f.filename ?? null,
    status: f.status ?? "modified",
    additions: f.additions ?? 0,
    deletions: f.deletions ?? 0,
    patch: truncatePatch(f.patch),
  };
}

export async function getCommitDiff(owner: string, repo: string, sha: string): Promise<DiffFile[]> {
  const data = await ghOptional<RawCommitWithFiles>(`/repos/${owner}/${repo}/commits/${sha}`);
  return (data?.files ?? []).map(shapeFile);
}

export async function getPrFiles(owner: string, repo: string, number: number): Promise<DiffFile[]> {
  const data = await ghOptional<Array<Parameters<typeof shapeFile>[0]>>(
    `/repos/${owner}/${repo}/pulls/${number}/files`,
    { searchParams: { per_page: 30 } },
  );
  return (data ?? []).map(shapeFile);
}

// ── Issue / PR detail ─────────────────────────────────────────────────────────

export interface IssueDetail {
  number: number;
  title: string | null;
  body: string;
  state: string;
  author: string;
  labels: string[];
  assignees: string[];
  milestone: string | null;
  created_at: string | null;
  closed_at: string | null;
  url: string | null;
}

export async function getIssue(
  owner: string,
  repo: string,
  number: number,
): Promise<IssueDetail | null> {
  const data = await ghOptional<RawIssue>(`/repos/${owner}/${repo}/issues/${number}`);
  if (!data) return null;
  return {
    number: data.number ?? number,
    title: data.title ?? null,
    body: data.body ?? "",
    state: data.state ?? "open",
    author: data.user?.login ?? "unknown",
    labels: (data.labels ?? []).map((l) => l?.name).filter((n): n is string => !!n),
    assignees: (data.assignees ?? []).map((a) => a?.login).filter((n): n is string => !!n),
    milestone: data.milestone?.title ?? null,
    created_at: data.created_at ?? null,
    closed_at: data.closed_at ?? null,
    url: data.html_url ?? null,
  };
}

export interface PrDetail {
  number: number;
  title: string | null;
  body: string;
  state: string;
  author: string;
  labels: string[];
  reviewers: string[];
  merged: boolean;
  merged_at: string | null;
  url: string | null;
  additions: number;
  deletions: number;
  changed_files: number;
}

interface RawPRDetail extends RawPR {
  merged?: boolean;
  requested_reviewers?: Array<{ login?: string }>;
  additions?: number;
  deletions?: number;
  changed_files?: number;
}

export async function getPr(
  owner: string,
  repo: string,
  number: number,
): Promise<PrDetail | null> {
  const data = await ghOptional<RawPRDetail>(`/repos/${owner}/${repo}/pulls/${number}`);
  if (!data) return null;
  const merged = Boolean(data.merged);
  return {
    number: data.number ?? number,
    title: data.title ?? null,
    body: data.body ?? "",
    state: merged ? "merged" : (data.state ?? "open"),
    author: data.user?.login ?? "unknown",
    labels: (data.labels ?? []).map((l) => l?.name).filter((n): n is string => !!n),
    reviewers: (data.requested_reviewers ?? [])
      .map((r) => r?.login)
      .filter((n): n is string => !!n),
    merged,
    merged_at: data.merged_at ?? null,
    url: data.html_url ?? null,
    additions: data.additions ?? 0,
    deletions: data.deletions ?? 0,
    changed_files: data.changed_files ?? 0,
  };
}

export async function getPrCommits(
  owner: string,
  repo: string,
  number: number,
): Promise<ActivityItem[]> {
  const data = await ghOptional<RawCommit[]>(
    `/repos/${owner}/${repo}/pulls/${number}/commits`,
    { searchParams: { per_page: 100 } },
  );
  return (data ?? []).map(shapeCommit);
}

interface SearchResult {
  items?: Array<{ number?: number; pull_request?: unknown }>;
}

export async function findLinkedPrs(
  owner: string,
  repo: string,
  issueNumber: number,
): Promise<number[]> {
  const data = await ghOptional<SearchResult>("/search/issues", {
    searchParams: { q: `repo:${owner}/${repo} is:pr ${issueNumber}`, per_page: 20 },
  });
  return (data?.items ?? [])
    .filter((it) => it.pull_request && it.number)
    .map((it) => it.number!) as number[];
}
