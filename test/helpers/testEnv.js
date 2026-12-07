'use strict';

const os = require('os');
const path = require('path');
const crypto = require('crypto');
const store = require('../../src/data/store');

/**
 * Isolates this test file's data from every other test file and from the
 * dev-time demo database, by pointing the shared store module at a fresh
 * temp file. Call once at the top of each test file, before using any
 * service. See store.js's `setDbPath` doc comment for why this is a
 * call-time hook rather than an env-var-at-load-time one.
 */
function isolateStore() {
  const tempPath = path.join(
    os.tmpdir(),
    `tuneahead-test-${process.pid}-${crypto.randomBytes(4).toString('hex')}.json`
  );
  store.setDbPath(tempPath);
}

module.exports = { isolateStore };
