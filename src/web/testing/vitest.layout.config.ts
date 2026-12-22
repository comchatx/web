import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/web/testing/**/*.layout.ts"],
    environment: "happy-dom",
    fileParallelism: false,
    passWithNoTests: true,
    testTimeout: 120_000,
    // Every file's preview build and browser start, set here alone: a busy shared host must not read as a red page. A file states its own
    // hook limit only above this one.
    hookTimeout: 60_000,
  },
});
