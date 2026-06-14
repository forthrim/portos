import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projects, type Project } from "@/lib/db/schema";
import { BadRequest, NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";
import {
  type ActivityItem,
  findLinkedPrs,
  getCommitDiff,
  getIssue,
  getPr,
  getPrCommits,
  getPrFiles,
  getRepoSummary,
  listCommits,
  listIssues,
  listPullRequests,
  listReleases,
  parseRemote,
  parseSince,
  type DiffFile,
  type IssueDetail,
  type PrDetail,
  type RepoSummary,
} from "@/lib/github";
import { groupCommits, llmSummary, type CommitGroup, type GroupBy } from "@/lib/narrative";

const VALID_TYPES = new Set(["commits", "prs", "issues", "releases"] as const);
const DEFAULT_TYPES: ActivityType[] = ["commits", "prs", "issues", "releases"];
const REF_RE = /^[a-zA-Z0-9._/~^:@{}-]{1,200}$/;

export type ActivityType = "commits" | "prs" | "issues" | "releases";

async function resolveProject(projectId: string): Promise<Project> {
  const userId = await getCurrentUser();
  const [project] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  if (!project) throw NotFound("Project not found");
  return project;
}

function requireOwnerRepo(project: Project): [string, string] {
  const parsed = parseRemote(project.gitRemote);
  if (!parsed) {
    throw BadRequest(`Project '${project.id}' has no parseable GitHub remote`);
  }
  return parsed;
}

function filterTypes(types?: string[] | null): ActivityType[] {
  if (!types || types.length === 0) return [...DEFAULT_TYPES];
  return types.filter((t): t is ActivityType => VALID_TYPES.has(t as ActivityType));
}

async function fetchFeed(
  owner: string,
  repo: string,
  since: Date,
  limit: number,
  types: ActivityType[],
): Promise<ActivityItem[]> {
  const tasks: Promise<ActivityItem[]>[] = [];
  if (types.includes("commits")) tasks.push(listCommits(owner, repo, since, limit));
  if (types.includes("prs")) tasks.push(listPullRequests(owner, repo, since, limit));
  if (types.includes("issues")) tasks.push(listIssues(owner, repo, since, limit));
  if (types.includes("releases")) tasks.push(listReleases(owner, repo, since, limit));

  const results = await Promise.allSettled(tasks);
  const out: ActivityItem[] = [];
  for (const r of results) if (r.status === "fulfilled") out.push(...r.value);
  out.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  return out.slice(0, limit);
}

export interface GithubActivityResponse {
  project: string;
  since: string;
  total: number;
  activities: ActivityItem[];
}

export interface GithubActivityInput {
  projectId: string;
  since?: string | null;
  types?: string[] | null;
  limit?: number;
}

export async function githubActivity(
  input: GithubActivityInput,
): Promise<GithubActivityResponse> {
  const project = await resolveProject(input.projectId);
  const [owner, repo] = requireOwnerRepo(project);
  const since = parseSince(input.since);
  const limit = Math.min(Math.max(input.limit ?? 20, 1), 100);
  const selected = filterTypes(input.types);
  const activities = await fetchFeed(owner, repo, since, limit, selected);
  return {
    project: project.id,
    since: since.toISOString(),
    total: activities.length,
    activities,
  };
}

export interface CommitNarrativeResponse {
  project: string;
  since: string;
  group_by: GroupBy;
  total_commits: number;
  groups: Array<{ label: string; commit_count: number; summary: string }>;
  narrative?: string;
}

export interface CommitNarrativeInput {
  projectId: string;
  since?: string | null;
  groupBy?: GroupBy;
  summarize?: boolean;
}

export async function commitNarrative(
  input: CommitNarrativeInput,
): Promise<CommitNarrativeResponse> {
  const project = await resolveProject(input.projectId);
  const [owner, repo] = requireOwnerRepo(project);
  const since = parseSince(input.since);
  const groupBy: GroupBy = input.groupBy ?? "day";

  const [commits, prs] = await Promise.all([
    listCommits(owner, repo, since, 100),
    groupBy === "pr" ? listPullRequests(owner, repo, since, 50) : Promise.resolve<ActivityItem[]>([]),
  ]);
  const groups: CommitGroup[] = groupCommits(commits, prs, groupBy);

  const response: CommitNarrativeResponse = {
    project: project.id,
    since: since.toISOString(),
    group_by: groupBy,
    total_commits: commits.length,
    groups: groups.map((g) => ({
      label: g.label,
      commit_count: g.commits.length,
      summary: g.summary,
    })),
  };
  if (input.summarize) {
    response.narrative = await llmSummary(project.name, groups);
  }
  return response;
}

export async function githubSummary(
  projectId: string,
): Promise<{ project: string; github: RepoSummary }> {
  const project = await resolveProject(projectId);
  const [owner, repo] = requireOwnerRepo(project);
  const summary = await getRepoSummary(owner, repo);
  if (!summary) throw NotFound(`Repo ${owner}/${repo} not found on GitHub`);
  return { project: project.id, github: summary };
}

function detectRefType(ref: string): "pr" | "commit" | "tag" {
  if (/^#?\d+$/.test(ref) || /^pr[#-]?\d+$/i.test(ref)) return "pr";
  if (/^[0-9a-f]{7,40}$/i.test(ref)) return "commit";
  return "tag";
}

function extractPrNumber(ref: string): number {
  const m = ref.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

export interface GithubDiffResponse {
  project: string;
  ref: string;
  ref_type: "pr" | "commit" | "tag";
  files: DiffFile[];
  stats: { files_changed: number; additions: number; deletions: number };
}

export async function githubDiff(
  projectId: string,
  ref: string,
): Promise<GithubDiffResponse> {
  if (!REF_RE.test(ref) || ref.includes("..")) {
    throw BadRequest(`Invalid ref: '${ref}'`);
  }
  const project = await resolveProject(projectId);
  const [owner, repo] = requireOwnerRepo(project);
  const refType = detectRefType(ref);

  let files: DiffFile[];
  if (refType === "pr") {
    const prNum = extractPrNumber(ref);
    if (prNum === 0) throw BadRequest(`Invalid PR ref: '${ref}'`);
    files = await getPrFiles(owner, repo, prNum);
  } else {
    files = await getCommitDiff(owner, repo, ref);
  }

  const stats = {
    files_changed: files.length,
    additions: files.reduce((s, f) => s + f.additions, 0),
    deletions: files.reduce((s, f) => s + f.deletions, 0),
  };
  return { project: project.id, ref, ref_type: refType, files, stats };
}

export interface IssueContextResponse {
  project: string;
  issue: IssueDetail;
  linked_prs: Array<{
    pr: PrDetail;
    commits: ActivityItem[];
    diff_summary: Omit<DiffFile, "patch">[];
  }>;
  timeline: Array<{ date: string | null; event: string; detail: string }>;
}

export async function issueContext(
  projectId: string,
  issueNumber: number,
): Promise<IssueContextResponse> {
  const project = await resolveProject(projectId);
  const [owner, repo] = requireOwnerRepo(project);

  const issue = await getIssue(owner, repo, issueNumber);
  if (!issue) throw NotFound(`Issue #${issueNumber} not found`);

  const linkedPrNumbers = await findLinkedPrs(owner, repo, issueNumber);
  const linkedResults = await Promise.all(
    linkedPrNumbers.map(async (n) =>
      Promise.all([
        getPr(owner, repo, n),
        getPrCommits(owner, repo, n),
        getPrFiles(owner, repo, n),
      ]),
    ),
  );

  const linkedPrs: IssueContextResponse["linked_prs"] = [];
  for (const [pr, commits, files] of linkedResults) {
    if (!pr) continue;
    const diffSummary = files.map(({ patch: _patch, ...rest }) => rest);
    linkedPrs.push({ pr, commits, diff_summary: diffSummary });
  }

  const timeline: IssueContextResponse["timeline"] = [];
  if (issue.created_at) {
    timeline.push({
      date: issue.created_at,
      event: "issue_opened",
      detail: `Issue #${issue.number} opened: ${issue.title ?? ""}`,
    });
  }
  if (issue.closed_at) {
    timeline.push({
      date: issue.closed_at,
      event: "issue_closed",
      detail: `Issue #${issue.number} closed`,
    });
  }
  for (const entry of linkedPrs) {
    const { pr, commits } = entry;
    if (pr.merged_at) {
      timeline.push({
        date: pr.merged_at,
        event: "pr_merged",
        detail: `PR #${pr.number}: ${pr.title ?? ""}`,
      });
    } else if (commits.length > 0) {
      timeline.push({
        date: commits[0].date,
        event: "pr_opened",
        detail: `PR #${pr.number}: ${pr.title ?? ""} (open)`,
      });
    }
    for (const c of commits) {
      timeline.push({
        date: c.date,
        event: "commit",
        detail: `${(c.id ?? "").slice(0, 7)}: ${c.title ?? ""}`,
      });
    }
  }
  timeline.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));

  return { project: project.id, issue, linked_prs: linkedPrs, timeline };
}

const LINKED_ISSUE_RES: RegExp[] = [
  /(?:fix|fixes|fixed|close|closes|closed|resolve|resolves|resolved)\s+#(\d+)/gi,
  /(?:fix|fixes|fixed|close|closes|closed|resolve|resolves|resolved)\s+https?:\/\/github\.com\/[^/]+\/[^/]+\/issues\/(\d+)/gi,
];

function parseLinkedIssues(body: string): number[] {
  const nums = new Set<number>();
  for (const re of LINKED_ISSUE_RES) {
    for (const m of body.matchAll(re)) nums.add(parseInt(m[1], 10));
  }
  return [...nums];
}

export interface PrContextResponse {
  project: string;
  pr: PrDetail;
  linked_issues: IssueDetail[];
  commits: ActivityItem[];
  diff: { files: DiffFile[]; stats: { files_changed: number; additions: number; deletions: number } };
}

export async function prContext(
  projectId: string,
  number: number,
  includeDiff = false,
): Promise<PrContextResponse> {
  const project = await resolveProject(projectId);
  const [owner, repo] = requireOwnerRepo(project);

  const pr = await getPr(owner, repo, number);
  if (!pr) throw NotFound(`PR #${number} not found`);

  const [commits, diffFiles] = await Promise.all([
    getPrCommits(owner, repo, number),
    getPrFiles(owner, repo, number),
  ]);

  const issueNumbers = parseLinkedIssues(pr.body);
  const linkedIssues = (
    await Promise.all(issueNumbers.map((n) => getIssue(owner, repo, n)))
  ).filter((i): i is IssueDetail => i !== null);

  const files = includeDiff
    ? diffFiles
    : diffFiles.map(({ patch: _patch, ...rest }) => rest as DiffFile);
  const stats = {
    files_changed: diffFiles.length,
    additions: diffFiles.reduce((s, f) => s + f.additions, 0),
    deletions: diffFiles.reduce((s, f) => s + f.deletions, 0),
  };
  return { project: project.id, pr, linked_issues: linkedIssues, commits, diff: { files, stats } };
}

export interface CrossProjectActivityResponse {
  period: { since: string; until: string };
  projects: Array<{ id: string; name: string; activities: ActivityItem[] }>;
  summary: { total_commits: number; prs_merged: number; issues_closed: number };
}

export interface CrossProjectActivityInput {
  projects?: string;
  since?: string | null;
  types?: string[] | null;
}

export async function crossProjectActivity(
  input: CrossProjectActivityInput = {},
): Promise<CrossProjectActivityResponse> {
  const userId = await getCurrentUser();
  const since = parseSince(input.since);
  const selected = filterTypes(input.types);
  const projectsArg = (input.projects ?? "all").trim().toLowerCase();

  let target: Project[];
  if (projectsArg === "all") {
    target = await db
      .select()
      .from(projects)
      .where(and(eq(projects.userId, userId), isNotNull(projects.gitRemote)));
  } else {
    const ids = (input.projects ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    target = ids.length
      ? await db
          .select()
          .from(projects)
          .where(and(eq(projects.userId, userId), inArray(projects.id, ids)))
      : [];
  }
  if (target.length === 0) throw NotFound("No matching projects with git_remote");

  const perProject = await Promise.all(
    target.map(async (p) => {
      const parsed = parseRemote(p.gitRemote);
      if (!parsed) return { id: p.id, name: p.name, activities: [] as ActivityItem[] };
      const [owner, repo] = parsed;
      const activities = await fetchFeed(owner, repo, since, 30, selected);
      return { id: p.id, name: p.name, activities };
    }),
  );

  const all = perProject.flatMap((e) => e.activities);
  const summary = {
    total_commits: all.filter((a) => a.type === "commit").length,
    prs_merged: all.filter((a) => a.type === "pr" && a.state === "merged").length,
    issues_closed: all.filter((a) => a.type === "issue" && a.state === "closed").length,
  };
  return {
    period: { since: since.toISOString(), until: new Date().toISOString() },
    projects: perProject,
    summary,
  };
}
