# TuneAhead — Predictive Maintenance Forecasting for Household Vehicles

**CEN 4010 — Principles of Software Engineering — Final Project**

**GitHub repository:** https://github.com/Agentw1234567/tuneahead
**Live demo:** No hosted deployment — the grading brief weighs the PDF report and the GitHub repository over a hosted demo, and the prototype was built in a sandbox with no outbound network access for a deploy step. The intended way to see it run is `npm run seed && npm start` (two commands, no dependencies to install — see *How the System Works* and the README). The screenshots in *Validation Evidence* below are taken from that exact local run.

---

## At a Glance

TuneAhead turns logged odometer readings into a single, prioritized "what's due and why" list across every vehicle a household owns, instead of per-vehicle dashboard lights and a static calendar schedule. The screenshot below is the actual running prototype, loaded from seed data — not a mockup:

![Dashboard alerts panel, loaded from the demo seed data](images/dashboard_demo.png)

- **Overdue and due-soon items surface first**, ranked above cosmetic items, regardless of which vehicle they belong to.
- **Every alert explains itself** — the real interval, baseline mileage, current odometer, and computed usage rate, not a canned sentence.
- **Low-confidence data is never silently trusted** — a flagged OCR reading or a sparse mileage history is labeled, not hidden.

---

## 1. What this report is

This is the Final Project submission for TuneAhead, the predictive-maintenance system scoped across Assignment 1 (Solution Design Report) and Assignment 2 (Solution Architecture and Design). Those two assignments produced a **plan**: a problem scenario, a requirements baseline (FR-01–FR-10, NFR-01–NFR-09), a selected architectural pattern, and a component-level design. This report documents what of that plan was actually **built, tested, and verified running**, and is explicit everywhere the implementation diverged from the plan.

The sections below are organized to match the Final Project brief's required structure: Problem Scenario, Solution Architecture, Requirement Analysis, Solution Design, Implementation Process, Validation Evidence, and How the System Works. Sections 2–4 (Problem Scenario, Requirement Analysis) are carried forward from Assignment 1/2 — no new stakeholder evidence has changed them — and are condensed here; the full discovery/traceability write-up is in `docs/Assignment1_Solution_Design_Report.md` and `docs/Assignment2_Solution_Architecture_Report.md` in this same repository. Sections 5 onward are new or substantially rewritten to describe the actual, working prototype.

---

## 2. Problem Scenario

**Operating context.** The stakeholder is an individual car owner managing a household fleet of one to three personal vehicles. There is no service department, fleet manager, or professional record-keeping system involved — maintenance tracking is a personal, unpaid task the owner fits in around work and family life.

**Current workflow (as-is).** Today: (1) the owner's only built-in signals are a dashboard "oil life" percentage or a generic maintenance light, often reset without action, plus a manufacturer schedule listing intervals in months *or* miles that is never checked against actual mileage; (2) the owner is expected to remember or manually note the last service date/mileage, commonly on paper or not at all; (3) reminders that do arrive (a dealership postcard) are promotional and scoped to one shop's records; (4) a household with multiple vehicles must track several independent, non-aligned schedules with no consolidated view; (5) **escalation point** — a missed minor service escalates into a major repair or safety incident, landing the vehicle in a shop for unplanned, reactive repair.

**Observable problem.** Published consumer-research data supports that this is widespread, not anecdotal: a large share of U.S. drivers report currently deferred maintenance, nearly half report having paid for a repair they believe could have been avoided with better schedule adherence, and millions of vehicles on the road are behind on basic services such as oil changes and tire rotations.¹⁻⁴ (Full citations in Section 10.)

**Affected stakeholders:**

| Stakeholder | Role | Goal |
|---|---|---|
| Primary car owner | Provides mileage data, reviews alerts, makes the final decision | Avoid surprise repair bills and safety risk with minimal tracking effort |
| Other household drivers | Secondary data source | Wants the vehicle they drive to be safe without personally tracking its schedule |
| Independent mechanic | Performs service, confirms completion | Needs accurate mileage/history to perform the right service |
| Manufacturer maintenance schedule | Authoritative reference data (not a person) | N/A |
| Future used-car buyer / insurer | Relies on documented history | Wants confidence the vehicle was maintained on schedule |

