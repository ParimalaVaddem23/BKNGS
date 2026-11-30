---
description: "Fix the findings in code_review.md, verify, commit locally, and return for re-review."
name: "sdlc-review-fix"
argument-hint: "TICKET"
agent: "sdlc-review-fix"
---

Apply the review fixes for ticket `${input:ticket:BOOK-1}`.

Source of truth: the `## Fix Worklist for @sdlc-review-fix` and `### Fix Instructions` sections of `docs/artifacts/${input:ticket:BOOK-1}/code_review.md`.

HALT if:
- code_review.md is missing, the verdict is `approve`, or no findings are outstanding.
- The Review Round is 3 or more with findings outstanding and no explicit human authorization recorded under `## Human Approval`.
- You are on main/master, or there are unrelated uncommitted changes.

Steps:
1. Baseline: run `npx playwright test` and `npx tsc --noEmit` and record the counts. Never print .env values or tokens.
2. Work through the worklist in order (Critical, then Major, then Minor). For each item, re-verify the issue at File:Line and make only the Required change within its Files to change. Then run its Verify by check.
3. If an item has a User action (credential rotation, history rewrite), apply the part you can and flag the rest for me. If a finding looks wrong, record `Not fixed` with the reason instead of skipping it silently.
4. Run the Fix Instructions verification commands and compare with the baseline. No regressions.
5. Commit locally, one commit per finding or logical group, with IDs in the message, e.g. `fix(<TICKET>): untrack .env (C-001)`.
6. Append `## Review Fixes (Round N)` to impl_manifest.md with one row per worklist item, and commit it.

Constraints: no push, no history rewrite, no edits outside the worklist, do not modify code_review.md, do not self-approve.
Stop after reporting, and tell me to run `/code-review ${input:ticket:BOOK-1}` for re-review.