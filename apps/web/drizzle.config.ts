import { defineConfig } from "drizzle-kit";

// `generate` works offline (schema diff only). `migrate`/`push` need a live URL.
const url = process.env.DATABASE_URL ?? "postgres://placeholder";

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url },
  casing: "snake_case",
});
