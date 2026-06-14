"use client";

import { useState, useTransition } from "react";
import type { SyncStatus, SyncResult } from "@/types/api";

export function GithubSyncPanel({ status }: { status: SyncStatus }) {
  const [result, setResult] = useState<SyncResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function runSync() {
    startTransition(async () => {
      setResult(null);
      const res = await fetch("/api/sync/github", { method: "POST" });
      const data: SyncResult = await res.json();
      setResult(data);
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Token status */}
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        padding: 16,
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 14, fontWeight: 500 }}>GitHub token</span>
          <span style={{
            fontSize: 12,
            fontWeight: 600,
            padding: "2px 8px",
            borderRadius: 4,
            background: status.token_configured ? "#10b98122" : "#f59e0b22",
            color: status.token_configured ? "#10b981" : "#f59e0b",
            border: `1px solid ${status.token_configured ? "#10b98144" : "#f59e0b44"}`,
          }}>
            {status.token_configured ? "Configured" : "Not set"}
          </span>
        </div>

        {!status.token_configured && (
          <div style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: 6,
            padding: 12,
            fontSize: 12,
            color: "var(--text-muted)",
            lineHeight: 1.6,
          }}>
            <strong style={{ color: "var(--text)" }}>To enable higher rate limits (5000/hr vs 60/hr):</strong>
            <br />
            1. Create a token at <code>github.com/settings/tokens</code> (no scopes needed for public repos)
            <br />
            2. Add <code>GITHUB_TOKEN=ghp_xxx</code> to your <code>.env</code> file
            <br />
            3. Restart: <code>make down &amp;&amp; make up</code>
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-muted)" }}>
          <span>{status.projects_with_remote} project{status.projects_with_remote !== 1 ? "s" : ""} with git remote</span>
        </div>
      </div>

      {/* Sync trigger */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          onClick={runSync}
          disabled={isPending}
          style={{
            background: "var(--accent)",
            border: "none",
            borderRadius: 6,
            padding: "8px 20px",
            color: "#fff",
            fontSize: 14,
            fontWeight: 600,
            cursor: isPending ? "not-allowed" : "pointer",
            opacity: isPending ? 0.7 : 1,
          }}
        >
          {isPending ? "Syncing…" : "Sync now"}
        </button>
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          Fetches latest commit date from GitHub for all projects with a remote
        </span>
      </div>

      {/* Results */}
      {result && (
        <div style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          padding: 16,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}>
          <div style={{ display: "flex", gap: 16, fontSize: 14 }}>
            <span style={{ color: "#10b981", fontWeight: 600 }}>
              {result.synced} synced
            </span>
            {result.errors.length > 0 && (
              <span style={{ color: "#f59e0b", fontWeight: 600 }}>
                {result.errors.length} error{result.errors.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {result.errors.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {result.errors.map((e) => (
                <div key={e.project_id} style={{
                  display: "flex",
                  gap: 10,
                  fontSize: 12,
                  color: "var(--text-muted)",
                }}>
                  <span style={{ fontWeight: 600, color: "var(--text)", minWidth: 160 }}>{e.project_id}</span>
                  <span>{e.error}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Projects table */}
      {status.projects.length > 0 && (
        <div>
          <h3 style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Projects with remotes
          </h3>
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            overflow: "hidden",
          }}>
            {status.projects.map((p) => (
              <div key={p.id} style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr auto",
                alignItems: "center",
                gap: 12,
                padding: "8px 16px",
                borderBottom: "1px solid var(--border)",
                fontSize: 13,
              }}>
                <span style={{ fontWeight: 600 }}>{p.name}</span>
                <span style={{ color: "var(--text-muted)", fontFamily: "monospace", fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {p.git_remote}
                </span>
                <span style={{ color: "var(--text-muted)", fontSize: 11, whiteSpace: "nowrap" }}>
                  {p.last_commit ?? "no data"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
