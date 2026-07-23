import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/component/**/*.test.tsx", "tests/integration/**/*.test.ts"],
    environmentMatchGlobs: [
      ["tests/component/**", "jsdom"],
      ["tests/**", "node"],
    ],
    globalSetup: ["tests/integration/global-setup.ts"],
    setupFiles: ["tests/setup.ts"],
    testTimeout: 20_000,
  },
});
