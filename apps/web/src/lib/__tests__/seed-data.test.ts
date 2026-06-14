import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const VALID_CATEGORIES = new Set([
  "consumer-saas",
  "dev-tool-saas",
  "agent",
  "mcp",
  "local",
  "experiment",
  "archive",
]);

const VALID_STATES = new Set([
  "shipped",
  "production-ready",
  "beta",
  "early",
  "scaffold",
  "experiment",
  "archive",
]);

const VALID_PRIORITIES = new Set(["focus", "active", "frozen", "archive"]);

const REQUIRED = ["id", "name", "description", "category", "tier", "state", "priority"] as const;

describe("scripts/projects.json", () => {
  const path = join(__dirname, "..", "..", "..", "scripts", "projects.json");
  const raw = readFileSync(path, "utf8");
  const data = JSON.parse(raw) as Array<Record<string, unknown>>;

  it("parses as a non-empty array", () => {
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });

  it("every project has the required fields", () => {
    for (const p of data) {
      for (const field of REQUIRED) {
        expect(p, `project ${JSON.stringify(p.id)} missing ${field}`).toHaveProperty(field);
      }
    }
  });

  it("all enum values are valid", () => {
    for (const p of data) {
      expect(VALID_CATEGORIES.has(p.category as string)).toBe(true);
      expect(VALID_STATES.has(p.state as string)).toBe(true);
      expect(VALID_PRIORITIES.has(p.priority as string)).toBe(true);
    }
  });

  it("tier is between 1 and 4", () => {
    for (const p of data) {
      const tier = p.tier as number;
      expect(tier).toBeGreaterThanOrEqual(1);
      expect(tier).toBeLessThanOrEqual(4);
    }
  });

  it("ids are unique", () => {
    const ids = data.map((p) => p.id as string);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it("uses camelCase for optional fields (no snake_case sneaked through)", () => {
    const camelOnly = ["hasBilling", "gitRemote", "lastCommit", "targetUsers", "valueProp", "keyMetric", "metricCurrent", "metricTarget", "scanQuery"];
    const forbidden = ["has_billing", "git_remote", "last_commit", "target_users", "value_prop", "key_metric", "metric_current", "metric_target", "scan_query"];
    for (const p of data) {
      for (const k of forbidden) {
        expect(p, `project ${JSON.stringify(p.id)} uses snake_case key ${k}`).not.toHaveProperty(k);
      }
      // hasBilling is required-ish — every project should have it explicitly
      expect(p, `project ${JSON.stringify(p.id)} missing hasBilling`).toHaveProperty("hasBilling");
      // sanity: at least one camel field is present somewhere
      camelOnly; // referenced just to keep the list documented
    }
  });

  it("git_remote URLs (when present) point at GitHub", () => {
    for (const p of data) {
      const remote = p.gitRemote as string | null | undefined;
      if (remote) expect(remote).toMatch(/^https:\/\/github\.com\//);
    }
  });
});
