"use client";

import { useState } from "react";
import Link from "next/link";
import type { Project } from "@/types/api";
import { StateBadge } from "./StateBadge";
import { DaysSinceCommit } from "./DaysSinceCommit";
import { PriorityToggle } from "./PriorityToggle";
import { ProjectEditPanel } from "./ProjectEditPanel";

interface Props {
  project: Project;
  hasGoal?: boolean;
}

export function ProjectRow({ project, hasGoal = false }: Props) {
  const [editing, setEditing] = useState(false);

  return (
    <>
      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr auto auto auto auto auto",
        alignItems: "center",
        gap: 12,
        padding: "10px 16px",
        borderBottom: "1px solid var(--border)",
      }}>
        <div>
          <Link
            href={`/projects/${project.id}`}
            style={{ fontWeight: 600, fontSize: 14, color: "var(--text)", textDecoration: "none" }}
          >
            {project.name}
          </Link>
          {project.description && (
            <span style={{ marginLeft: 10, color: "var(--text-muted)", fontSize: 13 }}>
              {project.description.length > 80
                ? project.description.slice(0, 80) + "…"
                : project.description}
            </span>
          )}
        </div>
        {project.mrr != null && (
          <span style={{ fontSize: 11, color: "#10b981", fontWeight: 600, whiteSpace: "nowrap" }}>
            ¥{project.mrr.toLocaleString()}
          </span>
        )}
        <span
          title={hasGoal ? "Has active goal" : "No goal set"}
          style={{ fontSize: 13, color: hasGoal ? "var(--accent)" : "var(--text-muted)", opacity: hasGoal ? 1 : 0.4 }}
        >
          {hasGoal ? "◎" : "○"}
        </span>
        <StateBadge state={project.state} />
        <DaysSinceCommit lastCommit={project.last_commit} />
        <PriorityToggle projectId={project.id} priority={project.priority} />
        <button
          onClick={() => setEditing(true)}
          title="Edit project"
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: 14, padding: "2px 4px", lineHeight: 1 }}
        >
          ✎
        </button>
      </div>
      {editing && <ProjectEditPanel project={project} onClose={() => setEditing(false)} />}
    </>
  );
}
