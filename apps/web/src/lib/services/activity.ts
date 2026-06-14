import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { activityLog, projects, type Activity } from "@/lib/db/schema";
import { NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

export interface CreateActivityInput {
  source?: Activity["source"];
  note: string;
  timestamp?: Date;
}

export async function createActivity(
  projectId: string,
  body: CreateActivityInput,
): Promise<Activity> {
  const userId = await getCurrentUser();
  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  if (!project) throw NotFound("Project not found");

  const [row] = await db
    .insert(activityLog)
    .values({
      projectId,
      userId,
      source: body.source ?? "web",
      note: body.note,
      ...(body.timestamp ? { timestamp: body.timestamp } : {}),
    })
    .returning();
  return row;
}

export interface PatchActivityInput {
  note?: string;
  source?: Activity["source"];
  timestamp?: Date;
}

export async function patchActivity(
  activityId: string,
  body: PatchActivityInput,
): Promise<Activity> {
  const userId = await getCurrentUser();
  const [row] = await db
    .update(activityLog)
    .set(body)
    .where(and(eq(activityLog.id, activityId), eq(activityLog.userId, userId)))
    .returning();
  if (!row) throw NotFound("Activity not found");
  return row;
}

export interface ListActivityFilters {
  projectId?: string;
  limit?: number;
}

export async function listActivity(filters: ListActivityFilters = {}): Promise<Activity[]> {
  const userId = await getCurrentUser();
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const conditions = [eq(activityLog.userId, userId)];
  if (filters.projectId) conditions.push(eq(activityLog.projectId, filters.projectId));

  return db
    .select()
    .from(activityLog)
    .where(and(...conditions))
    .orderBy(desc(activityLog.timestamp))
    .limit(limit);
}
