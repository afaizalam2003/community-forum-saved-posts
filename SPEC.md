# Community Forum — Saved Posts · Build Spec

> **How to use this file:** Drop this into a fresh repo as `SPEC.md` (or `CLAUDE.md`).
> In Claude Code, run: *"Read SPEC.md and build the whole thing following the build
> order at the bottom. Ask me nothing unless a decision is genuinely ambiguous —
> the spec makes the calls."*
>
> This is a take-home for a Full-Stack Engineer role. It is graded on **layering and
> correctness**, not size. Scoring weights (memorize these — they dictate where effort
> goes): Data modelling 15 · API & authz 15 · Business-logic correctness 15 · Tests 15
> · Code quality + NOTES.md 12 · Client data layer 12 · UI/UX 10 · i18n 6.
>
> **The single most important thing:** every layer must be cleanly separated and the
> author must be able to explain *every line* in a 45-min follow-up. No cleverness that
> can't be defended. Scope down over padding out.

---

## 0. Product in one paragraph

A course platform has a discussion forum. Students write posts; others read them. We are
adding **Saved Posts**: a student can bookmark a post and later view everything they've
saved, most-recently-saved first. Build just enough forum (feed, posts, courses,
enrollment) to make the bookmark feature meaningful, then build the feature itself with
production discipline: exact status codes, idempotent saves, soft-delete history, an
efficient (no N+1) hydration of `hasSaved`/`savesCount`, a responsive optimistic UI, and
two-locale i18n with correct pluralization.

**Roles**
- `student` — read posts in enrolled courses, save/un-save, view *their own* saved list.
- `moderator` — everything a student can, plus read any post across all courses, and
  remove a post. (Removal endpoint is in scope as a small extra; enrollment checks do
  not apply to moderators.)

**Explicitly out of scope (stub or omit):** real login/identity, payments, email, file
uploads, deployment, admin UI.

---

## 1. Tech stack (and the one substitution to declare)

| Layer | Choice | Note |
|---|---|---|
| Language | **TypeScript, strict** | `strict: true` + `noUncheckedIndexedAccess`. Must compile clean. |
| Runtime | **Node 20+** | Bun is preferred by the brief; Node is an accepted substitute. |
| Framework/API | **Next.js 15 (App Router) + Route Handlers** | Brief explicitly allows "a single Next.js app with route handlers." |
| DB | **SQLite + Drizzle ORM** | Zero infra. Brief: "SQLite to avoid infra is also completely fine." |
| Validation | **Zod** | Every request boundary. |
| Client state | **TanStack React Query v5** | Query-key factory + optimistic mutations. |
| UI | **React 19 + Next App Router** | Presentation separated from data fetching. |
| Tests | **Vitest** | Unit (business logic, no DB) + API/integration (authz boundary + happy path). |

**Declare this in NOTES.md:** "The brief prefers Bun + Elysia + Postgres. I substituted
Node + Next.js route handlers + SQLite (all listed as acceptable) to remove infra and
framework-familiarity risk inside the 4–6h box, and to keep the whole slice runnable from
a single `clean checkout → install → migrate → seed → dev`. The architecture (schema →
pure business logic → API/auth → typed client → query hooks → presentation) is stack-
agnostic and would port to the preferred stack unchanged."

---

## 2. Data model

Five tables. IDs are short text (`nanoid` or hand-seeded like `u_ali`, `c_ts`,
`p_001`) — readable IDs make the seed and tests far easier to reason about.

```
users        (id, name, role)                         role ∈ {student, moderator}
courses      (id, name)
enrollments  (id, user_id → users, course_id → courses)   UNIQUE(user_id, course_id)
posts        (id, course_id → courses, author_id → users, title, body, created_at)
saves        (id, user_id → users, post_id → posts, active:boolean,
              created_at, updated_at)                      UNIQUE(user_id, post_id)
```

**The two constraints that carry the whole feature:**

