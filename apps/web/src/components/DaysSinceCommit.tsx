export function DaysSinceCommit({ lastCommit }: { lastCommit: string | null }) {
  if (!lastCommit) {
    return <span style={{ color: "var(--text-muted)", fontSize: 12 }}>no commits</span>;
  }

  const days = Math.floor((Date.now() - new Date(lastCommit).getTime()) / 86400000);

  const color =
    days < 7 ? "#10b981" :
    days < 30 ? "#6366f1" :
    days < 90 ? "#f59e0b" :
    "#ef4444";

  return (
    <span style={{ color, fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
      {days}d ago
    </span>
  );
}
