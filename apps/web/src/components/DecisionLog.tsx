import type { Decision } from "@/types/api";

const CHOICE_COLORS = {
  ship: { color: "#10b981", bg: "#10b98122" },
  freeze: { color: "#f59e0b", bg: "#f59e0b22" },
  kill: { color: "#ef4444", bg: "#ef444422" },
};

export function DecisionLog({ decisions }: { decisions: Decision[] }) {
  if (decisions.length === 0) {
    return (
      <div style={{ color: "var(--text-muted)", fontSize: 14, textAlign: "center", padding: 24 }}>
        No decisions logged yet.
      </div>
    );
  }

  return (
    <div style={{
      background: "var(--bg-card)",
      border: "1px solid var(--border)",
      borderRadius: 8,
      overflow: "hidden",
    }}>
      {decisions.map((d) => {
        const c = CHOICE_COLORS[d.choice];
        return (
          <div key={d.id} style={{
            display: "grid",
            gridTemplateColumns: "80px 1fr auto",
            alignItems: "center",
            gap: 12,
            padding: "10px 16px",
            borderBottom: "1px solid var(--border)",
          }}>
            <span style={{
              fontSize: 11,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              color: c.color,
              background: c.bg,
              borderRadius: 4,
              padding: "2px 8px",
              textAlign: "center",
            }}>
              {d.choice}
            </span>
            <div>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{d.project_id}</span>
              {d.reason && (
                <span style={{ marginLeft: 8, color: "var(--text-muted)", fontSize: 12 }}>— {d.reason}</span>
              )}
            </div>
            <span style={{ fontSize: 12, color: "var(--text-muted)", whiteSpace: "nowrap" }}>
              {new Date(d.decided_at).toLocaleDateString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}
