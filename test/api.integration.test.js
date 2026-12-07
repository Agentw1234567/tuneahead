'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isolateStore } = require('./helpers/testEnv');

isolateStore();

const app = require('../src/server');

let server;
let baseUrl;
const HH = 'hh_integration';

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
});

function call(path, options = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'x-household-id': HH, ...(options.headers || {}) },
  }).then(async (res) => ({ status: res.status, body: await res.json() }));
}

// Full register -> log mileage -> alerts -> ack -> service-record flow,
// exercised purely at the HTTP layer (as the real Dashboard uses it),
// matching the Section 7.4 interface contracts in the Solution Design.
test('end-to-end: register a vehicle, log mileage, see a prioritized alert, acknowledge it, then record service', async () => {
  // 1. Reject an unsupported make/model with a clear 422, not a silent success.
  const badRegister = await call('/vehicles', {
    method: 'POST',
    body: JSON.stringify({ make: 'Yugo', model: 'GV', year: 1985, odometer: 1000 }),
  });
  assert.equal(badRegister.status, 422);
  assert.equal(badRegister.body.error, 'schedule_not_found');

  // 2. Register a supported vehicle already close to its tire-rotation interval.
  const register = await call('/vehicles', {
    method: 'POST',
    body: JSON.stringify({ make: 'Honda', model: 'Civic', year: 2018, odometer: 7000 }),
  });
  assert.equal(register.status, 201);
  const vehicleId = register.body.vehicle.id;
  assert.equal(register.body.vehicle.current_odometer, 7000);
  assert.ok(register.body.scheduleItems.length > 0);

  // 3. Confirm it shows up in the household's vehicle list.
  const listVehicles = await call('/vehicles');
  assert.equal(listVehicles.status, 200);
  assert.ok(listVehicles.body.some((v) => v.id === vehicleId));

  // 4. Log mileage that pushes the tire rotation (due at 7000 + 7500 = 14500mi,
  // and "due soon" once within 750mi of that) into "due_soon".
  const logMileage = await call('/mileage-logs', {
    method: 'POST',
    body: JSON.stringify({ vehicle_id: vehicleId, odometer_reading: 13800 }),
  });
  assert.equal(logMileage.status, 201);
  assert.equal(logMileage.body.needs_manual_confirmation, false);

  // 5. The alert list reflects the new prediction, FR-06-prioritized.
  const alerts = await call('/alerts');
  assert.equal(alerts.status, 200);
  const tireAlert = alerts.body.find((a) => a.item_name === 'Tire rotation');
  assert.ok(tireAlert, 'expected a tire-rotation alert to be pending');
  assert.equal(tireAlert.urgency, 'due_soon');
  assert.ok(typeof tireAlert.explanation === 'string' && tireAlert.explanation.length > 0);

  // 6. A low-confidence OCR mileage reading is flagged, not silently trusted.
  const ocrLog = await call('/mileage-logs', {
    method: 'POST',
    body: JSON.stringify({
      vehicle_id: vehicleId,
      odometer_reading: 13900,
      source: 'ocr_simulated',
      ocr_confidence: 0.3,
    }),
  });
  assert.equal(ocrLog.status, 201);
  assert.equal(ocrLog.body.needs_manual_confirmation, true);

  const confirmed = await call(`/mileage-logs/${ocrLog.body.id}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ confirmed_reading: 13850 }),
  });
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.needs_manual_confirmation, false);

  // 7. Acknowledge the tire-rotation alert as "will schedule".
  const ack = await call(`/alerts/${tireAlert.id}/ack`, {
    method: 'POST',
    body: JSON.stringify({ status: 'will_schedule' }),
  });
  assert.equal(ack.status, 200);
  assert.equal(ack.body.status, 'will_schedule');

  const alertsAfterAck = await call('/alerts');
  assert.ok(!alertsAfterAck.body.some((a) => a.id === tireAlert.id), 'acknowledged alert must drop out of the pending list');

  // 8. Recording the completed service re-baselines the schedule and leaves no pending alert for it.
  const schedule = await call(`/vehicles/${vehicleId}/schedule`);
  const tireItem = schedule.body.find((s) => s.item_name === 'Tire rotation');

  const service = await call('/service-records', {
    method: 'POST',
    body: JSON.stringify({
      vehicle_id: vehicleId,
      schedule_item_id: tireItem.id,
      completed_date: new Date().toISOString().slice(0, 10),
      completed_mileage: 13850,
      recorded_by: 'owner',
    }),
  });
  assert.equal(service.status, 201);

  const alertsAfterService = await call('/alerts');
  assert.ok(!alertsAfterService.body.some((a) => a.item_name === 'Tire rotation'));
});

test('GET /healthz reports ok without requiring household context', async () => {
  const res = await fetch(`${baseUrl}/healthz`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
});
