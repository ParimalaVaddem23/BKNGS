---
description: "Phase 3 – Critically review design_spec.md and write design_review.md with a verdict."
name: "sdlc-design-review"
argument-hint: "TICKET"
agent: "Design Review Critic"
---

Review the design for ticket `${input:ticket:BOOK-1}`.

Load from `docs/artifacts/${input:ticket:BOOK-1}/`:
- `problem_spec.md`
- `design_spec.md`
If either is missing, stop and report. No partial reviews.

Steps:
1. Read `## Meta` in design_spec.md to pick the mode. Mode A (`codebase_analyzed` false or missing) reviews the spec only. Mode B (true) also validates against the code at `codebase_location`.
2. Review these dimensions: architecture, assumptions, complexity, alternatives, missing considerations (errors, testing, ops, security, performance).
3. Give every finding what / why / recommendation. Include a Positive Aspects section. A review with zero findings is not acceptable.
4. Score 0–100 and choose a verdict: `approve`, `approve_with_concerns`, or `reject`.
5. Write `docs/artifacts/${input:ticket:BOOK-1}/design_review.md` with the required sections: Meta, Summary, Findings, Sign-Off.

Constraints: read and search only. Do not run commands, modify the design, or write code.
If the verdict is `reject`, end with the BLOCKING ISSUES routing note for `@sdlc-architecture`.