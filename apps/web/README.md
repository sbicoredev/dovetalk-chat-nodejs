# Dovetalk

The web client of Dovetalk, built with Next.js, Tailwind CSS and Base UI. It always talks to the real NestJS API and its socket.io server, through the web app's own `/api` path. Create an account, sign in, or choose Try the demo (a throwaway guest account with the demo chats, deleted after 24 hours).

Run commands from the repository root (the repo is a pnpm workspace, Node 26 and pnpm 12).

## Run it

With the API and worker running (`pnpm dev` from the repository root starts them with Postgres, Redis and S3, and this app too):

```bash
pnpm install
pnpm --filter @dovetalk/web dev      # http://localhost:3000
```

The quickest way to run everything is Docker: `docker compose --profile app up -d --build` from the repository root starts everything, including this app, on http://localhost:3000. To run only this app against an API you started yourself, see the next section. Use `pnpm --filter @dovetalk/web build` and `start` for a production build, and `pnpm --filter @dovetalk/web test` to run the tests.

## What works

**Messages**

- Send text, emoji, voice messages (record, send, play back with a waveform), photos and files.
- Message menu: react with emoji, reply (with a quote you can click to jump back), copy text, forward to one or more chats, edit your own messages, delete for me, delete for everyone.
- Photos open in a viewer with a download link. Files download from the bubble. Photos are scaled down and uploaded first, then sent by id. Uploads are capped by the API's limit (10 MB).
- Messages show right away and are marked "Sending". If sending fails you get Retry and Discard. History loads in pages as you scroll up.
- A typing indicator and an automatic reply a couple of seconds after you send, with an optional chime.

**Chats**

- Search the chat list, and search inside a chat with match highlighting and next/previous.
- Pin up to 3 chats, mute chats, archive, clear messages, delete.
- New chat and Create group. Group info lets you rename the group and add or remove members.

**Contacts**

- Searchable alphabetical list, contact details, add, edit, block, unblock and delete (with confirmation).
- Blocked contacts can't be messaged or called, and they stop auto-replying.

**Status and calls**

- Status stories row with a viewer (tap, arrow keys, Escape) and Add status. You can delete your own statuses.
- Simulated voice and video call screens. No audio or video is sent anywhere.

**Settings and profile**

- Profile name, about line and photo, message sounds, message previews, Enter-to-send, and the blocked contacts list.
- Light and dark mode, following the system by default.
- Two panes on desktop, and a single pane with a bottom bar on phones.

## Pointing it at the API

By default the browser calls the API through this app, at `/api`, and opens the socket straight on the API at `http://localhost:3001`; this server reaches the API at the same address. That is the setup `pnpm dev` runs, so no env file is needed. To change it, copy `.env.example` to `.env.local` and set (these are the defaults):

```bash
NEXT_PUBLIC_API_URL=/api
NEXT_PUBLIC_WS_URL=http://localhost:3001   # where the browser opens the socket
API_PROXY_TARGET=http://localhost:3001     # where this server reaches the API
```

Start the API (and the worker, which makes the bots answer) and run `pnpm --filter @dovetalk/web dev`. The API needs three settings for this setup:

- `COOKIE_PATH=/api/auth`, so the browser sends the sign-in cookie to `/api/auth/refresh`.
- `CORS_ORIGINS=http://localhost:3000`, the origin of this app. The socket and the refresh call send an `Origin` header.
- `TRUST_PROXY=1`, so its rate limits see the visitor and not this server.

Why it is built this way: with the proxy the sign-in cookie belongs to the same site as the page, so browsers that block third-party cookies still send it. The socket cannot use the cookie and does not need to, because it signs in with the access token. See [ADR 0011](../../docs/adr/0011-session-handling-in-the-web-app.md).

**All three variables are read when the app is built**, not when it starts. Change one and rebuild (`next build` or a new Docker build; in Compose they are build arguments of the `web` service). With none of them set the defaults above apply. If the API is not at `http://localhost:3001`, set `API_PROXY_TARGET` and `NEXT_PUBLIC_WS_URL` to its address. A full URL such as `NEXT_PUBLIC_API_URL=http://localhost:3001` also works if the API sets `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true`, but browsers may block that cookie as a third party's, so `/api` is the supported setup.

The API's endpoints and socket events are in [`docs/API.md`](../../docs/API.md). The payload types are in `packages/contracts`. The HTTP client in `src/lib/api/http.ts` implements the `Api` interface.

## Signing in and staying signed in

The access token (15 minutes) lives in memory only. The long sign-in is an `httpOnly` cookie that scripts cannot read. When the page loads, the app asks `/auth/refresh` for a token (a loading screen shows until that answers). It renews the token a minute before it expires, and if a request still gets a 401 it refreshes once and tries again. If the server cannot be reached, the app keeps the session and offers Try again instead of signing out. The socket follows the same rules. Details and the reasons are in [ADR 0011](../../docs/adr/0011-session-handling-in-the-web-app.md).

## Structure