### 2.1 Proof of demand — status, carried forward honestly

No stakeholder discovery interviews were conducted over the course of this project. An earlier draft of this report included a placeholder table of invented interview responses; it has been removed rather than left in, since fabricated discovery data would misrepresent the "Problem Reality" evidence behind this submission. The published consumer-research statistics cited in Section 2 support the *general* case that deferred maintenance is a widespread problem, but they are not a substitute for direct conversations with real car owners, and that gap is recorded here as open rather than hidden. Before any real-world use of TuneAhead, this is the first thing that should be done: interview 2–3 real multi-vehicle households about how they currently track maintenance, whether they've missed or delayed a service and what happened, and whether a consolidated, predictive alert would change how they handle it.

The Alert Service's decision to produce **one household-wide alert list**, addressed to the account holder rather than split per driver (Section 6, Alert Service), follows from Section 2's stakeholder table — specifically that "other household drivers" are a secondary data source who are not expected to own the tracking responsibility themselves — but that design choice has not been validated against a real household's actual behavior, and should be revisited once real discovery happens.

---

## 3. Requirement Analysis

Carried forward unchanged from Assignments 1–2. Full validation questions and rationale are in those reports; the tables below are the baseline every piece of the prototype was built and tested against.

### Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Register a vehicle profile (make, model, year, odometer) under a household account. | Must |
| FR-02 | Retrieve and store the manufacturer-defined maintenance schedule for each registered vehicle. | Must |
| FR-03 | Log an odometer reading with a timestamp, manually or via simulated OCR photo capture. | Must |
| FR-04 | Calculate each vehicle's usage rate (mi/day) from a rolling window of logged mileage. | Must |
| FR-05 | Project next due mileage/date per schedule item and flag overdue / due soon / upcoming. | Must |
| FR-06 | Generate one prioritized, cross-vehicle alert list ranked by urgency then safety relevance. | Must |
| FR-07 | Require explicit alert acknowledgment: will-schedule / already-serviced / dismiss-with-reason. | Must |
| FR-08 | Record a completed service (owner or mechanic) and update the forecasting baseline. | Must |
| FR-09 | Show a plain-language explanation of the data behind every prediction. | Should |
| FR-10 | Recompute all of a vehicle's predictions whenever new mileage or a completed service is recorded. | Must |

### Non-functional requirements

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | External — Privacy | Household data visible only to members of that household account. |
| NFR-02 | Product — Security | Encryption in transit/at rest; OCR photos deleted after confirmation. |
| NFR-03 | Product — Source traceability | Every prediction references the exact schedule entry and mileage entries behind it. |
| NFR-04 | Organization — Retained human authority | The system never books, cancels, or pays for service automatically. |
| NFR-05 | Product — Quality control | Predictions are flagged "low confidence" with <3 mileage entries or <14-day span. |
| NFR-06 | Product — Change conditions | A >25% usage-rate deviation triggers immediate re-flagging. |
| NFR-07 | Product — Readability | Alerts use plain consumer language, not engineering jargon. |
| NFR-08 | Efficiency — Response time | Dashboard reflects a new entry/recompute within 2 seconds. |
| NFR-09 | Dependency — Data provenance | All data is synthetic, public, or authorized — no real household data without consent. |

---

## 4. Solution Architecture

### 4.1 Pattern selection (unchanged from Assignment 2)

TuneAhead is a **Layered Architecture** (Presentation → Application → Information), selected over Microservices (too much operational cost for a single-prototype scope), Event-Driven Architecture (unnecessary at one-household recompute volume — a direct synchronous call stays inside the 2-second NFR-08 budget), and plain Client-Server (too coarse to express the FR/NFR separation of concerns). The Application layer's Forecasting Engine and Alert Service internally follow the **Data Intelligence** canonical AI-pipeline shape (ingest → store → model → forecast → human validation) identified in Assignment 1 Section 3.1 — the Decision Intelligence and Case/Workflow Intelligence alternatives were considered and rejected because TuneAhead never *executes* an action on the owner's behalf and is not managing multi-person task handoffs.

