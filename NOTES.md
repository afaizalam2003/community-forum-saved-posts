# NOTES

## Setup

```bash
npm install
npm run db:migrate      # create tables (idempotent)
npm run db:seed         # seed courses/users/posts/saves
npm run dev             # http://localhost:3000  → /feed
npm test                # unit + API tests
npm run typecheck       # tsc --noEmit, must be clean
```

Reset DB: `rm sqlite.db && npm run db:migrate && npm run db:seed`.

## Stack substitution (declared)

The brief prefers Bun + Elysia + Postgres. I substituted Node + Next.js route
handlers + SQLite (all listed as acceptable) to remove infra and
framework-familiarity risk inside the 4–6h box, and to keep the whole slice
runnable from a single `clean checkout → install → migrate → seed → dev`. The
architecture (schema → pure business logic → API/auth → typed client → query
hooks → presentation) is stack-agnostic and would port to the preferred stack
unchanged.

## Schema decisions

- **`UNIQUE(user_id, post_id)` on `saves`** — one row per (user, post), ever.
  This is the invariant that makes "no duplicate active saves" a database
  guarantee, not an application hope. Re-saving is always an UPDATE of that
  row, never a second INSERT.
- **`saves.active` = soft delete.** Un-save flips `active = false`; the row is
  never deleted. `created_at` is the first-ever save time (preserved across
  un-save/re-save cycles); `updated_at` is bumped on every transition and is
  the sort key for "most-recently-saved first".
- **Moderators are not enrolled.** Enrollment is a student-only concept;
  moderator access is a role decision made in the auth layer, not a row in
  `enrollments`. Keeps the enrollment table meaning exactly one thing.
- Migration is a single idempotent `CREATE TABLE IF NOT EXISTS` script
  ([src/db/migrate.ts](src/db/migrate.ts)). A real system would use
  `drizzle-kit generate` + `migrate` with a versioned history.

## Where auth lives

All of it in [src/lib/auth.ts](src/lib/auth.ts): `getActor` (401),
`assertCanReadCourse` / `assertCanReadPost` (403), `assertPostExists` (404),
`assertModerator` (403) — small throwing guards, and one `handle()` wrapper
that maps typed errors (and ZodError → 400) to HTTP responses. No per-route
try/catch.

**404-vs-403 ordering:**

- **Course-scoped routes** check enrollment *before* course existence, so a
  non-enrolled student cannot probe which course ids exist (unknown course →
  403 for them, 404 for a moderator).
- **Bare post-id routes** return 404 for a missing post regardless of role
  (opaque id space; a 404 leaks nothing useful), then 403 if the post exists
  but the student isn't enrolled in its course.

The saved list is structurally me-scoped: `GET /api/saved` has no `userId`
parameter, so reading someone else's list is impossible by construction.

## Efficient hydration (no N+1)

[src/lib/business/hydrate.ts](src/lib/business/hydrate.ts). For a page of N
posts, `hasSaved`/`savesCount` cost exactly **3 queries total**, independent
of N:

1. The page itself (posts + author in one join, `LIMIT k+1` for the cursor).
2. `SELECT post_id, COUNT(*) … WHERE active AND post_id IN (page) GROUP BY post_id`.
3. `SELECT post_id … WHERE active AND user_id = actor AND post_id IN (page)`.

Merged in memory (`mergeHydration`, a pure function). Shared by the feed and
the saved list.

## Idempotency (belt and suspenders)

- **Pure planners** ([src/lib/business/saves.ts](src/lib/business/saves.ts)):
  `planSave` / `planUnsave` encode the full truth table (insert / reactivate /
  noop / deactivate) with no DB, so the behaviour is unit-testable and
  explainable independent of SQL.
- **DB constraint + upsert**: the actual write is
  `INSERT … ON CONFLICT(user_id, post_id) DO UPDATE SET active=1, updated_at=now`,
  so a concurrent double-save races into the unique index and becomes an
  update — two rows are impossible even under interleaving.

Saving twice → 200 and an unchanged count; un-saving something not saved →
200 no-op. Both are asserted in the API tests, including a direct row-count
check that re-save reactivates the *same* row.

## Client data layer

Three separated concerns: [api-client.ts](src/lib/api-client.ts) (typed fetch,
injects the stubbed `x-user-id`/`x-user-role` headers, throws typed
`ApiError`) → [query-keys.ts](src/lib/query-keys.ts) (key factory, single
source of truth) → hooks. The optimistic toggle
([use-toggle-save.ts](src/hooks/use-toggle-save.ts)) cancels in-flight
queries, snapshots both caches, flips `hasSaved` and nudges `savesCount` ±1 in
the feed *and* saved caches, rolls back on error, and invalidates both keys on
settle so server truth wins — that settle-invalidation is what removes an
un-saved card from the Saved view. Switching the acting user clears the whole
cache (every cached page was fetched as someone else); the same clear runs
when a persisted acting user is restored on page load, because first-render
queries may already be in flight as the default user.

## UI design

The visual system ("The Card Catalog" — index cards, a satin ribbon toggle,
an espresso masthead) is documented in [DESIGN.md](DESIGN.md), including the
zero-layout-shift stamp trick and the RTL/reduced-motion handling.

## Trade-offs / deliberate descopes

- **Stack substitution** as declared above.
- **Lightweight `t()`** ([src/i18n/t.ts](src/i18n/t.ts)) instead of an i18n
  framework: catalog lookup + `{var}` interpolation + `Intl.PluralRules` /
  `Intl.NumberFormat` (Arabic-Indic digits via `ar-u-nu-arab`, pinned
  explicitly because host ICU defaults vary). Pluralization is pure and
  unit-tested across English's two and Arabic's six CLDR categories.
- **Cursor pagination** (`(sort value, id)` pairs) over page numbers: stable
  "newest first" while rows are inserted; slightly more code, chosen
  consistently for both list endpoints. Default limit 20, max 50.
- **No infinite scroll** — `useInfiniteQuery` with an explicit "Load more"
  button. The data layer supports infinite scroll; the IntersectionObserver
  wiring was the part descoped.
- **No real auth** — headers are a stub, but enforcement is real and lives in
  one place. The acting-as switcher exists to make the authz story demoable.
- **Courses list is hardcoded** in the client (two seeded courses); a
  `GET /api/courses` endpoint was out of scope.
- **Moderator post-removal is a hard delete** (saves first, then post) — it's
  moderation, not user history, so soft-delete semantics weren't warranted.

## With another day

Real versioned migrations; Postgres + Docker Compose; rate-limiting the save
endpoint; per-course moderator scoping; Playwright E2E for the optimistic
toggle (including the rollback path); moving hydration into a single windowed
SQL query; a `GET /api/courses` endpoint scoped to the actor's enrollments.
