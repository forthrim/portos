"use client";

import { useState } from "react";
import { NewProjectModal } from "./NewProjectModal";

export function NewProjectButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        style={{
          background: "var(--accent)",
          border: "none",
          borderRadius: 6,
          padding: "7px 14px",
          fontSize: 13,
          fontWeight: 600,
          color: "#fff",
          cursor: "pointer",
          whiteSpace: "nowrap",
        }}
      >
        + New project
      </button>
      {open && <NewProjectModal onClose={() => setOpen(false)} />}
    </>
  );
}
