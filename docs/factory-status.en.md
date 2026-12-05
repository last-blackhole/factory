# Current state of the Software Factory

日本語: [factory-status.md](factory-status.md)

## What the Software Factory is

Last Blackhole is a product where people decide what to build (or not build) and hand that decision to a Software Factory.

We do not host the Software Factory. The user's own coding agent (Claude Code, Codex, etc.) becomes the factory by loading the decision prompt, the repository's `AGENTS.md` and its CI. This repository is built the same way.

## Status by development phase

"What counts as working" means that one decision passes through the phase without a person filling gaps by hand, and leaves evidence that it passed. Status is measured against that bar and is one of three: working, partial, not started. "Working today" lists only what is on main and has been run and confirmed.

| # | Phase | What counts as working | Status | Working today | Not there yet |
|---|---|---|---|---|---|
| 01 | Specification and requirements | An initiative with no evidence cannot be agreed. Every agreed decision states whose behavior should change and how that is measured | Working | A screen (Signals) that links incoming signals to initiatives as evidence. In the Decision room, an initiative cannot be agreed until four checks pass (user story, alignment, reuse of what exists, and evidence), and a decision to build also needs a measurement (behavior event and threshold). Built / not built / removed decisions are recorded in the Ledger with the reason and the target outcome. The rule "do not build what does not connect to an outcome" (`AGENTS.md`) | Links from initiatives to Objectives and Key Results (ADR 0036) |
| 02 | Design | Before deciding, the product impact of each option can be compared. The chosen option and the reason stay with the decision | Partial | Side-by-side RICE scores per option in the Decision room. Lint rules that enforce how UI components and colors are used | A pre-build comparison of product impact: the number of entry points, concepts, settings and actions (designed only) |
| 03 | Code generation and AI agents | Handing over an agreed decision as a prompt makes the coding agent open a PR that carries the decision ID. Nobody adds to the prompt by hand | Partial | The Decision room's "Copy" button hands over a decision as a prompt. The MCP server (`/api/mcp`) serves `list_decisions`, `get_decision`, `search_signals` and `report_result`; `report_result` takes a per-workspace API key and stores the result with the decision. A coding agent implements according to `AGENTS.md` and opens a PR. Outward-facing steps (merge, deploy) wait for human approval | A check that the PR title carries the decision ID in the form `[LB-42]` (today only the prompt asks for it). A Decision room view of the results that came back. Launching a cloud coding agent from a Decision room button, so that a PR is opened without anyone's own machine (the implementation went into PR #21's branch through PR #22, and PR #21 is in review for main) |
| 04 | Testing and QA | CI decides pass/fail, not the agent. A PR whose hypothesis's behavior event does not fire is rejected | Partial | Typecheck, tests and build run before push and in CI. CI fails when test coverage of the lines changed in a PR is under 80%. Fallow checks, before push and in CI, for dead code, duplication and complexity that a PR introduces. Playwright end-to-end tests (run locally with `bun run e2e`) | Running the end-to-end tests in CI. A CI check that the behavior event fires. Simulated users: persona agents that operate the UI and are judged by behavior. Verification in a session separate from generation |
| 05 | Code review and security | Nothing reaches main without human review, and that is enforced by settings, not by convention | Partial | The `protect-main` ruleset blocks, by setting, changes to main that skip a PR, force pushes, deletion, and any merge that is not a squash. A PR merges automatically once a person approves it and CI passes (ADR 0047). Secret scanning (Betterleaks, before commit and in CI). Detection of vulnerable dependencies with fix PRs (Dependabot), and dependency update PRs (Renovate) | Required approval and required CI (the ruleset asks for 0 approvals and has no required checks, so a manual merge can go in with neither). Automated AI review. App authentication (the app holds only made-up data) |
| 06 | Deployment and infrastructure | Everything from merge to production is automatic, and failures are reported | Working | A merge to main runs tests, database migrations and the deploy, then reports the result to Slack. Each PR gets a preview environment. Infrastructure is managed with Terraform and applied from CI | Feature flags |
| 07 | Operations and monitoring | For a shipped feature, we can answer with numbers, on the judgment date, whether the expected behavior appeared | Partial | Browser and Worker errors are sent to Sentry (ADR 0053). Deploy success/failure notifications | Tracking of user behavior events (recording them is in review in PR #16; today there is one event, `prompt_copied`). Judging whether the expected behavior appeared |
| 08 | Maintenance and migration | A feature that did not produce the expected behavior becomes a removal decision, then a removal PR, and the history is kept | Partial | Dependency update PRs are opened automatically. Database changes ship in stages so that deployed code keeps working | A flow for removing features that did not produce the expected behavior |

## What comes next

Run one decision all the way through the loop: decide, build, measure, remove. Work in any phase that does not feed that loop is not built this time.

1. 04 and 07: add behavior event tracking (ADR 0013) and fail CI when a PR's hypothesis event does not fire. Recording the events is in PR #16. What is left: a structured threshold, the Gate B judgment, and per-hypothesis end-to-end tests with the CI check
2. 08: turn an initiative whose expected behavior did not appear into a removal decision and a removal PR, and record it in the Ledger
3. 03: take a decision received over MCP all the way to a PR that carries the decision ID, and check that ID in CI
4. 05: add automated AI review (ADR 0022)

Product impact comparison (02) and feature flags (06) are not built this time.
