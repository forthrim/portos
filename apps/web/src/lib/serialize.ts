/**
 * Serialize Drizzle rows (camelCase) to the snake_case API shape that the UI
 * already consumes. Keeps the wire format stable so existing JSX templates
 * don't need to change.
 */
import type {
  Activity,
  Decision,
  Draft,
  Goal,
  Milestone,
  Project,
  Publication,
  XPost,
} from "@/lib/db/schema";

function dt(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

function dtRequired(d: Date): string {
  return d.toISOString();
}

export function toApiProject(p: Project) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    category: p.category,
    tier: p.tier,
    state: p.state,
    priority: p.priority,
    has_billing: p.hasBilling,
    git_remote: p.gitRemote,
    stack: p.stack,
    last_commit: p.lastCommit,
    next_action: p.nextAction,
    notes: p.notes,
    target_users: p.targetUsers,
    value_prop: p.valueProp,
    key_metric: p.keyMetric,
    metric_current: p.metricCurrent,
    metric_target: p.metricTarget,
    scan_query: p.scanQuery,
    scan_brief: p.scanBrief,
    scan_ran_at: dt(p.scanRanAt),
    blocked_by: p.blockedBy,
    mrr: p.mrr,
    created_at: dtRequired(p.createdAt),
    updated_at: dtRequired(p.updatedAt),
  };
}

export function toApiDecision(d: Decision) {
  return {
    id: d.id,
    project_id: d.projectId,
    choice: d.choice,
    reason: d.reason,
    decided_at: dtRequired(d.decidedAt),
  };
}

export function toApiActivity(a: Activity) {
  return {
    id: a.id,
    project_id: a.projectId,
    source: a.source,
    note: a.note,
    timestamp: dtRequired(a.timestamp),
  };
}

export function toApiGoal(g: Goal) {
  return {
    id: g.id,
    project_id: g.projectId,
    title: g.title,
    description: g.description,
    status: g.status,
    target_date: g.targetDate,
    achieved_at: dt(g.achievedAt),
    created_at: dtRequired(g.createdAt),
    updated_at: dtRequired(g.updatedAt),
  };
}

export function toApiMilestone(m: Milestone) {
  return {
    id: m.id,
    goal_id: m.goalId,
    project_id: m.projectId,
    title: m.title,
    done: m.done,
    due_date: m.dueDate,
    done_at: dt(m.doneAt),
    sort_order: m.sortOrder,
    created_at: dtRequired(m.createdAt),
  };
}

export function toApiDraft(d: Draft) {
  return {
    id: d.id,
    slug: d.slug,
    title: d.title,
    body: d.body,
    description: d.description,
    tags: d.tags,
    series: d.series,
    series_part: d.seriesPart,
    state: d.state,
    project_id: d.projectId,
    source: d.source,
    created_at: dtRequired(d.createdAt),
    updated_at: dtRequired(d.updatedAt),
    published_at: dt(d.publishedAt),
  };
}

export function toApiXPost(x: XPost) {
  return {
    id: x.id,
    draft_id: x.draftId,
    tweets: x.tweets,
    state: x.state,
    created_at: dtRequired(x.createdAt),
    updated_at: dtRequired(x.updatedAt),
  };
}

export function toApiPublication(p: Publication) {
  return {
    id: p.id,
    draft_id: p.draftId,
    platform: p.platform,
    published_at: dtRequired(p.publishedAt),
    url: p.url,
    commit_sha: p.commitSha,
  };
}
