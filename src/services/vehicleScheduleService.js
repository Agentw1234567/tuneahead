'use strict';

/**
 * Vehicle & Schedule Service — FR-01, FR-02.
 *
 * Owns vehicle profiles and each vehicle's manufacturer maintenance
 * schedule. This is the only component allowed to write to the `vehicles`
 * and `scheduleItems` collections (Section 7.2 ownership table).
 */

const store = require('../data/store');

// A small built-in catalog standing in for "retrieve the manufacturer
// schedule" (FR-02). In a non-prototype system this would call an external
// manufacturer-data provider; here it is a static, documented lookup table
// so the prototype has no network dependency and stays reproducible for
// grading. Intervals are drawn from commonly published manufacturer
// guidance (see README "Data provenance").
const SCHEDULE_CATALOG = {
  'Honda Civic': [
    { item_name: 'Engine oil & filter change', interval_miles: 7500, interval_months: 6, safety_relevance: 'medium' },
    { item_name: 'Tire rotation', interval_miles: 7500, interval_months: 6, safety_relevance: 'high' },
    { item_name: 'Air filter replacement', interval_miles: 15000, interval_months: 12, safety_relevance: 'low' },
    { item_name: 'Brake fluid replacement', interval_miles: 37500, interval_months: 36, safety_relevance: 'high' },
    { item_name: 'Transmission fluid service', interval_miles: 60000, interval_months: 60, safety_relevance: 'medium' },
  ],
  'Toyota RAV4': [
    { item_name: 'Engine oil & filter change', interval_miles: 10000, interval_months: 12, safety_relevance: 'medium' },
    { item_name: 'Tire rotation', interval_miles: 5000, interval_months: 6, safety_relevance: 'high' },
    { item_name: 'Cabin air filter replacement', interval_miles: 15000, interval_months: 12, safety_relevance: 'low' },
    { item_name: 'Brake inspection', interval_miles: 10000, interval_months: 12, safety_relevance: 'high' },
    { item_name: 'Coolant replacement', interval_miles: 100000, interval_months: 120, safety_relevance: 'medium' },
  ],
};

function registerVehicle({ household_id, make, model, year, odometer }) {
  const catalogKey = `${make} ${model}`;
  const catalogSchedule = SCHEDULE_CATALOG[catalogKey];

  if (!catalogSchedule) {
    // FR-02 validation / Section 7.7 exception handling: do not silently
    // create a vehicle with an empty, useless schedule.
    const err = new Error(
      `schedule_not_found: no manufacturer schedule on file for "${catalogKey}". ` +
        `Supported vehicles: ${Object.keys(SCHEDULE_CATALOG).join(', ')}`
    );
    err.code = 'schedule_not_found';
    throw err;
  }

  const vehicle = store.insert('vehicles', {
    id: store.nextId('veh'),
    household_id,
    make,
    model,
    year,
    current_odometer: odometer,
    // Kept separate from current_odometer (which changes over time) so the
    // Forecasting Engine has a stable baseline for schedule items that have
    // no completed ServiceRecord yet — see Section 7.5 note in
    // forecastingEngine.js.
    registration_odometer: odometer,
    created_at: new Date().toISOString(),
  });

  const scheduleItems = catalogSchedule.map((item) =>
    store.insert('scheduleItems', {
      id: store.nextId('sched'),
      vehicle_id: vehicle.id,
      ...item,
    })
  );

  return { vehicle, scheduleItems };
}

function getVehicle(vehicleId) {
  return store.find('vehicles', (v) => v.id === vehicleId);
}

function listVehiclesForHousehold(householdId) {
  return store.filter('vehicles', (v) => v.household_id === householdId);
}

function getScheduleForVehicle(vehicleId) {
  return store.filter('scheduleItems', (s) => s.vehicle_id === vehicleId);
}

function updateOdometer(vehicleId, odometer) {
  return store.update('vehicles', vehicleId, { current_odometer: odometer });
}

function supportedCatalog() {
  return Object.keys(SCHEDULE_CATALOG);
}

module.exports = {
  registerVehicle,
  getVehicle,
  listVehiclesForHousehold,
  getScheduleForVehicle,
  updateOdometer,
  supportedCatalog,
};
