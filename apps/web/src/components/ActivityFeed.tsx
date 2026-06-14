import type { Activity } from "@/types/api";

const SOURCE_COLORS: Record<string, string> = {
  web: "#6366f1",
  cli: "#f59e0b",
  mcp: "#10b981",
  "github-sync": "#8b5cf6",
};

function timeAgo(ts: string): string {
  const secs = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (secs < 60) return `${secs}s ago`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

export function ActivityFeed({ entries }: { entries: Activity[] }) {
  if (entries.length === 0) {
    return <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 13 }}>No activity yet.</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      {entries.map((e, i) => (
        <div key={e.id} style={{
          display: "flex",
          gap: 12,
          padding: "10px 0",
          borderBottom: i < entries.length - 1 ? "1px solid var(--border)" : "none",
        }}>
          <div style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: SOURCE_COLORS[e.source] ?? "var(--text-muted)",
            marginTop: 6,
            flexShrink: 0,
          }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ fontSize: 13, color: "var(--text)" }}>{e.note}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2, flexShrink: 0 }}>
            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{timeAgo(e.timestamp)}</span>
            <span style={{
              fontSize: 10,
              fontWeight: 600,
              color: SOURCE_COLORS[e.source] ?? "var(--text-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}>{e.source}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
