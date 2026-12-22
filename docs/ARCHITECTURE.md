# Architecture

## Overview

TaskFlow AI is a three-tier web application:

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA<br/>(Vite build on Vercel)"]
  end
  subgraph API["Express API (Render)"]
    MW["helmet · CORS · JSON limit<br/>rate limit · auth · Zod validation"]
    C[Controllers]
    S[Services]
    AI["AI service<br/>mock | anthropic"]
  end
  DB[(MongoDB Atlas)]
  CL[Anthropic API]

  SPA -- "HTTPS + HttpOnly cookie" --> MW --> C --> S --> DB
  C --> AI
  AI -. "optional, server-side key" .-> CL
```

- **Client** React SPA. JavaScript stores a non-secret restore marker. The API host sets the session cookie.
- **API** Express checks active device IDs in MongoDB. Throttling counters are per process.
- **Database**: MongoDB, accessed only by the API.
- **AI provider**: called only by the API. The Anthropic key, if used, never reaches the browser.

## Backend

### Layers

```
server/src
├── config/        env.js (Zod-validated environment), db.js (Mongoose connection)
├── models/        User, Task (schemas, indexes, JSON transforms)
├── validators/    Zod schemas for every request body, query and param
├── middleware/    auth (JWT), validate, errorHandler, rateLimiters
├── services/      business logic and all database access
│   └── ai/        provider interface, mock provider, Anthropic provider
├── controllers/   thin HTTP adapters: read req, call a service, send a response
├── routes/        URL → middleware chain → controller
├── utils/         ApiError, apiResponse, jwt, escapeRegex
├── app.js         builds the Express app (used by server.js and by tests)
└── server.js      loads env, connects to MongoDB, listens, handles shutdown
```

Each layer only calls the one below it. Controllers never touch Mongoose; services never touch `req`/`res`. That keeps the business rules testable and the ownership rule in one place.

### Request lifecycle

```
Request
  → helmet (security headers)
  → cors (allow-list from CLIENT_URL)
  → express.json (100 KB limit)
  → route
      → rate limiter (auth and AI routes)
      → requireAuth: verify JWT (HS256), load the user, set req.user
      → validate: Zod parses body/query/params, unknown fields rejected
      → controller → service → MongoDB
  → sendSuccess → { success: true, data, meta? }
Errors anywhere
  → errorHandler → { success: false, error: { code, message, details? } }
```

Express 5 forwards rejected promises from async handlers to the error handler, so there are no try/catch wrappers in controllers.

### Security model

| Concern | Measure |
|---|---|
| Passwords | bcrypt, 12 rounds. Hash is `select: false` and stripped from JSON. Passwords over 72 bytes are rejected (bcrypt would silently ignore the rest). |
| Authentication | JWT (HS256, explicit algorithm list), secret ≥ 32 characters enforced at startup, expiry `JWT_EXPIRES_IN`. The user is re-loaded on each request, so a deleted account's token stops working. |
| Authorization | Every task query includes `user: req.user.id` from the verified token. Another user's task returns 404, the same as a missing one, so ids can't be probed. `user` in a request body is rejected and the field is immutable in the schema. |
| Injection | Zod requires strings where strings are expected, so `{ "$gt": "" }` objects are rejected. Search input is regex-escaped. Sort fields come from an allow-list. |
| Mass assignment | Body schemas are `.strict()`: unknown fields are a 400. |
| Brute force | Rate limits on login/register (per IP) and AI generation (per user). |
| User enumeration | Login gives one message for "no such user" and "wrong password", and compares against a dummy hash when the user doesn't exist so timing is similar. Registration does reveal that an email is taken (409); that is the usual trade-off for a sign-up form. |
| Transport and headers | Helmet sets HSTS, CSP, `nosniff`, frame protections. `x-powered-by` is disabled. |
| CORS | Only origins listed in `CLIENT_URL` get CORS headers. |
| Error leakage | Unexpected errors generate a sanitized event with a request ID and returned as a generic 500. |
| Secrets | `.env` files are git-ignored; startup fails fast if required variables are missing or weak, or if `JWT_SECRET` is still the `.env.example` placeholder. |

**Session choice.** The API checks a signed JWT and its random device ID on each request. Login creates a new ID. Cookie authentication requires X-TaskFlow and an allowed origin for browser mutations. This avoids refresh token handling. Script injection could still make requests as the current user.

### AI service design

```
services/ai/index.js         getProvider() picks a provider from AI_PROVIDER
                             suggestDescription(), suggestSubtasks(): validate, clean, normalise
services/ai/mockProvider.js  deterministic rule-based generator (default)
services/ai/anthropicProvider.js  Claude via @anthropic-ai/sdk (optional)
```

Both providers implement the same interface:

```js
{ name, model, isMock, generateDescription(input), generateSubtasks(input) }
```

- **Mock provider (default).** Not a language model. It detects a domain from keywords in the title (software, writing, presentation, study, planning, general) and fills templates. `variant` picks different templates, so Regenerate gives a different answer. It needs no network or key, so the whole feature works in development, CI and demos. The API reports `mock: true` and the UI labels it "AI: Mock mode".
- **Anthropic provider (optional).** Set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`. It uses `client.beta.messages.parse()` with a Zod output schema, so the response is validated JSON (`{ description }` or `{ subtasks: [] }`). It uses low effort (short, simple generations), maps SDK errors to clean API errors (429, 503, 502), handles `stop_reason: "refusal"`, and enables the API's server-side refusal fallback. Task text is wrapped in `<task>` tags and the system prompt treats it as data, not instructions. The model is configurable with `ANTHROPIC_MODEL` (default `claude-opus-5-5`).
- **Human in the loop.** AI endpoints only return suggestions. The client shows them in an editable panel; the user can edit, regenerate, discard or accept. Accepting only copies the text into the form. Nothing is written until the user saves the task, and accepted tasks are flagged `aiGenerated: true`.