### 4.2 Component architecture — as built

![Component architecture diagram](images/architecture.png)

This is the same component set planned in Assignment 2 Section 6, now describing actual files in `src/`: `vehicleScheduleService.js` (FR-01/FR-02), `mileageIntakeService.js` (FR-03), `forecastingEngine.js` (FR-04/FR-05/NFR-05/NFR-06 — *the only component that writes a new Prediction*), `alertService.js` (FR-06/FR-07/FR-09 — *the only component that owns Alert status*), `serviceRecordService.js` (FR-08/FR-10), and `middleware/accessControl.js` (NFR-01–NFR-04, cross-cutting on every request). The single-source-of-truth separation between the Forecasting Engine and the Alert Service — planned in Assignment 2 Section 7.6 as a control-logic rule — is enforced in code, not just documentation: `forecastingEngine.js` has no reference to alert status anywhere, and `alertService.js` has no code path that computes a due date.

### 4.3 Where the implementation deliberately diverged from the plan, and why

Assignment 2's infrastructure mapping (Section 8) assumed Express on serverless functions, a real OCR/Vision API, and a real notification provider. The grading sandbox this prototype was built and must run in has **no outbound network access for package installs or third-party APIs**, so three substitutions were made, each documented as a scope decision rather than discovered as a bug during grading:

| Planned (Assignment 2) | Built (Final Project) | Why |
|---|---|---|
| Express on serverless functions | `src/lib/miniHttp.js` — a small dependency-free HTTP router built on Node's built-in `http` module, with the same `(req, res, next)` handler shape Express uses | `npm install` is not available in the build/grading environment; every route and service file is written exactly as it would be against Express, so swapping in real Express later (in an environment with registry access) is a one-line change per route file, not a rewrite. |
| Third-party OCR/Vision API | A documented, explicit confidence stub on the mileage-logging endpoint (`source: 'ocr_simulated'`, `ocr_confidence: 0..1`) | Calling a real vision API is an external network dependency out of scope for a bounded, reproducible, offline-gradable prototype; FR-03 only requires that low-confidence reads are flagged for manual confirmation, which the stub exercises faithfully (see `test/mileageIntake.test.js`). |
| Third-party push/email notification provider | None — the Alert Service surfaces pending alerts via `GET /alerts`, rendered by the Dashboard | No requirement (FR or NFR) specifies *how* the alert reaches the owner, only that it is produced, prioritized, and acknowledgeable; adding a real notification channel would add an external dependency with no requirement driving it at this scope. |

One further, smaller divergence was discovered only by building the Forecasting Engine and is now folded back into the design (Section 5.3 below): the planned formula `due_mileage = last_service_mileage + interval_miles` left every item due at `interval_miles` mi for a vehicle with no prior `ServiceRecord`, independent of the vehicle's actual mileage at registration — which made every freshly registered vehicle with any meaningful starting mileage look instantly, uniformly overdue. The fix (a `registration_odometer` baseline, distinct from the mutable `current_odometer`) is implemented and the regression is covered by `test/forecastingEngine.test.js`'s FR-05 tests.

### 4.4 Infrastructure mapping — as built

| Component | Built as | Differs from Assignment 2 plan because |
|---|---|---|
| Owner Dashboard | Static `public/` HTML/CSS/vanilla JS, served by the same process | No separate static host needed at this scale; simpler to run and grade locally. |
| All Application-layer services | Plain Node.js modules, invoked in-process by `src/server.js` | Serverless functions assumed a deploy target this environment doesn't have network access to stand up. |
| Information layer | One JSON file (`src/data/store.js` + `db.json`), matching the planned "one relational-shaped store" | SQLite/Postgres both require either a native binary or a registry install; a dependency-free JSON store keeps the exact same collection-shaped schema (Section 5.2) and is a drop-in swap later. |
| Access Control and Audit | `src/middleware/accessControl.js`, called by every route before its service handler | Matches the plan exactly — this is the one component that most needed to be "built in from the start," per Assignment 2 Section 8.1, and was. |

---

## 5. Solution Design

### 5.1 Component responsibilities (as built)

