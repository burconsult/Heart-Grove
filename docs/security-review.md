# Heart Grove 3.3 security review

12 December 2026

The final clean install reported zero known npm vulnerabilities. The review covered the locked dependency tree, browser inputs, diagnostics and the public event handlers. Tests exercise the handlers locally. Production hosting rules, traffic controls and the live Redis store were outside this review.

## High priority

1. **Dependency advisories addressed.** The starting audit flagged 13 packages, including one critical and seven high ratings. Compatible patches and removal of the unused CLI dependency chain cleared the audit. These ratings describe dependency advisories and do not establish exploitability in the shipped game.

## Medium priority

2. **Request and log sizes bounded.** The public handlers previously accumulated arbitrary request chunks. [The shared reader](../server/jsonBody.js#L12) enforces JSON, rejects browser requests marked as coming from another origin and caps events at 16 KiB. [Telemetry](../api/telemetry.js#L38) bounds timestamps and metadata. Direct clients can still submit events. Treat public counters as approximate. If abuse occurs, apply rate limits at the hosting layer.

## Lower priority

3. **Local profile.** The title uses the saved gardener. Inbound parameters cannot override the profile or set a destination. [Profile colors](../src/core/ProfileStore.ts) accept only declared palette names or hex values.
4. **Local access narrowed.** The [development server](../vite.config.ts#L11) and review preview bind to loopback by default.

Repeat with `npm ci`, `npm audit`, `npm run audit:full` and `npm run test:smoke`.
