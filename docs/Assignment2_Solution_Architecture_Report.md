# CEN 4010 — Principles of Software Engineering
## Assignment 2: Solution Architecture and Design

**Project title:** TuneAhead — Predictive Maintenance Forecasting for Household Vehicles
**Author:** *[Your Name] ([your.email@university.edu](mailto:your.email@university.edu))* — *replace with your own information before submitting*

---

## 1. Executive Summary

Individual car owners are responsible for keeping their own vehicles maintained, but today they do it almost entirely from memory, dashboard warning lights, and a paper or PDF maintenance schedule that assumes "average" driving. When a household owns more than one vehicle, each with a different age, mileage, and driving pattern, the owner has to mentally track several independent schedules at once. Published consumer-research data (Section 2) confirms this gap is widespread, not anecdotal: missed intervals convert small, cheap services into large, expensive repairs and create avoidable safety risk.

**Stakeholder need:** An individual car-owner/household needs a single, trustworthy way to know — for *each* vehicle they own — what maintenance is coming due, when, and why, without relying on memory, a windshield sticker, or a dealership's promotional reminder email.

**Proposed solution direction (unchanged from Assignment 1):** *TuneAhead* is a lightweight, AI-assisted tracking and forecasting capability. It does **not** diagnose mechanical problems and does **not** book or perform repairs. It ingests each vehicle's manufacturer schedule and logged odometer history, uses an AI-assisted usage-rate model to project when each item is next due, and surfaces one prioritized, explainable, household-wide alert list. The owner always makes the final call.

**What this report adds:** Assignment 1 established the problem, stakeholders, and the functional/non-functional requirements baseline. This report extends that baseline into a complete **solution architecture and solution design**: it names the system's major components and their responsibilities, defines the interfaces and information flows between them, selects and justifies an architectural pattern, specifies the component-level behavior, data structures, processing rules, and control logic implementation must follow, and provides implementation guidelines — development order, validation priorities, and AI-assisted development boundaries — to guide the Final Project prototype.

**Baseline reuse and revisions.** No new stakeholder evidence has changed the problem definition since Assignment 1, so the Problem Scenario, Proof of Demand, Scenario Reference Diagram, and the FR/NFR baseline are **reused unchanged** below (Sections 2–5), carried forward from the Assignment 1 report. The one addition inside the reused material is Section 3.1's canonical-architecture alignment, which Assignment 1 had already started and this report now builds on directly as the basis for Section 6's detailed component architecture. If your own stakeholder discovery (Section 2.1) turns up evidence that changes a requirement, record the change, its rationale, and its effect on the architecture below in the AI Assistance & Validation Log, per the assignment's instructions.

**Scope, constraints, and the decision this report supports.** The architecture below is scoped to the same single first capability as Assignment 1 — predictive maintenance alerting for a household's registered vehicles — and is deliberately bounded to a small, single-prototype footprint rather than an enterprise platform, per the assignment's explicit guidance. The decision this report supports is: *what the Final Project prototype will actually build, in what order, and how each piece will be validated.*

---

## 2. Problem Scenario

**Operating context.** The stakeholder is an individual car owner managing a household fleet of one to three personal vehicles (e.g., a two-car household with a 2016 sedan and a 2019 SUV). There is no service department, fleet manager, or professional record-keeping system involved — maintenance tracking is a personal, unpaid task the owner fits in around work and family life.

**Current workflow (as-is).** Today, the process looks like this:

1. The owner's only built-in signals are a dashboard "oil life" percentage or a generic maintenance light, which many owners reset without acting on, and the manufacturer's printed/PDF service schedule, which lists intervals in months **or** miles but does not track the owner's actual mileage against them.
2. The owner (or a household member who also drives the vehicle) is expected to remember or manually note the last service date/mileage — commonly on paper, in a phone note, or not at all.
3. Reminders that do arrive (a dealership postcard, a service-center text) are promotional, inconsistent, and scoped to one shop's records, not the owner's actual multi-vehicle situation.
4. When a household owns multiple vehicles, each with a different mileage-accrual rate, the owner must track several independent, non-aligned schedules simultaneously, with no consolidated view.
5. **Escalation point:** if a needed service is missed for long enough, a minor issue (e.g., low/dirty oil, worn brake pads) escalates into a major, expensive repair or a safety incident — at which point the vehicle goes to a shop for **unplanned, reactive repair**, which is the opposite of the intended preventive-maintenance outcome.

**Observable problem and its impact.** This is not a hypothetical inconvenience — it is a well-documented, recurring pattern:

- A large share of U.S. drivers say they are currently aware of maintenance they are putting off, and delayed oil changes and other routine services are common enough that industry surveys treat them as the default rather than the exception.<sup>[1][2]</sup>
- Nearly half of surveyed drivers report having paid for a repair they believe could have been avoided with better adherence to a maintenance schedule, and researchers have quantified how much more expensive a deferred service becomes once it escalates.<sup>[3][2]</sup>
- Millions of vehicles on the road are currently behind on basic services such as oil changes and tire rotations, a pattern industry data providers describe as a "growing trend" driven by tighter time and household budgets rather than lack of concern.<sup>[4]</sup>

**Affected stakeholders and their goals:**

| Stakeholder | Role in the workflow | Goal |
|---|---|---|
| **Primary car owner** (e.g., "Maria," head of a two-vehicle household) | Provides mileage data, reviews and acts on alerts, makes the final scheduling decision | Avoid surprise repair bills and safety risk; spend as little mental effort as possible tracking multiple schedules |
| **Other household drivers** (e.g., a spouse or adult child who also drives one of the vehicles) | Secondary information source — contributes odometer readings/trip patterns | Wants the vehicle they drive to be safe and reliable without having to personally track its schedule |
| **Independent mechanic / service advisor** (external, not a system user) | Receives the owner's service request once an alert is acted on; performs the service; is the source of "actual service completed" data fed back into the system | Wants accurate mileage/history from the customer so the right service is performed, not guessed at |
| **Manufacturer maintenance schedule** (data source, not a person) | Supplies the ground-truth interval rules | N/A — authoritative reference data the system must stay traceable to |
| **Future used-car buyer / insurance or warranty reviewer** (downstream, consequential decision-maker) | Relies on a documented maintenance history when it exists | Wants confidence that the vehicle was maintained on schedule |