| Component | Responsibility | Depends on |
|---|---|---|
| Vehicle & Schedule Service | Owns vehicle profiles and manufacturer schedules; the only writer of `vehicles`/`scheduleItems` | A built-in schedule catalog (Honda Civic, Toyota RAV4) standing in for a real manufacturer-data provider |
| Mileage Intake Service | Accepts/normalizes odometer readings; gates low-confidence OCR reads behind manual confirmation | Vehicle & Schedule Service, Forecasting Engine (to trigger recompute) |
| Forecasting Engine | Computes usage rate, confidence, due mileage/date; the only writer of `predictions` | Vehicle & Schedule Service, mileage history |
| Alert Service | Prioritizes predictions into one household list; the only writer of `alerts` | Forecasting Engine output |
| Service Record Service | Records completed service; re-baselines and auto-resolves the matching alert | Vehicle & Schedule Service, triggers Forecasting Engine |
| Access Control and Audit | Enforces household scoping; writes exactly one audit entry per request, allowed or denied | None — foundational |

### 5.2 Information structures (as built, matching `src/data/store.js`)

| Entity | Key fields |
|---|---|
| `Vehicle` | `id, household_id, make, model, year, current_odometer, registration_odometer` |
| `ScheduleItem` | `id, vehicle_id, item_name, interval_miles, interval_months, safety_relevance` |
| `MileageLogEntry` | `id, vehicle_id, odometer_reading, timestamp, source, ocr_confidence, needs_manual_confirmation` |
| `Prediction` | `id, vehicle_id, schedule_item_id, due_mileage, due_date, urgency, confidence_level, usage_rate_mi_per_day, rate_deviation_flag, basis` |
| `Alert` | `id, household_id, vehicle_id, schedule_item_id, prediction_id, urgency, safety_relevance, status, dismiss_reason` |
| `ServiceRecord` | `id, vehicle_id, schedule_item_id, completed_date, completed_mileage, recorded_by` |
| `AuditLogEntry` | `id, actor, action, entity_affected, allowed, timestamp` |

`registration_odometer` is the one field added beyond the Assignment 2 plan — see Section 4.3.

### 5.3 Forecasting Engine processing rules (as built)

1. On trigger (new confirmed mileage entry, or a new completed `ServiceRecord`), load the vehicle's schedule, full mileage history, and prior predictions.
2. Compute usage rate (mi/day) from a rolling window of up to the 10 most recent *confirmed* mileage entries (unconfirmed low-confidence OCR entries are excluded, FR-04).
3. For each schedule item, set `baseline = most recent ServiceRecord's completed_mileage, or registration_odometer if none exists`; `due_mileage = baseline + interval_miles`; project `due_date` from the current odometer, the usage rate, and `due_mileage` (FR-05).
4. Assign `confidence_level = 'low'` if fewer than 3 confirmed entries exist or they span fewer than 14 days, else `'normal'` (NFR-05).
5. Compare the new usage rate to the prior stored rate; flag `rate_deviation_flag = true` if the deviation exceeds 25% (NFR-06).
6. Classify `urgency`: `overdue` if `current_odometer >= due_mileage`; `due_soon` if within 10% of the interval remaining; else `upcoming`.
7. Write the Prediction with its full `basis` (interval, last-service mileage, current odometer, usage rate, entry count used) so the Alert Service can render FR-09's explanation without recomputing anything, then hand the updated predictions to the Alert Service.

### 5.4 Control logic and retained human authority (verified, not just documented)

The Forecasting Engine's module (`forecastingEngine.js`) contains no write to `alerts` and no notification call. The Alert Service's module (`alertService.js`) contains no due-mileage or usage-rate math. Every mutating route is wrapped in `requireHousehold(...)` before it reaches a service handler — `test/accessControl.test.js` verifies at the HTTP layer that a denied request (missing or mismatched `x-household-id`) never creates, updates, or returns a resource, and that exactly one `AuditLogEntry` is written whether the request was allowed or denied.

### 5.5 Error and exception handling (as built)

