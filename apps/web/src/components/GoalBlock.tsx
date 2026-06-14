"use client";

import { useOptimistic, useTransition, useState } from "react";
import { useRouter } from "next/navigation";
import type { Goal, Milestone } from "@/types/api";

interface Props {
  projectId: string;
  initialGoal: Goal | null;
  initialMilestones: Milestone[];
}

export function GoalBlock({ projectId, initialGoal, initialMilestones }: Props) {
  const router = useRouter();
  const [goal, setGoal] = useState(initialGoal);
  const [milestones, setMilestones] = useState(initialMilestones);
  const [optimisticMilestones, updateOptimistic] = useOptimistic(milestones);
  const [, startTransition] = useTransition();
  const [addingGoal, setAddingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [addingMilestone, setAddingMilestone] = useState(false);
  const [milestoneInput, setMilestoneInput] = useState("");
  const [achieving, setAchieving] = useState(false);

  async function toggleMilestone(m: Milestone) {
    startTransition(async () => {
      updateOptimistic((prev) =>
        prev.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x))
      );
      try {
        const res = await fetch(`/api/milestones/${m.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ done: !m.done }),
        });
        if (res.ok) {
          const updated: Milestone = await res.json();
          setMilestones((prev) => prev.map((x) => (x.id === m.id ? updated : x)));
        }
      } catch {
        // Revert handled by optimistic reset
      }
    });
  }

  async function submitGoal() {
    const title = goalInput.trim();
    if (!title) return;
    try {
      const res = await fetch(`/api/goals/${projectId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (res.ok) {
        const created: Goal = await res.json();
        setGoal(created);
        setAddingGoal(false);
        setGoalInput("");
        router.refresh();
      }
    } catch {
      // ignore
    }
  }

  async function markAchieved() {
    if (!goal) return;
    setAchieving(true);
    try {
      const res = await fetch(`/api/goals/${goal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "achieved" }),
      });
      if (res.ok) {
        const updated: Goal = await res.json();
        setGoal(updated);
        router.refresh();
      }
    } finally {
      setAchieving(false);
    }
  }

  async function submitMilestone() {
    if (!goal) return;
    const title = milestoneInput.trim();
    if (!title) return;
    try {
      const res = await fetch(`/api/goals/${goal.id}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (res.ok) {
        const created: Milestone = await res.json();
        setMilestones((prev) => [...prev, created]);
        setAddingMilestone(false);
        setMilestoneInput("");
      }
    } catch {
      // ignore
    }
  }

  const muted = "var(--text-muted)";

  if (!goal) {
    return (
      <div>
        {addingGoal ? (
          <div style={{ display: "flex", gap: 6 }}>
            <input
              autoFocus
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              placeholder="What does done look like?"
              style={{
                flex: 1,
                background: "var(--bg-elevated)",
                border: "1px solid var(--accent)",
                borderRadius: 6,
                padding: "6px 10px",
                color: "var(--text)",
                fontSize: 13,
                fontFamily: "inherit",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitGoal();
                if (e.key === "Escape") setAddingGoal(false);
              }}
            />
            <button
              onClick={submitGoal}
              style={{
                background: "var(--accent)",
                border: "none",
                borderRadius: 6,
                padding: "6px 12px",
                color: "#fff",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Add
            </button>
          </div>
        ) : (
          <button
            onClick={() => setAddingGoal(true)}
            style={{
              background: "none",
              border: "1px dashed var(--border)",
              borderRadius: 6,
              padding: "5px 10px",
              color: muted,
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            + Add goal
          </button>
        )}
      </div>
    );
  }

  const isAchieved = goal.status === "achieved";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <div style={{ fontSize: 13, fontStyle: "italic", color: isAchieved ? "var(--accent)" : muted, flex: 1, textDecoration: isAchieved ? "line-through" : "none" }}>
          {isAchieved && <span style={{ marginRight: 6 }}>✓</span>}{goal.title}
        </div>
        {!isAchieved && (
          <button
            onClick={markAchieved}
            disabled={achieving}
            title="Mark goal achieved"
            style={{ background: "none", border: "1px solid var(--border)", borderRadius: 4, padding: "2px 7px", fontSize: 11, color: muted, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0 }}
          >{achieving ? "…" : "✓ done"}</button>
        )}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {optimisticMilestones.map((m) => (
          <label
            key={m.id}
            style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}
          >
            <input
              type="checkbox"
              checked={m.done}
              onChange={() => toggleMilestone(m)}
              style={{ accentColor: "var(--accent)", cursor: "pointer" }}
            />
            <span style={{ color: m.done ? muted : "var(--text)", textDecoration: m.done ? "line-through" : "none" }}>
              {m.title}
            </span>
          </label>
        ))}
        {addingMilestone ? (
          <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
            <input
              autoFocus
              value={milestoneInput}
              onChange={(e) => setMilestoneInput(e.target.value)}
              placeholder="Milestone title"
              style={{
                flex: 1,
                background: "var(--bg-elevated)",
                border: "1px solid var(--accent)",
                borderRadius: 6,
                padding: "5px 8px",
                color: "var(--text)",
                fontSize: 12,
                fontFamily: "inherit",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitMilestone();
                if (e.key === "Escape") setAddingMilestone(false);
              }}
            />
            <button
              onClick={submitMilestone}
              style={{
                background: "var(--accent)",
                border: "none",
                borderRadius: 6,
                padding: "5px 10px",
                color: "#fff",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              Add
            </button>
          </div>
        ) : (
          <button
            onClick={() => setAddingMilestone(true)}
            style={{
              background: "none",
              border: "none",
              padding: "2px 0",
              color: muted,
              fontSize: 12,
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            + milestone
          </button>
        )}
      </div>
    </div>
  );
}
