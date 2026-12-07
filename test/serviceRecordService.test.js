'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isolateStore } = require('./helpers/testEnv');

isolateStore();

const vehicleScheduleService = require('../src/services/vehicleScheduleService');
const mileageIntakeService = require('../src/services/mileageIntakeService');
const forecastingEngine = require('../src/services/forecastingEngine');
const serviceRecordService = require('../src/services/serviceRecordService');
const store = require('../src/data/store');

test('FR-08/FR-10: recording a completed service re-baselines the next prediction from the new mileage', () => {
  const { vehicle, scheduleItems } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_svc_test',
    make: 'Honda',
    model: 'Civic',
    year: 2019,
    odometer: 30000,
  });
  const oilChange = scheduleItems.find((s) => s.item_name === 'Engine oil & filter change');

  mileageIntakeService.logMileage({ vehicleId: vehicle.id, odometerReading: 30500 });

  serviceRecordService.recordCompletedService({
    vehicleId: vehicle.id,
    scheduleItemId: oilChange.id,
    completedDate: new Date().toISOString().slice(0, 10),
    completedMileage: 30500,
    recordedBy: 'owner',
  });

  const predictions = forecastingEngine.latestPredictionsForVehicle(vehicle.id);
  const oilPrediction = predictions.find((p) => p.schedule_item_id === oilChange.id);
  assert.ok(oilPrediction, 'a recompute should have run and produced a prediction for this item');
  // Next oil change should be baselined from the just-completed service (30500 + 7500), not
  // from the vehicle's original registration mileage (30000 + 7500).
  assert.equal(oilPrediction.due_mileage, 38000);
  assert.equal(oilPrediction.basis.last_service_mileage, 30500);
});

test('FR-08: a mechanic-reported mileage higher than the known odometer advances it', () => {
  const { vehicle, scheduleItems } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_svc_test2',
    make: 'Toyota',
    model: 'RAV4',
    year: 2020,
    odometer: 15000,
  });
  const brakeInspection = scheduleItems.find((s) => s.item_name === 'Brake inspection');

  serviceRecordService.recordCompletedService({
    vehicleId: vehicle.id,
    scheduleItemId: brakeInspection.id,
    completedDate: new Date().toISOString().slice(0, 10),
    completedMileage: 15800, // owner hadn't logged this mileage yet
    recordedBy: 'mechanic',
  });

  const updatedVehicle = vehicleScheduleService.getVehicle(vehicle.id);
  assert.equal(updatedVehicle.current_odometer, 15800);
});

test('recordCompletedService rejects an unknown vehicle, unknown schedule item, or bad recordedBy', () => {
  const { vehicle, scheduleItems } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_svc_test3',
    make: 'Honda',
    model: 'Civic',
    year: 2022,
    odometer: 1000,
  });
  const realItem = scheduleItems[0];

  assert.throws(
    () =>
      serviceRecordService.recordCompletedService({
        vehicleId: 'veh_nope',
        scheduleItemId: realItem.id,
        completedDate: '2026-01-01',
        completedMileage: 1500,
        recordedBy: 'owner',
      }),
    (err) => err.code === 'vehicle_not_found'
  );

  assert.throws(
    () =>
      serviceRecordService.recordCompletedService({
        vehicleId: vehicle.id,
        scheduleItemId: 'sched_nope',
        completedDate: '2026-01-01',
        completedMileage: 1500,
        recordedBy: 'owner',
      }),
    (err) => err.code === 'schedule_item_not_found'
  );

  assert.throws(
    () =>
      serviceRecordService.recordCompletedService({
        vehicleId: vehicle.id,
        scheduleItemId: realItem.id,
        completedDate: '2026-01-01',
        completedMileage: 1500,
        recordedBy: 'the vibes',
      }),
    (err) => err.code === 'invalid_recorded_by'
  );
});

test('historyForVehicle returns completed services sorted newest-first', () => {
  const { vehicle, scheduleItems } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_svc_test4',
    make: 'Honda',
    model: 'Civic',
    year: 2021,
    odometer: 5000,
  });
  const item = scheduleItems[0];

  serviceRecordService.recordCompletedService({
    vehicleId: vehicle.id,
    scheduleItemId: item.id,
    completedDate: '2025-06-01',
    completedMileage: 5500,
    recordedBy: 'owner',
  });
  serviceRecordService.recordCompletedService({
    vehicleId: vehicle.id,
    scheduleItemId: item.id,
    completedDate: '2026-01-01',
    completedMileage: 6200,
    recordedBy: 'owner',
  });

  const history = serviceRecordService.historyForVehicle(vehicle.id);
  assert.equal(history.length, 2);
  assert.equal(history[0].completed_date, '2026-01-01');
  assert.equal(history[1].completed_date, '2025-06-01');
});