1. `UNIQUE(user_id, post_id)` on `saves` — there is only ever **one** row per
   (user, post) pair. This is what guarantees "no duplicate active saves." Re-saving is
   therefore always an `UPDATE` of the existing row, never a second `INSERT`.
2. `saves.active` boolean = **soft delete**. Un-saving sets `active = false`; it never
   deletes the row. Re-saving sets `active = true` on the same row. `created_at` is the
   first-ever save time (preserved forever); `updated_at` is bumped on every transition
   and drives "most-recently-saved first" ordering.

**Moderators are not enrolled.** Enrollment is a student-only concept. Moderator access is
decided at the auth layer by role, not by presence in `enrollments`.

Migration: a single idempotent `CREATE TABLE IF NOT EXISTS` script (`db/migrate.ts`) is
the right ceremony for a take-home. Note in NOTES.md that a real system would use
`drizzle-kit generate` + `migrate` with a versioned history.

---

## 3. Seed data (make edge cases reachable)

The seed must let a reviewer exercise every authz branch by hand. Concretely:

- **2 courses:** `c_ts` "Intro to TypeScript", `c_db` "Databases 101".
- **Students:**
  - `u_ali` — enrolled in **both** courses.
  - `u_bea` — enrolled in `c_ts` **only** (so she gets 403 on `c_db`).
  - `u_cy`  — enrolled in `c_db` **only**.
- **Moderator:** `u_mod` — enrolled in nothing, can see everything.
- **Posts:** ~5 in `c_ts`, ~4 in `c_db`, spread `created_at` a few minutes apart so
  "newest first" is visibly correct. Vary authors.
- **Pre-existing saves (to prove history works):** give `u_ali` one *active* save and one
  *inactive* (un-saved) save on different posts, so the Saved list is non-empty on first
  load for `u_ali` and the soft-delete path has data.

Seed must be **idempotent-ish**: safe to run on a fresh DB. Deleting `sqlite.db` +
re-running migrate+seed is the reset story (document it).

---

## 4. Business logic — pure, DB-free, unit-tested (15% + feeds 15%)

This is the layer reviewers poke hardest. **Idempotency, count behaviour, and reactivation
must live in pure functions you can test without a database.** Put them in
`lib/business/saves.ts`. The API layer calls these to decide *what* to write, then does the
write; the decision itself is pure.

Model the current row as `{ active: boolean } | null` and return an intent:

```ts
type SaveRow = { active: boolean };

type SaveIntent =
  | { kind: "insert" }           // no row exists → create active row
  | { kind: "reactivate" }       // inactive row exists → flip to active
  | { kind: "noop" };            // already active → idempotent no-op

type UnsaveIntent =
  | { kind: "deactivate" }       // active row exists → flip to inactive
  | { kind: "noop" };            // no row, or already inactive → no-op

export function planSave(existing: SaveRow | null): SaveIntent { ... }
export function planUnsave(existing: SaveRow | null): UnsaveIntent { ... }
```

**Truth table the unit tests must cover:**

| existing row | planSave → | planUnsave → |
|---|---|---|
| `null` (never saved) | `insert` | `noop` |
| `{ active: false }` (un-saved before) | `reactivate` | `noop` |
| `{ active: true }` (currently saved) | `noop` | `deactivate` |

Also keep pluralization logic pure and tested if you can extract it (see §8).

Write path (in the API layer, wrapping these) must be **transactional** so a concurrent
double-save can't create two rows: `INSERT ... ON CONFLICT(user_id, post_id) DO UPDATE`
is the clean SQLite expression of idempotency; the `plan*` functions still exist because
they're what makes the behaviour *unit-testable* and *explainable* independent of SQL.
Note this belt-and-suspenders in NOTES.md (pure planner for tests + DB unique constraint
for the concurrency guarantee).

---

## 5. Authorization stub (15%, and where auth *lives* is graded)

**Auth is stubbed but enforced for real.** Read identity from request headers:

```
x-user-id:   u_ali
x-user-role: student | moderator   (optional; if absent, look it up from users table)
```

