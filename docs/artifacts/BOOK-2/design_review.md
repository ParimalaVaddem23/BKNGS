---
artifact: design_review
ticket: BOOK-2
reviewer: design-review-critic
review_date: 2026-12-01
mode: B (codebase validated; see Meta Gap finding)
---

# Design Review — BOOK-2

## Meta

| Property | Value |
|----------|-------|
| Ticket | BOOK-2 — Retrieve Booking Using Non-Existing Booking ID |
| Reviewer | design-review-critic |
| Review Date | 2026-12-01 |
| Inputs | `docs/artifacts/BOOK-2/problem_spec.md`, `docs/artifacts/BOOK-2/design_spec.md`, `docs/artifacts/BOOK-2/requirements.md` |
| Declared Mode (design_spec.md Meta) | Not specified — no `codebase_analyzed` / `codebase_location` fields present |
| Actual Mode (as reviewed) | **B (Retroactive-equivalent)** — the design spec's "Current Architecture" (§3) makes specific, falsifiable claims about existing files (`tests/pom/BookingAPI.ts`, `tests/fixtures.ts`, `tests/interfaces/types.ts`, `tests/BOOK-1.spec.ts`). These were independently verified against the actual repository (see Codebase Validation below). |

---

## Summary

BOOK-2's design is **sound, well-reasoned, and appropriately scoped** for a single negative-path API test. The spec correctly identifies that the existing `BookingAPI.getBooking()` discards status code and body on failure, making AC2/AC3 unverifiable without a structured error type, and proposes a minimal, backward-compatible enhancement (`BookingAPIError`) to fix this. All five ADRs show genuine alternatives analysis with honest trade-offs, the backward-compatibility argument is verified accurate against the real codebase, and AC1–AC4 all map cleanly to concrete test assertions. The design is **approved with concerns**: the concerns are about documentation hygiene (missing Meta codebase-analysis flags), long-term fragility of the fixed-sentinel strategy on a shared public demo API, a untested assumption about current ID ranges, and the absence of any flakiness/retry consideration for a live third-party dependency. None of these rise to a blocking architectural flaw; all have low-cost mitigations that can be applied during or shortly after implementation.

---

## Codebase Validation

Mode B treatment applied because §3 ("Current Architecture") makes specific claims verifiable against the repo. Findings:

| Claim in design_spec.md | Verified Against | Result |
|---|---|---|
| `getBooking()` throws plain `Error` with `Failed to get booking. Status: ${status}` on non-200, discards body | `tests/pom/BookingAPI.ts` (lines ~39–47) | ✓ Accurate |
| `deleteBooking()` cleanup in BOOK-1 reads `.message` in a `catch` | `tests/BOOK-1.spec.ts` (`finally` block) | ✓ Accurate — confirms ADR-003's "blast radius" claim is correct |
| `authToken` fixture is lazily evaluated and only triggers its `/auth` POST when destructured | `tests/fixtures.ts` | ✓ Accurate (fixture body only runs when `{ authToken }` is destructured by a test) |
| `GetBookingResponse extends BookingData` with fields `firstname, lastname, totalprice, depositpaid, bookingdates, additionalneeds` | `tests/interfaces/types.ts` | ✓ Accurate |
| `getBooking()` is unauthenticated (no `authToken` check) unlike `updateBooking`/`deleteBooking`/`partialUpdateBooking` | `tests/pom/BookingAPI.ts` | ✓ Accurate |
| `playwright.config.ts` has no retry configuration | `playwright.config.ts` | ✓ Confirmed (no `retries` key) — relevant to Missing Considerations below |

**No divergence found.** The design spec's description of current-state architecture is accurate — no ghost components, no missing layers, no stale references.

**Finding (process, non-blocking):** The design spec's YAML frontmatter and `## Meta` table do not declare `codebase_analyzed: true` / `codebase_location`, despite §3 clearly being the product of actual codebase inspection (exact line-level behavior, exact file paths, exact existing test's cleanup logic quoted). This is a documentation-convention gap, not a content gap — the analysis was done, just not declared. **Recommendation:** add the `codebase_analyzed`/`codebase_location` fields to the Meta section for future tickets so review mode can be determined without independent re-verification.

