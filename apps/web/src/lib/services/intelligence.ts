import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projects, type Project } from "@/lib/db/schema";
import { NotFound } from "@/lib/errors";
import { ghHeaders } from "@/lib/github";
import { callClaude } from "@/lib/llm";

interface HnHit {
  title: string;
  url: string;
  points: number;
}

interface GhRepoSearch {
  name: string;
  description: string;
  stars: number;
  url: string;
}

async function fetchHnStories(query: string): Promise<HnHit[]> {
  const cutoff = Math.floor((Date.now() - 30 * 24 * 3600 * 1000) / 1000);
  try {
    const url = new URL("https://hn.algolia.com/api/v1/search");
    url.searchParams.set("query", query);
    url.searchParams.set("tags", "story");
    url.searchParams.set("hitsPerPage", "8");
    url.searchParams.set("numericFilters", `created_at_i>${cutoff}`);
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return [];
    const data = (await res.json()) as { hits?: Array<{ title?: string; url?: string; points?: number }> };
    return (data.hits ?? []).map((h) => ({
      title: h.title ?? "",
      url: h.url ?? "",
      points: h.points ?? 0,
    }));
  } catch {
    return [];
  }
}

async function fetchGithubRepos(query: string): Promise<GhRepoSearch[]> {
  try {
    const url = new URL("https://api.github.com/search/repositories");
    url.searchParams.set("q", query);
    url.searchParams.set("sort", "stars");
    url.searchParams.set("per_page", "5");
    const res = await fetch(url, {
      headers: ghHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      items?: Array<{
        full_name?: string;
        description?: string | null;
        stargazers_count?: number;
        html_url?: string;
      }>;
    };
    return (data.items ?? []).map((i) => ({
      name: i.full_name ?? "",
      description: i.description ?? "",
      stars: i.stargazers_count ?? 0,
      url: i.html_url ?? "",
    }));
  } catch {
    return [];
  }
}

function buildScanPrompt(project: Project, hnHits: HnHit[], ghRepos: GhRepoSearch[]): string {
  const productCtx = [
    `Name: ${project.name}`,
    project.description ? `Description: ${project.description}` : null,
    project.targetUsers ? `Target users: ${project.targetUsers}` : null,
    project.valueProp ? `Value prop: ${project.valueProp}` : null,
  ]
    .filter(Boolean)
    .join("\n");
  const hnText = hnHits.length
    ? hnHits.map((h) => `- ${h.title} (${h.points} pts)`).join("\n")
    : "No recent HN stories found.";
  const ghText = ghRepos.length
    ? ghRepos
        .map((r) => `- ${r.name} (${r.stars}★): ${r.description || "no description"}`)
        .join("\n")
    : "No trending repos found.";
  return (
    `You are a product strategist. Given the product context and market signals below, ` +
    `write a concise competitive brief of 4-5 bullet points. Focus on:\n` +
    `- Who else is building in this space\n` +
    `- What signal suggests the space is heating up or cooling down\n` +
    `- Any notable open-source alternatives\n` +
    `- One actionable insight for the builder\n\n` +
    `Product context:\n${productCtx}\n\n` +
    `Recent HN discussions (last 30 days):\n${hnText}\n\n` +
    `Trending GitHub repos:\n${ghText}\n\n` +
    `Write the brief now (4-5 bullets, plain text, no headers):`
  );
}

async function runScanGather(project: Project): Promise<{
  scanBrief: string;
  scanRanAt: Date;
}> {
  const query =
    project.scanQuery ?? `${project.name} ${(project.valueProp ?? project.description ?? "").slice(0, 80)}`;
  const [hnHits, ghRepos] = await Promise.all([fetchHnStories(query), fetchGithubRepos(query)]);
  const prompt = buildScanPrompt(project, hnHits, ghRepos);
  const scanBrief = await callClaude(prompt, 512);
  return { scanBrief, scanRanAt: new Date() };
}

export async function scanProject(projectId: string): Promise<Project> {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw NotFound("Project not found");

  const { scanBrief, scanRanAt } = await runScanGather(project);
  const [updated] = await db
    .update(projects)
    .set({ scanBrief, scanRanAt, updatedAt: new Date() })
    .where(eq(projects.id, projectId))
    .returning();
  return updated;
}

export async function scanAllFocus(): Promise<Project[]> {
  const focus = await db
    .select()
    .from(projects)
    .where(eq(projects.priority, "focus"));

  for (const project of focus) {
    try {
      const { scanBrief, scanRanAt } = await runScanGather(project);
      await db
        .update(projects)
        .set({ scanBrief, scanRanAt, updatedAt: new Date() })
        .where(eq(projects.id, project.id));
    } catch {
      // don't let one failure abort the rest
    }
  }

  return db
    .select()
    .from(projects)
    .where(eq(projects.priority, "focus"));
}

export async function enrichDescription(projectId: string): Promise<Project> {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw NotFound("Project not found");

  const lines = [
    "You are a sharp product copywriter. Write a 1–2 sentence description for a software product. " +
      "Be specific, concise, and compelling. No fluff. Use plain English.",
    "",
    `Product name: ${project.name}`,
    `Category: ${project.category}`,
  ];
  if (project.targetUsers) lines.push(`Target users: ${project.targetUsers}`);
  if (project.valueProp) lines.push(`Value prop: ${project.valueProp}`);
  if (project.stack.length > 0) lines.push(`Stack: ${project.stack.join(", ")}`);
  if (project.description) lines.push(`Current description: ${project.description}`);
  lines.push("", "Write only the new description (1–2 sentences, no quotes, no labels):");

  const description = await callClaude(lines.join("\n"), 128);
  const [updated] = await db
    .update(projects)
    .set({ description, updatedAt: new Date() })
    .where(eq(projects.id, projectId))
    .returning();
  return updated;
}

export async function enrichProductContext(projectId: string): Promise<Project> {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) throw NotFound("Project not found");

  const lines = [
    "You are a product strategist. Given this software product, suggest product context fields.",
    "",
    `Name: ${project.name}`,
    `Description: ${project.description}`,
    `Category: ${project.category}`,
  ];
  if (project.stack.length > 0) lines.push(`Stack: ${project.stack.join(", ")}`);
  lines.push(
    "",
    "Respond with ONLY these 4 lines, no extra text:",
    "target_users: <who this is for, specific>",
    "value_prop: <why they use or pay for it, 1 sentence>",
    "key_metric: <the single number that matters most>",
    "metric_target: <target value and horizon, e.g. '100 users by 2026-09-01'>",
  );

  const raw = await callClaude(lines.join("\n"), 256);
  const parsed: Record<string, string> = {};
  for (const line of raw.split("\n")) {
    const idx = line.indexOf(": ");
    if (idx > 0) parsed[line.slice(0, idx).trim()] = line.slice(idx + 2).trim();
  }

  const updates: Partial<Project> = {};
  if (!project.targetUsers && parsed.target_users) updates.targetUsers = parsed.target_users;
  if (!project.valueProp && parsed.value_prop) updates.valueProp = parsed.value_prop;
  if (!project.keyMetric && parsed.key_metric) updates.keyMetric = parsed.key_metric;
  if (!project.metricTarget && parsed.metric_target) updates.metricTarget = parsed.metric_target;

  if (Object.keys(updates).length === 0) return project;

  const [updated] = await db
    .update(projects)
    .set({ ...updates, updatedAt: new Date() })
    .where(eq(projects.id, projectId))
    .returning();
  return updated;
}
