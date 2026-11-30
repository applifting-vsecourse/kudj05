# Quacker — starter template

Full-stack teaching template: pnpm monorepo with two apps.

- `apps/backend` — NestJS + Prisma + Postgres. Auth: BetterAuth (mounted at `/api/auth/*`, treat as a black box). API docs: Swagger at `/api/docs`.
- `apps/frontend` — React + Vite + TanStack Router/Query, Tailwind + shadcn/ui, `ky` + `zod` API client. Feature folders under `src/features/`.

The worked example is the quack feed: `Quack` model → seed → repository → service → `GET`/`POST /api/quacks` (DTO-validated, author taken from the session) → zod schema → TanStack Query → list page + post form. Copy its pattern for new features.

**Before writing or changing any UI, read [`DESIGN.md`](DESIGN.md).** It is a contract, not a suggestion — it exists to stop generated screens drifting into generic nested cards.

## Commands

- `pnpm dev` — everything: env files, Postgres (Docker), migrate, seed, both dev servers
- `pnpm check-all` — lint + type-check + tests + build (same as CI)
- `pnpm backend test` / `pnpm frontend test:ci` — unit tests
- `pnpm backend test:int` — integration tests (`*.int-spec.ts`) over HTTP against the separate `quacker_test` database; they wipe it
- `pnpm frontend test:e2e` — Playwright against the running app (needs the seed accounts)
- `pnpm backend prisma:migrations:run` — create/apply migrations after schema changes

## Conventions

Before changing the data model or the structure of the app, check the index of architecture decisions in [`docs/adr/README.md`](docs/adr/README.md).

Deliberately sparse — this file grows as the team learns what it expects from generated code. Add rules here when you find yourself repeating the same review feedback.

### UI controls come from the kit

Need a control that isn't in `src/components/ui/`? Add it with `pnpm dlx shadcn@latest add <name>` — don't hand-roll one in a feature folder, even where a native input would do the job. One accessibility implementation to reason about beats a per-control judgement call.

The CLI puts `shadow-xs`/`shadow-sm` on inputs, textareas and cards. [`DESIGN.md`](DESIGN.md) keeps shadows for things that genuinely float — dialogs, dropdowns, toasts. Strip them.

### UI copy is English

Every string a user can see or hear is English, sentence case: labels, placeholders, empty states, errors, `aria-label`s. A story or a conversation in Czech is the language of the spec, not of the product — don't translate existing copy, and when a story quotes UI text, quote the English string.

### Invariants live in the database

A rule like "one vote per person" or "one like per user" is a primary key or a unique constraint, not just a check in the service — double clicks and two tabs race past any check. Counts that can be computed (votes, likes, replies) are computed from rows, never stored as a number that has to be kept in sync.

### Ownership is enforced on the server

Who may change or delete a row is decided from the session, inside the write itself (`WHERE id AND userId`), never only by hiding the button. A request for someone else's row gets 403, a missing one 404.

### Roles come from the session, and every permission rule has a test that can fail

A role widens a rule, it doesn't replace it: "the owner, or an admin/moderator" is one condition in the service, with the role read from `@User()`, never from the URL or body. A whole route for one role is `@Roles(...)` + `RolesGuard` after `AuthenticatedUserGuard` (401 before 403). The UI hides controls by the same role, but only for convenience.

Each permission rule gets an E2E test with one page per account (`browser.newPage()`) that checks both sides — the allowed role succeeds, a regular user gets 403 — and was seen to fail with the check switched off.

### The app is already running

Assume the dev servers are up. If something is listening on the app's ports, that is this application: use it. Don't start a second instance, don't restart it, don't run `pnpm dev`.

Don't reach for the browser to check your own work. Tests and type-checks are the evidence; open the running app when asked to, not on your own initiative.
