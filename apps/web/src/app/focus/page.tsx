import { getProjects } from "@/lib/api";
import { FocusCard } from "@/components/FocusCard";

export default async function FocusPage() {
  const projects = await getProjects({ priority: "focus" });

  return (
    <div style={{ maxWidth: 800, margin: "0 auto" }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>Focus</h1>
        <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
          {projects.length} project{projects.length !== 1 ? "s" : ""} in focus
        </p>
      </div>

      {projects.length === 0 ? (
        <div style={{
          textAlign: "center",
          padding: 48,
          color: "var(--text-muted)",
          border: "1px dashed var(--border)",
          borderRadius: 12,
        }}>
          No focus projects. Set a project&apos;s priority to &quot;focus&quot; in Portfolio view.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {projects.map((p) => (
            <FocusCard key={p.id} project={p} />
          ))}
        </div>
      )}
    </div>
  );
}