---

## Architectural Review

**Component clarity:** All 6 components (COMP-001 through COMP-006) have distinct, non-overlapping responsibilities. The ENHANCE/NEW/NO_CHANGE classification is precise and each component's change (or non-change) is individually justified. No ambiguity found.

**Data flow:** The Arrange→Act→Assert flow is linear and has no circular dependencies. The one subtlety — that `getBooking()`'s success/failure branches diverge into different downstream types (`GetBookingResponse` vs. `BookingAPIError`) — is explicitly diagrammed and does not introduce hidden coupling.

**Scalability:** Not materially applicable to a single test case; the design correctly scopes this out (no performance/concurrency goals per problem_spec.md Non-Goals).

**Technology choices:** No new dependencies introduced (`new_dependencies: 0`). Reuses Playwright's `APIRequestContext`, native `Error` subclassing, and existing POM conventions. No mismatches.

**Finding — Shared-infrastructure modification for a single-ticket need:** `BookingAPI.getBooking()` is production-like shared test infrastructure, consumed by every current and future test that calls it (currently only BOOK-1). Changing its failure-mode *type* (even in a backward-compatible way) to satisfy one ticket's assertions is a reasonable trade-off, but it does mean this ticket's blast radius extends beyond `tests/BOOK-2.spec.ts` into a file another ticket's regression suite depends on. The design mitigates this well (ADR-003's narrow scoping, explicit regression re-run of BOOK-1 in Phase 3, verified backward-compatible via `extends Error`). **No action required** beyond what's already planned (Phase 3 regression check) — flagged here only so the regression run is treated as a hard gate, not optional, before merge.

---

## Assumption Challenges

