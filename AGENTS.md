# Zoom Tracker Agent Handoff

## Project Statement
`zoom-tracker` is a Zoom App for host/co-host operators who need a reliable live dashboard for meeting attendance and participant management, especially for Chinese-speaking groups. The app should help the operator stay focused during the meeting, capture exportable raw/session data, and support later reconciliation and reporting without making the live UI too noisy.

The app is **not** intended to be the only permanent source of truth. Dexie/IndexedDB is the live and local archive store, but exported files must be first-class so data can survive app reinstall/refresh and be reprocessed later.

Current development can optimize for a clean-slate fresh install. The app is not in production yet, so temporary compatibility breaks inside the repo are acceptable as long as the current implementation works correctly from a fresh install and the older code can still serve as reference when needed.

## Current Progress
The app has been migrated from a legacy localStorage-based tracker to a modern Dexie/IndexedDB-centered architecture with live dashboards and comprehensive archive management.

### Core Architecture & Data Model
- Implemented new Dexie schema with tables for `sessions`, `rosterPeople`, `aliasMappings`, `meetingProfiles`, and `appMeta`
- Added shared TypeScript models, name utilities, CSV handling, file transfer, session engine, and repository logic
- Established frontend architecture scaffolding with contracts for workspaces and services

### Meeting Client Features
- Live session dashboard with attendance tracking, reconciliation panel, and event log
- Support for generic mode (no roster) and roster mode with profiles
- Manual participant snapshots with export capabilities
- Real-time participant change detection with debouncing
- Duplicate name detection and warnings
- Session lifecycle management (start, append events, finalize, mark for export)

### Main Client Features
- Archive browsing with ISO date/time search and session detail views
- Config management workspaces for roster, aliases, and profiles (import/export/preview)
- Multi-session analytics with participant drilldown
- Session JSON import and export (JSON, summary CSV, snapshot CSV)
- Full app backup/restore functionality
- **Session deletion**: Single delete, bulk delete with selection mode, and delete from detail view
- **Bulk management**: Selection mode with select all/clear selection, persistent until manually cancelled

### Export & Sync System
- Worker-backed export system uploading to Cloudflare worker for download links
- Cross-webview sync via Zoom postMessage API (due to IndexedDB isolation changes)
- Export tray with status tracking, retry, and failure handling
- Sliding panel UI components for better UX

### UI Improvements
- Chinese-first terminology and labels throughout
- Collapsible dashboards and panels to reduce clutter
- Animation improvements with slide/fade transitions
- Accessibility features (ARIA roles, keyboard navigation)

### Reconciliation & Matching
- Alias mapping system with provenance tracking
- Session-level reconciliation decisions (match, guest, provisional, split)
- Post-meeting reconciliation editing
- Batch alias management with filtering and bulk operations

### Legacy Cleanup
- Removed active-speaker timeline from core product
- Retired old-format viewers and legacy components
- Migrated from localStorage to Dexie for all session data

## Architecture Update: IndexedDB Isolation

**Important**: Zoom has changed app isolation since v1 of this app. IndexedDB is **no longer shared** between Meeting and Main Client webview instances.

**Current behavior**:
- Meeting WebView has its own isolated Dexie/IndexedDB instance
- Main Client WebView has a separate isolated Dexie/IndexedDB instance
- Data written in Meeting does NOT automatically appear in Main Client

**Solution implemented**:
- Implemented Zoom `postMessage` API for bidirectional sync between webviews
- Created `src/lib/dexie-sync.ts` with serialization/deserialization helpers
- Added heartbeat-based connection detection (15s interval, 45s timeout)
- Added "Sync Data" button in app header (visible when connected)
- Auto-sync on first connection between clients
- Two-way sync: Meeting sends session data, Main Client sends config data
- Uses `bulkPut` for upserts (handles duplicate records gracefully)
- Sync debouncing (3s) and concurrency prevention
- Connection status shows in header: "已连接" (Connected) / "未连接" (Disconnected)
- Error messages properly translate and update on language change

