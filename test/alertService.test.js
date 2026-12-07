'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isolateStore } = require('./helpers/testEnv');

isolateStore();

const vehicleScheduleService = require('../src/services/vehicleScheduleService');
const mileageIntakeService = require('../src/services/mileageIntakeService');
const forecastingEngine = require('../src/services/forecastingEngine');
const alertService = require('../src/services/alertService');
const serviceRecordService = require('../src/services/serviceRecordService');
const store = require('../src/data/store');

const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();

// --- FR-06 validation question: "Given two vehicles, one with an overdue
// high-safety-relevance item and one with only upcoming low-relevance
// items, does the household list surface the overdue safety item first
// regardless of which vehicle it belongs to?" ---
test('FR-06: cross-vehicle prioritization ranks by urgency then safety relevance, not by vehicle', () => {
  const household = 'hh_alert_test';

  const civic = vehicleScheduleService.registerVehicle({
    household_id: household,
    make: 'Honda',
    model: 'Civic',
    year: 2018,
    odometer: 20000,
  });

  const rav4 = vehicleScheduleService.registerVehicle({
    household_id: household,
    make: 'Toyota',
    model: 'RAV4',
    year: 2021,
    odometer: 12000, // everything freshly due, nothing overdue yet
  });

  // Drive the Civic well past its 7500mi oil-change/tire-rotation interval
  // (registered at 20000, due at 27500) so both go overdue, while the RAV4
  // is left untouched — everything on it stays "upcoming" relative to its
  // own registration baseline.
  mileageIntakeService.logMileage({ vehicleId: civic.vehicle.id, odometerReading: 28000 });
  forecastingEngine.recomputeForVehicle(rav4.vehicle.id);

  const prioritized = alertService.prioritizedAlertsForHousehold(household);
  assert.ok(prioritized.length > 0);

  // The very first alert in the list must be the overdue, high-safety-relevance
  // Civic tire rotation — not simply "whatever vehicle was registered first".
  assert.equal(prioritized[0].vehicle_id, civic.vehicle.id);
  assert.equal(prioritized[0].urgency, 'overdue');
  assert.equal(prioritized[0].safety_relevance, 'high');

  // Every alert ranked after it must be non-decreasing in urgency, and for
  // ties in urgency, non-decreasing in safety-relevance rank.
  const URGENCY_RANK = { overdue: 0, due_soon: 1, upcoming: 2 };
  const SAFETY_RANK = { high: 0, medium: 1, low: 2 };
  for (let i = 1; i < prioritized.length; i++) {
    const prevUrgency = URGENCY_RANK[prioritized[i - 1].urgency];
    const curUrgency = URGENCY_RANK[prioritized[i].urgency];
    assert.ok(curUrgency >= prevUrgency, `alert list is not sorted by urgency at index ${i}`);
    if (curUrgency === prevUrgency) {
      assert.ok(
        SAFETY_RANK[prioritized[i].safety_relevance] >= SAFETY_RANK[prioritized[i - 1].safety_relevance],
        `alert list is not sorted by safety relevance within the same urgency tier at index ${i}`
      );
    }
  }
});

// --- FR-07 validation: acknowledging/dismissing an alert persists the
// decision and removes it from the pending list, without deleting the
// underlying prediction (FR-09 traceability is preserved). ---
test('FR-07: dismissing an alert persists the reason and removes it from the pending list', () => {
  const household = 'hh_ack_test';
  const { vehicle } = vehicleScheduleService.registerVehicle({
    household_id: household,
    make: 'Honda',
    model: 'Civic',
    year: 2020,
    odometer: 10000,
  });
  forecastingEngine.recomputeForVehicle(vehicle.id);

  const before = alertService.prioritizedAlertsForHousehold(household);
  assert.ok(before.length > 0);
  const target = before[0];

  alertService.acknowledgeAlert(target.id, 'dismiss', 'Trading this vehicle in soon.');

  const after = alertService.prioritizedAlertsForHousehold(household);
  assert.ok(!after.some((a) => a.id === target.id), 'dismissed alert must not reappear as pending');

  const stored = store.find('alerts', (a) => a.id === target.id);
  assert.equal(stored.status, 'dismiss');
  assert.equal(stored.dismiss_reason, 'Trading this vehicle in soon.');

  // The prediction it was derived from must still exist (not deleted).
  const prediction = store.find('predictions', (p) => p.id === target.prediction_id);
  assert.ok(prediction, 'the underlying prediction must be preserved for traceability');
});

test('FR-07: acknowledgeAlert rejects an invalid status', () => {
  const household = 'hh_ack_invalid';
  const { vehicle } = vehicleScheduleService.registerVehicle({
    household_id: household,
    make: 'Toyota',
    model: 'RAV4',
    year: 2021,
    odometer: 20000,
  });
  forecastingEngine.recomputeForVehicle(vehicle.id);
  const [alert] = alertService.prioritizedAlertsForHousehold(household);

  assert.throws(
    () => alertService.acknowledgeAlert(alert.id, 'ignore_forever', null),
    (err) => err.code === 'invalid_ack_status'
  );
});

// --- FR-09 validation: the explanation references the actual basis data,
// not a canned string. ---
test('FR-09: the alert explanation cites the schedule interval and current odometer', () => {
  const household = 'hh_explain_test';
  const { vehicle } = vehicleScheduleService.registerVehicle({
    household_id: household,
    make: 'Honda',
    model: 'Civic',
    year: 2019,
    odometer: 20000,
  });
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 20500, timestamp: ago(20) });
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 21000, timestamp: ago(0) });

  const [alert] = alertService.prioritizedAlertsForHousehold(household);
  assert.match(alert.explanation, /every [\d,]+ mi/);
  assert.match(alert.explanation, /currently at [\d,]+ mi/);
});

// --- Section 7.6 behavior: completing a service auto-acknowledges the
// alert for that exact schedule item as "already_serviced". ---
test('Section 7.6: a recorded completed service auto-acknowledges its own pending alert', () => {
  const household = 'hh_autoack_test';
  const { vehicle, scheduleItems } = vehicleScheduleService.registerVehicle({
    household_id: household,
    make: 'Honda',
    model: 'Civic',
    year: 2017,
    odometer: 44000, // tire rotation already overdue
  });
  forecastingEngine.recomputeForVehicle(vehicle.id);

  const tireRotation = scheduleItems.find((s) => s.item_name === 'Tire rotation');
  const beforeAck = alertService.prioritizedAlertsForHousehold(household);
  assert.ok(beforeAck.some((a) => a.schedule_item_id === tireRotation.id));

  serviceRecordService.recordCompletedService({
    vehicleId: vehicle.id,
    scheduleItemId: tireRotation.id,
    completedDate: new Date().toISOString().slice(0, 10),
    completedMileage: 44100,
    recordedBy: 'mechanic',
  });

  const afterAck = alertService.prioritizedAlertsForHousehold(household);
  assert.ok(
    !afterAck.some((a) => a.schedule_item_id === tireRotation.id),
    'the tire-rotation alert should no longer be pending after the service was recorded'
  );
});
