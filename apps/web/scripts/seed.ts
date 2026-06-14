/**
 * Seed all projects from a JSON inventory.
 *
 * Idempotent. Mirrors the FastAPI seed semantics:
 *   - INSERT ... ON CONFLICT (id) DO UPDATE on: name, description, category,
 *     tier, state, has_billing, git_remote, stack, last_commit, plus the
 *     product-context / scan / mrr fields.
 *   - NEVER overwrites user-edited fields: next_action, notes, priority.
 *
 * Usage:
 *   DATABASE_URL=... PORTOS_USERNAME=admin npx tsx scripts/seed.ts
 *
 * The data lives in scripts/projects.json so you don't have to redeploy to
 * tweak it. To add a project, append an entry there with the same keys as
 * the Drizzle `projects` schema (camelCase).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projects, type NewProject } from "@/lib/db/schema";

const owner = process.env.PORTOS_USERNAME ?? "admin";
const inventoryPath = join(import.meta.dirname ?? __dirname, "projects.json");

interface SeedProject extends Omit<NewProject, "userId"> {}

async function main() {
  let raw: string;
  try {
    raw = readFileSync(inventoryPath, "utf8");
  } catch {
    console.error(
      `seed: ${inventoryPath} not found. Create it as a JSON array of project ` +
        `rows (camelCase, no user_id — that's set automatically). See README.`,
    );
    process.exit(1);
  }
  const inventory = JSON.parse(raw) as SeedProject[];

  console.log(`Seeding ${inventory.length} projects as user '${owner}'...`);

  for (const p of inventory) {
    await db
      .insert(projects)
      .values({ ...p, userId: owner })
      .onConflictDoUpdate({
        target: projects.id,
        // Only the non-user-edited fields are overwritten on conflict.
        set: {
          name: sql`excluded.name`,
          description: sql`excluded.description`,
          category: sql`excluded.category`,
          tier: sql`excluded.tier`,
          state: sql`excluded.state`,
          hasBilling: sql`excluded.has_billing`,
          gitRemote: sql`excluded.git_remote`,
          stack: sql`excluded.stack`,
          lastCommit: sql`excluded.last_commit`,
          targetUsers: sql`excluded.target_users`,
          valueProp: sql`excluded.value_prop`,
          keyMetric: sql`excluded.key_metric`,
          metricCurrent: sql`excluded.metric_current`,
          metricTarget: sql`excluded.metric_target`,
          scanQuery: sql`excluded.scan_query`,
          updatedAt: sql`now()`,
        },
      });
  }

  console.log("✓ Seed complete.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
