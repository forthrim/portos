import type { Project } from "@/types/api";
import { ProjectRow } from "./ProjectRow";

const TIER_LABELS: Record<number, string> = {
  1: "Tier 1 — Shipped Products",
  2: "Tier 2 — Near-Ship / Infrastructure",
  3: "Tier 3 — Tools & Personal",
  4: "Tier 4 — Experiments & Archive",
};

interface Props {
  tier: number;
  projects: Project[];
  goalProjectIds?: Set<string>;
}

export function TierGroup({ tier, projects, goalProjectIds }: Props) {
  if (projects.length === 0) return null;

  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        marginBottom: 8,
        paddingBottom: 8,
        borderBottom: "1px solid var(--border)",
      }}>
        <h2 style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          {TIER_LABELS[tier]}
        </h2>
        <span style={{
          fontSize: 11,
          color: "var(--text-muted)",
          background: "var(--bg-elevated)",
          border: "1px solid var(--border)",
          borderRadius: 10,
          padding: "1px 7px",
        }}>
          {projects.length}
        </span>
      </div>
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        overflow: "hidden",
      }}>
        {projects.map((p) => (
          <ProjectRow key={p.id} project={p} hasGoal={goalProjectIds?.has(p.id) ?? false} />
        ))}
      </div>
    </div>
  );
}
