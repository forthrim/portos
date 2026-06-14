"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Project } from "@/types/api";

interface Props {
  project: Project;
}

function daysAgo(dateStr: string): string {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

export function IntelligencePanel({ project }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runScan() {
    setScanning(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/scan`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.detail ?? "Scan failed");
        return;
      }
      startTransition(() => { router.refresh(); });
    } finally {
      setScanning(false);
    }
  }

  return (
    <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
            Intelligence
          </div>
          {project.scan_ran_at ? (
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>
              Last scanned {daysAgo(project.scan_ran_at)}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>Never scanned</div>
          )}
        </div>
        <button
          onClick={runScan}
          disabled={scanning}
          style={{
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: 6,
            padding: "5px 12px",
            fontSize: 12,
            fontWeight: 500,
            color: scanning ? "var(--text-muted)" : "var(--text)",
            cursor: scanning ? "not-allowed" : "pointer",
            opacity: scanning ? 0.7 : 1,
          }}
        >
          {scanning ? "Scanning…" : "Run scan"}
        </button>
      </div>

      {error && (
        <p style={{ margin: "0 0 12px", color: "#ef4444", fontSize: 13 }}>{error}</p>
      )}

      {project.scan_brief ? (
        <pre style={{
          margin: 0,
          whiteSpace: "pre-wrap",
          fontSize: 13,
          lineHeight: 1.7,
          color: "var(--text)",
          fontFamily: "inherit",
        }}>
          {project.scan_brief}
        </pre>
      ) : (
        <span style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>
          No brief yet — run a scan to generate competitive intelligence.
        </span>
      )}
    </div>
  );
}
