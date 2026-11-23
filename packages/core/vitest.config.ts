import { defineConfig } from "vitest/config";

// Workspace packages export a "@dovetalk/source" condition that points at their TypeScript
// source, so tests run without building them first.
const conditions = ["@dovetalk/source"];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions, externalConditions: conditions } },
  test: {
    testTimeout: 20_000,
    // Each worker gets its own Redis database and a package has five (see createTestRedis).
    maxWorkers: 5,
    // Unit specs sit beside the code they test (src/**/*.spec.ts). Integration specs need
    // Postgres, Redis and S3, and live under test/integration.
    projects: [
      { extends: true, test: { name: "unit", include: ["src/**/*.spec.ts"] } },
      {
        extends: true,
        test: { name: "integration", include: ["test/integration/**/*.integration-spec.ts"] },
      },
    ],
  },
});
