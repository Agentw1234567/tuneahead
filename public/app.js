'use strict';

// TuneAhead Dashboard — thin client over the Application-layer API.
// This file owns no business logic: it only calls the API and renders
// what comes back (Section 6: Presentation layer responsibility boundary).

let householdId = document.getElementById('householdInput').value.trim();
let vehicles = [];
let catalog = [];

function api(path, options = {}) {
  return fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-household-id': householdId,
      ...(options.headers || {}),
    },
  }).then(async (res) => {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.message || body.error || `HTTP ${res.status}`);
    return body;
  });
}

async function refreshAll() {
  await loadVehicles();
  await loadAlerts();
  populateMileageVehicleSelect();
  populateServiceVehicleSelect();
}

// --- Vehicles ---------------------------------------------------------

async function loadVehicles() {
  vehicles = await api('/vehicles');
  const list = document.getElementById('vehiclesList');
  list.innerHTML = '';
  if (vehicles.length === 0) {
    list.innerHTML = '<p class="muted">No vehicles registered for this household yet.</p>';
    return;
  }
  for (const v of vehicles) {
    const card = document.createElement('div');
    card.className = 'vehicle-card';
    card.innerHTML = `
      <div class="v-name">${v.year} ${v.make} ${v.model}</div>
      <div class="v-meta">${v.current_odometer.toLocaleString()} mi · id: ${v.id}</div>
    `;
    list.appendChild(card);
  }
}

async function loadCatalog() {
  catalog = await api('/vehicles/catalog');
  const select = document.getElementById('vehicleCatalog');
  select.innerHTML = catalog.map((c) => `<option value="${c}">${c}</option>`).join('');
}

document.getElementById('vehicleForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const [make, ...modelParts] = document.getElementById('vehicleCatalog').value.split(' ');
  const model = modelParts.join(' ');
  const year = Number(document.getElementById('vehicleYear').value);
  const odometer = Number(document.getElementById('vehicleOdometer').value);
  const errEl = document.getElementById('vehicleFormError');
  errEl.textContent = '';
  try {
    await api('/vehicles', { method: 'POST', body: JSON.stringify({ make, model, year, odometer }) });
    await refreshAll();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

// --- Alerts -------------------------------------------------------------

async function loadAlerts() {
  const alerts = await api('/alerts');
  const list = document.getElementById('alertsList');
  list.innerHTML = '';
  if (alerts.length === 0) {
    list.innerHTML = '<p class="muted">No pending alerts. Register a vehicle and log some mileage to see predictions.</p>';
    return;
  }
  for (const a of alerts) {
    const card = document.createElement('div');
    card.className = `alert-card urgency-${a.urgency}`;
    const dueDateText = a.due_date ? new Date(a.due_date).toLocaleDateString() : 'unknown (not enough data yet)';
    card.innerHTML = `
      <div class="alert-main">
        <div class="alert-title">${a.vehicle_label} — ${a.item_name}</div>
        <div class="alert-meta">Due at ${a.due_mileage != null ? a.due_mileage.toLocaleString() + ' mi' : 'unknown'} · est. ${dueDateText}</div>
        <div class="alert-badges">
          <span class="badge urgency">${a.urgency.replace('_', ' ')}</span>
          ${a.confidence_level === 'low' ? '<span class="badge confidence-low">low confidence</span>' : ''}
          ${a.rate_deviation_flag ? '<span class="badge deviation">usage rate changed &gt;25%</span>' : ''}
        </div>
        <div class="alert-explanation">${a.explanation || ''}</div>
      </div>
      <div class="alert-actions">
        <button class="btn btn-small btn-primary" data-action="will_schedule">Will schedule</button>
        <button class="btn btn-small btn-secondary" data-action="already_serviced">Already serviced</button>
        <button class="btn btn-small btn-secondary" data-action="dismiss">Dismiss…</button>
      </div>
    `;
    card.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        let reason = null;
        if (btn.dataset.action === 'dismiss') {
          reason = prompt('Reason for dismissing this alert?') || 'no reason given';
        }
        await api(`/alerts/${a.id}/ack`, {
          method: 'POST',
          body: JSON.stringify({ status: btn.dataset.action, reason }),
        });
        await loadAlerts();
      });
    });
    list.appendChild(card);
  }
}

