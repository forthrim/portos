/**
 * Server-side API surface used by Server Components.
 *
 * Historically this was an HTTP client to a FastAPI backend. After the merger
 * with content-ops, it is a thin shim over `lib/services/*` + `lib/serialize`
 * so the existing UI keeps consuming the same snake_case shapes (the OpenAPI
 * contract) without any JSX rewrites.
 */
import type {
  Project, ProjectPatch, Decision, DecisionCreate, Activity,
  Goal, GoalCreate, GoalPatch, Milestone, MilestoneCreate, MilestonePatch,
  WeeklyReview, SyncResult, SyncStatus,
} from "@/types/api";

import {
  listProjects as svcListProjects,
  getProject as svcGetProject,
  patchProject as svcPatchProject,
  type ListProjectsFilters,
} from "@/lib/services/projects";
import { createDecision as svcCreateDecision, listDecisions as svcListDecisions } from "@/lib/services/decisions";
import { listActivity as svcListActivity } from "@/lib/services/activity";
import {
  listAllGoals as svcListAllGoals,
  listGoalsForProject as svcListGoalsForProject,
  createGoal as svcCreateGoal,
  patchGoal as svcPatchGoal,
} from "@/lib/services/goals";
import {
  listMilestones as svcListMilestones,
  createMilestone as svcCreateMilestone,
  patchMilestone as svcPatchMilestone,
  deleteMilestone as svcDeleteMilestone,
} from "@/lib/services/milestones";
import { getGithubSyncStatus, syncGithub } from "@/lib/services/sync";
import { getWeeklyReview as svcGetWeeklyReview } from "@/lib/services/review";
import { scanProject } from "@/lib/services/intelligence";
import {
  toApiProject,
  toApiDecision,
  toApiActivity,
  toApiGoal,
  toApiMilestone,
} from "@/lib/serialize";

// ── Projects ─────────────────────────────────────────────────────────────────

export async function getProjects(params?: Record<string, string>): Promise<Project[]> {
  const filters: ListProjectsFilters = {};
  if (params?.priority) filters.priority = params.priority as Project["priority"];
  if (params?.category) filters.category = params.category as Project["category"];
  if (params?.tier) filters.tier = parseInt(params.tier, 10);
  if (params?.needs_decision === "true") filters.needsDecision = true;
  const rows = await svcListProjects(filters);
  return rows.map(toApiProject);
}

export async function getProject(id: string): Promise<Project> {
  return toApiProject(await svcGetProject(id));
}

export async function patchProject(id: string, patch: ProjectPatch): Promise<Project> {
  // Snake_case → camelCase mapping for fields the patch endpoint accepts.
  const camel: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    const map: Record<string, string> = {
      next_action: "nextAction",
      target_users: "targetUsers",
      value_prop: "valueProp",
      key_metric: "keyMetric",
      metric_current: "metricCurrent",
      metric_target: "metricTarget",
      scan_query: "scanQuery",
      blocked_by: "blockedBy",
    };
    camel[map[k] ?? k] = v;
  }
  return toApiProject(await svcPatchProject(id, camel));
}

// ── Decisions ─────────────────────────────────────────────────────────────────

export async function createDecision(projectId: string, body: DecisionCreate): Promise<Decision> {
  return toApiDecision(await svcCreateDecision(projectId, body));
}

export async function getDecisions(): Promise<Decision[]> {
  const rows = await svcListDecisions();
  return rows.map(toApiDecision);
}

// ── Activity ──────────────────────────────────────────────────────────────────

export async function getActivity(projectId?: string): Promise<Activity[]> {
  const rows = await svcListActivity({ projectId });
  return rows.map(toApiActivity);
}

// ── Goals ─────────────────────────────────────────────────────────────────

export async function getAllGoals(): Promise<Goal[]> {
  const rows = await svcListAllGoals();
  return rows.map(toApiGoal);
}

export async function getGoals(projectId: string): Promise<Goal[]> {
  const rows = await svcListGoalsForProject(projectId);
  return rows.map(toApiGoal);
}

export async function createGoal(projectId: string, body: GoalCreate): Promise<Goal> {
  return toApiGoal(
    await svcCreateGoal(projectId, {
      title: body.title,
      description: body.description ?? null,
      targetDate: body.target_date ?? null,
    }),
  );
}

export async function patchGoal(goalId: string, patch: GoalPatch): Promise<Goal> {
  return toApiGoal(
    await svcPatchGoal(goalId, {
      title: patch.title ?? undefined,
      description: patch.description ?? undefined,
      status: patch.status,
      targetDate: patch.target_date ?? undefined,
    }),
  );
}

// ── Milestones ─────────────────────────────────────────────────────────────

export async function getMilestones(goalId: string): Promise<Milestone[]> {
  const rows = await svcListMilestones(goalId);
  return rows.map(toApiMilestone);
}

export async function createMilestone(goalId: string, body: MilestoneCreate): Promise<Milestone> {
  return toApiMilestone(
    await svcCreateMilestone(goalId, {
      title: body.title,
      dueDate: body.due_date ?? null,
      sortOrder: body.sort_order,
    }),
  );
}

export async function patchMilestone(milestoneId: string, patch: MilestonePatch): Promise<Milestone> {
  return toApiMilestone(
    await svcPatchMilestone(milestoneId, {
      title: patch.title ?? undefined,
      done: patch.done,
      dueDate: patch.due_date ?? undefined,
      sortOrder: patch.sort_order,
    }),
  );
}

export async function deleteMilestone(milestoneId: string): Promise<void> {
  await svcDeleteMilestone(milestoneId);
}

// ── Sync ──────────────────────────────────────────────────────────────────

export async function getSyncStatus(): Promise<SyncStatus> {
  return getGithubSyncStatus();
}

export async function syncGithubAction(): Promise<SyncResult> {
  return syncGithub();
}

// Backwards-compat alias used by GithubSyncPanel.
export { syncGithubAction as syncGithub };

// ── Intelligence ──────────────────────────────────────────────────────────

export async function runProjectScan(id: string): Promise<Project> {
  return toApiProject(await scanProject(id));
}

// ── Review ────────────────────────────────────────────────────────────────

export async function getWeeklyReview(): Promise<WeeklyReview> {
  // Service already returns the snake_case-shaped response.
  return (await svcGetWeeklyReview()) as unknown as WeeklyReview;
}

// ── Auth (kept for back-compat — unused after Phase 6) ────────────────────

export async function login(): Promise<{ access_token: string; token_type: string }> {
  throw new Error("login() removed; use POST /api/auth/login instead");
}
