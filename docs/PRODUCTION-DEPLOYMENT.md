# Staging and production runbook

This is a preparation guide. No remote changes were made. Use disposable staging data first. The owner must authorize publishing, paid services, production access, database restores and cutover. Keep credentials in the relevant provider's secret settings, never in chat, source files, screenshots or build output.

## 1. Reproduce the local build

Open the Git checkout containing client, server, render.yaml and the root package.json. On this machine that is TaskFlow/v2. Install a supported Node 22 release matching CI or use the tested Node 24.20.0 environment. Use npm.cmd in Windows PowerShell.

~~~sh
npm run install:all
npm test
npm run lint
npm run build
node server/scripts/verify-workflows.js
~~~

Use npm run dev:server:memory and npm run dev:client in separate terminals for the standard local demo at http://localhost:5173. Without overrides Vite forwards /api to port 5000. For persistent local work create an ignored server/.env from server/.env.example, set a fresh JWT_SECRET and a private development database URI, then use npm run dev:server. Never reuse a production database in development. The temporary launcher pins mock AI and disables email.

## 2. Plan origins before creating services

### Single web service

Express can serve both the React build and the API at one HTTPS origin. Follow sections 3 and 4, then use the server settings in section 5 with these changes. The existing render.yaml configures the API only.

- Use the repository root containing both client and server. Set the build command to `npm run build:single` and the start command to `npm start`. The build command performs clean dependency installs.
- Set `SERVE_CLIENT=true` and set `CLIENT_URL` to the exact public origin, such as `https://taskflow.example.com`. Leave `VITE_API_URL` unset so requests use `/api`.
- Keep `/api/ready` as the health check. Skip section 6. Reload `/tasks` directly and verify the browser loads the app and calls the API on the same host. Use that host for both sets of checks in section 7.

### Separate frontend and API services

Use separate staging and production environments. This guide uses app.staging.example.com with api.staging.example.com for staging and app.example.com with api.example.com for production. Replace every example with domains you control. Use different registrable domains for staging and production if possible. All browser endpoints require HTTPS outside local development. The SPA and API must be same-site, even though they have different origins. Two unrelated default provider domains may fail because SameSite=Lax excludes cross-site fetches. No third-party-cookie exception is required with sibling hosts.

Create accounts for GitHub, MongoDB Atlas, Render, Vercel and a domain/DNS provider if needed. Recovery requires a verified sending domain and Resend account. Live AI is optional. Do not purchase anything until you have reviewed pricing and approved it.

## 3. Create isolated Atlas storage

1. Create an Atlas project for staging. Choose a cluster in a region near the API and inspect its pricing, storage limits and backup options. Wait for the cluster to be available.
2. Under Database Access create a dedicated application user with a strong generated password. Grant readWrite only on taskflow_stage. Keep Atlas administrator credentials separate. Ensure the deployment can create the declared indexes and supports multi-document transactions.
3. Under Network Access add the API's documented outbound ranges. Obtain these from the Render service's Connect or networking settings once created. If testing from a workstation add only its current public IP temporarily. Avoid unrestricted access. Remove temporary entries after testing.
4. In Connect choose Drivers and Node.js. Copy the SRV URI privately, encode reserved characters in credentials and put /taskflow_stage before the query string. Use TLS and majority writes. An example shape is `mongodb+srv://<user>:<password>@<cluster>/taskflow_stage?retryWrites=true&w=majority`. Never disable certificate verification.
5. Store the result only as the staging service's MONGODB_URI. Use a different project, user, credentials and taskflow_prod database for production. There is no automatic data migration. Do not point staging or tests at production.

