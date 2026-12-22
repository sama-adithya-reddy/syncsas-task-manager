# API Reference

Base URL: `http://localhost:5000/api` locally, or `https://api.example.com/api` in production.

All request and response bodies are JSON.

## Conventions

### Authentication

The SPA sends X-TaskFlow with value browser and credentials enabled. Registration and login return the user and a host-only HttpOnly SameSite=Lax cookie, Secure in production. Use same-site sibling HTTPS hosts and an exact CLIENT_URL allowlist. Examples below showing a token are for non-browser clients without that header. Such clients use:

```
Authorization: Bearer <token>
```

You get a token from `POST /auth/register` or `POST /auth/login`. Tokens are signed with HS256 and expire after `JWT_EXPIRES_IN` (default `7d`). The server reads the user id from the verified token only; a user id in a request body or query string is never used for ownership.

### Account and production extensions

All paths below are relative to /api. JSON write bodies reject unsupported account fields. Every response includes X-Request-ID and Cache-Control no-store. Browser credentials are required for protected routes. Programmatic clients can use the existing Bearer contract. Neither session IDs nor hashed challenge tokens appear in the user representation.

| Method and route | Access | Body and effect |
|---|---|---|
| GET /ready | Public | 200 when connected, otherwise 503 |
| GET /auth/options | Public | data.emailEnabled indicates configuration only |
| PATCH /auth/profile | Protected | name and/or preferences with theme (system, light, dark), compact and allowAI. Returns data.user |
| POST /auth/password | Protected | currentPassword and password. Ends all sessions and invalidates reset links |
| POST /auth/logout-all | Protected | Revokes every device |
| GET /auth/export | Protected | JSON attachment with data.user and data.tasks |
| DELETE /auth/account | Protected | currentPassword and confirmation equal to DELETE. Removes account and tasks |
| POST /auth/forgot | Public | email. Same 202 for registered and unknown addresses when configured |
| POST /auth/reset | Public | token and password. Single use. Ends all sessions |
| POST /auth/verification | Protected | Sends verification to the current address |
| POST /auth/verify | Public | Single-use token. Sets emailVerified |

Links expire in 30 minutes. Requesting email while disabled returns 503. Invalid or expired links return 400. Incorrect current password returns 403. Live AI requires preferences.allowAI, otherwise 403. Mock mode does not require external sharing. General limits apply before JSON parsing and additional authentication and AI limits apply to sensitive endpoints. Busy password workers can return 503.

GET /tasks also accepts optional UTC ISO timestamps from (inclusive) and before (exclusive). Calendar converts local month boundaries to UTC. Deadline filtering and user ownership are applied together. Production health omits AI model information.

### Response shape

Success:

```json
{ "success": true, "data": { }, "message": "optional", "meta": { "optional": true } }
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Title is required",
    "details": [{ "field": "title", "message": "Title is required" }]
  }
}
```

`details` is only present for validation errors.

### Status codes and error codes

| Status | `error.code` | When |
|---|---|---|
| 400 | `BAD_REQUEST` | Validation failed, malformed JSON, unknown fields |
| 401 | `UNAUTHORIZED` | Missing, invalid or expired token; wrong credentials |
| 404 | `NOT_FOUND` | Unknown route, or a task that doesn't exist **or belongs to another user** |
| 409 | `CONFLICT` | Email already registered |
| 413 | `PAYLOAD_TOO_LARGE` | Body over 100 KB |
| 422 | `AI_REFUSED` | The AI provider declined the request (Anthropic provider only) |
| 429 | `RATE_LIMITED` / `AI_RATE_LIMITED` | Too many requests |
| 500 | `INTERNAL_ERROR` | Unexpected server error (details are logged, not returned) |
| 502 | `AI_PROVIDER_ERROR` / `AI_BAD_RESPONSE` / `AI_AUTH_FAILED` | The AI provider failed |
| 503 | `AI_UNAVAILABLE` | The AI provider could not be reached |

### Rate limits

| Endpoints | Limit (per 15 minutes) | Keyed by |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | `AUTH_RATE_LIMIT_MAX` (default 20) | IP address |
| `POST /ai/description`, `POST /ai/subtasks` | `AI_RATE_LIMIT_MAX` (default 30) | User id |

