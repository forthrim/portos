import { getProjects, getAllGoals } from "@/lib/api";
import { PortfolioGrid } from "@/components/PortfolioGrid";
import { NewProjectButton } from "@/components/NewProjectButton";
import type { ProjectCategory } from "@/types/api";

const CATEGORIES: { value: ProjectCategory | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "consumer-saas", label: "Consumer SaaS" },
  { value: "dev-tool-saas", label: "Dev Tool SaaS" },
  { value: "agent", label: "Agent" },
  { value: "mcp", label: "MCP" },
  { value: "local", label: "Local" },
  { value: "experiment", label: "Experiment" },
  { value: "archive", label: "Archive" },
];

interface Props {
  searchParams: Promise<{ category?: string }>;
}

export default async function PortfolioPage({ searchParams }: Props) {
  const { category } = await searchParams;

  const params: Record<string, string> = {};
  if (category) params.category = category;

  const [projects, allGoals] = await Promise.all([
    getProjects(params),
    getAllGoals().catch(() => []),
  ]);

  const goalProjectIds = new Set(
    allGoals.filter((g) => g.status === "active").map((g) => g.project_id)
  );

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>Portfolio</h1>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
            {projects.length} project{projects.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <NewProjectButton />
          <div style={{ width: 1, height: 20, background: "var(--border)" }} />
          {CATEGORIES.map(({ value, label }) => (
            <a
              key={value}
              href={value ? `/portfolio?category=${value}` : "/portfolio"}
              style={{
                padding: "5px 12px",
                borderRadius: 6,
                fontSize: 12,
                fontWeight: 500,
                background: category === value || (!category && !value) ? "var(--accent)" : "var(--bg-elevated)",
                color: category === value || (!category && !value) ? "#fff" : "var(--text-muted)",
                border: "1px solid var(--border)",
              }}
            >
              {label}
            </a>
          ))}
        </div>
      </div>

      <PortfolioGrid projects={projects} goalProjectIds={goalProjectIds} />
    </div>
  );
}
