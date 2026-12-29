# Submission Checklist — Swynex Task 02: Implement Booking Form

**Repository:** https://github.com/HARSH6061/SWYNEX-Implement-booking-form  
**Live Demo (GitHub Pages):** https://harsh6061.github.io/SWYNEX-Implement-booking-form/pages/booking.html  
**Preceding Baseline (Task 01):** https://github.com/HARSH6061/SWYNEX-Build-responsive-pages  

---

## Required Submission
- [x] **Booking form.** Delivered at [`pages/booking.html`](pages/booking.html) (root `index.html` redirects directly to it), backed by [`pages/booking-validator.js`](pages/booking-validator.js) and [`pages/booking.js`](pages/booking.js).
- [x] **Working files open successfully; input and output files are identifiable.** Verified via headless Microsoft Edge (`tests/verify-browser.mjs`, 8/8 PASS, 0 console/page errors). Untouched originals are isolated under `input/`, separate working copy and synthetic fixtures under `working/`, deliverable UI under `pages/`, and test evidence under `validation/`.
- [x] **README/report describes tools, steps, assumptions and limitations.** Documented in [`README.md`](README.md), [`working/assumptions.md`](working/assumptions.md), and [`working/data-changes.md`](working/data-changes.md).

## Task-Specific Verification
- [x] **Demonstrates: validate booking form and display actionable errors.** Uses `novalidate` with a `role="alert"` Error Summary (clickable links focusing each invalid input), inline `aria-invalid` / `aria-describedby` field messages, explicit **what failed** + **how to fix** instructions, zero silent defaults for missing fields, catalog parity checks, and duplicate-slot conflict protection.
- [x] **Required output is present: Booking form.** Works both over HTTP / GitHub Pages and directly via `file://` (safe embedded fallback).
- [x] **At least three validation cases include expected result, observed result and evidence.** Six completed cases (`T01`–`T06`) are recorded in [`validation/validation-template.csv`](validation/validation-template.csv) with observed output backed by [`validation/verification-log.txt`](validation/verification-log.txt), [`tests/validate.mjs`](tests/validate.mjs) (7/7 PASS), and 8 screenshots in `validation/screenshots/`.
- [x] **Inputs, assumptions, setup and limitations are documented so a reviewer can reproduce the work.** Documented with zero-dependency commands (`node tests/validate.mjs`, `node tests/verify-browser.mjs`, `npx serve .`) and one-click preset buttons + URL query shortcuts (`?case=t01&submit=1`, etc.).

## Submission Hygiene
- [x] **No passwords, API keys, real student/customer records or confidential files.** Automated hygiene scan confirmed zero secrets, API keys, or personal emails; git commit author uses GitHub noreply address (`HARSH6061@users.noreply.github.com`).
- [x] **Repository and shared file links work and contain the relevant deliverables.** Verified repository tree on GitHub (`main`) and enabled GitHub Pages live hosting.
- [x] **Screenshots and test logs are readable; sample data is labeled synthetic.** All 8 PNG screenshots (`T01`, `T02a`, `T02b`, `T03`, `T04`, `T05-mobile-375px`, `T05-tablet-768px`, `T06`) were visually inspected; every page displays a persistent `SYNTHETIC PRACTICE DATA` notice banner.

## Rubric Self-Check (100 points)
| Criterion | Points | Evidence |
|---|---|---|
| Correctness and task requirements | 40 | Exact 5 documented fields (`service_id`, `name`, `duration_min`, `price`, `available_slot`), preserved units, zero silent defaults, Task 01 baseline continuity |
| Validation and evidence | 30 | 7/7 automated Node test suites + 8/8 headless Edge checks + 8 screenshots + completed `validation/validation-template.csv` |
| Clarity and documentation | 20 | `README.md`, `SUBMISSION-CHECKLIST.md`, `working/assumptions.md`, `working/data-changes.md`, clear original-to-output workflow |
| Reproducibility | 10 | Zero external dependencies, one-click preset runner, URL query triggers, reproducible Node & browser scripts, live GitHub Pages demo |
