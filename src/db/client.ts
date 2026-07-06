import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

// Cache the connection on globalThis so Next.js hot reload doesn't open a new
// file handle per recompile. DATABASE_PATH lets tests point at ":memory:".
const globalForDb = globalThis as unknown as {
  __sqlite?: Database.Database;
};

const dbPath = process.env.DATABASE_PATH ?? "sqlite.db";

export const sqlite: Database.Database =
  globalForDb.__sqlite ?? new Database(dbPath);
globalForDb.__sqlite = sqlite;

sqlite.pragma("foreign_keys = ON");
if (dbPath !== ":memory:") {
  sqlite.pragma("journal_mode = WAL");
}

export const db = drizzle(sqlite, { schema });
export type Db = typeof db;
