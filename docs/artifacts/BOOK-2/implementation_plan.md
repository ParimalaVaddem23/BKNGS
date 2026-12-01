# Implementation Plan: BOOK-2

## Pipeline Context

- **Ticket:** BOOK-2
- **Mode:** gated (standard Copilot SDLC)
- **Pipeline state:** .vscode/sdlc-checkpoints/BOOK-2/pipeline_state.json
- **Artifacts:** docs/artifacts/BOOK-2/ (problem_spec.md, design_spec.md, design_review.md, requirements.md)

## Problem Summary

Verify that the `restful-booker` Booking API (`GET /booking/{id}`) correctly handles requests for a booking ID that was never created. The API must respond with `404 Not Found`, the response body must contain no booking-shaped data (`firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds`), and the test must capture/assert this outcome explicitly without an unhandled exception masking the assertion.

## Key Requirements & Constraints

| ID | Priority | Description |
|---|---|---|
| REQ-001 (R1) | P0 | GET `/booking/{id}` with a large/unused numeric ID that was never created must return exactly `404`, with no booking-shaped fields populated in the response body, and the test must handle the non-2xx response explicitly (no unhandled exception masking AC2/AC3). Sub-criteria: AC1 (sentinel ID never created), AC2 (status === 404), AC3 (no booking fields in body), AC4 (explicit capture, no unhandled exception). |

**Constraints:**
- Target API: `restful-booker` (`https://restful-booker.herokuapp.com`), endpoint `GET /booking/{id}`, unauthenticated.
- Must reuse existing POM/fixtures conventions from BOOK-1 (`tests/pom/BookingAPI.ts`, `tests/fixtures.ts`, `tests/interfaces/types.ts`).
- Zero new npm dependencies; no changes to `playwright.config.ts`, `tsconfig.json`, `package.json`.
- Only `BookingAPI.getBooking()` may be modified — no other `BookingAPI` methods touched (ADR-003 scope discipline).

**Non-Goals:**
- Negative, zero, or non-numeric booking IDs.
- Previously-existing-then-deleted booking IDs.
- Authenticated/token-based variants of this GET.
- Asserting a specific JSON error schema/body shape.
- Performance/SLA, concurrency, rate-limiting, or load testing.

## Architecture Summary

BOOK-2 is a single negative-path scenario reusing 100% of existing fixture/POM wiring, plus one backward-compatible enhancement:

- **COMP-005 (NEW)** `tests/pom/errors.ts` — `BookingAPIError extends Error` with `readonly status: number`, `readonly rawBody: string`, `readonly parsedBody: unknown`. No dependencies.
- **COMP-001 (ENHANCE)** `tests/pom/BookingAPI.ts` → `getBooking()` only — on non-200, reads body via `response.text()` (always safe), attempts guarded `JSON.parse`, throws `new BookingAPIError(...)` instead of a plain `Error`. Success path (200) and all other methods (`createBooking`, `updateBooking`, `deleteBooking`, `partialUpdateBooking`, `getAllBookings`) remain byte-for-byte unchanged.
- **COMP-006 (NEW)** `tests/BOOK-2.spec.ts` — `test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID', ...)`; destructures only `apiRequest` (not `authToken`, since GET is unauthenticated and Playwright fixtures are lazy); defines `NON_EXISTENT_BOOKING_ID = 999999999` (ADR-001); wraps the call in explicit `try/catch` with an outer-scoped captured variable (ADR-005), then asserts `instanceof BookingAPIError` → `status === 404` → no booking-shaped keys populated in `parsedBody`.
- **No-change components:** COMP-002 `AuthAPI.ts`, COMP-003 `fixtures.ts`, COMP-004 `interfaces/types.ts` (reused only as the negative reference field list for AC3).

Data flow: Arrange (sentinel constant) → Act (`bookingAPI.getBooking(id)` in try/catch) → Assert (instanceof → status → field-absence) → no cleanup needed (GET-only, nothing created).

## Design Review Conditions

From `design_review.md` (verdict: `approve_with_concerns`, score 84/100, 0 critical/blocking findings):