**Design rationale**:
- No server involvement (keeps architecture simple)
- Minimal user friction (just open both clients, sync is automatic)
- Meeting remains the "source of truth" for session data
- Config (roster/aliases) flows from Main Client to Meeting
- Graceful handling of large data (512KB chunking for Zoom message limit)

## Product Direction
The product should be organized around four surfaces:

1. Live admin dashboard
2. Config management
3. Session detail
4. Archive/history

### Operating Modes
- `Generic mode`
  - No roster loaded
  - No reconciliation
  - No missing list
  - Show only people seen in the current session
  - Track statuses like `present`, `leftEarly`, `returnedAfterLongAbsence`
  - Intended to still be useful for other orgs
- `Roster mode`
  - Uses roster + alias map + meeting profile
  - Shows live-only guidance for the current session
  - Can show `missing`, `late`, `leftEarly`, `returnedAfterLongAbsence`, `unmatched`, `guest`
  - Must **not** show weekly/monthly aggregation in the live meeting screen

## Non-Negotiable UX Decisions
- UI text should be Chinese-first.
- Internal constants / schema keys should stay English.
- Human-edited CSV files should use Chinese headers by default.
- JSON session archives should use stable English keys.
- Config import/export must be available in both:
  - Meeting Client
  - Main Client
- No per-meeting roster import should be required.
- Manual participant snapshot button must remain and be formalized.

## Important User Constraints
- Main audience is Chinese.
- Users may edit roster/aliases/profiles outside the app in Excel.
- The operator can be absent during meetings, so the app cannot be treated as the only long-term record.
- Host/co-host privilege gating is already acceptable:
  - If user is not host/co-host yet, app can wait
  - Once privilege is gained and page reload happens, tracking can start from that moment

