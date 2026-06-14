import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// ── Enums (PortOS) ────────────────────────────────────────────────────────────

export const projectCategory = pgEnum("project_category", [
  "consumer-saas",
  "dev-tool-saas",
  "agent",
  "mcp",
  "local",
  "experiment",
  "archive",
]);

export const projectState = pgEnum("project_state", [
  "shipped",
  "production-ready",
  "beta",
  "early",
  "scaffold",
  "experiment",
  "archive",
]);

export const projectPriority = pgEnum("project_priority", [
  "focus",
  "active",
  "frozen",
  "archive",
]);

export const decisionChoice = pgEnum("decision_choice", [
  "ship",
  "freeze",
  "kill",
]);

export const activitySource = pgEnum("activity_source", [
  "web",
  "cli",
  "mcp",
  "github-sync",
]);

export const goalStatus = pgEnum("goal_status", [
  "active",
  "achieved",
  "abandoned",
]);

// ── Enums (content-ops) ───────────────────────────────────────────────────────

export const draftState = pgEnum("draft_state", [
  "draft",
  "ready",
  "published",
]);

export const draftSource = pgEnum("draft_source", [
  "manual",
  "portos",
  "git",
]);

export const xPostState = pgEnum("x_post_state", [
  "draft",
  "ready",
  "posted",
]);

export const publicationPlatform = pgEnum("publication_platform", [
  "blog",
  "x",
]);

// ── Tables (PortOS) ───────────────────────────────────────────────────────────

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: projectCategory("category").notNull(),
    tier: smallint("tier").notNull(),
    state: projectState("state").notNull(),
    priority: projectPriority("priority").notNull().default("active"),
    hasBilling: boolean("has_billing").notNull().default(false),
    gitRemote: text("git_remote"),
    stack: text("stack").array().notNull().default(sql`'{}'::text[]`),
    lastCommit: date("last_commit"),
    nextAction: text("next_action"),
    notes: text("notes"),
    targetUsers: text("target_users"),
    valueProp: text("value_prop"),
    keyMetric: text("key_metric"),
    metricCurrent: text("metric_current"),
    metricTarget: text("metric_target"),
    scanQuery: text("scan_query"),
    scanBrief: text("scan_brief"),
    scanRanAt: timestamp("scan_ran_at", { withTimezone: true }),
    blockedBy: text("blocked_by"),
    mrr: integer("mrr"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("tier_range", sql`${t.tier} BETWEEN 1 AND 4`),
    index("idx_projects_priority").on(t.priority),
    index("idx_projects_category").on(t.category),
    index("idx_projects_tier").on(t.tier),
    index("idx_projects_user_id").on(t.userId),
  ],
);

export const decisions = pgTable(
  "decisions",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    choice: decisionChoice("choice").notNull(),
    reason: text("reason"),
    decidedAt: timestamp("decided_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_decisions_project_id").on(t.projectId)],
);

export const activityLog = pgTable(
  "activity_log",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    source: activitySource("source").notNull().default("web"),
    note: text("note").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_activity_project_id").on(t.projectId)],
);

export const goals = pgTable(
  "goals",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    status: goalStatus("status").notNull().default("active"),
    targetDate: date("target_date"),
    achievedAt: timestamp("achieved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("idx_goals_project_id").on(t.projectId)],
);

export const milestones = pgTable(
  "milestones",
  {
    id: text("id").primaryKey().default(sql`gen_random_uuid()::text`),
    goalId: text("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    title: text("title").notNull(),
    done: boolean("done").notNull().default(false),
    dueDate: date("due_date"),
    doneAt: timestamp("done_at", { withTimezone: true }),
    sortOrder: smallint("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_milestones_goal_id").on(t.goalId),
    index("idx_milestones_project_id").on(t.projectId),
  ],
);

// ── Tables (content-ops) ──────────────────────────────────────────────────────

export const drafts = pgTable(
  "drafts",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    body: text("body").notNull().default(""),
    description: text("description").notNull().default(""),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    series: text("series"),
    seriesPart: integer("series_part"),
    state: draftState("state").notNull().default("draft"),
    projectId: text("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    source: draftSource("source").notNull().default("manual"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [index("idx_drafts_project_id").on(t.projectId)],
);

export const xPosts = pgTable(
  "x_posts",
  {
    id: serial("id").primaryKey(),
    draftId: integer("draft_id")
      .notNull()
      .references(() => drafts.id, { onDelete: "cascade" }),
    tweets: jsonb("tweets").notNull().default(sql`'[]'::jsonb`),
    state: xPostState("state").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index("idx_x_posts_draft_id").on(t.draftId)],
);

export const publications = pgTable(
  "publications",
  {
    id: serial("id").primaryKey(),
    draftId: integer("draft_id")
      .notNull()
      .references(() => drafts.id),
    platform: publicationPlatform("platform").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    url: text("url"),
    commitSha: text("commit_sha"),
  },
  (t) => [index("idx_publications_draft_id").on(t.draftId)],
);

// ── Inferred types ────────────────────────────────────────────────────────────

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;
export type Decision = typeof decisions.$inferSelect;
export type NewDecision = typeof decisions.$inferInsert;
export type Activity = typeof activityLog.$inferSelect;
export type NewActivity = typeof activityLog.$inferInsert;
export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;
export type Milestone = typeof milestones.$inferSelect;
export type NewMilestone = typeof milestones.$inferInsert;
export type Draft = typeof drafts.$inferSelect;
export type NewDraft = typeof drafts.$inferInsert;
export type XPost = typeof xPosts.$inferSelect;
export type NewXPost = typeof xPosts.$inferInsert;
export type Publication = typeof publications.$inferSelect;
export type NewPublication = typeof publications.$inferInsert;
