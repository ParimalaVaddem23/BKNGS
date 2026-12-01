---
description: "Phase 6 – Review a ticket, files, folder or PR; findings go through a human gate before code_review.md is written."
name: "code-review"
argument-hint: "TICKET | path | folder | PR#<n>"
agent: "code-review"
---

Review target: `${input:target:BOOK-1}`

Resolve the target:
- Ticket ID: read `docs/artifacts/<TICKET>/impl_manifest.md` for the file list, plus implementation_plan.md, design_spec.md and problem_spec.md for intent.
- File or folder: read directly and use `git diff` for context.
- `PR#<n>`: use `gh pr view` and `gh pr diff`.
If the target is missing or empty, HALT and say what is missing.

Rules:
- If `code_review.md` already exists, this is a re-review. Verify each prior finding with evidence, check the fix diff for regressions, and increment the round. Label anything old that was missed as `Missed in round <N>`.
- Round 1 must be exhaustive. Apply every row of both checklists (general and Playwright/JS) to every file in scope and trace every path for sensitive values. Also check repo hygiene (.gitignore, tracked .env, dependencies).
- Every finding needs Location (line-verified), Severity, Category, Issue, Required change, Files to change, Verify by, and User action.
- Use read-only commands only. Never modify code.

Gate (mandatory): present the draft (counts, proposed verdict, Completeness check, findings, Fix Worklist preview) and wait for an explicit `approved`, `drop <id>` or `downgrade <id> <severity>`. Write `docs/artifacts/<TICKET>/code_review.md` only after approval.

Routing after approval:
- Open Critical/Major findings and round below 3: tell me to run `/sdlc-review-fix`.
- Open Critical/Major findings and round 3 reached: escalate to a human, with no further automated fixes.
- No open Critical/Major findings (open Minors, if any, are deferred): tell me to run `/pr-creation`.