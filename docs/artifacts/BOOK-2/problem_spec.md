# Problem Spec: BOOK-2 — Retrieve Booking Using Non-Existing Booking ID

## Problem Statement
Verify that the `restful-booker` Booking API (`https://restful-booker.herokuapp.com`) correctly handles requests for a booking ID that does not exist. When a `GET /booking/{id}` request is made with a large/unused numeric ID that was never created, the API must respond with `404 Not Found`, return no booking details in the response body, and the test must not fail due to unhandled exceptions from the HTTP client.

## Requirements

### P0
- **R1: Reject GET request for non-existent booking ID**
  - Acceptance Criteria:
    - AC1: A GET request is sent to `/booking/{id}` using a large/unused numeric ID that has never been created in the system (e.g., a randomly generated large integer, or a fixed sentinel value confirmed not to exist).
    - AC2: Response HTTP status code is exactly `404`.
    - AC3: Response body does not contain any booking-shaped data (no `firstname`, `lastname`, `totalprice`, `depositpaid`, `bookingdates`, or `additionalneeds` fields present/populated).
    - AC4: The test correctly handles a non-2xx response without throwing an unhandled exception that masks the assertion (i.e., the 404 is captured and asserted, not treated as a test infrastructure failure).

### P1
- None identified.

### P2
- None identified.

## Non-Goals
- Testing negative, zero, or non-numeric booking IDs (explicitly excluded per clarification).
- Testing IDs for bookings that existed and were deleted (explicitly excluded; strict "never existed" scope only).
- Authenticated/token-based request variants for this endpoint (GET is unauthenticated; no auth testing in scope).
- Asserting a specific JSON error schema/body shape (behavior will be validated against actual API response during implementation, not assumed in advance).
- Performance/response-time SLA validation (explicitly out of scope).
- Concurrency, rate-limiting, or load testing.

## Assumptions
- Target system is the same as BOOK-1: `restful-booker` API at `https://restful-booker.herokuapp.com`, endpoint `GET /booking/{id}`.
- "Non-existing booking ID" = a large/unused numeric ID strategy only (e.g., randomly generated large integer unlikely to collide with real data, or similar approach consistent with BOOK-1's test conventions).
- No authentication token is required or tested for this GET request.
- `restful-booker`'s actual 404 response body (typically empty/non-JSON) will be inspected during implementation; the acceptance criterion is "no booking-shaped data present," not a specific error schema.
- Test follows the same POM/fixtures structure as BOOK-1 (`tests/pom/BookingAPI.ts`, `tests/fixtures.ts`).

## Edge Cases
- In scope: GET request with a never-existing, large/unused numeric booking ID.
- Out of scope (explicitly excluded): negative ID, zero ID, non-numeric/malformed ID, previously-deleted ID.

## Error Handling
- Expected: `404 Not Found` status code.
- Expected: No booking details (firstname, lastname, totalprice, depositpaid, bookingdates, additionalneeds) present in response.
- Not expected/not asserted: specific JSON error message schema (to be confirmed empirically against the live API during implementation).
- Test client must not throw/crash on non-2xx response in a way that prevents assertion of the 404 (test design must explicitly handle expected-failure responses).

## Security
- No authentication required for this endpoint (public GET).
- No role-based access control, encryption, or token validation testing in scope for this story.

## Performance
- Out of scope — no response-time SLA, throughput, or concurrency requirements for this story (consistent with BOOK-1).

## Backward-Compatibility Verdict
- **Verdict:** Non-breaking.
- **Rationale:** This is a new, additive test case validating existing (unmodified) API behavior. No production code or existing API contracts are changed.

---

*Generated: 2026-12-01*
*Source: BOOK-2 (Jira) + Confluence Booking APIs (cross-referenced with BOOK-1 artifacts)*
*Approved by user: 2026-12-01 10:26 IST*
