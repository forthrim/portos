"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function ScanAllButton() {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setScanning(true);
    setError(null);
    try {
      const res = await fetch("/api/intelligence/scan-all", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.detail ?? "Scan failed");
        return;
      }
      startTransition(() => { router.refresh(); });
    } finally {
      setScanning(false);
    }
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <button
        onClick={handleClick}
        disabled={scanning}
        style={{
          background: "var(--bg-elevated)",
          border: "1px solid var(--border)",
          borderRadius: 6,
          padding: "5px 14px",
          fontSize: 12,
          fontWeight: 500,
          color: scanning ? "var(--text-muted)" : "var(--text)",
          cursor: scanning ? "not-allowed" : "pointer",
          opacity: scanning ? 0.7 : 1,
        }}
      >
        {scanning ? "Scanning all…" : "Scan all focus"}
      </button>
      {error && <span style={{ fontSize: 12, color: "#ef4444" }}>{error}</span>}
    </div>
  );
}
