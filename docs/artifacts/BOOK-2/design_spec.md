---
artifact: design_spec
ticket: BOOK-2
title: Retrieve Booking Using Non-Existing Booking ID
version: "1.0"
status: draft
created: 2026-12-01
components: 6
new_dependencies: 0
adrs: 5
breaking_changes: NONE
---

# Design Specification — BOOK-2

## 1. Meta

| Property | Value |
|----------|-------|
| Artifact | design_spec |
| Ticket | BOOK-2 |
| Title | Retrieve Booking Using Non-Existing Booking ID |
| Version | 1.0 |
| Status | draft |
| Created | 2026-12-01 |
| Components | 6 (3 NO_CHANGE, 1 ENHANCE, 2 NEW) |
| New Dependencies | 0 |
| ADRs | 5 |
| Breaking Changes | NONE |
| Backward Compatibility | ✓ Non-breaking (one existing method enhanced in a backward-compatible way; all other changes additive) |

---

## 2. Problem Spec Reference

**Source:** [docs/artifacts/BOOK-2/problem_spec.md](./problem_spec.md)

### Problem Statement

Verify that the `restful-booker` Booking API correctly handles `GET /booking/{id}` requests for a booking ID that was never created. The API must respond with `404 Not Found`, the response body must contain no booking-shaped data, and the test must capture and assert this outcome without an unhandled exception masking the assertion.

### Mandatory Requirements

**P0: Reject GET request for non-existent booking ID**
- R1: GET request to `/booking/{id}` using a large/unused numeric ID that was never created
  - AC1: Request is sent with a numeric ID guaranteed (by design) never to have been created
  - AC2: Response HTTP status code is exactly `404`
  - AC3: Response body contains no booking-shaped fields (`firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds`)
  - AC4: The test handles the non-2xx response explicitly (captures it and asserts against it) rather than letting it surface as an unhandled exception that would mask the assertion

### Non-Goals

- Negative, zero, or non-numeric booking IDs
- Previously-existing-then-deleted booking IDs
- Authenticated/token-based variants of this GET (unauthenticated by design)
- Asserting a specific JSON error schema/body shape
- Performance/response-time SLA, concurrency, rate-limiting, load testing

### Scope Constraints

