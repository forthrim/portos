import { notFound } from "next/navigation";
import { getProject, getGoals, getMilestones, getActivity } from "@/lib/api";
import { StateBadge } from "@/components/StateBadge";
import { DaysSinceCommit } from "@/components/DaysSinceCommit";
import { NextActionField } from "@/components/NextActionField";
import { GoalBlock } from "@/components/GoalBlock";
import { ActivityFeed } from "@/components/ActivityFeed";
import { FocusCardActions } from "@/components/FocusCardActions";
import { IntelligencePanel } from "@/components/IntelligencePanel";
import type { Goal, Milestone } from "@/types/api";

const PRIORITY_COLORS: Record<string, string> = {
  focus: "#6366f1",
  active: "#10b981",
  frozen: "#6b7280",
  archive: "#374151",
};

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

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ProjectDetailPage({ params }: Props) {
  const { id } = await params;

  const [project, activity] = await Promise.all([
    getProject(id).catch(() => null),
    getActivity(id).catch(() => []),
  ]);

  if (!project) notFound();

  const { goal, milestones } = await fetchGoalData(id);

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <a href="/portfolio" style={{ fontSize: 13, color: "var(--text-muted)", textDecoration: "none" }}>
          ← Portfolio
        </a>
      </div>

      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 24,
        marginBottom: 16,
      }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 12 }}>
          <div>
            <h1 style={{ margin: "0 0 6px", fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>
              {project.name}
            </h1>
            <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14, lineHeight: 1.5 }}>
              {project.description}
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <FocusCardActions project={project} />
              <StateBadge state={project.state} />
            </div>
            <span style={{
              fontSize: 11,
              fontWeight: 600,
              color: PRIORITY_COLORS[project.priority] ?? "var(--text-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}>
              {project.priority}
            </span>
          </div>
        </div>

        {/* Meta row */}
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, color: "var(--text-muted)", borderTop: "1px solid var(--border)", paddingTop: 12 }}>
          <span>Tier {project.tier}</span>
          <span>{project.category}</span>
          <DaysSinceCommit lastCommit={project.last_commit} />
          {project.git_remote && (
            <a href={project.git_remote} target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)", textDecoration: "none" }}>
              {project.git_remote.replace("https://github.com/", "")}
            </a>
          )}
          {project.has_billing && <span style={{ color: "#10b981", fontWeight: 600 }}>BILLING</span>}
          {project.mrr != null && (
            <span style={{ color: "#10b981", fontWeight: 600 }}>MRR ¥{project.mrr.toLocaleString()}</span>
          )}
        </div>

        {/* Stack */}
        {project.stack.length > 0 && (
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 12 }}>
            {project.stack.map((s) => (
              <span key={s} style={{
                fontSize: 11, color: "var(--text-muted)",
                background: "var(--bg-elevated)", border: "1px solid var(--border)",
                borderRadius: 4, padding: "2px 6px",
              }}>{s}</span>
            ))}
          </div>
        )}

        {/* Notes */}
        {project.notes && (
          <div style={{ marginTop: 12, padding: 12, background: "var(--bg-elevated)", borderRadius: 6, fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
            {project.notes}
          </div>
        )}
      </div>

      {/* Product context */}
      {(project.target_users || project.value_prop || project.key_metric) ? (
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
            Product
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {project.target_users && (
              <div style={{ fontSize: 13 }}>
                <span style={{ color: "var(--text-muted)" }}>For </span>
                <span>{project.target_users}</span>
              </div>
            )}
            {project.value_prop && (
              <div style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>
                {project.value_prop}
              </div>
            )}
            {project.key_metric && (
              <div style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                <span style={{ color: "var(--text-muted)" }}>{project.key_metric}:</span>
                <span style={{ fontWeight: 600 }}>{project.metric_current ?? "—"}</span>
                {project.metric_target && (
                  <>
                    <span style={{ color: "var(--text-muted)" }}>→</span>
                    <span style={{ color: "var(--accent)" }}>{project.metric_target}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
            Product
          </div>
          <span style={{ fontSize: 13, color: "var(--text-muted)", fontStyle: "italic" }}>
            No product context defined — edit project to add target users, value prop, and key metric.
          </span>
        </div>
      )}

      {/* Next action */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
          Next action
        </div>
        <NextActionField projectId={project.id} initialValue={project.next_action} />
      </div>

      {/* Goal + milestones */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8 }}>
          Goal
        </div>
        <GoalBlock projectId={project.id} initialGoal={goal} initialMilestones={milestones} />
      </div>

      {/* Blocked by */}
      {project.blocked_by && (
        <div style={{ background: "var(--bg-card)", border: "1px solid #f59e0b44", borderRadius: 12, padding: 20, marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: "#f59e0b", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 8, fontWeight: 600 }}>
            Blocked by
          </div>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text)", lineHeight: 1.6 }}>
            {project.blocked_by}
          </p>
        </div>
      )}

      {/* Intelligence */}
      <IntelligencePanel project={project} />

      {/* Activity */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
        <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
          Activity
        </div>
        <ActivityFeed entries={activity} />
      </div>
    </div>
  );
}
