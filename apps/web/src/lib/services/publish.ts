import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { drafts, publications, type Draft } from "@/lib/db/schema";
import { BadRequest, NotFound } from "@/lib/errors";
import { getCurrentUser } from "@/lib/auth";

interface MdxBlogConfig {
  token: string;
  repo: string; // owner/name
  branch: string;
  siteOrigin: string; // e.g. https://blog.example.com
}

function getConfig(): MdxBlogConfig {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.MDX_BLOG_REPO ?? process.env.GITHUB_REPO;
  if (!token) throw BadRequest("GITHUB_TOKEN is not set");
  if (!repo) throw BadRequest("MDX_BLOG_REPO is not set");
  return {
    token,
    repo,
    branch: process.env.MDX_BLOG_BRANCH ?? process.env.GITHUB_BRANCH ?? "main",
    siteOrigin: process.env.MDX_BLOG_ORIGIN ?? "https://blog.example.com",
  };
}

function buildMdx(draft: Draft): string {
  const tags = JSON.stringify(draft.tags);
  const title = draft.title.replace(/"/g, '\\"');
  const description = draft.description.replace(/"/g, '\\"');
  const date = new Date().toISOString().slice(0, 10);
  const seriesLines = draft.series
    ? `  series: "${draft.series.replace(/"/g, '\\"')}",\n${
        draft.seriesPart ? `  seriesPart: ${draft.seriesPart},\n` : ""
      }`
    : "";
  return `export const metadata = {
  title: "${title}",
  description: "${description}",
  date: "${date}",
  tags: ${tags},
${seriesLines}};

${draft.body}
`;
}

interface ContentsResponse {
  sha?: string;
  commit?: { sha?: string };
}

async function ghContents(
  cfg: MdxBlogConfig,
  path: string,
  method: "GET" | "PUT",
  body?: unknown,
): Promise<ContentsResponse | null> {
  const res = await fetch(`https://api.github.com/repos/${cfg.repo}/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    throw new Error(`GitHub Contents ${method} ${path}: ${res.status} ${err}`);
  }
  return (await res.json()) as ContentsResponse;
}

export async function publishBlog(
  draftId: number,
): Promise<{ commitSha: string; url: string }> {
  await getCurrentUser();
  const cfg = getConfig();

  const [draft] = await db.select().from(drafts).where(eq(drafts.id, draftId)).limit(1);
  if (!draft) throw NotFound(`Draft ${draftId} not found`);
  if (draft.state === "published") throw BadRequest("Already published");

  const filePath = `app/posts/${draft.slug}/page.mdx`;
  const content = Buffer.from(buildMdx(draft)).toString("base64");

  const existing = await ghContents(
    cfg,
    `contents/${filePath}?ref=${cfg.branch}`,
    "GET",
  );

  const response = await ghContents(cfg, `contents/${filePath}`, "PUT", {
    message: `Add post: ${draft.slug}`,
    content,
    branch: cfg.branch,
    ...(existing?.sha ? { sha: existing.sha } : {}),
  });

  const commitSha = response?.commit?.sha;
  if (!commitSha) throw new Error("GitHub did not return a commit SHA");

  const url = `${cfg.siteOrigin.replace(/\/$/, "")}/posts/${draft.slug}`;

  await db.transaction(async (tx) => {
    await tx
      .update(drafts)
      .set({ state: "published", publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(drafts.id, draftId));
    await tx.insert(publications).values({
      draftId,
      platform: "blog",
      url,
      commitSha,
    });
  });

  return { commitSha, url };
}
