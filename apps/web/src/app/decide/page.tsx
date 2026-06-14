import { getProjects, getDecisions } from "@/lib/api";
import { DecideCard } from "@/components/DecideCard";
import { DecisionLog } from "@/components/DecisionLog";

export default async function DecidePage() {
  const [staleProjects, decisions] = await Promise.all([
    getProjects({ needs_decision: "true" }),
    getDecisions(),
  ]);

  return (
    <div style={{ maxWidth: 800, margin: "0 auto" }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>Decide</h1>
        <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
          Projects needing a decision: Ship, Freeze, or Kill
        </p>
      </div>

      {staleProjects.length > 0 && (
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
            Needs decision ({staleProjects.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {staleProjects.map((p) => (
              <DecideCard key={p.id} project={p} />
            ))}
          </div>
        </div>
      )}

      {staleProjects.length === 0 && (
        <div style={{
          textAlign: "center",
          padding: 48,
          color: "var(--text-muted)",
          border: "1px dashed var(--border)",
          borderRadius: 12,
          marginBottom: 40,
        }}>
          No projects need a decision right now.
        </div>
      )}

      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 12 }}>
          Decision history
        </div>
        <DecisionLog decisions={decisions} />
      </div>
    </div>
  );
}
