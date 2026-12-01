# Fabulosa Books calendar scheduler

The reference app for the ten-part tutorial in [`../../html`](../../html/index.html). A manager works in a weekly calendar. The rules and a deterministic fill build each week, and a model reviews fairness and drafts the staff note. Nothing is sent without the manager.

Next.js 16, AI SDK 7, Neon Postgres, and the Vercel AI Gateway. The staff names are real first names; their availability and limits are examples.

## Run it locally

```bash
npm install
npm run dev
```

Without `DATABASE_URL`, the app keeps its data in memory, and it resets when the server restarts. Sign-in needs `MANAGER_PASSWORD` in `.env.local`. The model calls need `VERCEL_OIDC_TOKEN`, which `vercel env pull` writes.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app. |
| `npm run build` | Builds the app for production. |
| `npm run typecheck` | Checks the types. |
| `npm test` | Runs the tests. |
| `npm run db:setup` | Creates the Neon tables and loads the example staff, rules and holidays. |
| `node scripts/snippets.ts` | Rewrites the tutorial's code blocks from this app's source. |
| `node scripts/snippets.ts --check` | Exits 1 if any block is out of date. |

## Layout

- `app/`: pages and server actions
- `components/`: the calendar grid
- `lib/`: rules, fill, requests, fairness, announcements, storage and sign-in
- `tests/`: Vitest tests
- `scripts/`: setup and tutorial tools

## Deploy

See Part 10 of the tutorial.
