# AttendFlow

AttendFlow is a Zoom App for live attendance operations and exportable meeting records.

It is built for host/co-host workflows and supports both roster-based attendance and generic ad-hoc tracking.

## What This App Does

- Tracks meeting participants live inside Zoom.
- Tracks breakout rounds in the Zoom Meeting panel, distinguishing room assignments from confirmed joins. Room history appears in Attendance Records and exports with the summary CSV and JSON. The app records unknown gaps when Zoom limits room visibility.
- Supports two attendance modes:
  - Generic mode (no roster required)
  - Roster mode (expected/missing/unmatched/guest semantics)
- Shows the Zoom display name and a localized Unmatched or Guest badge in roster attendance tables. Those rows are excluded from roster attendance totals.
- Maintains operator-managed configuration (roster, aliases, meeting profiles).
- Captures session history with reconciliation data for later review.
- Exports and re-imports durable artifacts (JSON/CSV) for reconciliation and reporting.

## Runtime Architecture

The app has three runtime surfaces:

1. Install (web)
2. Settings panel (`inMainClient`)
3. Meeting panel (`inMeeting`)

Entry routing and runtime detection are in [src/App.svelte](src/App.svelte).

### Ownership Model (Important)

- Settings panel owns durable config writes (`rosterPeople`, `aliasMappings`, `meetingProfiles`).
- Meeting panel owns live session capture and session revision progression.
- Settings panel owns archive policy decisions.

Cross-panel sync invariants are documented in [AGENTS.md](AGENTS.md) and implemented in [src/lib/dexie-sync.ts](src/lib/dexie-sync.ts), [src/lib/sync-policy.ts](src/lib/sync-policy.ts), and [src/lib/repository.ts](src/lib/repository.ts).

### Storage and Durability

- Local operational storage uses Dexie/IndexedDB.
- Long-term durability depends on stable export/import formats.
- Canonical schema/types are in [src/lib/models.ts](src/lib/models.ts) and [src/database/db.ts](src/database/db.ts).

## Tech Stack

- Svelte 5 + TypeScript + Vite
- Astro (public website and docs)
- Zoom Apps SDK (`@zoom/appssdk`)
- Dexie (IndexedDB)
- Firebase Hosting / Cloud Functions
- Vitest for tests

## Prerequisites

- Node.js 24 (recommended, matches Cloud Functions engine)
- pnpm 10+
- Firebase CLI
- ngrok (for local Zoom app callback testing)
- Zoom developer account and Zoom App credentials

## Quick Start

1. Install root dependencies:

```bash
pnpm install
```

2. Install Cloud Functions dependencies:

```bash
cd functions
npm install
cd ..
```

3. Configure Firebase project values in [firebase.config.js](firebase.config.js).

4. Start local development:

```bash
pnpm dev
```

`pnpm dev` runs Firebase emulators and the Vite app together.

## Local Dev Environment

The dev environment is **fully isolated from production**.  
It uses a separate Zoom app, local Firebase emulators, and a local Cloudflare worker.  
No production credentials, domains, or deploys are needed for local testing.

### Dev services and ports

| Service            | Command             | Port                        | Purpose                                    |
| ------------------ | ------------------- | --------------------------- | ------------------------------------------ |
| Vite app           | `pnpm dev:svelte`   | 5173                        | App frontend                               |
| Firebase emulators | `pnpm dev:firebase` | 5001 (functions), 4000 (UI) | Install/redirect functions + Firestore     |
| Cloudflare worker  | `pnpm dev:worker`   | 8787                        | Download/export file transfer              |
| ngrok tunnel       | `pnpm dev:tunnel`   | —                           | Expose emulator to internet for Zoom OAuth |

### First-time local setup

**Step 1 — Create a dev Zoom app**

