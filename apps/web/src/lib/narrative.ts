import type { ActivityItem } from "@/lib/github";
import { callClaude } from "@/lib/llm";

export type GroupBy = "day" | "author" | "pr";

const NOISE_PATTERNS: RegExp[] = [
  /^fix(ed)?\s*(typo|lint|format|style|whitespace)/i,
  /^wip$/i,
  /^minor$/i,
  /^update$/i,
  /^cleanup$/i,
  /^nit$/i,
  /^tmp$/i,
  /^todo$/i,
];

export interface CommitGroup {
  label: string;
  commits: ActivityItem[];
  summary: string;
}

function isNoise(title: string | null | undefined): boolean {
  const first = (title ?? "").split("\n", 1)[0].trim();
  return NOISE_PATTERNS.some((p) => p.test(first));
}

function groupSummary(commits: ActivityItem[]): string {
  const meaningful = commits.filter((c) => !isNoise(c.title));
  const noiseCount = commits.length - meaningful.length;
  const lines = meaningful.map((c) => `- ${c.title ?? ""}`);
  if (noiseCount > 0) lines.push(`- ...and ${noiseCount} minor fixes`);
  return lines.join("\n");
}

function groupByDay(commits: ActivityItem[]): CommitGroup[] {
  const days = new Map<string, ActivityItem[]>();
  for (const c of commits) {
    const date = c.date ?? "";
    const day = date.includes("T") ? date.split("T", 1)[0] : date.slice(0, 10);
    const arr = days.get(day) ?? [];
    arr.push(c);
    days.set(day, arr);
  }
  return [...days.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day, cs]) => ({ label: day, commits: cs, summary: groupSummary(cs) }));
}

function groupByAuthor(commits: ActivityItem[]): CommitGroup[] {
  const authors = new Map<string, ActivityItem[]>();
  for (const c of commits) {
    const arr = authors.get(c.author) ?? [];
    arr.push(c);
    authors.set(c.author, arr);
  }
  return [...authors.entries()]
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([author, cs]) => ({ label: author, commits: cs, summary: groupSummary(cs) }));
}

function groupByPr(commits: ActivityItem[], prs: ActivityItem[]): CommitGroup[] {
  const groups: CommitGroup[] = [];
  const groupedIds = new Set<string>();
  for (const pr of prs) {
    const prNum = String(pr.number ?? "");
    if (!prNum) continue;
    const related = commits.filter(
      (c) => (c.body ?? "").includes(`#${prNum}`) || (c.title ?? "").includes(`#${prNum}`),
    );
    if (related.length > 0) {
      const indented = related.map((c) => `  - ${c.title ?? ""}`).join("\n");
      groups.push({
        label: `PR #${prNum}: ${pr.title}`,
        commits: related,
        summary: `${pr.title}\n${indented}`,
      });
      for (const r of related) if (r.id) groupedIds.add(r.id);
    }
  }
  const remaining = commits.filter((c) => !groupedIds.has(c.id));
  if (remaining.length > 0) {
    groups.push({
      label: "Other changes",
      commits: remaining,
      summary: groupSummary(remaining),
    });
  }
  return groups;
}

export function groupCommits(
  commits: ActivityItem[],
  prs: ActivityItem[] = [],
  groupBy: GroupBy = "day",
): CommitGroup[] {
  if (groupBy === "author") return groupByAuthor(commits);
  if (groupBy === "pr") return groupByPr(commits, prs);
  return groupByDay(commits);
}

export async function llmSummary(
  projectName: string,
  groups: CommitGroup[],
  maxTokens = 512,
): Promise<string> {
  if (groups.length === 0) return `No recent activity in ${projectName}.`;
  const sections = groups
    .slice(0, 10)
    .map((g) => `## ${g.label} (${g.commits.length} commits)\n${g.summary}`);
  const body = sections.join("\n\n");
  const prompt =
    `You are writing a brief weekly progress note for a solo founder's portfolio ` +
    `project '${projectName}'. Below are commit groups. Write 2–4 sentences of ` +
    `plain-English narrative that captures the substance of what shipped — group ` +
    `related changes, skip minor fixes, no bullet points, no headers.\n\n` +
    `${body}\n\nWrite the narrative now:`;
  return callClaude(prompt, maxTokens);
}
