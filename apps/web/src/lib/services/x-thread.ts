import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { drafts, xPosts, type XPost } from "@/lib/db/schema";
import { BadRequest, NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

const MAX_TWEET_LENGTH = 280;

export function splitIntoTweets(text: string): string[] {
  const paragraphs = text
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const tweets: string[] = [];
  let current = "";

  for (const para of paragraphs) {
    if (para.length > MAX_TWEET_LENGTH) {
      if (current) {
        tweets.push(current.trim());
        current = "";
      }
      const sentences = para.match(/[^.!?]+[.!?]+/g) ?? [para];
      for (const sentence of sentences) {
        if ((current + " " + sentence).trim().length <= MAX_TWEET_LENGTH) {
          current = (current + " " + sentence).trim();
        } else {
          if (current) tweets.push(current.trim());
          current = sentence.trim();
        }
      }
    } else if ((current + "\n\n" + para).trim().length <= MAX_TWEET_LENGTH) {
      current = current ? (current + "\n\n" + para).trim() : para;
    } else {
      if (current) tweets.push(current.trim());
      current = para;
    }
  }

  if (current) tweets.push(current.trim());
  return tweets;
}

export async function generateXThread(draftId: number): Promise<XPost> {
  await getCurrentUser();
  const [draft] = await db.select().from(drafts).where(eq(drafts.id, draftId)).limit(1);
  if (!draft) throw NotFound(`Draft ${draftId} not found`);

  const tweets = splitIntoTweets(draft.body);

  const existing = await db.select().from(xPosts).where(eq(xPosts.draftId, draftId)).limit(1);
  if (existing.length > 0) {
    const [updated] = await db
      .update(xPosts)
      .set({ tweets, updatedAt: new Date() })
      .where(eq(xPosts.draftId, draftId))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(xPosts)
    .values({ draftId, tweets, state: "draft" })
    .returning();
  return created;
}

export async function updateXThread(id: number, tweets: string[]): Promise<XPost> {
  await getCurrentUser();
  const tooLong = tweets.filter((t) => t.length > MAX_TWEET_LENGTH);
  if (tooLong.length > 0) {
    throw BadRequest(`${tooLong.length} tweet(s) exceed ${MAX_TWEET_LENGTH} chars`);
  }
  const [updated] = await db
    .update(xPosts)
    .set({ tweets, updatedAt: new Date() })
    .where(eq(xPosts.id, id))
    .returning();
  if (!updated) throw NotFound(`X post ${id} not found`);
  return updated;
}

export async function getXPost(draftId: number): Promise<XPost | null> {
  await getCurrentUser();
  const [row] = await db.select().from(xPosts).where(eq(xPosts.draftId, draftId)).limit(1);
  return row ?? null;
}

export async function markXReady(draftId: number): Promise<XPost> {
  await getCurrentUser();
  const [post] = await db.select().from(xPosts).where(eq(xPosts.draftId, draftId)).limit(1);
  if (!post) throw NotFound("No X thread for this draft");
  const [updated] = await db
    .update(xPosts)
    .set({ state: "ready", updatedAt: new Date() })
    .where(eq(xPosts.draftId, draftId))
    .returning();
  return updated;
}

export function formatThreadForPosting(tweets: string[]): string {
  return tweets.map((t, i) => `${i + 1}/${tweets.length}\n\n${t}`).join("\n\n---\n\n");
}
