# Input Assumptions & Booking Validation Rules (Recorded Before Edits)

**Project:** Swynex Technologies — Web Development Internship (Curriculum V2 / Task 02: Implement booking form)  
**Preceding Baseline:** `HARSH6061/SWYNEX-Build-responsive-pages` (Task 01)  
**Source Files Reviewed:** `input/practice-data.csv`, `input/data-dictionary.csv`, `input/mock-input.json`, `input/validation-template.csv`

## 1. Nature of Data
- All 24 records (`SERVICE-0001` through `SERVICE-0024`) are **fictional / synthetic practice data** for a simulated service booking website.
- No real customer records, client accounts, emails, phone numbers, credentials, payments, or production systems are involved.

## 2. Field-Level Assumptions & Validation Constraints
Every booking submission validates the exact 5 documented fields from `input/data-dictionary.csv`:

1. **`service_id`** *(string, text primary key)*
   - Preserved strictly as text (`SERVICE-XXXX`), never cast to a number.
   - Required; cannot be empty or whitespace-only.
   - Must match pattern `^[A-Z]+-\d{4}$` (synthetic catalog format, e.g., `SERVICE-0001`; custom synthetic IDs such as `SYN-0001` are allowed in Schema-Only mode).
   - In **Catalog-Verified Mode (default)**, `service_id` must exist in the supplied 24-record baseline (`SERVICE-0001`–`SERVICE-0024`).

2. **`name`** *(string)*
   - Required; cannot be empty or whitespace-only.
   - Minimum 2 characters, maximum 80 characters.
   - Repeating names (`Sample A`, `Sample B`, `Sample C`) are valid because `service_id` uniquely identifies each record.
   - In **Catalog-Verified Mode**, must match the catalog record's `name` (case-sensitive after trim).

3. **`duration_min`** *(positive integer / number)*
   - Unit is **minutes** (`min`), per `input/data-dictionary.csv`.
   - Required; blank values are **never** silently replaced with `0`.
   - Must parse as a finite integer strictly greater than `0` (`>= 1`) and `<= 480` minutes (8-hour sanity bound for a single service booking).
   - In **Catalog-Verified Mode**, must equal the catalog record's `duration_min`.

4. **`price`** *(non-negative number)*
   - **Currency is NOT specified** in `data-dictionary.csv` or `practice-data.csv`. The UI never invents a currency symbol (`$`, `₹`, etc.); it explicitly labels values as `currency unspecified`.
   - Required; blank values are **never** silently replaced with `0`.
   - Must parse as a finite number `>= 0` (at most 2 decimal places allowed).
   - In **Catalog-Verified Mode**, must equal the catalog record's `price`.

5. **`available_slot`** *(24-hour time string)*
   - **Timezone is NOT specified** in the source files; the UI labels slots as `(24h, timezone unspecified)`.
   - Required; cannot be blank.
   - Must match strict 24-hour `HH:MM` format (`00:00` through `23:59`, regex `/^([01]\d|2[0-3]):([0-5]\d)$/`).
   - In **Catalog-Verified Mode**, must match the catalog record's `available_slot`.

6. **`confirm_synthetic`** *(boolean acknowledgment checkbox)*
   - Required before submitting the simulated booking so reviewers/users confirm no real client data or real booking is being created.

7. **Duplicate Booking Conflict Rule (Session Guard)**
   - Within the current browser session (in-memory only; no server or persistent storage), booking the exact same `service_id` + `available_slot` twice is rejected with an actionable conflict error explaining which reference already holds that slot.

## 3. Missing-Value & Actionable Error Policy
- **No silent defaults:** Blank or missing fields remain `null` internally and trigger explicit field-level errors—never coerced to `0`, `"Unknown"`, or guessed values.
- **Native browser tooltips disabled (`novalidate`):** All validation runs through `pages/booking-validator.js` so error messages are consistent, accessible, screen-reader announced (`role="alert"`, `aria-invalid="true"`, `aria-describedby`), and always tell the user **what went wrong** and **how to fix it**.
- **Focus management:** Submitting invalid input moves focus to the Error Summary panel, where each item is a clickable link jumping directly to the offending field.

## 4. Continuity from Task 01
- Carried forward Task 01's untouched `input/` dataset, WCAG 2.1 AA visual system (`pages/styles.css`), CSV/JSON parser (`pages/validator.js`), responsive catalog (`pages/index.html`, `pages/app.js`), and detail view (`pages/service.html`).
- Evolved Task 01's basic simulation checkbox on `service.html` into a full dedicated Task 02 booking form (`pages/booking.html`, `pages/booking-validator.js`, `pages/booking.js`) with cross-navigation across all pages.
