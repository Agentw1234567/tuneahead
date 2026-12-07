'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isolateStore } = require('./helpers/testEnv');

isolateStore();

const app = require('../src/server');
const store = require('../src/data/store');

let server;
let baseUrl;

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
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
}

// --- NFR-01: household-scoped privacy — every request must be scoped. ---
test('NFR-01: a request with no x-household-id header is rejected with 401', async () => {
  const res = await call('/vehicles');
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error, 'missing_household_context');
});

test('NFR-01: a request whose body household_id disagrees with the header is rejected with 403, and nothing is created', async () => {
  const before = store.all('vehicles').length;

  const res = await call('/vehicles', {
    method: 'POST',
    headers: { 'x-household-id': 'hh_A' },
    body: JSON.stringify({
      household_id: 'hh_B', // deliberately mismatched
      make: 'Honda',
      model: 'Civic',
      year: 2020,
      odometer: 1000,
    }),
  });

  assert.equal(res.status, 403);
  const body = await res.json();
  assert.equal(body.error, 'household_mismatch');
  assert.equal(store.all('vehicles').length, before, 'no vehicle should have been created on a denied request');
});

test('NFR-01: one household cannot read a vehicle registered under another household', async () => {
  const registerRes = await call('/vehicles', {
    method: 'POST',
    headers: { 'x-household-id': 'hh_owner' },
    body: JSON.stringify({ make: 'Toyota', model: 'RAV4', year: 2021, odometer: 5000 }),
  });
  assert.equal(registerRes.status, 201);
  const { vehicle } = await registerRes.json();

  const crossRes = await call(`/vehicles/${vehicle.id}/schedule`, {
    headers: { 'x-household-id': 'hh_intruder' },
  });
  assert.equal(crossRes.status, 404, 'a vehicle must not be visible outside its own household');

  const ownRes = await call(`/vehicles/${vehicle.id}/schedule`, {
    headers: { 'x-household-id': 'hh_owner' },
  });
  assert.equal(ownRes.status, 200);
});

// --- NFR-04: every request, allowed or denied, writes exactly one audit entry. ---
test('NFR-04: both an allowed and a denied request each write exactly one audit log entry', async () => {
  const beforeCount = store.all('auditLog').length;

  await call('/vehicles', { headers: { 'x-household-id': 'hh_audit' } }); // allowed
  await call('/vehicles'); // denied — missing header

  const afterCount = store.all('auditLog').length;
  assert.equal(afterCount, beforeCount + 2);

  const entries = store.all('auditLog').slice(-2);
  assert.equal(entries[0].allowed, true);
  assert.equal(entries[1].allowed, false);
});