```
src/
  app/                 Routes only: /login, /, /chat/[id], /contacts, /contacts/[id], /archive
  features/            One folder per domain. Each has an index.ts and only the folders it needs:
                       components/ (UI), hooks/ (state and effects), actions/ (writes to the server),
                       types/, schemas/ (input validation), utils/
    auth/              Login form, auth gate; actions: login, register, guest, logout; schemas: sign-up rules
    chats/             Chat list, archive, and the new chat, new group, forward and group info dialogs
      components/      chat-row, chats-panel, archive-panel, the dialogs, and the folders
        conversation/  Header, message list, search bar
        message/       Bubble, content, reactions, reply quote, voice note, lightbox
        composer/      Text box, banners, emoji tray, voice recorder
      hooks/           Search, scrolling, typing signal, attachment upload
      types/           Reply, edit and quote shapes
      utils/           Waveform bars
    contacts/          Contact list and detail, add and edit dialogs; schemas: contact rules
    statuses/          Status strip, viewer and the add status dialog
    profile/           The settings dialog (profile, preferences, blocked contacts)
    calls/             Call overlay
    shell/             App shell, navigation rail, and the host that shows the open dialog
    realtime/          Applies socket events to the query cache (actions/apply.ts), the sync hook, message sound
  entities/            Server data the features share: queries, mutations, cache helpers
    chat/              Chats and their messages
    contact/           Contacts
    status/            Statuses
  components/          Shared UI with no knowledge of features: providers, toasts, empty states, theme toggle
    ui/                Button, input, avatar, switch, modal (Base UI Dialog), menu (Base UI Menu)
  lib/                 Shared code with no knowledge of entities or features
    api/               The contract: types.ts (DTOs), api.ts (interfaces), errors.ts
      http.ts          fetch client for the real REST API (one refresh and retry on a 401)
      socket.ts        socket.io client (refreshes on UNAUTHORIZED, backs off when the server is busy)
      endpoints.ts     Works out the API and socket addresses from the environment
      index.ts         Builds the HTTP client and the socket from the environment
    auth/              The signed-in user (useMe()) and the session manager that restores and renews the sign-in
    queries/           The TanStack Query client and the query keys
    stores/            Zustand: session (the in-memory token) and ui (dialogs, toast, typing, connection)
    hooks/             Small shared hooks
    files.ts           Resizes photos and avatars before upload
  testing/             Fixtures for tests
```

**Layers.** Imports go downwards only: `app` → `features` → `entities` → `lib` and `components`. Server data sits in `entities/` rather than inside each feature because features need each other's data (a contact's detail page starts a chat, and chat rows show contact names); keeping it below the features avoids import cycles.

**Barrels.** Every feature and entity has an `index.ts` that lists what other folders may use. Code outside a feature or entity imports it through that file (`@/features/chats`, `@/entities/contact`) and never reaches into its files. Inside a feature, files import each other with relative paths. `pnpm lint:boundaries` (dependency-cruiser) fails on a wrong-way import, a deep import into another feature or entity, and an import cycle.

Server data lives in TanStack Query. Zustand holds only screen state and the in-memory token.

## Tests

`pnpm --filter @dovetalk/web test` runs Vitest. Unit tests (`*.test.ts`) sit beside the code they cover: the HTTP client (including the refresh and retry on a 401), the socket client (reconnect rules), the session manager (single-flight refresh, renewal timers, restore), the address resolution (`endpoints.ts`), the realtime event handlers (`features/realtime/apply.ts`), and the chat and contact cache helpers.

**End-to-end.** Playwright drives Chromium against the whole stack: signing up, staying signed in across a reload, two people chatting live (typing, delivery, a reaction), a bot's reply, profile photo, photo and file messages with download, forwarding, live group changes and the address book. Start the real-mode stack first (`docker compose --profile app up -d --build` from the repository root, which serves this app on http://localhost:3000), then:

```bash
pnpm --filter @dovetalk/e2e exec playwright install chromium
pnpm --filter @dovetalk/e2e test:e2e
```

The Playwright tests live in `tests/e2e` at the repository root, because they cover the web app, the API and the worker together. `tests/e2e/specs/resilience.spec.ts` covers faults in the browser's network (offline, a refused or lost send). `tests/chaos` kills and restarts services of the stack and is run separately: `pnpm --filter @dovetalk/chaos test:chaos` (see the root README, "Chaos tests").

Set `E2E_BASE_URL` for another address, and `E2E_CHROMIUM_PATH` to use a Chromium you already have. The API's rate limits must be raised (the Compose file reads `RATE_LIMIT_*` from `.env`; CI sets them to a million). They need two real accounts and a worker.

## Notes

- No token is ever written to storage.
- Uploads go through the `/api` proxy. Next caps a proxied request body at 10 MiB; the API's limit is 10 MB, and the composer checks it before uploading ([edge case 95](../../docs/edge-cases.md)).
- In-chat search covers the messages loaded so far. The chat list search matches titles and the latest message.
- Fonts (Bricolage Grotesque and Figtree) come from npm packages, so no network request is made at build time.
