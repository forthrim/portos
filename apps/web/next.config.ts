import type { NextConfig } from "next";

// `standalone` is for self-hosted Docker deploys. On Vercel the platform
// handles output, so this is harmless either way.
const nextConfig: NextConfig = {
  output: "standalone",
  // Drizzle / postgres-js / @modelcontextprotocol/sdk are server-only and
  // shouldn't be bundled into client chunks.
  serverExternalPackages: [
    "drizzle-orm",
    "postgres",
    "@modelcontextprotocol/sdk",
  ],
};

export default nextConfig;
