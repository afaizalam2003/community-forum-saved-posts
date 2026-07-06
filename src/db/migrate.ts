import { pathToFileURL } from "node:url";
import type Database from "better-sqlite3";
import { sqlite } from "./client";

/**
 * Idempotent migration: CREATE TABLE IF NOT EXISTS, safe to run repeatedly.
 * A real system would use drizzle-kit generate/migrate with a versioned
 * history (see NOTES.md); a single script is the right ceremony here.
 */
export function runMigrations(conn: Database.Database = sqlite): void {
  conn.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id   TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'moderator'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id   TEXT PRIMARY KEY,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id        TEXT PRIMARY KEY,
      user_id   TEXT NOT NULL REFERENCES users(id),
      course_id TEXT NOT NULL REFERENCES courses(id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS enrollments_user_course_unique
      ON enrollments(user_id, course_id);

    CREATE TABLE IF NOT EXISTS posts (
      id         TEXT PRIMARY KEY,
      course_id  TEXT NOT NULL REFERENCES courses(id),
      author_id  TEXT NOT NULL REFERENCES users(id),
      title      TEXT NOT NULL,
      body       TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS posts_course_created_idx
      ON posts(course_id, created_at);

    CREATE TABLE IF NOT EXISTS saves (
      id         TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL REFERENCES users(id),
      post_id    TEXT NOT NULL REFERENCES posts(id),
      active     INTEGER NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS saves_user_post_unique
      ON saves(user_id, post_id);
    CREATE INDEX IF NOT EXISTS saves_user_active_idx
      ON saves(user_id, active, updated_at);
    CREATE INDEX IF NOT EXISTS saves_post_active_idx
      ON saves(post_id, active);
  `);
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  runMigrations();
  console.log("Migrations applied (idempotent).");
}
