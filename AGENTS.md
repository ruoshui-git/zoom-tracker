# Zoom Tracker Agent Handoff

## Project Statement
`zoom-tracker` is a Zoom App for host/co-host operators who need a reliable live dashboard for meeting attendance and participant management, especially for Chinese-speaking groups. The app should help the operator stay focused during the meeting, capture exportable raw/session data, and support later reconciliation and reporting without making the live UI too noisy.

The app is **not** intended to be the only permanent source of truth. Dexie/IndexedDB is the live and local archive store, but exported files must be first-class so data can survive app reinstall/refresh and be reprocessed later.

Current development can optimize for a clean-slate fresh install. The app is not in production yet, so temporary compatibility breaks inside the repo are acceptable as long as the current implementation works correctly from a fresh install and the older code can still serve as reference when needed.


## Export / Import Formats

### Config Files

**`roster.csv`**
- Chinese headers by default (bilingual support)
- Supported headers: `id`, `canonicalName/姓名`, `pinyin/拼音`, `group/分组`, `active/启用`, `delete/删除`
- Export columns: `id`, `canonicalName/姓名`, `pinyin/拼音`, `group/分组`, `active/启用`, `delete/删除`
- Import rules:
  - `id`: Positive integer. If provided, updates existing person. If omitted, auto-generates new ID
  - `canonicalName/姓名`: Required when adding new person. **Must be unique across roster** (validated on import)
  - `pinyin/拼音`: Optional, auto-generated from canonical name if blank
  - `delete/删除`: Boolean (true/false/yes/no/1/0/是/否). If true, deletes person and cascades to aliases
- **Uniqueness constraint**: All canonical names must be unique (normalized comparison). Import rejected if duplicates detected.

**`zoom-name-matching.csv`** (alias mapping)
- Chinese headers by default (bilingual support)
- Supported headers: `id`, `canonicalName/姓名`, `nickname/用户名`, `delete/删除`, `lastUsed/最后使用时间`
- Export columns: `id`, `canonicalName/姓名`, `nickname/用户名`, `delete/删除`, `lastUsed/最后使用时间`
- Import rules:
  - `nickname/用户名`: Required, **must be unique across all aliases**, **cannot conflict with canonical names**
  - `id` or `canonicalName/姓名`: One required to resolve roster person
  - `delete/删除`: Boolean. If true, deletes the alias mapping
- **Uniqueness constraints**: 
  - All alias zoom names must be unique (normalized comparison)
  - No alias can have the same name as any canonical name (normalized comparison)
  - Import rejected if duplicates or conflicts detected

**Design Decision: Unique Names Only**

The app enforces strict name uniqueness to eliminate ambiguous matches:
- **No duplicate canonical names** in roster
- **No duplicate alias zoom names**
- **No alias conflicts with canonical names**

This design eliminates the `ambiguous` match status entirely. If multiple matches are detected at runtime (should never happen with valid data), the session engine throws a data validation error.

Validation happens at import time:
- `validateRosterNames()` - checks for duplicate canonical names
- `validateAliasNames()` - checks for duplicate aliases and conflicts with canonical names
- `validateConfigNames()` - combined validation

See `src/lib/config-name-rules.ts` for validation logic.

**`meeting-profiles.json`**
- English internal keys
- Imported/exported as portable config
- Contains array of `MeetingProfile` objects


## Current Progress
The app has been migrated from a legacy localStorage-based tracker to a modern Dexie/IndexedDB-centered architecture with live dashboards and comprehensive archive management.

### Core Architecture & Data Model
- Implemented Dexie schema centered on Main-owned config, Meeting-owned live capture, and Main-owned archive policy
- Added shared TypeScript models, name utilities, CSV handling, file transfer, session engine, and repository logic
- Established frontend architecture scaffolding with contracts for workspaces and services