| # | Assumption | Validity | Risk if it breaks | Mitigation present? |
|---|---|---|---|---|
| 1 | restful-booker booking IDs are a small incrementing counter, so `999999999` will never collide | Plausible, consistent with widely-known restful-booker behavior, but **not empirically confirmed in the design** (only in problem_spec's generic assumption) | If this public, heavily-used demo API's counter ever reaches 9-digit values (shared across *all* public users of the demo, accumulating indefinitely over years), the sentinel could theoretically collide, causing an intermittent false failure (not false pass — ADR-001 covers that direction) | Partial — design acknowledges collision would "fail loudly" (good), but does not note that no one has verified the *current* max ID before fixing `999999999` as safe. Low risk today; monitor over the test suite's lifetime. |
| 2 | The 404 response body is empty or non-JSON (never a 2xx-shaped JSON booking echo) | Reasonable per restful-booker's known public behavior; explicitly deferred to implementation-time confirmation (FLAG-002) | If the body were e.g. a JSON `{ "error": "Not found" }`, the design still handles it correctly (guarded parse + field-absence check), so even an assumption-break doesn't break the design | ✓ Well mitigated — this assumption-break is actually handled by design, a strength worth noting |
| 3 | Live third-party API (`restful-booker.herokuapp.com`) is reliably available and fast enough for CI without retries | Implicit, unstated. `playwright.config.ts` has zero retry configuration (confirmed) | restful-booker is a shared public demo service known to the community for occasional slowness/downtime; a transient 500/timeout would make this test flaky and non-deterministic, with a confusing failure (`instanceof BookingAPIError` true but `status !== 404`, or a raw network error) | Not addressed — see Missing Considerations |
| 4 | No authentication required for GET /booking/{id} | Confirmed both in problem_spec and verified directly against `BookingAPI.ts` (no authToken check in `getBooking`) | N/A — already verified true | ✓ Valid, verified |
| 5 | `authToken` fixture never executes if not destructured | Confirmed against Playwright's documented lazy-fixture semantics and `fixtures.ts` implementation | N/A | ✓ Valid, verified |

---

## Complexity Concerns

**Finding — New error class + method enhancement vs. simplest possible alternative:** ADR-002's alternatives table considers (A) typed error [selected], (B) string-parsing the existing message, (C) a parallel non-throwing method. It does **not** evaluate a fourth, simpler option: bypass the POM's `getBooking()` entirely for this one negative test and call `apiRequest.get('/booking/999999999')` directly inside `BOOK-2.spec.ts`, asserting on the raw `APIResponse` (`response.status()`, `response.text()`) without touching `BookingAPI.ts` at all. This would have delivered AC1–AC4 with **zero changes to shared test infrastructure** and zero regression risk to BOOK-1.
- *Why the chosen approach may still be fine:* problem_spec.md's Assumptions state the test should "follow the same POM/fixtures structure as BOOK-1," which can reasonably be read as a constraint favoring POM-method usage over raw `apiRequest` calls, and the design's choice also sets up a reusable pattern (FLAG-001) for future negative-path tickets.
- *What should be done:* No rework required, but ADR-002's alternatives table should have included this option (even if rejected for the stated POM-consistency reason) so the trade-off is visible to reviewers rather than only inferable from problem_spec.md's phrasing. **Recommendation: non-blocking — add this alternative retroactively to the ADR for completeness, or note it in the PR description.**

**Finding — Speculative generality (mild):** `BookingAPIError` is explicitly designed/pitched as reusable "for any future negative-path ticket in the BOOK-* series (e.g., 401/403/500 scenarios)" (§4, Design Overview) and FLAG-001 recommends extending it to other methods later. This is a mild YAGNI tension — the class is justified by *this* ticket's needs (status + body capture), but its generality is partly motivated by hypothetical future tickets that don't yet exist. This is low-risk because the class itself is trivial (4 fields, no logic), so the "speculative" cost is nearly zero. **No action required** — flagged only for completeness; this is a case where speculative generality is cheap enough not to matter.

**Verdict on complexity overall:** Proportionate. The design does not introduce unnecessary layers of indirection; the new class is a plain data-holder, and the one enhanced method retains its original signature and success-path behavior unchanged.

---

## Alternative Approaches

Already covered inline in ADR-001 through ADR-005's own alternatives tables, which are genuinely substantive (not rubber-stamped "alternative considered and rejected for no real reason"). The one gap is the "bypass POM entirely" option noted above under Complexity Concerns. No other simpler viable alternative was found during this review that the design spec missed.

---

## Missing Considerations

**1. Flakiness / retry strategy for a live third-party dependency (Missing — non-blocking, pre-existing)**
- **Issue:** This test (like BOOK-1) hits a real, publicly-shared, free-tier Heroku-hosted demo API with no retry configuration anywhere in `playwright.config.ts` and no test-level retry/backoff logic in the design.
- **Why it matters:** A transient 500, timeout, or cold-start delay from the free Heroku dyno would cause a false test failure indistinguishable (from a CI dashboard view) from a genuine regression, eroding trust in the suite over time.
- **Recommendation:** Not a blocker for BOOK-2 specifically (this is a pre-existing condition shared with BOOK-1, not introduced by this ticket), but worth raising as a suite-wide follow-up: consider `retries` in `playwright.config.ts` for CI, or an explicit note in the test that a 500 is a known-possible transient failure mode distinct from the 404 contract violation it's designed to catch.

**2. No empirical confirmation step for "current max booking ID" before hardcoding `999999999`**
- **Issue:** ADR-001 asserts IDs are "typically well under 6 digits at any point in time" without a cited verification step (e.g., a one-time manual `GET /booking` check during design, or a note to do so during implementation).
- **Recommendation:** Add a one-line implementation note (similar to FLAG-002's treatment of body shape) instructing the implementer to sanity-check the current ID range once during Phase 4, for documentation/confidence purposes — cheap insurance, not a redesign.

**3. Message-format preservation for `BookingAPIError` not explicitly specified**
- **Issue:** The original `Error` message was `Failed to get booking. Status: ${status}`. The new `BookingAPIError(message, status, rawBody, parsedBody)` constructor takes `message` as a free parameter but the design doesn't state whether the exact original string is preserved.
- **Why it matters:** Low risk today (no current consumer parses this message), but worth locking down explicitly so a future contributor doesn't silently change wording and break some yet-unwritten string-matching test.
- **Recommendation:** Non-blocking — add one sentence to CR-002 checklist: "message format preserved as `Failed to get booking. Status: ${status}` for continuity."

**4. Operational/CI observability** — Appropriately out of scope for a single test ticket; no gap found beyond what's already covered by Playwright's built-in HTML/list reporters already configured in `playwright.config.ts`.

**5. Security section thoroughness vs. proportionality** — The 5-item OWASP-mapped security review (§11) is thorough but maps categories like A02 (Cryptographic Failures) and A09 (Logging/Monitoring) onto a scenario explicitly marked "N/A" and "informational, low actual risk" within the same entries. This is not harmful, but it is a case of process overhead slightly exceeding the actual risk surface of a single GET-only, unauthenticated, public-demo-API test. **No action required** — better to over-document than under-document for a review artifact, but future tickets of this size could use a lighter-weight security section.

---

## Design Quality Assessment

- Component responsibilities: clear, non-overlapping — **strong**
- Data flow: linear, no circular dependencies, no hidden coupling — **strong**
- ADR quality: all 5 ADRs show genuine alternatives with honest cons for the selected option, not just the rejected ones — **strong**
- Backward compatibility: claims independently verified true against the actual codebase — **strong**
- AC traceability: AC1–AC4 each map to a specific, named assertion in the test design — **strong**
- Scope discipline: ADR-003 explicitly and correctly resists scope creep into unrelated POM methods — **strong**
- Gaps: Meta documentation convention (codebase_analyzed flag), sentinel ID long-term fragility, flakiness/retry strategy, minor ADR-002 alternatives-table completeness — **moderate, all non-blocking**

---

## Positive Aspects

- **Honest, substantive ADRs.** Each ADR's alternatives table includes real cons for the *selected* option (e.g., ADR-003 explicitly states "other methods remain inconsistent... until addressed" as a cost of the chosen scope), rather than only strawmanning the rejected alternatives. This is uncommon and commendable rigor.
- **AC4 ("no unhandled exception masking the assertion") is treated as a first-class design driver**, not an afterthought — ADR-004 and ADR-005 both derive directly from it, and the failure mode for a sentinel collision (silent pass vs. loud, named assertion failure) is explicitly designed for.
- **Backward compatibility claims are accurate.** Independent verification against the real `tests/pom/BookingAPI.ts` and `tests/BOOK-1.spec.ts` confirms every specific claim in §13 (the untouched `deleteBooking()` cleanup catch, the unaffected success path, the lazy `authToken` fixture).
- **Scope discipline.** ADR-003's refusal to touch unrelated `BookingAPI` methods, and the explicit Non-Goals alignment throughout, shows restraint rather than opportunistic over-engineering (with the single mild exception noted under Complexity Concerns).
- **Rollback plan is concrete and minimal** (§13): three-file revert, clearly stated.

---

## Review History

No prior review iterations found for BOOK-2 in `docs/artifacts/BOOK-2/`. This is the first design review pass.

---

## Sign-Off

**Verdict:** `approve_with_concerns`

**Overall Score:** 84 / 100

**Critical findings:** 0

**Blocking issues:** 0

**Concerns requiring follow-up (non-blocking, tracked):**
1. Add `codebase_analyzed: true` / `codebase_location` to design_spec.md Meta for process consistency (documentation only).
2. Add a one-line implementation note to sanity-check the current restful-booker max booking ID before/during Phase 4, confirming `999999999` remains a safe sentinel.
3. Treat the Phase 3 regression re-run of `BOOK-1.spec.ts` as a hard merge gate, not optional, given the shared-infrastructure change to `getBooking()`.
4. Consider (separately, suite-wide, not blocking BOOK-2) adding Playwright `retries` configuration to reduce false failures from the public restful-booker demo host's known occasional flakiness.
5. Explicitly state in implementation that `BookingAPIError`'s `message` preserves the original string format (`Failed to get booking. Status: ${status}`) for continuity.

Design is ready for implementation; the above items can be addressed inline during implementation/code review rather than requiring a design re-iteration.
