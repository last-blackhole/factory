# Current state of the Software Factory

日本語: [factory-status.md](factory-status.md)

## What the Software Factory is

Last Blackhole is a product where people decide what to build (or not build) and hand that decision to a Software Factory.

We do not host the Software Factory. The user's own coding agent (Claude Code, Codex, etc.) becomes the factory by loading the decision prompt, the repository's `AGENTS.md` and its CI. This repository is built the same way.

## Status by development phase

"What counts as working" means that one decision passes through the phase without a person filling gaps by hand, and leaves evidence that it passed. Status is measured against that bar and is one of three: working, partial, not started. "Working today" lists only what is on main and has been run and confirmed.

| # | Phase | What counts as working | Status | Working today | Not there yet |
|---|---|---|---|---|---|
| 01 | Specification and requirements | An initiative with no evidence cannot be agreed. Every agreed decision states whose behavior should change and how that is measured | Partial | An API and screen that record built / not built / removed decisions with the reason and the target outcome. The rule "do not build what does not connect to an outcome" (`AGENTS.md`) | A screen that links incoming signals to initiatives. A Decision room for comparing options by score and agreeing (designed only) |
| 02 | Design | Before deciding, the product impact of each option can be compared. The chosen option and the reason stay with the decision | Partial | Lint rules that enforce how UI components and colors are used | A pre-build comparison of product impact: the number of entry points, concepts, settings and actions (designed only) |
| 03 | Code generation and AI agents | Handing over an agreed decision as a prompt makes the coding agent open a PR that carries the decision ID. Nobody adds to the prompt by hand | Partial | A coding agent implements according to `AGENTS.md` and opens a PR. Outward-facing steps (merge, deploy) wait for human approval | A "Copy" button that hands over a decision as a prompt. An MCP server that hands over decisions and receives results |
| 04 | Testing and QA | CI decides pass/fail, not the agent. A PR whose hypothesis's behavior event does not fire is rejected | Partial | Typecheck, tests and build run before push and in CI. CI fails when test coverage of the lines changed in a PR is under 80% | A CI check that the behavior event fires. Simulated users: persona agents that operate the UI and are judged by behavior. Verification in a session separate from generation |
| 05 | Code review and security | Nothing reaches main without human review, and that is enforced by settings, not by convention | Partial | Every change goes through a PR that a person reviews and merges. Secret scanning (before commit and in CI). Detection of vulnerable dependencies, with fix PRs | Enforced protection of main (today it is a convention we follow). Automated AI review. App authentication (the app holds only made-up data) |
| 06 | Deployment and infrastructure | Everything from merge to production is automatic, and failures are reported | Working | A merge to main runs tests, database migrations and the deploy, then reports the result to Slack. Each PR gets a preview environment. Infrastructure is managed with Terraform and applied from CI | Feature flags |
| 07 | Operations and monitoring | For a shipped feature, we can answer with numbers, on the judgment date, whether the expected behavior appeared | Not started | Deploy success/failure notifications only | Error monitoring. Tracking of user behavior events. Judging whether the expected behavior appeared |
| 08 | Maintenance and migration | A feature that did not produce the expected behavior becomes a removal decision, then a removal PR, and the history is kept | Partial | Dependency update PRs are opened automatically. Database changes ship in stages so that deployed code keeps working | A flow for removing features that did not produce the expected behavior |

## What comes next

The Decision room and the "Copy" button: hand an agreed decision to a coding agent and get back a PR that carries the decision's ID.
