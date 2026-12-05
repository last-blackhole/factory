# c0mpiled-15: SanFransokyo #3

<p align="center">
  <a href="https://c0mpiled-kfc.taikid16.workers.dev"><strong>▶ Try it live: c0mpiled-kfc.taikid16.workers.dev</strong></a>
</p>

[![Last Blackhole: Signals](docs/images/signals.png)](https://c0mpiled-kfc.taikid16.workers.dev/signals)

Hackathon project for [c0mpiled-15: SanFransokyo #3](https://luma.com/tptokyo2026_c0mpiled15) (Transpose Japan Summit 2026).

- **Date:** 2026-12-05 (Sat) 12:00–21:30 JST
- **Venue:** DG Dragon Gate, Shibuya, Tokyo
- **Team:** 2–4 members

## Theme

Build an AI agent-powered **Software Factory** that automates or reinvents one or more stages of the SDLC
(spec, design, codegen, testing/QA, review/security, deploy/infra, ops/monitoring, maintenance/migration),
and use it to build a product tackling a challenge from YC's Requests for Startups (Winter 2027).

## Screens

Every screen runs on made-up demo data for Callwell, an AI agent for insurance call centers.

| | |
|---|---|
| [![Signals](docs/images/signals.png)](https://c0mpiled-kfc.taikid16.workers.dev/signals)<br>**[Signals](https://c0mpiled-kfc.taikid16.workers.dev/signals)**: customer voices and usage data, linked to the initiatives they support, with a RICE ranking | [![Decision room](docs/images/decision-room.png)](https://c0mpiled-kfc.taikid16.workers.dev/decision-room)<br>**[Decision room](https://c0mpiled-kfc.taikid16.workers.dev/decision-room)**: compare each initiative's options by RICE and UI change, then choose |
| [![Org Ontology](docs/images/org-ontology.png)](https://c0mpiled-kfc.taikid16.workers.dev/org-ontology)<br>**[Org Ontology](https://c0mpiled-kfc.taikid16.workers.dev/org-ontology)**: the customer's work and the product as objects and relations | [![World Ontology](docs/images/world-ontology.png)](https://c0mpiled-kfc.taikid16.workers.dev/world-ontology)<br>**[World Ontology](https://c0mpiled-kfc.taikid16.workers.dev/world-ontology)**: data models of existing services, compared side by side |

## Live deployment

Merging a PR into `main` deploys these (ADR 0041, 0048).

| | URL | |
|---|---|---|
| **App** | **https://c0mpiled-kfc.taikid16.workers.dev** | Web app (React SPA) |
| MCP server | https://c0mpiled-kfc.taikid16.workers.dev/api/mcp | Handoff MCP server (ADR 0049). `report_result` needs a per-workspace API key (ADR 0050, 0052) |
| Developer Docs | https://c0mpiled-kfc-dev-docs.taikid16.workers.dev | Developer docs (Blume), Japanese and English |

## Product introduction

**[Last Blackhole](https://c0mpiled-kfc.taikid16.workers.dev/last-blackhole/)** (日本語 / English)

The product introduction and interactive demos, imported from the [Claude artifact](https://claude.ai/artifact/M4x8oDYRYgSbD8mzFP28fU).
The static pages live in `apps/web/public/last-blackhole/` and are served by the app’s Worker. The demos use fictional data; contact forms do not send or store submissions.

## Factory overview

**[Software Factory: where it stands](https://c0mpiled-kfc.taikid16.workers.dev/factory-overview.html)** (日本語 / English)

One architecture picture of the factory: the BYOF (Bring Your Own Factory) and BYOA (Bring Your Own Agent) concept, and which parts work today.
The page is `apps/web/public/factory-overview.html`, served by the app's Worker.

## Run locally

Web (`apps/web`, React + Vite) and API (`apps/api`, Hono) run as one Cloudflare Worker (ADR 0040).
Locally, the D1 database is simulated on disk, so no Cloudflare account is needed.

Prerequisite: [mise](https://mise.jdx.dev/). It installs the pinned Bun and Node.js (`mise.toml`).
The cf CLI runs on Node.js, and the scripts pick it up through `apps/web/cf-node.sh` (ADR 0039).

```bash
mise install   # Bun, Node.js, and the other pinned tools
bun install    # dependencies and Git hooks
```

Then, from `apps/web`:

```bash
cd apps/web
bun run migrate:local   # apply packages/db/migrations to the local D1 (first time, and after new migrations)
bun run dev             # start the dev server
```

Open the URL Vite prints (usually http://localhost:5173/; it takes the next free port if 5173 is in use).

- `/` serves the web app, and `/api/*` the API. Check the API with `curl http://localhost:5173/api/health`
- The local database lives in `apps/web/.cloudflare/state/`. Delete that folder to start from an empty database, then run `bun run migrate:local` again
- If `bun --version` is not 1.4.5, your shell is not using mise's Bun. Activate mise in your shell, or prefix commands with `mise exec --`

## Submission (due 19:45 JST)

- [ ] 90-second demo video
- [ ] GitHub URL (this repo)

## Schedule

| Time (JST) | |
|---|---|
| 12:00–14:00 | Registration & team building |
| 14:00–14:30 | Opening |
| 14:30–19:45 | Build |
| 19:45 | Submission deadline |
| 19:45–21:15 | Judging |
| 21:15–21:30 | Awards |