### Meeting Client Features
- Live session dashboard with attendance tracking, reconciliation panel, and event log
- Support for generic mode (no roster) and roster mode with profiles
- Manual participant snapshots with export capabilities
- Real-time participant change detection with debounced roster snapshots plus low-frequency polling fallback for rename-only changes
- Duplicate name detection and warnings; concurrent duplicate names are intentionally treated as ambiguous and are never auto-stitched by name
- Session lifecycle management (start, append events, finalize, mark for export)
- `onMeeting(ended)` in Meeting is a teardown-only path: do not call `getMeetingParticipants()` or `getWaitingRoomParticipants()` there; only persist buffered facts, finalize locally, and push normal sync envelopes
- **Tab-based Meeting UI** using `svelte-spa-router` with dedicated tabs for Current Status, Manual Attendance, Entry/Exit Log, and Raise Hand Tracking
- **Meeting runtime helper layer** so tab components can call Zoom SDK / repository actions directly without prop-drilling from `Meeting.svelte`
- **Roster scope visibility in live attendance**: matched roster people whose groups fall outside the current meeting profile still stay visible in the Current Status table under their original group, show a warning marker, and can be filtered via expected vs out-of-scope chips when such rows exist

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
- Session-level reconciliation decisions (match, guest, provisional, split) keyed by `sessionParticipantId`
- Post-meeting reconciliation editing
- Batch alias management with filtering and bulk operations

### Legacy Cleanup
- Removed active-speaker timeline from core product
- Retired old-format viewers and legacy components
- Migrated from localStorage to Dexie for all session data

## Architecture Update: IndexedDB Isolation and Ownership Model

**Important**: Zoom has changed app isolation since v1 of this app. IndexedDB is **no longer shared** between Meeting and Main Client webview instances.

**Current behavior**:
- Meeting WebView has its own isolated Dexie/IndexedDB instance
- Main Client WebView has a separate isolated Dexie/IndexedDB instance
- Data written in Meeting does NOT automatically appear in Main Client

**Solution implemented**:
- Implemented Zoom `postMessage` API transport with typed sync envelopes in `src/lib/dexie-sync.ts`
- Added heartbeat-based connection detection (15s interval, 45s timeout)
- Added "Sync Data" button in app header (visible when connected)
- Auto-sync on first connection between clients
- Config sync is **Main -> Meeting snapshot replacement only**
- Session sync is **Meeting -> Main revisioned upsert only**
- Meeting end state must sync through the normal `SESSION_UPSERT`; Main must not treat lifecycle hints as authoritative archive mutations
- Alias changes created in Meeting go through an outbox and Main-side review/commit flow
- Session cleanup is retention-only and keyed by `originSessionKey + ackedRevision`
- Connection status shows in header: "已连接" (Connected) / "未连接" (Disconnected)
- Error messages properly translate and update on language change

## Data Ownership Rules

These rules are mandatory. Do not bypass them for convenience.

- `MainClient` is the only durable writer for config:
  - `rosterPeople`
  - `aliasMappings`
  - `meetingProfiles`
- `MeetingClient` must never write durable aliases directly.
- `MeetingClient` owns live capture for active sessions, but `MainClient` owns session archive policy.
- `originSessionKey` is the only cross-client identity for a logical session.
- `sessionRevision` is Meeting-owned and must increase on every material live-session change.
- `sessionPolicies` in Main control whether a session is:
  - `accepted`
  - `suppressed`
  - `imported_authoritative`
- Main delete/reimport/restore behavior must update `sessionPolicies`; do not reintroduce deleted-id tombstones.
- Config sync is snapshot replace only. Do not reintroduce generic bidirectional `bulkPut` table sync.
- Alias writes from Meeting must go through `aliasMutationOutbox` -> Main validation -> commit or review item.
- Session cleanup is retention only. Correctness must not depend on cleanup ever running.
- Full backup restore in Main must be blocked while a live `meeting_live` session exists.
- Imported session copies in Main win over later Meeting updates for the same `originSessionKey`.

