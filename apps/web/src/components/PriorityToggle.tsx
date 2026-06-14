"use client";

import { useTransition } from "react";
import type { ProjectPriority } from "@/types/api";
import { useRouter } from "next/navigation";

const PRIORITIES: ProjectPriority[] = ["focus", "active", "frozen", "archive"];

const PRIORITY_COLORS: Record<ProjectPriority, string> = {
  focus: "var(--focus-color)",
  active: "var(--active-color)",
  frozen: "var(--frozen-color)",
  archive: "var(--archive-color)",
};

interface Props {
  projectId: string;
  priority: ProjectPriority;
}

export function PriorityToggle({ projectId, priority }: Props) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const currentIdx = PRIORITIES.indexOf(priority);
  const nextPriority = PRIORITIES[(currentIdx + 1) % PRIORITIES.length];

  function handleClick() {
    startTransition(async () => {
      await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priority: nextPriority }),
      });
      router.refresh();
    });
  }

  return (
    <button
      onClick={handleClick}
      disabled={isPending}
      title={`Priority: ${priority} → click to set ${nextPriority}`}
      style={{
        background: PRIORITY_COLORS[priority] + "22",
        color: PRIORITY_COLORS[priority],
        border: `1px solid ${PRIORITY_COLORS[priority]}44`,
        borderRadius: 4,
        padding: "2px 8px",
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        cursor: isPending ? "not-allowed" : "pointer",
        opacity: isPending ? 0.6 : 1,
      }}
    >
      {priority}
    </button>
  );
}