Put all of this in `lib/auth.ts` as small, composable, *throwing* guards used by every
route handler — auth lives in ONE place, not scattered in each handler:

```ts
getActor(req): Actor           // 401 if header missing or user unknown
assertCanReadCourse(actor, courseId)   // 403 if student not enrolled; mods pass
assertPostExists(postId): Post         // 404 if missing
assertCanReadPost(actor, post)         // 403 if student not enrolled in post's course
```

**Exact status codes (get these precisely right — reviewers test them):**

| Situation | Code |
|---|---|
| No/invalid `x-user-id` on any forum endpoint | **401** |
| Student acts on a post/course they're **not enrolled** in | **403** |
| Post id doesn't exist | **404** |
| Student requests **another user's** saved list | **403** (or scope the endpoint to "me" so it's structurally impossible — preferred, see §6) |

Ordering matters: **existence (404) is checked before enrollment (403)** only if you've
decided a non-existent post is a 404 regardless of role — but do NOT leak existence to a
student who couldn't see the post anyway. Decision for this build: **check auth/enrollment
context first for course-scoped routes; for a bare post id, return 404 if it doesn't exist,
403 if it exists but the student isn't enrolled in its course.** State this ordering
explicitly in NOTES.md — it's a classic follow-up question.

Centralize error → HTTP mapping: guards throw typed errors (`UnauthorizedError`,
`ForbiddenError`, `NotFoundError`), and one wrapper (`withAuth` / a `handle()` helper)
maps them to responses. No `try/catch` copy-pasted per route.

---

## 6. API contracts

All JSON. All inputs validated with Zod. All list endpoints paginated with
`?limit=&cursor=` (or `?page=&pageSize=` — cursor preferred for stable "newest first";
either is acceptable if consistent). Default `limit=20`, max `50`.

### `GET /api/courses/:courseId/posts`
Feed for a course the actor may read. Newest first.
- **401** no actor · **403** student not enrolled · **404** course not found.
- Response:
```jsonc
{
  "items": [
    {
      "id": "p_001",
      "courseId": "c_ts",
      "author": { "id": "u_bea", "name": "Bea" },
      "title": "…",
      "body": "…",
      "createdAt": 1712345678901,
      "hasSaved": true,      // for the CURRENT actor
      "savesCount": 3        // active saves only
    }
  ],
  "nextCursor": "…" | null
}
```

### `POST /api/posts/:postId/save`
Idempotent save.
- **401 / 404 / 403** per §5. Saving twice → **200**, not an error, not a double-count.
- Response: the hydrated post `{ …, hasSaved: true, savesCount: n }`.

### `DELETE /api/posts/:postId/save`
Idempotent un-save (soft delete). Un-saving something not saved → **200** no-op.
- Response: hydrated post `{ …, hasSaved: false, savesCount: n }`.

### `GET /api/saved`
The **current actor's** saved list. Most-recently-saved first. Paginated. Active saves
only. Because it's implicitly "me", a student can never read another user's list —
there's no `userId` parameter to abuse. This is the preferred way to satisfy the
"OWN saved list" rule structurally.
- **401** if no actor.
- Response: same item shape as the feed; `hasSaved` is always `true` here.

### `DELETE /api/posts/:postId` (moderator-only extra)
Remove a post. **403** for students. Small, but demonstrates the role branch.

### Efficient hydration — NO N+1 (explicitly graded)

For a page of N posts, compute `hasSaved` and `savesCount` in **at most 2–3 queries
total**, never one-query-per-post:

1. One query: the page of posts (with author join).
2. One query: `savesCount` per post — `SELECT post_id, COUNT(*) FROM saves WHERE active
   AND post_id IN (…page ids…) GROUP BY post_id`.
3. One query: which of these the actor has saved — `SELECT post_id FROM saves WHERE active
   AND user_id = ? AND post_id IN (…page ids…)`.

