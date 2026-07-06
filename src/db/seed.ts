import { pathToFileURL } from "node:url";
import type Database from "better-sqlite3";
import { sqlite } from "./client";
import { runMigrations } from "./migrate";

/**
 * Deterministic seed per SPEC §3. Wipes and re-inserts inside a transaction,
 * so it is safe to re-run (the reset story is: delete sqlite.db, migrate, seed).
 */
export function runSeed(conn: Database.Database = sqlite): void {
  const minutes = (n: number) => n * 60_000;
  const base = Date.now() - minutes(60);

  const seedAll = conn.transaction(() => {
    conn.exec(`
      DELETE FROM saves;
      DELETE FROM posts;
      DELETE FROM enrollments;
      DELETE FROM courses;
      DELETE FROM users;
    `);

    const insertUser = conn.prepare(
      "INSERT INTO users (id, name, role) VALUES (?, ?, ?)",
    );
    insertUser.run("u_ali", "Ali", "student");
    insertUser.run("u_bea", "Bea", "student");
    insertUser.run("u_cy", "Cy", "student");
    insertUser.run("u_mod", "Mona", "moderator");

    const insertCourse = conn.prepare(
      "INSERT INTO courses (id, name) VALUES (?, ?)",
    );
    insertCourse.run("c_ts", "Intro to TypeScript");
    insertCourse.run("c_db", "Databases 101");

    // Moderators are never enrolled: their access is role-based (SPEC §2).
    const insertEnrollment = conn.prepare(
      "INSERT INTO enrollments (id, user_id, course_id) VALUES (?, ?, ?)",
    );
    insertEnrollment.run("e_1", "u_ali", "c_ts");
    insertEnrollment.run("e_2", "u_ali", "c_db");
    insertEnrollment.run("e_3", "u_bea", "c_ts");
    insertEnrollment.run("e_4", "u_cy", "c_db");

    const insertPost = conn.prepare(
      "INSERT INTO posts (id, course_id, author_id, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    );
    // c_ts — 5 posts, a few minutes apart so "newest first" is visible.
    insertPost.run(
      "p_001", "c_ts", "u_bea",
      "Why does `unknown` beat `any`?",
      "I keep reaching for `any` when a type gets awkward, but the compiler stops helping entirely. Switching to `unknown` forces a narrowing step and caught two real bugs in my homework this week.",
      base + minutes(2),
    );
    insertPost.run(
      "p_002", "c_ts", "u_ali",
      "Discriminated unions made my reducer readable",
      "Modelling actions as a union with a `kind` field meant the switch statement narrowed each branch automatically. No more casting the payload. Sharing my before/after in case it helps.",
      base + minutes(9),
    );
    insertPost.run(
      "p_003", "c_ts", "u_cy",
      "Reading group: chapter 4 notes",
      "Generics finally clicked when I stopped thinking of them as 'any with extra steps' and started thinking of them as a promise the function keeps about its inputs and outputs.",
      base + minutes(17),
    );
    insertPost.run(
      "p_004", "c_ts", "u_bea",
      "noUncheckedIndexedAccess is worth the pain",
      "Yes, every array access becomes possibly-undefined. But three of my exercises had real off-by-one holes that this flag surfaced immediately. Turn it on early, not late.",
      base + minutes(26),
    );
    insertPost.run(
      "p_005", "c_ts", "u_ali",
      "Question: when do you actually need `satisfies`?",
      "I understand what it does — check a value against a type without widening it — but I haven't found a case in the coursework where a plain annotation didn't do the job. Examples welcome.",
      base + minutes(34),
    );
    // c_db — 4 posts.
    insertPost.run(
      "p_006", "c_db", "u_cy",
      "Unique constraints are business rules, not plumbing",
      "This week's lecture landed for me: UNIQUE(user_id, post_id) isn't an optimisation, it's the rule 'one bookmark per person per post' written where the database can enforce it under concurrency.",
      base + minutes(5),
    );
    insertPost.run(
      "p_007", "c_db", "u_ali",
      "Soft delete vs hard delete — my summary",
      "Soft delete keeps history (an `active` flag), hard delete keeps the table small. The assignment's audit requirement pretty much decides it: keep the row, flip the flag.",
      base + minutes(14),
    );
    insertPost.run(
      "p_008", "c_db", "u_cy",
      "N+1 queries: how I spotted mine",
      "My feed page ran one COUNT per row. Logging every statement made it obvious: 21 queries for a 20-row page. One GROUP BY over the page's ids brought it down to 2.",
      base + minutes(22),
    );
    insertPost.run(
      "p_009", "c_db", "u_ali",
      "Cursor pagination beats OFFSET for feeds",
      "OFFSET skips rows it still has to read, and pages shift when new rows arrive. Keying the page off (created_at, id) of the last item is stable and uses the index.",
      base + minutes(30),
    );

    // Pre-existing saves for u_ali (SPEC §3): one active, one inactive, so the
    // Saved list is non-empty on first load and the soft-delete path has data.
    const insertSave = conn.prepare(
      "INSERT INTO saves (id, user_id, post_id, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    );
    insertSave.run("s_1", "u_ali", "p_002", 1, base + minutes(12), base + minutes(12));
    insertSave.run("s_2", "u_ali", "p_007", 0, base + minutes(20), base + minutes(40));
    // A save by another user so savesCount > hasSaved is observable on p_002.
    insertSave.run("s_3", "u_bea", "p_002", 1, base + minutes(15), base + minutes(15));
  });

  seedAll();
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  runMigrations();
  runSeed();
  const counts = sqlite
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) AS users,
        (SELECT COUNT(*) FROM courses) AS courses,
        (SELECT COUNT(*) FROM enrollments) AS enrollments,
        (SELECT COUNT(*) FROM posts) AS posts,
        (SELECT COUNT(*) FROM saves) AS saves`,
    )
    .get();
  console.log("Seeded:", counts);
}