**Who provides information, uses the result, reviews outputs, corrects information, or makes consequential decisions:** the primary owner and other household drivers *provide* mileage/usage data; the system *produces* a candidate alert list; the owner *reviews and decides* whether to act, defer, or dismiss (with reason); the mechanic *corrects/confirms* the record after real service is performed, which recalibrates future predictions; and a future buyer, insurer, or warranty reviewer may later make a *consequential decision* based on the accumulated, traceable history.

**Evidence of success.** The improvement is only real if it is observable, not just claimed. For TuneAhead, that evidence would be: (a) a measurable drop in the number of maintenance items an owner allows to cross from "due soon" into "overdue" once they adopt the tool, compared to their own prior pattern; (b) owners' acknowledgment log showing they act on or explicitly dismiss alerts; and (c) a non-technical test user being able to correctly restate *why* an item is flagged as due using only the on-screen explanation (FR-09).

### 2.1 Proof of Demand

**Who cares?** The target-user group is individual owners/managers of a small personal household vehicle fleet (1–3 vehicles) who currently rely on memory, dashboard lights, or a static manufacturer schedule to track maintenance, and who have previously experienced a missed-maintenance cost or safety concern.

> **[TODO — complete before submission]** Carry forward the real interview notes you collected for Assignment 1's Section 2.1 here. If you completed real discovery conversations for Assignment 1, paste that validated content in place of the block below. If you have not yet done the interviews, do them before submitting this report — the grading rubric's "Problem Reality" criterion applies to Assignment 2 as well.

**Discovery notes — MOCK PLACEHOLDER carried from Assignment 1, replace with your real interview answers:**

> ⚠️ *Everything below this line is invented for drafting purposes only. It is not a real interview. Swap in your own contacts' real answers before submitting, or delete this block if you haven't done the interviews yet.*

