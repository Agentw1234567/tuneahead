'use strict';

const { Router } = require('../lib/miniHttp');
const { requireHousehold } = require('../middleware/accessControl');
const serviceRecordService = require('../services/serviceRecordService');
const vehicleScheduleService = require('../services/vehicleScheduleService');

const router = Router();

// POST /service-records — FR-08, FR-10
router.post('/', requireHousehold('record-service'), (req, res) => {
  const { vehicle_id, schedule_item_id, completed_date, completed_mileage, recorded_by } = req.body;

  const vehicle = vehicleScheduleService.getVehicle(vehicle_id);
  if (!vehicle || vehicle.household_id !== req.householdId) {
    return res.status(404).json({ error: 'vehicle_not_found' });
  }

  try {
    const record = serviceRecordService.recordCompletedService({
      vehicleId: vehicle_id,
      scheduleItemId: schedule_item_id,
      completedDate: completed_date,
      completedMileage: completed_mileage,
      recordedBy: recorded_by,
    });
    res.status(201).json(record);
  } catch (err) {
    if (
      ['schedule_item_not_found', 'invalid_recorded_by', 'vehicle_not_found'].includes(err.code)
    ) {
      return res.status(422).json({ error: err.code, message: err.message });
    }
    throw err;
  }
});

// GET /service-records/:vehicleId
router.get('/:vehicleId', requireHousehold('view-service-history'), (req, res) => {
  const vehicle = vehicleScheduleService.getVehicle(req.params.vehicleId);
  if (!vehicle || vehicle.household_id !== req.householdId) {
    return res.status(404).json({ error: 'vehicle_not_found' });
  }
  res.json(serviceRecordService.historyForVehicle(req.params.vehicleId));
});

module.exports = router;
