---
description: "Phase 4 – Build implementation_plan.md from approved artifacts and create the feature branch."
name: "sdlc-impl-planning"
argument-hint: "TICKET"
agent: "sdlc-impl-planning"
---

Create the implementation plan for ticket `${input:ticket:BOOK-1}`.

Read from `docs/artifacts/${input:ticket:BOOK-1}/` in this order: `design_spec.md`, `design_review.md`, `problem_spec.md`.
- If any is missing, HALT and report it.
- If the design_review.md verdict is `reject`, HALT and route back to `@sdlc-architecture`.

Steps:
1. Build the ordered file list from `design_spec.components[]` and verify paths and patterns against the codebase.
2. Compute dependencies and wave assignments (`inline` for 8 files or fewer, otherwise `waves`).
3. Map every REQ/AC to at least one file and flag unmapped requirements.
4. Assign a runnable verify command to each file and identify the baseline test command.
5. Combine the design review conditions, assumptions and edge cases into the Risks table.
6. Present the draft summary in chat and wait for `approved`.
7. Write `implementation_plan.md` using the agent's template, then validate it (or say validation was skipped).
8. Create the branch `${input:ticket:BOOK-1}-<short-description>` (lowercase, hyphenated, at most 4 words) and commit only the plan.

Do not write implementation code. Stop after the branch and commit are confirmed.