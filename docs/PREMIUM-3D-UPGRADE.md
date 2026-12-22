# TaskFlow AI premium 3D experience

The local baseline is f01bd7e on feature/production-readiness, including 03bd761. The changes on feature/premium-3d-experience are frontend and documentation work. The Express API, MongoDB models, HttpOnly sessions and authorization rules remain unchanged.

## Product and design

- **First visit.** LandingPage gives signed-out visitors a responsive introduction, sign-in and registration links, a mobile menu, theme switch, feature sections and creator attribution with a GitHub link. The four selectable previews show screenshots from a synthetic workspace. They explain the product without exposing a user's tasks.
- **Returning users.** The root route checks the session and sends signed-in users to the dashboard. AuthLayout reuses the planner illustration alongside real account forms. The scene never handles form input.
- **Everyday work.** Dashboard spacing, chart entrances, the completion dial and empty state received small adjustments. The board shows a lifted card, clearer drag handles, highlighted destinations and empty-column drop cues. The assistant shows generation and acceptance feedback. Existing task persistence and suggestion review remain in place.
- **Review.** A recruiter can inspect real views before registration. A frontend interviewer can examine the renderer lifecycle and routing tests. For daily use, the workspace avoids the animated illustration entirely.

## How the illustration works

PlannerScene owns visibility, capability checks and cleanup. Its art.js module draws original planner artwork and a static canvas poster. The dynamically imported render.js uses Three.js 0.188.0 and WebGL2. A perspective camera, beveled extruded shapes, canvas textures, soft shadow planes and directional and ambient lighting give the cards depth. Pointer easing, scroll tilt and a floating cycle animate the stack. A checkmark changes the example progress from 33% to 67%. The illustration is decorative and independent of stored statistics.

One isolated scene only needs a React lifecycle wrapper and direct Three.js calls. Adding React Three Fiber or Drei would add dependencies for abstractions this implementation does not require. The trade-off is explicit ownership of observers, animation frames, GPU resources and context disposal.

## Accessibility and resource use

The page content, navigation and forms remain HTML. Reduced motion, data saving, reported memory of 2 GB or less, missing browser capabilities and WebGL failure select static artwork. A lost context also falls back to the poster. The render loop pauses offscreen and in hidden tabs. Pixel ratio is capped at 1.7 or 1.25 on small displays and can fall to 0.85 under slow rendering. The mobile header controls measured 44 by 44 CSS pixels at 360 px width. Hardware performance and assistive technology coverage still require device testing.

## Local production measurements

Three fresh Chromium contexts per route and build, local static hosting, synthetic accounts and software WebGL. Times are medians in milliseconds. Heading time measures DOM insertion. First contentful paint can include loading UI. JavaScript counts include requested chunks, with gzip estimated separately per file using Node zlib. They exclude CSS and images.

| Build and route | Heading | First paint | JS bytes | Gzip bytes |
|---|---:|---:|---:|---:|
| Previous dashboard | 137 | 124 | 452077 | 141859 |
| Current dashboard | 144 | 104 | 420753 | 138800 |
| Previous login | 87 | 140 | 452077 | 141859 |
| Current login with WebGL | 103 | 156 | 959130 | 271117 |
| New landing with WebGL | 103 | 164 | 959130 | 271117 |

No layout shifts were reported during the short observation windows. The dashboard avoided the renderer. Its heading appeared 7 ms later despite earlier first paint. The enhanced login costs 129258 extra compressed bytes. These samples cannot establish a general speed improvement. The previous single entry was 452.07 kB. Vite now reports a 274.86 kB entry plus shared and route chunks. All 16 JS assets together total 1042968 bytes, 300658 gzipped. Splitting defers work but increases total build size.

## Verification and evidence

From v2 run `npm run lint`, `npm run build`, `npm run test:client` and `npm run test:server`. The previous 145 tests became 153 passing tests across 15 client files (68 tests) and 11 server suites (85 tests). Added coverage includes home routing, public interactions and scene lifecycle. Lint and production build passed. Client audit returned zero findings. The earlier server assessment lists 19 moderate development findings and zero production findings. See [QA](FINAL-QA.md).

Chromium checks covered navigation, previews, registration, account isolation, task editing and deletion, saved board moves after refresh, calendar, mock suggestions, notifications, theme persistence, responsive layouts and fallback rendering. Widths ranged from 360 to 1920 px. Synthetic test accounts used temporary MongoDB. Browser checks sampled workflows and do not establish coverage of every possible device or failure.

[Before](premium-before/) · [All updated screens](premium/) · [Landing](premium/landing.png) · [Hero](premium/hero.png) · [Login](premium/login.png) · [Registration](premium/register.png) · [Dashboard](premium/dashboard.png) · [Kanban](premium/kanban.png) · [Calendar](premium/calendar.png) · [Analytics](premium/analytics.png) · [Assistant](premium/ai.png) · [Settings](premium/settings.png) · [Dark](premium/dark-hero.png) · [Mobile](premium/mobile.png) · [Recorded browser walkthrough](premium/walkthrough.webm)

For the demo, use the README setup with the memory server. This session uses API port 5092, CLIENT_URL=http://localhost:5182 and VITE_DEV_API_PROXY=http://localhost:5092. Open http://localhost:5182 in a private window to see the public page.

## Deployment preparation

Ready for staging preparation. Verify Safari and Firefox, low-powered phones, GPU frame pacing, battery impact and real network load before launch. The demo uses mock AI and loses its data on memory-server shutdown. Hosted database persistence, email delivery, live AI and production cookie configuration require separate staging verification. See the [deployment runbook](PRODUCTION-DEPLOYMENT.md).

## Interview explanation

I wanted visitors to see how a task moves toward completion. I drew the planner once and reused that artwork on 3D cards and a static fallback. React controls when the scene runs. I measured what visitors download and verified that returning users can open the dashboard without loading Three.js.