Merge in memory. Put this in a `lib/business/hydrate.ts` or a repository function so it's
reusable by both the feed and the saved list. NOTES.md must call out this batched approach
by name — it's the single most-inspected API detail.

---

## 7. Client data layer (12%)

Keep three concerns separate: **typed API client** → **query-key factory** → **hooks**.
UI never fetches directly.

**`lib/api-client.ts`** — thin typed fetch wrapper. Injects the `x-user-id` /
`x-user-role` headers from the current "acting user" (see §8 UI, the user switcher).
Throws typed errors on non-2xx. Returns parsed, typed data.

**`lib/query-keys.ts`** — a factory, the source of truth for cache keys:
```ts
export const keys = {
  feed: (courseId: string) => ["feed", courseId] as const,
  saved: () => ["saved"] as const,
};
```

**Hooks (`hooks/`):**
- `useFeed(courseId)` → `useInfiniteQuery` (or `useQuery` for page 1 if you descope
  infinite scroll; note the descope).
- `useSaved()` → the saved list.
- `useToggleSave(post)` → `useMutation` with **optimistic update**:
  - On mutate: cancel in-flight queries for the affected keys, snapshot, optimistically
    flip `hasSaved` and nudge `savesCount` ±1 in both the feed cache and the saved cache.
  - On error: roll back to snapshot.
  - On settle: invalidate `feed(courseId)` and `saved()` so server truth wins.
- The toggle must feel instant. The bookmark responds on click; the network reconciles
  after.

Cache consistency after a mutation is explicitly graded — make sure un-saving from the
Saved view removes the card (after settle) and that the feed's bookmark state stays in
sync.

---

## 8. UI / UX — the design system (10%, but make it the thing they remember)

> Most take-homes ship a gray Tailwind CRUD table. This one should look *designed* — one
> memorable idea, executed with restraint, everything else quiet. The reviewer should feel
> a point of view, then be unable to find a broken state.

### Design thesis
The feature is **bookmarking**. So the *save state itself* is the signature: a physical
**bookmark ribbon** that tucks into the top-right corner of a post card. Un-saved =
empty notch/outline; saved = a filled ribbon that appears to slot into the card with a
quick tuck animation. The whole UI is styled like a calm **reading surface / library
catalog**, not a social feed. This is defensible in the follow-up: "the interaction
*is* the product, so I made the save state the loudest visual element and kept
everything else disciplined."

### Tokens (define as CSS variables; do NOT reach for the AI-default cream-serif-terracotta)
```
--paper:      #FBFAF7   /* warm off-white reading surface, NOT the #F4F1EA cliché */
--ink:        #1C1B1A   /* near-black text */
--slate:      #6B6862   /* muted meta text (author, timestamps, counts) */
--rule:       #E7E3DB   /* hairline dividers / card borders */
--ribbon:     #C2410C   /* the ONE saturated accent — the bookmark, burnt-sienna */
--ribbon-bg:  #FEF1E9   /* faint tint behind saved cards / active tab */
--focus:      #2563EB   /* visible keyboard focus ring, WCAG-safe */
```
Spend all boldness on `--ribbon`. Everything else is paper, ink, slate, hairline.

### Type
- **Display / headings:** a characterful but readable serif — `Fraunces` or `Spectral`
  (variable, supports the reading-surface mood). Used with restraint: page titles,
  post titles.
- **Body / UI:** `Inter` (or system UI) for post body, buttons, meta.
- **Data / counts:** a mono (`JetBrains Mono` / `ui-monospace`) for `savesCount` and
  timestamps, so numbers feel like catalog data.
- Set an intentional scale (e.g. 13 / 15 / 18 / 24 / 34) with deliberate line-heights.
  Do not ship browser defaults.

