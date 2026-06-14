import { defineConfig } from "vitest/config";

// Provide harmless placeholders so modules that read env at load time don't blow up
// when tests don't actually exercise the DB / external APIs.
process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";
process.env.SECRET_KEY ??= "test-secret";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
