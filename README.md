# Admit: Event Ticket Booking System

A full-stack ticket booking app. People sign up, browse upcoming events, search and filter them, book
tickets, and cancel bookings until the event starts. Admins create, edit and delete events and add seats.

- **Backend:** FastAPI + SQLAlchemy 2 (SQLite by default), JWT auth, bcrypt password hashing
- **Frontend:** React 19 + Vite + Tailwind CSS v4, React Router, Axios
- **Tests:** 139 backend tests with pytest, **97% line coverage**, written test-first (TDD)

---

## Contents

1. [Features](#features)
2. [Screenshots](#screenshots)
3. [Tech stack](#tech-stack)
4. [Project structure](#project-structure)
5. [Running it locally](#running-it-locally)
6. [API reference](#api-reference)
7. [Design decisions](#design-decisions)
8. [Test report](#test-report)
9. [My AI Usage](#my-ai-usage)

---

## Features

**Customers**
- Register and log in (JWT stored in the browser; the session ends when the token expires).
- **Dashboard ("What's on")**: upcoming events as ticket-style cards with a photo, date, venue, price
  and seats left. A **Next up** spotlight shows the soonest event you can still book.
- **Search and filters**: by name, venue, category, price range and date range. Filters live in the URL,
  so a filtered view can be bookmarked or shared. Text inputs are debounced.
- **Custom date-range calendar** with keyboard support (arrows, Page Up/Down, Home/End).
- **Booking dialog**: choose 1 to "seats left" tickets and see the total before booking.
- **My bookings**: confirmed and cancelled bookings, newest first, with a cancel button while the
  event hasn't started.

**Admins**
- Create, edit and delete events (events that already have bookings can't be deleted).
- Add seats to an event.
- Overview of upcoming events, seats on sale and sold-out events.

**Business rules enforced by the backend**
- You can't book an event that has started, or more tickets than are left (`409 Conflict`).
- Ticket counts must be whole numbers from 1 to 1,000,000; `"2"`, `2.0` and `true` are rejected (`422`).
- Seats are reserved with a single conditional `UPDATE`, so two people can never buy the last seat.
- A booking can be cancelled once, only by its owner, and only before the event starts. The seats go
  back on sale straight away.
- Admins can't be created through the public API; they're created with a server-side script.

---

## Screenshots

Captured from the running app at 1440 px wide, with the demo data from `seed_events`.

**Login**
![Login page](docs/screenshots/login.png)

**Dashboard:** "What's on" with at-a-glance figures, the Next up spotlight and event cards
![Dashboard with Next up spotlight and event cards](docs/screenshots/dashboard.png)

**Search and filters, with the custom date calendar open**
![Search filters with the date calendar open](docs/screenshots/filters-calendar.png)

**Booking dialog:** choose tickets and see the total before booking
![Booking dialog with ticket count and total](docs/screenshots/booking.png)

**My bookings:** confirmed and cancelled bookings, with cancel while the event hasn't started
![My bookings page](docs/screenshots/my-bookings.png)

**Admin: manage events**
![Admin event management table](docs/screenshots/admin.png)

**Admin: edit an event**
![Admin edit event dialog](docs/screenshots/admin-edit.png)

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| API | FastAPI | Request validation with Pydantic, automatic OpenAPI docs at `/docs` |
| ORM / DB | SQLAlchemy 2 + SQLite | Zero setup locally; `DATABASE_URL` can point at PostgreSQL instead |
| Auth | PyJWT + bcrypt | Stateless bearer tokens; passwords hashed with bcrypt |
| Tests | pytest, pytest-cov, httpx `TestClient` | Fast API-level tests against an isolated test database |
| UI | React 19, React Router 7 | Routes with guards for guests, users and admins |
| Styling | Tailwind CSS v4 | Design tokens in `src/index.css` (`@theme`) |
| HTTP | Axios | One client with the auth header and error normalisation |
| Lint | oxlint | Fast JS/JSX linting |

---

## Project structure

```
ticket-booking/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, routers
│   │   ├── config.py          # settings from environment variables
│   │   ├── database.py        # engine, session, get_db dependency
│   │   ├── models.py          # User, Event, Booking
│   │   ├── security.py        # bcrypt + JWT helpers
│   │   ├── deps.py            # get_current_user, require_admin
│   │   ├── routers/           # thin HTTP layer: auth, events, bookings
│   │   ├── schemas/           # Pydantic request/response models
│   │   ├── services/          # business logic; raises domain exceptions
│   │   └── scripts/           # create_admin, seed_events
│   ├── tests/                 # 139 pytest tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── public/images/events/  # event photos (Unsplash License)
│   ├── src/
│   │   ├── api/               # Axios client + endpoint functions + error helper
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── hooks/             # useEvents, useNow
│   │   ├── lib/               # formatting, validation, event rules
│   │   ├── components/        # EventCard, BookModal, DatePicker, Modal, …
│   │   └── pages/             # Login, Register, Dashboard, MyBookings, AdminEvents
│   └── .env.example
├── docs/
│   ├── test-report.txt        # full pytest output with coverage
│   └── screenshots/
└── prompts/                   # AI chat history (see "My AI Usage")
```

---

## Running it locally

### Prerequisites

- **Python 3.11+** (developed on 3.14)
- **Node.js 20.19+ or 22.12+** (required by Vite 8; developed on Node 24)

### 1. Backend (http://localhost:8000)

```bash
cd backend
python -m venv .venv

# activate it
.venv\Scripts\activate          # Windows (PowerShell / cmd)
source .venv/bin/activate       # macOS / Linux

pip install -r requirements.txt
```

**Configuration.** Settings are read from **environment variables**, and every one has a working
default for local development (see `backend/.env.example`). The `.env` file is *not* loaded
automatically, so set variables in your shell if you want to change them:

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./tickets.db` | Any SQLAlchemy URL |
| `SECRET_KEY` | `dev-secret-change-me` | Use a random value of 32+ characters outside local dev |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Token lifetime |

```bash
# example (PowerShell):  $env:SECRET_KEY = "a-long-random-string-of-at-least-32-chars"
# example (bash):        export SECRET_KEY="a-long-random-string-of-at-least-32-chars"
```

**Create an admin and some demo events** (the tables are created automatically):

```bash
python -m app.scripts.create_admin --name "Admin" --email admin@example.com   # prompts for a password
python -m app.scripts.seed_events                                              # safe to run again
```

**Start the API:**

```bash
uvicorn app.main:app --reload
```

- Health check: http://localhost:8000/api/health
- Interactive API docs: http://localhost:8000/docs

### 2. Frontend (http://localhost:5173)

```bash
cd frontend
npm install
cp .env.example .env            # Windows: copy .env.example .env
npm run dev
```

Open http://localhost:5173. Register a normal account, or log in with the admin you created to see
**Manage events**.

> The dev server is pinned to port **5173** because that's the only origin the backend's CORS policy
> allows. If 5173 is taken, free it rather than letting Vite pick another port.

| Frontend variable | Default | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8000/api` | Backend base URL |
| `VITE_CURRENCY` | `INR` | ISO 4217 code for prices |
| `VITE_PRICE_LOCALE` | `en-IN` | Locale used to format prices |

Other scripts: `npm run build` (production build into `dist/`), `npm run preview`, `npm run lint`.

### 3. Run the tests

```bash
cd backend
python -m pytest                                  # all tests
python -m pytest --cov=app --cov-report=term      # with coverage
```

Tests run against an in-memory SQLite database and never touch `tickets.db`.

---

## API reference

All routes are under `/api`. Unless noted, they need an `Authorization: Bearer <token>` header.

| Method | Path | Who | Description |
|---|---|---|---|
| `GET` | `/api/health` | anyone | Health check |
| `POST` | `/api/auth/register` | anyone | Create a user account (always role `user`) |
| `POST` | `/api/auth/login` | anyone | Email + password → access token |
| `GET` | `/api/auth/me` | user | The current user |
| `GET` | `/api/events` | user | Upcoming events, soonest first |
| `GET` | `/api/events/search` | user | Filter upcoming events: `q`, `venue`, `category`, `min_price`, `max_price`, `date_from`, `date_to` |
| `POST` | `/api/events` | admin | Create an event |
| `PUT` | `/api/events/{id}` | admin | Replace an event |
| `DELETE` | `/api/events/{id}` | admin | Delete an event (`409` if it has bookings) |
| `POST` | `/api/events/{id}/add-seats` | admin | Add seats to an event |
| `POST` | `/api/events/{id}/book` | user | Book `{"tickets": n}` |
| `GET` | `/api/bookings/me` | user | Your bookings, newest first, each with its event and `can_cancel` |
| `POST` | `/api/bookings/{id}/cancel` | owner | Cancel a booking and return its seats |

Common errors: `401` missing or invalid token, `403` admin only, `404` not found (another user's
booking also returns `404`), `409` business-rule conflict, `422` invalid input.

---

## Design decisions

- **Thin routers, fat services.** Routers only translate HTTP to service calls. Services raise domain
  exceptions (`InsufficientSeats`, `EventAlreadyStarted`, …), and routers map them to status codes.
- **No overselling, no double refunds.** Booking, cancelling and adding seats each use one conditional
  `UPDATE … WHERE seats_available >= :n` (or `WHERE status = 'confirmed'`), so the database decides
  atomically and no check-then-write race exists.
- **Prices are snapshotted.** A booking stores its `total_price`, so later price changes don't affect it.
- **No N+1 queries.** "My bookings" eager-loads events (`selectinload`), so it costs a fixed number of
  queries however many bookings a user has.
- **The UI mirrors the rules but never replaces them.** The frontend disables Book for sold-out or
  started events, but the server has the final say. A `409` is shown in the dialog and the list refreshes.
- **Accessibility.** Native `<dialog>` for modals (focus trap, Escape), labelled form fields with inline
  errors, keyboard-operable calendar, visible focus rings, and support for `prefers-reduced-motion`.
- **TDD.** The history follows red → green → refactor: a `test:` commit with failing tests, then the
  `feat:`/`fix:` commit that makes them pass, then `refactor:` commits.

---

## Test report

**139 passed, 0 failed, 97% line coverage**, from `python -m pytest -v --cov=app`. The full output,
with every test name, is in [`docs/test-report.txt`](docs/test-report.txt).

| Test file | Tests | Covers |
|---|---:|---|
| `test_auth_register.py` | 6 | Registration, validation, duplicate email |
| `test_auth_login.py` | 4 | Login, wrong password, unknown email (same message), case-insensitive email |
| `test_auth_protected.py` | 4 | Missing, invalid and expired tokens |
| `test_auth_create_admin.py` | 5 | Creating admins: role, email normalisation, duplicate emails, admin can manage events |
| `test_events_create.py` | 11 | Create event, validation, unique code |
| `test_events_list.py` | 4 | Upcoming events only, ordering |
| `test_events_search.py` | 21 | Name, venue, category, price range, date range |
| `test_events_update.py` | 6 | Edit event, not found, code clash |
| `test_events_delete.py` | 4 | Delete, blocked when bookings exist |
| `test_events_add_seats.py` | 17 | Add seats, validation, concurrent updates |
| `test_bookings_create.py` | 23 | Booking, seat limits, strict ticket validation, started events |
| `test_bookings_me.py` | 11 | Own bookings only, ordering, no N+1 queries |
| `test_bookings_cancel.py` | 11 | Cancel, ownership, already cancelled, started events |
| `test_scripts_create_admin.py` | 5 | Admin creation script |
| `test_scripts_seed_events.py` | 5 | Demo data script |
| `test_db_types.py` | 1 | Timezone-aware datetime column |
| `test_health.py` | 1 | Health check |
| **Total** | **139** | |

```
Name                              Stmts   Miss  Cover
-----------------------------------------------------
app\routers\auth.py                  26      0   100%
app\routers\bookings.py              32      0   100%
app\routers\events.py                44      0   100%
app\services\auth_service.py         27      0   100%
app\services\booking_service.py      63      0   100%
app\services\event_service.py        95      3    97%
app\models.py                        40      0   100%
app\security.py                      14      0   100%
...                                 (see docs/test-report.txt)
-----------------------------------------------------
TOTAL                               553     15    97%
======================= 139 passed in 94.16s =========================
```

---

## My AI Usage

I used three AI tools on this project, each for a different job. Every line that went in was read,
run and tested by me. The AI sped up the work, but the decisions and the final review were mine.

### Tools I used

| Tool | What I used it for |
|---|---|
| **Google Gemini** | Understanding the problem and planning the project flow before writing code |
| **Claude (Claude Code, Anthropic)** | Writing code with me: test-first backend features, refactors, debugging failing tests, and frontend UI work |
| **GitHub Copilot** | Debugging inside the editor |

### How I used them

**Gemini: understanding the brief and planning.** Before writing any code I used Gemini to work
through the requirements and turn them into a plan: the entities (users, events, bookings), the user
and admin flows, which endpoints were needed, and the order to build them in (auth → events →
search → booking → cancellation → frontend). It helped me check my own understanding of the project
and decide how to approach it.

**Claude: writing code, test-first.** Most of the code was written together with Claude in Claude Code.
The typical loop was:
1. Write the failing tests for one small behaviour, e.g. "search by price range is inclusive"
   (`test:` commit).
2. Implement the smallest change that passes them (`feat:` / `fix:` commit).
3. Refactor once green, e.g. extracting `EventService` and `AuthService`, or splitting
   `BookingService.book` into load, reserve and persist steps (`refactor:` commits).

Specific things Claude helped with:
- **Backend boilerplate and features:** FastAPI routers, Pydantic schemas, SQLAlchemy models and the
  service layer for auth, events, search and bookings.
- **Tests:** many of the pytest tests, including edge cases I hadn't thought of, such as strict ticket
  validation (`"2"`, `2.0`, `true`), events that started a minute ago, and N+1 query checks.
- **Concurrency fixes:** replacing check-then-write code with atomic conditional `UPDATE`s, so seats
  can't be oversold and a booking can't be refunded twice.
- **Debugging failing test runs.** Some real examples:
  - a route decorator I had deleted by accident;
  - a duplicate `BookRequest` class silently overriding the strict one;
  - a `return` with no value;
  - an "event already started" check nested under `if event is None`;
  - missing imports.

  Claude also found a security gap: any user could cancel anyone's booking.
- **Frontend:**
  - Setting up the folder structure.
  - Fixing modals that weren't centred: Tailwind's reset removed the `<dialog>`'s `margin: auto`.
  - Layout fixes on the dashboard header.
  - Event photos, page and list animations, and custom cursors.
  - A fully custom, keyboard-accessible date-range calendar to replace the browser's default one.
- **Docs:** generating the test report and drafting this README.

**Copilot: debugging in the editor.** I used GitHub Copilot inside my editor while debugging: asking
about errors and stack traces, and for inline suggestions while fixing issues.

### Transparency

- **Commits:** AI co-authorship is recorded with `Co-authored-by` trailers in the commit messages. To
  list them:
  ```bash
  git log --format="%h %s%n  %(trailers:key=Co-authored-by,valueonly)"
  ```
- **Chat history:** the unedited chat history is in the [`prompts/`](prompts/) folder, as public
  share links for Claude and Gemini plus the Claude Code session transcript.

### Reflection

**What worked well**
- **Speed on the repetitive parts.** Routers, schemas, fixtures and many near-identical test cases
  took minutes instead of hours, which left me more time for the rules that actually matter.
- **TDD with an AI fits well.** Writing the failing test first gave Claude a precise target. When the
  tests went green I knew the change did what I asked, not just something plausible.
- **A second pair of eyes.** When tests failed, the AI was quick at reading tracebacks and spotting
  small mistakes, like a missing import, a duplicate class or a misplaced `if`. It also pointed out
  issues beyond the failing test, like the cancel-ownership bug and race conditions in seat updates.

**What I had to watch**
- **AI output isn't automatically right.** I reviewed every change, ran the full test suite after each
  one, and checked UI changes in the browser. Some suggestions needed correcting or simplifying.
- **Decisions stayed mine.** For example, which HTTP status to return for a business-rule conflict,
  or whether admins may create events in the past. The AI suggested options; I chose.
- **Understanding over copy-paste.** Using Gemini to understand the flow first meant I could judge
  the code Claude produced instead of accepting it blindly, and explain any part of it.

Overall, AI made me faster and pushed me toward better practices: smaller commits, more edge-case
tests, atomic database updates. The responsibility for what shipped is mine.
