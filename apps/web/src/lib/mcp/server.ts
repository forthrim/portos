import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  createProject,
  getProject,
  listProjects,
  patchProject,
} from "@/lib/services/projects";
import { listAllGoals, createGoal } from "@/lib/services/goals";
import { createMilestone, patchMilestone } from "@/lib/services/milestones";
import { createActivity, listActivity, patchActivity } from "@/lib/services/activity";
import { syncGithub } from "@/lib/services/sync";
import {
  enrichDescription,
  enrichProductContext,
  scanAllFocus,
  scanProject,
} from "@/lib/services/intelligence";
import { getWeeklyReview } from "@/lib/services/review";
import {
  commitNarrative,
  crossProjectActivity,
  githubActivity,
  githubDiff,
  githubSummary,
  issueContext,
  prContext,
} from "@/lib/services/github";
import {
  createDraft,
  getDraftOrThrow,
  listDrafts,
  updateDraft,
} from "@/lib/services/drafts";
import {
  formatThreadForPosting,
  generateXThread,
  getXPost,
  markXReady,
  updateXThread,
} from "@/lib/services/x-thread";
import { publishBlog } from "@/lib/services/publish";

import {
  toApiActivity,
  toApiDecision as _toApiDecision,
  toApiDraft,
  toApiGoal,
  toApiMilestone,
  toApiProject,
  toApiXPost,
} from "@/lib/serialize";

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }],
});

