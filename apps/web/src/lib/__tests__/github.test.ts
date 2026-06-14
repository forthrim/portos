import { describe, expect, it } from "vitest";
import { parseRemote, parseSince, truncatePatch } from "@/lib/github";

describe("parseRemote", () => {
  it("parses https remote", () => {
    expect(parseRemote("https://github.com/foo/bar")).toEqual(["foo", "bar"]);
  });
  it("parses ssh remote with .git", () => {
    expect(parseRemote("git@github.com:foo/bar.git")).toEqual(["foo", "bar"]);
  });
  it("parses https with trailing .git", () => {
    expect(parseRemote("https://github.com/foo/bar.git")).toEqual(["foo", "bar"]);
  });
  it("returns null for non-github", () => {
    expect(parseRemote("https://gitlab.com/foo/bar")).toBeNull();
  });
  it("returns null for null/empty", () => {
    expect(parseRemote(null)).toBeNull();
    expect(parseRemote(undefined)).toBeNull();
    expect(parseRemote("")).toBeNull();
  });
});

describe("parseSince", () => {
  it("returns 7d ago for empty", () => {
    const d = parseSince(undefined);
    const diff = Date.now() - d.getTime();
    expect(diff).toBeGreaterThan(6.5 * 24 * 3600 * 1000);
    expect(diff).toBeLessThan(7.5 * 24 * 3600 * 1000);
  });
  it("parses '14d'", () => {
    const d = parseSince("14d");
    const diff = Date.now() - d.getTime();
    expect(diff).toBeGreaterThan(13.5 * 24 * 3600 * 1000);
    expect(diff).toBeLessThan(14.5 * 24 * 3600 * 1000);
  });
  it("parses '2w' as 14 days", () => {
    const d = parseSince("2w");
    const diff = Date.now() - d.getTime();
    expect(diff).toBeGreaterThan(13.5 * 24 * 3600 * 1000);
    expect(diff).toBeLessThan(14.5 * 24 * 3600 * 1000);
  });
  it("parses '1m' as 30 days", () => {
    const d = parseSince("1m");
    const diff = Date.now() - d.getTime();
    expect(diff).toBeGreaterThan(29.5 * 24 * 3600 * 1000);
    expect(diff).toBeLessThan(30.5 * 24 * 3600 * 1000);
  });
  it("parses ISO date", () => {
    const d = parseSince("2026-01-01T00:00:00Z");
    expect(d.toISOString().slice(0, 10)).toBe("2026-01-01");
  });
});

describe("truncatePatch", () => {
  it("returns null for null", () => {
    expect(truncatePatch(null)).toBeNull();
    expect(truncatePatch(undefined)).toBeNull();
  });
  it("passes through short patches", () => {
    expect(truncatePatch("short")).toBe("short");
  });
  it("truncates long patches with marker", () => {
    const long = "x".repeat(2001);
    const out = truncatePatch(long);
    expect(out).toMatch(/\[truncated\]$/);
    expect(out!.length).toBeLessThanOrEqual(2001 + "\n[truncated]".length);
  });
});
