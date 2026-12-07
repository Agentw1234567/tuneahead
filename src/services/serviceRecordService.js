'use strict';

/**
 * Service Record Service — FR-08, FR-10.
 *
 * Records completed service (owner- or mechanic-reported) and triggers
 * the Forecasting Engine to recompute from the new baseline.
 */

const store = require('../data/store');
const vehicleScheduleService = require('./vehicleScheduleService');

function recordCompletedService({ vehicleId, scheduleItemId, completedDate, completedMileage, recordedBy }) {
  const vehicle = vehicleScheduleService.getVehicle(vehicleId);
  if (!vehicle) {
    const err = new Error(`vehicle_not_found: ${vehicleId}`);
    err.code = 'vehicle_not_found';
    throw err;
  }

  const scheduleItem = store.find(
    'scheduleItems',
    (s) => s.id === scheduleItemId && s.vehicle_id === vehicleId
  );
  if (!scheduleItem) {
    const err = new Error(`schedule_item_not_found: ${scheduleItemId} for vehicle ${vehicleId}`);
    err.code = 'schedule_item_not_found';
    throw err;
  }

  if (!['owner', 'mechanic'].includes(recordedBy)) {
    const err = new Error('invalid_recorded_by: must be "owner" or "mechanic"');
    err.code = 'invalid_recorded_by';
    throw err;
  }

  const record = store.insert('serviceRecords', {
    id: store.nextId('svc'),
    vehicle_id: vehicleId,
    schedule_item_id: scheduleItemId,
    completed_date: completedDate,
    completed_mileage: completedMileage,
    recorded_by: recordedBy,
    created_at: new Date().toISOString(),
  });

  // Keep the vehicle's odometer monotonic: a completed-service mileage
  // higher than the currently known odometer updates it (a mechanic may
  // report a reading the owner hadn't logged yet).
  if (completedMileage > vehicle.current_odometer) {
    vehicleScheduleService.updateOdometer(vehicleId, completedMileage);
  }

  // FR-10: recompute, now that this schedule item has a new baseline.
  const forecastingEngine = require('./forecastingEngine'); // avoid circular require at module load
  forecastingEngine.recomputeForVehicle(vehicleId);

  // Section 7.6: a completed service also resolves any pending alert for
  // that item — the owner no longer needs to act on it.
  const alertService = require('./alertService');
  const pendingAlert = store.find(
    'alerts',
    (a) => a.vehicle_id === vehicleId && a.schedule_item_id === scheduleItemId && a.status === 'pending'
  );
  if (pendingAlert) {
    alertService.acknowledgeAlert(pendingAlert.id, 'already_serviced', null);
  }

  return record;
}

function historyForVehicle(vehicleId) {
  return store
    .filter('serviceRecords', (r) => r.vehicle_id === vehicleId)
    .sort((a, b) => new Date(b.completed_date) - new Date(a.completed_date));
}

module.exports = { recordCompletedService, historyForVehicle };