### Layout (ASCII wireframe)
```
┌───────────────────────────────────────────────────────────┐
│  the forum            [ Feed ]  [ Saved • 3 ]      acting  │  ← top bar
│  ─────────────────────────────────────────────  as: Ali ▾ │
│                                                             │
│  Course: [ Intro to TypeScript ▾ ]                          │  ← course switch (feed only)
│                                                             │
│  ┌───────────────────────────────────────────────┐ ╮       │
│  │ Post title in Fraunces                      ▛▀▘│ │ ← ribbon notch (saved)
│  │ by Bea · 3 minutes ago            3 saves      │         │
│  │ Body preview, two lines, --ink on --paper…     │         │
│  └───────────────────────────────────────────────┘         │
│  ┌───────────────────────────────────────────────┐         │
│  │ Another post                                �ով │         │  ← outline notch (unsaved)
│  │ by Ali · 6 minutes ago            0 saves      │         │
│  └───────────────────────────────────────────────┘         │
└───────────────────────────────────────────────────────────┘
```

### Screens
1. **Feed** — course selector, list of `PostCard`s, newest first. Bookmark ribbon toggle
   top-right of each card. Loading = skeleton cards (not a spinner). Error = in-voice
   message with a retry, e.g. *"Couldn't load the feed. Try again."* — never a raw stack.
2. **Saved** — same card shape, most-recently-saved first. **Empty state is a graded
   detail:** an inviting, on-brand message — e.g. *"Nothing saved yet. Tap the ribbon on
   any post to keep it here."* with a link back to the feed. Not a sad gray "No data."
3. **Acting-as switcher** — since login is stubbed, put a small `acting as: [Ali ▾]`
   control in the top bar that swaps the `x-user-id` header. This makes the whole authz
   story demoable in 10 seconds during the call (switch to Bea → `c_db` 403s; switch to
   the moderator → everything visible). Reviewers love that you made your own work
   inspectable.

### Components (presentation-only — no data fetching inside them)
- `PostCard` — receives a fully-hydrated post + an `onToggleSave` callback. Pure.
- `SaveRibbon` — the toggle. Animated tuck on save; respects `prefers-reduced-motion`
  (crossfade instead of movement). Keyboard-operable (`button`, Enter/Space), `aria-pressed`,
  accessible label from the i18n catalog (`"Save post" / "Saved"`).
- `EmptyState`, `SkeletonCard`, `ErrorState` — small, reusable.
- `CourseSelect`, `ActingAsSelect`, `Tabs` (Feed / Saved).

### Quality floor (build it in silently, don't announce)
Responsive to mobile (cards stack, top bar wraps). Visible focus rings (`--focus`).
`prefers-reduced-motion` honored. Color contrast AA. No layout shift when the ribbon
toggles. Optimistic toggle = zero perceived latency.

### Motion (one orchestrated moment, not scattered effects)
Only the ribbon animates meaningfully: a ~180ms tuck-in on save, crossfade on un-save.
Optional: a subtle staggered fade-in of cards on first load. Nothing else moves.

---

## 9. Internationalization (6%)

- All user-facing strings come from a **message catalog**, min **two locales**: `en` and
  `ar` (Arabic — apt for THEKEY, and it forces you to prove RTL awareness).
- No hardcoded strings in components. A tiny `t(key, vars)` helper reading
  `i18n/en.json` / `i18n/ar.json` is enough — don't pull a heavy i18n framework for a
  take-home (note the descope).
- **Pluralization must be correct**, not string-concatenated: `"1 save" / "12 saves"`.
  Use `Intl.PluralRules` so English `one/other` and Arabic's **six** categories
  (`zero/one/two/few/many/other`) both resolve from the same code path. Provide the
  Arabic plural forms for the saves count in the catalog. Keep the count-formatting
  function **pure and unit-tested**.
- RTL: set `dir="rtl"` when locale is `ar`; verify the ribbon flips to the top-*left*
  corner and the layout mirrors. A small locale toggle in the top bar makes this demoable.
- Keep numbers locale-formatted via `Intl.NumberFormat` (Arabic-Indic digits under `ar`
  is a nice, honest touch — mention if you include it).

---

## 10. Tests (15% — do not skimp; they run from a clean checkout)

