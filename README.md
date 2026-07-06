# Community Forum — Saved Posts

Setup (Node 20+):

```bash
npm install
npm run db:migrate      # create tables (idempotent)
npm run db:seed         # seed courses/users/posts/saves
npm run dev             # http://localhost:3000  → /feed
npm test                # unit + API tests
npm run typecheck       # tsc --noEmit, must be clean
```

Reset DB: `rm sqlite.db && npm run db:migrate && npm run db:seed`.

No login: use the **acting as** switcher in the top bar to swap identities
(Ali = enrolled in both courses, Bea = TypeScript only, Cy = Databases only,
Mona = moderator). The **Language** switcher toggles English / Arabic (RTL).

Design decisions, trade-offs, and descopes: see [NOTES.md](NOTES.md).
