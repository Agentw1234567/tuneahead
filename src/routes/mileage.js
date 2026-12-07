'use strict';

const { Router } = require('../lib/miniHttp');
const { requireHousehold } = require('../middleware/accessControl');
const mileageIntakeService = require('../services/mileageIntakeService');
const vehicleScheduleService = require('../services/vehicleScheduleService');

const router = Router();

function assertOwnedVehicle(req, res, vehicleId) {
  const vehicle = vehicleScheduleService.getVehicle(vehicleId);
  if (!vehicle || vehicle.household_id !== req.householdId) {
    res.status(404).json({ error: 'vehicle_not_found' });
    return null;
  }
  return vehicle;
}

// POST /mileage-logs — FR-03
router.post('/', requireHousehold('log-mileage'), (req, res) => {
  const { vehicle_id, odometer_reading, source, ocr_confidence } = req.body;
  if (!assertOwnedVehicle(req, res, vehicle_id)) return;

  try {
    const entry = mileageIntakeService.logMileage({
      vehicleId: vehicle_id,
      odometerReading: odometer_reading,
      source: source || 'manual',
      ocrConfidence: ocr_confidence != null ? ocr_confidence : null,
    });
    res.status(201).json(entry);
  } catch (err) {
    if (err.code === 'invalid_odometer_reading') {
      return res.status(400).json({ error: err.code, message: err.message });
    }
    throw err;
  }
});

// POST /mileage-logs/:id/confirm — owner confirms a low-confidence OCR reading
router.post('/:id/confirm', requireHousehold('confirm-mileage'), (req, res) => {
  const { confirmed_reading } = req.body;
  try {
    const entry = mileageIntakeService.confirmMileage(req.params.id, confirmed_reading);
    res.json(entry);
  } catch (err) {
    if (err.code === 'mileage_entry_not_found') {
      return res.status(404).json({ error: err.code });
    }
    throw err;
  }
});

// GET /mileage-logs/:vehicleId — history for a vehicle
router.get('/:vehicleId', requireHousehold('view-mileage-history'), (req, res) => {
  if (!assertOwnedVehicle(req, res, req.params.vehicleId)) return;
  res.json(mileageIntakeService.historyForVehicle(req.params.vehicleId));
});

module.exports = router;
