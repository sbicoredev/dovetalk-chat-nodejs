<p align="center">
  <img src="docs/assets/social-preview.png" alt="Dovetalk: a chat backend built to be read and scaled" width="720">
</p>

# Dovetalk

[![CI](https://github.com/OWNER/dovetalk/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/dovetalk/actions/workflows/ci.yml)
[![CodeQL](https://github.com/OWNER/dovetalk/actions/workflows/codeql.yml/badge.svg)](https://github.com/OWNER/dovetalk/actions/workflows/codeql.yml)
[![codecov](https://codecov.io/gh/OWNER/dovetalk/graph/badge.svg)](https://codecov.io/gh/OWNER/dovetalk)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Dovetalk is a chat app made of a NestJS API, a background worker and a Next.js web client. It was built to show how
the hard parts of a messaging backend work, and to be easy to read. It covers:

- real-time messaging across several API instances
- sends that are safe to repeat
- cursor paging
- one shared dataset that each person sees in their own way
- OpenTelemetry from the API, through Redis and the worker, down to the database

**Live demo:** not deployed yet, but you can run it yourself in two commands (see the quick start below). The planned
hosting is described in [docs/architecture.md](docs/architecture.md).

## What it can do

- **Accounts and sessions.** Register, sign in, or try it as a guest. Access tokens are short-lived, and refresh
  tokens rotate in an `httpOnly` cookie, with reuse detection ([ADR 0016](docs/adr/0016-refresh-token-rotation.md)).
- **Contacts, chats and groups.** Each person can pin, archive, mute and block, and can clear a chat.
- **Messages.** Text, photos, files and voice notes, plus replies, reactions, edits, forwarding, and delete for me or
  for everyone. Uploads go to S3-compatible storage and are served through signed URLs.
- **Statuses** that expire after a day, and live **typing and presence**.
- **Bots** that answer after a believable pause, run by a separate worker. The one-click guest account starts with 14
  contacts, 11 chats and 153 messages, so there is something to look at. A registered account starts empty.
- **A web client** that runs on the real API. The guest account needs no sign-up.

## Screenshots

Taken from the running app (the guest account, with its sample data).

**Chats and groups.** The chat list on the left, with unread counts, pinned chats and online dots, and an open group
chat with replies and a reaction.

<p align="center">
  <img src="docs/assets/screenshots/group-chat.png" alt="The chat list and the Weekend hikers group chat, with a reaction on one message" width="900">
</p>

**Bots answer in real time.** Write to a bot and it shows as typing after about 0.7 s, then replies after about 2.4 s.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/bot-typing.png" alt="Priya Anand is typing after a message was sent"></td>
    <td width="50%"><img src="docs/assets/screenshots/bot-reply.png" alt="Priya Anand's reply has arrived"></td>
  </tr>
  <tr>
    <td align="center">Typing</td>
    <td align="center">Reply</td>
  </tr>
</table>

**Dark mode.**

<p align="center">
  <img src="docs/assets/screenshots/dark-mode.png" alt="The chat view in dark mode" width="900">
</p>

**Statuses and contacts.** A status lasts a day, and the address book is grouped by letter.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/status.png" alt="A status being viewed"></td>
    <td width="50%"><img src="docs/assets/screenshots/contacts.png" alt="The contacts list"></td>
  </tr>
</table>

**Sign in and settings.** Sign in, create an account, or try the demo as a guest. Settings hold your profile, your
preferences and your blocked contacts.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screenshots/login.png" alt="The sign-in page with a Try the demo button"></td>
    <td width="50%"><img src="docs/assets/screenshots/settings.png" alt="The settings dialog"></td>
  </tr>
</table>

**On a phone.** The same app on a narrow screen: the chat list, then the open chat.

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/assets/screenshots/mobile-chats.png" alt="The chat list on a phone" width="300"></td>
    <td width="50%" align="center"><img src="docs/assets/screenshots/mobile-chat.png" alt="An open chat on a phone" width="300"></td>
  </tr>
</table>

## What to look at first

- **Safe repeated sends.** `POST /chats/:id/messages` takes a `clientId` made by the client. Sending it again returns
  the stored message (`200` instead of `201`) and adds nothing, not even an unread count, even when eight requests
  arrive at once. [ADR 0014](docs/adr/0014-idempotency-keys-for-sends.md)
- **Cursor paging.** `GET /chats/:id/messages?before=<messageId>&limit=25` walks back through history using the chat's
  own sequence number. A page costs the same at message 20 as at message 20,000, and paging stays correct when you have
  hidden a message. [ADR 0015](docs/adr/0015-cursor-paging-over-offset.md)
- **Per-viewer projection.** The same message has a different `senderId` and different reaction ids for each person,
  because each person has their own contacts. One `Projector` builds every DTO.
  [ADR 0003](docs/adr/0003-per-viewer-projection.md)
- **Realtime across instances.** Each person's events go to their own socket.io room through Redis. A message sent
  through one API instance reaches a socket on another, and so does an event from the worker. Presence lives in Redis
  with a heartbeat, so people on a crashed instance still go offline. It uses WebSocket only, so no sticky sessions
  are needed.
  [ADR 0009](docs/adr/0009-realtime-delivery-and-presence.md), [ADR 0013](docs/adr/0013-scale-out-without-sticky-sessions.md)
- **Bots and background jobs.** Writing to a bot starts two delayed jobs in Redis (BullMQ). The bot shows as typing
  after about 0.7 s and answers after about 2.4 s. A worker can be killed, restarted or run twice without losing a
  reply or sending it twice, because the job id and the reply's `clientId` both come from the message id.
  [ADR 0004](docs/adr/0004-bullmq-over-rabbitmq.md), [ADR 0010](docs/adr/0010-job-design-and-cleanup.md)
- **Blocking.** If someone blocks you, they never see your messages, and you are not told.
  [ADR 0017](docs/adr/0017-blocking-semantics.md)

## Tech stack

| Area                | Choice                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------- |
| Language            | TypeScript (strict), Node 26, pnpm workspaces + Turborepo                                 |
| API                 | NestJS, REST with an OpenAPI document, socket.io (WebSocket only)                         |
| Background work     | A NestJS standalone worker with BullMQ queues and repeatable jobs                         |
| Data                | PostgreSQL with Drizzle ORM and SQL migrations kept in git                                |
| Cache and messaging | Redis: socket.io adapter, presence, rate limits, job queues                               |
| Files               | S3-compatible storage (SeaweedFS locally, any S3 service in production), signed URLs     |
| Web client          | Next.js, React, TanStack Query, Zustand, Tailwind                                         |
| Observability       | OpenTelemetry, Collector, Tempo, Prometheus, Loki, Grafana (dashboards generated as code) |
| Testing             | Vitest, Testcontainers, Playwright, k6                                                    |
| Tooling             | Biome through Ultracite, dependency-cruiser, Husky, commitlint, Renovate, release-please  |
| Delivery            | Docker Compose profiles, nginx, GitHub Actions                                            |

## Architecture

```mermaid
flowchart LR
  subgraph Clients
    Web[Next.js web app]
  end
  Web -->|HTTPS REST| LB[nginx / platform LB]
  Web -->|WebSocket| LB
  LB --> API1[NestJS API #1]
  LB --> API2[NestJS API #2]
  LB --> API3[NestJS API #3]
  API1 & API2 & API3 --> PG[(PostgreSQL)]
  API1 & API2 & API3 <-->|socket.io adapter, presence, throttling| REDIS[(Redis)]
  API1 & API2 & API3 --> S3[(S3-compatible storage)]
  API1 & API2 & API3 -->|enqueue jobs| REDIS
  REDIS -->|jobs| WORKER[apps/worker: bot replies, cleanup jobs]
  WORKER -->|socket events via Redis emitter| REDIS
  WORKER --> PG
  WORKER --> S3
  API1 & API2 & API3 & WORKER -.->|OTLP| OTEL[OTel Collector]
  OTEL --> TEMPO[Tempo]
  OTEL --> PROM[Prometheus]
  OTEL --> LOKI[Loki]
  TEMPO & PROM & LOKI --> GRAF[Grafana]
```

The API and the worker are deployed and scaled separately, and they share code through packages
([ADR 0001](docs/adr/0001-two-deployables-shared-libraries.md)). [docs/architecture.md](docs/architecture.md) has more
diagrams: the package dependencies, the database, one message travelling from browser to browser, and where it all
runs. The reasons behind the main decisions are in the [ADRs](docs/adr/README.md).

## Quick start

You need Docker. This builds the whole app from source and runs it: the web client, the API, the worker and the
services they use.

```bash
cp .env.example .env
docker compose --profile app up -d --build
```

Then open http://localhost:3000. You can create an account, choose Try the demo, or sign in as `demo@dovetalk.app` /
`dovetalk123`. The migrations run first, and the demo account is seeded (`SEED_DEMO_ACCOUNT=true` in `.env`). The API
is at http://localhost:3001, and `/docs` shows its OpenAPI document. The worker answers for the bots.

To check it from the command line (guest sign-in, then a message to a bot and its reply):

```bash
API_URL=http://localhost:3001 node ops/scripts/smoke.mjs
```

To watch two worker replicas share the jobs: `docker compose --profile app up -d --scale worker=2`.

### Observability (traces, metrics and logs in Grafana)

The API and the worker can send traces, metrics and logs over OpenTelemetry to a Collector, Tempo, Prometheus, Loki
and Grafana, all in the `observability` profile. **They send nothing unless you give them an endpoint.** So
`--profile observability` on its own starts the stack but shows empty dashboards. Give the apps the endpoint like this:

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318 \
  docker compose --profile app --profile observability up -d --build
```

You can also put that line in `.env`. Grafana is at http://localhost:3030 (no login), in the "Dovetalk" folder.

It is off by default because telemetry has a cost: about 1.5x the API's CPU per message sent with a Collector, and
about 1.3x without one (measured on one small machine; see the Overhead section of
[docs/observability.md](docs/observability.md)). `TELEMETRY_ENABLED=false` turns it off even when an endpoint is set.

To learn how to follow one message from the API through Redis and the worker to the database, plus the metrics, the
alerts, and what was and was not checked, read [docs/observability.md](docs/observability.md) and
[ADR 0012](docs/adr/0012-opentelemetry-stack.md). No Grafana screenshots are committed yet.

### Scale-out (3 API replicas, 2 workers, nginx) and load tests

```bash
docker compose --profile scale up -d --build      # http://localhost:8080, replicas on :3101-3103
```

These numbers come from one 2-core machine that also ran the load generator, Postgres and Redis:

- 5,000 sockets across 3 API instances, with every message crossing Redis: nothing lost or duplicated, p50 10 ms and
  p99 38 ms.
- With one of the three instances killed mid-run, every affected client was back and caught up in 4 s.
- Past about 200 messages a second on those two cores, it gets slow (but not wrong).

The Compose profile and the nginx config were not run in the environment where those numbers were measured.

## Develop on your machine

You need Node 26, pnpm 12 and Docker (only for the services). The checks and how to contribute are in
[CONTRIBUTING.md](CONTRIBUTING.md).

```bash
npm install --global pnpm@12.21.0
pnpm install
pnpm dev     # env files, Postgres/Redis/S3 from images (no Docker build), migrations, seed, then API, worker and web
```

The API is at <http://localhost:3001/docs> and the web app at <http://localhost:3000>, where you can sign in as
`demo@dovetalk.app` / `dovetalk123`. Packages recompile when you save and the Node apps restart. Nothing is built into
an image. The options (`--no-infra`, `--skip-migrate`, `--seed`) are in [CONTRIBUTING.md](CONTRIBUTING.md#set-up).

If you would rather start things yourself:

```bash
cp .env.example .env && docker compose up -d      # Postgres, Redis, S3-compatible storage (pulled, not built)
cp apps/api/.env.example apps/api/.env
cp apps/worker/.env.example apps/worker/.env
pnpm db:migrate && pnpm db:seed
pnpm dev:apps                                     # API, worker and web, recompiling on save
```

The web app needs no env file here. With nothing set, it calls the API at `http://localhost:3001` through its own
`/api` path. To point it somewhere else, copy `apps/web/.env.example` to `apps/web/.env.local`, set the three
addresses below (these are the defaults), and restart it:

```bash
NEXT_PUBLIC_API_URL=/api                    # the browser calls the API through the web app
NEXT_PUBLIC_WS_URL=http://localhost:3001    # the browser opens the socket straight on the API
API_PROXY_TARGET=http://localhost:3001      # where the web server reaches the API
```

The API needs three settings in `apps/api/.env`:

- `COOKIE_PATH=/api/auth`, so the browser sends the sign-in cookie through the proxy
- `CORS_ORIGINS=http://localhost:3000` (the default)
- `TRUST_PROXY=1`

All three web variables are read at build time, so restart or rebuild after changing one. See
[apps/web/README.md](apps/web/README.md) and [ADR 0011](docs/adr/0011-session-handling-in-the-web-app.md). The worker
needs the same `QUEUE_PREFIX` as the API. `BOT_REPLIES_ENABLED` is on by default, so the bots answer as soon as both
are running.

## Testing

```bash
pnpm lint && pnpm typecheck && pnpm lint:boundaries && pnpm test
pnpm test:coverage       # the same, with a coverage report in each package
```

Each kind of test has its own command:

| Command                 | What runs                                                                                                                                  | Needs                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `pnpm test:unit`        | Pure logic in `*.spec.ts` beside the code (API, core, contracts, telemetry), web `*.test.ts(x)`, and the load-test helpers                 | Nothing                                                                                |
| `pnpm test:integration` | `test/integration` and `test/e2e` of the API, worker, core and db, against real Postgres, Redis and S3                                     | Docker (Testcontainers), or `TEST_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_S3_ENDPOINT`  |
| `pnpm test:e2e`         | Playwright, from the browser to the database                                                                                               | The Compose stack running                                                              |
| `pnpm test:chaos`       | Kills and restarts services while users are connected                                                                                      | The Compose stack, plus Docker or `CHAOS_CMD`                                          |
| `pnpm test:load`        | Socket fan-out (`--strict`) and a k6 REST scenario                                                                                         | A running scale stack; set `BASE_URL`, `PAIRS`, `DURATION`, `RATE`                     |
| `pnpm test`             | Unit and integration together                                                                                                              | Same as integration                                                                    |

`pnpm lint` runs Biome (lint, format and import order), and `pnpm format` applies its fixes. The tests need Postgres,
Redis and an S3-compatible server. Either point `TEST_DATABASE_URL`, `TEST_REDIS_URL` and `TEST_S3_ENDPOINT` at ones
you already run, or let Testcontainers start them through Docker.

**End-to-end tests.** Playwright drives Chromium against the whole stack in `tests/e2e`. It covers:

- creating an account and staying signed in across a reload
- a guest and a bot's reply
- two people in two browsers (typing, live delivery, a reaction)
- a profile photo, and photo and file messages with download
- forwarding, a new group, a rename, and a new member appearing live
- the address book

Start the stack with `docker compose --profile app up -d --build`, then:

```bash
pnpm --filter @dovetalk/e2e exec playwright install chromium
pnpm --filter @dovetalk/e2e test:e2e
```

Every test signs up its own people, so raise the API's `RATE_LIMIT_*` values in `.env` first (CI sets them to a
million). `E2E_BASE_URL` points the tests at another address.

**Chaos tests.** `tests/chaos` kills and restarts parts of the running stack while users are connected:

- the API (polite shutdown and crash)
- Postgres and Redis (the API must stay alive, report not ready, and recover)
- the worker (a pending bot reply is still delivered once a worker is back)
- file storage (uploads fail cleanly)

They stop and start containers, so they are a separate package, left out of the normal run. Run them after the stack
is up:

```bash
pnpm --filter @dovetalk/chaos test:chaos
```

They use `docker compose kill|stop|start <service>`. To run them against a stack you started another way, set
`CHAOS_CMD` to an executable that is called as `$CHAOS_CMD <stop|kill|start> <api|worker|postgres|redis|s3>`.
Browser-level faults that need no control of the stack (a person going offline, a lost response, a 503) are in
`tests/e2e/specs/resilience.spec.ts` and run with the other e2e tests.

## API

Every REST endpoint in the contract is built and tested, and every change is also announced over socket.io, on any
number of API instances. [docs/API.md](docs/API.md) has the full contract. A running API serves its OpenAPI document at
`/docs`, with examples and error codes for every route.

| Area     | Endpoints                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| Accounts | `POST /auth/register`, `/auth/login`, `/auth/guest`, `/auth/refresh`, `/auth/logout`                            |
| Profile  | `GET` and `PATCH /me`                                                                                           |
| Contacts | `GET` and `POST /contacts`, `PATCH` and `DELETE /contacts/:id`, `PUT /contacts/:id/block`                       |
| Chats    | `GET` and `POST /chats`, `PATCH` and `DELETE /chats/:id`, `read`, `clear`, `members`                            |
| Messages | `GET` and `POST /chats/:id/messages`, `PATCH` and `DELETE /messages/:id`, `reaction`, `forward`                 |
| Statuses | `GET` and `POST /statuses`, `DELETE /statuses/:id`, `POST /statuses/:id/seen`                                   |
| Uploads  | `POST /uploads` (multipart, 10 MB)                                                                              |
| Realtime | socket.io: `message:new`, `message:updated`, `chat:updated`, `chat:removed`, `typing`, `presence`, `status:new` |

## What is not built

Full-text search of a chat (`?q=`), read receipts, push notifications, a hosted demo, and Grafana screenshots.
Decisions that are not obvious are recorded in the [ADRs](docs/adr).

## Project layout

```text
apps/web        Next.js client (on the real API), organised by feature in src/features/
apps/api        NestJS HTTP and socket.io API (unit specs beside the code, test/integration, test/e2e)
apps/worker     NestJS standalone app: BullMQ processors
packages/contracts   DTO types, error codes, shared constants
packages/db          Drizzle schema, migrations, Postgres client
packages/core        Domain services shared by api and worker
packages/telemetry   OpenTelemetry setup and helpers
packages/testkit     Test helpers (dev only)
tests/e2e            Cross-app end-to-end tests (Playwright)
tests/load           Load tests: socket fan-out harness, k6 scenario
tests/chaos          Chaos experiments: kill and restart services under live users
ops/docker           nginx, Collector, Tempo, Prometheus, Loki, Grafana configs
ops/scripts          Diagram generator and checks, smoke test, GitHub setup
docs                 API contract, ADRs, architecture, screenshots in docs/assets/screenshots
```

## Docs

- [Architecture diagrams](docs/architecture.md) and [decision records](docs/adr/README.md)
- [API contract](docs/API.md)
- [Observability](docs/observability.md)
- [Case study](docs/case-study.md)

## Contributing

Issues and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). The
[Code of Conduct](CODE_OF_CONDUCT.md) applies, and security problems go through [SECURITY.md](SECURITY.md).

License: [MIT](LICENSE).
