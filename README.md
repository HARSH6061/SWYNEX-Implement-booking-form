# Swynex Web Development Internship — Task 02: Implement Booking Form

> **Live Demo (GitHub Pages):** https://harsh6061.github.io/SWYNEX-Implement-booking-form/pages/booking.html  
> **Submission Checklist:** [`SUBMISSION-CHECKLIST.md`](SUBMISSION-CHECKLIST.md)  
> **Preceding Task Baseline:** [`HARSH6061/SWYNEX-Build-responsive-pages`](https://github.com/HARSH6061/SWYNEX-Build-responsive-pages) (Task 01)  
> **Synthetic Practice Data Notice:** This repository is a simulated service booking website project created for Swynex Technologies Curriculum V2 / Task 02. All 24 service records and all test fixtures are **fictional / synthetic**. No real clients, accounts, credentials, emails, payments, or production systems are used.

---

## 1. Project Purpose
Extend the Task 01 responsive service catalog baseline into a dedicated, **accessible, validated Service Booking Form** that:
- Uses the exact 5 documented fields (`service_id`, `name`, `duration_min`, `price`, `available_slot`) with units preserved explicitly and **zero silent defaults** on missing inputs.
- Validates every submission client-side (`novalidate` + custom validation engine) and displays **actionable errors** telling the user both *what went wrong* and *how to fix it*.
- Supports **Catalog-Verified Mode** (default, verifying parity with the 24 baseline records) and **Schema-Only Mode** (allowing custom synthetic service entries).
- Detects **in-session duplicate-slot conflicts** so the same `service_id` + `available_slot` cannot be double-booked.
- Documents inputs, assumptions, changes, reproducible steps, and observed validation evidence.

---

## 2. Repository Structure

```text
SWYNEX-Implement-booking-form/
├── .gitignore
├── index.html                                    # Redirects to pages/booking.html (Task 02 entry)
├── input/                                        # Untouched original files supplied by Swynex
│   ├── practice-data.csv                         # 24 fictional records, 5 fields (unmodified)
│   ├── data-dictionary.csv                       # Field definitions & units (unmodified)
│   ├── mock-input.json                           # JSON mirror of practice-data.csv (unmodified)
│   └── validation-template.csv                   # Original blank validation template (unmodified)
├── working/                                      # Assumptions, change log, working copy & synthetic test cases
│   ├── assumptions.md                            # Documented constraints, units & Task 01 -> Task 02 notes
│   ├── data-changes.md                           # Explicit changelog (0 changes to input/)
│   ├── services-working.json                     # Separate working copy with synthetic metadata wrapper
│   └── test-cases/
│       ├── T01-normal-booking.json               # Valid SERVICE-0001 booking
│       ├── T02-empty-booking.json                # All fields blank & unchecked
│       ├── T02-missing-field-booking.json        # Partial missing fields (no silent defaults)
│       ├── T03-constraint-violation-booking.json # Multiple constraint violations
│       └── T04-catalog-mismatch-booking.json     # Valid syntax, mismatched SERVICE-0001 values
├── pages/                                        # Zero-dependency deliverable web application
│   ├── booking.html                              # PRIMARY DELIVERABLE: Accessible booking form
│   ├── booking-validator.js                      # Shared validation engine (browser + Node UMD)
│   ├── booking.js                                # Form UI controller, presets, inline & summary errors
│   ├── index.html                                # Baseline Service Catalog (Task 01, links to booking)
│   ├── service.html                              # Baseline Service Detail (Task 01, links to booking)
│   ├── validator.js                              # Baseline CSV/JSON parser & schema validator
│   ├── app.js                                    # Baseline Catalog controller
│   └── styles.css                                # WCAG 2.1 AA high-contrast responsive stylesheet
├── tests/
│   ├── validate.mjs                              # Zero-dependency Node validation suite (7/7 suites)
│   └── verify-browser.mjs                        # Headless Edge CDP verifier & screenshot generator
├── validation/
│   ├── validation-template.csv                   # Completed validation table (T01–T06)
│   ├── verification-log.txt                      # Actual headless Edge verification log (8/8 checks)
│   └── screenshots/                              # Captured visual evidence
│       ├── T01-normal-booking.png
│       ├── T02a-empty-submission.png
│       ├── T02b-missing-fields.png
│       ├── T03-constraint-violations.png
│       ├── T04-catalog-mismatch.png
│       ├── T05-mobile-375px.png
│       ├── T05-tablet-768px.png
│       └── T06-duplicate-slot-conflict.png
└── README.md
```

---

## 3. Original-to-Output Workflow

```text
input/practice-data.csv + input/data-dictionary.csv (untouched, 24 records, 5 fields)
  └──► Task 01 Baseline (SWYNEX-Build-responsive-pages: catalog, styles, parser)
         └──► working/assumptions.md + working/services-working.json (rules documented first)
                └──► pages/booking-validator.js (field rules, catalog parity, conflict guard)
                       └──► pages/booking.html + pages/booking.js + pages/styles.css
                              └──► tests/validate.mjs (7/7 PASS) + tests/verify-browser.mjs (8/8 PASS)
                                     └──► validation/validation-template.csv + screenshots/
```

---

## 4. Field Schema & Validation Constraints
Full rules are documented in [`working/assumptions.md`](working/assumptions.md):

| Field | Type / Unit | Constraints | Missing-Value Behavior |
|---|---|---|---|
| `service_id` | Text key | Required; pattern `^[A-Z]+-\d{4}$`; must exist in baseline catalog in Catalog-Verified Mode | Explicit error; never guessed |
| `name` | Text label | Required; 2–80 characters; matches catalog `name` in Catalog-Verified Mode | Explicit error; never defaulted |
| `duration_min` | Minutes (`min`) | Required; whole integer `1`–`480`; matches catalog value in Catalog-Verified Mode | Stays `null`; never defaulted to `0` |
| `price` | Currency unspecified | Required; finite number `>= 0`, max 2 decimals, no currency symbol | Stays `null`; never defaulted to `0` |
| `available_slot` | 24h `HH:MM` (timezone unspecified) | Required; strict `00:00`–`23:59` with leading zero; no session double-booking | Explicit error; never guessed |
| `confirm_synthetic` | Checkbox | Must be checked before submission to confirm synthetic practice mode | Explicit error blocking submit |

---

## 5. Tools & Environment
- **Frontend:** Semantic HTML5, CSS3 (Grid/Flexbox, responsive media queries, `:focus-visible`, `prefers-reduced-motion`), Vanilla ES6 JavaScript (zero external packages or build steps).
- **Automated Unit/Schema Testing:** Node.js (`v24.22.1`) built-in `node:assert` (`tests/validate.mjs`).
- **Browser & Visual Verification:** Microsoft Edge Headless (`1280x900`, `768x1024`, `375x812`) via Chrome DevTools Protocol (`tests/verify-browser.mjs`).

---

## 6. How to Run & Reproduce

### Option A: Open Directly in Any Browser
Open `pages/booking.html` directly (falls back safely to the embedded 24-record baseline when `file://` blocks `fetch()`). Use the **Reproducible Validation Test Runner** buttons (`T01`, `T02a`, `T02b`, `T03`, `T04`) to load each synthetic case and submit.

### Option B: Run Local HTTP Server (Recommended)
From the repository root:
```bash
npx serve .
```
*(or `python -m http.server 8000`)*  
Then open `http://localhost:8000/pages/booking.html`.

URL query shortcuts for reproducible testing:
- `pages/booking.html?case=t01&submit=1` — Normal valid booking (`SERVICE-0001`)
- `pages/booking.html?case=t02_empty&submit=1` — Empty submission (6 errors)
- `pages/booking.html?case=t02_missing&submit=1` — Partial missing fields (3 errors)
- `pages/booking.html?case=t03_violation&submit=1` — Constraint violations (5 errors)
- `pages/booking.html?case=t04_mismatch&submit=1` — Catalog parity mismatch (4 errors)
- `pages/booking.html?case=t01&submit=1&duplicate=1` — Duplicate slot conflict guard

### Option C: Run Automated Validation Tests
```bash
node tests/validate.mjs
```
Expected result: `Summary: 7/7 automated validation suites passed.`

### Option D: Re-run Headless Browser Verification & Screenshots
Requires Microsoft Edge or Google Chrome installed locally:
```bash
node tests/verify-browser.mjs
```
Expected result: `Done: 8/8 browser verification scenarios passed with 0 errors.`

---

## 7. Validation Summary ([`validation/validation-template.csv`](validation/validation-template.csv))

| Test ID | Test Case | Result | Evidence |
|---|---|---|---|
| `T01` | Normal input (`SERVICE-0001` valid booking) | **PASS** | `validation/screenshots/T01-normal-booking.png` |
| `T02` | Missing or empty input (`T02a` empty, `T02b` blank fields) | **PASS** | `validation/screenshots/T02a-empty-submission.png`, `T02b-missing-fields.png` |
| `T03` | Constraint violation (`BAD_ID`, `X`, `-15`, `-75`, `25:99`) | **PASS** | `validation/screenshots/T03-constraint-violations.png` |
| `T04` | Catalog parity mismatch (`SERVICE-0001`) | **PASS** | `validation/screenshots/T04-catalog-mismatch.png` |
| `T05` | Responsive & accessible layout (`375px`, `768px`, `1280px`) | **PASS** | `validation/screenshots/T05-mobile-375px.png`, `T05-tablet-768px.png` |
| `T06` | Duplicate session slot conflict guard | **PASS** | `validation/screenshots/T06-duplicate-slot-conflict.png` |

---

## 8. Data Changes Made
See [`working/data-changes.md`](working/data-changes.md) for the complete log:
- **0 modifications** to all 4 original files inside `input/`.
- Created separate working copy `working/services-working.json` and 5 synthetic fixtures inside `working/test-cases/`.
- Extended Task 01 baseline with `pages/booking.html`, `pages/booking-validator.js`, `pages/booking.js`, and cross-navigation from `pages/index.html` and `pages/service.html`.

---

## 9. Assumptions & Limitations
1. **Unspecified Currency & Timezone:** Source files do not define currency for `price` or timezone for `available_slot`; neither is assumed or invented.
2. **Client-Side Simulation Only:** Validated bookings are stored in browser memory for the current session only (no backend database, authentication, or real payment processing).
3. **Limited Baseline Variety:** Supplied dataset contains 3 repeating names (`Sample A`, `Sample B`, `Sample C`) and 3 slots (`09:00`, `11:00`, `15:30`); Schema-Only Mode allows reviewers to test custom synthetic entries beyond the baseline.
4. **No Automated Screen-Reader Audio Test:** Semantic HTML, `role="alert"`, `aria-invalid`, `aria-describedby`, and focus management were verified structurally in DOM/CDP, not with NVDA/JAWS voice playback.