Two required buckets, both runnable via `npm test` from a fresh clone:

1. **Unit — business logic, no DB:**
   - `planSave` / `planUnsave` across the full truth table in §4 (insert / reactivate /
     noop / deactivate). This is the heart of idempotency + reactivation.
   - Pluralization: `formatSavesCount(0|1|2|12, "en")` and a couple `ar` cases.
2. **API / integration — at least one authz boundary + happy path:**
   - **Authz boundary:** student `u_bea` requesting `GET /api/courses/c_db/posts` → **403**.
     Plus: no header → **401**; unknown post → **404**.
   - **Happy path:** `u_ali` saves a post → `hasSaved: true`, `savesCount` increments;
     saves again → still `1` (idempotent); un-saves → `hasSaved: false`, count decrements;
     re-saves → same row reactivated (assert no duplicate row via a direct count on
     `saves` for that user+post).
   - Use an in-memory / temp SQLite DB seeded fresh per test file so tests are isolated
     and fast. Do NOT depend on the dev DB.

Tests must pass on a clean `npm install && npm run db:migrate && npm run db:seed &&
npm test`. Strict TS must `tsc --noEmit` clean.

---

## 11. NOTES.md (part of the 12% — this is where you win the follow-up before it starts)

Cover, tersely:
- **Setup** (exact commands — see §12).
- **Schema decisions:** the `UNIQUE(user_id, post_id)` + `active` soft-delete pair, and
  why `created_at` vs `updated_at` exist. Why moderators aren't enrolled.
- **Where auth lives:** one `lib/auth.ts`, throwing guards, centralized error→HTTP mapping.
  The 404-vs-403 ordering decision and its rationale.
- **Efficient hydration:** the 2–3-query batched `hasSaved`/`savesCount` approach; why
  not N+1.
- **Idempotency:** pure `plan*` planners (for tests/explainability) + DB unique constraint
  + `ON CONFLICT DO UPDATE` (for the concurrency guarantee). Belt and suspenders.
- **Client:** query-key factory, optimistic toggle + rollback + invalidate-on-settle.
- **Trade-offs / deliberate descopes:** substituted stack (§1), lightweight `t()` instead
  of a full i18n lib, cursor-vs-page choice, no real auth, no infinite scroll if descoped.
- **With another day:** real migrations history, Postgres + Docker Compose, rate-limiting
  the save endpoint, per-course moderator scoping, E2E (Playwright) for the optimistic
  toggle, and moving hydration into a single windowed SQL query.

Keep it scannable. A reviewer should read it in 3 minutes and know you made choices, not
accidents.

---

## 12. File tree + run commands

```
saved-posts/
  package.json
  tsconfig.json            # strict + noUncheckedIndexedAccess
  next.config.ts
  drizzle.config.ts
  README.md                # setup only
  NOTES.md                 # §11
  src/
    db/
      schema.ts            # §2
      client.ts            # drizzle + better-sqlite3 singleton
      migrate.ts           # idempotent CREATE TABLE IF NOT EXISTS
      seed.ts              # §3
    lib/
      auth.ts              # §5 guards + typed errors + error→HTTP
      business/
        saves.ts           # §4 pure planners
        hydrate.ts         # §6 batched hasSaved/savesCount
        plural.ts          # §9 pure formatSavesCount
      api-client.ts        # §7 typed fetch + header injection
      query-keys.ts        # §7 factory
    app/
      layout.tsx           # QueryClientProvider, dir/lang from locale
      page.tsx             # redirect → /feed
      feed/page.tsx        # §8 screen 1
      saved/page.tsx       # §8 screen 2
      api/
        courses/[courseId]/posts/route.ts   # GET feed
        posts/[postId]/save/route.ts        # POST + DELETE
        posts/[postId]/route.ts             # DELETE (mod remove)
        saved/route.ts                      # GET my saved list
    hooks/
      use-feed.ts
      use-saved.ts
      use-toggle-save.ts   # optimistic
    components/
      post-card.tsx
      save-ribbon.tsx
      tabs.tsx
      course-select.tsx
      acting-as-select.tsx
      empty-state.tsx
      skeleton-card.tsx
      error-state.tsx
    i18n/
      en.json
      ar.json
      t.ts                 # tiny t() + Intl.PluralRules
  tests/
    saves.plan.test.ts     # unit, no DB
    plural.test.ts         # unit
    api.saved.test.ts      # authz boundary + happy path
```

