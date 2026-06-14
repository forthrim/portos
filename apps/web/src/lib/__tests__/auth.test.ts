import { describe, expect, it, beforeAll } from "vitest";
import { createAccessToken, getCurrentUserFromToken, verifyCredentials } from "@/lib/auth";

describe("verifyCredentials", () => {
  beforeAll(() => {
    process.env.PORTOS_USERNAME = "admin";
    process.env.PORTOS_PASSWORD = "secret";
  });

  it("accepts matching creds", () => {
    expect(verifyCredentials("admin", "secret")).toBe(true);
  });

  it("rejects wrong username", () => {
    expect(verifyCredentials("hacker", "secret")).toBe(false);
  });

  it("rejects wrong password", () => {
    expect(verifyCredentials("admin", "nope")).toBe(false);
  });
});

describe("JWT roundtrip", () => {
  it("createAccessToken → getCurrentUserFromToken returns sub", async () => {
    const token = await createAccessToken("dom");
    const user = await getCurrentUserFromToken(token);
    expect(user).toBe("dom");
  });

  it("rejects garbage tokens", async () => {
    await expect(getCurrentUserFromToken("not-a-jwt")).rejects.toThrow();
  });

  it("rejects token signed with a different secret", async () => {
    const token = await createAccessToken("dom");
    process.env.SECRET_KEY = "different-secret";
    try {
      await expect(getCurrentUserFromToken(token)).rejects.toThrow();
    } finally {
      process.env.SECRET_KEY = "test-secret";
    }
  });
});
