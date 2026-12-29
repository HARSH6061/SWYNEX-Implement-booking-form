/**
 * Swynex Task 02 - Booking Form UI Controller
 * Connects pages/booking.html to pages/booking-validator.js with accessible inline errors,
 * clickable Error Summary alerts, focus management, catalog prefill, reproducible presets,
 * and in-session duplicate-slot conflict protection.
 */
(function () {
  'use strict';

  const {
    PRACTICE_RECORDS,
    validateRecords,
    formatDuration,
    formatPrice,
    formatSlot
  } = window.SwynexServices;

  const {
    BOOKING_FIELDS,
    BOOKING_PRESETS,
    validateBookingForm
  } = window.SwynexBookingValidator;

  const state = {
    catalog: PRACTICE_RECORDS.slice(),
    sourceLabel: 'input/mock-input.json (24 records)',
    mode: 'catalog',
    bookings: [],
    bookingSeq: 1,
    hasSubmitted: false,
    touched: new Set()
  };

  const els = {
    sourceLabel: document.getElementById('booking-source-label'),
    activeModeChip: document.getElementById('active-mode-chip'),
    catalogPicker: document.getElementById('catalog-picker'),
    serviceIdList: document.getElementById('service-id-list'),
    validationMode: document.getElementById('validation-mode'),
    form: document.getElementById('booking-form'),
    feedbackRegion: document.getElementById('form-feedback-region'),
    baselinePreview: document.getElementById('baseline-preview'),
    bookingsCountPill: document.getElementById('bookings-count-pill'),
    bookingsLogContainer: document.getElementById('bookings-log-container'),
    clearBookingsBtn: document.getElementById('clear-bookings-btn'),
    clearFormBtn: document.getElementById('clear-form-btn'),
    resetBookingBtn: document.getElementById('reset-booking-btn'),
    checklist: document.getElementById('validation-checklist'),
    fields: {
      service_id: document.getElementById('service_id'),
      name: document.getElementById('name'),
      duration_min: document.getElementById('duration_min'),
      price: document.getElementById('price'),
      available_slot: document.getElementById('available_slot'),
      confirm_synthetic: document.getElementById('confirm_synthetic')
    },
    errorEls: {
      service_id: document.getElementById('err-service_id'),
      name: document.getElementById('err-name'),
      duration_min: document.getElementById('err-duration_min'),
      price: document.getElementById('err-price'),
      available_slot: document.getElementById('err-available_slot'),
      confirm_synthetic: document.getElementById('err-confirm_synthetic')
    },
    groupEls: {
      service_id: document.getElementById('group-service_id'),
      name: document.getElementById('group-name'),
      duration_min: document.getElementById('group-duration_min'),
      price: document.getElementById('group-price'),
      available_slot: document.getElementById('group-available_slot'),
      confirm_synthetic: document.getElementById('group-confirm_synthetic')
    }
  };

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function loadCatalogBaseline() {
    try {
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const res = await fetch('../input/mock-input.json', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          const checked = validateRecords(json);
          state.catalog = checked.acceptedRecords;
          state.sourceLabel = `input/mock-input.json (${state.catalog.length} records)`;
        }
      } else {
        state.sourceLabel = `input/mock-input.json (${state.catalog.length} records, embedded fallback)`;
      }
    } catch (_) {
      state.sourceLabel = `input/mock-input.json (${state.catalog.length} records, embedded fallback)`;
    }

    els.sourceLabel.textContent = `Baseline: ${state.sourceLabel}`;
    populateCatalogSelectors();
  }

  function populateCatalogSelectors() {
    els.catalogPicker.innerHTML =
      '<option value="">— Select service to prefill —</option>' +
      state.catalog.map((rec) => (
        `<option value="${escapeHtml(rec.service_id)}">${escapeHtml(rec.service_id)} · ${escapeHtml(rec.name)} (${rec.duration_min}m, ${escapeHtml(rec.available_slot)})</option>`
      )).join('');

    els.serviceIdList.innerHTML = state.catalog
      .map((rec) => `<option value="${escapeHtml(rec.service_id)}">${escapeHtml(rec.name)} · ${rec.duration_min} min · ${escapeHtml(rec.available_slot)}</option>`)
      .join('');
  }

  function readFormInput() {
    return {
      service_id: els.fields.service_id.value,
      name: els.fields.name.value,
      duration_min: els.fields.duration_min.value,
      price: els.fields.price.value,
      available_slot: els.fields.available_slot.value,
      confirm_synthetic: els.fields.confirm_synthetic.checked
    };
  }

  function setMode(mode) {
    state.mode = mode === 'schema' ? 'schema' : 'catalog';
    els.validationMode.value = state.mode;
    els.activeModeChip.textContent = state.mode === 'catalog'
      ? 'Mode: Catalog-Verified'
      : 'Mode: Schema-Only (Synthetic)';
    els.activeModeChip.classList.toggle('mode-chip--schema', state.mode === 'schema');
  }

  function updateChecklist(fieldStatuses, revealAll) {
    BOOKING_FIELDS.forEach((field) => {
      const li = els.checklist.querySelector(`[data-check="${field}"]`);
      if (!li) return;
      const pill = li.querySelector('.status-pill');
      const show = revealAll || state.touched.has(field);
      const status = fieldStatuses[field] || 'idle';

      pill.className = 'status-pill';
      if (!show) {
        pill.classList.add('status-pill--idle');
        pill.textContent = 'Pending';
      } else if (status === 'valid') {
        pill.classList.add('status-pill--valid');
        pill.textContent = 'Valid';
      } else if (status === 'missing') {
        pill.classList.add('status-pill--missing');
        pill.textContent = 'Missing';
      } else {
        pill.classList.add('status-pill--error');
        pill.textContent = 'Error';
      }
    });
  }

  function updateBaselinePreview(result) {
    const rawId = els.fields.service_id.value.trim();
    const match = result.matchedService || state.catalog.find((r) => r.service_id === rawId) || null;

    if (!match) {
      els.baselinePreview.innerHTML = rawId
        ? `<p class="section-note">No baseline catalog record matches <code>${escapeHtml(rawId)}</code>. ${state.mode === 'schema' ? 'Schema-Only Mode allows custom synthetic IDs.' : 'Choose SERVICE-0001 to SERVICE-0024 or switch to Schema-Only Mode.'}</p>`
        : '<p class="section-note">Enter or select a valid <code>service_id</code> (e.g. <code>SERVICE-0001</code>) to compare your form inputs against the Task 01 baseline record.</p>';
      return;
    }

    const durText = formatDuration(match.duration_min).text;
    const priceText = formatPrice(match.price).text;
    const slotText = formatSlot(match.available_slot).text;

    els.baselinePreview.innerHTML = `
      <dl class="detail-list compact-detail">
        <dt>service_id</dt>
        <dd><span class="service-id">${escapeHtml(match.service_id)}</span></dd>
        <dt>name</dt>
        <dd>${escapeHtml(match.name)}</dd>
        <dt>duration_min</dt>
        <dd>${escapeHtml(durText)}</dd>
        <dt>price</dt>
        <dd>${escapeHtml(priceText)}</dd>
        <dt>available_slot</dt>
        <dd>${escapeHtml(slotText)}</dd>
      </dl>
      <button type="button" class="btn" id="apply-match-btn" style="margin-top: 0.75rem; width: 100%;">
        Use Exact Values for ${escapeHtml(match.service_id)}
      </button>
    `;

    const btn = document.getElementById('apply-match-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        prefillFromRecord(match);
        els.fields.confirm_synthetic.focus();
      });
    }
  }

  function renderFieldErrors(result, revealAll) {
    BOOKING_FIELDS.forEach((field) => {
      const inputEl = els.fields[field];
      const errEl = els.errorEls[field];
      const groupEl = els.groupEls[field];
      const show = revealAll || state.touched.has(field);
      const list = result.fieldErrors[field] || [];

      if (show && list.length > 0) {
        const first = list[0];
        inputEl.setAttribute('aria-invalid', 'true');
        groupEl.classList.add('form-field--error');
        groupEl.classList.remove('form-field--valid');
        errEl.classList.remove('hidden');
        errEl.innerHTML = `<strong>Error:</strong> ${escapeHtml(first.message)} <span class="fix-text">Fix: ${escapeHtml(first.fix)}</span>`;
      } else if (show && result.fieldStatuses[field] === 'valid') {
        inputEl.setAttribute('aria-invalid', 'false');
        groupEl.classList.remove('form-field--error');
        groupEl.classList.add('form-field--valid');
        errEl.classList.add('hidden');
        errEl.textContent = '';
      } else {
        inputEl.removeAttribute('aria-invalid');
        groupEl.classList.remove('form-field--error', 'form-field--valid');
        errEl.classList.add('hidden');
        errEl.textContent = '';
      }
    });
  }

  function renderErrorSummary(result, focusSummary) {
    const itemsHtml = result.errors.map((err) => `
      <li>
        <a href="#${escapeHtml(err.field)}" class="error-summary-link" data-target="${escapeHtml(err.field)}">
          <code>${escapeHtml(err.field)}</code>: ${escapeHtml(err.message)}
        </a>
        <span class="error-summary-fix">How to fix: ${escapeHtml(err.fix)}</span>
      </li>
    `).join('');

    els.feedbackRegion.innerHTML = `
      <div class="alert-panel alert-panel--error" id="error-summary" role="alert" tabindex="-1">
        <h2 class="alert-title">Error: Booking could not be submitted — ${result.errors.length} issue(s) need attention</h2>
        <p style="margin: 0 0 0.5rem;">Review and correct each item below. No missing values were silently replaced.</p>
        <ul class="alert-list error-summary-list">${itemsHtml}</ul>
      </div>
    `;

    const summaryEl = document.getElementById('error-summary');
    summaryEl.querySelectorAll('.error-summary-link').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = link.getAttribute('data-target');
        const targetEl = els.fields[targetId];
        if (targetEl) {
          targetEl.focus();
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    });

    if (focusSummary) {
      summaryEl.focus();
    }
  }

  function renderSuccessSummary(booking) {
    els.feedbackRegion.innerHTML = `
      <div class="alert-panel alert-panel--success" id="success-summary" role="status" tabindex="-1">
        <h2 class="alert-title">Confirmed (Simulated): Booking ${escapeHtml(booking.reference)} validated &amp; recorded</h2>
        <p style="margin: 0 0 0.5rem;">
          All 5 documented fields passed <strong>${escapeHtml(booking.mode === 'catalog' ? 'Catalog-Verified' : 'Schema-Only')}</strong> validation.
          No real booking, payment, or server record was created.
        </p>
        <dl class="detail-list compact-detail">
          <dt>Reference</dt>
          <dd><strong>${escapeHtml(booking.reference)}</strong></dd>
          <dt>service_id</dt>
          <dd><span class="service-id">${escapeHtml(booking.service_id)}</span></dd>
          <dt>name</dt>
          <dd>${escapeHtml(booking.name)}</dd>
          <dt>duration_min</dt>
          <dd>${escapeHtml(formatDuration(booking.duration_min).text)}</dd>
          <dt>price</dt>
          <dd>${escapeHtml(formatPrice(booking.price).text)}</dd>
          <dt>available_slot</dt>
          <dd>${escapeHtml(formatSlot(booking.available_slot).text)} (timezone unspecified)</dd>
        </dl>
      </div>
    `;
    const successEl = document.getElementById('success-summary');
    if (successEl) successEl.focus();
  }

  function renderBookingsLog() {
    els.bookingsCountPill.textContent = String(state.bookings.length);
    if (state.bookings.length === 0) {
      els.bookingsLogContainer.innerHTML = '<p class="empty-inline">No simulated bookings submitted yet in this session.</p>';
      els.clearBookingsBtn.classList.add('hidden');
      return;
    }

    const rowsHtml = state.bookings.map((b) => `
      <tr>
        <th scope="row"><code>${escapeHtml(b.reference)}</code></th>
        <td><span class="service-id">${escapeHtml(b.service_id)}</span></td>
        <td>${escapeHtml(b.available_slot)}</td>
        <td>${escapeHtml(String(b.duration_min))} min</td>
      </tr>
    `).join('');

    els.bookingsLogContainer.innerHTML = `
      <div class="table-scroll">
        <table class="services-table compact-table">
          <caption>Simulated Session Bookings (${state.bookings.length})</caption>
          <thead>
            <tr>
              <th scope="col">Ref</th>
              <th scope="col">Service</th>
              <th scope="col">Slot</th>
              <th scope="col">Duration</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
    els.clearBookingsBtn.classList.remove('hidden');
  }

  function runValidationPreview(revealAll) {
    const result = validateBookingForm(readFormInput(), {
      mode: state.mode,
      catalog: state.catalog,
      existingBookings: state.bookings
    });
    renderFieldErrors(result, revealAll);
    updateChecklist(result.fieldStatuses, revealAll);
    updateBaselinePreview(result);
    return result;
  }

  function prefillFromRecord(rec) {
    els.fields.service_id.value = rec.service_id;
    els.fields.name.value = rec.name;
    els.fields.duration_min.value = String(rec.duration_min);
    els.fields.price.value = String(rec.price);
    els.fields.available_slot.value = rec.available_slot;
    els.catalogPicker.value = rec.service_id;
    BOOKING_FIELDS.forEach((f) => {
      if (f !== 'confirm_synthetic') state.touched.add(f);
    });
    els.feedbackRegion.innerHTML = '';
    runValidationPreview(false);
  }

  function applyPreset(presetKey, autoSubmit) {
    const preset = BOOKING_PRESETS[presetKey];
    if (!preset) return;

    setMode(preset.mode);
    els.fields.service_id.value = preset.input.service_id;
    els.fields.name.value = preset.input.name;
    els.fields.duration_min.value = preset.input.duration_min;
    els.fields.price.value = preset.input.price;
    els.fields.available_slot.value = preset.input.available_slot;
    els.fields.confirm_synthetic.checked = Boolean(preset.input.confirm_synthetic);
    els.catalogPicker.value = state.catalog.some((r) => r.service_id === preset.input.service_id)
      ? preset.input.service_id
      : '';

    state.hasSubmitted = false;
    state.touched.clear();
    els.feedbackRegion.innerHTML = `
      <div class="alert-panel alert-panel--info" role="status">
        <h2 class="alert-title">Loaded Synthetic Preset: ${escapeHtml(preset.label)}</h2>
        <p style="margin: 0;">Source fixture: <code>${escapeHtml(preset.source)}</code>. Click <strong>Validate &amp; Submit Booking</strong> to verify behavior.</p>
      </div>
    `;
    runValidationPreview(false);

    if (autoSubmit) {
      handleSubmit();
    }
  }

  function clearForm() {
    els.form.reset();
    els.catalogPicker.value = '';
    state.hasSubmitted = false;
    state.touched.clear();
    els.feedbackRegion.innerHTML = '';
    runValidationPreview(false);
  }

  function handleSubmit() {
    state.hasSubmitted = true;
    BOOKING_FIELDS.forEach((f) => state.touched.add(f));
    const result = runValidationPreview(true);

    if (!result.valid) {
      renderErrorSummary(result, true);
      return;
    }

    const ref = `SIM-BOOK-${String(state.bookingSeq).padStart(3, '0')}`;
    state.bookingSeq += 1;

    const booking = {
      reference: ref,
      mode: result.mode,
      service_id: result.normalized.service_id,
      name: result.normalized.name,
      duration_min: result.normalized.duration_min,
      price: result.normalized.price,
      available_slot: result.normalized.available_slot
    };

    state.bookings.unshift(booking);
    renderBookingsLog();
    renderSuccessSummary(booking);
  }

  function bindEvents() {
    els.form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSubmit();
    });

    BOOKING_FIELDS.forEach((field) => {
      const inputEl = els.fields[field];
      const eventName = field === 'confirm_synthetic' ? 'change' : 'input';
      inputEl.addEventListener(eventName, () => {
        if (state.hasSubmitted || state.touched.has(field)) {
          runValidationPreview(state.hasSubmitted);
        } else {
          updateBaselinePreview({ matchedService: null });
        }
      });
      inputEl.addEventListener('blur', () => {
        if (inputEl.value !== '' || state.hasSubmitted || field === 'confirm_synthetic') {
          state.touched.add(field);
          runValidationPreview(state.hasSubmitted);
        }
      });
    });

    els.catalogPicker.addEventListener('change', (e) => {
      const id = e.target.value;
      const rec = state.catalog.find((r) => r.service_id === id);
      if (rec) {
        setMode('catalog');
        prefillFromRecord(rec);
      }
    });

    els.validationMode.addEventListener('change', (e) => {
      setMode(e.target.value);
      if (state.hasSubmitted || state.touched.size > 0) {
        runValidationPreview(state.hasSubmitted);
      }
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyPreset(btn.getAttribute('data-preset'), false);
      });
    });

    els.clearFormBtn.addEventListener('click', clearForm);
    els.resetBookingBtn.addEventListener('click', clearForm);

    els.clearBookingsBtn.addEventListener('click', () => {
      state.bookings = [];
      state.bookingSeq = 1;
      renderBookingsLog();
      els.feedbackRegion.innerHTML = `
        <div class="alert-panel alert-panel--info" role="status">
          <h2 class="alert-title">Cleared Simulated Bookings</h2>
          <p style="margin: 0;">In-session simulated bookings were reset. Previously booked slots are now available again.</p>
        </div>
      `;
      if (state.hasSubmitted) {
        runValidationPreview(true);
      }
    });
  }

  async function init() {
    bindEvents();
    await loadCatalogBaseline();

    const params = new URLSearchParams(window.location.search);
    const presetKey = params.get('case');
    const prefillId = (params.get('id') || '').trim();
    const shouldSubmit = params.get('submit') === '1';
    const shouldDuplicateTest = params.get('duplicate') === '1';

    if (presetKey && BOOKING_PRESETS[presetKey]) {
      applyPreset(presetKey, shouldSubmit);
      if (shouldDuplicateTest && shouldSubmit) {
        // Submit exact same valid booking a second time to demonstrate conflict protection
        handleSubmit();
      }
    } else if (prefillId) {
      const rec = state.catalog.find((r) => r.service_id === prefillId);
      if (rec) {
        prefillFromRecord(rec);
        els.feedbackRegion.innerHTML = `
          <div class="alert-panel alert-panel--info" role="status">
            <h2 class="alert-title">Prefilled from Service Catalog: ${escapeHtml(rec.service_id)}</h2>
            <p style="margin: 0;">Confirm the synthetic practice checkbox and click <strong>Validate &amp; Submit Booking</strong>.</p>
          </div>
        `;
      } else {
        els.fields.service_id.value = prefillId;
        state.touched.add('service_id');
        runValidationPreview(false);
      }
    } else {
      runValidationPreview(false);
    }
  }

  init();
})();
