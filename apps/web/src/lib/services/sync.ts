import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLog, projects, type Project } from "@/lib/db/schema";
import { gh, isGhStatus, parseRemote } from "@/lib/github";
import { getCurrentUser } from "@/lib/auth";

export interface SyncStatusProject {
  id: string;
  name: string;
  git_remote: string | null;
  last_commit: string | null;
}

export interface SyncStatus {
  token_configured: boolean;
  projects_with_remote: number;
  projects: SyncStatusProject[];
}

export async function getGithubSyncStatus(): Promise<SyncStatus> {
  const userId = await getCurrentUser();
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.userId, userId), isNotNull(projects.gitRemote)));

  return {
    token_configured: Boolean(process.env.GITHUB_TOKEN),
    projects_with_remote: rows.length,
    projects: rows.map((p) => ({
      id: p.id,
      name: p.name,
      git_remote: p.gitRemote,
      last_commit: p.lastCommit,
    })),
  };
}

export interface SyncError {
  project_id: string;
  error: string;
}

export interface SyncResult {
  synced: number;
  errors: SyncError[];
}

interface CommitListItem {
  commit: { committer: { date: string } };
}

export async function syncGithub(): Promise<SyncResult> {
  const userId = await getCurrentUser();
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.userId, userId), isNotNull(projects.gitRemote)));

  let synced = 0;
  const errors: SyncError[] = [];

  for (const project of rows) {
    const parsed = parseRemote(project.gitRemote);
    if (!parsed) {
      errors.push({ project_id: project.id, error: "Cannot parse git_remote" });
      continue;
    }
    const [owner, repo] = parsed;

    try {
      const commits = await gh<CommitListItem[]>(
        `/repos/${owner}/${repo}/commits`,
        { searchParams: { per_page: 1 } },
      );
      if (commits.length === 0) continue;

      const committedDate = commits[0].commit.committer.date;
      const commitDate = committedDate.slice(0, 10); // YYYY-MM-DD

      if (project.lastCommit !== commitDate) {
        await db.transaction(async (tx) => {
          await tx
            .update(projects)
            .set({ lastCommit: commitDate })
            .where(eq(projects.id, project.id));
          await tx.insert(activityLog).values({
            projectId: project.id,
            userId,
            source: "github-sync",
            note: `Last commit updated to ${commitDate}`,
          });
        });
      }

      synced += 1;
    } catch (err) {
      if (isGhStatus(err, 404)) {
        errors.push({ project_id: project.id, error: "Repo not found" });
      } else if (err && typeof err === "object" && "status" in err) {
        errors.push({
          project_id: project.id,
          error: `HTTP ${(err as { status: number }).status}`,
        });
      } else {
        errors.push({
          project_id: project.id,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  return { synced, errors };
}

// Helper used by other services; not exported as a route.
export async function listProjectsWithRemote(userId: string): Promise<Project[]> {
  return db
    .select()
    .from(projects)
    .where(and(eq(projects.userId, userId), isNotNull(projects.gitRemote)));
}
