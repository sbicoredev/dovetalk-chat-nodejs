import { defineConfig } from "vitest/config";

// Workspace packages export a "@dovetalk/source" condition that points at their TypeScript
// source, so tests run without building them first.
const conditions = ["@dovetalk/source"];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions, externalConditions: conditions } },
  test: {
    testTimeout: 20_000,
    // Booting an app inside beforeAll is slower under coverage instrumentation, and the default is 10 s.
    hookTimeout: 30_000,
    // Each worker gets its own Redis database and a package has five (see createTestRedis).
    maxWorkers: 5,
    // Unit specs sit beside the code they test (src/**/*.spec.ts). Integration and e2e specs boot
    // the app against real Postgres, Redis and S3, and live under test/.
    projects: [
      { extends: true, test: { name: "unit", include: ["src/**/*.spec.ts"] } },
      {
        extends: true,
        test: { name: "integration", include: ["test/integration/**/*.integration-spec.ts"] },
      },
      { extends: true, test: { name: "e2e", include: ["test/e2e/**/*.e2e-spec.ts"] } },
    ],
  },
});
