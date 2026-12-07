'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isolateStore } = require('./helpers/testEnv');

isolateStore();

const vehicleScheduleService = require('../src/services/vehicleScheduleService');
const mileageIntakeService = require('../src/services/mileageIntakeService');
const forecastingEngine = require('../src/services/forecastingEngine');
const store = require('../src/data/store');

function freshVehicle(odometer = 10000) {
  const { vehicle } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_mileage_test',
    make: 'Honda',
    model: 'Civic',
    year: 2020,
    odometer,
  });
  return vehicle;
}

test('FR-03: a manual reading updates the odometer and triggers a recompute immediately', () => {
  const vehicle = freshVehicle(10000);
  const entry = mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 10500 });

  assert.equal(entry.needs_manual_confirmation, false);
  const updated = vehicleScheduleService.getVehicle(vehicle.id);
  assert.equal(updated.current_odometer, 10500);

  const predictions = forecastingEngine.latestPredictionsForVehicle(vehicle.id);
  assert.ok(predictions.length > 0, 'a recompute should have produced predictions');
});

test('FR-03: a low-confidence OCR reading is flagged and does NOT update the odometer or trigger a recompute', () => {
  const vehicle = freshVehicle(10000);
  const predictionsBefore = forecastingEngine.latestPredictionsForVehicle(vehicle.id);

  const entry = mileageIntakeService.logMileage({
    vehicleId: vehicle.id,
    odometerReading: 10500,
    source: 'ocr_simulated',
    ocrConfidence: 0.4,
  });

  assert.equal(entry.needs_manual_confirmation, true);
  const unchanged = vehicleScheduleService.getVehicle(vehicle.id);
  assert.equal(unchanged.current_odometer, 10000, 'odometer must not move until the reading is confirmed');

  const predictionsAfter = forecastingEngine.latestPredictionsForVehicle(vehicle.id);
  assert.equal(
    predictionsAfter.length,
    predictionsBefore.length,
    'no recompute should have run for an unconfirmed reading'
  );
});

test('FR-03: an OCR reading with no confidence score is treated as low-confidence', () => {
  const vehicle = freshVehicle(10000);
  const entry = mileageIntakeService.logMileage({
    vehicleId: vehicle.id,
    odometerReading: 10800,
    source: 'ocr_simulated',
    ocrConfidence: null,
  });
  assert.equal(entry.needs_manual_confirmation, true);
});

test('FR-03: an OCR reading at or above the 0.85 confidence threshold is trusted immediately', () => {
  const vehicle = freshVehicle(10000);
  const entry = mileageIntakeService.logMileage({
    vehicleId: vehicle.id,
    odometerReading: 10900,
    source: 'ocr_simulated',
    ocrConfidence: 0.9,
  });
  assert.equal(entry.needs_manual_confirmation, false);
  assert.equal(vehicleScheduleService.getVehicle(vehicle.id).current_odometer, 10900);
});

test('FR-03: confirming a low-confidence reading updates the odometer and triggers a recompute', () => {
  const vehicle = freshVehicle(10000);
  const entry = mileageIntakeService.logMileage({
    vehicleId: vehicle.id,
    odometerReading: 11300,
    source: 'ocr_simulated',
    ocrConfidence: 0.5,
  });

  const confirmed = mileageIntakeService.confirmMileage(entry.id, 11250);
  assert.equal(confirmed.needs_manual_confirmation, false);
  assert.equal(confirmed.odometer_reading, 11250);

  const vehicleAfter = vehicleScheduleService.getVehicle(vehicle.id);
  assert.equal(vehicleAfter.current_odometer, 11250);
});

test('logMileage rejects a negative or non-numeric odometer reading', () => {
  const vehicle = freshVehicle(10000);
  assert.throws(
    () => mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: -5 }),
    (err) => err.code === 'invalid_odometer_reading'
  );
  assert.throws(
    () => mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 'a lot' }),
    (err) => err.code === 'invalid_odometer_reading'
  );
});

test('logMileage rejects an unknown vehicle id', () => {
  assert.throws(
    () => mileageIntakeService.logMileage({ vehicleId: 'veh_does_not_exist', odometerReading: 100 }),
    (err) => err.code === 'vehicle_not_found'
  );
});

test('historyForVehicle returns entries sorted ascending by timestamp', () => {
  const vehicle = freshVehicle(10000);
  const t0 = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const t1 = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 10300, timestamp: t1 });
  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 10100, timestamp: t0 });

  const history = mileageIntakeService.historyForVehicle(vehicle.id);
  assert.ok(history.length >= 2);
  for (let i = 1; i < history.length; i++) {
    assert.ok(new Date(history[i].timestamp) >= new Date(history[i - 1].timestamp));
  }
});
