"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createDraft,
  updateDraft,
  type UpdateDraftInput,
} from "@/lib/services/drafts";
import {
  formatThreadForPosting,
  generateXThread,
  markXReady,
  updateXThread,
} from "@/lib/services/x-thread";
import { publishBlog } from "@/lib/services/publish";
import { toApiDraft, toApiXPost } from "@/lib/serialize";

export async function createDraftAction(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const description = String(formData.get("description") ?? "");
  if (!title || !slug) throw new Error("Title and slug are required");

  const draft = await createDraft({
    slug,
    title,
    description,
    body: "",
    tags: [],
    source: "manual",
    state: "draft",
  });
  redirect(`/drafts/${draft.id}`);
}

export async function updateDraftAction(id: number, patch: UpdateDraftInput) {
  const updated = await updateDraft(id, patch);
  revalidatePath(`/drafts/${id}`);
  revalidatePath("/drafts");
  return toApiDraft(updated);
}

export async function generateXThreadAction(draftId: number) {
  const xPost = await generateXThread(draftId);
  revalidatePath(`/drafts/${draftId}`);
  return toApiXPost(xPost);
}

export async function updateXThreadAction(xPostId: number, tweets: string[]) {
  const xPost = await updateXThread(xPostId, tweets);
  return toApiXPost(xPost);
}

export async function markXReadyAction(draftId: number): Promise<string> {
  const xPost = await markXReady(draftId);
  const tweets = xPost.tweets as string[];
  revalidatePath(`/drafts/${draftId}`);
  return formatThreadForPosting(tweets);
}

export async function publishBlogAction(
  draftId: number,
): Promise<{ commitSha: string; url: string }> {
  const result = await publishBlog(draftId);
  revalidatePath(`/drafts/${draftId}`);
  revalidatePath("/drafts");
  return result;
}
