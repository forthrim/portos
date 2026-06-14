"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import type { Project } from "@/types/api";

interface Props {
  project: Project;
  onClose: () => void;
}

export function ProjectEditPanel({ project, onClose }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const [fields, setFields] = useState({
    name: project.name,
    description: project.description,
    git_remote: project.git_remote ?? "",
    stack: project.stack.join(", "),
    notes: project.notes ?? "",
    target_users: project.target_users ?? "",
    value_prop: project.value_prop ?? "",
    key_metric: project.key_metric ?? "",
    metric_current: project.metric_current ?? "",
    metric_target: project.metric_target ?? "",
    scan_query: project.scan_query ?? "",
    blocked_by: project.blocked_by ?? "",
    mrr: project.mrr != null ? String(project.mrr) : "",
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enriching, setEnriching] = useState(false);

  async function enrichDescription() {
    setEnriching(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/enrich/description`, { method: "POST" });
      if (!res.ok) { setError("Enrichment failed"); return; }
      const updated = await res.json();
      setFields((f) => ({ ...f, description: updated.description }));
    } finally {
      setEnriching(false);
    }
  }

  async function enrichProductContext() {
    setEnriching(true);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/enrich/product-context`, { method: "POST" });
      if (!res.ok) { setError("Enrichment failed"); return; }
      const updated = await res.json();
      setFields((f) => ({
        ...f,
        target_users: updated.target_users ?? f.target_users,
        value_prop: updated.value_prop ?? f.value_prop,
        key_metric: updated.key_metric ?? f.key_metric,
        metric_target: updated.metric_target ?? f.metric_target,
      }));
    } finally {
      setEnriching(false);
    }
  }

  async function deleteProject() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok) { setError("Delete failed"); return; }
      // Navigate away from project detail if on it, otherwise refresh
      if (pathname.startsWith("/projects/")) {
        router.push("/portfolio");
      } else {
        startTransition(() => { router.refresh(); });
        onClose();
      }
    } finally {
      setDeleting(false);
    }
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const mrrRaw = fields.mrr.trim();
      const body: Record<string, unknown> = {
        name: fields.name.trim() || undefined,
        description: fields.description.trim(),
        git_remote: fields.git_remote.trim() || null,
        stack: fields.stack.split(",").map((s) => s.trim()).filter(Boolean),
        notes: fields.notes.trim() || null,
        target_users: fields.target_users.trim() || null,
        value_prop: fields.value_prop.trim() || null,
        key_metric: fields.key_metric.trim() || null,
        metric_current: fields.metric_current.trim() || null,
        metric_target: fields.metric_target.trim() || null,
        scan_query: fields.scan_query.trim() || null,
        blocked_by: fields.blocked_by.trim() || null,
        mrr: mrrRaw ? parseInt(mrrRaw, 10) : null,
      };
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError("Save failed");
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

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0,0,0,0.5)",
      zIndex: 50,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: 12,
        padding: 24,
        width: "100%",
        maxWidth: 520,
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Edit project</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", fontSize: 18, lineHeight: 1 }}>×</button>
        </div>

        <div>
          <div style={labelStyle}>Name</div>
          <input style={inputStyle} value={fields.name} onChange={(e) => setFields((f) => ({ ...f, name: e.target.value }))} />
        </div>

        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
            <div style={labelStyle}>Description</div>
            <button
              onClick={enrichDescription}
              disabled={enriching}
              style={{ background: "none", border: "none", fontSize: 11, color: "var(--accent)", cursor: enriching ? "not-allowed" : "pointer", padding: 0, opacity: enriching ? 0.5 : 1 }}
            >
              {enriching ? "Improving…" : "Improve ✦"}
            </button>
          </div>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 60 }}
            value={fields.description}
            onChange={(e) => setFields((f) => ({ ...f, description: e.target.value }))}
          />
        </div>

        <div>
          <div style={labelStyle}>Git remote</div>
          <input
            style={inputStyle}
            value={fields.git_remote}
            placeholder="https://github.com/owner/repo"
            onChange={(e) => setFields((f) => ({ ...f, git_remote: e.target.value }))}
          />
        </div>

        <div>
          <div style={labelStyle}>Stack (comma-separated)</div>
          <input
            style={inputStyle}
            value={fields.stack}
            placeholder="Next.js, FastAPI, PostgreSQL"
            onChange={(e) => setFields((f) => ({ ...f, stack: e.target.value }))}
          />
        </div>

        <div>
          <div style={labelStyle}>Notes</div>
          <textarea
            style={{ ...inputStyle, resize: "vertical", minHeight: 60 }}
            value={fields.notes}
            onChange={(e) => setFields((f) => ({ ...f, notes: e.target.value }))}
          />
        </div>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={labelStyle}>Product context</div>
            <button
              onClick={enrichProductContext}
              disabled={enriching}
              style={{ background: "none", border: "none", fontSize: 11, color: "var(--accent)", cursor: enriching ? "not-allowed" : "pointer", padding: 0, opacity: enriching ? 0.5 : 1 }}
            >
              {enriching ? "Generating…" : "Generate ✦"}
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div>
              <div style={labelStyle}>Target users</div>
              <input
                style={inputStyle}
                value={fields.target_users}
                placeholder="Who is this for?"
                onChange={(e) => setFields((f) => ({ ...f, target_users: e.target.value }))}
              />
            </div>
            <div>
              <div style={labelStyle}>Value prop</div>
              <input
                style={inputStyle}
                value={fields.value_prop}
                placeholder="Why do they use/pay for it?"
                onChange={(e) => setFields((f) => ({ ...f, value_prop: e.target.value }))}
              />
            </div>
            <div>
              <div style={labelStyle}>Key metric</div>
              <input
                style={inputStyle}
                value={fields.key_metric}
                placeholder="The single number that matters"
                onChange={(e) => setFields((f) => ({ ...f, key_metric: e.target.value }))}
              />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div>
                <div style={labelStyle}>Current value</div>
                <input
                  style={inputStyle}
                  value={fields.metric_current}
                  placeholder="e.g. 0"
                  onChange={(e) => setFields((f) => ({ ...f, metric_current: e.target.value }))}
                />
              </div>
              <div>
                <div style={labelStyle}>Target value + horizon</div>
                <input
                  style={inputStyle}
                  value={fields.metric_target}
                  placeholder="e.g. 100 by 2026-06-01"
                  onChange={(e) => setFields((f) => ({ ...f, metric_target: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <div style={labelStyle}>Competitive scan query</div>
              <input
                style={inputStyle}
                value={fields.scan_query}
                placeholder="Auto-derived from name + value prop if empty"
                onChange={(e) => setFields((f) => ({ ...f, scan_query: e.target.value }))}
              />
            </div>
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ ...labelStyle, marginBottom: 0 }}>Operations</div>
          <div>
            <div style={labelStyle}>Blocked by</div>
            <input
              style={inputStyle}
              value={fields.blocked_by}
              placeholder="What's stopping progress? (e.g. waiting for Stripe Japan approval)"
              onChange={(e) => setFields((f) => ({ ...f, blocked_by: e.target.value }))}
            />
          </div>
          <div>
            <div style={labelStyle}>MRR (¥, monthly)</div>
            <input
              style={inputStyle}
              type="number"
              value={fields.mrr}
              placeholder="e.g. 45000"
              onChange={(e) => setFields((f) => ({ ...f, mrr: e.target.value }))}
            />
          </div>
        </div>

        {error && <p style={{ margin: 0, color: "#ef4444", fontSize: 13 }}>{error}</p>}

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {confirmDelete ? (
            <>
              <span style={{ fontSize: 12, color: "#ef4444", flex: 1 }}>Delete permanently?</span>
              <button
                onClick={() => setConfirmDelete(false)}
                style={{ background: "none", border: "1px solid var(--border)", borderRadius: 6, padding: "5px 12px", fontSize: 12, color: "var(--text-muted)", cursor: "pointer" }}
              >No</button>
              <button
                onClick={deleteProject}
                disabled={deleting}
                style={{ background: "#ef4444", border: "none", borderRadius: 6, padding: "5px 12px", fontSize: 12, fontWeight: 600, color: "#fff", cursor: "pointer" }}
              >{deleting ? "Deleting…" : "Yes, delete"}</button>
            </>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              style={{ background: "none", border: "none", padding: 0, fontSize: 12, color: "#ef4444", cursor: "pointer", opacity: 0.7 }}
            >Delete project</button>
          )}
          <div style={{ flex: 1 }} />
          <button
            onClick={onClose}
            style={{ background: "none", border: "1px solid var(--border)", borderRadius: 6, padding: "7px 16px", fontSize: 13, color: "var(--text-muted)", cursor: "pointer" }}
          >Cancel</button>
          <button
            onClick={save}
            disabled={saving}
            style={{ background: "var(--accent)", border: "none", borderRadius: 6, padding: "7px 16px", fontSize: 13, fontWeight: 600, color: "#fff", cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}
          >{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}
