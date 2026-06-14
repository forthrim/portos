import type { Project, Goal, Milestone } from "@/types/api";
import { getGoals, getMilestones } from "@/lib/api";
import { StateBadge } from "./StateBadge";
import { DaysSinceCommit } from "./DaysSinceCommit";
import { NextActionField } from "./NextActionField";
import { GoalBlock } from "./GoalBlock";
import { FocusCardActions } from "./FocusCardActions";

async function fetchGoalData(projectId: string): Promise<{ goal: Goal | null; milestones: Milestone[] }> {
  try {
    const goals = await getGoals(projectId);
    const activeGoal = goals.find((g) => g.status === "active") ?? goals[0] ?? null;
    if (!activeGoal) return { goal: null, milestones: [] };
    const milestones = await getMilestones(activeGoal.id);
    return { goal: activeGoal, milestones };
  } catch {
    return { goal: null, milestones: [] };
  }
}

export async function FocusCard({ project }: { project: Project }) {
  const { goal, milestones } = await fetchGoalData(project.id);

  return (
    <div style={{
      background: "var(--bg-card)",
      border: "1px solid var(--border)",
      borderRadius: 12,
      padding: 24,
      display: "flex",
      flexDirection: "column",
      gap: 14,
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
        <div>
          <h2 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>
            {project.name}
          </h2>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14, lineHeight: 1.5 }}>
            {project.description}
          </p>
          {(project.target_users || project.value_prop) && (
            <p style={{ margin: "6px 0 0", color: "var(--text-muted)", fontSize: 12, fontStyle: "italic", lineHeight: 1.4 }}>
              {project.target_users && `For ${project.target_users}`}
              {project.target_users && project.value_prop && " · "}
              {project.value_prop}
            </p>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <FocusCardActions project={project} />
            <StateBadge state={project.state} />
          </div>
          {project.has_billing && (
            <span style={{
              fontSize: 11, fontWeight: 600, color: "#10b981",
              background: "#10b98122", border: "1px solid #10b98144",
              borderRadius: 4, padding: "2px 6px",
            }}>
              BILLING
            </span>
          )}
          {project.mrr != null && (
            <span style={{
              fontSize: 11, fontWeight: 600, color: "#10b981",
              background: "#10b98122", border: "1px solid #10b98144",
              borderRadius: 4, padding: "2px 6px",
            }}>
              MRR ¥{project.mrr.toLocaleString()}
            </span>
          )}
          {project.key_metric && (
            <span style={{
              fontSize: 11, color: "var(--text-muted)",
              background: "var(--bg-elevated)", border: "1px solid var(--border)",
              borderRadius: 4, padding: "2px 6px", whiteSpace: "nowrap",
            }}>
              {project.key_metric}: {project.metric_current ?? "—"}{project.metric_target ? ` → ${project.metric_target}` : ""}
            </span>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Last commit</span>
          <DaysSinceCommit lastCommit={project.last_commit} />
        </div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {project.stack.slice(0, 4).map((s) => (
            <span key={s} style={{
              fontSize: 11, color: "var(--text-muted)",
              background: "var(--bg-elevated)", border: "1px solid var(--border)",
              borderRadius: 4, padding: "2px 6px",
            }}>{s}</span>
          ))}
        </div>
      </div>

      <div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>
          Next action
        </div>
        <NextActionField projectId={project.id} initialValue={project.next_action} />
      </div>

      <div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 6 }}>
          Goal
        </div>
        <GoalBlock projectId={project.id} initialGoal={goal} initialMilestones={milestones} />
      </div>
    </div>
  );
}
