import { describe, expect, it } from "vitest";
import { makeMcpServer } from "@/lib/mcp/server";

const EXPECTED_TOOLS = [
  // Portos
  "portos_get_focus",
  "portos_list_projects",
  "portos_get_project",
  "portos_update_project",
  "portos_create_project",
  "portos_get_project_activity",
  "portos_log_activity",
  "portos_update_activity",
  "portos_get_weekly_review",
  "portos_create_goal",
  "portos_create_milestone",
  "portos_complete_milestone",
  "portos_sync_github",
  "portos_enrich_project",
  "portos_competitive_scan",
  "portos_github_activity",
  "portos_github_commit_narrative",
  "portos_github_summary",
  "portos_github_diff",
  "portos_github_issue",
  "portos_github_pr",
  "portos_cross_project_activity",
  // Content-ops
  "list_drafts",
  "get_draft",
  "create_draft",
  "update_draft",
  "generate_x_thread",
  "update_x_thread",
  "mark_x_ready",
  "publish_blog",
];

describe("MCP server", () => {
  it("constructs without errors", () => {
    expect(() => makeMcpServer()).not.toThrow();
  });

  it("registers all 30 tools", () => {
    const server = makeMcpServer();
    // The McpServer SDK keeps tools on an internal _registeredTools record.
    // Cast carefully — this is a structural shape check, not a public API.
    const internal = server as unknown as {
      _registeredTools?: Record<string, unknown>;
    };
    const tools = internal._registeredTools ?? {};
    const names = Object.keys(tools).sort();
    expect(names).toEqual([...EXPECTED_TOOLS].sort());
  });
});
