import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { goals, projects, type Goal } from "@/lib/db/schema";
import { NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

export async function listAllGoals(): Promise<Goal[]> {
  const userId = await getCurrentUser();
  return db
    .select()
    .from(goals)
    .where(eq(goals.userId, userId))
    .orderBy(desc(goals.createdAt));
}

export async function listGoalsForProject(projectId: string): Promise<Goal[]> {
  const userId = await getCurrentUser();
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  if (!project) throw NotFound("Project not found");

  return db
    .select()
    .from(goals)
    .where(and(eq(goals.projectId, projectId), eq(goals.userId, userId)))
    .orderBy(
      // active first, then most recently created
      sql`${goals.status} = 'active' DESC`,
      desc(goals.createdAt),
    );
}

export interface CreateGoalInput {
  title: string;
  description?: string | null;
  targetDate?: string | null; // YYYY-MM-DD
}

export async function createGoal(
  projectId: string,
  body: CreateGoalInput,
): Promise<Goal> {
  const userId = await getCurrentUser();
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  if (!project) throw NotFound("Project not found");

  const [row] = await db
    .insert(goals)
    .values({
      projectId,
      userId,
      title: body.title,
      description: body.description ?? null,
      targetDate: body.targetDate ?? null,
    })
    .returning();
  return row;
}

export interface PatchGoalInput {
  title?: string;
  description?: string | null;
  status?: Goal["status"];
  targetDate?: string | null;
}

export async function patchGoal(goalId: string, body: PatchGoalInput): Promise<Goal> {
  const userId = await getCurrentUser();
  const [existing] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .limit(1);
  if (!existing) throw NotFound("Goal not found");

  const updates: Partial<Goal> = { ...body };
  if (body.status === "achieved" && !existing.achievedAt) {
    updates.achievedAt = new Date();
  }
  updates.updatedAt = new Date();

  const [row] = await db
    .update(goals)
    .set(updates)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .returning();
  return row;
}

// Soft delete: status → abandoned (matches FastAPI behavior)
export async function deleteGoal(goalId: string): Promise<void> {
  const userId = await getCurrentUser();
  const [row] = await db
    .update(goals)
    .set({ status: "abandoned", updatedAt: new Date() })
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .returning({ id: goals.id });
  if (!row) throw NotFound("Goal not found");
}
