import { describe, expect, it } from "vitest";
import { formatThreadForPosting, splitIntoTweets } from "@/lib/services/x-thread";

describe("splitIntoTweets", () => {
  it("returns one tweet for short content", () => {
    expect(splitIntoTweets("Hello world.")).toEqual(["Hello world."]);
  });

  it("merges short paragraphs while under 280", () => {
    const text = "Para one.\n\nPara two.";
    const tweets = splitIntoTweets(text);
    expect(tweets).toHaveLength(1);
    expect(tweets[0]).toContain("Para one.");
    expect(tweets[0]).toContain("Para two.");
  });

  it("never produces a tweet longer than 280 chars", () => {
    const sentence = "This is a moderately long sentence that takes up some space. ";
    const text = sentence.repeat(20);
    const tweets = splitIntoTweets(text);
    for (const t of tweets) expect(t.length).toBeLessThanOrEqual(280);
  });

  it("splits a single >280 paragraph into multiple tweets", () => {
    const long =
      "First sentence here. Second sentence is also pretty long, take note. " +
      "Third sentence finishes the idea up. Fourth keeps it going. Fifth wraps the thing. ".repeat(
        4,
      );
    const tweets = splitIntoTweets(long);
    expect(tweets.length).toBeGreaterThan(1);
    for (const t of tweets) expect(t.length).toBeLessThanOrEqual(280);
  });

  it("keeps paragraph boundaries when possible", () => {
    const text = "Para one.\n\nPara two.\n\n" + "x".repeat(290);
    const tweets = splitIntoTweets(text);
    // long paragraph forces a split
    expect(tweets.length).toBeGreaterThanOrEqual(2);
  });
});

describe("formatThreadForPosting", () => {
  it("numbers each tweet n/total", () => {
    const formatted = formatThreadForPosting(["a", "b", "c"]);
    expect(formatted).toContain("1/3\n\na");
    expect(formatted).toContain("2/3\n\nb");
    expect(formatted).toContain("3/3\n\nc");
    expect(formatted.split("---")).toHaveLength(3);
  });
});
