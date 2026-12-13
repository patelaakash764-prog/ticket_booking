# Stubby — Event Ticket Booking System

A full-stack event ticket booking app built for the TDD kata.

- **Backend:** Node.js + TypeScript + Express, SQLite file database (`better-sqlite3`), JWT auth, Jest + Supertest
- **Frontend:** React (Vite) + Tailwind CSS + React Router, Vitest
- **Roles:** `user` (browse, book, cancel own bookings) and `admin` (add / update / delete events, add seats)

## Project layout

```
backend/    Express API (src/), tests (tests/), .env.example
frontend/   React SPA (src/), .env.example
prompts/    Put your exported AI chat history here (required by the kata)
TEST_REPORT_backend.txt, TEST_REPORT_frontend.txt
```

## Setup

Requires **Node.js 20, 22, 24 or newer**. `better-sqlite3` ships prebuilt binaries for these, so no Python or C++ build tools are needed.

**Windows troubleshooting:** if `npm install` fails with `gyp ERR! find Python` or `EPERM ... rmdir`, delete the `node_modules` folder (close your editor / pause antivirus or OneDrive sync on the project folder first), then run `npm install` again.

### 1. Backend

```bash
cd backend
cp .env.example .env        # then edit JWT_SECRET (a .env is already included in the zip)
npm install
npm run seed                # creates the admin account + 5 demo events
npm run dev                 # http://localhost:4000
```

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | API port | `4000` |
| `JWT_SECRET` | **Required**, min 16 chars. Signs tokens | – |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `DATABASE_PATH` | SQLite file location | `./data/tickets.db` |
| `BCRYPT_ROUNDS` | Password hashing cost | `10` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma separated | `http://localhost:5173` |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Admin created by `npm run seed` and on server start | `admin@example.com` / `Admin@12345` |

Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

### 2. Frontend

```bash
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:5173
```

Log in as the admin (`admin@example.com` / `Admin@12345`) to manage events, or sign up as a normal user.

### Production build

```bash
cd backend  && npm run build && npm start
cd frontend && npm run build        # static files in frontend/dist
```

## Running tests

```bash
cd backend  && npm test             # or npm run test:coverage
cd frontend && npm test
```

Tests use a **temporary file-backed SQLite database** per suite (never in-memory) and an injected clock, so "event already started" rules are tested deterministically.

## API

All routes except `register`, `login` and `health` need `Authorization: Bearer <token>`.

| Method | Route | Access | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{name, email, password}` – always creates role `user` |
| POST | `/api/auth/login` | public | returns `{token, user}` |
| GET | `/api/events` | user | upcoming events, soonest first |
| GET | `/api/events/search` | user | `q, venue, category, from, to, minPrice, maxPrice` |
| POST | `/api/events` | admin | `{code,name,venue,category,dateTime,price,seats}` |
| PUT | `/api/events/:id` | admin | partial update; `seats` = seats available |
| DELETE | `/api/events/:id` | admin | refused (409) while confirmed bookings exist |
| POST | `/api/events/:id/add-seats` | admin | `{seats: 50}` |
| POST | `/api/events/:id/book` | user | `{tickets: 2}` |
| GET | `/api/bookings/me` | user | own bookings, newest first |
| POST | `/api/bookings/:id/cancel` | owner | returns tickets to the event |

Errors are `{ "error": "message" }` with 400 / 401 / 403 / 404 / 409.

### Business rules (all covered by tests)

- Event codes are unique (case-insensitive); create/update with a taken code → **409**
- `tickets` must be a whole number ≥ 1 and ≤ seats available, otherwise **400** and seats are unchanged
- Past / started events cannot be booked
- A booking stores user, event, tickets, total (price at booking time × tickets), booking time and status
- Only the booking owner may cancel, only before the event starts, never twice; cancelling returns the seats
- Booking and cancelling run in SQL transactions, so seat counts cannot go negative or be returned twice

## Design notes

Backend follows a small layered design: routes (HTTP only) → services (business rules, one class per concern) → SQLite. Dependencies (DB, config, clock) are injected through `createApp`, which is what makes the tests simple and deterministic. The UI is a "box office" look: ticket-shaped cards with a perforated stub, yellow price tags, one violet action colour.

## Screenshots

> Add your own screenshots here after running the app (login, events list, booking dialog, My Bookings, Admin).

## Test report

Latest run (full output in `TEST_REPORT_backend.txt` and `TEST_REPORT_frontend.txt`):

- Backend: **3 suites, 48 tests passed**, ~98% statement coverage
- Frontend: **8 tests passed**

## TDD & Git workflow

Write each failing test first, commit it (`test: ...`), make it pass (`feat: ...`), then refactor (`refactor: ...`). Commit with the AI co-author trailer whenever AI helped:

```
Co-authored-by: AI Tool Name <AI@users.noreply.github.com>
```

## My AI Usage

> **Fill this in truthfully before submitting.** The kata requires it, and you will be asked about it in the interview.

- **Tools used:** _e.g. Claude (claude.ai), …_
- **How I used them:** _What you asked for (e.g. initial project scaffold, test cases, UI), and what you changed or wrote yourself._
- **Reflection:** _What worked, what the AI got wrong, what you reviewed or fixed, and how it changed your workflow._

Chat history is exported unedited to `prompts/` (see `prompts/README.md`).
