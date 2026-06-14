import { getWeeklyReview, getProjects } from "@/lib/api";
import { SetFocusForm } from "@/components/SetFocusForm";
import { ScanAllButton } from "@/components/ScanAllButton";

function DaysSince({ dateStr }: { dateStr: string | null }) {
  if (!dateStr) return <span style={{ color: "var(--text-muted)", fontSize: 12 }}>no commits</span>;
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  return <span style={{ color: "var(--text-muted)", fontSize: 12 }}>{days}d ago</span>;
}

export default async function ReviewPage() {
  const [review, allProjects] = await Promise.all([
    getWeeklyReview(),
    getProjects(),
  ]);

  const activeProjects = allProjects.filter(
    (p) => p.priority === "focus" || p.priority === "active"
  );

  return (
    <div style={{ maxWidth: 800, margin: "0 auto" }}>
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>
          Weekly Review
        </h1>
        <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>{review.week}</p>
      </div>

      {/* What moved */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>
          What moved{" "}
          <span style={{
            fontSize: 12,
            fontWeight: 400,
            color: "var(--text-muted)",
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: "1px 8px",
            marginLeft: 6,
          }}>
            {review.moved.length}
          </span>
        </h2>
        {review.moved.length === 0 ? (
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>Nothing moved this week.</p>
        ) : (
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            overflow: "hidden",
          }}>
            {review.moved.map((p) => (
              <div key={p.id} style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 16px",
                borderBottom: "1px solid var(--border)",
              }}>
                <span style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</span>
                <DaysSince dateStr={p.last_commit} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Milestones completed */}
      {review.milestones_completed.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>
            Milestones completed{" "}
            <span style={{
              fontSize: 12,
              fontWeight: 400,
              color: "var(--text-muted)",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: "1px 8px",
              marginLeft: 6,
            }}>
              {review.milestones_completed.length}
            </span>
          </h2>
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            overflow: "hidden",
          }}>
            {review.milestones_completed.map((m) => (
              <div key={m.id} style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 16px",
                borderBottom: "1px solid var(--border)",
                fontSize: 14,
              }}>
                <span style={{ color: "#10b981" }}>✓</span>
                <span>{m.title}</span>
                <span style={{ color: "var(--text-muted)", fontSize: 12, marginLeft: "auto" }}>{m.project_id}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Decisions made */}
      {review.decisions_made.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>
            Decisions made{" "}
            <span style={{
              fontSize: 12,
              fontWeight: 400,
              color: "var(--text-muted)",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              padding: "1px 8px",
              marginLeft: 6,
            }}>
              {review.decisions_made.length}
            </span>
          </h2>
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            overflow: "hidden",
          }}>
            {review.decisions_made.map((d) => {
              const colors: Record<string, string> = { ship: "#10b981", freeze: "#f59e0b", kill: "#ef4444" };
              return (
                <div key={d.id} style={{
                  display: "grid",
                  gridTemplateColumns: "auto 1fr auto",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 16px",
                  borderBottom: "1px solid var(--border)",
                  fontSize: 14,
                }}>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: colors[d.choice] ?? "var(--text)",
                    background: (colors[d.choice] ?? "var(--text)") + "22",
                    borderRadius: 4,
                    padding: "2px 6px",
                    textTransform: "uppercase",
                  }}>
                    {d.choice}
                  </span>
                  <span>
                    <span style={{ fontWeight: 600 }}>{d.project_id}</span>
                    {d.reason && <span style={{ color: "var(--text-muted)", marginLeft: 8 }}>{d.reason}</span>}
                  </span>
                  <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                    {new Date(d.decided_at).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* What's stale */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>
          What&apos;s stale{" "}
          <span style={{
            fontSize: 12,
            fontWeight: 400,
            color: "var(--text-muted)",
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: 10,
            padding: "1px 8px",
            marginLeft: 6,
          }}>
            {review.stale.length}
          </span>
        </h2>
        {review.stale.length === 0 ? (
          <p style={{ color: "#10b981", fontSize: 14, margin: 0 }}>Nothing stale. Good momentum.</p>
        ) : (
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            overflow: "hidden",
          }}>
            {review.stale.map((p) => (
              <div key={p.id} style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 16px",
                borderBottom: "1px solid var(--border)",
              }}>
                <div>
                  <span style={{ fontWeight: 600, fontSize: 14 }}>{p.name}</span>
                  <span style={{
                    marginLeft: 8,
                    fontSize: 11,
                    fontWeight: 500,
                    color: p.priority === "focus" ? "var(--accent)" : "var(--text-muted)",
                    textTransform: "uppercase",
                  }}>
                    {p.priority}
                  </span>
                </div>
                <DaysSince dateStr={p.last_commit} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Product pulse */}
      {review.product_pulse.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 4 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Product pulse</h2>
            <ScanAllButton />
          </div>
          <p style={{ margin: "0 0 12px", color: "var(--text-muted)", fontSize: 14 }}>
            Update metric_current for each focus product.
          </p>
          <div style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            overflow: "hidden",
          }}>
            {review.product_pulse.map((p) => {
              const scannedLabel = p.scan_ran_at
                ? (() => {
                    const days = Math.floor((Date.now() - new Date(p.scan_ran_at).getTime()) / 86400000);
                    return days === 0 ? "scanned today" : `scanned ${days}d ago`;
                  })()
                : "not scanned";
              return (
                <div key={p.id} style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 16px",
                  borderBottom: "1px solid var(--border)",
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>{p.name}</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {p.key_metric}
                      <span style={{ marginLeft: 8, opacity: 0.6 }}>{scannedLabel}</span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", fontSize: 13 }}>
                    <span style={{ fontWeight: 600 }}>{p.metric_current ?? "—"}</span>
                    {p.metric_target && (
                      <span style={{ color: "var(--text-muted)", marginLeft: 6 }}>→ {p.metric_target}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Set next week's focus */}
      <section style={{ marginBottom: 32 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 600 }}>Set next week&apos;s focus</h2>
        <p style={{ margin: "0 0 12px", color: "var(--text-muted)", fontSize: 14 }}>
          Pick up to 3 projects to focus on next week.
        </p>
        <SetFocusForm
          activeProjects={activeProjects}
          currentFocusIds={review.focus_projects.map((p) => p.id)}
        />
      </section>
    </div>
  );
}
