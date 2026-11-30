---
description: "Phase 5 – Execute implementation_plan.md: write code and tests, verify, commit locally, write impl_manifest.md."
name: "sdlc-implementation"
argument-hint: "TICKET"
agent: "sdlc-implementation"
---

Implement ticket `${input:ticket:BOOK-1}` strictly from its plan.

Preconditions (HALT if any fail):
- `docs/artifacts/${input:ticket:BOOK-1}/` contains `implementation_plan.md`, `design_review.md`, `design_spec.md`, `problem_spec.md`.
- Current branch is the feature branch `${input:ticket:BOOK-1}-*`, not main/master (check with `git branch --show-current`).
- design_review.md verdict is not `reject`.
- No unrelated uncommitted changes.

Steps:
1. Run the plan's baseline command and record pass/fail counts before changing anything.
2. Execute each step in plan order (finish and verify a wave before the next). Touch only the file named in the step, and run its Verify command.
3. Resolve every Design Review Condition and record how it was resolved.
4. Cover every acceptance criterion with at least one test or assertion.
5. Work through the Non-Functional Hardening tasks: tick `[x]` or mark `N/A — <reason>`, and commit the plan checkbox edit.
6. Run the full suite plus `npx tsc --noEmit`. No regressions against the baseline.
7. Write and commit `docs/artifacts/${input:ticket:BOOK-1}/impl_manifest.md`.

Constraints: commits stay local. No push, merge or force-push. No secrets. Never weaken tests. Do not open a PR or review your own work.
Stop after the manifest. The next step is `/code-review`.