**README setup (must be this simple):**
```bash
npm install
npm run db:migrate      # create tables (idempotent)
npm run db:seed         # seed courses/users/posts/saves
npm run dev             # http://localhost:3000  → /feed
npm test                # unit + API tests
npm run typecheck       # tsc --noEmit, must be clean
```
Reset DB: `rm sqlite.db && npm run db:migrate && npm run db:seed`.

---

## 13. Build order for Claude Code (do it in this sequence)

1. Scaffold: `package.json`, `tsconfig.json` (strict), `next.config.ts`, `drizzle.config.ts`.
2. **Schema** (`db/schema.ts`) + `db/client.ts` + `db/migrate.ts`. Run migrate.
3. **Seed** (`db/seed.ts`) per §3. Run seed. Eyeball the rows.
4. **Pure business logic** (`lib/business/saves.ts`, `plural.ts`) + their **unit tests**.
   Get these green before any HTTP exists — they're 30% of the grade and DB-free.
5. **Auth** (`lib/auth.ts`) — guards, typed errors, error→HTTP wrapper.
6. **Hydration** (`lib/business/hydrate.ts`) — batched, no N+1.
7. **API routes** — feed, save/unsave, saved list, mod-remove. Zod at every boundary.
8. **API test** (`tests/api.saved.test.ts`) — 401/403/404 + happy path + no-duplicate-row.
9. **Client** — `api-client.ts`, `query-keys.ts`, the three hooks (optimistic toggle).
10. **i18n** — `en.json`, `ar.json`, `t.ts`, wire `Intl.PluralRules`.
11. **UI** — tokens/global CSS first (fonts, CSS vars), then `PostCard` + `SaveRibbon`,
    then `feed` and `saved` pages, then empty/skeleton/error states, then the acting-as +
    locale switchers. Build the quality floor in as you go (focus, reduced-motion, mobile).
12. **NOTES.md** + **README**. Final `tsc --noEmit` clean, `npm test` green from a fresh
    checkout.

At each step: keep presentation out of data-fetching, keep business logic out of the DB,
keep auth in one place. If something is taking too long, **stub it and note it in
NOTES.md** rather than half-building it everywhere.

---

## 14. Acceptance checklist (self-grade before submitting)

- [ ] `tsc --noEmit` clean under `strict` + `noUncheckedIndexedAccess`.
- [ ] `npm install && migrate && seed && test` passes from a clean clone.
- [ ] 401 (no header) / 403 (wrong course) / 404 (missing post) all correct and tested.
- [ ] A student cannot read another user's saved list (endpoint is "me"-scoped).
- [ ] Save is idempotent: second save = 200, count unchanged, no duplicate row.
- [ ] Un-save is a soft delete; re-save reactivates the *same* row (assert row count == 1).
- [ ] Feed + saved list hydrate `hasSaved`/`savesCount` in ≤3 queries (no N+1).
- [ ] Saved list is most-recently-saved first; feed is newest-first.
- [ ] Optimistic toggle feels instant; cache stays consistent after settle.
- [ ] Two locales; `"1 save" / "12 saves"` pluralizes via `Intl.PluralRules`; `ar` RTL works.
- [ ] Feed loading/empty/error states + a real, inviting Saved empty state.
- [ ] Keyboard-operable ribbon, visible focus, reduced-motion respected, mobile-responsive.
- [ ] NOTES.md covers schema, auth location, hydration, idempotency, trade-offs, next-day.

**Ship what works. Make it correct. Say what you traded away.**
