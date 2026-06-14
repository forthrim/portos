"use client";

import { useState } from "react";
import type { Project } from "@/types/api";
import { ProjectEditPanel } from "./ProjectEditPanel";

export function FocusCardActions({ project }: { project: Project }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <button
        onClick={() => setEditing(true)}
        title="Edit project"
        style={{ background: "none", border: "1px solid var(--border)", borderRadius: 6, padding: "3px 8px", cursor: "pointer", color: "var(--text-muted)", fontSize: 12 }}
      >
        Edit
      </button>
      {editing && <ProjectEditPanel project={project} onClose={() => setEditing(false)} />}
    </>
  );
}
