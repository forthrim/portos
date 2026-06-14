"use client";

import { useState, useTransition } from "react";
import type { Project } from "@/types/api";
import { StateBadge } from "./StateBadge";
import { DaysSinceCommit } from "./DaysSinceCommit";
import { useRouter } from "next/navigation";

export function DecideCard({ project }: { project: Project }) {
  const [reason, setReason] = useState("");
  const [decided, setDecided] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  async function decide(choice: "ship" | "freeze" | "kill") {
    startTransition(async () => {
      await fetch(`/api/decisions/${project.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice, reason: reason || null }),
      });
      setDecided(true);
      router.refresh();
    });
  }

  if (decided) {
    return (
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 20,
        opacity: 0.5,
        textAlign: "center",
        color: "var(--text-muted)",
        fontSize: 14,
      }}>
        Decision logged for {project.name}
      </div>
    );
  }

  return (
    <div style={{
      background: "var(--bg-card)",
      border: "1px solid var(--border)",
      borderRadius: 12,
      padding: 20,
      display: "flex",
      flexDirection: "column",
      gap: 14,
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, justifyContent: "space-between" }}>
        <div>
          <h3 style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700 }}>{project.name}</h3>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 13 }}>{project.description}</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-end", flexShrink: 0 }}>
          <StateBadge state={project.state} />
          <DaysSinceCommit lastCommit={project.last_commit} />
        </div>
      </div>

      <input
        type="text"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason (optional)"
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border)",
          borderRadius: 6,
          padding: "7px 10px",
          color: "var(--text)",
          fontSize: 13,
          outline: "none",
          fontFamily: "inherit",
        }}
      />

      <div style={{ display: "flex", gap: 8 }}>
        {(["ship", "freeze", "kill"] as const).map((choice) => {
          const colors = {
            ship: { bg: "#10b98122", color: "#10b981", border: "#10b98144" },
            freeze: { bg: "#f59e0b22", color: "#f59e0b", border: "#f59e0b44" },
            kill: { bg: "#ef444422", color: "#ef4444", border: "#ef444444" },
          };
          const c = colors[choice];
          return (
            <button
              key={choice}
              onClick={() => decide(choice)}
              disabled={isPending}
              style={{
                flex: 1,
                background: c.bg,
                color: c.color,
                border: `1px solid ${c.border}`,
                borderRadius: 8,
                padding: "8px 0",
                fontSize: 13,
                fontWeight: 700,
                textTransform: "capitalize",
                cursor: isPending ? "not-allowed" : "pointer",
                opacity: isPending ? 0.6 : 1,
                letterSpacing: "0.02em",
              }}
            >
              {choice === "ship" ? "Ship" : choice === "freeze" ? "Freeze" : "Kill"}
            </button>
          );
        })}
      </div>
    </div>
  );
}
