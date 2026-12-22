# TaskFlow AI

**V2** adds a calendar, board, searchable workspace, deadline alerts, analytics and theme settings. Read the [upgrade report](docs/V2-UPGRADE-REPORT.md) for setup, verification and trade-offs. Compare [baseline](docs/before/) and [updated screens](docs/v2/) or watch the [Chromium walkthrough](docs/v2/demo/walkthrough.webm). Read the [final QA assessment](docs/FINAL-QA.md) for verified coverage, development advisories and remaining limitations.

An AI-assisted task and productivity manager. Users organise work into tasks with priorities, deadlines, categories and subtasks, track progress on a live dashboard, and use an AI assistant to draft task descriptions and break large tasks into steps. Every AI suggestion is reviewed by the user before anything is saved.

Built as the practical assignment for the **Graduate Software Engineer Trainee – Full-Stack & AI Engineering** role at **SyncSaS Technologies**.

> **SyncSaS Technologies GitHub organization (unverified):** `https://github.com/syncsas`
>
> **Live demo:** not deployed yet. See [Deployment](#deployment) for the steps.
>
> **Repository:** https://github.com/sama-adithya-reddy/syncsas-task-manager

![Dashboard](docs/screenshots/05-dashboard.png)

---

## Contents

- [Problem statement](#problem-statement)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Key technical decisions](#key-technical-decisions)
- [Folder structure](#folder-structure)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [API overview](#api-overview)
- [Testing](#testing)
- [AI integration](#ai-integration)
- [Deployment](#deployment)
- [Screenshots](#screenshots)
- [Known limitations](#known-limitations)
- [AI tools used](#ai-tools-used)
- [External APIs and services](#external-apis-and-services)
- [Independent implementation](#independent-implementation)
- [Submission checklist](#submission-checklist)

---

## Problem statement

People juggle work across notes, chats and memory. Tasks lose their deadlines, large tasks stall because the first step isn't clear, and there's no single view of what is done, in progress or late.

TaskFlow AI addresses this with:

1. **One place for tasks**, with the fields that matter: status, priority, category, deadline and a checklist of subtasks.
2. **Fast discovery**: search, filters, sorting and pagination, so long lists stay usable.
3. **A dashboard computed from real data**: totals, completion rate, overdue work and upcoming deadlines.
4. **An AI assistant for getting started**: it drafts a description and proposes subtasks. The user stays in control: suggestions can be edited, regenerated or discarded, and nothing is saved without confirmation.

## Features

**Authentication**
- Register, log in, log out
- Passwords hashed with bcrypt (12 rounds)
- JWT authentication; sessions restored automatically on reload
- Protected routes on both client and server; expired tokens sign the user out
- Strict per-user authorization: users can only ever see or change their own tasks

**Task management**
- Create, view, edit and delete tasks (deletion asks for confirmation)
- Title, description, status (To Do / In Progress / Completed), priority (Low / Medium / High), category, deadline
- Subtasks: add, edit, tick off and remove, in the form or directly from the task list
- One-click complete and inline status changes, applied instantly with rollback on failure
- Overdue tasks highlighted

**Task discovery**
- Debounced search across title, description, category and subtasks
- Filters: status (including "pending"), priority, category, overdue
- Sorting: newest, oldest, deadline (soonest/latest, undated last), priority, title
- Server-side pagination with page-size control
- Filters live in the URL, so views can be bookmarked, shared and navigated with the back button

**Dashboard** (all values from MongoDB aggregation, no hard-coded data)
- Total, completed, in-progress, pending and overdue counts, each linking to the matching filtered list
- Completion percentage with a progress bar
- Status breakdown bar (colour-blind-safe palette, labelled)
- Open tasks by priority, top categories with progress
- Upcoming deadlines and overdue lists

**AI assistant**
- Generate a task description
- Break a task into actionable subtasks
- Review suggestions in an editable panel: edit text, remove individual subtasks
- Regenerate for a different suggestion, or discard
- Loading skeletons, error messages and a Retry button
- Suggestions are only added to the form when accepted, and only saved when the task is saved
- **AI suggestions panel on the dashboard**: picks an open task that has no steps yet (nearest deadline first), shows an AI breakdown to edit, regenerate or discard, and adds the steps to the task only when the user clicks **Add steps to task**
- Mock mode is clearly labelled in the sidebar and on every suggestion

**Quality**
- Responsive layout (sidebar on desktop, drawer on mobile)
- Accessible forms, keyboard-friendly modal with focus trap, screen-reader labels
- Toast notifications, loading, empty and error states throughout
- 133 automated tests (78 server, 55 client) plus selected Chromium workflows

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Axios, Tailwind CSS 4, Lucide React, React Hot Toast |
| Backend | Node.js (≥ 20), Express 5, JSON Web Tokens, bcryptjs, Zod 4, Helmet, CORS, express-rate-limit, Morgan |
| Database | MongoDB with Mongoose 9 (MongoDB Atlas compatible) |
| AI | Modular AI service: rule-based mock provider (default) and optional Anthropic Claude provider via `@anthropic-ai/sdk` |
| Testing | Jest, Supertest, mongodb-memory-server, Vitest, React Testing Library, user-event |
| Tooling | oxlint, GitHub Actions CI |
| Deployment targets | Vercel (frontend), Render (backend), MongoDB Atlas (database) |

## Architecture

```
React SPA (Vercel) ──HTTPS + Bearer JWT──▶ Express API (Render) ──▶ MongoDB Atlas
                                                 │
                                                 └──▶ AI service: mock (default) | Anthropic (optional, server-side key)
```

The backend is layered: **routes → middleware (rate limit, auth, Zod validation) → controllers → services → Mongoose models**. All database access and the ownership rule live in the services, so every task query is filtered by the user id taken from the verified JWT.

Details, including the security model, AI design, frontend state management and test strategy: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Key technical decisions

| Decision | Why | Trade-off |
|---|---|---|
| **Ownership enforced in the service layer**: every task query filters on `{ _id, user }`, with `user` taken from the verified JWT | One place to get right; a controller can't forget the check, and ids sent by the client are never trusted | Services take the user id as an argument everywhere |
| **404, not 403, for another user's task** | Doesn't reveal that the task id exists | Slightly less specific error for legitimate debugging |
| **Stateless JWT (Bearer header)** | Simple to scale and to deploy frontend and backend on different domains | Logout is client-side; a token stays valid until it expires (7 days by default) |
| **Zod for both env and request validation** | One schema gives parsing, types and readable field errors; bad config fails at startup, not at the first request | Another dependency alongside Mongoose's own validation |
| **Subtasks embedded in the task document** | Always read and written with their task; one query, atomic updates | Capped at 50 per task; not queryable on their own |
| **Compound indexes starting with `user`** (`user+createdAt`, `user+deadline`, `user+status`, …) | Every query is scoped to one user, so these serve list, filter, sort and dashboard queries | Extra write cost per index |
| **Dashboard computed with one aggregation (`$facet`)** | Numbers always come from the database, in a single round trip | Not cached; fine at personal-task scale |
| **AI behind a provider interface, mock by default** | Works with no API key, offline and in CI; Claude is switched on by an env variable. The key never reaches the browser | Mock output is template-based, not a language model |
| **AI endpoints never write to the database** | The user reviews, edits and accepts every suggestion; saving only happens through the normal task API, after an explicit click in the task form or the dashboard panel | One extra click for the user |
| **Filters, search, sort and page kept in the URL** | Views can be shared and bookmarked, and the back button works | Needed care to avoid race conditions between fast filter changes (fixed and regression-tested) |
| **Optimistic UI for status and subtask toggles, with rollback** | The interface feels instant | Rollback logic and a toast on failure |
| **Express 5** | Rejected promises in async handlers go to the error middleware automatically | Newer major version |

## Folder structure

```
.
├── client/                     React frontend (Vite)
│   ├── public/
│   ├── src/
│   │   ├── api/                Axios client and endpoint helpers
│   │   ├── components/
│   │   │   ├── ai/             AI assistant panel, mock-mode badge
│   │   │   ├── dashboard/      Stat tiles, status breakdown, deadline lists, AI suggestions panel
│   │   │   ├── layout/         App shell, route guards
│   │   │   ├── tasks/          Task row, filters, task form, subtask editor
│   │   │   └── ui/             Button, inputs, modal, badges, pagination, states
│   │   ├── context/            Auth context
│   │   ├── hooks/              useDebounce, useAiStatus
│   │   ├── pages/              Login, Register, Dashboard, Tasks, Not found
│   │   ├── utils/              Labels, date helpers
│   │   └── __tests__/          Vitest + React Testing Library
│   ├── vercel.json
│   └── .env.example
├── server/                     Express API
│   ├── src/
│   │   ├── config/             Env validation, MongoDB connection
│   │   ├── models/             User, Task
│   │   ├── validators/         Zod request schemas
│   │   ├── middleware/         Auth, validation, errors, rate limits
│   │   ├── services/           Business logic (+ ai/ providers)
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── utils/
│   │   ├── app.js              Express app factory
│   │   └── server.js           Entry point
│   ├── scripts/dev-memory.js   Run the API on an in-memory MongoDB
│   ├── tests/                  unit/ and integration/
│   └── .env.example
├── docs/
│   ├── API.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   └── screenshots/
├── .github/workflows/ci.yml    Tests, lint and build on every push
├── render.yaml                 Render blueprint for the API
├── package.json                Convenience scripts for the monorepo
└── README.md
```

## Getting started

### Prerequisites

- Node.js 20 or newer (developed on Node 24) and npm
- A MongoDB connection string (Atlas or local), **or** use the in-memory option below to try the app without one

### 1. Install

```bash
git clone <your-repository-url> taskflow-ai
cd taskflow-ai
npm run install:all          # installs server/ and client/ dependencies
```

### 2. Configure

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env     # optional locally; leave VITE_API_URL empty
```

Edit `server/.env` and set at least `MONGODB_URI` and `JWT_SECRET`. Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Run

In two terminals:

```bash
npm run dev:server     # API on http://localhost:5000 (auto-reloads)
npm run dev:client     # App on http://localhost:5173
```

Open <http://localhost:5173> and create an account. In development the Vite server proxies `/api` to `localhost:5000`, so no CORS setup is needed.

**No MongoDB yet?** Run `npm run dev:server:memory` instead of `npm run dev:server`. It starts a temporary in-memory MongoDB (`mongodb-memory-server`; the binary is downloaded on first run) and the API with a development-only JWT secret. **Data is lost when it stops.**

### Production build

```bash
npm run build                  # builds client/ into client/dist
npm --prefix server start      # starts the API with node (NODE_ENV=production in your env)
```

## Environment variables

### Server (`server/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGODB_URI` | Yes | – | MongoDB connection string (Atlas or local) |
| `JWT_SECRET` | Yes | – | At least 32 random characters. The server refuses to start otherwise |
| `JWT_EXPIRES_IN` | No | `7d` | Token lifetime (e.g. `1h`, `7d`) |
| `PORT` | No | `5000` | HTTP port (Render sets this automatically) |
| `NODE_ENV` | No | `development` | `development`, `production` or `test` |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed browser origin(s) for CORS, comma-separated, no trailing slash |
| `TRUST_PROXY` | No | `false` | Set `true` behind a proxy (Render) so rate limits see real client IPs |
| `AI_PROVIDER` | No | `mock` | `mock` or `anthropic` |
| `ANTHROPIC_API_KEY` | When `AI_PROVIDER=anthropic` | – | Server-side only. Never put it in the client |
| `ANTHROPIC_MODEL` | No | `claude-opus-5-5` | Claude model id |
| `MOCK_AI_LATENCY_MS` | No | `600` | Simulated delay for the mock provider, so loading states are visible |
| `AUTH_RATE_LIMIT_MAX` | No | `20` | Login/register attempts per IP per 15 minutes |
| `AI_RATE_LIMIT_MAX` | No | `30` | AI generations per user per 15 minutes |

All variables are validated with Zod at startup; problems are listed and the process exits. The placeholder `JWT_SECRET` from `.env.example` is rejected, so a copied example file can't run with a publicly known secret.

### Client (`client/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | In production | Full API base URL including `/api`, e.g. `https://taskflow-ai-api.onrender.com/api`. Leave empty locally to use the Vite proxy |

`VITE_` variables are embedded in the public JavaScript bundle, so never put secrets there.

## Database setup

The app needs one MongoDB database; collections and indexes are created automatically on first start.

**MongoDB Atlas (recommended):**

1. Create a free M0 cluster at <https://www.mongodb.com/cloud/atlas>.
2. Add a database user (Database Access) and allow your IP (Network Access). For Render, allow `0.0.0.0/0` or Render's outbound IPs.
3. Copy the driver connection string and add a database name:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/taskflow-ai?retryWrites=true&w=majority`
4. Set it as `MONGODB_URI` and check `GET /api/health` returns `"database": "connected"`.

Schemas, indexes, the ownership model and local alternatives: [docs/DATABASE.md](docs/DATABASE.md).

> **Status:** Atlas has not been connected for this submission because no Atlas credentials were available during development. The application was developed and tested against a real MongoDB 8 server started by `mongodb-memory-server`; connecting Atlas only requires setting `MONGODB_URI`.

## API overview

Base path `/api`. Protected routes need `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | API, database and AI provider status |
| POST | `/auth/register` | – | Create an account, returns `{ user, token }` |
| POST | `/auth/login` | – | Log in, returns `{ user, token }` |
| GET | `/auth/me` | ✓ | Current user (session restore) |
| POST | `/auth/logout` | ✓ | Log out (client discards the token) |
| GET | `/tasks` | ✓ | List with `search`, `status`, `priority`, `category`, `overdue`, `sortBy`, `order`, `page`, `limit` |
| POST | `/tasks` | ✓ | Create a task |
| GET | `/tasks/categories` | ✓ | The user's categories |
| GET | `/tasks/:id` | ✓ | Get one task |
| PATCH | `/tasks/:id` | ✓ | Update fields of a task |
| DELETE | `/tasks/:id` | ✓ | Delete a task |
| GET | `/dashboard/stats` | ✓ | Dashboard statistics |
| GET | `/ai/status` | ✓ | Active AI provider and whether it is mock |
| POST | `/ai/description` | ✓ | Suggest a description (not saved) |
| POST | `/ai/subtasks` | ✓ | Suggest subtasks (not saved) |

Responses are `{ success: true, data, meta? }` or `{ success: false, error: { code, message, details? } }`. Tasks belonging to other users return **404**.

Full reference with request/response examples: [docs/API.md](docs/API.md).

## Testing

```bash
npm test                 # server + client
npm run test:server      # Jest: unit + integration (in-memory MongoDB, no setup needed)
npm run test:client      # Vitest + React Testing Library
npm run lint             # oxlint on the client
```

Notes on the server test setup:

- Jest runs with `--experimental-vm-modules`: MongoDB driver 7 loads part of its connection handshake through a dynamic `import()`, which Jest's sandbox only allows with that flag.
- The first run downloads a MongoDB binary for `mongodb-memory-server` (about 880 MB archive, 86 MB extracted). A Jest `globalSetup` does this once before any test starts, so a slow download can't time out a test. Expect the first run to take a couple of minutes.

**Latest results** (run locally on Windows 11, Node 24):

| Suite | Result |
|---|---|
| Server: 10 suites (5 unit, 5 integration) | **78 / 78 passed** |
| Client: 10 suites | **55 / 55 passed** |
| Client lint (oxlint) | 0 errors, 0 warnings |
| Client production build | Succeeds (435.64 kB JS, 138.10 kB gzipped) |

What the tests cover:

- **Auth**: registration, hashing, duplicates, validation, login, identical errors for wrong password and unknown email, missing/malformed/forged/expired tokens, deleted users, NoSQL-operator injection
- **Ownership**: a second user gets 404 for read, update and delete of another user's task, sees nothing in lists, search, categories or stats, and cannot assign ownership via a `user` field
- **Tasks**: CRUD, `completedAt` behaviour, clearing deadlines, every filter, search with regex characters, every sort order (undated tasks last), pagination metadata, invalid queries
- **Dashboard**: every statistic against a known data set
- **AI**: mock output, regenerate variants, validation, failure handling, nothing saved by AI endpoints, Anthropic provider request shape and error mapping with a stubbed SDK client
- **App**: health check, security headers, CORS allow-list, JSON 404, rate limiting
- **Client**: route guards and session restore, login and register validation, the full AI review flow (generate, edit, regenerate, discard, retry, accept, save only on submit), task list states, filters synced to the URL, delete confirmation, optimistic updates with rollback, dashboard rendering, and regression tests for two race conditions found during browser testing

**End-to-end verification.** The full user journey was run in headless Chrome (Playwright) against the running app — register, log in, create, edit, change status, search, filter, sort, paginate, generate and accept AI suggestions, complete, check dashboard numbers, delete, log out, check protected routes, and confirm a second user cannot access the first user's tasks — 19/19 steps passing on five consecutive runs with no browser console errors. A production build served from a separate origin was also verified against the API cross-origin. The Playwright script was a development tool and is not part of the repository.

## AI integration

The AI feature is a server-side service with a provider interface:

```
server/src/services/ai/
├── index.js               chooses the provider (AI_PROVIDER), cleans and validates output
├── mockProvider.js        default
└── anthropicProvider.js   optional
```

### Mock provider (default) — what it is and isn't

The default provider is **not a language model and does not call any external service.** It is a deterministic, rule-based generator: it looks for keywords in the task title (for example "deploy", "report", "slides", "exam", "event") to choose a category of work, then fills in written templates for a description and a list of subtasks. A `variant` number selects different templates, which is how **Regenerate** produces a different suggestion. It exists so the complete AI workflow can be used, demonstrated and tested without an API key or network access.

The app is explicit about this: `GET /api/ai/status` returns `"mock": true`, and the UI shows **"AI: Mock mode — Suggestions are rule-based templates, not a language model"** in the sidebar, in the assistant panel and on each suggestion.

### Anthropic provider (optional)

To use Claude instead, set in `server/.env`:

```
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-opus-5-5   # optional
```

Get a key from the Claude Console at <https://console.anthropic.com/>. The provider uses the official `@anthropic-ai/sdk` with structured outputs (a Zod schema), so responses are validated JSON. It handles rate limits, connection failures, refusals and malformed responses with clean, retryable errors, and treats task text as data rather than instructions. The key is read only by the server.

> **Status:** the Anthropic provider is implemented and unit-tested against a stubbed SDK client, but it has **not** been run against the live Anthropic API, because no API key was available during development.

### Human in the loop

AI endpoints never write to the database. In the task form the user can generate a description or subtasks, edit them in place, remove individual subtasks, regenerate, or discard. **Accept** copies the suggestion into the form; the task is saved only when the user clicks **Create task / Save changes**. Tasks created with accepted suggestions are marked `aiGenerated` and shown with an "AI-assisted" label.

The **AI suggestions** panel on the dashboard works the same way for existing tasks: the suggested steps are shown for review, and the task is updated only when the user clicks **Add steps to task**.

## Deployment

The repository is prepared for **Render** (API), **Vercel** (frontend) and **MongoDB Atlas** (database). Nothing has been deployed yet; these steps need your accounts.

### 1. Database — MongoDB Atlas

Follow [Database setup](#database-setup) and keep the connection string. Allow access from `0.0.0.0/0` (or Render's IPs).

### 2. Backend — Render

1. Push this repository to GitHub.
2. In Render: **New → Blueprint**, select the repository. `render.yaml` defines the `taskflow-ai-api` web service (root `server/`, `npm ci --omit=dev`, `npm start`, health check `/api/health`, `NODE_ENV=production`, `TRUST_PROXY=true`, generated `JWT_SECRET`).
3. When prompted, enter:
   - `MONGODB_URI`: your Atlas connection string
   - `CLIENT_URL`: your Vercel URL (you can set a placeholder now and update it after step 3)
   - `ANTHROPIC_API_KEY`: leave empty unless you switch `AI_PROVIDER` to `anthropic`
4. Deploy, then open `https://<service>.onrender.com/api/health` and check `"database": "connected"`.

*Manual alternative:* New → Web Service, root directory `server`, build `npm ci --omit=dev`, start `npm start`, health check path `/api/health`, and add the variables from the table above.

> Render's free plan sleeps after inactivity; the first request after a pause can take up to a minute.

### 3. Frontend — Vercel

1. In Vercel: **Add New → Project**, import the repository.
2. Set **Root Directory** to `client`. The framework preset is Vite; `client/vercel.json` sets the build command, output directory and the SPA rewrite.
3. Add the environment variable `VITE_API_URL = https://<service>.onrender.com/api`.
4. Deploy.

### 4. Connect them

Set Render's `CLIENT_URL` to the exact Vercel URL (e.g. `https://taskflow-ai.vercel.app`, no trailing slash; comma-separate several, such as preview URLs) and redeploy the API. Then register an account on the Vercel site to confirm the whole path works.

### CI

`.github/workflows/ci.yml` runs server tests, client lint, client tests and the client build on every push and pull request to `main`.

## Screenshots

All screenshots were taken from the running application during automated browser testing (mock AI mode).

| | |
|---|---|
| **Login** ![Login](docs/screenshots/01-login.png) | **Register** ![Register](docs/screenshots/02-register.png) |
| **Tasks** ![Tasks](docs/screenshots/03-tasks.png) | **AI assistant** ![AI assistant](docs/screenshots/04-ai-assistant.png) |
| **AI suggestions on the dashboard** ![Dashboard AI suggestions](docs/screenshots/08-dashboard-ai-suggestions.png) | |
| **Dashboard** ![Dashboard](docs/screenshots/05-dashboard.png) | **Mobile** ![Mobile dashboard](docs/screenshots/06-mobile-dashboard.png) ![Mobile tasks](docs/screenshots/07-mobile-tasks.png) |

## Known limitations

- **Not deployed and Atlas not connected.** Both need account credentials; see [Deployment](#deployment).
- **Default AI is a mock.** Real generation needs `AI_PROVIDER=anthropic` and an API key; the Anthropic path has not been exercised against the live API.
- **Stateless JWT logout.** Logging out removes the token from the browser, but the token stays valid until it expires. A deny-list or short-lived access tokens with refresh tokens would close that gap.
- **Token in `localStorage`.** Simple and works across domains, but readable by injected scripts if an XSS bug existed. See the trade-off notes in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#security-model).
- **No password reset or email verification.**
- **Rate limits are in memory**, per API instance. Multiple instances would need a shared store such as Redis.
- **Search uses a case-insensitive regex** within the user's own tasks. Fine for personal task lists; very large data sets would benefit from Atlas Search.
- **Single-user tasks.** No sharing, teams, comments or notifications.
- **Development advisories.** The server audit reported 19 moderate findings through Jest and nodemon. The production-only server audit and client audit were clean. See [details](docs/FINAL-QA.md).

## AI tools used

OpenAI Codex assisted with V2 implementation, test development, browser automation, review and documentation. The original disclosure follows.

This project was built with **Claude Code** (Anthropic's coding agent, running the Claude Opus 5.5 model) in VS Code. Working from the assignment brief, it:

- designed the architecture and wrote the backend, frontend, tests and documentation;
- ran the automated test suites, the production build and a headless-browser run of the full user journey, and fixed what they found — including a MongoDB-driver/Jest compatibility problem, a test-setup timeout on machines without a cached MongoDB binary, two client-side race conditions in filtering, a bcrypt 72-byte password truncation issue, and several layout problems spotted in screenshots;
- checked the dashboard colour palette with a colour-vision-deficiency validator.

All test results in this README come from actual runs. The application's own AI feature uses the rule-based mock provider by default, as described in [AI integration](#ai-integration).

## External APIs and services

| Service | Used for | Required? |
|---|---|---|
| **MongoDB** (MongoDB Atlas in production) | Database | Yes |
| **Anthropic Claude API** (Messages API via `@anthropic-ai/sdk`) | Real AI suggestions when `AI_PROVIDER=anthropic` | No – the documented mock AI service is the default. The Anthropic provider is unit-tested against a stubbed client; it has not been run against the live API because no key was available during development |
| **Render** / **Vercel** | Hosting for the API and the frontend (configuration included) | No – any Node host and static host will do |
| **GitHub Actions** | CI: tests, lint and build on every push | No |

No other third-party APIs are called. Icons (Lucide) are bundled into the app and text uses the system font stack, so nothing is loaded from a CDN.

## Independent implementation

This project was written from scratch for this assignment. It is not a copy of an existing project or template. AI assistance was used as permitted and is disclosed in full in [AI tools used](#ai-tools-used).

> **Candidate confirmation:** `[PLACEHOLDER – candidate's own statement and name, confirming the work is independently implemented and that they understand and can explain the code]`

## Submission checklist

| Deliverable | Status |
|---|---|
| Public GitHub repository URL | ☑ https://github.com/sama-adithya-reddy/syncsas-task-manager |
| README with overview, features and setup | ☑ This file |
| `.env.example` with required variables, no secrets | ☑ [server/.env.example](server/.env.example), [client/.env.example](client/.env.example) |
| Database schema documentation | ☑ [docs/DATABASE.md](docs/DATABASE.md) |
| API documentation | ☑ [docs/API.md](docs/API.md) |
| Screenshots | ☑ [Screenshots](#screenshots) and [docs/screenshots/](docs/screenshots/) |
| Live deployed URL | ☐ Not deployed yet – optional; see [Deployment](#deployment) |
| Architecture and technical decisions | ☑ [Architecture](#architecture), [Key technical decisions](#key-technical-decisions), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| AI tools and external APIs used | ☑ [AI tools used](#ai-tools-used), [External APIs and services](#external-apis-and-services) |
| Independent implementation confirmation | ☐ Candidate to complete in [Independent implementation](#independent-implementation) |
| SyncSaS Technologies GitHub organization link | ☐ Existing link requires verification – official URL not yet known |

## License

[MIT](LICENSE)
