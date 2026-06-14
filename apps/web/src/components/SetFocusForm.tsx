"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Project } from "@/types/api";

interface Props {
  activeProjects: Project[];
  currentFocusIds: string[];
}

export function SetFocusForm({ activeProjects, currentFocusIds }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set(currentFocusIds));
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
    setSaved(false);
  }

  async function applyFocus() {
    startTransition(async () => {
      const updates: Promise<Response>[] = [];
      for (const p of activeProjects) {
        const shouldBeFocus = selected.has(p.id);
        const isFocus = p.priority === "focus";
        if (shouldBeFocus && !isFocus) {
          updates.push(fetch(`/api/projects/${p.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ priority: "focus" }),
          }));
        } else if (!shouldBeFocus && isFocus) {
          updates.push(fetch(`/api/projects/${p.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ priority: "active" }),
          }));
        }
      }
      await Promise.all(updates);
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        overflow: "hidden",
        maxHeight: 320,
        overflowY: "auto",
      }}>
        {activeProjects.map((p) => {
          const isSelected = selected.has(p.id);
          return (
            <label
              key={p.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "10px 16px",
                borderBottom: "1px solid var(--border)",
                cursor: "pointer",
                background: isSelected ? "var(--accent)11" : "transparent",
              }}
            >
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => toggle(p.id)}
                style={{ accentColor: "var(--accent)", cursor: "pointer" }}
              />
              <span style={{ fontWeight: isSelected ? 600 : 400, fontSize: 14 }}>{p.name}</span>
              <span style={{
                marginLeft: "auto",
                fontSize: 11,
                color: "var(--text-muted)",
                textTransform: "uppercase",
              }}>
                {p.priority}
              </span>
            </label>
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          onClick={applyFocus}
          disabled={isPending}
          style={{
            background: "var(--accent)",
            border: "none",
            borderRadius: 6,
            padding: "8px 20px",
            color: "#fff",
            fontSize: 14,
            fontWeight: 600,
            cursor: isPending ? "not-allowed" : "pointer",
            opacity: isPending ? 0.7 : 1,
          }}
        >
          {isPending ? "Saving…" : "Apply focus"}
        </button>
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          {selected.size}/3 selected
        </span>
        {saved && <span style={{ fontSize: 13, color: "#10b981" }}>Saved</span>}
      </div>
    </div>
  );
}
