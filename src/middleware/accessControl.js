'use strict';

/**
 * Access Control and Audit — cross-cutting Application-layer component
 * (Section 6 / 7.2 of the Solution Architecture Report).
 *
 * Responsibilities:
 *  - Enforce that a request's household_id matches the resource it is
 *    acting on (NFR-01: household-scoped privacy).
 *  - Write exactly one AuditLogEntry per request, whether allowed or
 *    denied (supports NFR-03/NFR-04 traceability).
 *  - Never allow a request to reach a service handler if denied — this is
 *    what makes "retained human authority" and "no third-party data
 *    leakage" structural rather than just documented.
 *
 * For a bounded single-prototype demo there is no real user-identity
 * system (no login). Every request carries an `x-household-id` header
 * (set automatically by the Dashboard) standing in for an authenticated
 * session. This is called out explicitly in the README's Known
 * Limitations section — it is a deliberate, documented scope cut, not an
 * oversight.
 */

const store = require('../data/store');

function writeAudit(req, action, allowed, entityAffected) {
  store.insert('auditLog', {
    id: store.nextId('audit'),
    actor: req.headers['x-household-id'] || 'unknown',
    action,
    entity_affected: entityAffected || req.originalUrl,
    allowed,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Express middleware factory. `action` is a short label for the audit log
 * (e.g. "log-mileage", "ack-alert"). Household scoping is enforced whenever
 * the request carries a household_id in its body, params, or query that
 * disagrees with the x-household-id header.
 */
function requireHousehold(action) {
  return (req, res, next) => {
    const headerHousehold = req.headers['x-household-id'];

    if (!headerHousehold) {
      writeAudit(req, action, false);
      return res.status(401).json({
        error: 'missing_household_context',
        message: 'x-household-id header is required for this request.',
      });
    }

    const claimedHousehold =
      (req.body && req.body.household_id) ||
      (req.params && req.params.household_id) ||
      (req.query && req.query.household_id);

    if (claimedHousehold && claimedHousehold !== headerHousehold) {
      writeAudit(req, action, false, claimedHousehold);
      return res.status(403).json({
        error: 'household_mismatch',
        message:
          'The requested household_id does not match the authenticated household context.',
      });
    }

    writeAudit(req, action, true, claimedHousehold || headerHousehold);
    req.householdId = headerHousehold;
    next();
  };
}

module.exports = { requireHousehold, writeAudit };