1. Add `codebase_analyzed: true` / `codebase_location` to design_spec.md Meta — documentation-only, not an implementation task.
2. **Implementation note:** sanity-check restful-booker's current max booking ID once during implementation to confirm `999999999` remains a safe, non-colliding sentinel; document the observed value.
3. **Hard gate:** the Phase 3 regression re-run of `BOOK-1.spec.ts` must pass before this change is considered complete — not optional, given `getBooking()` is shared infrastructure.
4. (Suite-wide, non-blocking for BOOK-2) Consider adding Playwright `retries` to `playwright.config.ts` to reduce false failures from the public restful-booker demo host's known occasional flakiness — tracked as a risk below, not an in-scope task.
5. **Implementation note:** `BookingAPIError`'s `message` must preserve the original string format `Failed to get booking. Status: ${status}` for continuity with any future string-based consumers.

## Pre-Implementation Baseline

- Run: `npx playwright test` and record pass/fail counts **before** any change (expected: `BOOK-1.spec.ts` passing, `createbooking.spec.ts` empty/no tests).

## Implementation Steps

### Execution Mode: inline

### Step 1: tests/pom/errors.ts (new) [COMP-005]

- **Purpose:** Introduce a single, reusable, typed error class for `BookingAPI` HTTP failures, carrying `status`, `rawBody`, and `parsedBody` so callers can assert *why* a call failed.
- **Dependencies:** None (standalone; extends built-in `Error`).
- **Key notes:**
  - `class BookingAPIError extends Error { readonly status: number; readonly rawBody: string; readonly parsedBody: unknown; constructor(message: string, status: number, rawBody: string, parsedBody: unknown) }`
  - All three new fields `readonly`.
  - No external dependencies/imports.
  - CR-001 checklist: `extends Error` ✓, fields `readonly` ✓, no external deps ✓.
