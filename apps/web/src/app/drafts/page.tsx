import Link from "next/link";
import { listDrafts } from "@/lib/services/drafts";
import { toApiDraft } from "@/lib/serialize";
import { createDraftAction } from "./actions";

const STATE_BG: Record<string, string> = {
  draft: "var(--bg-elevated)",
  ready: "#fbbf2422",
  published: "#10b98122",
};

const STATE_FG: Record<string, string> = {
  draft: "var(--text-muted)",
  ready: "#d97706",
  published: "#10b981",
};

const STATES = ["draft", "ready", "published"] as const;
type DraftState = (typeof STATES)[number];

interface Props {
  searchParams: Promise<{ state?: string; new?: string }>;
}

export default async function DraftsPage({ searchParams }: Props) {
  const { state, new: showNew } = await searchParams;
  const filter: DraftState | undefined = STATES.includes(state as DraftState)
    ? (state as DraftState)
    : undefined;

  const rows = (await listDrafts(filter)).map(toApiDraft);
  const counts = await listDrafts().then((all) => ({
    draft: all.filter((d) => d.state === "draft").length,
    ready: all.filter((d) => d.state === "ready").length,
    published: all.filter((d) => d.state === "published").length,
  }));

  return (
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ margin: "0 0 4px", fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Drafts
          </h1>
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
            {rows.length} {filter ?? "all"} draft{rows.length !== 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href="/drafts?new=1"
          style={{
            background: "var(--accent)",
            color: "#fff",
            padding: "6px 14px",
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          + New
        </Link>
      </div>

      {/* Filter tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <Link
          href="/drafts"
          style={{
            padding: "5px 12px",
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 500,
            background: !filter ? "var(--accent)" : "var(--bg-elevated)",
            color: !filter ? "#fff" : "var(--text-muted)",
            border: "1px solid var(--border)",
          }}
        >
          All
        </Link>
        {STATES.map((s) => (
          <Link
            key={s}
            href={`/drafts?state=${s}`}
            style={{
              padding: "5px 12px",
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 500,
              background: filter === s ? "var(--accent)" : "var(--bg-elevated)",
              color: filter === s ? "#fff" : "var(--text-muted)",
              border: "1px solid var(--border)",
              textTransform: "capitalize",
            }}
          >
            {s} ({counts[s]})
          </Link>
        ))}
      </div>

      {/* New draft form */}
      {showNew === "1" && (
        <form
          action={createDraftAction}
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 8,
            padding: 16,
            marginBottom: 16,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <input
            name="title"
            placeholder="Title"
            required
            autoFocus
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: "8px 12px",
              color: "var(--text)",
              fontSize: 14,
            }}
          />
          <input
            name="slug"
            placeholder="slug-here"
            required
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: "8px 12px",
              color: "var(--text)",
              fontSize: 14,
              fontFamily: "monospace",
            }}
          />
          <input
            name="description"
            placeholder="Description (optional)"
            style={{
              background: "var(--bg-elevated)",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: "8px 12px",
              color: "var(--text)",
              fontSize: 14,
            }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              style={{
                background: "var(--accent)",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                padding: "7px 14px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Create
            </button>
            <Link
              href="/drafts"
              style={{
                background: "var(--bg-elevated)",
                color: "var(--text-muted)",
                border: "1px solid var(--border)",
                borderRadius: 6,
                padding: "6px 12px",
                fontSize: 13,
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Cancel
            </Link>
          </div>
        </form>
      )}

      {/* Draft list */}
      {rows.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: 48,
            color: "var(--text-muted)",
            border: "1px dashed var(--border)",
            borderRadius: 12,
          }}
        >
          No drafts{filter ? ` in "${filter}"` : ""}.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {rows.map((draft) => (
            <Link
              key={draft.id}
              href={`/drafts/${draft.id}`}
              style={{
                background: "var(--bg-card)",
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 16,
                display: "flex",
                gap: 16,
                alignItems: "flex-start",
                textDecoration: "none",
                color: "inherit",
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 15, color: "var(--text)" }}>
                  {draft.title}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    fontFamily: "monospace",
                    marginTop: 2,
                  }}
                >
                  {draft.slug}
                </div>
                {draft.description && (
                  <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 6 }}>
                    {draft.description}
                  </div>
                )}
                {draft.tags.length > 0 && (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8 }}>
                    {draft.tags.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          background: "var(--bg-elevated)",
                          border: "1px solid var(--border)",
                          borderRadius: 4,
                          padding: "1px 6px",
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <span
                style={{
                  flexShrink: 0,
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  background: STATE_BG[draft.state],
                  color: STATE_FG[draft.state],
                  borderRadius: 4,
                  padding: "3px 8px",
                }}
              >
                {draft.state}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
