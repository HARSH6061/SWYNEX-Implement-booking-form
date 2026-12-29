/**
 * Swynex Task 01 Baseline Catalog Controller (updated for Task 02 booking form links)
 */
(function () {
  'use strict';

  const {
    EMBEDDED_FIXTURES,
    parseCsv,
    validateRecords,
    formatDuration,
    formatPrice,
    formatSlot,
    formatName
  } = window.SwynexServices;

  const state = {
    datasetKey: 't01',
    sourceLabel: 'input/mock-input.json',
    validation: null,
    viewMode: 'cards',
    search: '',
    nameFilter: 'all',
    slotFilter: 'all',
    sortBy: 'id-asc'
  };

  const els = {
    dataSourceLabel: document.getElementById('data-source-label'),
    kpiDisplayed: document.getElementById('kpi-displayed'),
    kpiValid: document.getElementById('kpi-valid'),
    kpiRejected: document.getElementById('kpi-rejected'),
    kpiDurationRange: document.getElementById('kpi-duration-range'),
    datasetSelect: document.getElementById('dataset-select'),
    customFileInput: document.getElementById('custom-file-input'),
    resetDatasetBtn: document.getElementById('reset-dataset-btn'),
    searchInput: document.getElementById('search-input'),
    nameFilter: document.getElementById('name-filter'),
    slotFilter: document.getElementById('slot-filter'),
    sortSelect: document.getElementById('sort-select'),
    clearFiltersBtn: document.getElementById('clear-filters-btn'),
    validationAlerts: document.getElementById('validation-alerts'),
    resultsStatus: document.getElementById('results-status'),
    viewCardsBtn: document.getElementById('view-cards-btn'),
    viewTableBtn: document.getElementById('view-table-btn'),
    cardsContainer: document.getElementById('cards-container'),
    tableContainer: document.getElementById('table-container'),
    emptyContainer: document.getElementById('empty-container')
  };

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderValueHtml(formatted) {
    if (formatted.isMissing) {
      return `<span class="missing-badge">Warning: ${escapeHtml(formatted.text)}</span>`;
    }
    return escapeHtml(formatted.text);
  }

  async function tryFetchDataset(url, fallbackRecords, sourceLabel) {
    try {
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        const response = await fetch(url, { cache: 'no-store' });
        if (response.ok) {
          const json = await response.json();
          return { records: json, sourceLabel };
        }
      }
    } catch (_) {
      // Safe fallback for local file:// viewing
    }
    return {
      records: fallbackRecords,
      sourceLabel: `${sourceLabel} (embedded fallback for local file:// viewing)`
    };
  }

  async function loadFixture(fixtureKey) {
    state.datasetKey = fixtureKey;
    const fixture = EMBEDDED_FIXTURES[fixtureKey] || EMBEDDED_FIXTURES.t01;

    const urlMap = {
      t01: '../input/mock-input.json'
    };

    const loaded = urlMap[fixtureKey]
      ? await tryFetchDataset(urlMap[fixtureKey], fixture.records, fixture.source)
      : { records: fixture.records, sourceLabel: `${fixture.source} (embedded baseline fixture)` };

    applyRawDataset(loaded.records, loaded.sourceLabel);
  }

  function applyRawDataset(rawRecords, sourceLabel) {
    state.sourceLabel = sourceLabel;
    state.validation = validateRecords(rawRecords);
    els.dataSourceLabel.textContent = `Source: ${sourceLabel}`;
    populateFilterOptions(state.validation.acceptedRecords);
    render();
  }

  function populateFilterOptions(records) {
    const names = Array.from(new Set(records.map((r) => r.name).filter((v) => v !== null))).sort();
    const slots = Array.from(new Set(records.map((r) => r.available_slot).filter((v) => v !== null))).sort();

    els.nameFilter.innerHTML = '<option value="all">All Names</option>' +
      names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');

    els.slotFilter.innerHTML = '<option value="all">All Slots</option>' +
      slots.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)} (24h)</option>`).join('');

    state.nameFilter = 'all';
    state.slotFilter = 'all';
  }

  function getFilteredAndSortedRecords() {
    if (!state.validation) return [];
    const query = state.search.trim().toLowerCase();

    const filtered = state.validation.acceptedRecords.filter((rec) => {
      if (state.nameFilter !== 'all' && rec.name !== state.nameFilter) return false;
      if (state.slotFilter !== 'all' && rec.available_slot !== state.slotFilter) return false;
      if (query !== '') {
        const idMatch = rec.service_id.toLowerCase().includes(query);
        const nameMatch = rec.name ? rec.name.toLowerCase().includes(query) : false;
        if (!idMatch && !nameMatch) return false;
      }
      return true;
    });

    const sorted = filtered.slice();
    sorted.sort((a, b) => {
      if (state.sortBy === 'id-asc') return a.service_id.localeCompare(b.service_id);
      if (state.sortBy === 'duration-asc') return (a.duration_min ?? Infinity) - (b.duration_min ?? Infinity);
      if (state.sortBy === 'duration-desc') return (b.duration_min ?? -1) - (a.duration_min ?? -1);
      if (state.sortBy === 'price-asc') return (a.price ?? Infinity) - (b.price ?? Infinity);
      if (state.sortBy === 'price-desc') return (b.price ?? -1) - (a.price ?? -1);
      return 0;
    });
    return sorted;
  }

  function renderValidationAlerts(validation) {
    const blocks = [];

    if (validation.errors.length > 0) {
      blocks.push(`
        <div class="alert-panel alert-panel--error" role="alert">
          <h2 class="alert-title">Error: ${validation.errors.length} constraint violation(s) detected — ${validation.rejectedCount} invalid record(s) rejected</h2>
          <ul class="alert-list">
            ${validation.errors.map((err) => `<li>${escapeHtml(err)}</li>`).join('')}
          </ul>
        </div>
      `);
    }

    if (validation.warnings.length > 0) {
      const panelClass = validation.status === 'empty' ? 'alert-panel--info' : 'alert-panel--warning';
      const prefix = validation.status === 'empty' ? 'Notice' : 'Warning';
      blocks.push(`
        <div class="alert-panel ${panelClass}" role="status">
          <h2 class="alert-title">${prefix}: Data integrity report (no silent defaults applied)</h2>
          <ul class="alert-list">
            ${validation.warnings.map((warn) => `<li>${escapeHtml(warn)}</li>`).join('')}
          </ul>
        </div>
      `);
    }

    els.validationAlerts.innerHTML = blocks.join('');
  }

  function renderKpis(displayedCount, validation) {
    const durations = validation.acceptedRecords
      .map((r) => r.duration_min)
      .filter((d) => typeof d === 'number');

    els.kpiDisplayed.textContent = String(displayedCount);
    els.kpiValid.textContent = String(validation.acceptedRecords.length);
    els.kpiRejected.textContent = String(validation.rejectedCount);
    els.kpiDurationRange.textContent = durations.length > 0
      ? `${Math.min(...durations)}–${Math.max(...durations)} min`
      : 'N/A';
  }

  function renderCards(records) {
    els.cardsContainer.innerHTML = records.map((rec) => {
      const hasMissing = rec.missingFields.length > 0;
      const nameFmt = formatName(rec.name);
      const durFmt = formatDuration(rec.duration_min);
      const priceFmt = formatPrice(rec.price);
      const slotFmt = formatSlot(rec.available_slot);
      const detailUrl = `service.html?id=${encodeURIComponent(rec.service_id)}&dataset=${encodeURIComponent(state.datasetKey)}`;
      const bookingUrl = `booking.html?id=${encodeURIComponent(rec.service_id)}`;

      return `
        <article class="service-card ${hasMissing ? 'service-card--has-missing' : ''}">
          <div>
            <div class="service-card__header">
              <span class="service-id">${escapeHtml(rec.service_id)}</span>
              <span class="slot-pill">${renderValueHtml(slotFmt)}</span>
            </div>
            <h3 class="service-name">${renderValueHtml(nameFmt)}</h3>
          </div>

          <dl class="service-meta">
            <dt>Duration</dt>
            <dd>${renderValueHtml(durFmt)}</dd>
            <dt>Price</dt>
            <dd>${renderValueHtml(priceFmt)}</dd>
            <dt>Data Status</dt>
            <dd>${hasMissing ? 'Incomplete (missing field flagged)' : 'Valid synthetic record'}</dd>
          </dl>

          <div class="service-card__footer">
            <a class="btn btn-primary" href="${bookingUrl}">
              Book ${escapeHtml(rec.service_id)}
            </a>
            <a class="btn" href="${detailUrl}">
              View Details
            </a>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderTable(records) {
    const rowsHtml = records.map((rec) => {
      const nameFmt = formatName(rec.name);
      const durFmt = formatDuration(rec.duration_min);
      const priceFmt = formatPrice(rec.price);
      const slotFmt = formatSlot(rec.available_slot);
      const bookingUrl = `booking.html?id=${encodeURIComponent(rec.service_id)}`;

      return `
        <tr>
          <th scope="row"><span class="service-id">${escapeHtml(rec.service_id)}</span></th>
          <td>${renderValueHtml(nameFmt)}</td>
          <td>${renderValueHtml(durFmt)}</td>
          <td>${renderValueHtml(priceFmt)}</td>
          <td>${renderValueHtml(slotFmt)}</td>
          <td><a class="btn btn-primary" href="${bookingUrl}">Book ${escapeHtml(rec.service_id)}</a></td>
        </tr>
      `;
    }).join('');

    els.tableContainer.innerHTML = `
      <table class="services-table">
        <caption>Synthetic Service Booking Schedule (${records.length} record(s) displayed)</caption>
        <thead>
          <tr>
            <th scope="col">Service ID</th>
            <th scope="col">Name</th>
            <th scope="col">Duration</th>
            <th scope="col">Price</th>
            <th scope="col">Available Slot</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  function render() {
    const validation = state.validation;
    if (!validation) return;

    renderValidationAlerts(validation);
    const records = getFilteredAndSortedRecords();
    renderKpis(records.length, validation);

    const totalAccepted = validation.acceptedRecords.length;
    els.resultsStatus.textContent = `Showing ${records.length} of ${totalAccepted} accepted synthetic service(s).`;

    if (records.length === 0) {
      els.cardsContainer.classList.add('hidden');
      els.tableContainer.classList.add('hidden');
      els.emptyContainer.classList.remove('hidden');

      const isSourceEmpty = totalAccepted === 0;
      els.emptyContainer.innerHTML = `
        <h2>${isSourceEmpty ? 'No services available' : 'No matching services found'}</h2>
        <p>${
          isSourceEmpty
            ? 'The loaded input contains 0 valid service records. No placeholder or fallback rows were invented.'
            : 'Try clearing or adjusting your search and filter criteria.'
        }</p>
      `;
      return;
    }

    els.emptyContainer.classList.add('hidden');

    if (state.viewMode === 'table') {
      els.cardsContainer.classList.add('hidden');
      els.tableContainer.classList.remove('hidden');
      renderTable(records);
    } else {
      els.tableContainer.classList.add('hidden');
      els.cardsContainer.classList.remove('hidden');
      renderCards(records);
    }
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    els.viewCardsBtn.setAttribute('aria-pressed', String(mode === 'cards'));
    els.viewTableBtn.setAttribute('aria-pressed', String(mode === 'table'));
    render();
  }

  function handleFileUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function () {
      const content = String(reader.result || '');
      try {
        const parsed = file.name.toLowerCase().endsWith('.csv')
          ? parseCsv(content)
          : JSON.parse(content);
        applyRawDataset(parsed, `Uploaded file: ${file.name}`);
      } catch (err) {
        state.validation = {
          status: 'invalid-structure',
          acceptedRecords: [],
          rejectedCount: 0,
          missingFieldRecordCount: 0,
          errors: [`Could not parse uploaded file "${file.name}": ${err.message}`],
          warnings: []
        };
        render();
      }
    };
    reader.readAsText(file);
  }

  function bindEvents() {
    els.datasetSelect.addEventListener('change', (e) => loadFixture(e.target.value));
    els.resetDatasetBtn.addEventListener('click', () => {
      els.datasetSelect.value = 't01';
      els.customFileInput.value = '';
      state.search = '';
      els.searchInput.value = '';
      loadFixture('t01');
    });
    els.customFileInput.addEventListener('change', handleFileUpload);
    els.searchInput.addEventListener('input', (e) => { state.search = e.target.value; render(); });
    els.nameFilter.addEventListener('change', (e) => { state.nameFilter = e.target.value; render(); });
    els.slotFilter.addEventListener('change', (e) => { state.slotFilter = e.target.value; render(); });
    els.sortSelect.addEventListener('change', (e) => { state.sortBy = e.target.value; render(); });
    els.clearFiltersBtn.addEventListener('click', () => {
      state.search = '';
      state.nameFilter = 'all';
      state.slotFilter = 'all';
      state.sortBy = 'id-asc';
      els.searchInput.value = '';
      els.nameFilter.value = 'all';
      els.slotFilter.value = 'all';
      els.sortSelect.value = 'id-asc';
      render();
    });
    els.viewCardsBtn.addEventListener('click', () => setViewMode('cards'));
    els.viewTableBtn.addEventListener('click', () => setViewMode('table'));
  }

  const params = new URLSearchParams(window.location.search);
  const initialMode = params.get('mode');
  const startKey = initialMode && EMBEDDED_FIXTURES[initialMode] ? initialMode : 't01';
  els.datasetSelect.value = startKey;

  bindEvents();
  loadFixture(startKey);
})();
