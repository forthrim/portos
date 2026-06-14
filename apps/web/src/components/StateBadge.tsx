import type { ProjectState } from "@/types/api";

const STATE_COLORS: Record<ProjectState, string> = {
  "shipped": "#10b981",
  "production-ready": "#6366f1",
  "beta": "#f59e0b",
  "early": "#64748b",
  "scaffold": "#475569",
  "experiment": "#374151",
  "archive": "#1f2937",
};

export function StateBadge({ state }: { state: ProjectState }) {
  return (
    <span style={{
      display: "inline-block",
      padding: "2px 8px",
      borderRadius: 4,
      fontSize: 11,
      fontWeight: 600,
      letterSpacing: "0.04em",
      textTransform: "uppercase",
      background: STATE_COLORS[state] + "22",
      color: STATE_COLORS[state],
      border: `1px solid ${STATE_COLORS[state]}44`,
    }}>
      {state}
    </span>
  );
}