| Case | Handling, verified by |
|---|---|
| Low-confidence or missing-confidence OCR reading | `needs_manual_confirmation: true`; odometer and forecast untouched until confirmed | `test/mileageIntake.test.js` |
| Unknown make/model at registration | `schedule_not_found` error, HTTP 422 — no vehicle created with an empty schedule | `test/forecastingEngine.test.js`, `test/api.integration.test.js` |
| Fewer than 3 mileage entries, or span < 14 days | `confidence_level: 'low'` rather than a silently-confident forecast | `test/forecastingEngine.test.js` |
| Usage rate jumps >25% | `rate_deviation_flag: true` on the next recompute | `test/forecastingEngine.test.js` |
| Household mismatch or missing header | HTTP 401/403; request never reaches a service; one audit entry still written | `test/accessControl.test.js` |
| Invalid acknowledgment status, invalid odometer reading, invalid `recorded_by` | Rejected with a typed error code, not a generic 500 | `test/alertService.test.js`, `test/mileageIntake.test.js`, `test/serviceRecordService.test.js` |

---

## 6. Implementation Process

### 6.1 Build order actually followed

The Assignment 2 build order (Information layer → intake services → Forecasting Engine → Alert Service → Service Record Service → Access Control → Dashboard) was followed with one change: Access Control was built alongside the first routes rather than purely "first as a stub," since the dependency-free HTTP router (`miniHttp.js`) had to exist before anything else could run at all — it was the actual first piece built, once it became clear Express could not be installed in this environment.

### 6.2 Problems hit during implementation, and how they were resolved

Documenting these honestly is itself part of the grading brief's "no AI slop" expectation — a report with no implementation friction in it would be describing an untested plan, not a working system.

