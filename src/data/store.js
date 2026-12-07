'use strict';

/**
 * Information Layer — single JSON-file-backed store.
 *
 * Per the Assignment 2 Solution Architecture (Section 6), the prototype uses
 * one relational-shaped data store rather than a specialized database, since
 * the Final Project is deliberately bounded (one household, two vehicles).
 * A real deployment would swap this module for Postgres/SQLite without
 * touching any Application-layer service, because every service only calls
 * the functions exported here.
 *
 * Data persists to a JSON file (db.json) so that a server restart does not
 * lose seeded/demo data, while staying dependency-free and easy to inspect.
 *
 * `setDbPath` lets automated tests point this module at an isolated
 * temp file at call time (not just via an env var read once at module
 * load), which matters because Node's test runner can run multiple test
 * files inside the same process — a load-time-only override would let the
 * first file's `require()` win and leave every later file sharing its
 * state and racing on the same file.
 */

const fs = require('fs');
const path = require('path');

let currentDbPath = process.env.TUNEAHEAD_DB_PATH || path.join(__dirname, 'db.json');

function emptyState() {
  return {
    households: [],
    vehicles: [],
    scheduleItems: [],
    mileageLogEntries: [],
    predictions: [],
    alerts: [],
    serviceRecords: [],
    auditLog: [],
    _nextId: 1,
  };
}

function loadFromDisk() {
  try {
    const raw = fs.readFileSync(currentDbPath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return emptyState();
  }
}

let state = loadFromDisk();

function persist() {
  fs.writeFileSync(currentDbPath, JSON.stringify(state, null, 2));
}

function nextId(prefix) {
  const id = `${prefix}_${state._nextId}`;
  state._nextId += 1;
  return id;
}

function reset() {
  state = emptyState();
  persist();
}

/** Test-only hook: point the store at a different file and start empty. */
function setDbPath(newPath) {
  currentDbPath = newPath;
  state = emptyState();
  persist();
}

// --- Generic collection helpers -------------------------------------------

function insert(collection, record) {
  state[collection].push(record);
  persist();
  return record;
}

function all(collection) {
  return state[collection];
}

function find(collection, predicate) {
  return state[collection].find(predicate);
}

function filter(collection, predicate) {
  return state[collection].filter(predicate);
}

function update(collection, id, patch) {
  const idx = state[collection].findIndex((r) => r.id === id);
  if (idx === -1) return null;
  state[collection][idx] = { ...state[collection][idx], ...patch };
  persist();
  return state[collection][idx];
}

module.exports = {
  get DB_PATH() {
    return currentDbPath;
  },
  setDbPath,
  nextId,
  reset,
  insert,
  all,
  find,
  filter,
  update,
};
