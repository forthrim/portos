import { and, asc, eq, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projects, type NewProject, type Project } from "@/lib/db/schema";
import { Conflict, NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

const STALE_DAYS = 90;

export interface ListProjectsFilters {
  priority?: Project["priority"];
  category?: Project["category"];
  tier?: number;
  needsDecision?: boolean;
}

export async function listProjects(filters: ListProjectsFilters = {}): Promise<Project[]> {
  const userId = await getCurrentUser();
  const conditions = [eq(projects.userId, userId)];

  if (filters.priority) conditions.push(eq(projects.priority, filters.priority));
  if (filters.category) conditions.push(eq(projects.category, filters.category));
  if (filters.tier !== undefined) conditions.push(eq(projects.tier, filters.tier));

  if (filters.needsDecision) {
    const staleDate = new Date();
    staleDate.setUTCDate(staleDate.getUTCDate() - STALE_DAYS);
    const staleDateStr = staleDate.toISOString().slice(0, 10);
    conditions.push(
      or(eq(projects.priority, "active"), eq(projects.priority, "focus"))!,
      or(eq(projects.tier, 2), eq(projects.tier, 3))!,
      or(lte(projects.lastCommit, staleDateStr), isNull(projects.lastCommit))!,
      isNull(projects.nextAction),
    );
  }

  return db
    .select()
    .from(projects)
    .where(and(...conditions))
    .orderBy(asc(projects.tier), asc(projects.name));
}

export async function getProject(id: string): Promise<Project> {
  const userId = await getCurrentUser();
  const [row] = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
    .limit(1);
  if (!row) throw NotFound("Project not found");
  return row;
}

export type CreateProjectInput = Omit<NewProject, "userId" | "createdAt" | "updatedAt">;

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const userId = await getCurrentUser();
  const [existing] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(eq(projects.id, input.id))
    .limit(1);
  if (existing) throw Conflict("Project ID already exists");

  const [row] = await db
    .insert(projects)
    .values({ ...input, userId })
    .returning();
  return row;
}

export type PatchProjectInput = Partial<
  Omit<NewProject, "id" | "userId" | "createdAt" | "updatedAt">
>;

export async function patchProject(id: string, patch: PatchProjectInput): Promise<Project> {
  const userId = await getCurrentUser();
  const [row] = await db
    .update(projects)
    .set({ ...patch, updatedAt: sql`now()` })
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
    .returning();
  if (!row) throw NotFound("Project not found");
  return row;
}

export async function deleteProject(id: string): Promise<void> {
  const userId = await getCurrentUser();
  const [row] = await db
    .delete(projects)
    .where(and(eq(projects.id, id), eq(projects.userId, userId)))
    .returning({ id: projects.id });
  if (!row) throw NotFound("Project not found");
}