- **Target API:** `restful-booker` (https://restful-booker.herokuapp.com)
- **Target Endpoint:** `GET /booking/{id}`
- **Authentication:** None (unauthenticated read)
- **Test Scope:** Single negative-path scenario (request non-existent ID → assert 404 + empty booking shape)
- **Reuses:** Same POM/fixtures conventions established by BOOK-1 (`tests/pom/BookingAPI.ts`, `tests/fixtures.ts`, `tests/interfaces/types.ts`)

---

## 3. Current Architecture

### COMP-001: BookingAPI (`tests/pom/BookingAPI.ts`)

**Status:** EXISTING — will be **ENHANCED** for BOOK-2 (see Components §5)

**Current Methods:**
- `createBooking(bookingData): Promise<CreateBookingResponse>` — POST /booking
- `getBooking(bookingId): Promise<GetBookingResponse>` — **GET /booking/{id}** ← target of BOOK-2
- `getAllBookings(): Promise<PartialBookingInfo[]>` — GET /booking
- `updateBooking(bookingId, data): Promise<UpdateBookingResponse>` — PUT /booking/{id}
- `deleteBooking(bookingId): Promise<DeleteBookingResponse>` — DELETE /booking/{id}
- `partialUpdateBooking(bookingId, data): Promise<UpdateBookingResponse>` — PATCH /booking/{id}
- `setAuthToken(token): void`

**Current Error Handling (as used by BOOK-1):** `getBooking()` throws a plain `Error` on any non-200 status:
```typescript
if (response.status() !== 200) {
  throw new Error(`Failed to get booking. Status: ${response.status()}`);
}
```
This is sufficient for BOOK-1 (happy path only) but is **insufficient for BOOK-2**: the plain `Error` exposes only a string message — it discards the actual status code as a typed value and discards the response body entirely, making AC2 (assert status === 404) and AC3 (assert body has no booking fields) impossible to verify robustly from the caller.

### COMP-002: AuthAPI (`tests/pom/AuthAPI.ts`)

**Status:** EXISTING (NO_CHANGE)

Not required for BOOK-2 — GET /booking/{id} is unauthenticated (confirmed in problem_spec.md Non-Goals/Assumptions).

### COMP-003: Test Fixtures (`tests/fixtures.ts`)

**Status:** EXISTING (NO_CHANGE)

- `apiRequest: APIRequestContext` — reused directly by BOOK-2 (test-scoped, baseURL = `BASE_URL` env var)
- `authToken: string` — **not referenced** by the BOOK-2 test. Playwright fixtures are lazily evaluated only when destructured by a test; omitting `authToken` from the test's fixture signature means the `/auth` call never executes, avoiding an unnecessary network call for an unauthenticated scenario.

### COMP-004: Type Contracts (`tests/interfaces/types.ts`)

**Status:** EXISTING (NO_CHANGE)

Existing `BookingData`/`GetBookingResponse` shape is reused as the **negative reference**: BOOK-2's AC3 assertion checks that none of `BookingData`'s keys (`firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds`) are present/populated in the 404 response body. No new interface is required — see ADR-004 for rationale on keeping the error body loosely typed (`unknown`) rather than adding a new interface.

---

## 4. Architecture

### Design Overview

BOOK-2 is a **single negative-path scenario**: issue `GET /booking/{id}` for an ID that is guaranteed (by construction) never to exist, and assert the API's `404` contract. It reuses 100% of existing fixtures/POM wiring and makes one **backward-compatible enhancement** to `BookingAPI.getBooking()` so that failure responses carry enough structured information (status code + response body) for the test to assert against, instead of only a string message.

A new lightweight error type, `BookingAPIError`, is introduced as the vehicle for that structured information. This is scoped narrowly to `getBooking()` for this ticket (see ADR-003) but is designed to be the reusable pattern for any future negative-path ticket in the BOOK-* series (e.g., 401/403/500 scenarios).

### System Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        BOOK-2.spec.ts                            │
│                       (NEW TEST FILE)                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Arrange: NON_EXISTENT_BOOKING_ID constant (large sentinel int) │
│     │                                                            │
│     ▼                                                            │
│  Act: Call bookingAPI.getBooking(NON_EXISTENT_BOOKING_ID)        │
│       inside explicit try/catch, capture thrown value            │
│     │                                                            │
│     ▼                                                            │
│  Assert:                                                         │
│     ├─ caught value is instanceof BookingAPIError (AC4: no       │
│     │  unhandled exception masks the assertion)                  │
│     ├─ error.status === 404                       (AC2)          │
│     └─ error.parsedBody has none of the booking    (AC3)         │
│        fields (firstname, lastname, totalprice,                  │
│        depositpaid, bookingdates, additionalneeds)                │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
         │                              │
         ▼                              ▼
   ┌──────────────┐              ┌─────────────┐
   │  BookingAPI  │              │  Fixtures   │
   │ (ENHANCED:   │              │ (apiRequest │
   │ getBooking)  │              │  only)      │
   └──────────────┘              └─────────────┘
         │                              │
         │  throws on non-200           │
         ▼                              │
   ┌──────────────────┐                 │
   │ BookingAPIError  │                 │
   │ (NEW, tests/pom/ │                 │
   │  errors.ts)      │                 │
   │ status, rawBody, │                 │
   │ parsedBody       │                 │
   └──────────────────┘                 │
         │                              │
         └──────────────┬───────────────┘
                         ▼
             ┌───────────────────────┐
             │ Playwright HTTP Client │
             │   (APIRequestContext)  │
             └───────────────────────┘
                         │
                         ▼
          ┌──────────────────────────────────────────┐
          │ Booking API Backend                      │
          │ (https://restful-booker.herokuapp.com)    │
          │                                           │
          │ GET /booking/{non-existent-id}            │
          │   → 404, body: empty / non-JSON (expected)│
          └──────────────────────────────────────────┘
```

### Data Flow

1. **Setup Phase (Fixture Injection)** — `apiRequest` fixture initialized. `authToken` is **not** requested by the test, so it is never generated (lazy fixture evaluation).
2. **Arrange Phase** — Define `NON_EXISTENT_BOOKING_ID` constant (see ADR-001).
3. **Act Phase**
   - `bookingAPI.getBooking(NON_EXISTENT_BOOKING_ID)` issues `GET /booking/{id}`.
   - Response status is checked inside `BookingAPI.getBooking()`.
   - On non-200: response body is read via `response.text()` (safe for empty/non-JSON bodies — see ADR-004), optionally `JSON.parse`-d, and a `BookingAPIError` is constructed carrying `status`, `rawBody`, and `parsedBody` (`undefined` if not valid JSON), then thrown.
   - On 200 (unexpected for this scenario): method resolves normally with `GetBookingResponse` — the test must still produce a clear failure in this branch (see Test Strategy, Implementation Guidelines).
4. **Assert Phase**
   - Caught value is asserted to be `instanceof BookingAPIError` (fails loudly, with a clear message, if no exception was thrown at all — this is what prevents AC4 from being silently violated).
   - `error.status` asserted `=== 404`.
   - `error.parsedBody` asserted to have no booking-shaped keys populated.
5. **Cleanup Phase** — None required; no resources were created (GET-only, non-existent ID, nothing to tear down).

### Integration Points

- **COMP-001 (BookingAPI):** `getBooking()` signature (`(bookingId: number): Promise<GetBookingResponse>`) is **unchanged**; only the shape of the thrown error on failure is enhanced. BOOK-1's happy-path usage is unaffected because it never exercises the error branch.
- **COMP-003 (Fixtures):** Only `apiRequest` is destructured by the BOOK-2 test.
- **COMP-005 (BookingAPIError, NEW):** Imported by both `BookingAPI.ts` (to throw) and `BOOK-2.spec.ts` (to catch/assert via `instanceof`).

---

## 5. Components

### COMP-001: BookingAPI — `getBooking()` (`tests/pom/BookingAPI.ts`)

**Type:** ENHANCE

**Responsibility:** Encapsulate GET /booking/{id}; on failure, surface a structured, typed error (status + body) instead of a plain string-only `Error`.

**Public Interface (unchanged signature):**
```typescript
getBooking(bookingId: number): Promise<GetBookingResponse>
```

**Behavioral Change:**
- Success (200): unchanged — resolves with `GetBookingResponse` (parsed JSON).
- Failure (non-200): throws `BookingAPIError` (new, COMP-005) instead of plain `Error`. The new error:
  - extends `Error` (so `.message`, `instanceof Error`, stack traces, and any existing `.message`-based handling such as BOOK-1's delete-cleanup `catch` block remain valid elsewhere in the codebase),
  - adds `status: number` (the actual HTTP status code, e.g. `404`),
  - adds `rawBody: string` (raw response text, always safe to read even for empty/non-JSON bodies),
  - adds `parsedBody: unknown` (best-effort `JSON.parse(rawBody)`, `undefined` if parsing fails).

**Dependencies:** `BookingAPIError` (COMP-005), `GetBookingResponse` (COMP-004, unchanged).

**Integration Points:** Consumed by `BOOK-2.spec.ts` (negative path) and `BOOK-1.spec.ts` (positive path, unaffected).

**Error Handling:** Throws `BookingAPIError` on any non-200 status. No retry logic. No swallowing of errors — caller (test) is responsible for catching and asserting.

**Test Coverage:** Validated indirectly through `BOOK-2.spec.ts` (404 branch) and `BOOK-1.spec.ts` (200 branch, regression-checked — see Test Strategy).

**Scope Note:** Only `getBooking()` is modified. `createBooking()`, `updateBooking()`, `deleteBooking()`, `partialUpdateBooking()`, `getAllBookings()` retain their existing plain-`Error` throwing behavior — see ADR-003 for rationale on this narrow scope.

---

### COMP-002: AuthAPI (`tests/pom/AuthAPI.ts`)

**Type:** NO_CHANGE — not used by BOOK-2.

---

### COMP-003: Test Fixtures (`tests/fixtures.ts`)

**Type:** NO_CHANGE — `apiRequest` reused as-is; `authToken` fixture exists but is not referenced by the BOOK-2 test (never triggered, per Playwright's lazy fixture evaluation).

---

### COMP-004: Type Contracts (`tests/interfaces/types.ts`)

**Type:** NO_CHANGE — `GetBookingResponse`/`BookingData` reused only as the **reference field list** for the "no booking-shaped data" negative assertion (AC3). No new interface added (see ADR-004).

---

### COMP-005: BookingAPIError (`tests/pom/errors.ts`)

**Type:** NEW

**File Path:** `tests/pom/errors.ts`

**Responsibility:** A single, reusable, typed error class for all `BookingAPI` HTTP failures, carrying the HTTP status code and the response body (raw + best-effort parsed) so callers can make assertions about *why* a call failed without re-issuing the request or parsing error-message strings.

**Public Interface:**
```typescript
class BookingAPIError extends Error {
  readonly status: number;
  readonly rawBody: string;
  readonly parsedBody: unknown; // undefined if rawBody is not valid JSON

  constructor(message: string, status: number, rawBody: string, parsedBody: unknown);
}
```

**Dependencies:** None (standalone utility class; extends built-in `Error`).

**Integration Points:**
- Thrown by `BookingAPI.getBooking()` (COMP-001, this ticket).
- Caught/asserted via `instanceof BookingAPIError` in `BOOK-2.spec.ts` (COMP-006).
- Available for reuse by any future BOOK-* ticket that needs to assert on HTTP failure status/body (e.g., a hypothetical BOOK-3 covering 401/403/500).

**Error Handling:** N/A (this *is* the error-handling primitive).

**Test Coverage:** Exercised end-to-end by `BOOK-2.spec.ts`; no isolated unit test planned (see Test Strategy — rationale: trivial data-holder class, covered by the integration scenario that triggers it).

---

### COMP-006: BOOK-2 Test File (`tests/BOOK-2.spec.ts`)

**Type:** NEW

**File Path:** `tests/BOOK-2.spec.ts`

**Responsibility:** Implement P0/R1: assert `GET /booking/{id}` returns `404` with no booking-shaped data for a non-existent ID, without an unhandled exception masking the assertion.

**Public Interface (Test Cases):**
```typescript
test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID', () => {
  test('should return 404 with no booking data for a non-existent booking ID',
    async ({ apiRequest }) => { ... })
})
```

**Dependencies:** `fixtures.ts` (`apiRequest` only), `BookingAPI` (COMP-001), `BookingAPIError` (COMP-005).

**Integration Points:** Fixture injection via custom `test` export; POM injection via `new BookingAPI(apiRequest)` (no auth token argument needed/passed).

**Error Handling:** Explicit `try/catch` around the `getBooking()` call; caught value captured in a variable and asserted outside the `catch` block (see ADR-005) so a missing exception produces a clear assertion failure rather than a silent pass-through.

**Test Coverage:** Unit-level (error object shape), integration-level (full HTTP round trip to the live API).

---

## 6. API Contracts

### Endpoint: GET /booking/{id} — Non-Existent ID Case

**Request Contract:**

| Aspect | Value |
|--------|-------|
| URL Path | `/booking/{id}` |
| Path Parameter | `{id}`: number — a large/unused numeric ID guaranteed never created (see ADR-001) |
| Headers | `Accept: application/json` (set globally by fixture/config) |
| Body | None |
| Authentication | Not required (unauthenticated read) |

**Response Contract (404 Not Found) — expected path for BOOK-2:**

| Aspect | Value |
|--------|-------|
| Status Code | `404` (asserted exactly — AC2) |
| Body | Not asserted against a specific schema (per Non-Goals). Asserted to contain **no** booking-shaped fields: `firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds` (AC3). Restful-booker's actual 404 body is expected to be empty or non-JSON plain text; design tolerates both (ADR-004). |
| Authentication | N/A |

**Other Status Codes (not expected for this scenario, not asserted):**

| Status | Scenario | BOOK-2 Handling |
|--------|----------|-----------------|
| 200 OK | ID unexpectedly exists (sentinel collision) | Not expected; if it occurs, the test must fail clearly rather than silently pass (see Test Strategy) |
| 400/401/403 | Not applicable to this unauthenticated numeric-ID GET | Out of scope |
| 500 | Backend error | Out of scope (would surface as a `BookingAPIError` with `status === 500`; test only asserts `=== 404`, so a 500 correctly fails the test rather than being mistaken for the expected outcome) |

**Status Code Validation:** BOOK-2 expects exactly `404`; any other status (including a transient `500`) is a test failure, not a pass-through.

---

## 7. Data Models

### Entity: BookingAPIError (NEW)

**Type:** Internal (test-infrastructure error type, not an API wire type)

```typescript
class BookingAPIError extends Error {
  readonly status: number;
  readonly rawBody: string;
  readonly parsedBody: unknown;
}
```

- **Required Fields:** `status` (HTTP status code, number), `rawBody` (string, may be empty), `message` (inherited from `Error`)
- **Optional/Nullable:** `parsedBody` is `undefined` when `rawBody` is not valid JSON (expected for restful-booker 404 responses, which are commonly non-JSON/empty)
- **Constraints:** `status` must reflect the actual HTTP response status code (no normalization/mapping)
- **Validation Rules (applied by test):**
  - `error.status === 404`
  - `error.parsedBody` is either `undefined`, `null`, or an object/value that does **not** expose any of: `firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, `additionalneeds` as populated (non-undefined/non-null) values

