"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/focus", label: "Focus" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/decide", label: "Decide" },
  { href: "/review", label: "Review" },
  { href: "/drafts", label: "Drafts" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/login") return <>{children}</>;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <nav style={{
        display: "flex",
        alignItems: "center",
        gap: 0,
        padding: "0 24px",
        height: 52,
        borderBottom: "1px solid var(--border)",
        background: "var(--bg-card)",
        position: "sticky",
        top: 0,
        zIndex: 10,
      }}>
        <span style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.02em", marginRight: 32, color: "var(--text)" }}>
          PortOS
        </span>
        {NAV.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            style={{
              padding: "0 16px",
              height: 52,
              display: "flex",
              alignItems: "center",
              fontSize: 14,
              fontWeight: pathname.startsWith(href) ? 600 : 400,
              color: pathname.startsWith(href) ? "var(--text)" : "var(--text-muted)",
              borderBottom: pathname.startsWith(href) ? "2px solid var(--accent)" : "2px solid transparent",
            }}
          >
            {label}
          </Link>
        ))}
        <div style={{ flex: 1 }} />
        <form action="/api/auth/logout" method="POST">
          <button
            type="submit"
            style={{
              background: "none",
              border: "1px solid var(--border)",
              borderRadius: 6,
              padding: "5px 12px",
              fontSize: 13,
              color: "var(--text-muted)",
              cursor: "pointer",
            }}
          >
            Sign out
          </button>
        </form>
      </nav>
      <main style={{ flex: 1, padding: "24px" }}>
        {children}
      </main>
    </div>
  );
}
