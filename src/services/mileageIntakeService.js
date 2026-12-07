'use strict';

/**
 * Mileage Intake Service — FR-03.
 *
 * Accepts and normalizes odometer readings, whether manually typed or
 * (in this prototype) submitted through a simulated OCR path. A real photo
 * pipeline would call an external OCR/Vision API (Section 6 "External
 * Dependencies"); that call is out of scope for this bounded prototype, so
 * it is simulated here with an explicit, documented confidence stub rather
 * than silently pretending to run real OCR. This keeps FR-03's
 * "low-confidence reads are flagged for manual confirmation" behavior
 * testable without a network dependency.
 */

const store = require('../data/store');
const vehicleScheduleService = require('./vehicleScheduleService');
const forecastingEngine = require('./forecastingEngine');

/**
 * @param {string} vehicleId
 * @param {number} odometerReading
 * @param {'manual'|'ocr_simulated'} source
 * @param {number|null} ocrConfidence - 0..1, required when source is ocr_simulated
 * @param {string|null} timestamp - optional explicit ISO timestamp. Lets the
 *   seed script and tests construct a realistic mileage history spread over
 *   real calendar time; the Dashboard never sends this and always gets
 *   "now" (reflecting that a real odometer photo/entry is logged live).
 */
function logMileage({ vehicleId, odometerReading, source = 'manual', ocrConfidence = null, timestamp = null }) {
  const vehicle = vehicleScheduleService.getVehicle(vehicleId);
  if (!vehicle) {
    const err = new Error(`vehicle_not_found: ${vehicleId}`);
    err.code = 'vehicle_not_found';
    throw err;
  }

  if (typeof odometerReading !== 'number' || odometerReading < 0) {
    const err = new Error('invalid_odometer_reading: must be a non-negative number');
    err.code = 'invalid_odometer_reading';
    throw err;
  }

  const needsManualConfirmation =
    source === 'ocr_simulated' && (ocrConfidence === null || ocrConfidence < 0.85);

  const entry = store.insert('mileageLogEntries', {
    id: store.nextId('mile'),
    vehicle_id: vehicleId,
    odometer_reading: odometerReading,
    timestamp: timestamp || new Date().toISOString(),
    source,
    ocr_confidence: ocrConfidence,
    needs_manual_confirmation: needsManualConfirmation,
  });

  // Only advance the vehicle's current_odometer and trigger a recompute
  // once the reading is trusted (FR-03's low-confidence guard, Section 7.7).
  if (!needsManualConfirmation) {
    vehicleScheduleService.updateOdometer(vehicleId, odometerReading);
    forecastingEngine.recomputeForVehicle(vehicleId); // FR-10
  }

  return entry;
}

/** Owner confirms/corrects a low-confidence OCR reading (FR-03). */
function confirmMileage(entryId, confirmedReading) {
  const entry = store.find('mileageLogEntries', (e) => e.id === entryId);
  if (!entry) {
    const err = new Error(`mileage_entry_not_found: ${entryId}`);
    err.code = 'mileage_entry_not_found';
    throw err;
  }

  store.update('mileageLogEntries', entryId, {
    odometer_reading: confirmedReading,
    needs_manual_confirmation: false,
    confirmed_at: new Date().toISOString(),
  });

  vehicleScheduleService.updateOdometer(entry.vehicle_id, confirmedReading);
  forecastingEngine.recomputeForVehicle(entry.vehicle_id);

  return store.find('mileageLogEntries', (e) => e.id === entryId);
}

function historyForVehicle(vehicleId) {
  return store
    .filter('mileageLogEntries', (e) => e.vehicle_id === vehicleId)
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
}

module.exports = { logMileage, confirmMileage, historyForVehicle };
