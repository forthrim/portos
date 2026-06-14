import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  decisions,
  projects,
  type Decision,
  type Project,
} from "@/lib/db/schema";
import { NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

const CHOICE_TO_PRIORITY: Record<Decision["choice"], Project["priority"]> = {
  ship: "focus",
  freeze: "frozen",
  kill: "archive",
};

export interface CreateDecisionInput {
  choice: Decision["choice"];
  reason?: string | null;
}

export async function createDecision(
  projectId: string,
  body: CreateDecisionInput,
): Promise<Decision> {
  const userId = await getCurrentUser();

  return db.transaction(async (tx) => {
    const [project] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .limit(1);
    if (!project) throw NotFound("Project not found");

    const [decision] = await tx
      .insert(decisions)
      .values({
        projectId,
        userId,
        choice: body.choice,
        reason: body.reason ?? null,
      })
      .returning();

    await tx
      .update(projects)
      .set({ priority: CHOICE_TO_PRIORITY[body.choice] })
      .where(eq(projects.id, projectId));

    return decision;
  });
}

export async function listDecisions(): Promise<Decision[]> {
  const userId = await getCurrentUser();
  return db
    .select()
    .from(decisions)
    .where(eq(decisions.userId, userId))
    .orderBy(desc(decisions.decidedAt))
    .limit(100);
}
