'use strict';

/**
 * Alert Service — FR-06, FR-07, FR-09.
 *
 * Prioritizes Predictions into one household-wide alert list and records
 * the owner's acknowledgment. Never computes a forecast itself — it only
 * reads what the Forecasting Engine produced (Section 7.6 control logic).
 */

const store = require('../data/store');
const vehicleScheduleService = require('./vehicleScheduleService');

const URGENCY_RANK = { overdue: 0, due_soon: 1, upcoming: 2 };
const SAFETY_RANK = { high: 0, medium: 1, low: 2 };

/**
 * Called by the Forecasting Engine after every recompute (FR-10). Creates
 * or updates one Alert per Prediction rather than duplicating alerts on
 * every recompute (FR-07's "suppress the duplicate alert" behavior) —
 * an existing *pending* alert for the same schedule_item_id is updated in
 * place; an alert the owner already acknowledged/dismissed is left alone
 * until its prediction's due point meaningfully changes (urgency tier
 * change), matching the Assignment 2 spec: "not re-alerted until its
 * recomputed due point."
 */
function refreshAlertsForVehicle(vehicleId, predictions) {
  const scheduleItems = vehicleScheduleService.getScheduleForVehicle(vehicleId);
  const itemById = new Map(scheduleItems.map((i) => [i.id, i]));

  for (const prediction of predictions) {
    const existing = store.find(
      'alerts',
      (a) => a.vehicle_id === vehicleId && a.schedule_item_id === prediction.schedule_item_id
    );

    const scheduleItem = itemById.get(prediction.schedule_item_id);

    if (!existing) {
      store.insert('alerts', {
        id: store.nextId('alert'),
        household_id: vehicleScheduleService.getVehicle(vehicleId).household_id,
        vehicle_id: vehicleId,
        schedule_item_id: prediction.schedule_item_id,
        prediction_id: prediction.id,
        urgency: prediction.urgency,
        safety_relevance: scheduleItem.safety_relevance,
        status: 'pending',
        dismiss_reason: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      continue;
    }

    if (existing.status === 'pending') {
      store.update('alerts', existing.id, {
        prediction_id: prediction.id,
        urgency: prediction.urgency,
        updated_at: new Date().toISOString(),
      });
    } else if (existing.urgency !== prediction.urgency) {
      // The due point materially changed since the owner's last decision
      // (e.g., deferred, then it became overdue) — re-open as pending so
      // it surfaces again, per FR-07.
      store.update('alerts', existing.id, {
        prediction_id: prediction.id,
        urgency: prediction.urgency,
        status: 'pending',
        dismiss_reason: null,
        updated_at: new Date().toISOString(),
      });
    }
  }
}

/**
 * FR-06: single, prioritized, cross-vehicle alert list for a household —
 * ranked by urgency first, then by safety relevance.
 */
function prioritizedAlertsForHousehold(householdId) {
  const alerts = store.filter(
    'alerts',
    (a) => a.household_id === householdId && a.status === 'pending'
  );

  const enriched = alerts.map((alert) => {
    const vehicle = vehicleScheduleService.getVehicle(alert.vehicle_id);
    const scheduleItem = store.find('scheduleItems', (s) => s.id === alert.schedule_item_id);
    const prediction = store.find('predictions', (p) => p.id === alert.prediction_id);

    return {
      ...alert,
      vehicle_label: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
      item_name: scheduleItem.item_name,
      due_mileage: prediction ? prediction.due_mileage : null,
      due_date: prediction ? prediction.due_date : null,
      confidence_level: prediction ? prediction.confidence_level : null,
      rate_deviation_flag: prediction ? prediction.rate_deviation_flag : false,
      explanation: prediction ? explainPrediction(prediction, scheduleItem) : null, // FR-09
    };
  });

  return enriched.sort((a, b) => {
    const urgencyDiff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
    if (urgencyDiff !== 0) return urgencyDiff;
    return SAFETY_RANK[a.safety_relevance] - SAFETY_RANK[b.safety_relevance];
  });
}

/** FR-09 / NFR-03: plain-language, source-traceable explanation. */
function explainPrediction(prediction, scheduleItem) {
  const { basis } = prediction;
  const rateText =
    basis.usage_rate_mi_per_day != null
      ? `${basis.usage_rate_mi_per_day.toFixed(1)} mi/day (computed from ${basis.mileage_log_entries_used} logged readings)`
      : 'not enough logged readings yet to compute a usage rate';

  const baselineText =
    basis.last_service_mileage != null
      ? `last serviced at ${basis.last_service_mileage.toLocaleString()} mi`
      : 'no prior completed service on record — projected from vehicle registration mileage';

  return (
    `${scheduleItem.item_name} is scheduled every ${scheduleItem.interval_miles.toLocaleString()} mi ` +
    `(or ${scheduleItem.interval_months} months). This vehicle was ${baselineText}, is currently at ` +
    `${basis.current_odometer.toLocaleString()} mi, and is being driven at approximately ${rateText}.`
  );
}

/** FR-07: owner acknowledgment — will_schedule / already_serviced / dismiss (with reason). */
function acknowledgeAlert(alertId, status, dismissReason) {
  const valid = ['will_schedule', 'already_serviced', 'dismiss'];
  if (!valid.includes(status)) {
    const err = new Error(`invalid_ack_status: must be one of ${valid.join(', ')}`);
    err.code = 'invalid_ack_status';
    throw err;
  }

  return store.update('alerts', alertId, {
    status,
    dismiss_reason: status === 'dismiss' ? dismissReason || null : null,
    updated_at: new Date().toISOString(),
  });
}

module.exports = { refreshAlertsForVehicle, prioritizedAlertsForHousehold, acknowledgeAlert, explainPrediction };
