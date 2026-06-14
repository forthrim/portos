import { describe, expect, it } from "vitest";
import { groupCommits } from "@/lib/narrative";
import type { ActivityItem } from "@/lib/github";

function commit(
  partial: Partial<ActivityItem> & { id: string; title: string; date: string },
): ActivityItem {
  return {
    type: "commit",
    body: partial.body ?? partial.title,
    author: partial.author ?? "alice",
    url: null,
    ...partial,
  };
}

describe("groupCommits day", () => {
  it("groups by ISO day, newest first", () => {
    const commits = [
      commit({ id: "a", title: "newer", date: "2026-05-08T10:00:00Z" }),
      commit({ id: "b", title: "older", date: "2026-05-07T10:00:00Z" }),
      commit({ id: "c", title: "newer-2", date: "2026-05-08T15:00:00Z" }),
    ];
    const groups = groupCommits(commits, [], "day");
    expect(groups.map((g) => g.label)).toEqual(["2026-05-08", "2026-05-07"]);
    expect(groups[0].commits).toHaveLength(2);
  });

  it("collapses noise commits in summary", () => {
    const groups = groupCommits(
      [
        commit({ id: "1", title: "Add new feature X", date: "2026-05-08T10:00:00Z" }),
        commit({ id: "2", title: "fix typo", date: "2026-05-08T10:00:00Z" }),
        commit({ id: "3", title: "wip", date: "2026-05-08T10:00:00Z" }),
      ],
      [],
      "day",
    );
    expect(groups[0].summary).toContain("Add new feature X");
    expect(groups[0].summary).toContain("...and 2 minor fixes");
  });
});

describe("groupCommits author", () => {
  it("groups by author, busiest first", () => {
    const commits = [
      commit({ id: "1", title: "a1", date: "2026-05-08T10:00:00Z", author: "alice" }),
      commit({ id: "2", title: "b1", date: "2026-05-08T10:00:00Z", author: "bob" }),
      commit({ id: "3", title: "a2", date: "2026-05-08T10:00:00Z", author: "alice" }),
      commit({ id: "4", title: "a3", date: "2026-05-08T10:00:00Z", author: "alice" }),
    ];
    const groups = groupCommits(commits, [], "author");
    expect(groups[0].label).toBe("alice");
    expect(groups[0].commits).toHaveLength(3);
    expect(groups[1].label).toBe("bob");
  });
});

describe("groupCommits pr", () => {
  it("groups commits referencing PR numbers", () => {
    const commits = [
      commit({ id: "1", title: "feat (#42): one", body: "Refs #42", date: "2026-05-08T10:00:00Z" }),
      commit({ id: "2", title: "feat (#42): two", body: "Refs #42", date: "2026-05-08T10:00:00Z" }),
      commit({ id: "3", title: "unrelated", date: "2026-05-08T10:00:00Z" }),
    ];
    const prs: ActivityItem[] = [
      { id: "pr-42", number: 42, type: "pr", title: "Big feature", body: "", author: "alice", date: null, url: null },
    ];
    const groups = groupCommits(commits, prs, "pr");
    expect(groups[0].label).toBe("PR #42: Big feature");
    expect(groups[0].commits).toHaveLength(2);
    expect(groups[1].label).toBe("Other changes");
    expect(groups[1].commits).toHaveLength(1);
  });
});
