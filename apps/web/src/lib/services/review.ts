import { and, between, eq, gte, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  decisions,
  milestones,
  projects,
  type Project,
} from "@/lib/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { listCommits, parseRemote } from "@/lib/github";
import { groupCommits, llmSummary } from "@/lib/narrative";

const STALE_DAYS = 14;

interface ProjectSummary {
  id: string;
  name: string;
  priority: Project["priority"];
  last_commit: string | null;
}

function projectSummary(p: Project): ProjectSummary {
  return {
    id: p.id,
    name: p.name,
    priority: p.priority,
    last_commit: p.lastCommit,
  };
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function startOfIsoWeek(today: Date): Date {
  // Monday-based week start, in UTC
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = day === 0 ? 6 : day - 1;
  d.setUTCDate(d.getUTCDate() - diff);
  return d;
}

function isoWeekLabel(d: Date): string {
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((+target - +yearStart) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

interface FocusNarrative {
  id: string;
  name: string;
  commit_count?: number;
  narrative?: string;
  error?: string;
}

async function focusNarrative(
  project: Project,
  weekStart: Date,
): Promise<FocusNarrative | null> {
  const parsed = parseRemote(project.gitRemote);
  if (!parsed) return null;
  const [owner, repo] = parsed;
  try {
    const commits = await listCommits(owner, repo, weekStart, 50);
    if (commits.length === 0) return null;
    const groups = groupCommits(commits, [], "day");
    const narrative = await llmSummary(project.name, groups, 300);
    return {
      id: project.id,
      name: project.name,
      commit_count: commits.length,
      narrative,
    };
  } catch (err) {
    return {
      id: project.id,
      name: project.name,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface WeeklyReview {
  week: string;
  moved: ProjectSummary[];
  stale: ProjectSummary[];
  decisions_made: Array<{
    id: string;
    project_id: string;
    choice: string;
    reason: string | null;
    decided_at: string;
  }>;
  milestones_completed: Array<{
    id: string;
    project_id: string;
    goal_id: string;
    title: string;
    done_at: string | null;
  }>;
  focus_projects: ProjectSummary[];
  product_pulse: Array<{
    id: string;
    name: string;
    key_metric: string | null;
    metric_current: string | null;
    metric_target: string | null;
    scan_ran_at: string | null;
  }>;
  narratives: FocusNarrative[];
}

export async function getWeeklyReview(narrate = false): Promise<WeeklyReview> {
  const userId = await getCurrentUser();
  const today = new Date();
  const weekStart = startOfIsoWeek(today);
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const weekLabel = isoWeekLabel(today);

  const staleCutoff = new Date(today);
  staleCutoff.setUTCDate(staleCutoff.getUTCDate() - STALE_DAYS);

  const [
    projectsWithCommits,
    milestonesDone,
    decisionsMade,
    staleProjects,
    focusProjects,
    productPulse,
  ] = await Promise.all([
    db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.userId, userId),
          between(projects.lastCommit, isoDate(weekStart), isoDate(weekEnd)),
        ),
      ),
    db
      .select()
      .from(milestones)
      .where(
        and(
          eq(milestones.userId, userId),
          eq(milestones.done, true),
          gte(milestones.doneAt, weekStart),
        ),
      ),
    db
      .select()
      .from(decisions)
      .where(and(eq(decisions.userId, userId), gte(decisions.decidedAt, weekStart))),
    db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.userId, userId),
          or(eq(projects.priority, "active"), eq(projects.priority, "focus"))!,
          or(lte(projects.lastCommit, isoDate(staleCutoff)), isNull(projects.lastCommit))!,
        ),
      ),
    db
      .select()
      .from(projects)
      .where(and(eq(projects.userId, userId), eq(projects.priority, "focus")))
      .orderBy(projects.tier, projects.name),
    db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.userId, userId),
          eq(projects.priority, "focus"),
          isNotNull(projects.keyMetric),
        ),
      )
      .orderBy(projects.tier, projects.name),
  ]);

  const movedIds = new Set<string>();
  for (const p of projectsWithCommits) movedIds.add(p.id);
  for (const m of milestonesDone) movedIds.add(m.projectId);

  const movedProjects: Project[] = movedIds.size
    ? await db
        .select()
        .from(projects)
        .where(and(eq(projects.userId, userId), inArray(projects.id, [...movedIds])))
    : [];

  let narratives: FocusNarrative[] = [];
  if (narrate) {
    const results = await Promise.all(focusProjects.map((p) => focusNarrative(p, weekStart)));
    narratives = results.filter((n): n is FocusNarrative => n !== null);
  }

  return {
    week: weekLabel,
    moved: movedProjects.map(projectSummary),
    stale: staleProjects.map(projectSummary),
    decisions_made: decisionsMade.map((d) => ({
      id: d.id,
      project_id: d.projectId,
      choice: d.choice,
      reason: d.reason,
      decided_at: d.decidedAt.toISOString(),
    })),
    milestones_completed: milestonesDone.map((m) => ({
      id: m.id,
      project_id: m.projectId,
      goal_id: m.goalId,
      title: m.title,
      done_at: m.doneAt ? m.doneAt.toISOString() : null,
    })),
    focus_projects: focusProjects.map(projectSummary),
    product_pulse: productPulse.map((p) => ({
      id: p.id,
      name: p.name,
      key_metric: p.keyMetric,
      metric_current: p.metricCurrent,
      metric_target: p.metricTarget,
      scan_ran_at: p.scanRanAt ? p.scanRanAt.toISOString() : null,
    })),
    narratives,
  };
}