Adding another provider means writing one file with the same interface and one branch in `getProvider()`.

## Frontend

```
client/src
├── api/          axios instance (base URL, credentialed requests, 401 handling) and typed endpoint helpers
├── context/      AuthContext: user, status (loading | authenticated | unauthenticated), login/register/logout
├── components/
│   ├── ui/       Button, Field (Input/Textarea/Select), Modal, ConfirmDialog, Badge, Pagination, States, Spinner
│   ├── layout/   AppLayout (sidebar + mobile drawer), RouteGuards
│   ├── tasks/    TaskItem, TaskFilters, TaskFormModal, SubtaskEditor
│   ├── ai/       AiAssistant, AiModeBadge
│   └── dashboard/StatTile, StatusBreakdown, DeadlineList, AiPlannerPanel
├── pages/        Login, Register, Dashboard, Tasks, NotFound
├── hooks/        useDebounce, useAiStatus
└── utils/        constants (labels, sort options), format (dates)
```

### State

- **Auth** With a local marker, the context verifies GET /auth/me before rendering. A matching 401 clears this browser session. Logout everywhere revokes every ID on the user.
- **Task list filters**: kept in the URL query string (`/tasks?status=todo&sort=deadline:asc&page=2`). Filtered views can be bookmarked and shared, the back button works, and the dashboard can link straight to "overdue" or "high priority".
- **Server data**: fetched per page with plain `useEffect` + Axios. Two race conditions found during browser testing are handled explicitly: responses from superseded list requests are ignored, and filter updates build on the latest *requested* URL rather than the last rendered one (React Router's functional `setSearchParams` would otherwise drop the first of two quick changes). Both have regression tests.
- **Mutations**: status and subtask toggles update optimistically and roll back if the request fails. Creates, edits and deletes refetch the current page so sorting and filters stay correct.

### UI and accessibility

- Tailwind CSS v4 with a small design-token theme (brand indigo, slate neutrals).
- Every control has a label; validation errors are linked with `aria-describedby` and announced with `role="alert"`.
- The modal moves focus inside, traps Tab, closes on Escape and returns focus to the opener.
- Loading skeletons, empty states and error states with retry on every data view.
- Dashboard status colours (amber/blue/emerald) were checked with a colour-vision-deficiency validator, and every coloured mark is also labelled with text.
- Responsive: sidebar on desktop, drawer below 1024 px; verified at 390 px with no horizontal overflow.
- `prefers-reduced-motion` disables animations.

## Testing strategy

| Layer | Tool | What it covers |
|---|---|---|
| Server unit | Jest | Mock AI provider, AI service clean-up, Anthropic provider with a stubbed SDK client (no network), validators, env validation |
| Server integration | Jest + Supertest + mongodb-memory-server | Real Express app and real MongoDB: auth flows, JWT edge cases, CRUD, ownership isolation between two users, search/filter/sort/pagination, dashboard numbers, AI endpoints, rate limiting, CORS, headers, injection attempts |
| Client component | Vitest + React Testing Library | Login/register validation, session restore, route guards, AI assistant (generate, edit, regenerate, discard, retry, accept), task form, task list, filters, deletion confirmation, dashboard rendering, race-condition regressions |
| End-to-end | Playwright (run manually during development) | The full 16-step user journey in headless Chrome against the running stack, plus mobile layout and a cross-origin production build |

## Deployment topology

```
Vercel (static SPA, client/)  ──HTTPS──▶  Render web service (server/)  ──TLS──▶  MongoDB Atlas
        VITE_API_URL                        CLIENT_URL, MONGODB_URI, JWT_SECRET, AI_PROVIDER
```

The SPA is static, so Vercel serves it from its CDN, and `vercel.json` rewrites every path to `index.html` for client-side routing. The API is a single Node web service with a readiness check at `/api/ready`. `TRUST_PROXY=true` makes rate limiting use the real client IP behind Render's proxy.

## V2 workspace

AuthProvider owns identity. WorkspaceProvider keys the snapshot by user ID, cancels superseded loads and refreshes on window focus and task mutations. Search, reminders and reports share that snapshot. The task page keeps separate server-filtered results, including all matching pages for board and date views, with calendar requests restricted to the selected local month. This preserves list pagination and URL filters. It also adds requests and memory use proportional to task count. A future large-workspace version should move remaining date windows and chart aggregation to indexed server queries.

React handles state changes. CSS handles transitions, motion preferences and chart entrances. Board grips use pointer capture with keyboard and status controls as alternatives. See [V2 verification](V2-UPGRADE-REPORT.md).
## Final motion and keyboard refinements

Board handles use pointer capture and a damped spring updated on animation frames. React updates only when the target column changes during pointer movement. The board compares previous and current card bounds to animate a move or rollback. The status selector and keyboard controls remain available. Reduced motion skips spring effects. Counters respond to preference changes during playback.

Modal focus restoration runs independently of a short inert exit copy. Palette Enter consumes its default action so returning focus cannot activate an unrelated control. Authentication validation lives in utils/credentials.js. AuthProvider and the auth context are separate modules for Fast Refresh.

## Public entry and scene lifecycle

The root route resolves session state before choosing the public landing page or redirecting to the dashboard. The landing and authentication surfaces share PlannerScene. It draws a static canvas first and conditionally imports the WebGL renderer. Workspace routes do not instantiate the scene. The illustration and preview images use synthetic content and do not access the API. See [scene design and measurements](PREMIUM-3D-UPGRADE.md).
