/**
 * Reproducible Automated Validation Suite — Swynex Task 02 (Zero External Dependencies)
 * Run with: node tests/validate.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(import.meta.dirname, '..');
const baseline = require(path.join(rootDir, 'pages', 'validator.js'));
const booking = require(path.join(rootDir, 'pages', 'booking-validator.js'));

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(rootDir, relPath), 'utf8'));
}

function readText(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

const catalogRecords = readJson('input/mock-input.json');
const results = [];

function runTest(id, name, fn) {
  try {
    const detail = fn();
    results.push({ id, name, status: 'PASS', detail });
    console.log(`[PASS] ${id} - ${name}: ${detail}`);
  } catch (err) {
    results.push({ id, name, status: 'FAIL', detail: err.message });
    console.error(`[FAIL] ${id} - ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

// T01: Normal booking submission matching SERVICE-0001
runTest('T01', 'Normal booking input (T01-normal-booking.json)', () => {
  const fixture = readJson('working/test-cases/T01-normal-booking.json');
  const res = booking.validateBookingForm(fixture.input, {
    mode: fixture.mode,
    catalog: catalogRecords,
    existingBookings: []
  });

  assert.equal(res.valid, true, 'Expected T01 to be valid');
  assert.equal(res.errors.length, 0);
  assert.equal(res.normalized.service_id, 'SERVICE-0001');
  assert.equal(res.normalized.name, 'Sample A');
  assert.equal(res.normalized.duration_min, 84);
  assert.equal(res.normalized.price, 306);
  assert.equal(res.normalized.available_slot, '11:00');
  assert.equal(res.normalized.confirm_synthetic, true);
  assert.equal(res.matchedService.service_id, 'SERVICE-0001');

  return 'Valid booking accepted with 0 errors; all 5 fields match SERVICE-0001.';
});

// T02a: Empty booking submission
runTest('T02a', 'Empty booking submission (T02-empty-booking.json)', () => {
  const fixture = readJson('working/test-cases/T02-empty-booking.json');
  const res = booking.validateBookingForm(fixture.input, {
    mode: fixture.mode,
    catalog: catalogRecords,
    existingBookings: []
  });

  assert.equal(res.valid, false);
  assert.equal(res.errors.length, 6, 'All 5 fields + confirmation checkbox must fail');
  assert.equal(res.normalized.duration_min, null, 'Empty duration_min must stay null');
  assert.equal(res.normalized.price, null, 'Empty price must stay null');
  assert.equal(res.normalized.available_slot, null, 'Empty available_slot must stay null');
  assert.ok(res.errors.every((e) => e.fix && e.fix.length > 10), 'Every error must include an actionable fix');

  return 'Rejected empty submission with 6 actionable per-field errors and zero silent defaults.';
});

// T02b: Partial missing fields
runTest('T02b', 'Missing required fields (T02-missing-field-booking.json)', () => {
  const fixture = readJson('working/test-cases/T02-missing-field-booking.json');
  const res = booking.validateBookingForm(fixture.input, {
    mode: fixture.mode,
    catalog: catalogRecords,
    existingBookings: []
  });

  assert.equal(res.valid, false);
  assert.equal(res.fieldStatuses.service_id, 'valid');
  assert.equal(res.fieldStatuses.name, 'valid');
  assert.equal(res.fieldStatuses.duration_min, 'missing');
  assert.equal(res.fieldStatuses.price, 'missing');
  assert.equal(res.fieldStatuses.available_slot, 'missing');
  assert.equal(res.normalized.duration_min, null);
  assert.equal(res.normalized.price, null);
  assert.equal(res.normalized.available_slot, null);
  assert.match(res.fieldErrors.duration_min[0].fix, /16/, 'Actionable fix should cite catalog duration for SERVICE-0002');
  assert.match(res.fieldErrors.price[0].fix, /374/, 'Actionable fix should cite catalog price for SERVICE-0002');

  return 'Flagged duration_min, price, and available_slot as missing with catalog-specific fix hints.';
});

// T03: Constraint violations in Schema-Only mode
runTest('T03', 'Constraint violations (T03-constraint-violation-booking.json)', () => {
  const fixture = readJson('working/test-cases/T03-constraint-violation-booking.json');
  const res = booking.validateBookingForm(fixture.input, {
    mode: fixture.mode,
    catalog: catalogRecords,
    existingBookings: []
  });

  assert.equal(res.valid, false);
  assert.equal(res.errors.length, 5);
  assert.equal(res.fieldErrors.service_id[0].code, 'INVALID_SERVICE_ID_FORMAT');
  assert.equal(res.fieldErrors.name[0].code, 'INVALID_NAME_LENGTH');
  assert.equal(res.fieldErrors.duration_min[0].code, 'INVALID_DURATION_RANGE');
  assert.equal(res.fieldErrors.price[0].code, 'INVALID_PRICE_NEGATIVE');
  assert.equal(res.fieldErrors.available_slot[0].code, 'INVALID_SLOT_FORMAT');

  return 'Rejected all 5 constraint violations (bad ID, short name, -15 min, -75 price, 25:99 slot).';
});

// T04: Catalog parity mismatch against SERVICE-0001
runTest('T04', 'Catalog parity mismatch (T04-catalog-mismatch-booking.json)', () => {
  const fixture = readJson('working/test-cases/T04-catalog-mismatch-booking.json');
  const res = booking.validateBookingForm(fixture.input, {
    mode: fixture.mode,
    catalog: catalogRecords,
    existingBookings: []
  });

  assert.equal(res.valid, false);
  assert.equal(res.fieldStatuses.service_id, 'valid');
  assert.equal(res.fieldErrors.name[0].code, 'CATALOG_MISMATCH_NAME');
  assert.equal(res.fieldErrors.duration_min[0].code, 'CATALOG_MISMATCH_DURATION');
  assert.equal(res.fieldErrors.price[0].code, 'CATALOG_MISMATCH_PRICE');
  assert.equal(res.fieldErrors.available_slot[0].code, 'CATALOG_MISMATCH_SLOT');

  return 'Detected all 4 mismatched fields against SERVICE-0001 baseline record.';
});

// T06: Duplicate session slot conflict detection
runTest('T06', 'Duplicate booking slot conflict detection', () => {
  const fixture = readJson('working/test-cases/T01-normal-booking.json');
  const res = booking.validateBookingForm(fixture.input, {
    mode: 'catalog',
    catalog: catalogRecords,
    existingBookings: [
      {
        reference: 'SIM-BOOK-001',
        service_id: 'SERVICE-0001',
        available_slot: '11:00'
      }
    ]
  });

  assert.equal(res.valid, false);
  assert.equal(res.fieldErrors.available_slot[0].code, 'DUPLICATE_SLOT_CONFLICT');
  assert.match(res.fieldErrors.available_slot[0].message, /SIM-BOOK-001/);

  return 'Blocked double-booking of SERVICE-0001 at 11:00 citing existing reference SIM-BOOK-001.';
});

// T07: Baseline dataset integrity & Schema-Only synthetic record acceptance
runTest('T07', 'Baseline CSV/JSON parity (24 records) & custom synthetic schema-only acceptance', () => {
  const csvRecords = baseline.parseCsv(readText('input/practice-data.csv'));
  const working = readJson('working/services-working.json');

  assert.equal(csvRecords.length, 24);
  assert.deepEqual(csvRecords, catalogRecords, 'practice-data.csv must equal mock-input.json');
  assert.deepEqual(working.records, catalogRecords, 'services-working.json must equal mock-input.json');

  csvRecords.forEach((rec) => {
    const r = booking.validateBookingForm(
      { ...rec, confirm_synthetic: true },
      { mode: 'catalog', catalog: catalogRecords, existingBookings: [] }
    );
    assert.equal(r.valid, true, `Baseline record ${rec.service_id} must pass booking validation`);
  });

  // Also ensure a valid custom synthetic record passes in Schema-Only mode and fails in Catalog mode
  const customInput = {
    service_id: 'SYN-0099',
    name: 'Synthetic Demo',
    duration_min: '45',
    price: '0',
    available_slot: '08:30',
    confirm_synthetic: true
  };
  assert.equal(
    booking.validateBookingForm(customInput, { mode: 'catalog', catalog: catalogRecords }).valid,
    false,
    'Custom ID must fail Catalog-Verified mode'
  );
  assert.equal(
    booking.validateBookingForm(customInput, { mode: 'schema', catalog: catalogRecords }).valid,
    true,
    'Custom ID must pass Schema-Only mode (including free price 0)'
  );

  // Check extra edge cases: non-numeric duration, decimal duration, currency symbol in price, 1-digit hour slot
  const edge = booking.validateBookingForm(
    {
      service_id: 'SYN-0100',
      name: 'Edge Case',
      duration_min: '45 min',
      price: '$306',
      available_slot: '9:00',
      confirm_synthetic: true
    },
    { mode: 'schema', catalog: catalogRecords }
  );
  assert.equal(edge.valid, false);
  assert.equal(edge.fieldErrors.duration_min[0].code, 'NON_NUMERIC_DURATION');
  assert.equal(edge.fieldErrors.price[0].code, 'NON_NUMERIC_PRICE');
  assert.equal(edge.fieldErrors.available_slot[0].code, 'INVALID_SLOT_FORMAT');

  return '24/24 baseline records passed parity & booking validation; Schema-Only & edge cases passed.';
});

console.log(`\nSummary: ${results.filter((r) => r.status === 'PASS').length}/${results.length} automated validation suites passed.`);
