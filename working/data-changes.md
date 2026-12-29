# Data & Baseline Changes Log

## Original Supplied Input Files (Untouched)
- **`input/practice-data.csv`:** **0 changes** (24 fictional records, 5 fields, 0 missing cells).
- **`input/data-dictionary.csv`:** **0 changes** (exact field names, examples, and meanings preserved).
- **`input/mock-input.json`:** **0 changes** (exact JSON mirror of `practice-data.csv`).
- **`input/validation-template.csv`:** **0 changes** (blank original template kept intact for traceability).

## Working Copy & Synthetic Test Fixtures
- **`working/services-working.json`:** Separate working copy wrapping `input/mock-input.json` with synthetic metadata (`dataset_label`, `task`, `preceding_task`, `source`, `record_count`). All 24 record values are identical to the original input.
- **`working/test-cases/*.json`:** Clearly labeled **synthetic test fixtures** created solely to test booking form validation paths because `practice-data.csv` contains only valid records:
  - `T01-normal-booking.json`: Valid booking matching `SERVICE-0001`.
  - `T02-empty-booking.json`: All 5 fields empty (`""`) and confirmation unchecked.
  - `T02-missing-field-booking.json`: Valid `service_id` (`SERVICE-0002`) and `name`, with `duration_min`, `price`, and `available_slot` intentionally blank to verify zero silent defaults.
  - `T03-constraint-violation-booking.json`: Violates documented format/range constraints (`service_id: "BAD_ID"`, `duration_min: "-15"`, `price: "-75"`, `available_slot: "25:99"`).
  - `T04-catalog-mismatch-booking.json`: Syntactically valid values that disagree with `SERVICE-0001` in the baseline catalog (tests catalog-parity validation).

## Changes Built on Top of Task 01 (`SWYNEX-Build-responsive-pages`)
- **Added `pages/booking-validator.js`:** Dedicated booking form validator implementing field-level constraints, catalog parity verification, actionable fix suggestions, and duplicate-slot conflict checks (shared between browser and Node tests).
- **Added `pages/booking.html` & `pages/booking.js`:** Accessible, responsive booking form with all 5 documented fields, quick catalog prefill, Catalog-Verified vs Schema-Only mode toggle, preset reproducible test runner, live checklist sidebar, inline + summary errors, and in-session simulated bookings table.
- **Updated `index.html`:** Redirects to `pages/booking.html` (Task 02 primary deliverable).
- **Updated `pages/index.html`, `pages/app.js`, `pages/service.html`:** Added primary nav links to `booking.html` and prefill links (`booking.html?id=SERVICE-XXXX`) from every service card, table row, and detail page.
- **Updated `pages/styles.css`:** Preserved Task 01 WCAG AA design tokens and appended responsive booking form, error summary, inline field error, checklist, and preset toolbar styles.
- **Added `tests/verify-browser.mjs` & expanded `tests/validate.mjs`:** Added automated Node assertions for `T01`–`T07` and reproducible headless Edge CDP verification & screenshot generation.
- **Completed `validation/validation-template.csv`:** Filled out from the original blank template using actual observed results and evidence paths.
