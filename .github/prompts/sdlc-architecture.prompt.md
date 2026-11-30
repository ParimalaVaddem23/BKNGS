---
description: "Phase 2 – Produce design_spec.md from problem_spec.md."
name: "sdlc-architecture"
argument-hint: "TICKET [optional: codebase path for retroactive mode]"
agent: "sdlc-architecture"
---

Run the architecture phase for ticket `${input:ticket:BOOK-1}`.

Inputs:
- Required: `docs/artifacts/${input:ticket:BOOK-1}/problem_spec.md`. If missing, HALT and report the missing artifact.
- Optional codebase path to analyze (blank = pure design): `${input:codebasePath:}`
- Optional design review feedback: if `docs/artifacts/${input:ticket:BOOK-1}/design_review.md` exists with verdict `reject`, treat it as feedback and address every blocking issue.

Produce `docs/artifacts/${input:ticket:BOOK-1}/design_spec.md`.
- Include a `## Meta` section with `codebase_analyzed` (true/false) and `codebase_location` when applicable, because the design-review agent reads these.
- Cover components (`COMP-###`), data flow, API contracts, technology decisions with rationale, testing strategy, and implementation guidelines.
- Trace every REQ/AC from problem_spec.md to a component.

Do not write implementation code. Stop after the artifact and report.