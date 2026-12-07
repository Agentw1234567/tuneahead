'use strict';

const { Router } = require('../lib/miniHttp');
const { requireHousehold } = require('../middleware/accessControl');
const alertService = require('../services/alertService');

const router = Router();

// GET /alerts — FR-06: prioritized, cross-vehicle alert list
router.get('/', requireHousehold('view-alerts'), (req, res) => {
  res.json(alertService.prioritizedAlertsForHousehold(req.householdId));
});

// POST /alerts/:id/ack — FR-07
router.post('/:id/ack', requireHousehold('ack-alert'), (req, res) => {
  const { status, reason } = req.body;
  try {
    const updated = alertService.acknowledgeAlert(req.params.id, status, reason);
    if (!updated) return res.status(404).json({ error: 'alert_not_found' });
    res.json(updated);
  } catch (err) {
    if (err.code === 'invalid_ack_status') {
      return res.status(400).json({ error: err.code, message: err.message });
    }
    throw err;
  }
});

module.exports = router;
