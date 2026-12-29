/**
 * Swynex Task 02 - Booking Form Validation Engine (Browser & Node UMD)
 * Validates the 5 documented fields (service_id, name, duration_min, price, available_slot)
 * plus synthetic acknowledgment and session duplicate-slot conflict checks.
 * Never silently replaces missing values with defaults; every error includes an actionable fix.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const base = require('./validator.js');
    module.exports = factory(base);
  } else {
    root.SwynexBookingValidator = factory(root.SwynexServices);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (base) {
  'use strict';

  const SERVICE_ID_REGEX = /^[A-Z]+-\d{4}$/;
  const SLOT_REGEX = (base && base.SLOT_REGEX) || /^([01]\d|2[0-3]):([0-5]\d)$/;
  const NUMBER_REGEX = /^-?\d+(\.\d+)?$/;
  const MAX_DECIMALS_REGEX = /^-?\d+(\.\d{1,2})?$/;
  const MIN_NAME_LEN = 2;
  const MAX_NAME_LEN = 80;
  const MAX_DURATION_MIN = 480;

  const BOOKING_FIELDS = [
    'service_id',
    'name',
    'duration_min',
    'price',
    'available_slot',
    'confirm_synthetic'
  ];

  const BOOKING_PRESETS = {
    t01: {
      label: 'T01 — Normal Input (SERVICE-0001)',
      source: 'working/test-cases/T01-normal-booking.json',
      mode: 'catalog',
      input: {
        service_id: 'SERVICE-0001',
        name: 'Sample A',
        duration_min: '84',
        price: '306',
        available_slot: '11:00',
        confirm_synthetic: true
      }
    },
    t02_empty: {
      label: 'T02a — Empty Submission',
      source: 'working/test-cases/T02-empty-booking.json',
      mode: 'catalog',
      input: {
        service_id: '',
        name: '',
        duration_min: '',
        price: '',
        available_slot: '',
        confirm_synthetic: false
      }
    },
    t02_missing: {
      label: 'T02b — Missing Fields (SERVICE-0002)',
      source: 'working/test-cases/T02-missing-field-booking.json',
      mode: 'catalog',
      input: {
        service_id: 'SERVICE-0002',
        name: 'Sample B',
        duration_min: '',
        price: '',
        available_slot: '',
        confirm_synthetic: true
      }
    },
    t03_violation: {
      label: 'T03 — Constraint Violations',
      source: 'working/test-cases/T03-constraint-violation-booking.json',
      mode: 'schema',
      input: {
        service_id: 'BAD_ID',
        name: 'X',
        duration_min: '-15',
        price: '-75',
        available_slot: '25:99',
        confirm_synthetic: true
      }
    },
    t04_mismatch: {
      label: 'T04 — Catalog Mismatch (SERVICE-0001)',
      source: 'working/test-cases/T04-catalog-mismatch-booking.json',
      mode: 'catalog',
      input: {
        service_id: 'SERVICE-0001',
        name: 'Sample C',
        duration_min: '60',
        price: '199',
        available_slot: '15:30',
        confirm_synthetic: true
      }
    }
  };

  function isBlank(value) {
    return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
  }

  function makeError(field, code, message, fix) {
    return { field, code, message, fix };
  }

  /**
   * Validates a booking form submission against documented constraints.
   *
   * @param {object} rawInput - { service_id, name, duration_min, price, available_slot, confirm_synthetic }
   * @param {object} options
   * @param {'catalog'|'schema'} [options.mode='catalog'] - Catalog-Verified or Schema-Only mode
   * @param {Array<object>} [options.catalog=[]] - Loaded valid baseline catalog records
   * @param {Array<object>} [options.existingBookings=[]] - In-session simulated bookings for conflict detection
   * @returns {object} { valid, mode, errors, fieldErrors, fieldStatuses, normalized, matchedService, conflictBooking }
   */
  function validateBookingForm(rawInput, options) {
    const opts = options || {};
    const mode = opts.mode === 'schema' ? 'schema' : 'catalog';
    const catalog = Array.isArray(opts.catalog) ? opts.catalog : (base ? base.PRACTICE_RECORDS : []);
    const existingBookings = Array.isArray(opts.existingBookings) ? opts.existingBookings : [];
    const input = rawInput || {};

    const errors = [];
    const fieldErrors = {};
    const fieldStatuses = {};

    function addError(field, code, message, fix) {
      const err = makeError(field, code, message, fix);
      errors.push(err);
      if (!fieldErrors[field]) {
        fieldErrors[field] = [];
      }
      fieldErrors[field].push(err);
      fieldStatuses[field] = code.startsWith('MISSING') ? 'missing' : 'error';
    }

    // 1. service_id (required text key)
    let normalizedServiceId = null;
    let matchedService = null;
    if (isBlank(input.service_id)) {
      addError(
        'service_id',
        'MISSING_SERVICE_ID',
        'service_id is required and cannot be blank.',
        'Enter or select a valid synthetic text ID such as SERVICE-0001.'
      );
    } else {
      const sid = String(input.service_id).trim();
      if (!SERVICE_ID_REGEX.test(sid)) {
        addError(
          'service_id',
          'INVALID_SERVICE_ID_FORMAT',
          `service_id "${sid}" does not match the required pattern.`,
          'Use uppercase letters, a hyphen, and exactly 4 digits (e.g. SERVICE-0001 or SYN-0001).'
        );
      } else {
        normalizedServiceId = sid;
        matchedService = catalog.find((r) => r.service_id === sid) || null;
        if (mode === 'catalog' && !matchedService) {
          addError(
            'service_id',
            'UNKNOWN_SERVICE_ID',
            `service_id "${sid}" was not found in the loaded baseline catalog (${catalog.length} records).`,
            'Select an existing ID from SERVICE-0001 to SERVICE-0024, or switch to Schema-Only Mode to test a custom synthetic ID.'
          );
        } else {
          fieldStatuses.service_id = 'valid';
        }
      }
    }

    // 2. name (required string, 2..80 chars)
    let normalizedName = null;
    if (isBlank(input.name)) {
      addError(
        'name',
        'MISSING_NAME',
        'name is required and cannot be blank (no silent default is applied).',
        matchedService
          ? `Enter the catalog service name "${matchedService.name}".`
          : 'Enter a fictional service name (2–80 characters), such as Sample A.'
      );
    } else {
      const nameStr = String(input.name).trim();
      if (nameStr.length < MIN_NAME_LEN || nameStr.length > MAX_NAME_LEN) {
        addError(
          'name',
          'INVALID_NAME_LENGTH',
          `name "${nameStr}" must be between ${MIN_NAME_LEN} and ${MAX_NAME_LEN} characters.`,
          'Provide a concise synthetic service name such as Sample A, Sample B, or Sample C.'
        );
      } else if (mode === 'catalog' && matchedService && nameStr !== matchedService.name) {
        addError(
          'name',
          'CATALOG_MISMATCH_NAME',
          `name "${nameStr}" does not match ${matchedService.service_id} in the catalog (expected "${matchedService.name}").`,
          `Update name to "${matchedService.name}" or use "Prefill from Catalog".`
        );
      } else {
        normalizedName = nameStr;
        fieldStatuses.name = 'valid';
      }
    }

    // 3. duration_min (required integer > 0 and <= 480 minutes)
    let normalizedDuration = null;
    if (isBlank(input.duration_min)) {
      addError(
        'duration_min',
        'MISSING_DURATION',
        'duration_min is required (minutes) and was not silently defaulted to 0.',
        matchedService
          ? `Enter ${matchedService.duration_min} (in minutes) to match ${matchedService.service_id}.`
          : `Enter a whole number of minutes between 1 and ${MAX_DURATION_MIN} (e.g. 84).`
      );
    } else {
      const rawDur = String(input.duration_min).trim();
      if (!NUMBER_REGEX.test(rawDur)) {
        addError(
          'duration_min',
          'NON_NUMERIC_DURATION',
          `duration_min "${rawDur}" is not a valid number.`,
          'Enter digits only for minutes (e.g. 84), with no unit suffix like "min".'
        );
      } else {
        const durNum = Number(rawDur);
        if (!Number.isInteger(durNum)) {
          addError(
            'duration_min',
            'NON_INTEGER_DURATION',
            `duration_min "${rawDur}" must be a whole number of minutes.`,
            'Round to a whole positive integer such as 45 or 84.'
          );
        } else if (durNum <= 0) {
          addError(
            'duration_min',
            'INVALID_DURATION_RANGE',
            `duration_min "${durNum}" must be strictly greater than 0 minutes.`,
            `Enter a positive integer between 1 and ${MAX_DURATION_MIN} minutes.`
          );
        } else if (durNum > MAX_DURATION_MIN) {
          addError(
            'duration_min',
            'DURATION_EXCEEDS_MAX',
            `duration_min "${durNum}" exceeds the maximum allowed booking duration (${MAX_DURATION_MIN} min).`,
            `Enter a duration between 1 and ${MAX_DURATION_MIN} minutes.`
          );
        } else if (mode === 'catalog' && matchedService && durNum !== matchedService.duration_min) {
          addError(
            'duration_min',
            'CATALOG_MISMATCH_DURATION',
            `duration_min "${durNum} min" does not match ${matchedService.service_id} in the catalog (expected ${matchedService.duration_min} min).`,
            `Set duration_min to ${matchedService.duration_min} or switch to Schema-Only Mode.`
          );
        } else {
          normalizedDuration = durNum;
          fieldStatuses.duration_min = 'valid';
        }
      }
    }

    // 4. price (required number >= 0, max 2 decimals, currency unspecified)
    let normalizedPrice = null;
    if (isBlank(input.price)) {
      addError(
        'price',
        'MISSING_PRICE',
        'price is required (currency unspecified) and was not silently defaulted to 0.',
        matchedService
          ? `Enter ${matchedService.price} to match ${matchedService.service_id}.`
          : 'Enter a non-negative number (e.g. 306) without currency symbols.'
      );
    } else {
      const rawPrice = String(input.price).trim();
      if (!NUMBER_REGEX.test(rawPrice)) {
        addError(
          'price',
          'NON_NUMERIC_PRICE',
          `price "${rawPrice}" is not a valid numeric value.`,
          'Enter numbers only (e.g. 306 or 125.50) without currency symbols like "$" or "₹".'
        );
      } else {
        const priceNum = Number(rawPrice);
        if (!Number.isFinite(priceNum) || priceNum < 0) {
          addError(
            'price',
            'INVALID_PRICE_NEGATIVE',
            `price "${priceNum}" cannot be negative (must be >= 0).`,
            'Enter 0 or a positive numeric value such as 306.'
          );
        } else if (!MAX_DECIMALS_REGEX.test(rawPrice)) {
          addError(
            'price',
            'INVALID_PRICE_PRECISION',
            `price "${rawPrice}" has more than 2 decimal places.`,
            'Enter an integer or a number with at most 2 decimal places (e.g. 306 or 306.50).'
          );
        } else if (mode === 'catalog' && matchedService && priceNum !== matchedService.price) {
          addError(
            'price',
            'CATALOG_MISMATCH_PRICE',
            `price "${priceNum}" does not match ${matchedService.service_id} in the catalog (expected ${matchedService.price}, currency unspecified).`,
            `Set price to ${matchedService.price} or switch to Schema-Only Mode.`
          );
        } else {
          normalizedPrice = priceNum;
          fieldStatuses.price = 'valid';
        }
      }
    }

    // 5. available_slot (required strict 24-hour HH:MM, timezone unspecified)
    let normalizedSlot = null;
    if (isBlank(input.available_slot)) {
      addError(
        'available_slot',
        'MISSING_SLOT',
        'available_slot is required in 24-hour HH:MM format.',
        matchedService
          ? `Enter "${matchedService.available_slot}" to match ${matchedService.service_id}.`
          : 'Enter a valid 24-hour slot between 00:00 and 23:59 (e.g. 09:00, 11:00, or 15:30).'
      );
    } else {
      const slotStr = String(input.available_slot).trim();
      if (!SLOT_REGEX.test(slotStr)) {
        addError(
          'available_slot',
          'INVALID_SLOT_FORMAT',
          `available_slot "${slotStr}" is not a valid 24-hour time.`,
          'Use strict HH:MM format from 00:00 to 23:59 with a leading zero if needed (e.g. 09:00, not 9:00 or 25:99).'
        );
      } else if (mode === 'catalog' && matchedService && slotStr !== matchedService.available_slot) {
        addError(
          'available_slot',
          'CATALOG_MISMATCH_SLOT',
          `available_slot "${slotStr}" does not match ${matchedService.service_id} in the catalog (expected ${matchedService.available_slot}, timezone unspecified).`,
          `Set available_slot to "${matchedService.available_slot}" or switch to Schema-Only Mode.`
        );
      } else {
        normalizedSlot = slotStr;
        fieldStatuses.available_slot = 'valid';
      }
    }

    // 6. confirm_synthetic acknowledgment
    const confirmed = input.confirm_synthetic === true || input.confirm_synthetic === 'true';
    if (!confirmed) {
      addError(
        'confirm_synthetic',
        'MISSING_CONFIRMATION',
        'You must confirm this is a simulated booking using synthetic data only.',
        'Check the acknowledgment checkbox before submitting the form.'
      );
    } else {
      fieldStatuses.confirm_synthetic = 'valid';
    }

    // 7. Duplicate slot conflict check (only if service_id and available_slot are valid)
    let conflictBooking = null;
    if (normalizedServiceId && normalizedSlot) {
      conflictBooking = existingBookings.find(
        (b) => b.service_id === normalizedServiceId && b.available_slot === normalizedSlot
      ) || null;

      if (conflictBooking) {
        addError(
          'available_slot',
          'DUPLICATE_SLOT_CONFLICT',
          `${normalizedServiceId} at ${normalizedSlot} (24h) is already booked in this session (${conflictBooking.reference}).`,
          'Choose a different service/slot or click "Clear Simulated Bookings" to reset session bookings.'
        );
      }
    }

    return {
      valid: errors.length === 0,
      mode,
      errors,
      fieldErrors,
      fieldStatuses,
      normalized: {
        service_id: normalizedServiceId,
        name: normalizedName,
        duration_min: normalizedDuration,
        price: normalizedPrice,
        available_slot: normalizedSlot,
        confirm_synthetic: confirmed
      },
      matchedService,
      conflictBooking
    };
  }

  return {
    SERVICE_ID_REGEX,
    SLOT_REGEX,
    MIN_NAME_LEN,
    MAX_NAME_LEN,
    MAX_DURATION_MIN,
    BOOKING_FIELDS,
    BOOKING_PRESETS,
    validateBookingForm
  };
});
