import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["extensions/task-classifier/src/**/*.test.ts"],
    pool: "forks",
  },
});
