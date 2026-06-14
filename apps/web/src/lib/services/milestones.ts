import { and, asc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { goals, milestones, type Milestone } from "@/lib/db/schema";
import { NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

export async function listMilestones(goalId: string): Promise<Milestone[]> {
  const userId = await getCurrentUser();
  const [goal] = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .limit(1);
  if (!goal) throw NotFound("Goal not found");

  return db
    .select()
    .from(milestones)
    .where(and(eq(milestones.goalId, goalId), eq(milestones.userId, userId)))
    .orderBy(asc(milestones.sortOrder), asc(milestones.createdAt));
}

export interface CreateMilestoneInput {
  title: string;
  dueDate?: string | null; // YYYY-MM-DD
  sortOrder?: number;
}

export async function createMilestone(
  goalId: string,
  body: CreateMilestoneInput,
): Promise<Milestone> {
  const userId = await getCurrentUser();
  const [goal] = await db
    .select({ id: goals.id, projectId: goals.projectId })
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .limit(1);
  if (!goal) throw NotFound("Goal not found");

  const [row] = await db
    .insert(milestones)
    .values({
      goalId,
      projectId: goal.projectId,
      userId,
      title: body.title,
      dueDate: body.dueDate ?? null,
      sortOrder: body.sortOrder ?? 0,
    })
    .returning();
  return row;
}

export interface PatchMilestoneInput {
  title?: string;
  done?: boolean;
  dueDate?: string | null;
  sortOrder?: number;
}

export async function patchMilestone(
  milestoneId: string,
  body: PatchMilestoneInput,
): Promise<Milestone> {
  const userId = await getCurrentUser();
  const [existing] = await db
    .select()
    .from(milestones)
    .where(and(eq(milestones.id, milestoneId), eq(milestones.userId, userId)))
    .limit(1);
  if (!existing) throw NotFound("Milestone not found");

  const updates: Partial<Milestone> = { ...body };
  if (body.done === true && !existing.doneAt) {
    updates.doneAt = new Date();
  } else if (body.done === false) {
    updates.doneAt = null;
  }

  const [row] = await db
    .update(milestones)
    .set(updates)
    .where(and(eq(milestones.id, milestoneId), eq(milestones.userId, userId)))
    .returning();
  return row;
}

export async function deleteMilestone(milestoneId: string): Promise<void> {
  const userId = await getCurrentUser();
  const [row] = await db
    .delete(milestones)
    .where(and(eq(milestones.id, milestoneId), eq(milestones.userId, userId)))
    .returning({ id: milestones.id });
  if (!row) throw NotFound("Milestone not found");
}