Responses include the standard `RateLimit` and `RateLimit-Policy` headers.

---

## Health

### `GET /health`

No authentication. Returns `200` when the database is connected, `503` otherwise.

```json
{
  "success": true,
  "data": {
    "status": "ok",
    "database": "connected",
    "ai": { "provider": "mock", "model": "mock-rule-based-v1", "mock": true },
    "uptimeSeconds": 42,
    "timestamp": "2026-12-15T07:48:11.942Z"
  }
}
```

---

## Auth

### `POST /auth/register`

```json
{ "name": "Ada Lovelace", "email": "ada@example.com", "password": "Password123" }
```

| Field | Rules |
|---|---|
| `name` | 2–60 characters, trimmed |
| `email` | Valid email, stored lower-case, unique |
| `password` | 8+ characters, at most 72 bytes (bcrypt's limit), at least one letter and one number |

`201 Created`:

```json
{
  "success": true,
  "message": "Account created",
  "data": {
    "token": "eyJhbGciOi...",
    "user": { "id": "6762...", "name": "Ada Lovelace", "email": "ada@example.com", "createdAt": "...", "updatedAt": "..." }
  }
}
```

Errors: `400` validation, `409` email already registered, `429` rate limited.

### `POST /auth/login`

```json
{ "email": "ada@example.com", "password": "Password123" }
```

`200 OK` with the same `data` shape as register. A wrong password and an unknown email return the same `401` message ("Invalid email or password"), and both take similar time.

### `GET /auth/me` (protected)

Returns `{ "user": { ... } }` for the token's user. The client calls this on page load to restore a saved session.

### `POST /auth/logout` (protected)

Returns 200, revokes the current device ID and clears its cookie.

---

## Tasks

All task endpoints are protected and scoped to the authenticated user.

### Task object

```json
{
  "id": "6762a1...",
  "user": "6762a0...",
  "title": "Prepare investor pitch presentation",
  "description": "Objective: ...",
  "status": "in_progress",
  "priority": "high",
  "category": "Fundraising",
  "deadline": "2026-12-20T18:29:59.000Z",
  "subtasks": [
    { "id": "6762a2...", "title": "Draft the agenda or storyline", "completed": true }
  ],
  "aiGenerated": true,
  "completedAt": null,
  "createdAt": "2026-12-15T07:30:00.000Z",
  "updatedAt": "2026-12-15T07:35:00.000Z"
}
```

| Field | Type | Rules |
|---|---|---|
| `title` | string | Required, 1–200 characters |
| `description` | string | Up to 5000 characters |
| `status` | enum | `todo` (default), `in_progress`, `completed` |
| `priority` | enum | `low`, `medium` (default), `high` |
| `category` | string | Up to 50 characters, default `General` |
| `deadline` | ISO date string or `null` | Optional; `null` or `""` clears it |
| `subtasks` | array | Up to 50 items of `{ id?, title, completed? }` |
| `aiGenerated` | boolean | Set by the client when an AI suggestion was accepted |
| `completedAt` | date, read-only | Set when status becomes `completed`, cleared when it changes back |
| `user` | read-only | Always the authenticated user. Sending it is a `400` |

### `GET /tasks`

Query parameters (all optional):

| Param | Example | Description |
|---|---|---|
| `page` | `2` | Page number, default `1` |
| `limit` | `20` | Page size, 1–100, default `10` |
| `search` | `report` | Case-insensitive match on title, description, category and subtask titles. Regex characters are escaped. |
| `status` | `todo,in_progress` | One value or a comma-separated list |
| `priority` | `high` | One value or a comma-separated list |
| `category` | `Work` | Exact match, case-insensitive |
| `overdue` | `true` | Deadline in the past and status not `completed` |
| `sortBy` | `deadline` | `createdAt` (default), `deadline`, `priority`, `title`, `updatedAt` |
| `order` | `asc` | `asc` or `desc` (default). For `deadline`, tasks without a deadline are always last. |

Response:

```json
{
  "success": true,
  "data": [ { "id": "...", "title": "..." } ],
  "meta": {
    "pagination": { "page": 1, "limit": 10, "total": 23, "totalPages": 3, "hasNextPage": true, "hasPrevPage": false }
  }
}
```

### `POST /tasks`

Body: any task fields above (`title` required). Returns `201` with the task.

```json
{
  "title": "Write Q3 report",
  "priority": "high",
  "category": "Work",
  "deadline": "2026-12-20T18:29:59.000Z",
  "subtasks": [{ "title": "Collect data" }]
}
```

### `GET /tasks/:id`

Returns the task, or `404` if it doesn't exist, the id is malformed, or it belongs to another user.

### `PATCH /tasks/:id`

Partial update; send only the fields to change. At least one field is required. To keep existing subtasks, include their `id`; the array you send replaces the stored list.

```json
{ "status": "completed" }
```

### `DELETE /tasks/:id`

Returns `200` with `"message": "Task deleted"`, or `404`.

### `GET /tasks/categories`

The user's distinct categories, sorted: `{ "data": ["Fundraising", "Work"] }`.

---

## Dashboard

### `GET /dashboard/stats` (protected)

Every value is computed from the user's tasks with MongoDB aggregation.

```json
{
  "success": true,
  "data": {
    "total": 3,
    "completed": 1,
    "inProgress": 1,
    "todo": 1,
    "pending": 2,
    "overdue": 1,
    "dueThisWeek": 1,
    "aiGenerated": 1,
    "completionRate": 33,
    "statusBreakdown": { "todo": 1, "in_progress": 1, "completed": 1 },
    "openByPriority": { "low": 1, "medium": 1, "high": 0 },
    "categories": [{ "name": "Work", "total": 1, "completed": 0 }],
    "upcomingDeadlines": [ { "id": "...", "title": "..." } ],
    "overdueTasks": [ { "id": "...", "title": "..." } ]
  }
}
```

- `pending` = `todo` + `inProgress`.
- `overdue` = deadline in the past and not completed.
- `dueThisWeek` = open tasks due in the next 7 days.
- `completionRate` = `completed / total`, rounded to a whole percent.
- `upcomingDeadlines` and `overdueTasks` hold up to 5 open tasks each, soonest first.
- `categories` holds the 6 largest categories.

---

## AI

All AI endpoints are protected. **They never write to the database**: they return suggestions, and the client saves them only when the user accepts them and submits the task form.

### `GET /ai/status`

```json
{ "success": true, "data": { "provider": "mock", "model": "mock-rule-based-v1", "mock": true } }
```

The client uses `mock` to label suggestions as mock output.

### `POST /ai/description`

```json
{ "title": "Prepare investor pitch", "description": "optional existing text", "category": "optional", "variant": 0 }
```

`title` needs at least 3 characters. `variant` (0–1000) selects a different suggestion; the client increments it for **Regenerate**.

```json
{ "success": true, "data": { "description": "Objective: ...", "provider": "mock", "model": "mock-rule-based-v1", "mock": true } }
```

### `POST /ai/subtasks`

Same body plus `count` (2–10, default 5).

```json
{ "success": true, "data": { "subtasks": ["Define the objective ...", "Draft the agenda ..."], "provider": "mock", "model": "mock-rule-based-v1", "mock": true } }
```

The server trims, removes list markers and duplicates, and caps the list at `count`.

---

## Example with curl

```bash
API=http://localhost:5000/api

TOKEN=$(curl -s -X POST $API/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Ada Lovelace","email":"ada@example.com","password":"Password123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).data.token")

curl -s -X POST $API/tasks -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"title":"Write Q3 report","priority":"high"}'

curl -s "$API/tasks?search=report&sortBy=deadline&order=asc" -H "Authorization: Bearer $TOKEN"
curl -s $API/dashboard/stats -H "Authorization: Bearer $TOKEN"
```

## V2 client usage

V2 retains the same routes and validators. The workspace requests GET /api/tasks with limit=100 and follows meta.pagination.totalPages. Board moves use PATCH /api/tasks/:id with the existing status field. AI cancellation aborts the browser request. A provider may continue work already dispatched by the server.
