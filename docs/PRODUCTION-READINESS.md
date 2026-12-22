# TaskFlow AI production-readiness review

## Decision

| Stage | Verdict | Evidence or release gate |
|---|---|---|
| Local demonstration | Ready | Tested UI, API, session revocation, isolated storage, mock AI and documented limitations |
| Private beta | Conditional, hold invitations | Requires an isolated hosted staging rehearsal, restricted Atlas access, a successful restore, support ownership and tested cookie domains |
| Public beta | Hold | Also needs email delivery, policy approval, operational alerting, capacity tests and abuse controls |
| Production | Hold | Hosting, transaction-backed deletion, recovery, user support and service objectives remain unverified |

The feature/taskflow-v2 checkpoint is 30040c4. The working branch is feature/production-readiness. The unrelated Flask application is outside this checkout. No remote mutation, hosting deployment, production connection, real email, paid API call or external backup was performed.

## Audit and changes

- **P0** — The V2 browser stored bearer credentials, logout discarded a local token, and the demonstration database was temporary. Browser credentials are now HttpOnly, device IDs are revocable, and production requires a TLS MongoDB SRV configuration with an explicit database name and HTTPS frontend origins. The real Atlas account and hosted sign-in remain release blockers.
- **P1** — Recovery, verification, profile changes, password changes, export, deletion, privacy controls and persistent preferences now have application routes. Test-only delivery is verified. Real delivery, privacy language, contact address, retention agreement, backup restoration and monitoring need operator validation.
- **P2** — Bounded password workers, request identifiers, readiness, query limits and month windows improve reliability. A simultaneous sign-in burst still creates long waits. Collection-wide workspace loads, browser rendering of large lists and export size need additional testing.
- **P3** — If running multiple instances, replace local throttling with shared counters. Consider durable mail delivery, cursor pagination, server-side analytics and searchable indexes once actual operating volumes justify them.

## Authentication and ownership

React and Vite continue to use Express and Mongoose. The browser sends a custom request header with a credentialed request. An HS256 JWT in a host-only HttpOnly SameSite=Lax cookie carries the subject, device ID and expiration. Hosted cookies use Secure and the __Host- prefix. The API checks membership in a bounded active-device list on every private request. No refresh token is stored. A login issues a fresh device ID. After seven days or a shorter configured lifetime, sign-in is required. This trades a database lookup and periodic sign-in for immediate server revocation with fewer credential paths. Non-browser consumers can still explicitly send a bearer JWT. Previously issued stateless credentials are rejected.

The frontend stores a random sign-in marker, theme hint and user-scoped reminder dismissals. It clears the legacy credential, reloads other tabs on marker changes and mounts task state by account. The marker alone grants no access. CORS permits only configured origins. Cookie-authenticated requests require X-TaskFlow, which ordinary cross-origin HTML forms cannot set. Browser writes from unlisted origins are rejected. These controls reduce CSRF risk. An XSS bug on an approved origin would still be serious. See [cookie attributes](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).

The API derives ownership from the signed session. Task, subtask, export, category, deadline and dashboard queries are user-scoped. Notifications and client charts use this scoped data. Foreign task IDs return 404. Strict request schemas reject ownership fields. There is no public bulk mutation endpoint. Live AI requires explicit opt-in in Settings, enforced in Express as well as React. Mock suggestions stay on the server until returned to the requesting user.

Password hashes use bcrypt cost 12 with a 72-byte input limit. A password change requires the current password. Reset and verification use 32 random bytes, an indexed hash, expiry and an atomic match-and-unset operation. The browser strips the fragment from the address bar. Unknown and registered reset requests receive the same accepted response. Password reset and change revoke all sessions. Duplicate registration still returns 409 for compatibility, which can reveal address availability. Email verification records status but is not a registration gate. Resend delivery has a timeout and no durable retry queue. See [recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).

Deletion requires a password and explicit DELETE confirmation. Hosted production uses a MongoDB transaction. Isolated standalone tests use sequential deletes. Failure between standalone writes could leave orphaned tasks. Deleting local records does not erase existing exports, provider records or historical backups. Revocation affects subsequent API requests. Previously viewed information on another device cannot be remotely erased.

## Persistence and reliability

The normal backend uses one shared connection pool, maximum 20 connections, 5-second checkout wait, 10-second connect and server selection limits and 25-second socket timeout. It handles SIGINT and SIGTERM, records connection changes and returns 503 when the database is unavailable. The creation sort includes an ID tie-breaker. Existing owner-first deadline, status, category and priority indexes remain. Sparse challenge digest indexes avoid user scans. TTL indexes on embedded challenge deadlines would remove users and are deliberately avoided. Expired challenge hashes persist until replaced or consumed, and expired session IDs remain bounded by the device cap.

Calendar queries restrict deadlines to the selected local month using a half-open UTC interval. The default list sort bypasses computed fields. The workspace still loads every page in batches of 100 for search and analytics, and filtered views can repeat some reads. Current records only support the latest completion date. Search regexes are escaped and bounded, but large accounts can still be expensive.

