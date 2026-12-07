'use strict';

const path = require('path');
const { createApp } = require('./lib/miniHttp');

const vehiclesRouter = require('./routes/vehicles');
const mileageRouter = require('./routes/mileage');
const alertsRouter = require('./routes/alerts');
const serviceRecordsRouter = require('./routes/serviceRecords');

const app = createApp();
const PORT = process.env.PORT || 3000;

app.serveStatic(path.join(__dirname, '..', 'public'));

app.use('/vehicles', vehiclesRouter);
app.use('/mileage-logs', mileageRouter);
app.use('/alerts', alertsRouter);
app.use('/service-records', serviceRecordsRouter);

app.get('/healthz', (req, res) => res.json({ status: 'ok' }));

// Centralized error handler — never leak stack traces to the client;
// this is a minimal but deliberate NFR-02-adjacent control.
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`TuneAhead prototype listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
