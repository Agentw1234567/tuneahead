# CEN 4010 — Principles of Software Engineering
## Assignment 1: Solution Design Report

**Project title:** TuneAhead — Predictive Maintenance Forecasting for Household Vehicles
**Author:** *[Your Name] ([your.email@university.edu](mailto:your.email@university.edu))* — *replace with your own information before submitting*

---

## 1. Executive Summary

Individual car owners are responsible for keeping their own vehicles maintained, but today they do it almost entirely from memory, dashboard warning lights, and a paper or PDF maintenance schedule that assumes "average" driving. When a household owns more than one vehicle, each with a different age, mileage, and driving pattern (e.g., one car used for a daily highway commute, another used mostly for weekend errands), the owner has to mentally track several independent schedules at once. The result, documented in national consumer surveys (see Section 2), is that a large share of routine maintenance is delayed past its recommended interval, which converts small, cheap services into large, expensive repairs and creates avoidable safety risk.

**Stakeholder need:** A named individual car-owner/household (Section 2) needs a single, trustworthy way to know — for *each* vehicle they own — what maintenance is coming due, when, and why, without relying on memory, a windshield sticker, or a dealership's promotional reminder email.

**Proposed solution direction:** *TuneAhead* is a lightweight, AI-assisted tracking and forecasting capability. It does **not** diagnose mechanical problems and does **not** book or perform repairs. It ingests (a) each vehicle's manufacturer-defined service schedule, (b) a short history of logged odometer readings, and (c) an AI-assisted usage-rate model, to project when each maintenance item will next be due, and it surfaces a single prioritized, explainable alert list across every vehicle the household owns. The owner always makes the final call; the system's job is to make sure the right information reaches them at the right time.

**Expected improvement:** Fewer missed or "silently deferred" maintenance intervals, earlier warning before a vehicle crosses from "due soon" to "overdue and risky," and one consolidated view instead of several independently-tracked schedules.

**How this problem scenario was identified:** The problem was identified by comparing the manufacturer's static, calendar/mileage-based maintenance schedule against how real owners actually drive (irregular mileage accrual, multiple vehicles per household, reliance on memory), and by reviewing published consumer-research data on deferred maintenance (cited in Section 2) that confirms the gap is widespread rather than anecdotal. *(Before final submission, replace or supplement this with your own discovery notes — see Section 2.1.)*

**Scope, constraints, and the decision this baseline supports:** This report scopes a **single first capability** — predictive maintenance alerting for a household's registered vehicles — deliberately excluding diagnostics, cost estimation, parts ordering, and shop scheduling so that it stays small enough to specify now and prototype in a later assignment. The requirements below are the baseline that the Assignment 2 prototype and the Final Project will build against and validate.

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
- Nearly half of surveyed drivers report having paid for a repair they believe could have been avoided with better adherence to a maintenance schedule, and researchers have quantified how much more expensive a deferred service becomes once it escalates (for example, a delayed oil change or wheel alignment can multiply the eventual repair cost many times over).<sup>[3][2]</sup>
- Millions of vehicles on the road are currently behind on basic services such as oil changes and tire rotations, a pattern industry data providers describe as a "growing trend" driven by tighter time and household budgets rather than lack of concern.<sup>[4]</sup>

**Affected stakeholders and their goals:**

| Stakeholder | Role in the workflow | Goal |
|---|---|---|
| **Primary car owner** (e.g., "Maria," head of a two-vehicle household) | Provides mileage data, reviews and acts on alerts, makes the final scheduling decision | Avoid surprise repair bills and safety risk; spend as little mental effort as possible tracking multiple schedules |
| **Other household drivers** (e.g., a spouse or adult child who also drives one of the vehicles) | Secondary information source — contributes odometer readings/trip patterns | Wants the vehicle they drive to be safe and reliable without having to personally track its schedule |
| **Independent mechanic / service advisor** (external, not a system user) | Receives the owner's service request once an alert is acted on; performs the service; is the source of "actual service completed" data fed back into the system | Wants accurate mileage/history from the customer so the right service is performed, not guessed at |
| **Manufacturer maintenance schedule** (data source, not a person) | Supplies the ground-truth interval rules (e.g., "oil & filter every 5,000–7,500 mi / 6 mo") | N/A — authoritative reference data the system must stay traceable to |
| **Future used-car buyer / insurance or warranty reviewer** (downstream, consequential decision-maker) | Relies on a documented maintenance history when it exists | Wants confidence that the vehicle was maintained on schedule |