In [Zoom Marketplace](https://marketplace.zoom.us/), create a new app that is **separate from production**.  
It must be a different app with different credentials.

Once created, configure:

- **Home URL**: `https://<ngrok-host>` (your ngrok tunnel URL, pointing at port 5173)
- **OAuth Redirect URL**: `https://<ngrok-host>/<firebase-project-id>/us-central1/redirectURL`  
  Example: `https://xxxx-xx-xx.ngrok-free.app/zoom-tracker-backend/us-central1/redirectURL`
- **OAuth allow list**: add both your ngrok tunnel host entries (`*.ngrok-free.app`, port 5173 and 5001 hosts)

You will need to update these URLs every time your ngrok tunnel URL rotates (free plan).

**Step 2 — Create env files (never commit these)**

Copy and fill in the function env for dev:

```bash
cp functions/.env.sample functions/.env.local
# Edit functions/.env.local:
#   ZM_CLIENT_ID=<dev-app-client-id>
#   ZM_CLIENT_SECRET=<dev-app-client-secret>
#   ZM_REDIRECT_URL=https://<ngrok-host>/zoom-tracker-backend/us-central1/redirectURL
```

Copy and fill in the app env for dev:

```bash
cp .env.local.sample .env.local
# .env.local already points VITE_ZOOM_DOWNLOAD_WORKER_BASE_URL to localhost:8787
```

**Step 3 — Configure ngrok**

Fill in your authtoken in `ngrok-config/ngrok-example.yaml`:

```yaml
authtoken: <your-authtoken>
```

The config starts two tunnels: one for the Vite app (5173) and one for the emulated functions (5001).

**Step 4 — Start services**

In separate terminals:

```bash
# Terminal 1 — Vite app + Firebase emulators
pnpm dev

# Terminal 2 — Cloudflare worker (for download/export testing)
pnpm dev:worker

# Terminal 3 — ngrok tunnels (for Zoom OAuth callbacks)
pnpm dev:tunnel
```

After starting ngrok, copy the tunnel host and update:

1. `functions/.env.local` → `ZM_REDIRECT_URL`
2. Your dev Zoom app's **Home URL** and **OAuth Redirect URL** in Zoom Marketplace

**Preflight check (optional)**

Before testing, run this to confirm no production endpoints are configured:

```bash
pnpm dev:check
```

### Daily workflow (after first-time setup)

1. `pnpm dev` + `pnpm dev:worker` + `pnpm dev:tunnel`
2. If the ngrok URL changed: update `functions/.env.local` and the Zoom dev app URLs
3. Open Zoom, trigger install from your dev app's Home URL
4. OAuth callback → emulator redirect → Zoom deep-link → meeting panel loads

### Lane switching

Switching between local dev and production never requires code edits — only env files and Zoom app credentials.

| Lane       | Install API                                    | Worker URL                                      | Zoom App            |
| ---------- | ---------------------------------------------- | ----------------------------------------------- | ------------------- |
| Local dev  | Firebase emulator (auto)                       | `http://localhost:8787` via `.env.local`        | Dev Zoom app        |
| Production | `https://install-api.attendflow.org` (default) | `https://api.attendflow.org/download` (default) | Production Zoom app |

## Zoom App Setup (Development)

See [Local Dev Environment](#local-dev-environment) above for the full setup guide.

**Quick reference — Zoom Marketplace URLs:**

- Home URL: `https://<ngrok-host>` (ngrok → port 5173)
- OAuth Redirect URL: `https://<ngrok-host>/<firebase-project-id>/us-central1/redirectURL` (ngrok → port 5001)

Add OAuth allowlist entries for both ngrok tunnel hosts.

## Production Domain Layout

- Website: https://www.attendflow.org
- App runtime: https://app.attendflow.org
- Documentation: https://docs.attendflow.org
- Install API: https://install-api.attendflow.org
- Download API: https://api.attendflow.org/download

## Environment Variables

App runtime variables (set in `.env.local` or CI):

| Variable                             | Purpose                                                                                                | Default                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| `VITE_DISPLAY_DESIGN_DEMO`           | Enables Design System route in Settings panel router                                                   | `false`                               |
| `VITE_AUTO_START_RECORDING`          | Auto-starts recording after Zoom SDK config (dev/testing workflow)                                     | `false`                               |
| `VITE_ENABLE_RECORDING`              | Enables recording features outside dev mode                                                            | `false`                               |
| `VITE_DEBUG_RECORDING`               | Extra recording debug logs                                                                             | `false`                               |
| `VITE_DEBUG_REPLAY`                  | Extra replay debug logs                                                                                | `false`                               |
| `VITE_INSTALL_API_URL`               | Override install API origin (production default is compiled in; local dev uses emulator automatically) | `https://install-api.attendflow.org`  |
| `VITE_ZOOM_DOWNLOAD_WORKER_BASE_URL` | Download worker base URL                                                                               | `https://api.attendflow.org/download` |

See [`.env.sample`](.env.sample) and [`.env.local.sample`](.env.local.sample) for templates.

Configuration source examples:

- [src/config/app-config.ts](src/config/app-config.ts)
- [src/lib/zoom-sdk-wrapper.ts](src/lib/zoom-sdk-wrapper.ts)
- [src/lib/file-transfer.ts](src/lib/file-transfer.ts)

## Logging Behavior

The app uses a leveled custom logger from [src/lib/debug-log.ts](src/lib/debug-log.ts) instead of direct `console.log`/`console.debug` in runtime paths.

- Default behavior: quiet by default in production-oriented runtime (`defaultLevel: 'warn'` for app loggers).
- Verbose behavior: enabled when either dev mode is active or debug flags are set.
- Safety: payloads are serialized to avoid circular-reference crashes and to normalize `Error` objects.

### Verbosity Controls

- `import.meta.env.DEV`: enables debug-level logs automatically.
- `VITE_DEBUG_RECORDING=true`: enables debug-level logs for recording-related diagnostics.
- `VITE_DEBUG_REPLAY=true`: enables debug-level logs for replay diagnostics.

Example:

```bash
VITE_DEBUG_RECORDING=true pnpm svelte
```

### Logger Usage Guidelines

- Use `createAppDebugLogger('category')` for app/runtime modules.
- Use `debug` for high-frequency traces and sync flow diagnostics.
- Use `info` for significant lifecycle milestones that are still non-error.
- Use `warn` for recoverable issues or degraded behavior.
- Use `error` (or explicit `console.error` where needed) for true failures that need operator/developer attention.
- Avoid new direct `console.log`/`console.debug` calls in production paths.

## Available Scripts

From repo root:

| Command                       | Description                                                       |
| ----------------------------- | ----------------------------------------------------------------- |
| `pnpm dev`                    | Run Firebase emulators + Vite dev server (local dev lane)         |
| `pnpm dev:worker`             | Run Cloudflare download worker locally on port 8787               |
| `pnpm dev:tunnel`             | Start ngrok tunnels for Vite (5173) and emulator functions (5001) |
| `pnpm dev:check`              | Verify no production endpoints are set in dev env variables       |
| `pnpm dev:www`                | Run Astro dev server for website package                          |
| `pnpm firebase`               | Run Firebase emulators only                                       |
| `pnpm svelte`                 | Run Vite dev server only                                          |
| `pnpm check`                  | Run `svelte-check` type checking                                  |
| `pnpm test`                   | Run Vitest in watch mode                                          |
| `pnpm test:run`               | Run Vitest once                                                   |
| `pnpm build`                  | Build production bundle                                           |
| `pnpm deploy`                 | Build and deploy to Firebase                                      |
| `pnpm deploy:app`             | Build app and deploy app hosting target                           |
| `pnpm deploy:www`             | Build website and deploy website hosting target                   |
| `pnpm deploy:docs`            | Build docs and deploy docs hosting target                         |
| `pnpm deploy:sites`           | Build app, website, docs and deploy all hosting targets           |
| `pnpm preview` / `pnpm serve` | Preview built app                                                 |

From `functions/`:

| Command          | Description                                             |
| ---------------- | ------------------------------------------------------- |
| `npm run build`  | Compile Cloud Functions TypeScript                      |
| `npm run serve`  | Build and run emulators for functions/hosting/firestore |
| `npm run deploy` | Deploy hosting + functions                              |

## Deploying

See [Deploying](dev-docs/deploying.md) for release steps and Firebase setup.

## Project Structure

- [src/App.svelte](src/App.svelte): runtime detection, top-level routing, cross-panel sync wiring
- [src/components/meeting](src/components/meeting): Meeting panel UI and live operations
- [src/components/mainClient](src/components/mainClient): Settings panel UI and configuration workflows
- [src/lib](src/lib): session engine, sync protocol, imports/exports, business logic
- [src/database/db.ts](src/database/db.ts): Dexie schema and table definitions
- [src/config/app-config.ts](src/config/app-config.ts): feature flags and runtime config
- [functions](functions): Firebase Cloud Functions backend
- [www](www): Astro public website (home/privacy/terms/support)
- [docs](docs): architecture and workflow documentation

## Replay and Recording Testing

Replay/simulation testing infra is available and actively used.

Start with:

- [agent-tasks/mocking-tests/00-Instructions.md](agent-tasks/mocking-tests/00-Instructions.md)
- [docs/console-recording.md](docs/console-recording.md)

Recordings and fixtures live under test fixture folders in [src/lib/**tests**](src/lib/__tests__).

## Design System

- Design token and component guidance: [src/designDemo/docs/Opus-DESIGN_SYSTEM_GUIDE.md](src/designDemo/docs/Opus-DESIGN_SYSTEM_GUIDE.md)
- Design demo route is optional and only available when `VITE_DISPLAY_DESIGN_DEMO=true`.
- Router-level gating is implemented in [src/components/mainClient/MainClientRouter.svelte](src/components/mainClient/MainClientRouter.svelte).

## Support the Project

AttendFlow is free, and so is every feature. If you find it useful, you can chip in toward the cost of developing it:
[Ko-fi](https://ko-fi.com/attendflow) or [GitHub Sponsors](https://github.com/sponsors/ruoshui-git).

## Contribution Notes

Before opening a PR, run:

```bash
pnpm check
pnpm test:run
pnpm build
```

Use `pnpm` for root workflows. Keep architecture-level invariants aligned with [AGENTS.md](AGENTS.md).

## Reference Docs

- Agent contract (stable invariants): [AGENTS.md](AGENTS.md)
- Detailed architecture reference: [docs/agent-architecture-reference.md](docs/agent-architecture-reference.md)
- Recording workflow: [docs/console-recording.md](docs/console-recording.md)
- UI string inventory: [docs/ui-strings-inventory.md](docs/ui-strings-inventory.md)