- **Acceptance criteria:** Enables REQ-001/AC2, AC3 (structured status + body for assertions); no isolated AC on its own (trivial data holder, covered transitively).
- **Verify:** No isolated unit test planned per design (trivial data-holder, covered by Step 3's integration test). Sanity: `npx tsc --noEmit` (type-check only, if available) — otherwise covered by Step 3's `npx playwright test BOOK-2.spec.ts`.

### Step 2: tests/pom/BookingAPI.ts (modify) [COMP-001]

- **Purpose:** Enhance `getBooking()` so failure responses throw `BookingAPIError` (status + raw/parsed body) instead of a plain `Error`, enabling AC2/AC3 to be asserted.
- **Dependencies:** COMP-005 (`BookingAPIError`, must exist first — import it).
- **Key notes:**
  - Only the `getBooking()` method's non-200 branch changes. All other methods (`createBooking`, `getAllBookings`, `updateBooking`, `deleteBooking`, `partialUpdateBooking`, `setAuthToken`) remain untouched (ADR-003).
  - New non-200 branch: `const rawBody = await response.text();` → guarded `JSON.parse(rawBody)` (catch → `parsedBody = undefined`) → `throw new BookingAPIError(\`Failed to get booking. Status: ${response.status()}\`, response.status(), rawBody, parsedBody)`. Message format preserved per Design Review Condition #5.
  - Must never call `response.json()` directly in the failure branch (would throw a second, unrelated exception on empty/non-JSON bodies — ADR-004).
  - Success (200) branch is unchanged.
  - CR-002 checklist: only `getBooking()` modified ✓, body read via `.text()` before any `JSON.parse` ✓, `JSON.parse` guarded so it never throws out of `getBooking()` ✓, success branch unchanged ✓.
- **Acceptance criteria:** REQ-001/AC2 (exact status surfaced), AC3 (body surfaced for field-absence check).
- **Verify:** `npx playwright test BOOK-1.spec.ts` — **hard regression gate** (Design Review Condition #3): must pass unchanged, confirming the 200 branch is unaffected.

### Step 3: tests/BOOK-2.spec.ts (new) [COMP-006]

- **Purpose:** Implement REQ-001 end-to-end: assert `GET /booking/{id}` returns `404` with no booking-shaped data for a non-existent ID, without an unhandled exception masking the assertion.
- **Dependencies:** COMP-001 (`BookingAPI.getBooking()` enhanced), COMP-005 (`BookingAPIError`).
- **Key notes:**
  - Imports: `{ test, expect }` from `./fixtures`, `BookingAPI` from `./pom/BookingAPI`, `BookingAPIError` from `./pom/errors`.
  - Destructure only `{ apiRequest }` — do **not** destructure `authToken` (avoids triggering the lazy `/auth` fixture for an unauthenticated scenario).
  - `const NON_EXISTENT_BOOKING_ID = 999999999;` — documented named constant (ADR-001). Before finalizing, sanity-check current restful-booker max ID per Design Review Condition #2; document the observed value in a code comment.
  - `new BookingAPI(apiRequest)` — no auth token argument needed.
  - Pattern (ADR-005): declare `let caught: unknown;` outside a `try { await bookingAPI.getBooking(NON_EXISTENT_BOOKING_ID); } catch (error) { caught = error; }` block, then assert *after* the block:
    1. `expect(caught, 'expected getBooking() to throw for a non-existent ID').toBeInstanceOf(BookingAPIError);` (AC4 — fails loudly if no exception was thrown, e.g. sentinel collision)
    2. `expect((caught as BookingAPIError).status).toBe(404);` (AC2)
    3. Loop/explicit-list assertion over all 6 `BookingData` keys (`firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds`) confirming none are populated (non-undefined/non-null) in `(caught as BookingAPIError).parsedBody` (AC3)
  - No cleanup/`finally` block needed (GET-only, nothing created).
  - CR-003 checklist: only `apiRequest` destructured ✓, named constant not magic number ✓, try/catch with outer-scoped variable, assertions after block ✓, `instanceof` asserted before narrowing `status`/`parsedBody` ✓, all AC2–AC4 covered ✓.
- **Acceptance criteria:** REQ-001/AC1, AC2, AC3, AC4 — full requirement closure.
- **Verify:** `npx playwright test BOOK-2.spec.ts`

## Wave Plan

N/A — inline execution (≤8 files; 3 files total: 1 new error class, 1 modified POM method, 1 new test spec).

## Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Shared-infrastructure change: `getBooking()` is consumed by `BOOK-1.spec.ts` (and any future test) | A regression here silently breaks an unrelated, already-passing ticket | Treat `npx playwright test BOOK-1.spec.ts` as a **hard merge gate** (Step 2 Verify), not optional, per design_review Sign-Off item #3 |
| Fixed sentinel ID (`999999999`) could theoretically collide with a real booking on the shared public restful-booker demo over time | Intermittent false failure (not false pass — a collision surfaces as `caught` staying `undefined`, failing the `instanceof` assertion loudly) | Design is collision-safe by construction (loud failure, not silent pass); implementer sanity-checks current max ID once during implementation and documents it (Design Review Condition #2) |
| Live third-party dependency (`restful-booker.herokuapp.com`) with zero `retries` configured in `playwright.config.ts` | Transient 500/timeout/cold-start from the free Heroku dyno could cause a flaky, confusing failure indistinguishable from a real regression | Out of scope for BOOK-2 code changes (pre-existing, suite-wide condition shared with BOOK-1); flagged for a separate follow-up ticket to add `retries` to `playwright.config.ts`. Not a blocker here. |
| `BookingAPIError.message` format silently diverges from the original `Failed to get booking. Status: ${status}` string | Low risk today (no current consumer string-parses it), but could break a future string-matching test | Explicitly preserve the exact original message format in Step 2 (Design Review Condition #5) |
| restful-booker's actual 404 body shape is unconfirmed until implementation (empty vs. non-JSON vs. JSON) | None if ADR-004's guarded-parse approach is followed correctly; risk only if a direct `.json()` call is used instead | Step 2 explicitly mandates `.text()` first, then guarded `JSON.parse`; never call `.json()` directly in the failure branch |
| Unexpected 200 response (sentinel collision) must not silently pass | Negative assertion integrity undermined if not designed for | `caught` stays `undefined` on a 200 resolve; the `toBeInstanceOf(BookingAPIError)` assertion fails with a clear, named message (ADR-005) — verified by code review (CR-003) |

## Edge Cases (from problem_spec)

| ID | Scenario | Expected behavior |
|---|---|---|
| EC-001 | GET request with a never-existing, large/unused numeric booking ID (in scope) | `404` status; no booking-shaped fields populated in response body; test asserts explicitly without unhandled exception |
| EC-002 | Negative ID (out of scope, explicitly excluded) | Not implemented in this ticket — no test coverage added |
| EC-003 | Zero ID (out of scope, explicitly excluded) | Not implemented in this ticket — no test coverage added |
| EC-004 | Non-numeric/malformed ID (out of scope, explicitly excluded) | Not implemented in this ticket — no test coverage added |
| EC-005 | Previously-existing-then-deleted booking ID (out of scope, explicitly excluded — strict "never existed" scope only) | Not implemented in this ticket — no test coverage added |
| EC-006 | Unexpected 200 response on the sentinel ID (sentinel collision) | Test must fail clearly (via `instanceof` assertion on `caught` staying `undefined`), not silently pass |

## Non-Functional Hardening Tasks

### Controller / API Boundary
- [x] N/A — this is a test-automation repository validating a third-party API (`restful-booker`); there is no controller/API boundary owned by this codebase to harden.

### Service Layer
- [x] Every map lookup: explicit null handling — N/A, no map/dictionary lookups introduced by this ticket.
- [x] Every data-anomaly handler (merge, dedup): WARN-level log with context — N/A, no merge/dedup logic in this ticket.
- [x] Every nullable entity field read: null guard with descriptive exception — **Applies, done:** `BOOK-2.spec.ts` reads `bookingError.parsedBody` via `body?.[field]` optional chaining (guarded against `undefined`/non-object `parsedBody`) before each field-absence assertion.

### Data Access / Query Layer
- [x] Every non-trivial query: algorithm comment — N/A, no database/query layer; this ticket only issues one HTTP GET via Playwright's `APIRequestContext`.
- [x] Every filter/join on non-PK columns: inline comment noting required index — N/A, no database access.
- [x] GROUP BY on nullable: NOT NULL filter — N/A, no database access.

### Exception Handling
- [x] Every custom exception: verified in centralized error handler — N/A, no centralized error handler exists in this test-automation project; `BookingAPIError` is explicitly caught and asserted locally in `BOOK-2.spec.ts` by design (ADR-005).
- [x] Exception messages include the triggering value — **Applies, done:** `BookingAPIError`'s message preserves `Failed to get booking. Status: ${status}` (includes the HTTP status code); `rawBody`/`parsedBody` carry the full triggering response content.

### Logging / Observability
- [x] No INFO+ logs emit raw emails / names / PII — **Applies, verified safe:** this ticket creates no booking data (no names/emails); test only asserts status/body-shape, no console logging of raw booking data introduced.
- [x] Every swallowed exception: WARN or ERROR with the original attached — N/A for this ticket (no swallowed exceptions introduced; `BOOK-1.spec.ts`'s existing cleanup `catch` already does this and is untouched).

### API Contract Documentation
- [x] design_spec API contracts reflected in API docs (Swagger / OpenAPI) — N/A, this repo does not own/publish API documentation for the third-party `restful-booker` API; the request/response contract is documented in `design_spec.md` §6 only.
- [x] Case-sensitivity / casing contract documented — N/A, no casing-sensitive fields introduced (numeric ID path param only).

## Post-Implementation Checklist

- [x] All tests pass (no regressions from baseline): `npx playwright test` — baseline 1 passed, final 2 passed
- [x] `BOOK-1.spec.ts` regression explicitly re-verified passing (hard gate per design_review)
- [x] `impl_manifest.md` written with accurate file lists
- [x] Health-check endpoints verified (if applicable) — N/A, no health-check endpoints in this project
- [x] All Non-Functional Hardening Tasks completed or marked N/A with one-line justification (see above)
- [x] Observed restful-booker 404 body shape and current max booking ID documented in code comments (Design Review Conditions #2, and FLAG-002 closure) — max bookingid observed 3614 (of 2497 bookings); 404 body observed as plain-text `"Not Found"` (non-JSON)

## Pipeline Continuation

After implementation completes, the `@sdlc` orchestrator continues through:

- Phase 5: Implementation
- Phase 6: Code Review (`@code-review`); findings loop to `@sdlc-review-fix`, then re-review
- Phase 7: PR Creation (`@pr-creation`)

**Do not skip phases 6–7.**

Resume: `@sdlc resume BOOK-2`
