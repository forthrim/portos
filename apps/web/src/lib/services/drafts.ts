import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { drafts, type Draft, type NewDraft } from "@/lib/db/schema";
import { NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

export async function listDrafts(state?: Draft["state"]): Promise<Draft[]> {
  await getCurrentUser();
  if (state) {
    return db
      .select()
      .from(drafts)
      .where(eq(drafts.state, state))
      .orderBy(desc(drafts.updatedAt));
  }
  return db.select().from(drafts).orderBy(desc(drafts.updatedAt));
}

export async function getDraft(id: number): Promise<Draft | null> {
  await getCurrentUser();
  const [row] = await db.select().from(drafts).where(eq(drafts.id, id)).limit(1);
  return row ?? null;
}

export async function getDraftOrThrow(id: number): Promise<Draft> {
  const draft = await getDraft(id);
  if (!draft) throw NotFound(`Draft ${id} not found`);
  return draft;
}

export async function getDraftBySlug(slug: string): Promise<Draft | null> {
  await getCurrentUser();
  const [row] = await db.select().from(drafts).where(eq(drafts.slug, slug)).limit(1);
  return row ?? null;
}

export type CreateDraftInput = Omit<NewDraft, "id" | "createdAt" | "updatedAt">;

export async function createDraft(data: CreateDraftInput): Promise<Draft> {
  await getCurrentUser();
  const [row] = await db
    .insert(drafts)
    .values({ ...data, updatedAt: new Date() })
    .returning();
  return row;
}

export type UpdateDraftInput = Partial<
  Pick<
    Draft,
    "title" | "body" | "description" | "tags" | "state" | "slug" | "series" | "seriesPart" | "projectId"
  >
>;

export async function updateDraft(id: number, data: UpdateDraftInput): Promise<Draft> {
  await getCurrentUser();
  const [row] = await db
    .update(drafts)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(drafts.id, id))
    .returning();
  if (!row) throw NotFound(`Draft ${id} not found`);
  return row;
}