// --- Mileage logging ------------------------------------------------------

function populateMileageVehicleSelect() {
  const select = document.getElementById('mileageVehicle');
  select.innerHTML = vehicles
    .map((v) => `<option value="${v.id}">${v.year} ${v.make} ${v.model}</option>`)
    .join('');
}

document.getElementById('mileageIsPhoto').addEventListener('change', (e) => {
  document.getElementById('ocrConfidenceRow').classList.toggle('hidden', !e.target.checked);
});

document.getElementById('mileageForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const vehicle_id = document.getElementById('mileageVehicle').value;
  const odometer_reading = Number(document.getElementById('mileageReading').value);
  const isPhoto = document.getElementById('mileageIsPhoto').checked;
  const ocr_confidence = isPhoto ? Number(document.getElementById('ocrConfidence').value) : null;
  const errEl = document.getElementById('mileageFormError');
  errEl.textContent = '';

  try {
    const entry = await api('/mileage-logs', {
      method: 'POST',
      body: JSON.stringify({
        vehicle_id,
        odometer_reading,
        source: isPhoto ? 'ocr_simulated' : 'manual',
        ocr_confidence,
      }),
    });

    if (entry.needs_manual_confirmation) {
      renderNeedsConfirmation(entry);
    } else {
      document.getElementById('needsConfirmation').innerHTML = '';
    }

    await refreshAll();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

function renderNeedsConfirmation(entry) {
  const container = document.getElementById('needsConfirmation');
  container.innerHTML = `
    <div class="confirm-card">
      <strong>Low-confidence OCR reading</strong>
      <span>Reading ${entry.odometer_reading.toLocaleString()} mi was captured with confidence ${entry.ocr_confidence}. Confirm or correct it before it affects predictions (FR-03).</span>
      <div style="display:flex; gap:8px; align-items:center;">
        <input type="number" id="confirmReading" value="${entry.odometer_reading}" style="width:120px" />
        <button class="btn btn-small btn-primary" id="confirmBtn">Confirm</button>
      </div>
    </div>
  `;
  document.getElementById('confirmBtn').addEventListener('click', async () => {
    const confirmed_reading = Number(document.getElementById('confirmReading').value);
    await api(`/mileage-logs/${entry.id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ confirmed_reading }),
    });
    container.innerHTML = '';
    await refreshAll();
  });
}

// --- Service records --------------------------------------------------

function populateServiceVehicleSelect() {
  const select = document.getElementById('serviceVehicle');
  select.innerHTML = vehicles
    .map((v) => `<option value="${v.id}">${v.year} ${v.make} ${v.model}</option>`)
    .join('');
  if (vehicles.length) populateServiceItemSelect(vehicles[0].id);
}

document.getElementById('serviceVehicle').addEventListener('change', (e) => {
  populateServiceItemSelect(e.target.value);
});

async function populateServiceItemSelect(vehicleId) {
  if (!vehicleId) return;
  const schedule = await api(`/vehicles/${vehicleId}/schedule`);
  const select = document.getElementById('serviceItem');
  select.innerHTML = schedule.map((s) => `<option value="${s.id}">${s.item_name}</option>`).join('');
}

document.getElementById('serviceForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const vehicle_id = document.getElementById('serviceVehicle').value;
  const schedule_item_id = document.getElementById('serviceItem').value;
  const completed_date = document.getElementById('serviceDate').value;
  const completed_mileage = Number(document.getElementById('serviceMileage').value);
  const recorded_by = document.getElementById('serviceRecordedBy').value;
  const errEl = document.getElementById('serviceFormError');
  errEl.textContent = '';

  try {
    await api('/service-records', {
      method: 'POST',
      body: JSON.stringify({ vehicle_id, schedule_item_id, completed_date, completed_mileage, recorded_by }),
    });
    await refreshAll();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

// --- Household switcher -------------------------------------------------

document.getElementById('loadHouseholdBtn').addEventListener('click', async () => {
  householdId = document.getElementById('householdInput').value.trim();
  await refreshAll();
});

// --- Init ----------------------------------------------------------------

(async function init() {
  await loadCatalog();
  await refreshAll();
})();
