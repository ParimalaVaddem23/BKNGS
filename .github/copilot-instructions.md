# Copilot Instructions

Apply to all chats and agents in `.github/agents/`. An agent's own file wins on conflict.

## Context
- TypeScript/JavaScript (Node.js, Playwright) and Java. One Jira ticket at a time.
- Follow the pipeline; don't skip phases or do another phase's job.

## SDLC Pipeline — Step Order

| # | Phase | Agent | Artifact(s) in `docs/artifacts/<TICKET>/` |
|---|---|---|---|
| 1 | Requirements | `@sdlc-requirements` | `problem_spec.md` |
| 2 | Architecture | `@sdlc-architecture` | `design_spec.md` |
| 3 | Design review | `Design Review Critic` (subagent) | `design_review.md` |
| 4 | Impl planning | `@sdlc-impl-planning` | `implementation_plan.md` |
| 5 | Implementation | `@sdlc-implementation` | code, tests, `impl_manifest.md` |
| 6 | Code review | `@code-review` + `@sdlc-review-fix` | `code_review.md`, `Review Fixes (Round N)` in manifest |
| 7 | PR creation | `@pr-creation` | pull request |

`@sdlc` runs all phases: `<TICKET>`, `resume <TICKET>`, `status <TICKET>`, `from <phase> <TICKET>`.

## Artifacts and state
- State: `.vscode/sdlc-checkpoints/<TICKET>/pipeline_state.json`, written only by `@sdlc`.
- Only the owning agent writes an artifact; others read only. Update in place, no `_v2` copies.
- Missing input artifact: halt, name the file and the phase to run first.
- Never invent ticket IDs, requirements, results or reviewers; use `N/A` or ask.

## Working Rules
- Ask clarifying questions before finalizing requirements when the source material is ambiguous.
- Trace requirements to architecture, implementation tasks, tests, and PR notes.
- Prefer small, reviewable changes and keep generated content explicit about assumptions and open questions.
- Never include secrets, access tokens, or private URLs in generated documentation.

## Approvals and limits
- Phases 1, 4, 6 wait for an explicit `approved` before writing. Phase 7 (`@pr-creation`) waits for an explicit confirmation before staging, committing, and pushing. Never approve for the user.
- Requirements clarification: max 3 rounds.
- Design loop: max 3 iterations, then `escalation_required: true` in `design_spec.md`.
- Review loop: `max_review_iterations` 3, then escalate to a human; no more `@sdlc-review-fix` without their decision.

## Requirements source
- `@sdlc-requirements` uses the REST fetch-jira-confluence skill (no MCP) or a local file: `@sdlc-requirements <TICKET> <PATH>`.
- Never assume scope, security, performance or error-handling details that weren't stated or approved.

## Git
- PRs via GitHub MCP (gh only if MCP is unavailable); regular, never draft.

## Verification and style
- Never weaken or delete tests, or claim a pass without evidence.
- Match neighbouring code. Minimal comments. Change only what the plan or finding says; leave `NO_CHANGE` files alone.