| # | Contact (mock) | How they currently track maintenance | Have they missed/delayed a service, and what happened | Reaction to a consolidated, predictive alert idea |
|---|---|---|---|---|
| 1 | J.T. — parent, two-vehicle household (own sedan + spouse's SUV) | "Honestly, whichever car has the dashboard light on is the one I think about. The other one I just forget until something feels off." | Delayed an oil change by about 4,000 miles on the SUV; mechanic said the oil was noticeably dirty but no damage yet — "got lucky." | "I'd actually use that. Right now I have zero idea what's coming due on the car I'm *not* driving that week." |
| 2 | R.A. — parent of two college-age drivers, three-vehicle household | Tracks her own car closely but says **her college-age kids basically never think about maintenance on the cars she lets them use** — "they'll drive it until a light comes on or something makes a noise, and by then it's usually already a problem." | One of her kids drove for over a year past a recommended tire rotation/alignment interval; ended up needing new tires early because of uneven wear. | "That's exactly the gap. I don't want to have to ask them every month if they've checked anything — I'd rather just get the alert myself and tell them what to do." |
| 3 | M.O. — single owner, one vehicle, long commute | Relies on the manufacturer's paper maintenance booklet and tries to "do math" from the last sticker in the window. | Missed a transmission service interval by several thousand miles because the interval is time-based and he doesn't drive on a predictable schedule. | Liked the idea but wanted reassurance it wouldn't spam him with alerts for things that don't matter yet. |

**Draft synthesis (revise once real answers replace the mock ones above):** all three mock respondents describe the same underlying gap — *no single reliable, per-vehicle-and-per-household view of what's due* — but Respondent 2's pattern points to a second, related user group (young/inexperienced drivers using a household vehicle) who generate the mileage but don't own the tracking responsibility, which is exactly why the architecture's Alert Service (Section 6) produces one household-wide list addressed to the parent/owner, not a separate stream per driver.

---

## 3. Scenario Reference Diagram

The diagram below — reused unchanged from Assignment 1 because the current-state workflow has not changed — shows what triggers the problem, where information originates, who is involved, where decisions/handoffs happen, and where the process escalates into an unplanned, reactive repair.

```mermaid
flowchart TD
    A["Manufacturer service schedule<br/>(months / mileage intervals)"] --> B["Owner's mental model<br/>or paper note of last service"]
    C["Dashboard oil-life % or<br/>generic maintenance light"] --> D{"Owner notices<br/>a signal?"}
    B --> D
    D -- "No / signal ignored or reset" --> E["No action taken"]
    D -- "Yes" --> F{"Owner checks status<br/>for THIS vehicle only"}
    F --> G["Household has 2nd/3rd vehicle<br/>with its OWN independent schedule"]
    G -.->|"no consolidated view"| F
    F -- "Decides to act" --> H["Owner schedules service<br/>with a shop/mechanic"]
    F -- "Decides to defer<br/>(time, cost, forgets)" --> E
    E --> I["Time passes /<br/>mileage accrues unchecked"]
    I --> J{"Problem escalates?"}
    J -- "Yes: minor issue becomes<br/>major issue" --> K["Unplanned breakdown or<br/>safety incident"]
    K --> L["Reactive, high-cost repair<br/>at a shop"]
    J -- "No, but overdue" --> F
    H --> M["Mechanic performs service,<br/>records date/mileage on paper"]
    L --> M
    M --> N[("Owner's informal record<br/>— often incomplete or lost")]
    N -.->|"feeds back into"| B

    style K fill:#f8d7da,stroke:#842029
    style L fill:#f8d7da,stroke:#842029
    style E fill:#fff3cd,stroke:#997404
```

**Reading the diagram:** the problem trigger is the mismatch between a *static* manufacturer schedule (box A) and the owner's *manual, per-vehicle* tracking (boxes B–G); the critical failure point is the "No consolidated view" loop (G); the expected outcome the proposed solution targets is intercepting the path at **F/D**, before it reaches the red escalation boxes (K/L).

### 3.1 Canonical Pattern Alignment (reused from Assignment 1, now the basis for Section 6)

Per the instructor's *Guide to Canonical Architectures for Agentic AI Pipelines*, and confirmed again by the SWE-5 slide deck's description of the same pattern ("ingests batch or streaming data, prepares it for analysis, produces forecasts or classifications, and monitors quality, drift, and feedback"), TuneAhead's first capability maps onto the **Data Intelligence Agentic AI Pipeline**.

```mermaid
flowchart LR
    A["Odometer entries<br/>(manual typing + AI-assisted<br/>photo/OCR reading)"] --> B["Batch / Stream Ingestion<br/>(mileage log intake)"]
    B --> C[("Data Store<br/>vehicle profiles +<br/>mileage history + schedules")]
    C --> D["AI Model Service<br/>(usage-rate estimation +<br/>due-date/mileage forecasting)"]
    D --> E["Forecast / Recommendation Service<br/>(prioritized, cross-vehicle alert list)"]
    E --> F["Validation + Monitoring Workbench<br/>(confidence flags, owner ack/dismiss,<br/>mechanic-confirmed corrections)"]
    F -->|"correction / feedback<br/>recalibrates baseline"| C
    E --> G["Owner: schedule, defer,<br/>or dismiss with reason"]

    style D fill:#fde68a,stroke:#92400e
    style F fill:#bfdbfe,stroke:#1e3a8a
```

This canonical pipeline is the **AI-processing shape** inside the Application layer of the detailed solution architecture in Section 6; Section 6 does not replace it, it fills in the concrete components, interfaces, and infrastructure needed to actually build it.

---

## 4. Functional Requirements and Validation Questions

Reused unchanged from Assignment 1 — no new evidence has required a revision.

| Requirement ID | Functional Requirement | Priority | Source / Rationale | Validation Question | Expected Evidence or Test Result |
|---|---|---|---|---|---|
| **FR-01** | The system shall allow an owner to register a vehicle profile (make, model, year, and current odometer reading) and associate it with a household account. | Must | Section 2 — owner must be able to track more than one vehicle under one account | "Can the owner register two vehicles under one account and see both listed?" | Two distinct vehicle profiles are created and both appear on the household dashboard |
| **FR-02** | The system shall retrieve and store the manufacturer-defined maintenance schedule (service item, interval in miles, interval in months) for each registered vehicle. | Must | Section 2 — the schedule is the authoritative reference the prediction must trace back to | "Does each vehicle's stored schedule match its manufacturer's published intervals?" | Sampled schedule entries for a test vehicle match the source owner's-manual data used to seed the system |
| **FR-03** | The system shall allow the owner (or another household driver) to log an odometer reading with a timestamp, either manually or via an AI-assisted photo-to-number capability (OCR of the dashboard/odometer). | Must | Section 2 — mileage logging is the input the whole prediction depends on | "Does a manually typed entry and a photo-based entry both produce the same stored mileage record?" | Both entry methods produce an identical log entry format, and the OCR path flags low-confidence reads for manual confirmation rather than silently accepting them |
| **FR-04** | The system shall calculate each vehicle's average usage rate (miles per day) from its logged mileage history using a rolling window of recent entries. | Must | FR-03 — a single odometer reading cannot predict a future date, only a rate of change can | "Given a synthetic 90-day log with irregular entries, does the computed rate match a manually calculated average within an acceptable tolerance?" | Computed rate is within ±5% of the manually calculated rate for the same synthetic dataset |
| **FR-05** | For each maintenance item on a vehicle's schedule, the system shall project the next due mileage and estimated due date from the current odometer, the latest usage rate, and the manufacturer interval, and shall flag items that are due soon or already overdue. | Must | FR-02, FR-04 — this is the core predictive capability | "Given a vehicle at 48,000 mi with a 50,000-mi service interval and a known usage rate, does the system flag it as 'due soon' at the expected mileage/date?" | The item is flagged in the correct urgency tier at the mileage/date computed by an independent manual calculation |
| **FR-06** | The system shall generate a single, prioritized alert list across every vehicle in the household, ranked by urgency (overdue > due soon > upcoming) and by safety relevance (e.g., brakes/tires ranked above cosmetic items). | Must | Section 2 — the core pain point is the *lack of a consolidated, cross-vehicle* view | "With two vehicles that each have one overdue safety item and one upcoming cosmetic item, does the alert list surface both safety items first regardless of which vehicle they belong to?" | The two safety-relevant items appear at the top of the combined list, interleaved correctly by urgency, not grouped strictly by vehicle |
| **FR-07** | The system shall deliver alerts to the owner and require an explicit acknowledgment: "will schedule," "already serviced," or "dismiss with reason." | Must | Section 2 — today, reminders are ignored/reset with no record of the decision | "Does dismissing an alert with a reason record that reason and suppress the duplicate alert without deleting the underlying prediction?" | The acknowledgment and reason are stored and visible in the item's history; the item is not re-alerted until its recomputed due point |
| **FR-08** | The system shall let the owner or a mechanic record a completed service (date, mileage, item performed), which updates the baseline used for future predictions on that item. | Must | Section 2 — the mechanic is the source of "ground truth" completion data | "After marking oil change complete at 50,200 mi, does the system recompute the next due mileage from 50,200 mi rather than the old baseline?" | The next prediction for that item uses the newly recorded mileage as its starting point |
| **FR-09** | The system shall display, for every prediction, a plain-language explanation of the source data used (schedule interval + last logged mileage + computed usage rate). | Should | Grading criteria / NFR-03 — an AI-assisted output needs to remain explainable so the owner can trust and verify it | "Can a non-technical test user correctly explain, in their own words, why an item is flagged as due, using only the on-screen explanation?" | Test user restates the correct interval, last mileage, and rate without needing outside help |
| **FR-10** | The system shall recompute all predictions for a vehicle whenever a new mileage log entry or completed service is recorded. | Must | FR-04, FR-08 — predictions must stay current, not just at initial setup | "After logging a mileage entry that is far ahead of the prior trend, are all of that vehicle's due-date predictions updated in the same session?" | All affected items show an updated due mileage/date immediately after the new log entry is saved |

---

## 5. Non-Functional Requirements

Reused unchanged from Assignment 1. Categories follow the five-bucket taxonomy the instructor used for the Document Intelligence worked example (SWE-3): **Product**, **Organization**, **External**, **Efficiency**, and **Dependency** requirements.

| Requirement ID | Category | Measurable Requirement |
|---|---|---|
| **NFR-01** | External requirement — Privacy | Vehicle mileage, location-adjacent data (if any), and household account information shall be visible only to members of that household account and shall never be shared with third parties (shops, insurers, advertisers) without the owner's explicit, per-recipient consent. |
| **NFR-02** | Product requirement — Security | Odometer photos, account credentials, and vehicle profile data shall be encrypted in transit (TLS) and at rest; photo images used for OCR shall be deleted after the reading is confirmed unless the owner opts to retain them. |
| **NFR-03** | Product requirement — Source traceability | Every predicted due date displayed to the owner shall reference the exact manufacturer-schedule entry and the specific mileage log entries used to compute it, so the prediction can be audited back to its inputs (supports FR-09). |
| **NFR-04** | Organization requirement — Retained human authority | The system shall never book, cancel, or pay for a service automatically; all predictions are advisory, and every state change that affects the owner's vehicle or calendar requires an explicit owner (or mechanic-confirmed) action. |
| **NFR-05** | Product requirement — AI-assisted operating conditions / quality control | The usage-rate model shall report a confidence level with each prediction and shall label a prediction "low confidence" whenever fewer than 3 mileage log entries exist for that vehicle or when logged entries span fewer than 14 days. |
| **NFR-06** | Product requirement — Review status / change conditions | If a newly logged mileage entry causes the computed usage rate to deviate by more than 25% from the prior rate, the system shall immediately recompute and re-flag affected items rather than continuing to display a stale forecast. |
| **NFR-07** | Product requirement — Readability | Alerts and dashboard entries shall state the vehicle, the maintenance item, the due mileage/date, and the urgency tier in plain consumer language (no internal engineering or automotive-parts jargon) at a reading level appropriate for a general adult audience. |
| **NFR-08** | Efficiency requirement — Response time | The dashboard shall reflect a newly logged mileage entry or completed-service record, including all recomputed predictions, within 2 seconds under normal load. |
| **NFR-09** | Dependency requirement — Data provenance / constraint on data used | All vehicle, schedule, and mileage data used for analysis, specification, and later prototyping shall be synthetic, drawn from publicly published manufacturer maintenance schedules, or explicitly authorized by the data owner for student use — no real household's private data will be used without consent. |

---

## 6. Solution Architecture Diagram

### Applying the SWE-5 six-step design process

Before drawing the diagram, the six questions from SWE-5 were worked through explicitly:

1. **Understand requirements** — already answered by Sections 2, 4, and 5 above: information enters as odometer readings and manufacturer schedules; owners and mechanics may submit, review, or correct data; the key outcomes are a prioritized alert and a recalibrated prediction after service; constraints are privacy (NFR-01), retained human authority (NFR-04), and a 2-second recompute budget (NFR-08).
2. **Identify key responsibilities** — grouped from the FR/NFR baseline:
   - Managing vehicle and schedule reference data (FR-01, FR-02)
   - Capturing mileage (manual or OCR) (FR-03)
   - Forecasting due dates from usage patterns (FR-04, FR-05, NFR-05, NFR-06)
   - Prioritizing and delivering alerts, and recording the owner's decision (FR-06, FR-07, FR-09)
   - Recording completed service and feeding it back into forecasting (FR-08, FR-10)
   - Protecting and auditing access to household data (NFR-01–NFR-04)
3. **Define major components** — each responsibility above becomes one component below, chosen so each can change independently (e.g., swapping the forecasting algorithm must not require touching the alert-delivery logic).
4. **Select architectural pattern** — see the comparison table below.
5. **Define interactions & interfaces** — see the interface table after the diagram.
6. **Map to infrastructure** — see the Infrastructure Mapping subsection.

**Architectural pattern selection:**

| Candidate pattern | Fit for TuneAhead | Decision |
|---|---|---|
| **Layered Architecture** (Presentation / Application / Information) | Cleanly separates the owner-facing dashboard from the business rules (forecasting, alerting) and from stored data — matches the bounded, single-prototype scope the assignment calls for | **Selected** |
| **Microservices** | Would let each component (forecasting, alerts, etc.) deploy and scale independently, but adds operational cost (service discovery, inter-service networking, separate deployments) the assignment explicitly warns against for a focused prototype | Rejected for now — a reasonable next step if the Final Project needed independent scaling, noted as a future evolution |
| **Event-Driven Architecture** | A natural fit once there are many households and background jobs, since forecasting could react to mileage-log events asynchronously | Rejected for the first prototype — recompute volume is low (one household, a handful of vehicles), so a direct, synchronous call after each mileage log (NFR-08's 2-second budget) is simpler and easier to validate than standing up an event bus |
| **Client–Server** | Technically true of any web/mobile app, but too coarse on its own — it does not separate forecasting from alerting from data access the way the requirements need | Used only as the outer shape (client app ↔ backend), with Layered Architecture organizing the backend itself |

The **Data Intelligence Agentic AI Pipeline** from Section 3.1 is not an alternative to the Layered Architecture — it describes the *AI-processing shape* that lives inside the Application layer's Forecasting Engine and Alert Service, the same way the instructor's own Injury Law Office example combines a classic pattern (Layered/MVC) with a canonical AI pipeline (Document Intelligence) rather than treating them as competing choices.

### Component architecture diagram

```mermaid
flowchart TB
    subgraph EXT["External Dependencies"]
        MFR["Manufacturer schedule data<br/>(public owner's manuals)"]
        OCR["OCR / Vision API<br/>(photo-to-mileage reading)"]
        NOTIF["Notification provider<br/>(push / email)"]
        MECH["Mechanic<br/>(service confirmation, external actor)"]
    end

    subgraph PRES["Presentation Layer"]
        DASH["Owner Dashboard<br/>(web/mobile client)"]
    end

    subgraph APP["Application Layer"]
        VPS["Vehicle & Schedule Service<br/>FR-01, FR-02"]
        MIS["Mileage Intake Service<br/>FR-03"]
        FE["Forecasting Engine — AI Model Service<br/>FR-04, FR-05, NFR-05, NFR-06"]
        AS["Alert Service<br/>FR-06, FR-07, FR-09"]
        SRS["Service Record Service<br/>FR-08, FR-10"]
        ACL["Access Control and Audit<br/>NFR-01 to NFR-04 (cross-cutting)"]
    end

    subgraph INFO["Information Layer"]
        DB[("Vehicle / Mileage / Schedule /<br/>Prediction / Alert Store")]
    end

    DASH -->|"register vehicle, view dashboard"| VPS
    DASH -->|"log mileage, manual or photo"| MIS
    DASH -->|"ack or dismiss alert"| AS
    DASH -->|"record completed service"| SRS
    MECH -->|"confirm service completion"| SRS

    MIS -->|"photo"| OCR
    OCR -->|"extracted reading plus confidence"| MIS
    VPS -->|"schedule lookup"| MFR

    VPS --> DB
    MIS --> DB
    FE --> DB
    AS --> DB
    SRS --> DB

    MIS -->|"new mileage entry, triggers recompute"| FE
    SRS -->|"completed service, triggers recompute"| FE
    FE -->|"updated predictions"| AS
    AS -->|"push or email alert"| NOTIF

    ACL -.->|"enforces access, writes audit log"| VPS
    ACL -.->|"enforces access, writes audit log"| MIS
    ACL -.->|"enforces access, writes audit log"| FE
    ACL -.->|"enforces access, writes audit log"| AS
    ACL -.->|"enforces access, writes audit log"| SRS

    style FE fill:#fde68a,stroke:#92400e
    style ACL fill:#e5e7eb,stroke:#374151
```

**Control points visible in the diagram:** the dotted lines from Access Control and Audit show that *every* Application-layer component is gated by the same access/authority check (supporting NFR-01 and NFR-04 uniformly, rather than each component implementing its own rules); the Forecasting Engine (highlighted) is the only component that produces a new candidate result rather than just storing or routing one, which is why it carries the NFR-05/NFR-06 quality-control requirements; and the Owner Dashboard is the single human-review gate through which every alert and every completed-service record must pass before it affects what the owner sees or does next.

### Infrastructure mapping (Step 6)

Kept intentionally small, matching the assignment's "guide a focused prototype, not an entire enterprise platform":

| Component | Suggested infrastructure for the prototype | Rationale |
|---|---|---|
| Owner Dashboard | Single-page web app (or a simple mobile shell), static hosting | No server-side rendering needed for a single-household prototype |
| Vehicle & Schedule Service, Mileage Intake Service, Alert Service, Service Record Service | Serverless functions (or a single small backend process) behind one API gateway | Low request volume; avoids standing up and operating separate services |
| Forecasting Engine | A function triggered synchronously right after a mileage log or service record write | Must complete inside the 2-second budget (NFR-08); no need for a message queue at this scale |
| Vehicle/Mileage/Schedule/Prediction/Alert Store | One relational database (e.g., SQLite for the prototype, Postgres if hosted) | Requirements are relational (vehicles → schedules → logs → predictions → alerts); no need for a specialized data store yet |
| OCR / Vision API | A third-party OCR/vision API call from the Mileage Intake Service | Building OCR from scratch is out of scope; FR-03 only requires that low-confidence reads are flagged, not that OCR is custom-built |
| Notification provider | A third-party push/email service called from the Alert Service | Keeps the prototype from having to operate its own delivery infrastructure |
| Access Control and Audit | A shared library/middleware called by every Application-layer component, plus an audit log table in the same database | A cross-cutting concern should not be re-implemented per component, and does not need its own infrastructure at this scale |

---

## 7. Solution Design

### 7.1 How the architecture supports the requirements and constraints

The Layered Architecture separates *what the owner sees and does* (Presentation) from *the rules that decide what's due and what to alert on* (Application) from *what's actually stored* (Information), which directly supports three things the requirements demand: NFR-07 (readability) is owned entirely by the Presentation layer, so changing how an alert is phrased never touches the forecasting math; NFR-08 (2-second response) is achievable because the Application layer's Forecasting Engine only has to read/write one small relational store, not call out across service boundaries; and NFR-03/NFR-04 (traceability and retained human authority) are enforced once, centrally, by the Access Control and Audit component rather than being re-implemented (and potentially forgotten) inside each feature.

### 7.2 Component responsibilities, interactions, inputs, outputs, and dependencies

| Component | Responsibility | Inputs | Outputs | Depends on |
|---|---|---|---|---|
| **Vehicle & Schedule Service** | Owns vehicle profiles and each vehicle's manufacturer maintenance schedule | Vehicle registration data (make/model/year/odometer); manufacturer schedule data | Vehicle and Schedule records in the Information layer | Manufacturer schedule data (external) |
| **Mileage Intake Service** | Accepts and normalizes odometer readings, manual or photo-based | Manual entry; photo image | A validated MileageLogEntry record; triggers the Forecasting Engine | OCR/Vision API (external); Access Control |
| **Forecasting Engine** | Computes usage rate and projects next due mileage/date per schedule item | Mileage history; schedule; prior predictions | Updated Prediction records with a confidence level | Vehicle & Schedule Service data; Mileage Intake Service events; Service Record Service events |
| **Alert Service** | Prioritizes predictions into one household-wide list, delivers alerts, records owner acknowledgment | Predictions; owner ack/dismiss actions | Alert records; outbound notifications | Forecasting Engine output; Notification provider (external) |
| **Service Record Service** | Records completed service (owner- or mechanic-reported) and triggers recalibration | Completed-service submissions | ServiceRecord entries; triggers the Forecasting Engine | Access Control |
| **Access Control and Audit** | Enforces household-scoped access and retained-human-authority rules; writes an audit trail | Every Application-layer request | Allow/deny decisions; audit log entries | None (foundational, cross-cutting) |
| **Owner Dashboard** | Single human-facing surface for registration, mileage logging, alert review, and service recording | User actions | API calls to the Application layer | All Application-layer components (through their interfaces) |

### 7.3 Information structures (key entities)

| Entity | Key fields | Owned by |
|---|---|---|
| `HouseholdAccount` | id, owner contact info, member list | Vehicle & Schedule Service |
| `Vehicle` | id, household_id, make, model, year, current_odometer | Vehicle & Schedule Service |
| `ScheduleItem` | id, vehicle_id, item_name, interval_miles, interval_months, safety_relevance | Vehicle & Schedule Service |
| `MileageLogEntry` | id, vehicle_id, odometer_reading, timestamp, source (manual/OCR), ocr_confidence | Mileage Intake Service |
| `Prediction` | id, vehicle_id, schedule_item_id, due_mileage, due_date, confidence_level, basis (interval + last mileage + usage rate, for FR-09/NFR-03) | Forecasting Engine |
| `Alert` | id, household_id, prediction_id, urgency_tier, status (pending/acknowledged/dismissed), dismiss_reason | Alert Service |
| `ServiceRecord` | id, vehicle_id, schedule_item_id, completed_date, completed_mileage, recorded_by (owner/mechanic) | Service Record Service |
| `AuditLogEntry` | id, actor, action, entity_affected, timestamp | Access Control and Audit |

### 7.4 Interface contracts

| Interface | Direction | Sync/Async | Contract summary |
|---|---|---|---|
| `POST /vehicles` | Dashboard → Vehicle & Schedule Service | Synchronous | Request: household_id, make, model, year, odometer. Response: created Vehicle + its seeded ScheduleItems. Errors: unknown make/model (no schedule data available) returns a clear "schedule not found" status rather than failing silently. |
| `POST /mileage-logs` | Dashboard → Mileage Intake Service | Synchronous (request); forecasting recompute may run async within the 2s budget | Request: vehicle_id, odometer_reading or photo. Response: stored MileageLogEntry, with `ocr_confidence` and a `needs_manual_confirmation` flag per FR-03. |
| `GET /alerts?household_id=` | Dashboard → Alert Service | Synchronous | Response: prioritized Alert list across all household vehicles (FR-06), each with its Prediction's explanation fields (FR-09). |
| `POST /alerts/{id}/ack` | Dashboard → Alert Service | Synchronous | Request: status (will_schedule / already_serviced / dismiss) and optional reason. Response: updated Alert; underlying Prediction is retained, not deleted (FR-07). |
| `POST /service-records` | Dashboard or Mechanic channel → Service Record Service | Synchronous | Request: vehicle_id, schedule_item_id, completed_date, completed_mileage, recorded_by. Response: stored ServiceRecord; triggers Forecasting Engine recompute (FR-08, FR-10). |
| Forecasting Engine internal trigger | Mileage Intake Service / Service Record Service → Forecasting Engine | Synchronous, within NFR-08's 2-second budget | Input: vehicle_id and the triggering event type. Output: updated Prediction set for that vehicle, passed to the Alert Service. |
| Access Control check | Every Application-layer component → Access Control and Audit | Synchronous, on every request | Input: actor, household_id, requested action. Output: allow/deny; always writes one AuditLogEntry regardless of outcome. |

### 7.5 Processing rules (Forecasting Engine)

1. On trigger (new mileage log or new service record for a vehicle), load that vehicle's ScheduleItems, MileageLogEntry history, and prior Predictions.
2. Compute the usage rate (miles/day) over a rolling window of recent MileageLogEntry records (FR-04).
3. For each ScheduleItem, compute `due_mileage = last_service_mileage + interval_miles` (or the time-based equivalent) and project `due_date` from the current odometer, the usage rate, and `due_mileage` (FR-05).
4. Assign a `confidence_level`: **low** if fewer than 3 MileageLogEntry records exist for the vehicle or they span fewer than 14 days (NFR-05); otherwise **normal**.
5. Compare the newly computed usage rate to the previously stored rate; if it deviates by more than 25%, mark affected Predictions for immediate re-flagging rather than reusing a stale forecast (NFR-06).
6. Write each Prediction with its `basis` field populated (interval used, last mileage used, usage rate used) so the Alert Service and Dashboard can render FR-09's explanation without recomputing anything.
7. Pass the updated Prediction set to the Alert Service.

### 7.6 Control logic and retained human authority

- The Forecasting Engine **never** writes directly to Alert status or triggers a notification on its own — it only produces Predictions; the Alert Service decides urgency tiering and delivery, and the Dashboard is the only place an owner's ack/dismiss decision is recorded. This chain keeps NFR-04 (retained human authority) structurally true, not just documented.
- No component may call an external scheduling, payment, or booking API — there is none in this architecture, by design, matching NFR-04.
- Every Application-layer request passes through Access Control and Audit before it reaches its target component; a denied request never reaches the Vehicle & Schedule Service, Mileage Intake Service, Forecasting Engine, Alert Service, or Service Record Service.

### 7.7 Error and exception handling

| Exception case | Handling |
|---|---|
| OCR reading has low confidence or fails | Mileage Intake Service stores the entry with `needs_manual_confirmation = true` rather than silently accepting a possibly-wrong number (FR-03); the Dashboard prompts the owner to confirm or correct it before it feeds the Forecasting Engine. |
| Vehicle has no manufacturer schedule data available | Vehicle & Schedule Service returns a "schedule not found" status at registration time (FR-01/FR-02) rather than creating a vehicle with an empty, silently-useless schedule. |
| Fewer than 3 mileage entries exist for a vehicle | Forecasting Engine still computes a Prediction but marks it `confidence_level = low` (NFR-05) so the Dashboard can visually distinguish an early, less-certain forecast from a well-supported one. |
| Mileage entry implies an implausible usage-rate jump (>25% deviation) | Forecasting Engine re-flags rather than silently trusting the new data point (NFR-06); the Dashboard surfaces this as an updated, not stale, forecast. |
| Access Control denies a request | The requesting component returns a clear authorization error to the Dashboard; an AuditLogEntry is written regardless of allow/deny, so repeated denied attempts are visible later. |
| Mechanic-submitted ServiceRecord conflicts with an owner-submitted one for the same item | Both are stored; the most recent, verified (mechanic-confirmed) record takes precedence for the Forecasting Engine's baseline — this is noted as an open question carried from Assignment 1 and should be revisited once real stakeholder discovery clarifies how often this actually happens. |

---

## 8. Implementation Guidelines

### 8.1 Recommended implementation order

1. **Information layer first:** stand up the database schema for `HouseholdAccount`, `Vehicle`, `ScheduleItem`, and `MileageLogEntry` — nothing else can be built or tested without this.
2. **Vehicle & Schedule Service and Mileage Intake Service:** these own the two forms of input (registration and mileage logging) and have no dependency on the Forecasting Engine, so they can be built and tested independently first.
3. **Forecasting Engine:** depends on steps 1–2 being in place with real or synthetic data to compute against; this is the highest-risk component and should get the most dedicated validation time (see below).
4. **Alert Service:** depends on the Forecasting Engine producing real Predictions to prioritize and display.
5. **Service Record Service:** can be built in parallel with the Alert Service, but its recompute-trigger integration with the Forecasting Engine should be tested only after step 3 is validated.
6. **Access Control and Audit:** should be introduced early as a thin pass-through and hardened incrementally — retrofitting access control after every component is built is riskier than building it in from the start, even as a stub.
7. **Owner Dashboard last:** once the API surface in Section 7.4 is stable, the Dashboard is the most mechanical remaining piece to build.

### 8.2 Validation priorities

Highest priority first, since later components' correctness depends on earlier ones:

1. **Forecasting Engine math** (Section 7.5, steps 2–5): validate against the same synthetic datasets and manual calculations described in FR-04/FR-05's validation questions before building anything downstream of it.
2. **Alert prioritization ordering** (FR-06): validate with a multi-vehicle, mixed-urgency synthetic dataset, since this is the feature most directly tied to the core problem (no consolidated view).
3. **Access Control enforcement** (NFR-01, NFR-04): validate that a denied request truly never reaches a component, not just that the Dashboard hides the option.
4. **Explainability** (FR-09, NFR-03): validate with a non-technical test user, as specified in Assignment 1's Evidence of Success.
5. **Response time** (NFR-08): validate last, once the full chain (mileage log → Forecasting Engine → Alert Service) exists end to end.

### 8.3 AI-assisted development boundaries

Per the assignment's instruction to record where GenAI assistance is and isn't appropriate during implementation:

- **Safe to accept GenAI-generated code with light review:** CRUD scaffolding for `Vehicle`, `ScheduleItem`, and `MileageLogEntry`; Dashboard UI components; synthetic test-data generators; boilerplate API route handlers.
- **Requires independent verification before acceptance, not just a read-through:** the Forecasting Engine's usage-rate and due-date math (Section 7.5) — an AI-proposed implementation must be checked against the manually-calculated validation cases in Section 4, not accepted on the basis that it "looks reasonable." The Access Control and Audit logic (Section 7.6) — a subtly wrong authorization check is a privacy/authority failure (NFR-01, NFR-04), not a cosmetic bug, so this component should be tested with explicit allow/deny cases rather than trusted from a GenAI draft.
- **Not appropriate to delegate to GenAI at all:** the final decision on what counts as a requirement change versus a bug (per the assignment's "record the change, its rationale, and its effect" instruction) — that judgment call stays with the student developer.

### 8.4 Requirements-to-architecture traceability

| Requirement(s) | Architecture component(s) | Validation evidence |
|---|---|---|
| FR-01, FR-02 | Vehicle & Schedule Service | Two vehicles registered under one household; schedule entries match source data |
| FR-03 | Mileage Intake Service, OCR/Vision API | Manual and photo entries produce identical stored format; low-confidence reads flagged |
| FR-04, FR-05, NFR-05, NFR-06 | Forecasting Engine | Computed usage rate within ±5% of manual calculation; correct urgency tiering; low-confidence and re-flagging behavior verified |
| FR-06, FR-07, FR-09, NFR-03, NFR-07 | Alert Service, Owner Dashboard | Correct cross-vehicle prioritization; ack/dismiss persisted; non-technical user restates prediction rationale |
| FR-08, FR-10 | Service Record Service, Forecasting Engine | Recompute uses newly recorded service mileage as the new baseline |
| NFR-01, NFR-04 | Access Control and Audit | Denied requests never reach a protected component; audit log captures every attempt |
| NFR-02, NFR-09 | Information layer (data store), Mileage Intake Service | Encryption at rest/in transit confirmed; only synthetic/public/authorized data used in the prototype |
| NFR-08 | Forecasting Engine, Information layer | End-to-end recompute-to-dashboard-update measured under 2 seconds |

---

## Assumptions, Open Questions, and Risks

Carried forward from Assignment 1, with one addition from the architecture work:

**Assumptions**
- The owner is willing to log odometer readings at least occasionally (manually or by photo); the system cannot predict anything for a vehicle with zero logged history beyond its initial registration mileage.
- Manufacturer schedule data is available in a structured, reusable form for the vehicles used in the prototype.
- "Household" is defined as one shared account covering vehicles the same person or family manages; multi-driver conflict resolution is out of scope for this first capability.
- **(New)** A single relational database and synchronous, request-triggered recomputation are sufficient at prototype scale; this assumption should be revisited if the Final Project needs to support many households concurrently.

**Open questions**
- Should the system support a "severe driving condition" schedule variant, or is that deferred to a later iteration?
- What is the minimum number of logged mileage points needed before a prediction is considered trustworthy enough to surface as "due soon" rather than just "informational"?
- How should the system handle a vehicle sold or removed from the household — archive its history or delete it?
- **(New)** When an owner-submitted and a mechanic-submitted ServiceRecord conflict for the same item, is "most recent, mechanic-confirmed wins" the right rule, or does this need attorney-style staff review the way the course's Injury Law Office example handles conflicting records?

**Risks**
- **Data-quality risk:** infrequent or inaccurate mileage logging directly degrades prediction accuracy; NFR-05 and NFR-06 exist specifically to make this visible rather than silently wrong.
- **Trust risk:** if the AI-assisted usage-rate model produces a confident-looking but wrong prediction, the owner may either over-trust or distrust it after one bad miss — FR-09/NFR-03 are the primary mitigation.
- **Scope-creep risk:** adding diagnostics, cost estimation, or multi-household scaling now would undermine the bounded-prototype goal this assignment explicitly asks for.
- **(New) Architecture-drift risk:** because the Forecasting Engine is the only component allowed to produce new candidate results, any future feature that tempts a different component (e.g., the Dashboard) into computing its own "quick estimate" would break the single-source-of-truth property Section 7.6 relies on — this should be treated as a hard rule during implementation, not a style preference.

---

## AI Assistance & Validation Log

*(Required by the assignment's "Using GenAI" section — keep this section honest and specific.)*

- **Material AI assistance used:** This report's architecture diagrams, component/interface tables, processing-rule specification, and implementation guidelines were drafted with Claude (Anthropic), working from the Assignment 1 baseline, the Assignment 2 brief, the Grading Criteria, and the SWE-5 (Solution Architectures) course slides.
- **Course-material alignment:** The six-step design process (Understand Requirements → Identify Key Responsibilities → Define Major Components → Select Architectural Pattern → Define Interactions & Interfaces → Map to Infrastructure) in Section 6 follows the exact structure taught in SWE-5. The architectural-pattern comparison table explicitly applies the patterns SWE-5 presents (Layered, Microservices, Event-Driven, Client-Server) rather than inventing new ones, and follows the course's own worked example of pairing a classic pattern with a canonical AI pipeline rather than treating them as alternatives.
- **What still requires your own validation before submission:**
  1. Re-confirm Section 2.1's discovery notes are your own real interview data, not the mock placeholder.
  2. Pressure-test the architectural-pattern decision table against your own judgment — if you have reasons (course discussion, personal experience, or new evidence) to prefer a different pattern, change the decision and say why.
  3. Validate the Forecasting Engine's processing rules (Section 7.5) by hand against the FR-04/FR-05 validation cases before trusting any AI-generated implementation of them, per Section 8.3.
  4. Fill in your name/email, and decide whether any Assignment 1 requirement needs revision based on your own further discovery — if so, document the change and its effect on this architecture explicitly, as the assignment requires.
- **Rejected/revised alternatives considered:** Microservices and Event-Driven Architecture were both considered and explicitly rejected for the first prototype (Section 6's pattern table) in favor of a bounded Layered Architecture, consistent with the assignment's instruction to keep scope bounded rather than describe an enterprise platform.

**Sources cited in Section 2:**
1. FinanceBuzz national driver survey on delayed maintenance — https://financebuzz.com/car-maintenance-survey
2. Utire/AutoInc. survey of 1,200 U.S. car owners on ignored maintenance — https://www.autoinc.org/survey-u-s-consumers-most-commonly-ignored-vehicle-repairs-service/
3. MOTOR / industry survey on avoidable repair costs — https://www.motor.com/2023/04/sixty-four-percent-of-drivers-are-putting-off-necessary-car-maintenance/
4. Fox Business coverage of Carfax data on vehicles behind on oil changes/tire rotations — https://www.foxbusiness.com/lifestyle/millions-car-owners-delaying-maintenance-repairs-costs-rise