See [Atlas connection steps](https://www.mongodb.com/docs/atlas/connect-to-cluster/) and [Render outbound addresses](https://render.com/docs/outbound-ip-addresses).

## 4. Prepare the approved Git revision

Review git status --short -uall, git diff --check and the exact staged diff. Exclude local configuration, logs, data, credentials and unrelated files. Commit the intended production branch locally after review. Only after owner approval publish that branch and open a pull request. The workflow runs separate Node 22 client and server jobs using their lockfiles on pull requests and pushes to main. Require them to pass. Record the candidate SHA and the last known good SHA. Do not merge or enable automatic production promotion during staging.

## 5. Configure Render

Use a Web Service from the approved GitHub revision. Choose server as root, Node as runtime, npm ci --omit=dev as build and npm start as start. Use /api/ready for readiness. Review render.yaml before using Blueprint. Keep automatic deployment disabled. Set the custom API domain in Render, follow its DNS instructions and wait for TLS. If IP ranges are unavailable until creation, add them to Atlas and retry the deployment after provisioning.

| Server setting | Value |
|---|---|
| NODE_ENV | production, including hosted staging |
| NODE_VERSION | 22, matching the blueprint and workflow |
| MONGODB_URI | Environment-specific Atlas SRV URI |
| JWT_SECRET | Unique random 48-byte secret per environment from a secure generator, at least 32 characters |
| JWT_EXPIRES_IN | 7d or shorter, such as 12h |
| CLIENT_URL | Exact HTTPS frontend origin without path. First origin receives email links. Use comma-separated trusted origins only |
| TRUST_PROXY | true only after confirming the single trusted hop and client IP handling |
| API_RATE_LIMIT_MAX | 300 requests per IP per minute initially |
| AUTH_RATE_LIMIT_MAX | 20 per IP per 15 minutes per limiter |
| AI_RATE_LIMIT_MAX | 30 requests per signed-in user per 15 minutes |
| AI_PROVIDER | mock initially |
| MOCK_AI_LATENCY_MS | 400 or another value from 0 to 10000 |
| ANTHROPIC_API_KEY and ANTHROPIC_MODEL | Only after provider approval and testing, server only |
| RESEND_API_KEY and EMAIL_FROM | Both absent to disable delivery. Otherwise use a restricted sending key and verified sender |

Render supplies PORT. Configure its secrets privately. Check /api/ready returns HTTP 200 and /api/health reports a connected database. Investigate network access, database name and DNS if startup fails. Never paste connection strings into diagnostic logs. See [Render web services](https://render.com/docs/web-services).

## 6. Configure Vercel

Import the same approved revision with client as project root, Vite preset, npm ci install, npm run build and dist output. Assign the frontend hostname and complete DNS and TLS verification. Set VITE_API_URL to https://api.staging.example.com/api and optionally VITE_SUPPORT_EMAIL to a public monitored address. Rebuild whenever these values change. All VITE_ values are public. Never put server keys in Vercel client configuration. Review [Vercel Vite routing](https://vercel.com/docs/frameworks/frontend/vite) and client/vercel.json. Reload /tasks, /calendar, /settings and /privacy directly. Each must serve the SPA. Do not grant arbitrary preview domains access to the production backend.

## 7. Verify before inviting anyone

1. In a clean browser open the staging app. Check API requests reach the intended hostname. Verify credentialed CORS returns the exact frontend origin, and browser requests use X-TaskFlow. Check registration sets a host-only HttpOnly, Secure, SameSite=Lax cookie without a JWT in the response body. Never record its value.
2. Create two disposable accounts in separate browser profiles. Add distinct tasks and preferences. Reload, log out and sign in again. Verify dashboard totals, analytics, calendar, reminders, search, exports and task details show only the correct user's data. Check another user's task ID returns 404 using authorized staging fixtures.
3. Open account A on a second device. Verify its tasks and theme. Check logout here leaves the other device active and logout everywhere ends both on their next request. Check mobile password changes and deletion on a disposable fixture.
4. Restart only the staging API and verify records remain. Confirm the intended database in Atlas. Never restart a shared or production cluster as a test. Verify transaction-backed deletion removes the staging account and owned tasks.
5. For email, verify domain records in Resend, configure both settings, then test real delivery, expiry, replay, and the destination hostname using staging inboxes. Check spam handling. See [Resend email API](https://resend.com/docs/api-reference/emails/send-email). Keep mock AI until consent, data handling, provider access and quotas have been reviewed.
6. Have the owner approve terms, support contact, retention and privacy wording. Confirm anonymous visitors can reach both policies. Review costs and regional requirements.

## 8. Monitor and recover

Use a private or approved uptime monitor on /api/ready every 1–5 minutes. Start with alerts after two failures, repeated 503s, elevated P95, CPU saturation, database connection growth, disk pressure or failed backup jobs. Send alerts to a monitored owner channel. Use Render logs grouped by request ID, route template, duration and status. Check Atlas metrics separately. If enabling external error capture later, disable payloads, cookies, auth headers, URLs, breadcrumbs and personal data by default. Simulate one controlled staging incident and confirm alert delivery.

Atlas stores application records in the selected cluster. Check the actual project's [backup options](https://www.mongodb.com/docs/atlas/backup-restore-cluster/). Free tier snapshots may require an optional billed preview and may be unavailable. Flex provides a managed daily schedule. Dedicated options depend on tier and configuration. Check retention, restore destinations and cost in the console.

For beta target at least daily recovery points and seven days of retention. Record the actual recovery point and time commitments only after a restore exercise. If the plan cannot support the target, arrange an approved encrypted export schedule or change plans before launch. Restrict exports to authorized operators, use a secret manager or interactive prompt, encrypt with managed keys, store outside Git and synced desktop folders, audit access and expire copies. Never include database passwords in command arguments or shell history.

For an authorized restore select a snapshot in Atlas Backup, pick a separate isolated recovery cluster, disable external messages and AI, and restrict access. Use a fresh session secret. Invalidate restored recovery tokens and reconcile deletions made after the snapshot before exposing data. Compare per-owner counts, indexes and sampled records to the backup manifest. Run sign-in, isolation and dashboard checks against recovery fixtures. Record duration, remove temporary access and securely retire recovery data. Require dual review for production destruction and keep deployment identities separate from backup administrators.

## 9. Rollback

Pause traffic or invitation rollout. Identify the last compatible API and SPA pair and their environment revisions. Redeploy the pinned API then frontend, verify readiness, account boundaries, cookie flags and one reversible staging task. Preserve data and existing indexes. V2 used a different browser token contract. Do not silently revert a public site to that implementation. Use maintenance mode if no compatible pair exists. Rotate secrets if compromise is suspected, expect reauthentication and keep an incident record. Database restoration requires its own approved recovery decision.