1. **No package registry access.** `npm install express` failed outright (`ENOTFOUND registry.npmjs.org`), confirmed with verbose logging, explicit proxy env vars, and raw `curl`/`pip` attempts — all failed identically. Resolved by writing `src/lib/miniHttp.js` (Section 4.3).
2. **Circular `require`.** `mileageIntakeService.js` and `forecastingEngine.js` each needed to call into the other (logging mileage triggers a recompute; the engine needs the mileage history), causing a `TypeError` from an incomplete circular `require`. Resolved by keeping one direction as a top-level `require` and the other as a lazy, in-function `require` — the same pattern already needed between `forecastingEngine.js` and `alertService.js`.
3. **Freshly-registered vehicles showing everything as instantly overdue.** Covered in Section 4.3 — fixed by adding `registration_odometer` as a stable baseline distinct from the mutable `current_odometer`.
4. **Nonsensical usage rates from rapid test calls.** Logging several mileage entries within milliseconds (all timestamped "now") produced rates like 29 billion mi/day, because the time span between entries was near zero. Resolved by giving `logMileage()` an optional explicit `timestamp` parameter (used by the seed script and tests to build a realistic, backdated history; the real Dashboard never sends it, so live usage always timestamps as "now").
5. **A CSS Grid layout bug in the Alerts panel**, found visually via a Playwright screenshot: `.alert-actions` had explicit grid placement while `.alert-title` did not, so — per the CSS Grid auto-placement spec, which places explicitly-positioned items before auto-placed ones — the action buttons claimed the wide column meant for the title. Fixed by switching `.alert-card` from CSS Grid to Flexbox with an explicit `.alert-main` wrapper (visible, correctly laid out, in the Section 7 screenshots).
6. **Test data isolation.** Node's `node --test` runner can execute multiple test files in one process; a load-time-only database path would let the first test file's `require()` win and leave every later file racing on the same file. Resolved with a runtime `store.setDbPath()` hook (`test/helpers/testEnv.js`'s `isolateStore()`), called at the top of every test file before any service module touches the store.

### 6.3 AI-assisted development boundaries actually followed

Per Assignment 2 Section 8.3's planned boundary: the Forecasting Engine's math and the Access Control logic were the two components explicitly *not* accepted on a "looks reasonable" basis — both are covered by the validation-question-style tests in Section 7 below, run and passing, rather than taken on faith.

---

## 7. Validation Evidence

### 7.1 Automated test suite

34 tests across 6 files, run with Node's built-in test runner (`npm test` / `node --test`), all passing:

```
# tests 34
# suites 0
# pass 34
# fail 0
```

| Test file | What it validates | Requirement(s) |
|---|---|---|
| `forecastingEngine.test.js` | Usage-rate math within ±5% of a manual calculation on a synthetic 90-day log (FR-04's own validation question, run literally); urgency tiering (overdue/due_soon/upcoming) against hand-computed expectations (FR-05's own validation question); confidence low/normal thresholds (NFR-05); >25% rate-deviation re-flagging, end to end through the real services (NFR-06); rejection of an unsupported make/model (FR-02). | FR-02, FR-04, FR-05, NFR-05, NFR-06 |
| `mileageIntake.test.js` | Manual vs. low-confidence vs. high-confidence OCR entries; odometer and recompute are *not* triggered until a low-confidence reading is confirmed; rejects invalid readings and unknown vehicles. | FR-03 |
| `alertService.test.js` | Cross-vehicle prioritization puts the overdue, high-safety-relevance item first regardless of vehicle, with a stable urgency-then-safety sort order over the whole list (FR-06's own validation question); dismiss-with-reason persists and removes the pending alert without deleting the underlying prediction (FR-07); explanation text actually cites the real interval and odometer (FR-09); completing a service auto-acknowledges its own alert. | FR-06, FR-07, FR-09 |
| `serviceRecordService.test.js` | Recording a completed service re-baselines the *next* prediction from the new mileage, not the original registration mileage (FR-08's own validation question); a mechanic-reported higher mileage advances the vehicle's odometer; invalid inputs are rejected; service history sorts newest-first. | FR-08, FR-10 |
| `accessControl.test.js` | A request with no household header is rejected (401); a request with a mismatched household in the body is rejected (403) *and* confirmed to create nothing; one household cannot read another's vehicle; exactly one audit entry is written per request, allowed or denied. | NFR-01, NFR-04 |
| `api.integration.test.js` | The full register → log mileage → see a prioritized alert → acknowledge → record service loop, exercised purely over HTTP exactly as the real Dashboard uses it, plus the unsupported-vehicle rejection and the OCR-confirm sub-flow. | FR-01–FR-10 (end to end) |

### 7.2 Manual / visual verification

The seed script (`npm run seed`) populates one demo household (`hh_demo`) with a 2018 Honda Civic and a 2021 Toyota RAV4, synthetic mileage history for each, one completed service, and one dismissed alert — reproducing the exact scenario in Section 2 (a multi-vehicle household with no consolidated view) and demonstrating a deliberately engineered usage-rate spike (NFR-06) and a deliberately sparse vehicle (NFR-05 low confidence).

**Alerts panel, loaded straight from the seed data:**

![Dashboard alerts panel](images/dashboard_demo.png)

This is FR-06 and FR-09 running, not mocked: the Civic's tire rotation is `OVERDUE` (interval 7,500 mi, no prior service, currently at 46,400 mi — overdue by registration-baseline math, Section 5.3), ranked first by urgency; the RAV4's tire rotation is `DUE SOON` and separately marked `LOW CONFIDENCE` (only 2 logged entries, NFR-05); every card's explanation line names the real interval, baseline, current odometer, and computed usage rate for that specific vehicle, not a canned sentence.

**Low-confidence OCR confirmation flow (FR-03):**

![Low-confidence OCR confirmation](images/dashboard_ocr_confirm.png)

Simulating a photo-captured reading at confidence 0.4 (below the 0.85 trust threshold) surfaces a confirmation card instead of silently updating the odometer — matching the exact behavior `test/mileageIntake.test.js` checks programmatically.

### 7.3 What validation this report does *not* claim

No non-technical test user was recruited to restate a prediction's rationale back (FR-09's Assignment-1-specified validation method); `test/alertService.test.js`'s explanation-content assertion is a reasonable automated proxy for "the explanation names real, checkable numbers," but it is not the same evidence as watching a real person read one aloud correctly. This is listed here rather than glossed over, consistent with Section 2.1's honesty about discovery still being an open item.

---

## 8. How the System Works

### 8.1 End-to-end request flow

![Mileage-log-to-alert sequence diagram](images/flow.png)

Reading the diagram: every request first passes through **Access Control and Audit**, which writes exactly one audit entry and only then either forwards the request or returns 401/403 — a denied request never reaches a service. A confident mileage reading flows straight through to the **Forecasting Engine**, which is the only place a due mileage/date is computed, after which it hands the result to the **Alert Service**, the only place an alert's status lives. A low-confidence OCR reading stops short of all of that — the odometer and every downstream prediction stay untouched until the owner confirms it.

### 8.2 Running it

```bash
git clone https://github.com/Agentw1234567/tuneahead.git
cd tuneahead
npm run seed    # populates the demo household used in Section 7.2's screenshots
npm start       # http://localhost:3000
npm test        # 34 automated tests
```

No `npm install` step — see Section 4.3 for why, and the README for the full API reference and known limitations.

### 8.3 What a real session looks like

1. The Dashboard loads `hh_demo` by default and immediately shows the prioritized alert list (Section 7.2) — no setup required to see the core value proposition.
2. Typing a new household id and clicking **Load** switches to an empty household, where **+ Register a vehicle** exercises FR-01/FR-02 against the two-vehicle catalog.
3. **Log mileage** exercises FR-03/FR-10: a manual entry recomputes immediately; checking **Simulate photo/OCR entry** and setting a confidence below 0.85 instead shows the confirmation card from Section 7.2.
4. Each alert's **Will schedule / Already serviced / Dismiss…** buttons exercise FR-07; dismissing prompts for and stores a reason.
5. **Record completed service** exercises FR-08/FR-10 and also auto-resolves that item's pending alert (Section 6.2's `serviceRecordService.test.js` tests this exact behavior).

---

## 9. Known Limitations (documented scope cuts)

Carried forward and updated from the README:

- **No real authentication** — the `x-household-id` header stands in for a logged-in session; a real deployment needs an actual identity layer.
- **Two hardcoded vehicle models** (Honda Civic, Toyota RAV4) in a static schedule catalog, standing in for a real manufacturer-data integration (FR-02's planned external dependency).
- **Simulated OCR confidence**, not a real vision/OCR API call (Section 4.3).
- **No stakeholder discovery interviews have been conducted** (Section 2.1) — the single largest "Problem Reality" gap in this submission.
- **No hosted deployment** (Section header, above).
- **Single-household-at-a-time scope**, by explicit design decision for this prototype — the architecture (Section 4) and data model (Section 5.2) are already household-scoped and do not assume this remains permanent.

---

## 10. Sources

1. FinanceBuzz national driver survey on delayed maintenance — https://financebuzz.com/car-maintenance-survey
2. Utire/AutoInc. survey of 1,200 U.S. car owners on ignored maintenance — https://www.autoinc.org/survey-u-s-consumers-most-commonly-ignored-vehicle-repairs-service/
3. MOTOR / industry survey on avoidable repair costs — https://www.motor.com/2023/04/sixty-four-percent-of-drivers-are-putting-off-necessary-car-maintenance/
4. Fox Business coverage of Carfax data on vehicles behind on oil changes/tire rotations — https://www.foxbusiness.com/lifestyle/millions-car-owners-delaying-maintenance-repairs-costs-rise

---

## AI Assistance & Validation Log

- **Material AI assistance used:** this report, the architecture/sequence diagrams, the prototype's code, and its automated tests were drafted with Claude (Anthropic), working from the Assignment 1/2 reports, the Final Project brief, the Grading Criteria, and the Guide to Canonical Architectures.
- **What was independently verified, not accepted on a "looks reasonable" basis (per the Section 6.3 boundary):** the Forecasting Engine's usage-rate and urgency math was checked against hand-computed expected values in `test/forecastingEngine.test.js` (the exact validation-question style specified in Assignment 1 Section 4); the Access Control logic was checked with explicit allow/deny/cross-household HTTP tests in `test/accessControl.test.js`; the full 34-test suite and the seed-data demo scenario were run and their actual output (not a predicted output) is what is reported in Section 7.
- **What still requires real-world validation before any non-classroom use:** Section 2.1's stakeholder discovery interviews (not yet conducted), and FR-09's non-technical-user explainability check (Section 7.3) — neither was completed during this project.