### Entity: BookingData (REUSED, unchanged — reference only)

```typescript
interface BookingData {
  firstname: string;
  lastname: string;
  totalprice: number;
  depositpaid: boolean;
  bookingdates: BookingDates;
  additionalneeds?: string;
}
```

Used only as the **negative checklist** of field names that must not appear populated in the 404 response body (AC3). Not instantiated for BOOK-2 (no booking is created by this test).

---

## 8. Decisions (ADRs)

### ADR-001: Non-Existent Booking ID Generation Strategy

**Decision:** ACCEPTED — Use a **fixed, large sentinel constant** (e.g. `999999999`) defined inline in the test file.

**Rationale:**
- restful-booker assigns booking IDs via a simple incrementing counter shared across all public demo users; real IDs are not large (typically well under 6 digits at any point in time)
- A fixed, documented sentinel is deterministic and reproducible — failures are easy to triage because the exact ID is always the same
- GET is side-effect-free and read-only — there is no concurrency/isolation concern (unlike a `POST`/`PUT`/`DELETE` test, where shared fixed IDs across parallel runs could cause cross-test interference)
- If the sentinel ever did collide with a real booking, the test would fail loudly (200 instead of 404), which is a feature, not a silent false-pass

**Alternatives Considered:**

| Alternative | Pros | Cons | Verdict |
|-------------|------|------|---------|
| **A: Fixed large sentinel constant** (SELECTED) | Deterministic, reproducible, zero added complexity, collision self-reveals as a visible failure | Non-zero (negligible) theoretical collision risk | ✓ BEST |
| B: Randomly generated large integer per run | Avoids any single number being a long-term target | Non-deterministic failures are harder to reproduce/debug; no real benefit since GET has no side effects to avoid colliding with | ✗ Rejected |
| C: Query `getAllBookings()`, compute `max(id) + N` | Mathematically guarantees non-existence at call time | Extra API call/dependency, added latency and flakiness risk (large response), overkill for a single negative-path check | ✗ Rejected |

