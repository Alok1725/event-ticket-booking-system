# Stubline: Event Ticket Booking System

A full-stack ticket booking app built test-first. Users browse and search
upcoming events, book tickets and cancel them. Admins create, edit and delete
events and add seats. The server makes sure two people can never buy the same
last seat.

**Live demo:** https://stubline-seven.vercel.app (API: https://server-theta-five-44.vercel.app/api/health)

Register an account to book tickets. The free database scales to zero when idle,
so the first request after a quiet spell can take a few seconds.

## Features

**Everyone signed in**
- Browse upcoming events, or search by name, venue, category, date range and price range.
- Book one or more tickets. Sold-out and started events cannot be booked.
- See your bookings, newest first, and cancel a booking until its event starts.

**Admins**
- Create, edit and delete events, and add seats to an event.
- An event that has bookings cannot be deleted.
- Admin screens are hidden from other users. The server also checks the role on every admin endpoint.

## Screenshots

**Upcoming events, with search and ticket-style cards**

![Upcoming events with the search form and event cards](docs/screenshots/01-events.png)

**Booking confirmation; the seat count updates straight away**

![Confirmation after booking two tickets](docs/screenshots/02-booking.png)

**My bookings: cancelling asks first, and the safe choice has focus**

![My bookings with the cancel confirmation open](docs/screenshots/03-my-bookings.png)

**Admin: editing an event in place**

![Manage events with the edit form open](docs/screenshots/04-admin.png)

**On a phone, each ticket stacks vertically**

<img src="docs/screenshots/05-mobile.png" alt="Events page on a narrow screen" width="320">

## Tech stack

| Part | Choice |
|---|---|
| API | Node.js, TypeScript (strict), Express 5, zod validation, JWT with bcryptjs |
| Database | PostgreSQL 18 with plain SQL (`pg`) and versioned SQL migrations |
| Client | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 8 |
| Tests | Vitest everywhere. Supertest against a real PostgreSQL for the API, React Testing Library for the client |
| Tooling | ESLint (strict type-checked), Prettier, GitHub Actions CI, Docker Compose for the local database |

## Project layout

```
server/       API: src/<feature>/ holds routes -> controller -> service -> repository
  migrations/ SQL files, applied in order and recorded in schema_migrations
  scripts/    migrate and seed-admin command-line tools
client/       React app: pages, API client, session store
docker/       Database init script (creates the test database)
prompts/      Raw AI session logs, unedited
```

## Design decisions

- **No overselling.** A booking takes seats with one conditional statement (shown here without its `updated_at` part):
  `UPDATE events SET seats_available = seats_available - $2 WHERE id = $1 AND seats_available >= $2 AND starts_at > $3`,
  where `$3` is the injected clock's time. Checking and taking happen together, so no request can slip in between. A
  `CHECK (seats_available >= 0)` constraint guards the data as a second line.
  Parallel-request tests prove it.
- **Cancelling returns seats exactly once.** Only the request that actually
  changes the booking's status gives the seats back, so a double-click cannot
  return seats twice.
- **Money in integer paise, times as `timestamptz`.** No floating-point money,
  and every time is an exact instant. The client shows it in the viewer's time zone.
- **One error shape.** Every error is `{ "error": { "code", "message" } }`
  with a stable code (for example `INSUFFICIENT_SEATS`), produced by one
  central error handler.
- **Permission before state.** Cancelling someone else's booking gives `403`
  before anything about that booking is revealed.
- **The server owns the rules.** The UI hides or disables what will fail
  (`canCancel`, sold-out, admin links), but every rule is enforced by the API.
- **Injected clock.** "Has this event started?" is decided against an
  injected clock, so tests control time.

## Running locally

Requirements: Node.js 26 (see `.nvmrc`) and Docker.

```bash
git clone https://github.com/Alok1725/event-ticket-booking-system.git
cd event-ticket-booking-system
docker compose up -d                 # PostgreSQL on localhost:5432

cd server
cp .env.example .env                 # then set JWT_SECRET and ADMIN_PASSWORD
npm ci
npm run migrate                      # creates the tables
npm run seed:admin                   # creates or updates the admin account
npm run dev                          # API on http://localhost:3000

# in a second terminal
cd client
npm ci
npm run dev                          # app on http://localhost:5173
```

