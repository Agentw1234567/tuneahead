# Contributing

This is a bounded academic prototype (CEN 4010 Final Project), not an actively
maintained open-source project, but the usual hygiene still applies if you
fork or extend it.

## Setup

No install step — see the README's *Running it locally* section. Requires
only Node.js ≥ 18.

## Before submitting a change

```bash
npm test
```

All 34 tests must pass. If you change `src/services/forecastingEngine.js` or
`src/middleware/accessControl.js` in particular, add or update a test rather
than relying on manual verification — see `docs/Solution_Design_Report.md`
Section 6.3 for why those two components specifically are held to that bar.

## Code style

- No build step and no external dependencies by design (`src/lib/miniHttp.js`
  exists specifically so the project needs no `npm install`) — keep it that
  way unless the environment constraint that motivated it no longer applies.
- Each `src/services/*.js` file owns exactly one responsibility and one
  collection in `src/data/store.js` — see the Solution Design Report, Section
  5.1, before adding a feature that crosses that boundary.

## Reporting an issue

Open a GitHub issue describing the expected vs. actual behavior, and include
the relevant request (method, path, headers, body) if it's API-related.
