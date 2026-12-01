# Implementation Manifest: BOOK-2

## Summary
Implemented REQ-001: `GET /booking/{id}` with a never-created, large numeric ID (`999999999`) now returns a `404` with no booking-shaped data, asserted explicitly without an unhandled exception. Added a new typed `BookingAPIError` carrying status/body, enhanced `BookingAPI.getBooking()`'s failure branch to throw it (success path and all other methods untouched), and added `tests/BOOK-2.spec.ts` covering AC1–AC4.

## Branch
BOOK-2-retrieve-nonexistent-booking-id (base: main)

## Files
| File | Action (new/modify) | Component | Step |
|---|---|---|---|
| tests/pom/errors.ts | new | COMP-005 (`BookingAPIError`) | Step 1 |
| tests/pom/BookingAPI.ts | modify (`getBooking()` only) | COMP-001 (ENHANCE) | Step 2 |
| tests/BOOK-2.spec.ts | new | COMP-006 | Step 3 |
| docs/artifacts/BOOK-2/implementation_plan.md | modify (checkboxes only) | N/A (process) | Step 5 |

## Commits
| SHA | Message |
|---|---|
| 8aef674 | BOOK-2: add carried-over problem_spec, design_spec, design_review, requirements artifacts |
| 469fd56 | BOOK-2: add BookingAPIError class (Step 1) |
| 0f22636 | BOOK-2: getBooking() throws BookingAPIError with status/body on non-200 (Step 2) |
| b06144a | BOOK-2: add negative-path test for non-existent booking ID (Step 3) |
| ad6bb89 | BOOK-2: mark hardening tasks and post-implementation checklist complete |

(Note: `8aef674` carries forward `problem_spec.md`/`design_spec.md`/`design_review.md`/`requirements.md`, which were present in the working tree but left uncommitted by the prior design phase; committed as-is, unmodified, so the branch history is complete. No content in these files was changed.)

## Acceptance Criteria Coverage
| REQ / AC | Test / assertion | Result |
|---|---|---|
| AC1 — sentinel ID never created | `NON_EXISTENT_BOOKING_ID = 999999999` constant; sanity-checked live against restful-booker (max observed `bookingid` = 3614 of 2497 bookings, well below sentinel) | Pass |
| AC2 — status === 404 | `expect(bookingError.status, 'response status should be 404').toBe(404)` in `BOOK-2.spec.ts` | Pass |
| AC3 — no booking fields in body | Loop over all 6 `BookingData` keys (`firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds`) asserting each is `undefined` in `bookingError.parsedBody` | Pass |
| AC4 — explicit capture, no unhandled exception | `try/catch` with outer-scoped `caught`, followed by `expect(caught, ...).toBeInstanceOf(BookingAPIError)` before narrowing `status`/`parsedBody` | Pass |

## Design Review Conditions
| Condition | Resolution |
|---|---|
| 1. Add `codebase_analyzed`/`codebase_location` to design_spec.md Meta | Not actioned — plan explicitly scopes this as "documentation-only, not an implementation task"; also out of bounds per constraint not to modify `design_spec.md`. Deferred to the design-phase owner. |
| 2. Sanity-check current restful-booker max booking ID before trusting `999999999` as sentinel | Done — queried `GET /booking` live during implementation: 2497 bookings, max `bookingid` observed = 3614, min = 1. `999999999` confirmed safe. Documented in a code comment in `BOOK-2.spec.ts`. |
| 3. Hard gate: re-run `BOOK-1.spec.ts` after `getBooking()` change, must pass | Done — ran in isolation immediately after Step 2's edit (passed, 1/1) and again after all changes/commits (passed, 1/1). See Test Results. |
| 4. Consider `retries` in `playwright.config.ts` (suite-wide, non-blocking) | Not actioned — explicitly out of scope for BOOK-2 per the plan ("tracked as a risk below, not an in-scope task"); no change made to `playwright.config.ts`. |
| 5. `BookingAPIError.message` must preserve `Failed to get booking. Status: ${status}` | Done — message format preserved exactly in `tests/pom/BookingAPI.ts`'s `getBooking()` failure branch. |

## Test Results
- Baseline (before any change): `npx playwright test` → **1 passed, 0 failed** (`BOOK-1.spec.ts`; `createbooking.spec.ts` has no tests).
- After Step 2 (hard regression gate): `npx playwright test BOOK-1.spec.ts` → **1 passed, 0 failed**.
- After Step 3: `npx playwright test BOOK-2.spec.ts` → **1 passed, 0 failed**.
- Final full suite: `npx playwright test` → **2 passed, 0 failed** (no regressions; additive only).
- Final isolated hard-gate re-check: `npx playwright test BOOK-1.spec.ts` → **1 passed, 0 failed**.
- Type check: `npx tsc --noEmit` is unavailable in this repo (TypeScript is not an installed `devDependency`, and installing it would add a new dependency, which the plan forbids). Per the plan's fallback ("otherwise covered by Step 3's `npx playwright test BOOK-2.spec.ts`"), Playwright's esbuild-based transform compiling and running `BOOK-2.spec.ts` without error is the substitute signal used.
- Commands run: `npx playwright test`, `npx playwright test BOOK-1.spec.ts`, `npx playwright test BOOK-2.spec.ts`.

## Hardening Tasks
- Controller/API Boundary: N/A — no owned controller/API boundary in this test-automation repo.
- Service Layer — map lookup null handling: N/A — no map/dictionary lookups introduced.
- Service Layer — data-anomaly handler logging: N/A — no merge/dedup logic introduced.
- Service Layer — nullable entity field read guard: [x] Done — `BOOK-2.spec.ts` reads `bookingError.parsedBody` via optional chaining (`body?.[field]`) before each field-absence assertion.
- Data Access/Query Layer (3 items): N/A — no database/query layer in this project.
- Exception Handling — centralized handler: N/A — no centralized error handler exists; `BookingAPIError` is caught/asserted locally by design (ADR-005).
- Exception Handling — message includes triggering value: [x] Done — `BookingAPIError` message includes the HTTP status; `rawBody`/`parsedBody` carry full response content.
- Logging/Observability — no PII in logs: [x] Verified — no names/emails created or logged by this ticket.
- Logging/Observability — swallowed exception logging: N/A — no swallowed exceptions introduced by this ticket.
- API Contract Documentation (2 items): N/A — this repo does not own/publish Swagger/OpenAPI docs for the third-party API; contract lives in `design_spec.md` §6 only.

## Deviations from Plan
None. All three implementation steps were executed exactly as specified (file paths, method/constructor signatures, message format, assertion order, scope limited to `getBooking()` only). The one addition beyond the plan's literal text — committing the previously-uncommitted `problem_spec.md`/`design_spec.md`/`design_review.md`/`requirements.md` artifacts left over from the design phase — made no content changes to those files and was necessary so the branch has a complete, consistent history; flagged here for transparency rather than treated as silent.
