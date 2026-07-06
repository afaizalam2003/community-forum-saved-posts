import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // Tests never touch the dev DB: every test process gets an in-memory
    // SQLite it migrates + seeds itself (SPEC §10).
    env: { DATABASE_PATH: ":memory:" },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "src") },
  },
});
