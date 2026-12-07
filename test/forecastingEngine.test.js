'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isolateStore } = require('./helpers/testEnv');

isolateStore();

const vehicleScheduleService = require('../src/services/vehicleScheduleService');
const mileageIntakeService = require('../src/services/mileageIntakeService');
const forecastingEngine = require('../src/services/forecastingEngine');
const store = require('../src/data/store');

const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();

// --- FR-04 validation question: "Given a synthetic 90-day log with
// irregular entries, does the computed rate match a manually calculated
// average within an acceptable tolerance?" (±5%, per Assignment 1 Section 4) ---
test('FR-04: usage-rate calculation matches manual calculation within 5%', () => {
  const history = [
    { odometer_reading: 10000, timestamp: ago(90), needs_manual_confirmation: false },
    { odometer_reading: 11800, timestamp: ago(45), needs_manual_confirmation: false },
    { odometer_reading: 13600, timestamp: ago(0), needs_manual_confirmation: false },
  ];

  const manualRate = (13600 - 10000) / 90; // 40 mi/day over the full span
  const computed = forecastingEngine.computeUsageRateMilesPerDay(history);

  const deviation = Math.abs(computed - manualRate) / manualRate;
  assert.ok(deviation <= 0.05, `expected within 5% of ${manualRate}, got ${computed}`);
});

test('FR-04: a single mileage entry cannot produce a rate (returns null)', () => {
  const history = [{ odometer_reading: 10000, timestamp: ago(0), needs_manual_confirmation: false }];
  assert.equal(forecastingEngine.computeUsageRateMilesPerDay(history), null);
});

test('FR-04: low-confidence (unconfirmed) entries are excluded from the rate calculation', () => {
  const history = [
    { odometer_reading: 10000, timestamp: ago(30), needs_manual_confirmation: false },
    { odometer_reading: 999999, timestamp: ago(15), needs_manual_confirmation: true }, // outlier, unconfirmed
    { odometer_reading: 11000, timestamp: ago(0), needs_manual_confirmation: false },
  ];
  const computed = forecastingEngine.computeUsageRateMilesPerDay(history);
  assert.equal(computed, (11000 - 10000) / 30);
});

// --- FR-05 validation question: "Given a vehicle at 48,000 mi with a
// 50,000-mi service interval and a known usage rate, does the system flag
// it as 'due soon' at the expected mileage/date?" ---
test('FR-05: urgency tiers — overdue, due soon, and upcoming are computed correctly', () => {
  const item = { interval_miles: 10000, interval_months: 12 };

  const overdue = forecastingEngine.projectDueFor(item, 50500, 20, 40000); // due at 50000, now at 50500
  assert.equal(overdue.urgency, 'overdue');
  assert.equal(overdue.dueMileage, 50000);

  const dueSoon = forecastingEngine.projectDueFor(item, 49600, 20, 40000); // 400 mi left, threshold is 1000
  assert.equal(dueSoon.urgency, 'due_soon');

  const upcoming = forecastingEngine.projectDueFor(item, 42000, 20, 40000); // 8000 mi left
  assert.equal(upcoming.urgency, 'upcoming');
});

test('FR-05: due date projects forward using the usage rate', () => {
  const item = { interval_miles: 5000, interval_months: 6 };
  const result = forecastingEngine.projectDueFor(item, 10000, 50, 10000); // due at 15000, 5000 mi left @ 50/day = 100 days
  const daysUntilDue = (new Date(result.dueDate) - Date.now()) / DAY;
  assert.ok(Math.abs(daysUntilDue - 100) < 1, `expected ~100 days out, got ${daysUntilDue}`);
});

// --- NFR-05: low confidence whenever fewer than 3 entries or span < 14 days ---
test('NFR-05: confidence is "low" with fewer than 3 logged entries', () => {
  const history = [
    { odometer_reading: 1000, timestamp: ago(20), needs_manual_confirmation: false },
    { odometer_reading: 1200, timestamp: ago(0), needs_manual_confirmation: false },
  ];
  assert.equal(forecastingEngine.confidenceLevel(history), 'low');
});

test('NFR-05: confidence is "low" when entries span fewer than 14 days, even with 3+ entries', () => {
  const history = [
    { odometer_reading: 1000, timestamp: ago(5), needs_manual_confirmation: false },
    { odometer_reading: 1050, timestamp: ago(3), needs_manual_confirmation: false },
    { odometer_reading: 1100, timestamp: ago(0), needs_manual_confirmation: false },
  ];
  assert.equal(forecastingEngine.confidenceLevel(history), 'low');
});

test('NFR-05: confidence is "normal" with 3+ entries spanning 14+ days', () => {
  const history = [
    { odometer_reading: 1000, timestamp: ago(30), needs_manual_confirmation: false },
    { odometer_reading: 1400, timestamp: ago(15), needs_manual_confirmation: false },
    { odometer_reading: 1800, timestamp: ago(0), needs_manual_confirmation: false },
  ];
  assert.equal(forecastingEngine.confidenceLevel(history), 'normal');
});

// --- NFR-06: a usage-rate deviation of more than 25% between recomputes
// re-flags affected predictions, end-to-end through the real services. ---
test('NFR-06: a usage-rate deviation of more than 25% sets rate_deviation_flag on the next recompute', () => {
  const { vehicle } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_test',
    make: 'Honda',
    model: 'Civic',
    year: 2020,
    odometer: 10000,
  });

  // Establish a steady ~33 mi/day baseline rate.
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 10000, timestamp: ago(60) });
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 11000, timestamp: ago(30) });
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 12000, timestamp: ago(0) });

  const firstPredictions = forecastingEngine.latestPredictionsForVehicle(vehicle.id);
  assert.equal(firstPredictions[0].rate_deviation_flag, false);
  const priorRate = firstPredictions[0].usage_rate_mi_per_day;
  assert.ok(priorRate > 30 && priorRate < 36, `expected ~33 mi/day baseline, got ${priorRate}`);

  // A sudden long trip spikes the rate well past the 25% threshold.
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 15000, timestamp: ago(-1) });

  const updatedPredictions = forecastingEngine.latestPredictionsForVehicle(vehicle.id);
  assert.equal(updatedPredictions[0].rate_deviation_flag, true);
});

test('FR-02: registering a vehicle with no manufacturer schedule on file is rejected, not silently empty', () => {
  assert.throws(
    () =>
      vehicleScheduleService.registerVehicle({
        household_id: 'hh_test',
        make: 'Yugo',
        model: 'GV',
        year: 1985,
        odometer: 1000,
      }),
    (err) => err.code === 'schedule_not_found'
  );
});
