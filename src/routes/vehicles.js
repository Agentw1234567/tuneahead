'use strict';

const { Router } = require('../lib/miniHttp');
const { requireHousehold } = require('../middleware/accessControl');
const vehicleScheduleService = require('../services/vehicleScheduleService');

const router = Router();

// POST /vehicles — FR-01, FR-02
router.post('/', requireHousehold('register-vehicle'), (req, res) => {
  const { make, model, year, odometer } = req.body;
  try {
    const result = vehicleScheduleService.registerVehicle({
      household_id: req.householdId,
      make,
      model,
      year,
      odometer,
    });
    res.status(201).json(result);
  } catch (err) {
    if (err.code === 'schedule_not_found') {
      return res.status(422).json({ error: err.code, message: err.message });
    }
    throw err;
  }
});

// GET /vehicles — list vehicles for the authenticated household
router.get('/', requireHousehold('list-vehicles'), (req, res) => {
  const vehicles = vehicleScheduleService.listVehiclesForHousehold(req.householdId);
  res.json(vehicles);
});

// GET /vehicles/catalog — supported makes/models (helper for the Dashboard form)
router.get('/catalog', (req, res) => {
  res.json(vehicleScheduleService.supportedCatalog());
});

// GET /vehicles/:id/schedule — a vehicle's manufacturer schedule
router.get('/:id/schedule', requireHousehold('view-schedule'), (req, res) => {
  const vehicle = vehicleScheduleService.getVehicle(req.params.id);
  if (!vehicle || vehicle.household_id !== req.householdId) {
    return res.status(404).json({ error: 'vehicle_not_found' });
  }
  res.json(vehicleScheduleService.getScheduleForVehicle(req.params.id));
});

module.exports = router;