**Design rationale**:
- No server involvement (keeps architecture simple)
- Minimal user friction (just open both clients, sync is automatic)
- No shared ownership of the same durable table across clients
- Main user actions such as delete, import, and restore must remain authoritative
- Graceful handling of large payloads still uses chunking for the Zoom message limit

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
- Svelte + TypeScript frontend with Svelte 5 runes (`$state`, `$derived`, `$effect`)
- Zoom App SDK integration in [src/App.svelte](src/App.svelte)
- Meeting view in [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
- Meeting tab router in [src/components/meeting/MeetingTabsRouter.svelte](src/components/meeting/MeetingTabsRouter.svelte)
- Meeting runtime/action bridge in [src/components/meeting/meeting-runtime.ts](src/components/meeting/meeting-runtime.ts)
- Meeting tabs in `src/components/meeting/tabs/`:
  - Status: `AttendanceLiveTab.svelte`
  - Manual snapshots: `ManualAttendanceTab.svelte`
  - Event log: `EntryExitLogTab.svelte`
  - Raise hand: `RaiseHandTab.svelte`
- Main client archive view in [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
- Dexie DB in [src/database/db.ts](src/database/db.ts)
- Shared session/archive logic in [src/lib/repository.ts](src/lib/repository.ts) and [src/lib/session-engine.ts](src/lib/session-engine.ts)
- Ownership-aware sync helpers in [src/lib/dexie-sync.ts](src/lib/dexie-sync.ts) and [src/lib/sync-policy.ts](src/lib/sync-policy.ts)
- Feature gate config in [src/config/app-config.ts](src/config/app-config.ts) controls whether future-only surfaces stay hidden for MVP
- Chinese session labels in [src/lib/session-labels.ts](src/lib/session-labels.ts)
- [src/stores/zoom.ts](src/stores/zoom.ts) holds `userRole`
- Manual snapshots handled in [src/components/meeting/tabs/ManualAttendanceTab.svelte](src/components/meeting/tabs/ManualAttendanceTab.svelte)
- Active-speaker timeline removed from core product
- **Config workspaces**:
  - Roster management: [src/components/mainClient/ConfigWorkspace.svelte](src/components/mainClient/ConfigWorkspace.svelte)
  - Alias batch review: [src/components/mainClient/AliasBatchWorkspace.svelte](src/components/mainClient/AliasBatchWorkspace.svelte)
  - Sync review: [src/components/mainClient/SyncReviewWorkspace.svelte](src/components/mainClient/SyncReviewWorkspace.svelte)
  - Archive analytics: [src/components/mainClient/ArchiveAnalyticsWorkspace.svelte](src/components/mainClient/ArchiveAnalyticsWorkspace.svelte)
- **Import/Export**:
  - Roster import: [src/lib/roster-import.ts](src/lib/roster-import.ts)
  - Alias import: [src/lib/alias-import.ts](src/lib/alias-import.ts)
  - Name validation rules: [src/lib/config-name-rules.ts](src/lib/config-name-rules.ts)
- **Profile sanitization**: [src/lib/meeting-profile-feature-gate.ts](src/lib/meeting-profile-feature-gate.ts) strips future-only profile fields in MVP mode before save/import/export/sync

## Current Data Model (Implemented)

### Config Models (in [src/lib/models.ts](src/lib/models.ts))

**`RosterPerson`**
```typescript
{
  personId: number;           // Auto-incremented integer ID
  canonicalName: string;      // Unique canonical name (Chinese)
  pinyin: string;             // Pinyin (auto-generated or manual)
  group: string;              // Group/subgroup (e.g., "美国 - 加州")
  active: boolean;            // Whether person is active in roster
  provisional?: boolean;      // Provisional entry (added during meeting)
  createdAt: string;          // ISO timestamp
  updatedAt: string;          // ISO timestamp
}
```

**`AliasMapping`**
```typescript
{
  id?: number;                // Auto-incremented ID
  zoomName: string;           // Unique Zoom display name
  personId: number;           // FK to RosterPerson.personId
  notes: string;              // Optional notes
  lastUsedAt?: string;        // ISO timestamp of last use
}
```

**`MeetingProfile`**
```typescript
{
  id: string;                 // String ID (e.g., "default-all")
  name: string;               // Profile name (Chinese)
  description?: string;       // Optional description
  includedSubgroups: string[]; // Group patterns to include (supports wildcards)
  lateAfterMinutes: number;   // Minutes before marking as late (default: 10)
  returnWindowMinutes: number; // Minutes to allow return before marking as returned (default: 8)
  meetingIds: string[];       // Zoom meeting IDs associated with profile
  topicKeywords: string[];    // Meeting topic keywords for auto-detection
  active: boolean;            // Whether profile is active
}
```

### Session Models

**`SessionRecord`**
```typescript
{
  id?: number;                // Auto-incremented DB ID
  sessionId: string;          // Zoom meeting session ID
  originSessionKey: string;   // Stable cross-client identity
  sessionRevision: number;    // Meeting-owned monotonic revision
  recordSource: 'meeting_live' | 'main_import' | 'main_restore';
  startedAt: string;          // ISO timestamp
  endedAt?: string;           // ISO timestamp
  isActive: boolean;          // Whether session is currently active
  needsExport: boolean;       // Whether session needs to be exported
  mode: 'generic' | 'roster'; // Attendance tracking mode
  meetingUUID?: string;       // Zoom meeting UUID
  meetingId?: string;         // Zoom meeting ID
  meetingTopic?: string;      // Meeting topic/name
  privilegeAcquiredAt: string; // When host/co-host privilege was acquired
  guessedProfileId?: string;  // Auto-guessed profile ID
  selectedProfileId?: string; // User-selected profile ID
  movementEvents: MovementEvent[]; // Join/leave/waiting-room movement facts
  sessionParticipants: SessionParticipant[]; // Authoritative per-meeting participant identities
  rosterObservations: RosterObservation[]; // Debounced/polled roster snapshots for rename detection
  nameChangeEvents: NameChangeEvent[]; // Rename audit trail, separate from movement logs
  latestRoster: ZoomParticipantRecord[]; // Latest participant list
  manualSnapshots: ManualSnapshot[]; // Manual participant snapshots
  reconciliationDecisions: ReconciliationDecision[]; // User reconciliation choices
  derivedRows: AttendanceRow[]; // Cached attendance projection; not source of truth
  exportedAt?: string;        // ISO timestamp of export
  lastSubmittedAt?: string;   // Sync bookkeeping for Meeting-owned sessions
}
```

**`SessionParticipant`**
```typescript
{
  sessionParticipantId: string;     // Stable identity inside one meeting session
  currentParticipantUUID: string;   // Latest Zoom UUID for this participant
  participantUUIDs: string[];       // Historical UUIDs, including safe same-name rejoins
  currentScreenName: string;        // Latest display name
  screenNames: string[];            // Historical display names for audit/debugging
  role: string;
  currentLocation?: 'meeting' | 'waiting-room';
  firstSeenAt: string;
  lastSeenAt?: string;
  identityResolution: 'new_identity' | 'uuid_direct' | 'name_rejoin' | 'ambiguous';
  hasAmbiguousName: boolean;
}
```

**Identity constraints**
- Same UUID always continues the same `sessionParticipantId`
- A new UUID can reuse an old `sessionParticipantId` only when the prior participant is inactive and the name match is unique
- If another live participant already has that same name, do not guess; create/keep separate identities until a later rename makes the participants distinguishable
- A rename updates the participant's current effective name and can rebind the whole current meeting history to a different `RosterPerson`

### Sync-Specific Models

- `SessionPolicy`
  - keyed by `originSessionKey`
  - stores Main archive authority: `accepted | suppressed | imported_authoritative`
- `AliasMutationOutboxItem`
  - Meeting-owned pending durable alias request
- `AliasMutationReviewItem`
  - Main-owned rejected alias mutation requiring review
- `SessionSyncAck`
  - Main ack state for revisioned Meeting session sync

**`ManualSnapshot`**
```typescript
{
  id: string;                 // Snapshot ID
  timestamp: string;          // ISO timestamp
  participants: SnapshotParticipant[];
}
```

**`SnapshotParticipant`**
```typescript
{
  participantUUID: string;
  screenName: string;
  screenNamePinyin: string;
  role: string;
  location: 'meeting' | 'waiting-room';
  matchedPersonId?: number;
  matchedCanonicalName?: string;
  matchStatus: MatchStatus;   // 'matched' | 'unmatched' | 'guest' | 'split' | 'ambiguous'
}
```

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
  - `movementEvents[]`
  - `sessionParticipants[]`
  - `rosterObservations[]`
  - `nameChangeEvents[]`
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
  - canonical archive / re-import format
  - contains movement events, session participants, roster observations, name change events, profile snapshot/id, reconciliation decisions, derived rows, and manual snapshots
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

### Completed
- ✅ Generic mode works with no roster
- ✅ Roster mode shows only current-session guidance
- ✅ Main Client can import roster / aliases / profiles before the meeting
- ✅ Meeting Client sees cached config without new import
- ✅ Manual snapshot button persists snapshots and exports them
- ✅ Session JSON export/import works
- ✅ Session summary CSV export works
- ✅ Snapshot CSV export works
- ✅ Alias decisions are reusable and exportable
- ✅ Pinyin can be stored and corrected manually in roster
- ✅ Active-speaker timeline has been removed from the active product path
- ✅ Roster CSV import with preview/confirm workflow
- ✅ Alias (zoom-name-matching) CSV import with preview/confirm workflow
- ✅ Config bundle export (roster + aliases + profiles)
- ✅ Multi-column filtering for roster and alias tables
- ✅ Bulk delete for roster and alias entries
- ✅ Cascading delete (roster person → aliases)
- ✅ Name collision detection (canonical names and aliases must be unique)
- ✅ Meeting Profile workspace (create/edit/import/manage profiles)
- ✅ SlideOverPanel-based editors for roster, aliases, and profiles (replaced inline editing)
- ✅ Special Participants list with bulk action controls (mute, video, waiting room, remove)
- ✅ Raise Hand tracking with onReaction handler and save functionality
- ✅ Blacklist auto-removal to waiting room
- ✅ DataTable reusable component with bulk selection mode
- ✅ Toast notification system with progress indicator and pause-on-hover
- ✅ One-way sync model (config: Client→Meeting, sessions: Meeting→Client)
- ✅ Session cleanup after successful sync
- ✅ Heartbeat-based session end detection
- ✅ **All tables migrated to DataTable** (Alias, Meeting Profile, Archive Analytics)
- ✅ **Import flows moved to SlideOverPanel** (Roster, Alias, Profile)
- ✅ **Form validation with field-level errors** for all creation forms
- ✅ **Autocomplete for Alias person selection** (search by ID, name, or pinyin)
- ✅ **Auto-generate pinyin** when editing Roster canonical name
- ✅ **Boolean checkbox display** in DataTable (green, disabled, 1.25rem)
- ✅ **Built-in "+" Add button** in DataTable component
- ✅ **DataTable bulk action bar** with integrated bulk mode toggle, selection count, and custom actions
- ✅ **DataTable header snippet** support for integrating workspace titles and dirty indicators
- ✅ **DataTable import action** prop for moving import buttons into table toolbar
- ✅ **DataTable filter toolbar** with visual separator between header and filters
- ✅ **All workspace tables migrated** to use integrated header, bulk actions, and import buttons
- ✅ **Enhanced disabled button styling** (gray, opacity 0.6, not-allowed cursor)
- ✅ **Analytics panel HTML rendering** fixed (no more svelte code showing)
- ✅ **Removed action columns** from Alias and Profile tables
- ✅ **Increased form font sizes** (0.95rem labels, 1rem inputs)
- ✅ **Increased import preview height** (24rem → 32rem)
- ✅ **Type errors fixed** (Toast exports, DataTable render functions, repository types)
- ✅ **CSS cleanup** (removed unused .filter-row and table styles)
- ✅ **Client UI reorganization** - Config workspaces simplified with single-panel layout
- ✅ **Live admin panel improvements** - Blacklist management separated from Special Participants
- ✅ **Raise hand tracking fixed** - Using correct onFeedbackReaction and onRemoveFeedbackReaction SDK handlers
- ✅ **Current Status table filtering** - Added name/pinyin/status filters to live attendance panel
- ✅ **Unexpected matched roster visibility** - In roster mode, matched people outside the current meeting profile remain visible under their original group, show a warning marker with tooltip, and unlock an expected vs out-of-scope chip filter only when such rows exist
- ✅ **Raise Hand Records panel** - Standalone component with 3 collapsible sections (current hands, history, captured snapshots)
- ✅ **Raise hand event ordering fix** - Using `receivedAt` (ms precision) + sequence numbers for stable ordering of rapid events
- ✅ **Raise hand capture with auto-expand** - "Capture Raise Hand List" button with auto-open panel and expand latest capture
- ✅ **Name lookup for lower hand events** - Resolves participant names from roster/history to avoid "Unknown" in display
- ✅ **Meeting profile wildcard rules** - `Included Subgroups` and `Group Sort Order` now support simple `*` wildcard matching (start/middle/end); `Meeting IDs` remain exact-match and topic keywords remain substring-based
- ✅ **Settings example-data seed** - Main Client Settings can append deterministic English or Chinese example roster, alias, and profile data with conflict-safe abort behavior
- ✅ **Settings blank-slate reset** - Main Client Settings can clear all local app data with confirmation and return the app to a fresh-install state

### In Progress / TODO
- 🔄 **Untested features requiring manual testing:**
  - Special Participants bulk actions (mute, video, waiting room, remove)
  - Blacklist auto-removal and manual actions
- 🔄 Profile-based attendance filtering (by group and attendance level)

### Future Work (Live Meeting Admin Features)
- 📋 **Sleepy participant detection** (consideration)
  - UI for flagging sleeping participants
  - Quick remove/waiting room action with photo capture
  - Disciplinary record keeping

### Future Work (UX Improvements)
- 📋 **Table row inline editing** - Re-enable for quick edits without opening panel
- 📋 **Keyboard shortcuts** - For common bulk actions

### Future Work (Sync & Session Management)
- 📋 Manual QA for the new sync review workflow and live restore/delete guardrails
- 📋 More granular archive tooling on top of `sessionPolicies` if product needs bulk suppress/restore flows

## Short Description For Another Agent
This repo has a Dexie-centered live dashboard + archive workflow for Chinese-speaking Zoom meeting operators. The app supports two modes: generic (no roster) and roster-based. Key features include config import/export (roster CSV, alias CSV, profiles JSON), session export/import, live attendance statuses, reconciliation, and manual participant snapshots. The internal schema uses English keys, while user-facing CSV/UI uses Chinese-first bilingual labels.

**Current Architecture:**
- Svelte 5 with runes (`$state`, `$derived`, `$effect`)
- Dexie/IndexedDB for local storage (isolated per webview)
- Zoom postMessage API for ownership-aware cross-webview sync
- Config workspaces: Roster Management, Alias Batch Review, Meeting Profiles, Archive Analytics
- Import system with preview/confirm workflow and validation rules
- Meeting profiles determine attendance scope (groups + attendance levels); subgroup applicability and group sort order use simple `*` wildcard matching
- Settings page can seed deterministic example config data in English or Chinese without overwriting existing conflicting config, and can clear local data back to a blank slate with confirmation

**Safe sync mental model:**
- Main owns durable config and archive policy
- Meeting owns live session capture
- Config is snapshot-replaced from Main to Meeting
- Meeting alias edits are requests, not durable writes
- Meeting sessions are submitted to Main by `originSessionKey + sessionRevision`
- Main delete/reimport/restore decisions must flow through `sessionPolicies`

**Reusable Components:**

> **⚠️ STYLE GUIDE — MANDATORY FOR ALL UI CHANGES**
>
> All UI work MUST conform to the **Opus "Calm Authority" Design System**.
> - **Design guide:** [`src/designDemo/docs/Opus-DESIGN_SYSTEM_GUIDE.md`](src/designDemo/docs/Opus-DESIGN_SYSTEM_GUIDE.md) — authoritative reference for colors, typography, spacing, layout rules, component specs
> - **Live demo:** [`src/designDemo/pages/OpusDesignDemo.svelte`](src/designDemo/pages/OpusDesignDemo.svelte) — interactive reference implementation
> - **CSS variable prefix:** `--haven-` (e.g., `--haven-primary`, `--haven-bg`, `--haven-surface`)
> - **Token definitions go in `src/app.css`** under `:root { }` — this is the only global stylesheet
> - **No hardcoded hex colors** in component `<style>` blocks — always use `var(--haven-*)` tokens
> - **Svelte scoped CSS** — styles in `.svelte` files do not cascade to children. Each component must reference tokens independently.
> - **Key constraints:** 18px body text, 10px button radius, no decorative animations (only 0.15s hover/focus transitions + SlideOverPanel slide), disabled buttons at `opacity: 0.45`
> - **Meeting viewport:** 347–787px (Zoom AppBar sidebar). Design for 100% width, 8px side padding, ultra-compact header ≤100px vertical.
> - **Main Client:** 90vw / max-width 1080px, centered. Breadcrumb navigation.

- **DataTable** (`src/components/common/DataTable.svelte`): Reusable table with bulk selection, multi-column filtering, clickable rows, height-limited scrolling, built-in "+" Add button, and auto-checkbox display for booleans. Features integrated header snippet support, bulk action bar with custom actions, import button integration, filter toolbar with separator, and selection count badge. Use for all data tables.
- **ChipFilter** (`src/components/common/ChipFilter.svelte`): Draggable chip-based filter component with dnd-kit integration. Features expandable/collapsible sections, Active/Bypass toggle, custom cursor-following tooltip with debounce, and bilingual support. Used for status and group filtering in LiveSessionDashboard.
- **Toast** (`src/components/common/Toast.svelte` + `src/stores/toast.ts`): Global notification system. Use `toast.success()`, `toast.error()`, `toast.info()`, `toast.warning()` for all user feedback. Auto-dismisses after 5s, pauses on hover, shows progress bar.
- **SlideOverPanel** (`src/components/common/SlideOverPanel.svelte`): Slide-in panel for forms and details. Use for edit forms, import flows, and detail views.
- **ConfirmDialog** (`src/components/common/ConfirmDialog.svelte`): Confirmation dialog for destructive actions.
- **RaiseHandPanel** (`src/components/meeting/RaiseHandPanel.svelte`): Standalone raise hand tracking with 3 sections (current hands, history with search, captured snapshots). Uses `receivedAt` + sequence for stable event ordering.
- **Meeting runtime helper** (`src/components/meeting/meeting-runtime.ts`): Central bridge for Meeting-tab actions that need Zoom SDK access plus repository writes. Tabs import this directly instead of receiving action props from `Meeting.svelte`.

**Key Files:**
- `src/lib/models.ts`: TypeScript interfaces for all data models (includes `RaiseHandEntry`, `RaiseHandCapture`)
- `src/lib/repository.ts`: Database operations and queries (includes `saveRosterPersonEntry` with create/update support)
- `src/lib/dexie-sync.ts`: Sync serialization/deserialization helpers
- `src/lib/name-utils.ts`: Name utilities including `buildPinyin` for auto-generating pinyin
- `src/components/common/ChipFilter.svelte`: Draggable chip filter component with dnd-kit integration
- `src/components/meeting/SpecialParticipantsPanel.svelte`: Live meeting admin controls
- `src/components/meeting/RaiseHandPanel.svelte`: Raise hand tracking component
- `src/stores/toast.ts`: Global toast notification store

**Form Validation Pattern:**
Creation forms (Roster, Alias, Profile) use a consistent validation pattern:
- `fieldErrors: Record<string, string>` - Stores errors for individual fields
- `triedToSave: boolean` - Tracks if user attempted to save (triggers error display)
- Save buttons always enabled (except when `isBusy`) to allow validation trigger
- Field errors shown with red borders and messages below inputs
- Form-level error summary in pink box above action buttons
- All errors cleared on form reset
