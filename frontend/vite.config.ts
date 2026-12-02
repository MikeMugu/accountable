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
  },
});