export function makeMcpServer(): McpServer {
  const server = new McpServer({ name: "portos", version: "1.0.0" });

  // ── Projects ────────────────────────────────────────────────────────────────

  server.tool(
    "portos_get_focus",
    "Get the current focus projects (priority=focus) enriched with active goal title",
    {},
    async () => {
      const [projects, goals] = await Promise.all([
        listProjects({ priority: "focus" }),
        listAllGoals(),
      ]);
      const goalMap = Object.fromEntries(
        goals.filter((g) => g.status === "active").map((g) => [g.projectId, g.title]),
      );
      const enriched = projects.map((p) => ({
        ...toApiProject(p),
        active_goal: goalMap[p.id] ?? null,
      }));
      return text(enriched);
    },
  );

  server.tool(
    "portos_list_projects",
    "List projects (id, name, tier, priority only). Use portos_get_project for full details.",
    {
      priority: z.enum(["focus", "active", "frozen", "archive"]).optional(),
      category: z.string().optional(),
      tier: z.number().int().min(1).max(4).optional(),
    },
    async ({ priority, category, tier }) => {
      const projects = await listProjects({
        priority,
        category: category as NonNullable<Parameters<typeof listProjects>[0]>["category"],
        tier,
      });
      const slim = projects.map((p) => ({
        id: p.id,
        name: p.name,
        tier: p.tier,
        priority: p.priority,
      }));
      return text(slim);
    },
  );

  server.tool(
    "portos_get_project",
    "Get full details for a single project by ID",
    { project_id: z.string() },
    async ({ project_id }) => text(toApiProject(await getProject(project_id))),
  );

  server.tool(
    "portos_update_project",
    "Update a project's next_action, notes, priority, state, git_remote, stack, or product context fields",
    {
      project_id: z.string(),
      next_action: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      priority: z.enum(["focus", "active", "frozen", "archive"]).optional(),
      state: z.string().optional(),
      git_remote: z.string().nullable().optional(),
      stack: z.array(z.string()).optional(),
      target_users: z.string().nullable().optional(),
      value_prop: z.string().nullable().optional(),
      key_metric: z.string().nullable().optional(),
      metric_current: z.string().nullable().optional(),
      metric_target: z.string().nullable().optional(),
      blocked_by: z.string().nullable().optional(),
      mrr: z.number().int().nullable().optional(),
    },
    async ({ project_id, ...patch }) => {
      const camel: Record<string, unknown> = {};
      const map: Record<string, string> = {
        next_action: "nextAction",
        git_remote: "gitRemote",
        target_users: "targetUsers",
        value_prop: "valueProp",
        key_metric: "keyMetric",
        metric_current: "metricCurrent",
        metric_target: "metricTarget",
        blocked_by: "blockedBy",
      };
      for (const [k, v] of Object.entries(patch)) {
        if (v === undefined) continue;
        camel[map[k] ?? k] = v;
      }
      return text(toApiProject(await patchProject(project_id, camel)));
    },
  );

  server.tool(
    "portos_create_project",
    "Create a new project in the portfolio",
    {
      id: z.string(),
      name: z.string(),
      description: z.string().optional().default(""),
      category: z.enum([
        "consumer-saas",
        "dev-tool-saas",
        "agent",
        "mcp",
        "local",
        "experiment",
        "archive",
      ]),
      tier: z.number().int().min(1).max(4),
      state: z.enum([
        "shipped",
        "production-ready",
        "beta",
        "early",
        "scaffold",
        "experiment",
        "archive",
      ]),
      priority: z
        .enum(["focus", "active", "frozen", "archive"])
        .optional()
        .default("active"),
      git_remote: z.string().nullable().optional(),
      stack: z.array(z.string()).optional().default([]),
      next_action: z.string().nullable().optional(),
    },
    async (body) => {
      const project = await createProject({
        id: body.id,
        name: body.name,
        description: body.description ?? "",
        category: body.category,
        tier: body.tier,
        state: body.state,
        priority: body.priority,
        gitRemote: body.git_remote ?? null,
        stack: body.stack ?? [],
        nextAction: body.next_action ?? null,
      });
      return text(toApiProject(project));
    },
  );

  // ── Activity ───────────────────────────────────────────────────────────────

  server.tool(
    "portos_get_project_activity",
    "Recent activity logs for a project. Useful for blog posts, X threads, changelogs.",
    {
      project_id: z.string(),
      limit: z.number().int().min(1).max(50).optional().default(20),
    },
    async ({ project_id, limit }) =>
      text((await listActivity({ projectId: project_id, limit })).map(toApiActivity)),
  );

  server.tool(
    "portos_log_activity",
    "Log an activity note for a project. Pass timestamp (ISO 8601) to backdate.",
    {
      project_id: z.string(),
      note: z.string(),
      source: z.enum(["web", "cli", "mcp", "github-sync"]).optional().default("mcp"),
      timestamp: z.string().optional(),
    },
    async ({ project_id, note, source, timestamp }) =>
      text(
        toApiActivity(
          await createActivity(project_id, {
            note,
            source,
            timestamp: timestamp ? new Date(timestamp) : undefined,
          }),
        ),
      ),
  );

  server.tool(
    "portos_update_activity",
    "Update an existing activity entry's note or timestamp.",
    {
      activity_id: z.string(),
      note: z.string().optional(),
      timestamp: z.string().optional(),
    },
    async ({ activity_id, note, timestamp }) =>
      text(
        toApiActivity(
          await patchActivity(activity_id, {
            note,
            timestamp: timestamp ? new Date(timestamp) : undefined,
          }),
        ),
      ),
  );

  // ── Review ─────────────────────────────────────────────────────────────────

  server.tool(
    "portos_get_weekly_review",
    "Weekly review: what moved, what's stale, decisions, milestones, focus. narrate=true adds Claude commit narratives.",
    { narrate: z.boolean().optional().default(false) },
    async ({ narrate }) => text(await getWeeklyReview(narrate)),
  );

  // ── Goals & Milestones ─────────────────────────────────────────────────────

  server.tool(
    "portos_create_goal",
    "Create a goal for a project (what does done look like?)",
    {
      project_id: z.string(),
      title: z.string(),
      description: z.string().nullable().optional(),
      target_date: z.string().nullable().optional(),
    },
    async ({ project_id, title, description, target_date }) =>
      text(
        toApiGoal(
          await createGoal(project_id, {
            title,
            description,
            targetDate: target_date,
          }),
        ),
      ),
  );

  server.tool(
    "portos_create_milestone",
    "Add a milestone checkpoint to an existing goal",
    {
      goal_id: z.string(),
      title: z.string(),
      due_date: z.string().nullable().optional(),
    },
    async ({ goal_id, title, due_date }) =>
      text(
        toApiMilestone(
          await createMilestone(goal_id, { title, dueDate: due_date }),
        ),
      ),
  );

  server.tool(
    "portos_complete_milestone",
    "Mark a milestone as done (or undo it)",
    {
      milestone_id: z.string(),
      done: z.boolean().default(true),
    },
    async ({ milestone_id, done }) =>
      text(toApiMilestone(await patchMilestone(milestone_id, { done }))),
  );

  // ── Sync & Intelligence ────────────────────────────────────────────────────

  server.tool(
    "portos_sync_github",
    "Trigger a GitHub sync to update last_commit dates for projects with a git remote",
    {},
    async () => text(await syncGithub()),
  );

  server.tool(
    "portos_enrich_project",
    "Use Claude to enrich description or product-context fields. mode='description' or 'product-context'.",
    {
      project_id: z.string(),
      mode: z.enum(["description", "product-context"]),
    },
    async ({ project_id, mode }) => {
      const updated =
        mode === "description"
          ? await enrichDescription(project_id)
          : await enrichProductContext(project_id);
      return text(toApiProject(updated));
    },
  );

  server.tool(
    "portos_competitive_scan",
    "Run a competitive intelligence scan for one project or all focus projects.",
    { project_id: z.string().optional() },
    async ({ project_id }) => {
      if (project_id) return text(toApiProject(await scanProject(project_id)));
      const projects = await scanAllFocus();
      const briefs = projects.map((p) => ({
        id: p.id,
        name: p.name,
        scan_brief: p.scanBrief,
        scan_ran_at: p.scanRanAt ? p.scanRanAt.toISOString() : null,
      }));
      return text(briefs);
    },
  );

  // ── GitHub activity ────────────────────────────────────────────────────────

  const ACTIVITY_TYPES = ["commits", "prs", "issues", "releases"] as const;

  server.tool(
    "portos_github_activity",
    "Live GitHub activity feed (commits, PRs, issues, releases) for a single project.",
    {
      project_id: z.string(),
      since: z.string().optional(),
      types: z.array(z.enum(ACTIVITY_TYPES)).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
    async ({ project_id, since, types, limit }) =>
      text(await githubActivity({ projectId: project_id, since, types, limit })),
  );

  server.tool(
    "portos_github_commit_narrative",
    "Group commits into changesets (by day, author, or PR). summarize=true adds Claude prose narrative.",
    {
      project_id: z.string(),
      since: z.string().optional(),
      group_by: z.enum(["day", "pr", "author"]).optional().default("day"),
      summarize: z.boolean().optional().default(false),
    },
    async ({ project_id, since, group_by, summarize }) =>
      text(
        await commitNarrative({
          projectId: project_id,
          since,
          groupBy: group_by,
          summarize,
        }),
      ),
  );

  server.tool(
    "portos_github_summary",
    "GitHub repo summary: stars, language, contributors, recent commit velocity, latest release.",
    { project_id: z.string() },
    async ({ project_id }) => text(await githubSummary(project_id)),
  );

  server.tool(
    "portos_github_diff",
    "File-level diff for a commit SHA, PR number, or tag. Patches truncated past 2000 chars per file.",
    { project_id: z.string(), ref: z.string() },
    async ({ project_id, ref }) => text(await githubDiff(project_id, ref)),
  );

  server.tool(
    "portos_github_issue",
    "Full lifecycle of a GitHub issue: details, linked PRs (with commits and diff stats), and timeline.",
    { project_id: z.string(), number: z.number().int() },
    async ({ project_id, number }) => text(await issueContext(project_id, number)),
  );

  server.tool(
    "portos_github_pr",
    "Complete PR story: details, linked issues, commits, and diff. include_diff=true for file patches.",
    {
      project_id: z.string(),
      number: z.number().int(),
      include_diff: z.boolean().optional().default(false),
    },
    async ({ project_id, number, include_diff }) =>
      text(await prContext(project_id, number, include_diff)),
  );

  server.tool(
    "portos_cross_project_activity",
    "Aggregated GitHub activity across multiple or all projects. For weekly recaps.",
    {
      projects: z.string().optional().default("all"),
      since: z.string().optional(),
      types: z.array(z.enum(ACTIVITY_TYPES)).optional(),
    },
    async ({ projects, since, types }) =>
      text(await crossProjectActivity({ projects, since, types })),
  );

  // ── Content-ops: drafts ────────────────────────────────────────────────────

  server.tool(
    "list_drafts",
    "List all drafts, optionally filtered by state",
    { state: z.enum(["draft", "ready", "published"]).optional() },
    async ({ state }) => text((await listDrafts(state)).map(toApiDraft)),
  );

  server.tool(
    "get_draft",
    "Get a draft by ID, including any X thread variant",
    { id: z.number().int() },
    async ({ id }) => {
      const draft = await getDraftOrThrow(id);
      const xPost = await getXPost(id);
      return text({ draft: toApiDraft(draft), x_post: xPost ? toApiXPost(xPost) : null });
    },
  );

  server.tool(
    "create_draft",
    "Create a new blog draft",
    {
      slug: z.string(),
      title: z.string(),
      body: z.string().optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
      project_id: z.string().optional(),
    },
    async ({ slug, title, body, description, tags, project_id }) =>
      text(
        toApiDraft(
          await createDraft({
            slug,
            title,
            body: body ?? "",
            description: description ?? "",
            tags: tags ?? [],
            projectId: project_id ?? null,
            source: "manual",
            state: "draft",
          }),
        ),
      ),
  );

  server.tool(
    "update_draft",
    "Edit draft title, body, description, tags, slug, series, or state",
    {
      id: z.number().int(),
      title: z.string().optional(),
      body: z.string().optional(),
      description: z.string().optional(),
      tags: z.array(z.string()).optional(),
      slug: z.string().optional(),
      series: z.string().nullable().optional(),
      series_part: z.number().int().nullable().optional(),
      state: z.enum(["draft", "ready", "published"]).optional(),
    },
    async ({ id, series_part, ...rest }) => {
      const updates = {
        ...rest,
        ...(series_part !== undefined ? { seriesPart: series_part } : {}),
      };
      return text(toApiDraft(await updateDraft(id, updates)));
    },
  );

  // ── Content-ops: X thread ──────────────────────────────────────────────────

  server.tool(
    "generate_x_thread",
    "Auto-split a draft's body into ≤280-char tweets and persist as an x_post row",
    { draft_id: z.number().int() },
    async ({ draft_id }) => {
      const xPost = await generateXThread(draft_id);
      const tweets = xPost.tweets as string[];
      return {
        content: [
          {
            type: "text" as const,
            text: `Generated ${tweets.length} tweets:\n\n${tweets
              .map((t, i) => `[${i + 1}] ${t}`)
              .join("\n\n")}`,
          },
        ],
      };
    },
  );

  server.tool(
    "update_x_thread",
    "Replace the tweets on an existing x_post (fails if any tweet exceeds 280 chars)",
    {
      xpost_id: z.number().int(),
      tweets: z.array(z.string()),
    },
    async ({ xpost_id, tweets }) =>
      text(toApiXPost(await updateXThread(xpost_id, tweets))),
  );

  server.tool(
    "mark_x_ready",
    "Mark a draft's X thread as ready and return the formatted thread for posting",
    { draft_id: z.number().int() },
    async ({ draft_id }) => {
      const updated = await markXReady(draft_id);
      const tweets = updated.tweets as string[];
      return {
        content: [
          {
            type: "text" as const,
            text: `Thread marked ready. ${tweets.length} tweets:\n\n${formatThreadForPosting(tweets)}`,
          },
        ],
      };
    },
  );

  // ── Content-ops: publish ───────────────────────────────────────────────────

  server.tool(
    "publish_blog",
    "Write a draft as MDX to the mdx-blog repo via the GitHub Contents API and record the publication",
    { draft_id: z.number().int() },
    async ({ draft_id }) => {
      const result = await publishBlog(draft_id);
      return {
        content: [
          {
            type: "text" as const,
            text: `Published!\n\nURL: ${result.url}\nCommit: ${result.commitSha}`,
          },
        ],
      };
    },
  );

  return server;
}
