# AttendFlow companion mode

Companion mode runs AttendFlow in a normal browser and reads live meeting data from `attendflow-cli serve` over its local WebSocket bridge. The Zoom Apps build and its host/co-host capture rules are unchanged.

## Build and run

```sh
pnpm build:companion
attendflow-cli serve --ui dist-companion
```

Open the local page served by `attendflow-cli`, join a meeting in the Zoom desktop client, and keep the companion running. It serves the app and its `/bridge` socket on the same origin. The page reconnects automatically when the bridge or SDK connection returns.

For Vite development, run `pnpm dev:companion` and the companion with `--allow-origin http://localhost:5173`. Point the app to the companion socket with `?bridge=ws://127.0.0.1:47812/bridge`.

The fake bridge can replay a protocol JSONL fixture without Zoom:

```sh
node scripts/companion-bridge-fake.mjs path/to/events.jsonl
```

## Local data

Browser storage belongs to the browser origin and is separate from the Zoom App's IndexedDB. The settings surface uses `trackerDatabaseV5`; the Meeting surface uses `trackerDatabaseV5-companion-meeting` to preserve the app's separate writer ownership. Config sync still flows from settings to Meeting, while session updates flow from Meeting to settings.

Roster people, aliases, and meeting profiles are not shared with the Zoom App database. Export them from the existing settings UI and import them into the companion browser's settings surface. Export attendance records from the companion browser to keep a durable copy outside IndexedDB.

The Meeting surface resumes the active session for the same companion instance after a reload. The companion's event sequence is stored per instance in browser local storage so reconnects request only later events. New instances replay from the first `sync_all` snapshot and retain the original event timestamps.
