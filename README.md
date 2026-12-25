# RaceLab — Interactive UI Race Condition Playground

[![Tests](https://github.com/abhijeetagawane/racelab/actions/workflows/ci.yml/badge.svg)](https://github.com/abhijeetagawane/racelab/actions)

[**Try the web demo**](https://abhijeetagawane.github.io/racelab/) · [Try double submit](https://abhijeetagawane.github.io/racelab/?case=checkout) · [Source code](https://github.com/abhijeetagawane/racelab)

**Break your app before your users do.**

RaceLab is an open-source, local-first interactive laboratory for UI concurrency and reliability problems. Reorder responses, inspect a real deterministic state transition, and compare the same event stream in an unsafe implementation and a corrected one.

![RaceLab workbench](docs/workbench.png)

Unlike random fault injection, the core is a small virtual-time reducer. Every experiment is repeatable and can be stepped backward without replaying a network request. All examples are synthetic: no payment, document, credentials, or real upload is involved.

## Try it

With Node.js 22+:

```sh
git clone https://github.com/abhijeetagawane/racelab.git
cd racelab
npm run dev
```

Open the displayed local URL. No dependencies are needed for the interactive lab or unit tests. Choose an experiment, play, scrub or click timeline events. Use the sliders to change response delays, or reverse their order. Click **Copy replay link** to share the scenario, response delays and exact selected millisecond (or the initial Ready state). A shared link opens paused; malformed replay settings revert to the selected scenario defaults. Only synthetic numeric parameters are included. The two UI states are computed from the same input events, never hard-coded into a video.

## Four reproducible experiments

| Scenario | Fault | Corrected model |
| --- | --- | --- |
| Stale search | A late response overwrites the latest query | Request-version guard |
| Double submit | Two simulated checkout requests create two mock orders | Stable operation key with atomic server deduplication (modeled) |
| Stale optimistic state | Late older snapshot overwrites newer intent | Monotonic version check |
| Lost acknowledgement | Bytes sent incorrectly become a success indicator | Confirmed status after idempotent retry |

The two delay sliders affect server responses in the first three experiments. Upload uses a fixed network timeline: progress, acknowledgement loss, reconnect, retry, confirmation. The models intentionally simplify production systems. For example, versioning must be coordinated with an authoritative server and idempotency must be enforced atomically; attaching a key alone is not sufficient.

The **corrected** result is expected to pass the scenario's explicitly stated invariant. The unsafe result can also pass when a race is no longer triggered (reverse time order in search or optimistic state). A pass here does not establish safety of your actual application.

## Export and run a regression test

Click **Export test**. The downloaded JavaScript spec uses @playwright/test and tests the selected RaceLab fixture, including the chosen schedule and final invariant. It does not automatically generate a test of your own website. To run it, copy it into a project with Playwright installed, point RACELAB_URL at a running RaceLab instance, then run its Playwright test runner.

For your app, use real network mocks and explicit response gates rather than fixed sleeps. See [the adaptation guide](docs/adapt.md), which includes an illustrative route-controlled search regression test.

## API

The dependency-free engine: `public/engine.js`. Each call is pure:

```js
import {schedule, evaluate} from './public/engine.js';
const events = schedule('search', 1200, 350);
const result = evaluate('search', events, Infinity);
// result.brokenPass === false; result.fixedPass === true
```

The browser exposes `window.raceLab.getState()`, `select(id)` and `replay(delayA, delayB, timestamp)` for deterministic local testing. All simulation state is local to the current page; replay links encode only the selected preset, delays and playhead.

## Verify

```sh
npm ci
npm test
npx playwright-core install chromium
npm run test:browser
```

The unit suite covers failure/success invariants, changing arrival order, idempotency, acknowledgement loss, seek determinism and input bounds. The browser suite executes the four lab experiences, checks the final outcomes, downloads test files, exercises controls and checks mobile overflow. CI uses Chromium.

## Why these cases?

Examples are original and simplified, informed by documented classes of problems:
- [React: race conditions when fetching data](https://react.dev/learn/you-might-not-need-an-effect)
- [TanStack DB #1374](https://github.com/TanStack/db/issues/1374)
- [TanStack Query: concurrent optimistic updates](https://github.com/TanStack/query/discussions/11408)
- [TanStack Query: duplicate mutations](https://github.com/TanStack/query/discussions/10041)
- [Playwright network mocks](https://playwright.dev/docs/mock)

RaceLab is not a replacement for a fault-injection proxy, real-device testing, test coverage, or a production reliability review. It uses zero services for its scenarios, no telemetry and no accounts. The package's test tooling requires a local browser. The site is static and may be hosted on GitHub Pages. Do not add private data to fixtures or attachments. MIT.
