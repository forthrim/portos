"use client";

import { useOptimistic, useTransition, useState } from "react";

interface Props {
  projectId: string;
  initialValue: string | null;
}

export function NextActionField({ projectId, initialValue }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(initialValue ?? "");
  const [optimisticValue, setOptimistic] = useOptimistic(value);
  const [, startTransition] = useTransition();

  async function save(newValue: string) {
    const trimmed = newValue.trim();
    startTransition(async () => {
      setOptimistic(trimmed);
      try {
        const res = await fetch(`/api/projects/${projectId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ next_action: trimmed || null }),
        });
        if (res.ok) {
          const data = await res.json();
          setValue(data.next_action ?? "");
        }
      } catch {
        // Revert optimistic on error
        setValue(value);
      }
    });
    setEditing(false);
  }

  if (editing) {
    return (
      <textarea
        autoFocus
        defaultValue={value}
        rows={2}
        style={{
          width: "100%",
          background: "var(--bg-elevated)",
          border: "1px solid var(--accent)",
          borderRadius: 6,
          padding: "8px 10px",
          color: "var(--text)",
          fontSize: 13,
          resize: "none",
          outline: "none",
          fontFamily: "inherit",
        }}
        onBlur={(e) => save(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            save((e.target as HTMLTextAreaElement).value);
          }
          if (e.key === "Escape") {
            setEditing(false);
          }
        }}
      />
    );
  }

  return (
    <div
      onClick={() => setEditing(true)}
      style={{
        minHeight: 32,
        padding: "6px 8px",
        borderRadius: 6,
        border: "1px solid transparent",
        cursor: "text",
        fontSize: 13,
        color: optimisticValue ? "var(--text)" : "var(--text-muted)",
        transition: "border-color 0.1s",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "transparent";
      }}
    >
      {optimisticValue || "Add next action…"}
    </div>
  );
}