Vite forwards `/api` to the API, so the browser sees a single origin.
Register a normal account in the app, or sign in with the `ADMIN_EMAIL` and
`ADMIN_PASSWORD` from `server/.env`.

## Tests

```bash
cd server && npm test                # needs the Docker database (uses ticketing_test)
cd client && npm test
npm run test:coverage                # in either folder: coverage report in coverage/
```

### Test report

| Suite | Test files | Tests | Statements | Branches | Functions | Lines |
|---|---|---|---|---|---|---|
| Server | 36 | 238 passed | 100% | 100% | 100% | 100% |
| Client | 17 | 176 passed | 100% | 98.6% | 100% | 100% |

- Coverage thresholds are enforced in both `vitest.config.ts` files.
- CI runs lint, a format check, type checks, the tests with coverage, and a
  build for both apps on every push.
- Each CI run uploads the JUnit and coverage reports as artifacts
  (`server-reports`, `client-reports`).

## API

All endpoints are under `/api`. All except `health`, `register` and `login`
need `Authorization: Bearer <token>`.

| Method | Path | Who | Success | Notable errors |
|---|---|---|---|---|
| GET | `/health` | anyone | 200 | |
| POST | `/auth/register` | anyone | 201 + session | 400, 409 `EMAIL_TAKEN` |
| POST | `/auth/login` | anyone | 200 + session | 401 `INVALID_CREDENTIALS` |
| GET | `/events` | user | 200, upcoming events | |
| GET | `/events/search?name&venue&category&from&to&minPrice&maxPrice` | user | 200 | 400 |
| POST | `/events` | admin | 201 | 400 `EVENT_IN_PAST`, 409 `EVENT_CODE_TAKEN` |
| PUT | `/events/:id` | admin | 200 | 400 `SEATS_NOT_EDITABLE`, 404 |
| DELETE | `/events/:id` | admin | 204 | 404, 409 `EVENT_HAS_BOOKINGS` |
| POST | `/events/:id/add-seats` | admin | 200 | 400, 404 |
| POST | `/events/:id/book` | user | 201 | 404, 409 `INSUFFICIENT_SEATS` / `EVENT_STARTED` |
| GET | `/bookings/me` | user | 200, newest first, with `canCancel` | |
| POST | `/bookings/:id/cancel` | owner | 200 | 403 `NOT_BOOKING_OWNER`, 404, 409 `BOOKING_ALREADY_CANCELLED` / `EVENT_STARTED` |

Notes:
- Prices are whole paise.
- Times are ISO 8601 with an offset.
- Missing or bad tokens give `401 UNAUTHENTICATED`; a wrong role gives `403 FORBIDDEN`.

## Deployment (Vercel + Neon)

The app is deployed as two Vercel projects from this one repository, with a
free Neon PostgreSQL database.

1. **Database.** Create a Neon project. From your machine, run the migrations
   and seed the admin against Neon's direct connection string:
   `DATABASE_URL=<neon-direct-url> npm run migrate`, then
   `DATABASE_URL=<neon-direct-url> npm run seed:admin`, from `server/`. The other
   values (JWT_SECRET, ADMIN_*) come from `server/.env`. A variable set on the
   command line wins over `.env`.
2. **API project.** Import the repo into Vercel with Root Directory `server`.
   Vercel runs `npm run build` (tsc), then serves the Express app as a function
   from `server/index.js`, which loads the compiled `dist/`. The entry is plain
   JavaScript because Vercel's own TypeScript check resolves dual ESM/CommonJS
   packages (such as helmet) the wrong way.
   - Set `DATABASE_URL` to Neon's pooled connection string.
   - Set `JWT_SECRET` to a long random value.
3. **Client project.** Import the repo again with Root Directory `client`.
   `client/vercel.json` rewrites `/api/*` to the API project and every other
   path to `index.html`, so the browser sees one origin and needs no CORS.

Every API response sends `Cache-Control: no-store`, so no CDN can store one
user's data and serve it to another.

## Known limitations

- **Started events in the admin screen.** Admins may edit and add seats to an
  event that has started (the API allows it), but the admin list only shows
  upcoming events. A fix would be an admin-only list that includes started
  events.