**Who provides information, uses the result, reviews outputs, corrects information, or makes consequential decisions:** the primary owner and other household drivers *provide* mileage/usage data; the system *produces* a candidate alert list; the owner *reviews and decides* whether to act, defer, or dismiss (with reason); the mechanic *corrects/confirms* the record after real service is performed, which recalibrates future predictions; and a future buyer, insurer, or warranty reviewer may later make a *consequential decision* based on the accumulated, traceable history.

**Evidence of success.** Per the SWE-1 Problem Briefing approach (Exercise 1), the improvement is only real if it is observable, not just claimed. For TuneAhead, that evidence would be: (a) a measurable drop in the number of maintenance items an owner allows to cross from "due soon" into "overdue" once they adopt the tool, compared to their own prior pattern; (b) owners' acknowledgment log showing they act on or explicitly dismiss alerts (rather than the alerts being silently ignored, as dashboard lights are today); and (c) a non-technical test user being able to correctly restate *why* an item is flagged as due using only the on-screen explanation (FR-09) — i.e., the tool's forecasts remain checkable, not a black box the owner has to blindly trust.

### 2.1 Proof of Demand

**Who cares?** The target-user group is individual owners/managers of a small personal household vehicle fleet (1–3 vehicles) who currently rely on memory, dashboard lights, or a static manufacturer schedule to track maintenance, and who have previously experienced a missed-maintenance cost or safety concern.

> **[TODO — complete before submission]** This section must be completed with your own discovery work, per the assignment's Advisory to "speak with industry partners" and the grading rubric's "Problem Reality" criterion, which expects evidence beyond a self-reported "problem as a student." Suggested steps:
> 1. Interview 2–3 real car owners (ideally people who manage more than one household vehicle). Ask: *How do you currently track when maintenance is due on each of your vehicles? Have you ever missed or delayed a service, and what happened as a result? Would a single consolidated, predictive alert across all your vehicles change how you handle this?*
> 2. Record who you spoke with (first name/initial + relationship, e.g., "family member, two-car household" — do **not** publish full personal contact details in a public repository without permission).
> 3. If a contact is willing, ask for a short written note or email confirming the problem matters to them, and attach it here (redacted of any sensitive personal information) as optional extra-credit **Proof of Demand**.
>
> The published statistics cited in Section 2 (surveys of 1,000–1,200 U.S. drivers reporting widespread deferred maintenance and avoidable repair costs) support the *general* case that this is a real, common problem; they are not a substitute for your own discovery conversation, which the rubric specifically rewards.

**Discovery notes — MOCK PLACEHOLDER, replace with your real interview answers:**

> ⚠️ *Everything below this line is invented for drafting purposes only. It is not a real interview. Swap in your own contacts' real answers before submitting, or delete this block if you haven't done the interviews yet.*

