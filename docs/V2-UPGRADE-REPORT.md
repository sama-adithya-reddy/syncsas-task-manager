# TaskFlow AI V2 upgrade report

See [final QA](FINAL-QA.md) for the subsequent refinement, current security review, recruitment assessment and [updated recording](v2/demo/walkthrough.webm). The verification figures below are the initial V2 baseline.

## Scope and audit

The outer TaskFlow folder held an unrelated Flask and SQLite application. It was preserved. This checkout is the named GitHub repository at edd1202 on local branch feature/taskflow-v2. The clean baseline had React, Vite, Express, MongoDB, owner-scoped task queries, JWT sessions, Zod validation, pagination and a provider abstraction. Only Dashboard and Tasks were available after login. Planning across dates and statuses required repeated filtering. No remote write or deployment was performed.

## What to demonstrate in an interview

1. Start on Dashboard. The summary links to filtered work. Analytics groups current records by creation date and latest completion date. Deleted tasks and earlier completions cannot be reconstructed.
2. Drag a board grip or use Space, arrow keys and Space. The client shows the new status immediately, sends a PATCH and restores the previous state on failure.
3. Choose a calendar day and create a task. The form preselects that local date. Today and Upcoming give shorter queues.
4. Generate mock AI copy, edit and accept it, then save. Accepting changes the draft. The final save writes the database record. Cancellation aborts the client request.
5. Press Ctrl+K to find tasks and commands. Dismiss a deadline notice, reload and switch themes. Dismissals are scoped by user on the current browser.

## Engineering changes

The changes are in client/src, including App, main, index.css, pages, components, api/index.js, hooks/useWorkspace and tests. See git status --short -uall for the complete file list. Docs and captures are under docs. OpenAI Codex assisted with implementation and verification.

The workspace loads authenticated pages of 100 tasks into a shared snapshot, deduplicates IDs and cancels stale requests. List filtering remains server-side. Board and date views also fetch matching pages. This is practical for personal task sets but duplicates some reads and scales linearly in client memory. See [architecture](ARCHITECTURE.md), [API](API.md) and [storage](DATABASE.md). No backend, schema, environment, deployment configuration or app dependency changes. Playwright Core and Prettier ran from a temporary tooling directory.

CSS and native pointer events provide page and dialog entrances, sidebar resizing, button feedback, staggered statistics, bar and progress reveals, task completion feedback, drag previews, drop highlights and AI generation feedback. Shared Modal, dashboard classes and task styles reuse these patterns. No animation library was added. The subsequent refinement added spring-based board motion and dialog exits.

## Verification

- Jest passed 78 tests across 10 suites including authentication, ownership, task operations and AI. Vitest passed 49 tests across seven files. New coverage includes pagination, aborts, failures, activity buckets and keyboard board rollback.
- Oxlint exited successfully with eight warnings about Fast Refresh exports, React effects and a provider ref diagnostic. The provider reads the request ref in callbacks and cleanup. Vite built 2,336 modules in 1.29 seconds. JS was 137.16 kB gzipped and CSS 10.27 kB. No before-and-after speed claim.
- npm reported 19 moderate server findings including development packages. The production-only server audit and client installation reported zero. No forced dependency upgrades.
- Chromium exercised registration, logout, login, refresh, filtered search, task details, creation, editing, deletion, drag persistence, keyboard rollback with a deliberately injected 503, month changes, date prefill, mock generation and acceptance, palette, sidebar, notification dismissal, theme persistence and mobile navigation. The injected failure produced an expected console error. No unexpected page errors observed in successful runs.
- Dashboard, list, board, calendar, analytics, settings, categories, today and upcoming showed no document overflow at 360, 390, 768, 1024, 1280, 1440 and 1920 px. Reduced-motion emulation yielded a 0.01 ms main entrance. These checks do not establish full accessibility compliance. Physical touch devices, screen readers, Safari, Firefox, live Anthropic, hosting and large data sets remain unverified.
- [Before](before/), [V2 screenshots](v2/) and [demo video](demo/taskflow.webm) use synthetic data. Captures preceded final contrast and filter-chip polish.

## Run locally

From v2 install once with npm.cmd run install:all. In separate PowerShell terminals run the following blocks.

~~~powershell
$env:PORT='5089'
npm.cmd run dev:server:memory
~~~

~~~powershell
$env:VITE_DEV_API_PROXY='http://localhost:5089'
npm.cmd run dev:client
~~~

Open http://localhost:5173 and register. The mock provider needs no key. Stopping the API discards this database. Run npm.cmd test, npm.cmd run lint and npm.cmd run build for automated checks.