- **Free hosting.** The Neon database scales to zero when idle, so the first
  request after a quiet spell is slower.
- **Session storage.** The login token is kept in `localStorage`, which any
  script on the page can read. That makes preventing XSS essential: React
  escapes output, and the API sends security headers.

## My AI Usage

I built this project with **Claude Code** (Anthropic's coding agent) in VS Code.
The AI wrote most of the code. I set the rules, made the decisions, reviewed
every phase and approved every push. This section says plainly who did what.

> Drafted by Claude Code at my request from the project history, then reviewed by me.

### How the work was run
- **Plan first.** The AI proposed an architecture and a phased plan, and I
  approved it before any code was written. I later split the frontend phase
  in two to keep the pace.
- **Small phases.** At the end of each phase the AI ran all tests and
  explained what it built, why, and what it rejected. It then asked me three
  interview-style questions, which I answered. It showed a local demo, which
  I tried myself. Nothing was pushed until I approved.
- **Strict TDD.** Every behaviour started as a failing test commit (`test:`),
  then the smallest change that passes (`feat:`/`fix:`), then a
  `refactor:` when needed. Commits were never squashed, rebased, amended or
  backdated.
- **Traceable commits.** Each commit message says what the AI did ("AI wrote
  the tests; reviewed by me.") and carries a `Co-authored-by: Claude Code` trailer.
- **Raw logs.** The Claude Code session logs are in `prompts/`, unedited.
  I copied them near the end, so the last few messages are not included.

### What the AI did
- Wrote the code, tests, migrations, CI workflow, commit messages and this
  README draft.
- Checked current library versions and setup steps on npm and in the official
  docs before installing, instead of relying on memory. For example: React
  Router 8 needs a newer Node.js, and Express on Vercel must be found at one of
  a few fixed entry paths.
- Ran every test suite, lint, type check and build before each commit, and
  ran the phase demos.
- Did the deployment work it could do from my machine:
  - Linked my Neon project with the Neon CLI, ran the migrations and created
    the admin there.
  - When the first Vercel build failed, read Vercel's own builder code to find
    the cause. Vercel's type-check resolves packages that ship both ESM and
    CommonJS (such as helmet) the wrong way. The fix was a plain JavaScript
    entry over our compiled output.
  - Tested the deployed API and site end to end.

### What I decided and did
- The working rules above, and the security rules: no secrets, `.env`,
  builds or coverage output in git.
- Product rules the brief left open:
  - Cancelling someone else's booking is `403`, admins included.
  - Admins may edit and add seats to events that have started.
  - An edit may not *move* an event's start into the past.
- Technical choices put to me as options: upgrading to Node 26 LTS for React
  Router 8, splitting phase 7, and deploying on Vercel with Neon, with the
  API on Vercel too.
- Created the Neon and Vercel accounts and projects, set the production
  secrets in their dashboards and deployed. I also took the screenshots and
  copied the session logs.
- At the deadline I left one open item to the AI's judgement: an admin view
  of events that have already started. It recorded it as a scope cut, not as
  done. The API allows editing those events, but the admin list shows only
  upcoming ones (see Known limitations).

### Where the process slipped, and how it was handled
When the AI got ahead of the tests, it said so and fixed it forward. Each case
is recorded in its commit message:
- **Code before its test.** Code written ahead of its test was removed and then
  brought back test-first. Where that wasn't practical, a later test commit says
  it "passes from the start" and only closes a coverage gap.
- **Wrong test expectations.** For example, the error code for a blocked delete,
  and a date format with an extra comma. These were corrected in the GREEN commit
  and explained there.
- **Found only on the live site.** The scaffold's page title ("Ticket Stub")
  was never renamed, and was caught only after deployment.
- **An unmentioned change.** The commit fixing that title also carried a
  README edit its message does not mention, because the AI's commit script
  staged every change. The no-amend rule meant it was left as it was and
  disclosed instead.

By the numbers, at the time of writing: 197 commits, of which 86 are `test:`,
82 are `feat:`/`fix:` and 11 are `refactor:`.

## AI session logs

`prompts/` holds the raw, unedited Claude Code session logs from building this
project: the main session plus the logs of the helper agents it started.
`.gitattributes` stores them as-is, with no line-ending conversion.