| # | Contact (mock) | How they currently track maintenance | Have they missed/delayed a service, and what happened | Reaction to a consolidated, predictive alert idea |
|---|---|---|---|---|
| 1 | J.T. — parent, two-vehicle household (own sedan + spouse's SUV) | "Honestly, whichever car has the dashboard light on is the one I think about. The other one I just forget until something feels off." | Delayed an oil change by about 4,000 miles on the SUV; mechanic said the oil was noticeably dirty but no damage yet — "got lucky." | "I'd actually use that. Right now I have zero idea what's coming due on the car I'm *not* driving that week." |
| 2 | R.A. — parent of two college-age drivers, three-vehicle household | Tracks her own car closely but says **her college-age kids basically never think about maintenance on the cars she lets them use** — "they'll drive it until a light comes on or something makes a noise, and by then it's usually already a problem." | One of her kids drove for over a year past a recommended tire rotation/alignment interval; ended up needing new tires early because of uneven wear. | "That's exactly the gap. I don't want to have to ask them every month if they've checked anything — I'd rather just get the alert myself and tell them what to do." |
| 3 | M.O. — single owner, one vehicle, long commute | Relies on the manufacturer's paper maintenance booklet and tries to "do math" from the last sticker in the window. | Missed a transmission service interval by several thousand miles because the interval is time-based and he doesn't drive on a predictable schedule. | Liked the idea but wanted reassurance it wouldn't spam him with alerts for things that don't matter yet. |

**Draft synthesis (revise once real answers replace the mock ones above):** all three mock respondents describe the same underlying gap — *no single reliable, per-vehicle-and-per-household view of what's due* — but Respondent 2's pattern is worth calling out specifically: it points to **a second, related user group (young/inexperienced drivers using a household vehicle) who generate the mileage but don't own the tracking responsibility**, which is exactly why FR-06's household-wide, consolidated alert list (rather than one alert stream per driver) matters — the parent, not the college-age driver, is likely the one who needs to see and act on the alert.

---

## 3. Scenario Reference Diagram

The diagram below shows the **current (as-is)** workflow: what triggers the problem, where information originates, who is involved, where decisions/handoffs happen, and where the process escalates into an unplanned, reactive repair. This is the reference diagram for later project work whenever the scenario, workflow, or requirements need explanation.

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

**Reading the diagram:** the problem trigger is the mismatch between a *static* manufacturer schedule (box A) and the owner's *manual, per-vehicle* tracking (boxes B–G); the critical failure point is the "No consolidated view" loop (G), which is what forces owners to juggle multiple independent schedules; and the expected outcome the proposed solution targets is intercepting the path at **F/D**, before it reaches the red escalation boxes (K/L).

---

### 3.1 Proposed Solution Architecture — Canonical Pattern Alignment

Per the instructor's *Guide to Canonical Architectures for Agentic AI Pipelines*, TuneAhead's first capability maps onto the **Data Intelligence Agentic AI Pipeline**: it ingests recurring, time-stamped signals (mileage log entries), stores them, applies an AI model to produce a forward-looking result (a due-date/mileage forecast), and routes that result through a human validation step before it reaches the owner — which is exactly the "ingest → store → model → forecast/recommend → validate/monitor" shape the guide defines, rather than an autonomous decision or a conversational/case-management pattern.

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

**Element-to-requirement mapping:**

| Canonical element (per the guide) | TuneAhead component | Related requirement(s) |
|---|---|---|
| Batch / Stream Ingestion | Mileage log intake (manual entry + OCR photo capture) | FR-03 |
| Data Store | Vehicle profiles, mileage history, manufacturer schedules | FR-01, FR-02, NFR-01, NFR-02 |
| AI Model Service | Usage-rate estimation and due-date/mileage forecasting model | FR-04, FR-05 |
| Forecast / Recommendation Service | Prioritized, cross-vehicle alert list | FR-06, FR-09 |
| Validation + Monitoring Workbench | Owner acknowledgment/dismiss-with-reason flow; confidence labeling; mechanic-confirmed completion updates | FR-07, FR-08, FR-10, NFR-04, NFR-05, NFR-06 |

**Why this pattern and not another canonical option:** the guide's **Decision Intelligence** pipeline was considered and set aside because it assumes a policy engine choosing among permitted *actions* (e.g., auto-approving a purchase or an escalation route); TuneAhead never selects or executes an action on the owner's behalf — it only forecasts and informs, which the **Data Intelligence** pattern's "monitored forecast" framing describes more accurately. The **Case and Workflow Intelligence** pipeline was also considered, since a household's set of vehicles resembles "cases," but that pattern centers on multi-step task assignment, deadlines, and handoffs across *people* (e.g., a team), which overstates what a single-owner household needs at this first-capability stage. Diagnostics-oriented patterns (**Operational Intelligence**, **Document Intelligence**) were excluded because TuneAhead does not diagnose a mechanical fault or extract facts from unstructured documents — its schedule data is already structured. This same alignment should carry forward into the Assignment 2 prototype's technical design.

---

## 4. Functional Requirements and Validation Questions

Scope note: these requirements define **only** the first capability — predictive maintenance alerting for a household's registered vehicles. Diagnostics, cost/labor estimation, and shop-booking integration are explicitly out of scope for this baseline.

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
| **FR-09** | The system shall display, for every prediction, a plain-language explanation of the source data used (schedule interval + last logged mileage + computed usage rate). | Should | Grading criteria / NFR-04 — an AI-assisted output needs to remain explainable so the owner can trust and verify it | "Can a non-technical test user correctly explain, in their own words, why an item is flagged as due, using only the on-screen explanation?" | Test user restates the correct interval, last mileage, and rate without needing outside help |
| **FR-10** | The system shall recompute all predictions for a vehicle whenever a new mileage log entry or completed service is recorded. | Must | FR-04, FR-08 — predictions must stay current, not just at initial setup | "After logging a mileage entry that is far ahead of the prior trend, are all of that vehicle's due-date predictions updated in the same session?" | All affected items show an updated due mileage/date immediately after the new log entry is saved |

**Requirements quality check (per SWE-3):** each requirement above was written to be *precise* (actor, action, conditions, and a measurable result) and *complete* (trigger, behavior, exceptions, human-review boundary, and acceptance measure), not just a restated goal. For example:

- **Vague (rejected draft):** *"The system must track mileage and warn the owner about upcoming maintenance."*
- **Precise + complete (FR-05, as adopted):** "For each maintenance item on a vehicle's schedule, the system shall project the next due mileage and estimated due date from the current odometer, the latest usage rate, and the manufacturer interval, and shall flag items that are due soon or already overdue" — this names the trigger (a schedule item), the exact inputs used, the output, and ties directly to a testable validation question.

---

## 5. Non-Functional Requirements

Categories below follow the five-bucket taxonomy the instructor used for the Document Intelligence worked example (SWE-3): **Product**, **Organization**, **External**, **Efficiency**, and **Dependency** requirements.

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

## Assumptions, Open Questions, and Risks

**Assumptions**
- The owner is willing to log odometer readings at least occasionally (manually or by photo); the system cannot predict anything for a vehicle with zero logged history beyond its initial registration mileage.
- Manufacturer schedule data is available in a structured, reusable form (e.g., transcribed from a public owner's manual) for the vehicles used in the prototype.
- "Household" is defined as one shared account covering vehicles the same person or family manages; multi-driver conflict resolution (e.g., disagreement over whether a service was done) is out of scope for this first capability.

**Open questions**
- Should the system support a "severe driving condition" schedule variant (shorter intervals for towing, short trips, extreme climates), or is that deferred to a later iteration?
- What is the minimum number of logged mileage points needed before a prediction is considered trustworthy enough to surface as "due soon" rather than just "informational"?
- How should the system handle a vehicle sold or removed from the household — archive its history or delete it?

**Risks**
- **Data-quality risk:** infrequent or inaccurate mileage logging directly degrades prediction accuracy; NFR-05 and NFR-06 exist specifically to make this visible rather than silently wrong.
- **Trust risk:** if the AI-assisted usage-rate model produces a confident-looking but wrong prediction, the owner may either over-trust it (skip a needed service because the app said it wasn't due) or distrust it entirely after one bad miss — FR-09/NFR-03 (explainability/traceability) are the primary mitigation.
- **Scope-creep risk:** the temptation to add diagnostics or repair-cost estimation early would undermine the "small enough to analyze, specify, and later prototype" goal of this assignment; this is intentionally deferred.

---

## Requirements-Analysis Traceability (Stakeholder Goal → Requirement → Validation Evidence)

| Stakeholder Goal (Section 2) | Related Requirement(s) | Validation Evidence | Feeds Mid-Term Handoff As |
|---|---|---|---|
| Avoid surprise repair bills / safety risk from missed maintenance | FR-05, FR-06, FR-07 | Correct urgency flagging and prioritized cross-vehicle alert order (Section 4 test cases) | Core predictive-alert use case to prototype first |
| Spend minimal mental effort tracking multiple vehicles | FR-01, FR-06, FR-09 | Consolidated dashboard test with 2+ vehicles | Household dashboard UI/UX requirement |
| Trust that an AI-assisted prediction is correct and explainable | FR-09, NFR-03, NFR-05 | Non-technical user correctly restates prediction rationale | Explainability requirement for the prototype's UI |
| Retain final decision-making authority over their own vehicle | NFR-04, FR-07, FR-08 | No automated booking/payment occurs in any test path | Human-in-the-loop constraint carried into architecture design |
| Mechanic's completed-service data recalibrates future predictions | FR-08, FR-10 | Recomputation test after logging a completed service | Feedback-loop requirement for prototype data model |

---

## AI Assistance & Validation Log

*(Required by the assignment's "Using GenAI" section — keep this section honest and specific.)*

- **Material AI assistance used:** This report's structure, requirement wording, the mermaid workflow diagram, and the traceability table were drafted with Claude (Anthropic) as a writing/organizing assistant, working from the assignment brief and grading criteria provided by the instructor.
- **External evidence retrieved:** Aggregate U.S. consumer survey statistics on deferred vehicle maintenance were retrieved via web search to support the "Problem Reality" claims in Section 2 (sources listed below). These are general market evidence, not a substitute for direct stakeholder discovery.
- **What still requires your own validation before submission:**
  1. Complete Section 2.1 with your own real discovery conversation(s) — this is not optional for full credit on "Problem Reality."
  2. Confirm the manufacturer schedule values you use for FR-02 testing against a real, publicly available owner's manual rather than assumed numbers.
  3. Review every requirement in Sections 4–5 and revise, remove, or add items based on what you actually learn from stakeholder discovery — do not submit this as a final, unedited draft.
  4. Fill in your name/email and finalize the project title if you choose a different one.
- **Rejected/revised alternatives considered:** An earlier framing considered a fleet-manager or repair-shop stakeholder (matching the AI intake/diagnostic and estimate-generation angles), but was set aside in favor of the individual-owner, predictive-alert framing to keep the first capability small, non-diagnostic, and centered on data the student can plausibly obtain (public schedules + synthetic mileage logs) without needing shop-side data access. Once the instructor's *Guide to Canonical Architectures* was available, Section 3.1 was added to explicitly justify the **Data Intelligence Agentic AI Pipeline** as the closest fit over the Decision Intelligence and Case and Workflow Intelligence alternatives — reasoning you should re-check once you've validated the requirements against real stakeholder discovery.
- **Course-material alignment pass:** Once the SWE-3 (Requirement Engineering) slides and Exercise 1 (Injury Law Office Problem Briefing) were available, the report was revised to explicitly use the instructor's vocabulary and techniques rather than generic requirements-writing: an "Evidence of success" statement was added to Section 2 (mirroring Exercise 1's deliverable structure), a "Requirements quality check" callout was added after the FR table showing a vague-vs-precise revision (mirroring the SWE-3 examples), and the NFR table's Category column was relabeled to the instructor's five-bucket taxonomy (Product / Organization / External / Efficiency / Dependency requirements) used in the SWE-3 Document Intelligence worked example, instead of the ad hoc category names used in the first draft.
- **Mock discovery data (Section 2.1):** The interview table in Section 2.1 is entirely invented placeholder content, clearly flagged inline, meant only to show the shape of a completed discovery write-up. It must be replaced with real interview notes before submission — an unedited mock "interview" would not satisfy the "Problem Reality" grading criterion and could read as fabricated evidence if left in.

**Sources cited in Section 2:**
1. FinanceBuzz national driver survey on delayed maintenance — https://financebuzz.com/car-maintenance-survey
2. Utire/AutoInc. survey of 1,200 U.S. car owners on ignored maintenance — https://www.autoinc.org/survey-u-s-consumers-most-commonly-ignored-vehicle-repairs-service/
3. MOTOR / industry survey on avoidable repair costs — https://www.motor.com/2023/04/sixty-four-percent-of-drivers-are-putting-off-necessary-car-maintenance/
4. Fox Business coverage of Carfax data on vehicles behind on oil changes/tire rotations — https://www.foxbusiness.com/lifestyle/millions-car-owners-delaying-maintenance-repairs-costs-rise
