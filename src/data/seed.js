'use strict';

/**
 * Seeds one demo household ("hh_demo") with two vehicles and a realistic
 * mileage/service history, so the dashboard and the prototype's validation
 * tests have something concrete to compute against.
 *
 * Deliberately demonstrates, in one run:
 *   - An overdue, high-safety alert (Civic tire rotation) — FR-05/FR-06
 *   - A completed service resolving its own pending alert — FR-07/FR-08
 *   - A subsequent usage-rate spike re-flagging predictions — NFR-06
 *   - A due-soon alert on a second vehicle with too little history to be
 *     "normal" confidence — FR-05/NFR-05
 *   - An owner dismissing a low-priority alert with a reason — FR-07
 *
 * Run with: npm run seed  (resets src/data/db.json first)
 */

const store = require('./store');
const vehicleScheduleService = require('../services/vehicleScheduleService');
const mileageIntakeService = require('../services/mileageIntakeService');
const serviceRecordService = require('../services/serviceRecordService');
const alertService = require('../services/alertService');

const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();

function seed() {
  store.reset();

  // --- Vehicle A: Honda Civic — established history, about to need service ---
  const { vehicle: civic } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_demo',
    make: 'Honda',
    model: 'Civic',
    year: 2018,
    odometer: 35000,
  });

  [
    [35000, 150],
    [36200, 120],
    [37650, 90],
    [39500, 60],
    [41800, 30],
    [43400, 2],
  ].forEach(([reading, daysAgo]) => {
    mileageIntakeService.logMileage({
      vehicleId: civic.id,
      odometerReading: reading,
      source: 'manual',
      timestamp: ago(daysAgo),
    });
  });

  // Owner completes the oil change right as it comes due — resolves that
  // item's pending alert automatically (Section 7.6) and resets its
  // baseline for the next prediction (FR-08/FR-10).
  serviceRecordService.recordCompletedService({
    vehicleId: civic.id,
    scheduleItemId: scheduleItemByName(civic.id, 'Engine oil & filter change').id,
    completedDate: ago(2),
    completedMileage: 43400,
    recordedBy: 'owner',
  });

  // A sudden long road trip spikes the usage rate well past the prior
  // ~57 mi/day baseline — triggers NFR-06's re-flagging on the next
  // recompute (this call).
  mileageIntakeService.logMileage({
    vehicleId: civic.id,
    odometerReading: 46400,
    source: 'manual',
    timestamp: ago(0),
  });

  // --- Vehicle B: Toyota RAV4 — brand new to the system, sparse history ---
  const { vehicle: rav4 } = vehicleScheduleService.registerVehicle({
    household_id: 'hh_demo',
    make: 'Toyota',
    model: 'RAV4',
    year: 2021,
    odometer: 12000,
  });

  [
    [15800, 15],
    [16600, 0],
  ].forEach(([reading, daysAgo]) => {
    mileageIntakeService.logMileage({
      vehicleId: rav4.id,
      odometerReading: reading,
      source: 'manual',
      timestamp: ago(daysAgo),
    });
  });

  // Owner dismisses the RAV4's far-future coolant alert — demonstrates
  // FR-07's dismiss-with-reason path.
  const coolantAlert = store.find(
    'alerts',
    (a) =>
      a.vehicle_id === rav4.id &&
      a.schedule_item_id === scheduleItemByName(rav4.id, 'Coolant replacement').id
  );
  if (coolantAlert) {
    alertService.acknowledgeAlert(coolantAlert.id, 'dismiss', 'Trading this vehicle in before this is ever due.');
  }

  console.log('Seeded household "hh_demo" with 2 vehicles:');
  console.log(`  - ${civic.year} ${civic.make} ${civic.model} (${civic.id})`);
  console.log(`  - ${rav4.year} ${rav4.make} ${rav4.model} (${rav4.id})`);
  console.log('\nCurrent alert list:');
  for (const a of alertService.prioritizedAlertsForHousehold('hh_demo')) {
    console.log(`  [${a.urgency}] ${a.vehicle_label} — ${a.item_name} (status: ${a.status})`);
  }
}

function scheduleItemByName(vehicleId, name) {
  return vehicleScheduleService
    .getScheduleForVehicle(vehicleId)
    .find((s) => s.item_name === name);
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
