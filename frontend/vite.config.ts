/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The ports come from the environment so the end-to-end tests can run beside `npm run dev`.
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173);
const apiUrl = process.env.ACCOUNTABLE_API_URL ?? "http://localhost:8000";

export default defineConfig({
  plugins: [react()],
  server: {
    port: webPort,
    strictPort: true,
    proxy: { "/api": { target: apiUrl, changeOrigin: false } },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    include: ["src/**/*.test.{ts,tsx}"],
    // Report any test that takes a second or more: CI runs on a much slower machine.
    slowTestThreshold: 1000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // Tests, test helpers and generated types are not code under test; main.tsx only mounts the app.
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/**/*.d.ts", "src/main.tsx"],
      reporter: ["text-summary", "text"],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
