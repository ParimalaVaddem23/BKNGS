# Code Review: BOOK-2

## Summary
Reviewed the three files implementing REQ-001 (GET `/booking/{id}` with a never-existing ID returns `404` with no booking-shaped data). The change is small, additive, and scoped exactly to `getBooking()`'s failure branch; live test runs and a direct `curl` check against the real `restful-booker` API confirmed the implementation behaves as documented with no regression to the existing BOOK-1 success-path test.

## Review Round
1 (initial)

## Scope
| File | Lines reviewed |
|---|---|
| tests/pom/errors.ts | 1-18 (full file, new) |
| tests/pom/BookingAPI.ts | 1-15, 36-58 (full file; diff concentrated in `getBooking()`, lines 44-56) |
| tests/BOOK-2.spec.ts | 1-51 (full file, new) |

## Verdict
approve — Critical: 0, Major: 0, Minor: 0

## Critical
None

## Major
None

## Minor
None

## Plan / AC Conformance
| REQ / AC | Covered by | Status |
|---|---|---|
| AC1 — sentinel ID never created | `NON_EXISTENT_BOOKING_ID = 999999999` in BOOK-2.spec.ts, documented against observed max `bookingid` 3614 | Met |
| AC2 — status === 404 | `expect(bookingError.status).toBe(404)`; confirmed live via `curl` (HTTP/1.1 404 Not Found) and via `npx playwright test` run | Met |
| AC3 — no booking fields in body | Loop over all 6 `BookingData` keys against `parsedBody` via optional chaining; confirmed live 404 body is non-JSON plain text `"Not Found"` (`parsedBody` is `undefined`), so no booking-shaped data can be present | Met |
| AC4 — explicit capture, no unhandled exception | `try/catch` with outer-scoped `caught`, asserted `toBeInstanceOf(BookingAPIError)` before narrowing `status`/`parsedBody` | Met |
| Design Review Condition: BOOK-1 regression gate | `npx playwright test tests/BOOK-2.spec.ts tests/BOOK-1.spec.ts` → 2 passed, 0 failed (independently re-run during this review, not just taken from the manifest) | Met |
| Design Review Condition: message format preserved | `Failed to get booking. Status: ${response.status()}` unchanged in `BookingAPI.ts` | Met |
| ADR-003 (scope discipline) | `git diff` confirms only `getBooking()`'s non-200 branch changed; all other `BookingAPI` methods byte-for-byte unchanged | Met |
| ADR-004 (never call `.json()` in failure branch) | Failure branch uses `.text()` + guarded `JSON.parse`; success branch's `.json()` call untouched | Met |

## Human Approval
- Approved by: user
- Adjustments: none
