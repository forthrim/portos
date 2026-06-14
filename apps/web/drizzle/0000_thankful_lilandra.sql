CREATE TYPE "public"."activity_source" AS ENUM('web', 'cli', 'mcp', 'github-sync');--> statement-breakpoint
CREATE TYPE "public"."decision_choice" AS ENUM('ship', 'freeze', 'kill');--> statement-breakpoint
CREATE TYPE "public"."draft_source" AS ENUM('manual', 'portos', 'git');--> statement-breakpoint
CREATE TYPE "public"."draft_state" AS ENUM('draft', 'ready', 'published');--> statement-breakpoint
CREATE TYPE "public"."goal_status" AS ENUM('active', 'achieved', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."project_category" AS ENUM('consumer-saas', 'dev-tool-saas', 'agent', 'mcp', 'local', 'experiment', 'archive');--> statement-breakpoint
CREATE TYPE "public"."project_priority" AS ENUM('focus', 'active', 'frozen', 'archive');--> statement-breakpoint
CREATE TYPE "public"."project_state" AS ENUM('shipped', 'production-ready', 'beta', 'early', 'scaffold', 'experiment', 'archive');--> statement-breakpoint
CREATE TYPE "public"."publication_platform" AS ENUM('blog', 'x');--> statement-breakpoint
CREATE TYPE "public"."x_post_state" AS ENUM('draft', 'ready', 'posted');--> statement-breakpoint
CREATE TABLE "activity_log" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"project_id" text NOT NULL,
	"user_id" text NOT NULL,
	"source" "activity_source" DEFAULT 'web' NOT NULL,
	"note" text NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "decisions" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"project_id" text NOT NULL,
	"user_id" text NOT NULL,
	"choice" "decision_choice" NOT NULL,
	"reason" text,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drafts" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"series" text,
	"series_part" integer,
	"state" "draft_state" DEFAULT 'draft' NOT NULL,
	"project_id" text,
	"source" "draft_source" DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "drafts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"project_id" text NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"status" "goal_status" DEFAULT 'active' NOT NULL,
	"target_date" date,
	"achieved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "milestones" (
	"id" text PRIMARY KEY DEFAULT gen_random_uuid()::text NOT NULL,
	"goal_id" text NOT NULL,
	"project_id" text NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"due_date" date,
	"done_at" timestamp with time zone,
	"sort_order" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" "project_category" NOT NULL,
	"tier" smallint NOT NULL,
	"state" "project_state" NOT NULL,
	"priority" "project_priority" DEFAULT 'active' NOT NULL,
	"has_billing" boolean DEFAULT false NOT NULL,
	"git_remote" text,
	"stack" text[] DEFAULT '{}'::text[] NOT NULL,
	"last_commit" date,
	"next_action" text,
	"notes" text,
	"target_users" text,
	"value_prop" text,
	"key_metric" text,
	"metric_current" text,
	"metric_target" text,
	"scan_query" text,
	"scan_brief" text,
	"scan_ran_at" timestamp with time zone,
	"blocked_by" text,
	"mrr" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tier_range" CHECK ("projects"."tier" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE TABLE "publications" (
	"id" serial PRIMARY KEY NOT NULL,
	"draft_id" integer NOT NULL,
	"platform" "publication_platform" NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"url" text,
	"commit_sha" text
);
--> statement-breakpoint
CREATE TABLE "x_posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"draft_id" integer NOT NULL,
	"tweets" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"state" "x_post_state" DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisions" ADD CONSTRAINT "decisions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drafts" ADD CONSTRAINT "drafts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publications" ADD CONSTRAINT "publications_draft_id_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."drafts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "x_posts" ADD CONSTRAINT "x_posts_draft_id_drafts_id_fk" FOREIGN KEY ("draft_id") REFERENCES "public"."drafts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_activity_project_id" ON "activity_log" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_decisions_project_id" ON "decisions" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_drafts_project_id" ON "drafts" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_goals_project_id" ON "goals" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_milestones_goal_id" ON "milestones" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "idx_milestones_project_id" ON "milestones" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_projects_priority" ON "projects" USING btree ("priority");--> statement-breakpoint
CREATE INDEX "idx_projects_category" ON "projects" USING btree ("category");--> statement-breakpoint
CREATE INDEX "idx_projects_tier" ON "projects" USING btree ("tier");--> statement-breakpoint
CREATE INDEX "idx_projects_user_id" ON "projects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_publications_draft_id" ON "publications" USING btree ("draft_id");--> statement-breakpoint
CREATE INDEX "idx_x_posts_draft_id" ON "x_posts" USING btree ("draft_id");--> statement-breakpoint
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION update_updated_at();--> statement-breakpoint
CREATE TRIGGER goals_updated_at BEFORE UPDATE ON goals FOR EACH ROW EXECUTE FUNCTION update_updated_at();--> statement-breakpoint
CREATE TRIGGER drafts_updated_at BEFORE UPDATE ON drafts FOR EACH ROW EXECUTE FUNCTION update_updated_at();--> statement-breakpoint
CREATE TRIGGER x_posts_updated_at BEFORE UPDATE ON x_posts FOR EACH ROW EXECUTE FUNCTION update_updated_at();