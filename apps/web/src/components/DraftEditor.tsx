"use client";

import { useEffect, useState } from "react";
import {
  generateXThreadAction,
  markXReadyAction,
  publishBlogAction,
  updateDraftAction,
  updateXThreadAction,
} from "@/app/drafts/actions";

type DraftState = "draft" | "ready" | "published";

interface DraftDTO {
  id: number;
  slug: string;
  title: string;
  body: string;
  description: string;
  tags: string[];
  state: DraftState;
}

interface XPostDTO {
  id: number;
  draft_id: number;
  tweets: unknown;
  state: string;
}

export function DraftEditor({
  initialDraft,
  initialXPost,
}: {
  initialDraft: DraftDTO;
  initialXPost: XPostDTO | null;
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [xPost, setXPost] = useState(initialXPost);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [activeTab, setActiveTab] = useState<"body" | "xthread">("body");
  const [publishResult, setPublishResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function save(patch: Partial<DraftDTO>) {
    setSaving(true);
    try {
      const updated = await updateDraftAction(draft.id, patch);
      setDraft({ ...draft, ...patch, ...{
        title: updated.title,
        body: updated.body,
        description: updated.description,
        tags: updated.tags,
        state: updated.state,
      } });
      setSavedAt(new Date());
    } finally {
      setSaving(false);
    }
  }

  // Debounced auto-save for body changes
  useEffect(() => {
    if (draft.body === initialDraft.body) return;
    const timer = setTimeout(() => {
      save({ body: draft.body });
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.body]);

  async function handleGenerateThread() {
    const post = await generateXThreadAction(draft.id);
    setXPost({
      id: post.id,
      draft_id: post.draft_id,
      tweets: post.tweets,
      state: post.state,
    });
    setActiveTab("xthread");
  }

  async function handleTweetChange(index: number, value: string) {
    if (!xPost) return;
    const tweets = (xPost.tweets as string[]).slice();
    tweets[index] = value;
    setXPost({ ...xPost, tweets });
    await updateXThreadAction(xPost.id, tweets);
  }

  async function handleMarkReady() {
    const formatted = await markXReadyAction(draft.id);
    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handlePublish() {
    try {
      const result = await publishBlogAction(draft.id);
      setPublishResult(`Published: ${result.url}`);
      setDraft({ ...draft, state: "published" });
    } catch (err) {
      setPublishResult(`Error: ${err instanceof Error ? err.message : "Unknown"}`);
    }
  }

  const tweets = (xPost?.tweets ?? []) as string[];

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ marginBottom: 8 }}>
        <a href="/drafts" style={{ fontSize: 13, color: "var(--text-muted)", textDecoration: "none" }}>
          ← Drafts
        </a>
      </div>

      {/* Top bar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          onBlur={() => save({ title: draft.title })}
          style={{
            flex: 1,
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 14px",
            fontSize: 18,
            fontWeight: 600,
            color: "var(--text)",
          }}
        />
        <select
          value={draft.state}
          onChange={(e) => save({ state: e.target.value as DraftState })}
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: "10px 12px",
            fontSize: 14,
            color: "var(--text)",
          }}
        >
          <option value="draft">Draft</option>
          <option value="ready">Ready</option>
          <option value="published">Published</option>
        </select>
        <span style={{ fontSize: 12, color: "var(--text-muted)", minWidth: 120, textAlign: "right" }}>
          {saving ? "Saving…" : savedAt ? `Saved ${savedAt.toLocaleTimeString()}` : ""}
        </span>
      </div>

      <input
        placeholder="Description"
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        onBlur={() => save({ description: draft.description })}
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          padding: "8px 12px",
          fontSize: 13,
          color: "var(--text)",
        }}
      />

      <input
        placeholder="Tags (comma-separated)"
        value={draft.tags.join(", ")}
        onChange={(e) =>
          setDraft({
            ...draft,
            tags: e.target.value.split(",").map((t) => t.trim()).filter(Boolean),
          })
        }
        onBlur={() => save({ tags: draft.tags })}
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          padding: "8px 12px",
          fontSize: 13,
          color: "var(--text)",
        }}
      />

      {/* Tab switcher */}
      <div style={{ display: "flex", gap: 8 }}>
        {(["body", "xthread"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: "5px 14px",
              borderRadius: 6,
              fontSize: 13,
              fontWeight: 500,
              background: activeTab === tab ? "var(--accent)" : "var(--bg-elevated)",
              color: activeTab === tab ? "#fff" : "var(--text-muted)",
              border: "1px solid var(--border)",
              cursor: "pointer",
            }}
          >
            {tab === "body" ? "MDX" : `X Thread${tweets.length > 0 ? ` (${tweets.length})` : ""}`}
          </button>
        ))}
      </div>

      {/* Pane */}
      {activeTab === "body" ? (
        <div style={{ display: "flex", gap: 12, minHeight: 480 }}>
          <textarea
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            spellCheck={false}
            style={{
              flex: 1,
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: 16,
              fontFamily: "monospace",
              fontSize: 13,
              color: "var(--text)",
              resize: "vertical",
              minHeight: 480,
            }}
          />
          <pre
            style={{
              flex: 1,
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
              padding: 16,
              fontSize: 13,
              color: "var(--text-muted)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              overflowY: "auto",
              maxHeight: 600,
            }}
          >
            {draft.body || <span style={{ fontStyle: "italic" }}>No content yet</span>}
          </pre>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {tweets.length === 0 ? (
            <div
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 48,
                textAlign: "center",
              }}
            >
              <button
                onClick={handleGenerateThread}
                style={{
                  background: "var(--accent)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Generate from body
              </button>
            </div>
          ) : (
            tweets.map((tweet, i) => (
              <div
                key={i}
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginBottom: 6,
                  }}
                >
                  <span>{i + 1}/{tweets.length}</span>
                  <span style={{ color: tweet.length > 280 ? "#ef4444" : "var(--text-muted)" }}>
                    {tweet.length}/280
                  </span>
                </div>
                <textarea
                  value={tweet}
                  rows={Math.max(3, Math.ceil(tweet.length / 60))}
                  onChange={(e) => handleTweetChange(i, e.target.value)}
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "var(--text)",
                    fontSize: 13,
                    resize: "vertical",
                  }}
                />
              </div>
            ))
          )}
        </div>
      )}

      {/* Action bar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8 }}>
        {activeTab === "body" && (
          <>
            <button
              onClick={handleGenerateThread}
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text)",
                border: "1px solid var(--border)",
                borderRadius: 6,
                padding: "6px 12px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              {tweets.length > 0 ? "Regenerate thread" : "Generate X thread"}
            </button>
            {draft.state !== "published" && (
              <button
                onClick={handlePublish}
                style={{
                  background: "#10b981",
                  color: "#fff",
                  border: "none",
                  borderRadius: 6,
                  padding: "6px 14px",
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Publish to blog
              </button>
            )}
          </>
        )}
        {activeTab === "xthread" && tweets.length > 0 && (
          <button
            onClick={handleMarkReady}
            style={{
              background: "var(--accent)",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "6px 14px",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {copied ? "Copied!" : "Mark ready + copy thread"}
          </button>
        )}
        {publishResult && <span style={{ fontSize: 12, color: "#10b981" }}>{publishResult}</span>}
      </div>
    </div>
  );
}
