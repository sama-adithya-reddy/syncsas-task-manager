# Database

TaskFlow AI uses MongoDB through Mongoose. It runs against any MongoDB 6+ deployment: MongoDB Atlas in production, a local `mongod` in development, or an in-memory server for tests.

## Collections

### `users`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Exposed to clients as `id` |
| `name` | String | Required, trimmed, 2–60 characters |
| `email` | String | Required, trimmed, lower-cased, email format, **unique index** |
| `password` | String | bcrypt hash (12 salt rounds). `select: false`, so it is never loaded unless a query asks for it, and it is removed from every JSON response |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

### `tasks`

| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | Exposed as `id` |
| `user` | ObjectId → `users` | Required, **immutable**. Always set from the authenticated JWT |
| `title` | String | Required, 1–200 characters |
| `description` | String | Up to 5000 characters, default `""` |
| `status` | String enum | `todo` \| `in_progress` \| `completed`, default `todo` |
| `priority` | String enum | `low` \| `medium` \| `high`, default `medium` |
| `category` | String | Up to 50 characters, default `General` |
| `deadline` | Date \| null | Optional |
| `subtasks` | Array of subdocuments | `{ _id, title (1–200), completed (bool) }`, at most 50 |
| `aiGenerated` | Boolean | True when the user accepted an AI suggestion for this task |
| `completedAt` | Date \| null | Maintained by a `pre('save')` hook from `status` |
| `createdAt`, `updatedAt` | Date | Mongoose timestamps |

Subtasks are embedded rather than stored in their own collection: they are always read and written with their task, are bounded (50), and have no meaning on their own. One document read returns a whole task.

### Relationship

```
users 1 ──── * tasks      (tasks.user → users._id)
tasks 1 ──── * subtasks   (embedded array)
```

## Indexes

Every task query is scoped to one user, so `user` leads every compound index.

| Collection | Index | Supports |
|---|---|---|
| users | `{ email: 1 }` unique | Login lookup; duplicate-email protection even under concurrent sign-ups |
| tasks | `{ user: 1, createdAt: -1 }` | Default list order (newest first) |
| tasks | `{ user: 1, deadline: 1 }` | Deadline sorting, upcoming/overdue queries |
| tasks | `{ user: 1, status: 1 }` | Status filter, dashboard counts |
| tasks | `{ user: 1, priority: 1 }` | Priority filter |
| tasks | `{ user: 1, category: 1 }` | Category filter, `distinct` categories |

Mongoose creates these on startup (`autoIndex: true`). Text search uses an escaped, case-insensitive regular expression within the user's own tasks rather than a `$text` index, so partial words match ("repo" finds "report"). For very large task lists per user, an Atlas Search index would be the next step.

## Ownership enforcement

All task reads and writes go through `server/src/services/task.service.js`, which always filters on `{ _id: <taskId>, user: <userId from JWT> }`. A task owned by someone else therefore behaves exactly like a task that doesn't exist (404). The request validators reject a `user` field in task bodies, and the schema marks `user` as immutable.

## Connecting to MongoDB Atlas

1. Create a free account at <https://www.mongodb.com/cloud/atlas> and create a cluster (the free M0 tier is enough).
2. **Database Access** → *Add New Database User*: choose password authentication and give the user *Read and write to any database* (or scope it to the `taskflow-ai` database).
3. **Network Access** → *Add IP Address*:
   - For local development, add your current IP.
   - For Render, either allow `0.0.0.0/0` (any IP, protected by the database user's password), or on a paid Render plan add Render's static outbound IPs.
4. **Database** → *Connect* → *Drivers* and copy the connection string. Insert your password and a database name:

   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/taskflow-ai?retryWrites=true&w=majority
   ```

   URL-encode special characters in the password (for example `@` becomes `%40`).
5. Put it in `server/.env` as `MONGODB_URI=...` (and in Render's environment variables for production).
6. Start the API with `npm run dev` and check `GET /api/health`: `"database": "connected"`.

The API exits at startup with a clear message if `MONGODB_URI` is missing or the connection fails, so a misconfigured deployment is visible immediately.

## Local options without Atlas

- **Local MongoDB**: install MongoDB Community Server and use `MONGODB_URI=mongodb://127.0.0.1:27017/taskflow-ai`.
- **In-memory (no install)**: `npm run dev:memory` in `server/` starts a temporary MongoDB with `mongodb-memory-server` and runs the API against it. Data is lost when the process stops. This is for trying the app and for demos only.

## Tests

Integration tests (`server/tests/integration`) start a fresh in-memory MongoDB per test file, create the real indexes, and clear all collections between tests. No external database is needed to run `npm test`.

## V2 storage

No schema, index or migration changes. Charts count existing tasks by createdAt and latest completedAt. Deleted records and previous completions cannot be recovered from this model. Theme and sidebar preferences live in browser storage. Dismissals use tf.read.<user id> and stay on that device.
## Final local persistence verification

The normal API starts with npm.cmd run dev:server and reads server/.env. For a local, persistent development instance, start a loopback-only MongoDB service with its own data directory. Set MONGODB_URI=mongodb://127.0.0.1:27017/taskflow-ai-dev in the ignored server/.env, provide a private randomly generated JWT_SECRET of at least 32 characters, and use AI_PROVIDER=mock. Use PORT=5089 with the V2 walkthrough proxy. Never use production credentials here.

The running demo uses dev:server:memory. That script overrides MONGODB_URI with a generated local address. It keeps data through browser reloads but discards it on shutdown. The automated test suites create separate databases.

Run node server/scripts/check-persistence.js after dependency installation to verify disk persistence. It creates a fresh directory, starts a local WiredTiger process, writes a probe through the application connection helper, stops the process, starts a second instance against that directory, reads the probe and removes only its own temporary directory. This verifies restart behavior without consulting the configured database. It does not validate an installed service, backup recovery or hosted storage.
