import { defineConfig } from "vitest/config";

// Workspace packages export a "@dovetalk/source" condition that points at their TypeScript
// source, so tests run without building them first.
const conditions = ["@dovetalk/source"];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions, externalConditions: conditions } },
  test: {
    include: ["src/**/*.spec.ts", "test/integration/**/*.integration-spec.ts"],
    testTimeout: 20_000,
    // Booting an app inside beforeAll is slower under coverage instrumentation, and the default is 10 s.
    hookTimeout: 30_000,
    // Each worker gets its own Redis database and a package has five (see createTestRedis).
    maxWorkers: 5,
  },
});