**Trade-offs:** Simplicity and reproducibility over theoretical (negligible) collision risk.

**Status:** ACCEPTED

---

### ADR-002: Error Handling Enhancement — Typed `BookingAPIError` vs. Alternatives

**Decision:** ACCEPTED — Enhance `BookingAPI.getBooking()` to throw a new typed `BookingAPIError` (status + raw/parsed body) on non-200, instead of the current plain `Error(message)`.

**Rationale:**
- AC2 requires asserting the **exact** status code (404) — a string-only error message would require fragile regex/string parsing of `error.message` to extract the code
- AC3 requires asserting the **response body** contains no booking fields — the current `getBooking()` discards the body entirely on failure, making this assertion impossible without this change
- AC4 requires the test to *explicitly handle* the non-2xx response rather than let an unhandled exception mask the assertion — a typed error with `instanceof` support makes this handling explicit and type-safe
- Keeps the existing "POM throws on non-2xx" paradigm (documented error-handling strategy from BOOK-1) intact — this is an **enhancement of what is thrown**, not a change of **whether** it throws

**Alternatives Considered:**

| Alternative | Pros | Cons | Verdict |
|-------------|------|------|---------|
| **A: Typed `BookingAPIError` (status + body)** (SELECTED) | Type-safe, reusable for future negative-path tickets, preserves existing throw-on-failure paradigm, enables AC2+AC3 directly | Requires modifying one existing method | ✓ BEST |
| B: Parse status/body from the existing plain `Error.message` string in the test | Zero changes to `BookingAPI.ts` | Fragile string parsing, couples test to internal message format, body is never captured at all (AC3 impossible) | ✗ Rejected |
| C: Add a new non-throwing method, e.g. `getBookingResponse()`, returning the raw Playwright `APIResponse` for manual inspection | No change to existing `getBooking()` behavior at all | Creates two parallel, inconsistent calling conventions for the same endpoint (one throws, one doesn't); does not scale cleanly if more negative-path tickets are added later (would need a "Raw" twin of every method) | ✗ Rejected |

**Trade-offs:**
- **Pro:** Single, consistent error-handling primitive reusable across the whole `BookingAPI` surface for all future negative-path work
- **Con:** `getBooking()` behavior for failure cases changes shape (though not contract — see Backward Compatibility, §13)

**Status:** ACCEPTED

---

### ADR-003: Scope of `BookingAPIError` Adoption — `getBooking()` Only vs. All Methods

**Decision:** ACCEPTED — Apply the `BookingAPIError` enhancement **only to `getBooking()`** for BOOK-2. Leave `createBooking()`, `updateBooking()`, `deleteBooking()`, `partialUpdateBooking()`, `getAllBookings()` unchanged (still throwing plain `Error`).

**Rationale:**
- BOOK-2's scope is strictly `GET /booking/{id}` — modifying unrelated methods would be out-of-scope churn with no test coverage to validate it in this ticket
- Minimizes blast radius: BOOK-1's `deleteBooking()` cleanup `catch` block (which reads `error.message`) is untouched and unaffected
- Establishes the precedent/pattern cleanly; a future ticket needing negative-path coverage on another endpoint (e.g., PUT/DELETE) can extend the same `BookingAPIError` to that method at that time, backed by its own test coverage

**Alternatives Considered:**

| Alternative | Pros | Cons | Verdict |
|-------------|------|------|---------|
| **A: `getBooking()` only** (SELECTED) | Minimal, scoped, fully covered by BOOK-2's test | Other methods remain inconsistent (plain `Error`) until a future ticket addresses them | ✓ BEST for this ticket |
| B: Apply to all `BookingAPI` methods now | Full consistency immediately | Out-of-scope code churn with zero test coverage for the untouched methods' new behavior in this ticket; higher review/risk surface for an unrelated ticket | ✗ Rejected (for now) |

**Trade-offs:** Temporary inconsistency across the class in exchange for a tightly-scoped, fully-tested change.

**Status:** ACCEPTED (flagged as a recommended future-consistency item, not a blocker — see Flags §12)

---

### ADR-004: Response Body Capture Mechanism on Failure

**Decision:** ACCEPTED — On non-200, read the body via `response.text()` first (always safe), then attempt `JSON.parse(rawBody)` in a guarded manner, storing the result as `parsedBody: unknown` (`undefined` on parse failure). Do not add a new strongly-typed interface for the error body.

**Rationale:**
- restful-booker's actual 404 response body is expected to be empty or non-JSON (confirmed assumption in problem_spec.md) — calling `response.json()` directly would throw a *second*, unrelated exception while constructing the error, which would itself violate AC4 (an unhandled exception masking the real assertion)
- `response.text()` cannot fail for any valid HTTP response body, making it the safe universal capture point
- Keeping `parsedBody: unknown` (rather than a new `BookingErrorBody` interface) avoids speculative typing of a body whose shape is explicitly not asserted/guaranteed (per Non-Goals) — the test narrows it ad hoc only for the specific negative field-presence check it needs

**Alternatives Considered:**

| Alternative | Pros | Cons | Verdict |
|-------------|------|------|---------|
| **A: `.text()` then guarded `JSON.parse`** (SELECTED) | Never throws while building the error, handles both empty and JSON bodies | Slightly more code than a direct `.json()` call | ✓ BEST |
| B: Call `response.json()` directly | Simpler code | Throws on empty/non-JSON body (the expected restful-booker case), producing a confusing secondary exception instead of the intended `BookingAPIError` | ✗ Rejected |
| C: Add a new `BookingErrorBody` interface describing an assumed error schema | Stronger typing | Speculative — contradicts problem_spec.md's explicit "not assuming a specific error schema" assumption; would need revision the moment the real API body differs | ✗ Rejected |

**Trade-offs:** `unknown` typing requires the test to narrow/guard when inspecting `parsedBody`, but this correctly reflects genuine schema uncertainty rather than a false guarantee.

**Status:** ACCEPTED

---

### ADR-005: Test Assertion Pattern for "No Unhandled Exception Masks the Assertion" (AC4)

**Decision:** ACCEPTED — Use an explicit `try/catch` that assigns the caught value to a variable declared *outside* the `catch` block, then assert on that variable after the block (`expect(caught).toBeInstanceOf(BookingAPIError)` before asserting `status`/`parsedBody`).

**Rationale:**
- If `getBooking()` unexpectedly resolves (e.g., sentinel collision, or a future regression where `getBooking()` stops throwing on non-200), `caught` remains `undefined` and the `toBeInstanceOf` assertion fails with a clear, human-readable message — this directly satisfies AC4 by ensuring the *absence* of an exception is itself a visible, named assertion failure, not a silent pass or an opaque crash
- Avoids `expect(...).rejects.toThrow()` shorthand, which is less explicit about *what* was thrown (type/status/body) and would still require a secondary `try/catch` to inspect the error's structured fields anyway

**Alternatives Considered:**

| Alternative | Pros | Cons | Verdict |
|-------------|------|------|---------|
| **A: `try/catch` with outer-scoped captured variable + explicit `instanceof` assertion** (SELECTED) | Explicit, readable, turns "no exception thrown" into a named, clear assertion failure (AC4) | Slightly more verbose than shorthand matchers | ✓ BEST |
| B: `await expect(bookingAPI.getBooking(id)).rejects.toThrow()` | Concise | Cannot assert `status`/`parsedBody` without a second wrapping `try/catch`; less explicit about *what* failure occurred | ✗ Rejected |
| C: Let the exception propagate unhandled and rely on Playwright reporting it as a failing test | Zero extra code | This is precisely the "unhandled exception masking the assertion" failure mode AC4 explicitly prohibits — the test would fail for the *wrong* reason (unhandled rejection) rather than a clear, intentional assertion | ✗ Rejected |

**Trade-offs:** A few extra lines of boilerplate in exchange for AC4-compliant, debuggable failure output.

**Status:** ACCEPTED

---

## 9. Implementation Guidelines

### Build Order

**Phase 1: Review & Approval** (current phase)
- Stakeholder reviews this design_spec.md, confirms ADR-001 through ADR-005

**Phase 2: `BookingAPIError` Creation**
1. Create `tests/pom/errors.ts` with the `BookingAPIError` class (COMP-005)
2. No dependencies — can be built first, independently

**Phase 3: `BookingAPI.getBooking()` Enhancement**
1. Modify `tests/pom/BookingAPI.ts`: import `BookingAPIError`
2. Replace the plain `Error` throw in `getBooking()`'s non-200 branch with: read `response.text()`, guarded `JSON.parse`, throw `new BookingAPIError(...)`
3. Leave all other `BookingAPI` methods untouched (ADR-003)
4. Regression-check: run existing `BOOK-1.spec.ts` to confirm the happy path (200 branch) is unaffected

**Phase 4: `BOOK-2.spec.ts` Creation**
1. Create `tests/BOOK-2.spec.ts`
2. Import `{ test, expect }` from `./fixtures`, `BookingAPI` from `./pom/BookingAPI`, `BookingAPIError` from `./pom/errors`
3. Define `NON_EXISTENT_BOOKING_ID` constant (ADR-001)
4. Implement Arrange → Act (try/catch, ADR-005) → Assert pattern
5. Run: `npx playwright test BOOK-2.spec.ts`

**Dependency Order:**
- COMP-005 (`errors.ts`) → COMP-001 (`BookingAPI.ts` enhancement) → COMP-006 (`BOOK-2.spec.ts`)
- COMP-002, COMP-003, COMP-004: no changes, available immediately

### File Structure

```
tests/
├── pom/
│   ├── BookingAPI.ts          (ENHANCE — getBooking() only)
│   ├── AuthAPI.ts             (EXISTING — NO CHANGE)
│   └── errors.ts              (NEW ← create here)
├── interfaces/
│   └── types.ts               (EXISTING — NO CHANGE)
├── fixtures.ts                (EXISTING — NO CHANGE)
├── example.spec.ts            (EXISTING — NO CHANGE)
├── createbooking.spec.ts      (EXISTING — NO CHANGE)
├── BOOK-1.spec.ts             (EXISTING — NO CHANGE)
└── BOOK-2.spec.ts             (NEW ← create here)

docs/
└── artifacts/
    └── BOOK-2/
        ├── problem_spec.md    (EXISTING)
        └── design_spec.md     (THIS FILE)
```

### Naming Conventions

- **Test Suite Name:** `test.describe('BOOK-2: Retrieve Booking Using Non-Existing Booking ID', ...)`
- **Test Case Name:** `test('should return 404 with no booking data for a non-existent booking ID', ...)`
- **Constant:** `NON_EXISTENT_BOOKING_ID` (UPPER_SNAKE_CASE, matching a module-level constant)
- **Variables:** `caughtError` or `thrown` (camelCase, clearly signals it's the asserted-on captured exception)
- **Class:** `BookingAPIError` (PascalCase, file `errors.ts` matches content purpose — multiple error types could live here in future; adjust to `BookingAPIError.ts` only if the file remains single-class and team prefers 1:1 file/class naming — either is acceptable, document choice in code review)

### Code Organization (`BOOK-2.spec.ts`)

```
[1] Imports
    - @playwright/test types (via custom fixtures re-export)
    - test, expect from './fixtures'
    - BookingAPI from './pom/BookingAPI'
    - BookingAPIError from './pom/errors'

[2] Constants
    - NON_EXISTENT_BOOKING_ID (ADR-001)

[3] Test Suite
    test.describe('BOOK-2: ...', () => {
      test('should return 404 ...', async ({ apiRequest }) => {
        // Arrange
        // Act (try/catch, ADR-005)
        // Assert (instanceof, status, body)
      })
    })
```

### Code Organization (`tests/pom/errors.ts`)

```
[1] Imports — none required
[2] BookingAPIError class
    - constructor(message, status, rawBody, parsedBody)
    - readonly fields: status, rawBody, parsedBody
```

### Error Handling Strategy

- **HTTP Layer (`BookingAPI.getBooking()`):** Throws `BookingAPIError` on non-200. Never throws while *constructing* the error (body captured via safe `.text()` first — ADR-004).
- **Test Layer (`BOOK-2.spec.ts`):** Explicit `try/catch` (ADR-005); asserts on the captured value, never lets the exception propagate unhandled.
- **Unexpected 200 (sentinel collision):** `getBooking()` resolves normally; `caught` stays `undefined`; the `expect(caught).toBeInstanceOf(BookingAPIError)` assertion fails with a message identifying that no exception was thrown — this is the designed failure mode for a collision, not a crash.

### Code Review Checkpoints

**CR-001: `errors.ts`**
- ✓ `BookingAPIError extends Error`
- ✓ `status`, `rawBody`, `parsedBody` are `readonly`
- ✓ No external dependencies

**CR-002: `BookingAPI.ts` changes**
- ✓ Only `getBooking()` modified; all other methods byte-for-byte unchanged
- ✓ Body read via `.text()` before any `JSON.parse` attempt
- ✓ `JSON.parse` wrapped so a parse failure never throws out of `getBooking()` itself
- ✓ Success (200) branch unchanged

**CR-003: `BOOK-2.spec.ts`**
- ✓ Only `apiRequest` destructured (not `authToken`)
- ✓ `NON_EXISTENT_BOOKING_ID` is a documented, named constant (not a magic number)
- ✓ `try/catch` captures to an outer-scoped variable; assertions occur after the block
- ✓ `instanceof BookingAPIError` asserted before narrowing `status`/`parsedBody`
- ✓ All AC2–AC4 covered: status assertion, field-absence assertions (loop or explicit list over all 6 booking fields), no-crash handling

---

## 10. Test Strategy

### Unit Test Targets

**Target 1: `BookingAPIError` construction**
- Verify the class stores `status`, `rawBody`, `parsedBody`, and `message` correctly
- Verify `instanceof Error` and `instanceof BookingAPIError` both hold
- **How:** Implicitly covered by the BOOK-2 integration scenario (no isolated unit test file planned; class is a trivial data holder — see Test Strategy rationale in COMP-005)

**Target 2: Guarded JSON parsing in `getBooking()`**
- Verify a non-JSON/empty body does not throw while constructing the error
- **How:** Covered by the live 404 response from restful-booker during the BOOK-2 integration run (no mocking — see Mocking Strategy below)

### Integration Test Targets

**Target 1: Non-existent ID → 404 contract**
- Verify `GET /booking/{NON_EXISTENT_BOOKING_ID}` returns 404
- Verify no booking-shaped fields are populated in the error body
- **How:** `BOOK-2.spec.ts`, single test case, real API call

**Target 2: Regression — BOOK-1 happy path unaffected**
- Verify `BOOK-1.spec.ts` continues to pass unchanged after the `getBooking()` enhancement
- **How:** Re-run `BOOK-1.spec.ts` as part of this ticket's validation (no code changes to that file)

### E2E Scenarios

```gherkin
Feature: Retrieve Booking Using Non-Existing Booking ID

  Scenario: User requests a booking that was never created
    Given a booking ID that is guaranteed to never have been created
    When the user requests GET /booking/{id}
    Then the response status is 404 Not Found
    And the response contains no booking details
    And the test captures this outcome explicitly without crashing
```

**Scenario Test Steps:**
1. ✓ Arrange: `NON_EXISTENT_BOOKING_ID = 999999999`
2. ✓ Act: `await bookingAPI.getBooking(NON_EXISTENT_BOOKING_ID)` inside try/catch
3. ✓ Assert 1: caught value `instanceof BookingAPIError` (AC4)
4. ✓ Assert 2: `error.status === 404` (AC2)
5. ✓ Assert 3: none of `firstname`/`lastname`/`totalprice`/`depositpaid`/`bookingdates`/`additionalneeds` populated in `error.parsedBody` (AC3)

### Mocking Strategy

**No mocking applied** — same rationale as BOOK-1: this is an integration test against the real `restful-booker` backend; the actual shape of a 404 response (empty/non-JSON body) is exactly what needs validating, and mocking it would defeat the purpose of the ticket (AC3's uncertainty about the real body is itself part of what's being verified empirically).

### Coverage Target

**Coverage Goal:** ≥80% of business logic paths touched by this ticket's scope.

**Paths Covered:**
1. ✓ `GET /booking/{id}` 404 branch (new — primary target)
2. ✓ `BookingAPIError` construction with non-JSON/empty body (new)
3. ✓ `GET /booking/{id}` 200 branch (regression, via re-run of BOOK-1)

**Paths Not Covered (out of scope per Non-Goals):**
- ✗ Negative/zero/non-numeric IDs
- ✗ Previously-deleted booking IDs
- ✗ 401/403/500 responses for this endpoint

---

## 11. Security Considerations

### Concern 1: Information Leakage via Error Body/Message

**What Could Go Wrong:** `BookingAPIError.rawBody`/`.message` could echo server-provided content (e.g., stack traces, internal paths) into test logs/reports if the backend ever returns a verbose error page instead of the expected minimal 404.

**Mitigation:**
- ✓ Test only asserts the *absence* of specific booking fields and the status code — it does not print or persist the full raw body beyond standard Playwright failure reporting (which is expected/acceptable test-tooling behavior)
- ✓ No production code touched; `restful-booker` is a public demo API with no real backend secrets to leak

**OWASP Category:** A09:2021 – Security Logging and Monitoring Failures (informational; low actual risk given public demo API)

**Status:** MITIGATED

---

### Concern 2: Unsafe Parsing of Untrusted Response Body

**What Could Go Wrong:** Blindly calling `response.json()` on an untrusted/malformed body could throw unexpectedly (masking AC4), or a naive custom parser could be vulnerable to unexpected input.

**Mitigation:**
- ✓ `response.text()` is always safe for any body
- ✓ `JSON.parse` is wrapped in a guard; failures degrade to `parsedBody: undefined` rather than throwing or executing arbitrary code
- ✓ No `eval`/dynamic code execution anywhere in the parsing path

**OWASP Category:** A03:2021 – Injection

**Status:** MITIGATED

---

### Concern 3: Test Data / Credential Exposure

**What Could Go Wrong:** Hardcoded credentials or PII in the test.

**Mitigation:**
- ✓ No authentication is used by this test at all (unauthenticated GET) — zero credential surface
- ✓ No booking is created; no PII-like test data (names, dates) is generated or transmitted
- ✓ `NON_EXISTENT_BOOKING_ID` is a non-sensitive numeric literal

**OWASP Category:** A02:2021 – Cryptographic Failures (N/A — no credentials involved)

**Status:** MITIGATED (not applicable to this scenario)

---

### Concern 4: False-Negative Risk (Sentinel ID Collision)

**What Could Go Wrong:** If the sentinel ID happened to exist, the test would incorrectly behave as if verifying a "never existed" case when it is not, undermining the integrity of the negative assertion.

**Mitigation:**
- ✓ By design (ADR-001), a 200 response on the sentinel ID causes `caught` to remain `undefined`, failing the `instanceof BookingAPIError` assertion loudly — the test cannot silently pass in this scenario
- ✓ Sentinel value chosen far outside restful-booker's observed ID range

**OWASP Category:** A04:2021 – Insecure Design (test-integrity concern, not a production vulnerability)

**Status:** MITIGATED

---

### Concern 5: Unhandled Exception Masking Test Intent

**What Could Go Wrong:** An unhandled promise rejection from `getBooking()` could cause Playwright to report a generic uncaught-exception failure, obscuring whether the *actual* API contract (404 + empty body) was honored.

**Mitigation:**
- ✓ Explicit `try/catch` with outer-scoped capture (ADR-005) ensures the test always produces a named, specific assertion result
- ✓ `BookingAPIError` construction itself never throws (ADR-004), so there is no secondary failure mode during error construction

**OWASP Category:** A05:2021 – Security Misconfiguration (test-reliability framing; directly addresses AC4)

**Status:** MITIGATED

---

## 12. Flags

### FLAG-001: Future Consistency — Extend `BookingAPIError` to Remaining `BookingAPI` Methods

**Type:** out_of_scope (recommendation, not a blocker)

**Description:** `createBooking()`, `updateBooking()`, `deleteBooking()`, `partialUpdateBooking()`, and `getAllBookings()` still throw plain `Error` on failure (ADR-003 scoped this ticket to `getBooking()` only).

**Impact:** Minor inconsistency in error-handling style across `BookingAPI` until addressed.

**Resolution Needed:** A future ticket targeting negative-path coverage for any of these methods (e.g., unauthorized PUT/DELETE) should extend `BookingAPIError` uniformly, backed by its own test coverage.

**Current Status:** Not blocking BOOK-2; explicitly deferred.

---

### FLAG-002: Exact Body Shape of restful-booker's 404 Response Is Unconfirmed Pre-Implementation

**Type:** ambiguity

**Description:** problem_spec.md explicitly notes the real 404 body (empty/non-JSON) "will be inspected during implementation." This design accommodates both empty and JSON bodies (ADR-004) but the precise shape is not known until the implementer runs the actual request.

**Impact:** None on this design — the guarded-parse approach (ADR-004) and field-absence assertion (rather than exact-schema assertion) are deliberately resilient to either outcome.

**Resolution Needed:** None for design approval; implementer should log/confirm the observed body once during initial implementation for documentation purposes only.

**Current Status:** Not blocking; design is intentionally schema-agnostic per Non-Goals.

---

## 13. Backward Compatibility

**Verdict:** ✓ **Non-Breaking**

**Rationale:**
- `BookingAPI.getBooking()`'s **public signature** (`(bookingId: number): Promise<GetBookingResponse>`) and **success-path behavior** are completely unchanged
- The failure-path change (plain `Error` → `BookingAPIError`) is additive in capability: `BookingAPIError extends Error`, so every existing consumer that only relied on `.message` or generic `Error`/`instanceof Error` handling continues to work unmodified
- The only existing consumer of `getBooking()`, `BOOK-1.spec.ts`, exercises only the success path and is unaffected
- The only existing `catch` block in the codebase that reads `.message` (BOOK-1's `deleteBooking()` cleanup) is on a **different, untouched method** and is unaffected
- Zero new npm dependencies; zero changes to `playwright.config.ts`, `tsconfig.json`, or `package.json`

**Impact Assessment:**

| Component | Change | Impact |
|-----------|--------|--------|
| `BookingAPI.getBooking()` | Enhanced error type on failure | ✓ Success path unaffected; failure path is additive (richer error, same `Error` base) |
| `BookingAPI` (other methods) | None | ✓ Unaffected |
| `AuthAPI` | None | ✓ Unaffected |
| `fixtures.ts` | None | ✓ Unaffected |
| `types.ts` | None | ✓ Unaffected |
| `BOOK-1.spec.ts` | None (file untouched) | ✓ Must still pass unchanged (regression-checked in Phase 3) |
| `errors.ts` | New file | ✓ Purely additive |
| `package.json` / `playwright.config.ts` / `tsconfig.json` | None | ✓ Unaffected |

**Migration Path:** None needed (additive + backward-compatible enhancement only).

**Rollback Plan:** Revert `getBooking()`'s throw statement to the prior plain `Error`, delete `tests/BOOK-2.spec.ts` and `tests/pom/errors.ts`. Zero other changes required.

---

## Handoff

```
Design Review Critic: BOOK-2
```

- **Design spec:** `docs/artifacts/BOOK-2/design_spec.md`
- **Key architectural decisions:** ADR-001 (fixed sentinel ID), ADR-002 (typed `BookingAPIError` over string-parsing or a parallel non-throwing method), ADR-003 (scope limited to `getBooking()` only), ADR-004 (`.text()` + guarded parse, no speculative error-schema interface), ADR-005 (explicit try/catch with outer-scoped capture for AC4 compliance)
- **Flagged items:** FLAG-001 (future consistency across remaining `BookingAPI` methods — non-blocking), FLAG-002 (exact 404 body shape confirmed only at implementation time — non-blocking, design is schema-agnostic by intent)
- **Integration boundaries:** `BookingAPI.getBooking()` (enhanced), new `tests/pom/errors.ts`, new `tests/BOOK-2.spec.ts`; `fixtures.ts`, `AuthAPI.ts`, `types.ts` untouched
- **Backward compatibility:** Non-breaking (see §13)
