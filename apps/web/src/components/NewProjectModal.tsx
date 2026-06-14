"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ProjectCategory, ProjectState, ProjectPriority } from "@/types/api";

interface Props {
  onClose: () => void;
}

const CATEGORIES: ProjectCategory[] = [
  "consumer-saas", "dev-tool-saas", "agent", "mcp", "local", "experiment", "archive",
];
const STATES: ProjectState[] = [
  "shipped", "production-ready", "beta", "early", "scaffold", "experiment", "archive",
];
const PRIORITIES: ProjectPriority[] = ["focus", "active", "frozen", "archive"];

export function NewProjectModal({ onClose }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [fields, setFields] = useState({
    id: "",
    name: "",
    description: "",
    category: "experiment" as ProjectCategory,
    tier: 3,
    state: "scaffold" as ProjectState,
    priority: "active" as ProjectPriority,
    git_remote: "",
    stack: "",
    next_action: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof fields>(key: K, value: (typeof fields)[K]) {
    setFields((f) => ({ ...f, [key]: value }));
  }

  // Auto-generate slug from name
  function handleNameChange(name: string) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setFields((f) => ({ ...f, name, id: f.id || slug }));
  }

  async function save() {
    if (!fields.id.trim() || !fields.name.trim()) {
      setError("ID and name are required");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body = {
        id: fields.id.trim(),
        name: fields.name.trim(),
        description: fields.description.trim(),
        category: fields.category,
        tier: fields.tier,
        state: fields.state,
        priority: fields.priority,
        git_remote: fields.git_remote.trim() || null,
        stack: fields.stack.split(",").map((s) => s.trim()).filter(Boolean),
        next_action: fields.next_action.trim() || null,
      };
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.detail ?? "Failed to create project");
        return;
      }
      startTransition(() => { router.refresh(); });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const labelStyle: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    marginBottom: 4,
  };
  const inputStyle: React.CSSProperties = {
    width: "100%",
    background: "var(--bg-elevated)",
    border: "1px solid var(--border)",
    borderRadius: 6,
    padding: "7px 10px",
    color: "var(--text)",
    fontSize: 13,
    fontFamily: "inherit",
    boxSizing: "border-box",
  };
  const selectStyle: React.CSSProperties = { ...inputStyle, cursor: "pointer" };
  const rowStyle: React.CSSProperties = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 };

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 24,
        width: "100%",
        maxWidth: 560,
        maxHeight: "90vh",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: 14,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>New project</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: 18, lineHeight: 1 }}>×</button>
        </div>

        <div style={rowStyle}>
          <div>
            <div style={labelStyle}>Name</div>
            <input
              style={inputStyle}
              value={fields.name}
              placeholder="My Project"
              onChange={(e) => handleNameChange(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <div style={labelStyle}>ID (slug)</div>
            <input
              style={inputStyle}
              value={fields.id}
              placeholder="my-project"
              onChange={(e) => set("id", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            />
          </div>
        </div>

        <div>
          <div style={labelStyle}>Description</div>
          <input
            style={inputStyle}
            value={fields.description}
            placeholder="One-liner"
            onChange={(e) => set("description", e.target.value)}
          />
        </div>

        <div style={rowStyle}>
          <div>
            <div style={labelStyle}>Category</div>
            <select style={selectStyle} value={fields.category} onChange={(e) => set("category", e.target.value as ProjectCategory)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <div style={labelStyle}>Tier</div>
            <select style={selectStyle} value={fields.tier} onChange={(e) => set("tier", Number(e.target.value))}>
              <option value={1}>1 — Shipped products</option>
              <option value={2}>2 — Near-ship</option>
              <option value={3}>3 — Tools & personal</option>
              <option value={4}>4 — Experiments</option>
            </select>
          </div>
        </div>

        <div style={rowStyle}>
          <div>
            <div style={labelStyle}>State</div>
            <select style={selectStyle} value={fields.state} onChange={(e) => set("state", e.target.value as ProjectState)}>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <div style={labelStyle}>Priority</div>
            <select style={selectStyle} value={fields.priority} onChange={(e) => set("priority", e.target.value as ProjectPriority)}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        </div>

        <div>
          <div style={labelStyle}>Git remote</div>
          <input
            style={inputStyle}
            value={fields.git_remote}
            placeholder="https://github.com/owner/repo"
            onChange={(e) => set("git_remote", e.target.value)}
          />
        </div>

        <div>
          <div style={labelStyle}>Stack (comma-separated)</div>
          <input
            style={inputStyle}
            value={fields.stack}
            placeholder="Next.js, FastAPI, PostgreSQL"
            onChange={(e) => set("stack", e.target.value)}
          />
        </div>

        <div>
          <div style={labelStyle}>Next action</div>
          <input
            style={inputStyle}
            value={fields.next_action}
            placeholder="What to work on first"
            onChange={(e) => set("next_action", e.target.value)}
          />
        </div>

        {error && <p style={{ margin: 0, color: "#ef4444", fontSize: 13 }}>{error}</p>}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{ background: "none", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 16px", fontSize: 13, color: "var(--text-muted)", cursor: "pointer" }}
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={saving}
            style={{ background: "var(--accent)", border: "none", borderRadius: 6, padding: "7px 16px", fontSize: 13, fontWeight: 600, color: "#fff", cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
          >
            {saving ? "Creating…" : "Create project"}
          </button>
        </div>
      </div>
    </div>
  );
}