The isolated check in server/scripts/verify-workflows.js starts an actual Express listener in a child process. It registers two users, creates unique tasks with distinct completion states and saves separate themes. It stops the API and database, reopens the same WiredTiger directory in new processes, signs in again and compares the task owners, deadlines, dashboard totals, completion inputs and preferences. An early Windows run lost the final write during process shutdown. The test now requests an explicit disk flush before stopping the temporary daemon. Repeat orderly restarts passed. This is not a simulated crash, failover or Atlas restoration. The restart test checks the source data for calendar and analytics, while browser rendering was checked separately.

## Test evidence

| Check | Result |
|---|---|
| Baseline | 78 server and 55 client tests |
| Final npm test | 85 server tests across 11 suites, 60 client tests across 12 files, all passed |
| Lint and build | No Oxlint diagnostics. Vite built 2,347 modules, 452.07 kB JS and 143.24 kB gzip |
| Browser | Chromium registration, cookie flags, preference and profile reload, task creation with mock AI, export, calendar navigation, second isolated browser context, logout everywhere, switching users, notification isolation, mobile password change, reauthentication and deletion |
| Responsive | Account controls at 360 px and desktop. Privacy, terms, forgot, reset, verify, login and registration checked at 360, 768 and 1280 px |
| Negative paths | Server tests cover forged and expired credentials, cookie header and origin denial, hash and replay checks, ownership injection, foreign IDs, live AI consent denial and disabled access after session revocation |
| Persisted data | Two of two users recovered their original isolated records and themes after API and database restart |

[Desktop settings](production/settings.png) and [mobile settings](production/account-mobile.png) show synthetic accounts. Local browser checks ran against mock AI and disabled outbound mail. A second browser context represents a second client, not a physical device. Hosted TLS, external email, real model output, iOS/WebKit, live backups and cloud availability remain unverified.

## Local performance results

Windows, Intel Core i5-1135G7, eight logical processors, approximately 15.7 GiB RAM, Node 24.20.0. Each synthetic user logs in, reads dashboard and tasks, creates and updates a task, filters by priority, reads a calendar month and completes a task. Test IP limits are raised only inside the isolated process. Each group is one burst and later groups reuse the fixture database. CPU is API process CPU time divided by elapsed time and can exceed one core. RSS is end-of-run memory, not peak. Times are milliseconds across attempted HTTP requests, rounded. Skipped steps after a failed login are excluded.

| Users | Requests | Mean | Median | P95 | Failed HTTP | Requests/s | CPU | RSS MiB |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 40 | 110 | 14 | 861 | 0% | 29.92 | 178% | 153 |
| 10 | 80 | 154 | 10 | 1,164 | 0% | 39.77 | 215% | 164 |
| 25 | 200 | 379 | 15 | 3,386 | 0% | 36.74 | 202% | 178 |
| 50 | 400 | 785 | 12 | 7,034 | 0% | 33.42 | 215% | 136 |
| 100 | 562 | 873 | 12 | 8,110 | 6.05% | 38.11 | 216% | 148 |

The first version used bcryptjs on the Node event loop. Two workflows failed at 25 concurrent users and P95 was 7,151 ms. Moving password work to two short-lived workers with a bounded queue improved the 25-user P95 to 3,386 ms with no failures. Hashing remains the bottleneck. At 50 users mean login time was 6,201 ms. At 100 users 34 logins were rejected with HTTP 503 when both workers and the 64-slot queue were full. This is a 34% failed user journey rate. The safety stop fired. Increasing the queue would increase waiting time. Keep protection and benchmark realistic staggered traffic on staging before choosing instance capacity. The small indexed list explain examined five keys and five documents to return five rows in 1 ms. This does not measure large accounts or certify any provider capacity.

## Security, operations and next steps

The production server audit and complete client audit returned zero reported findings. The server development tree retains 19 moderate findings via Jest and nodemon dependencies on glob and minimatch. The [V2 advisory analysis](FINAL-QA.md) describes the chains. No forced downgrade or override was used. Morgan was removed. Request logs use generated IDs, route templates, status and duration. Bodies, authorization headers, cookie values and query strings are omitted. An error boundary handles rendering failures. External error collection, uptime alerts and recovery drills require operator setup. In-process limiters are suitable only as a first single-instance layer. Confirm trusted proxy behavior and shared-IP false positives on staging.

For every required variable, account, backup decision and rollback step follow [PRODUCTION-DEPLOYMENT.md](PRODUCTION-DEPLOYMENT.md). Review the [API](API.md), [schema](DATABASE.md) and [architecture](ARCHITECTURE.md). Set up isolated staging first. Approve an operator contact and retention schedule, validate email links and backup restores, and test the same-site deployment before inviting anyone. The local workflow script accepts no public target. Run node server/scripts/verify-workflows.js for persistence or add --load for the bounded test. Do not run the load mode on a shared host.

## Local inspection

Run these commands from the v2 root in separate PowerShell terminals to reproduce the review session. Use temporary accounts. Restarting the demo API discards its database.

~~~powershell
$env:PORT='5092'
$env:CLIENT_URL='http://localhost:5182'
npm.cmd run dev:server:memory
~~~

~~~powershell
$env:VITE_DEV_API_PROXY='http://localhost:5092'
npm.cmd --prefix client run dev -- --port 5182 --strictPort
~~~

Open http://localhost:5182. The readiness check is http://localhost:5182/api/ready.
