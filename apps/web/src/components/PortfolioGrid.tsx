"use client";

import { useState } from "react";
import type { Project } from "@/types/api";
import { TierGroup } from "./TierGroup";

interface Props {
  projects: Project[];
  goalProjectIds: Set<string>;
}

export function PortfolioGrid({ projects, goalProjectIds }: Props) {
  const [query, setQuery] = useState("");

  const filtered = query.trim()
    ? projects.filter((p) => {
        const q = query.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.stack.some((s) => s.toLowerCase().includes(q))
        );
      })
    : projects;

  const byTier: Record<number, Project[]> = { 1: [], 2: [], 3: [], 4: [] };
  for (const p of filtered) {
    byTier[p.tier]?.push(p);
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search projects…"
          style={{
            width: "100%",
            maxWidth: 320,
            background: "var(--bg-elevated)",
            border: "1px solid var(--border)",
            borderRadius: 6,
            padding: "7px 12px",
            color: "var(--text)",
            fontSize: 13,
            fontFamily: "inherit",
            boxSizing: "border-box",
          }}
        />
        {query && (
          <span style={{ marginLeft: 12, fontSize: 13, color: "var(--text-muted)" }}>
            {filtered.length} result{filtered.length !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>No projects match &ldquo;{query}&rdquo;</p>
      ) : (
        [1, 2, 3, 4].map((tier) => (
          <TierGroup key={tier} tier={tier} projects={byTier[tier] ?? []} goalProjectIds={goalProjectIds} />
        ))
      )}
    </div>
  );
}
