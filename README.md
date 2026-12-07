# TuneAhead

**Predictive maintenance forecasting for household vehicles.**
CEN 4010 (Principles of Software Engineering) — Final Project prototype.

TuneAhead watches how a household actually drives its vehicles — logged
odometer readings over time — and turns that into a single, prioritized list
of upcoming maintenance, instead of a generic "every 3 months" reminder. It
flags items that are overdue or due soon, explains *why* in plain language,
and tells you honestly when it doesn't have enough data yet to be confident.

> The full Solution Design Report — problem scenario, requirements,
> architecture, design rationale, and validation evidence — lives at
> [`docs/Solution_Design_Report.md`](docs/Solution_Design_Report.md). This
> README covers what the prototype is and how to run it.

## Why this exists

Most people don't track maintenance by a fixed calendar — a car driven
25,000 mi/year and one driven 6,000 mi/year need completely different
reminder timing, and a reminder that ignores that gets ignored right back.
TuneAhead's core bet is: **forecast from actual usage, not a static
schedule**, and be explicit about confidence when the data is thin.

## What's actually implemented

This is a bounded, working prototype, not a mockup — deliberately scoped to
**one household, two vehicles, synthetic seed data**, so the full
register → log mileage → forecast → alert → acknowledge/service loop can be
exercised end to end and graded, rather than spreading effort across a
larger, shallower surface.

| Capability | Status |
|---|---|
| Register a vehicle against a manufacturer maintenance schedule | ✅ |
| Log mileage (manual or simulated low-confidence "OCR") | ✅ |
| Usage-rate-based forecasting (due mileage / due date) | ✅ |
| Confidence flagging on sparse data, deviation flagging on usage spikes | ✅ |
| Cross-vehicle, safety-ranked alert prioritization | ✅ |
| Acknowledge / dismiss alerts, with reasons recorded | ✅ |
| Completed-service recording that re-baselines the forecast | ✅ |
| Household-scoped access control + audit log on every request | ✅ |
| Automated test suite (34 tests, see below) | ✅ |
| Multi-household login / accounts | ❌ out of scope (see Known Limitations) |

## Architecture, in one paragraph

TuneAhead is a **Layered Architecture** (Presentation → Application →
Information), chosen over Microservices/Event-Driven/Client-Server for this
scale — see the Solution Design Report, Section 6, for the full comparison
and rationale. The **Forecasting Engine** is the only component allowed to
produce a new prediction; the **Alert Service** only ever prioritizes and
tracks acknowledgment of what the engine already decided — that separation
is what makes "the system never silently overrides what a human already
decided about an alert" a structural guarantee instead of a hope.

```
Dashboard (public/)
   │  fetch() + x-household-id header
   ▼
Access Control & Audit  ──────────────────────────────▶  Audit Log
   │
   ▼
Vehicle & Schedule Svc   Mileage Intake Svc   Forecasting Engine   Alert Svc   Service Record Svc
   └──────────────────────────────┴───────────────────┴──────────────┴──────────────┘
                                          │
                                          ▼
                              Information Layer (store.js)
```

## Running it locally

Requires only Node.js ≥ 18 (no `npm install` needed — see *Why no
dependencies?* below).

```bash
git clone https://github.com/Agentw1234567/tuneahead.git
cd tuneahead
npm run seed    # populates one demo household with 2 vehicles + history
npm start       # http://localhost:3000
```

Open `http://localhost:3000` in a browser. The dashboard is pre-filled with
household id `hh_demo` — the seeded demo household — so alerts appear
immediately without registering anything by hand. To see the "empty state"
and the full register → log mileage flow, type a different household id
(e.g. `hh_newuser`) into the top-right field and click **Load**.

### Configuration

The only configurable setting is the port the server listens on:

```bash
PORT=4000 npm start
```

Defaults to `3000` if unset. There is no other configuration (no API keys,
no database connection string) — see *Why no dependencies?* below for why.

### Running the tests

```bash
npm test
```

34 tests across 6 files, run with Node's built-in test runner (no test
framework dependency either). Each file isolates its data into its own
temp-file-backed store, so files never interfere with each other or with
`src/data/db.json`. See `docs/Solution_Design_Report.md` → *Validation
Evidence* for what each test actually checks and why, mapped back to the
FR/NFR it validates.

### Why no dependencies?

The prototype was built and graded in a sandbox with no outbound access to
npm's registry. Rather than ship something that only works if `npm install`
happens to succeed, `src/lib/miniHttp.js` is a small, dependency-free
HTTP router built on Node's built-in `http` module, with the same
`(req, res, next)` handler shape Express uses — so every route and service
file reads like ordinary Express code, and swapping in real Express later
(if deploying somewhere with registry access) is a one-line change per
route file, not a rewrite.

## API summary

All endpoints except `/vehicles/catalog` and `/healthz` require an
`x-household-id` header.

| Method & path | Purpose |
|---|---|
| `POST /vehicles` | Register a vehicle (`make`, `model`, `year`, `odometer`) |
| `GET /vehicles` | List this household's vehicles |
| `GET /vehicles/catalog` | Supported make/model combinations |
| `GET /vehicles/:id/schedule` | A vehicle's manufacturer maintenance schedule |
| `POST /mileage-logs` | Log an odometer reading |
| `POST /mileage-logs/:id/confirm` | Confirm/correct a low-confidence reading |
| `GET /mileage-logs/:vehicleId` | Mileage history for a vehicle |
| `GET /alerts` | Prioritized, cross-vehicle pending alerts |
| `POST /alerts/:id/ack` | Acknowledge (`will_schedule` / `already_serviced` / `dismiss`) |
| `POST /service-records` | Record a completed service |
| `GET /service-records/:vehicleId` | Service history for a vehicle |

## Known limitations (documented scope cuts, not oversights)

- **No real authentication.** The `x-household-id` header stands in for a
  logged-in session. A real deployment needs an actual identity layer.
- **Two hardcoded vehicle models** (Honda Civic, Toyota RAV4) in a static
  schedule catalog, standing in for a real manufacturer-data integration.
- **Simulated OCR confidence**, not a real vision/OCR API call.
- **No stakeholder discovery interviews have been conducted** (Solution
  Design Report, Section 2.1) — this is the first gap to close before any
  real-world use.
- **No deployment** — the grading brief weighs the PDF Report and GitHub
  repository over a hosted demo, and this sandbox has no outbound network
  access for a deploy step; `npm run seed && npm start` is the intended way
  to see it run.

## Project layout

```
src/
  server.js              app wiring (routes, static files, error handling)
  lib/miniHttp.js         dependency-free Express-shaped HTTP router
  services/                Application layer: one file per responsibility
  middleware/accessControl.js   household scoping + audit logging
  data/store.js            Information layer (JSON-file store)
  data/seed.js              demo data for household hh_demo
public/                    vanilla JS/HTML/CSS dashboard (no frameworks)
test/                      34 automated tests (node:test)
docs/Solution_Design_Report.md   full report (architecture, requirements, validation)
```