## Current Repo Snapshot
- Svelte + TypeScript frontend
- Zoom App SDK integration in [src/App.svelte](src/App.svelte)
- Meeting view in [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
- Dedicated live meeting dashboard in [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte)
- Main client archive view in [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
- Dexie DB currently in [src/database/db.ts](src/database/db.ts)
- Shared session/archive logic currently centered on [src/lib/repository.ts](src/lib/repository.ts) and [src/lib/session-engine.ts](src/lib/session-engine.ts)
- Shared Chinese session labels now live in [src/lib/session-labels.ts](src/lib/session-labels.ts)
- [src/stores/zoom.ts](src/stores/zoom.ts) now mainly holds `userRole`
- Manual snapshots are handled by the new Meeting session controls in [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
- Active-speaker timeline has been removed from the core product path and no longer gets captured

## Target Data Model
Introduce a new app-side model roughly like this:

### Config
- `RosterPerson`
  - `personId`
  - `canonicalName`
  - `canonicalPinyin`
  - `subgroup`
  - `attendanceTier`
  - `active`
  - optional `provisional`
- `AliasMapping`
  - `zoomName`
  - `personId`
  - `source`
  - `notes`
  - `createdAt`
  - `lastUsedAt`
- `MeetingProfile`
  - `id`
  - `name`
  - `description`
  - `includedSubgroups[]`
  - `includedAttendanceTiers[]`
  - `lateAfterMinutes`
  - `returnWindowMinutes`
  - `meetingIds[]`
  - `topicKeywords[]`
  - `active`

### Session
- `SessionRecord`
  - `sessionId`
  - `startedAt`
  - `endedAt`
  - `isActive`
  - `needsExport`
  - `mode`
  - `meetingUUID`
  - `meetingId`
  - `meetingTopic`
  - `privilegeAcquiredAt`
  - `guessedProfileId`
  - `selectedProfileId`
  - `rawEvents[]`
  - `latestRoster[]`
  - `manualSnapshots[]`
  - `reconciliationDecisions[]`
  - `derivedRows[]`
  - `exportedAt`

### Manual Snapshot
- `ManualSnapshot`
  - `id`
  - `timestamp`
  - `participants[]`
- Snapshot participant export columns:
  - `snapshotTime`
  - `zoomName`
  - `participantUUID`
  - `location`
  - `matchedPersonId`
  - `matchedCanonicalName`
  - `matchStatus`

## Export / Import Formats
### Config Files
- `roster.csv`
  - Chinese headers by default
  - expected columns:
    - `固定编号`
    - `姓名`
    - `拼音`
    - `组别`
    - `出席层级`
    - `启用`
- `alias-map.csv`
  - Chinese headers by default
  - expected columns:
    - `Zoom名称`
    - `固定编号`
    - `来源`
    - `备注`
    - `创建时间`
    - `最近使用时间`
- `meeting-profiles.json`
  - English internal keys
  - imported/exported as portable config

### Session Files
- `session-<date>-<sessionId>.json`
  - canonical archive / re-import format
  - contains raw events, profile snapshot/id, reconciliation decisions, derived rows, manual snapshots
- `session-<date>-<sessionId>.csv`
  - Excel-friendly per-session summary
- `session-snapshots-<date>-<sessionId>.csv`
  - separate manual-snapshot export
- Session re-import should accept JSON only
- CSV is reporting-only, not re-import format

## Live Status Rules
### Generic Mode
- Only for names seen in the current meeting
- No missing list
- Leaving should surface as `leftEarly` immediately
- Returning within 8 minutes restores `present`
- Returning after 8 minutes becomes `returnedAfterLongAbsence`

### Roster Mode
- Same live absence/return behavior as generic mode
- Plus roster-based statuses:
  - `missing`
  - `late`
  - `leftEarly`
  - `returnedAfterLongAbsence`
  - `unmatched`
  - `guest`

## Reconciliation Rules
- Canonical name should always be visible in the reconciliation workflow
- Stored pinyin in roster overrides runtime-generated pinyin
- Runtime-generated pinyin is fallback only
- Alias map must be exportable and reusable
- New people can be added provisionally in-app
- Those provisional additions must be exportable so user can merge externally later
- Shared Zoom-account names:
  - detect / flag
  - do not auto-split
  - allow manual split for that session if implemented

## Meeting Profile Rules
- Profiles are like "class views" over a shared population
- Same person can appear in multiple profiles
- Profile can be guessed from:
  - Zoom Meeting ID
  - meeting topic/name
- Guess should preselect, not silently force
- User can switch profile during session

## Tooling Notes
- Prefer `pnpm` over `npm` for dependency management and scripts in this repo.
- Use `pnpm add <pkg>` when introducing libraries.
- Use `pnpm <script>` or `pnpm run <script>` rather than the npm equivalent when recommending commands.
- A CSV library is already approved and installed: `papaparse`.
- The environment has been hitting `EPERM` errors when reading some binaries under `node_modules`, so verification commands may fail even when code changes are otherwise reasonable.

## Acceptance Checklist
- Generic mode works with no roster
- Roster mode shows only current-session guidance
- Main Client can import roster / aliases / profiles before the meeting
- Meeting Client sees cached config without new import
- Manual snapshot button persists snapshots and exports them
- Session JSON export/import works
- Session summary CSV export works
- Snapshot CSV export works
- Alias decisions are reusable and exportable
- Pinyin can be stored and corrected manually in roster
- Active-speaker timeline has been removed from the active product path

## Short Description For Another Agent
This repo needs to move from a single localStorage-backed "tracker dump" into a Dexie-centered live dashboard + archive workflow. The user wants a Chinese-first Zoom host/co-host tool with two modes: generic (no roster) and roster-based. The key deliverables are config import/export, session export/import, live attendance statuses, reconciliation, and manual participant snapshots. Keep internal schema in English, user-facing CSV/UI in both English and Chinese, and do not redesign around Zoom app cross-instance messaging.