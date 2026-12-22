# Final engineering assessment

## Review scope

Local feature/taskflow-v2 checkout of sama-adithya-reddy/syncsas-task-manager. The separate Flask project is outside this Git root. No push, merge, deployment or database migration. The review used isolated local MongoDB processes and disposable accounts. Only environment examples belong in Git.

## Before and after

| Check | Initial V2 | Final review |
|---|---:|---:|
| Server | 78/78 | 78/78 |
| Client | 49/49 | 55/55 |
| Lint warnings | 8 | 0 |
| JS gzip | 137.16 kB | 138.10 kB |
| Server development findings | 19 | 19 |

The six additional cases cover spring motion enabled and disabled, a preference change during a counter animation, closing quick creation with filters intact, multibyte password feedback and Enter in the command palette. One dashboard lookup timed out during a concurrent run. The full rerun passed with two workers. The test configuration limits concurrent jsdom instances without changing assertions, timeouts or test isolation. Jest reported all suites passing despite PowerShell treating its experimental VM module warning as an error record. The isolated restart probe also passed.

## Recruitment assessment

These are engineering judgments based on the review, not an automated performance or compliance score.

| Area | /100 | Evidence and deductions |
|---|---:|---|
| UI design | 86 | Consistent indigo actions, readable status labels and a restrained dashboard. Dense board controls and long dashboard scans leave room for refinement. |
| UX | 84 | Calendar prefill, undo on failed moves, keyboard palette and edit-before-save AI. A stacked mobile board makes distant moves less convenient. |
| Animations | 83 | Damped pickup, pointer tracking, settling, rollbacks, chart reveals, counters, completion feedback, theme transitions and inert dialog exits. No measured frame budget on low-end devices. |
| Frontend | 82 | Shared snapshot, filters in URLs, aborts and separated validation. Some views duplicate workspace reads and page through every result. |
| Backend | 86 | Validated owner-scoped operations, rate limits and integration coverage. No distributed limiter or workload benchmark. |
| Database | 83 | Indexes, owner boundaries and successful restart probe. No immutable completion history or backup restore drill. |
| AI integration | 78 | Honest mock mode, explicit acceptance, editing and cancellation. The planner considers 50 open tasks. No live model evaluation. |
| Security | 79 | Tested isolation, password hashing, production audit clean. Browser token storage, development advisories and no independent penetration test limit confidence. |
| Responsiveness | 85 | Nine authenticated routes or views across seven widths. No physical touch, iOS or Firefox evidence. |
| Code quality | 82 | Clean lint and separated helpers. Large task and layout components and duplicated fetching still add maintenance cost. |
| Testing | 84 | Unit, integration, browser and persistence checks. One high-concurrency timing failure and no continuous cross-browser suite. |
| Documentation | 84 | Setup, API, database, architecture, AI disclosure and visual evidence. Candidate confirmation and organization URL verification remain open. |
| Interview demo | 87 | Strong local workflow and demo video. Temporary data, synthetic AI and the absence of live deployment limit demonstrations. |

## Security disposition

npm audit reported 19 moderate package findings in the server development tree, both before and after the compatible update check. These reflect two vulnerable package families and their dependents. They do not represent 19 independent web API exploits. The client audit and server audit with --omit=dev each reported zero. Audit results cover known registry advisories only.

- Jest 30.5.2 reaches glob 13.0.7 through reporters, config and runtime. Its transform and coverage path goes through babel-plugin-istanbul, test-exclude 7.0.2 and glob 10.5.0. The reported risks involve incomplete cancellation of traversal and unbounded expansion of ignore patterns (GHSA-3g3m-2fjr-6pw4 and GHSA-qxr8-q827-836c).
- These paths include minimatch 10.2.6 and 9.0.9. Nodemon 3.1.14 also uses minimatch 10.2.6. Pattern amplification and inaccurate escaping can waste resources or match unexpected paths (GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4).
- The affected code runs in file watchers, test discovery and coverage tooling. Avoid untrusted patterns and repositories in privileged CI. Use npm ci --omit=dev for the server runtime. No request handler was found forwarding task fields to these matchers.
- npm outdated showed installed glob and minimatch versions already at their allowed targets. The suggested forced Jest and nodemon downgrades were rejected. A targeted compatible update changed lockfile root metadata only. No override or major dependency was introduced. Recheck upstream dependency ranges during maintenance.

## Evidence and boundaries

Playwright exercised authentication, refresh, all sidebar destinations, profile navigation, Ctrl+K, keyboard activation, search, combined filters and sorting, task details, CRUD, dismissals, mobile navigation, calendar month changes, date prefill, mock suggestions, theme persistence, board drag and failed keyboard moves. The injected 503 was expected. The six-record sample showed six total, two completed, two in progress and two overdue. One keyboard defect reopened Profile when Enter restored focus. Preventing the default action resolved it in a browser rerun.

The viewport sweep covered 360, 390, 768, 1024, 1280, 1440 and 1920 pixels. No page-level overflow was observed. Reduced-motion entrance duration measured 0.01 ms. The screenshot review covered login, registration, tasks, board, calendar, dashboard, date views, categories, settings, analytics, mock AI, dark mode, palette and mobile states. The not-found route also rendered. The screen recordings document representative interactions. They do not prove every option combination, long-session behavior, all error paths or screen-reader support.

[Current screens](v2/) and [walkthrough](v2/demo/walkthrough.webm). The walkthrough predates the final keyboard and password-message fixes. See [persistence](DATABASE.md) and [architecture](ARCHITECTURE.md) for implementation details.
