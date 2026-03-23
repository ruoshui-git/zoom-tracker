# Zoom Tracker Agent Handoff

## Project Statement
`zoom-tracker` is a Zoom App for host/co-host operators who need a reliable live dashboard for meeting attendance and participant management, especially for Chinese-speaking groups. The app should help the operator stay focused during the meeting, capture exportable raw/session data, and support later reconciliation and reporting without making the live UI too noisy.

The app is **not** intended to be the only permanent source of truth. Dexie/IndexedDB is the live and local archive store, but exported files must be first-class so data can survive app reinstall/refresh and be reprocessed later.

Current development can optimize for a clean-slate fresh install. The app is not in production yet, so temporary compatibility breaks inside the repo are acceptable as long as the current implementation works correctly from a fresh install and the older code can still serve as reference when needed.

## Current Progress
Completed in the repo so far:

- Added shared app/domain types in [src/lib/models.ts](src/lib/models.ts)
- Expanded Dexie schema in [src/database/db.ts](src/database/db.ts) with new tables for:
  - `sessions`
  - `rosterPeople`
  - `aliasMappings`
  - `meetingProfiles`
  - `appMeta`
- Added shared helpers:
  - [src/lib/name-utils.ts](src/lib/name-utils.ts)
  - [src/lib/file-transfer.ts](src/lib/file-transfer.ts)
  - [src/lib/csv.ts](src/lib/csv.ts)
  - [src/lib/repository.ts](src/lib/repository.ts)
  - [src/lib/session-engine.ts](src/lib/session-engine.ts)
  - [src/lib/repository.ts](src/lib/repository.ts) now also exposes direct alias save/delete helpers for config-side management
- Added explicit new-app architecture scaffolding for future implementation/testing
  - [src/lib/new-app/contracts.ts](src/lib/new-app/contracts.ts) now defines the planned frontend workspaces, route ids, and service contracts
  - [src/lib/new-app/frontend-architecture.ts](src/lib/new-app/frontend-architecture.ts) now exposes a working frontend architecture service for:
    - config import preview
    - config import commit
    - current config bundle export
    - alias batch actions
    - per-session analytics summary
    - multi-session archive analytics summary
    - participant-focused archive analytics summary across selected sessions
    - export package preparation
  - [src/components/common/ArchitecturePlaceholder.svelte](src/components/common/ArchitecturePlaceholder.svelte) plus new workspace placeholder views now provide renderable shells for planned meeting/client surfaces
  - [functions/src/new-app/contracts.ts](functions/src/new-app/contracts.ts) and [functions/src/new-app/index.ts](functions/src/new-app/index.ts) now define backend job contracts and unimplemented function entry points
- Added a reusable config panel in [src/components/common/ConfigManager.svelte](src/components/common/ConfigManager.svelte)
  - it now includes an alias review/manage section for recent mappings
  - operators can add manual aliases, edit existing alias target/notes, and delete alias rows directly from config
  - it now also shows cross-session archive usage counts and recent archive hits for each alias mapping
  - alias review now supports bulk-friendly search, source filtering, usage filtering, and alternative sorting modes
  - alias review now also supports bulk selection/deletion for the current filtered result set
  - each alias row now shows clearer provenance context including source type, creation time, and whether the target person is provisional
- Added a new session detail component in [src/components/common/SessionRecordDisplay.svelte](src/components/common/SessionRecordDisplay.svelte)
- Added worker-backed export plumbing:
  - [src/lib/export-queue.ts](src/lib/export-queue.ts)
  - [src/lib/file-transfer.ts](src/lib/file-transfer.ts)
  - [src/components/common/ExportTray.svelte](src/components/common/ExportTray.svelte)
  - mounted globally in [src/App.svelte](src/App.svelte)
  - export queue state now tracks per-file worker/open lifecycle, including:
    - `uploading`
    - `ready`
    - `opening`
    - `opened`
    - `failed`
  - failed export attempts
  - exports now upload UTF-8 content to the Cloudflare worker at `https://zoom-download-worker.ruoshuim.workers.dev`
  - [src/lib/file-transfer.ts](src/lib/file-transfer.ts) supports overriding that base URL with `VITE_ZOOM_DOWNLOAD_WORKER_BASE_URL`
  - export tray now shows upload/open state, reopen actions, file-level failures, and bulk failure history
  - export tray is now collapsible, auto-expands for newly added exports, highlights newly added rows, and shows a stronger help callout plus a floating launcher when empty
  - the floating export-tray launcher now opens the tray and scrolls it into view so the control does not appear to disappear when clicked
  - [src/lib/export-queue.ts](src/lib/export-queue.ts) now deduplicates queued artifacts by filename + mime type so stale entries do not leave files stuck in an old `uploading` / `preparing download` state
  - implementation note: in Svelte 5/runes mode, avoid storing effect-only bookkeeping such as “previous ids/counts” in `$state(...)` when the same effect also writes those values; plain locals are safer there and prevent `effect_update_depth_exceeded`
- Mounted that config panel into:
  - [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
  - [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
- Added `papaparse` as a dependency for CSV import/export
- Added `@types/papaparse` as a dev dependency
- `pnpm run check` now passes with `0 errors and 0 warnings`
- Main Client now has an initial new-archive surface:
  - new session list
  - JSON session import
  - session detail display
  - export button for new-format session artifacts
- Export behavior now works like this:
  - app uploads each generated export file to the Cloudflare download worker
  - app then calls Zoom `openUrl(...)` with the worker-provided download URL instead of relying on browser blob downloads
  - each generated export file is also tracked in a visible in-app export tray / export center
  - operators can reopen a worker-backed download page from the tray if the initial open did not surface cleanly in Zoom
  - current worker links are temporary and expire after roughly 5 minutes
- Meeting Client now starts using the new Dexie `sessions` flow:
  - [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte) no longer initializes the old `trackerData` blob
  - it now starts a fresh session segment for each app run and appends live participant / waiting-room events into `sessions.rawEvents`
  - it keeps `latestRoster` refreshed from current Zoom participants
  - the manual snapshot button now writes to `manualSnapshots` through `captureManualSnapshot(...)`
  - it exposes a lightweight current-session dashboard with:
    - generic / roster mode switch
    - meeting profile selection
    - refresh roster
    - manual snapshot
    - end current session
- Meeting Client now also exposes the new meeting-side workspace route in [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
  - [src/components/meeting/MeetingWorkspacesRouter.svelte](src/components/meeting/MeetingWorkspacesRouter.svelte) now mounts `/tracker/workspaces/*`
  - [src/components/meeting/MeetingOperationsWorkspace.svelte](src/components/meeting/MeetingOperationsWorkspace.svelte) now replaces the placeholder with a real operations workspace backed by live meeting state
  - the meeting operations workspace now shows:
    - live session summary cards
    - operator alert reminders
    - quick mode/profile/actions
    - recent event feed
- Main Client / Meeting Client no longer rely on explicit Zoom `connect()` / `onConnect()` bridge status for the new architecture
  - meeting-side session/config writes already flow through shared Dexie state
  - main/client archive views already refresh through `liveQuery`
  - current product assumption is that both Zoom surfaces share the same IndexedDB/Dexie storage context
- Bootstrap order is now:
  - fetch current participants first
  - create the fresh session segment
  - write `joinedBefore` / `waitingRoomJoinedBefore`
  - only then register live Zoom event listeners
- Same-name participants are now separated by `participantUUID` in the derived attendance model instead of being merged by normalized Zoom name
- Meeting UI now includes a compact recent-event list so live join/leave/waiting-room capture is visible
- [src/components/common/SessionRecordDisplay.svelte](src/components/common/SessionRecordDisplay.svelte) now displays live/match statuses in Chinese labels
- `pnpm run check` passes with `0 errors and 0 warnings` after the meeting migration batch
- `pnpm run check` still passes with `0 errors and 0 warnings` after the bootstrap/same-name batch
- Added a dedicated live meeting dashboard in [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte)
  - Meeting view now uses that dashboard instead of relying on the generic `SessionRecordDisplay`
  - it shows live session summary cards, unresolved reconciliation items, live status rows, and recent snapshots
- Meeting shell/operations UI has now been cleaned up around a dashboard-first layout
  - [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte) now puts the live dashboard first
  - meeting controls and config access now live in collapsible secondary panels below the dashboard
  - user-facing meeting UI text has been restored to Chinese-first wording after the temporary English regression
- Generic mode meeting UX is now intentionally slimmer
  - if no roster is loaded, roster-only controls and summaries are hidden or collapsed by default
  - the live dashboard now suppresses roster-only reconciliation counts/columns when running in generic mode
  - the standalone meeting operations workspace now avoids showing unusable roster-specific buttons/cards in generic mode
- Meeting-side dashboard responsibilities are now more clearly separated
  - [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte) is now the primary live attendance/reconciliation surface
  - [src/components/meeting/MeetingOperationsWorkspace.svelte](src/components/meeting/MeetingOperationsWorkspace.svelte) is now focused on quick actions, alerts, recent events, and profile/mode controls rather than duplicating the main dashboard summary
  - in generic mode, the reconciliation panel is hidden entirely instead of showing a placeholder explanation
  - the meeting operations workspace now uses shared session-mode label helpers so the `通用模式` / `花名册模式` text switches correctly with the UI language
- Added active meeting reconciliation actions backed by [src/lib/repository.ts](src/lib/repository.ts)
  - manual match to roster person
  - mark Zoom name as guest
  - create provisional person and immediately match it
  - persist alias mappings during manual/provisional reconciliation
- Meeting reconciliation has been expanded beyond unresolved-name handling
  - [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte) now has an `已处理对照` section for browsing current session decisions
  - existing decisions can now be changed to a different roster match, switched to guest, switched to provisional, or cleared
  - current decision values can be loaded back into the editing controls for quick adjustment
- Session-level shared-name split handling is now supported
  - [src/lib/repository.ts](src/lib/repository.ts) now supports `split` reconciliation decisions for a Zoom name mapped to multiple roster people in the current session
  - [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte) now lets the operator select 2+ people for a shared Zoom name and save that as a session-only split decision
  - split decisions intentionally do not become reusable alias mappings; they stay session-scoped
- [src/lib/repository.ts](src/lib/repository.ts) now supports safer reconciliation updates
  - session-managed manual/provisional alias mappings are replaced cleanly when a decision changes
  - clearing a session reconciliation decision also removes related manual/provisional alias mappings for that Zoom name
- [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte) now wires clear-decision and split-decision actions into the live dashboard
- Archive/session detail surface has been strengthened in [src/components/common/SessionRecordDisplay.svelte](src/components/common/SessionRecordDisplay.svelte)
  - adds high-level session summary cards for rows, statuses, snapshots, decisions, and raw event counts
  - adds raw event type counts plus a recent-event list
  - adds a visible reconciliation decision list in the archive/detail view
  - adds per-snapshot drilldown tables so manual snapshot contents can be reviewed after the meeting
- Archive/session detail now supports real post-meeting reconciliation edits
  - extracted a reusable reconciliation panel into [src/components/common/SessionReconciliationPanel.svelte](src/components/common/SessionReconciliationPanel.svelte)
  - [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte) now reuses that shared panel instead of owning separate reconciliation UI logic
  - [src/components/common/SessionRecordDisplay.svelte](src/components/common/SessionRecordDisplay.svelte) now allows archive-side match, guest, provisional, split, and clear actions
  - archive-side reconciliation edits now share the same workflow as the live meeting screen and keep archived sessions marked for re-export after changes
- Archive/session detail now includes adjacent snapshot comparison summaries
  - [src/components/common/SessionRecordDisplay.svelte](src/components/common/SessionRecordDisplay.svelte) can now compare neighboring manual snapshots
  - the archive view shows who newly appeared, who disappeared, who moved between meeting/waiting room, and whose matching changed between snapshots
- Removed the unused legacy component [src/components/meeting/GetRoster.svelte](src/components/meeting/GetRoster.svelte)
  - it was no longer referenced by the active meeting flow
  - manual snapshots remain handled by the new session-based meeting controls instead
- Removed the old live `trackerData` runtime path from the active app shell
  - [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte) no longer shows or depends on an in-memory legacy live record strip
  - [src/stores/zoom.ts](src/stores/zoom.ts) no longer exposes the old persisted `trackerData` runtime store/init path
  - [src/components/common/utils.ts](src/components/common/utils.ts) has been removed because `handleEndRecord()` is no longer needed
- Removed the remaining old-format viewer path and compatibility components
  - [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte) no longer shows a legacy compatibility section
  - [src/components/mainClient/SingleRecordPage.svelte](src/components/mainClient/SingleRecordPage.svelte) now serves only new-format session archives
  - [src/database/db.ts](src/database/db.ts) no longer defines or references `trackerDataTb` in the active schema declarations
  - old-format viewer components and helper files have been removed, including:
    - `src/components/common/TrackerDataDisplay.svelte`
    - `src/components/common/RosterRecordsDisplay.svelte`
    - `src/components/common/EntranceHistoryDisplay.svelte`
    - `src/components/common/RosterDisplay.svelte`
    - `src/lib/zoomUser.ts`
- Main Client archive surface has been reshaped in [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
  - active session summary is now front-and-center
  - pending export reminder is visible
  - recent new-format session archives are prioritized
  - legacy tracker UI is pushed into an explicit compatibility section
  - the major main-client sections are now collapsible, using the same triangle-style disclosure indicator pattern as the live meeting dashboard
  - the main-client shell/workspace area now uses a steadier width so switching workspaces causes less horizontal jumping
- Main Client now also exposes real new-architecture workspace routes in [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
  - [src/components/mainClient/ClientWorkspacesRouter.svelte](src/components/mainClient/ClientWorkspacesRouter.svelte) now mounts `/client/workspaces/*` routes
  - [src/components/mainClient/ConfigWorkspace.svelte](src/components/mainClient/ConfigWorkspace.svelte) now provides a fuller config management surface using the shared frontend architecture service, including:
    - current roster/alias/profile counts plus dirty-state visibility
    - config import preview
    - config import commit directly from the new workspace
    - bundled config export for roster / aliases / profiles
  - [src/components/mainClient/AliasBatchWorkspace.svelte](src/components/mainClient/AliasBatchWorkspace.svelte) now provides a fuller alias-management surface, including:
    - single-row manual alias add/edit
    - batch delete / retarget / append-note actions
    - source / usage / sort filtering
    - archive usage history summaries per alias
    - provenance details for manual/import/provisional aliases
  - [src/components/mainClient/ArchiveHistoryWorkspace.svelte](src/components/mainClient/ArchiveHistoryWorkspace.svelte) now provides a real archive browsing/filtering table
  - [src/components/mainClient/ArchiveAnalyticsWorkspace.svelte](src/components/mainClient/ArchiveAnalyticsWorkspace.svelte) now provides multi-session archive analytics including:
    - filtered multi-select session picking
    - aggregate totals across selected sessions
    - mode/export-status breakdowns
    - per-session comparison rows for missing/late/unmatched/guest/snapshot/decision counts
    - participant-focused historical summary rows grouped by personId or unresolved Zoom name
    - click-through participant drilldown into exact session-by-session status history and archive links
  - [src/components/mainClient/ExportCenterWorkspace.svelte](src/components/mainClient/ExportCenterWorkspace.svelte) now provides a stronger export workflow including:
    - selectable session export package generation for JSON / summary CSV / snapshot CSV
    - shared worker upload/open/completed/failed export state visibility
    - retry for failed session/config export attempts
    - one place to clear stale export state when needed
- [src/components/mainClient/SingleRecordPage.svelte](src/components/mainClient/SingleRecordPage.svelte) now labels new-format session detail vs old-format detail more clearly
- Added shared Chinese label helpers in [src/lib/session-labels.ts](src/lib/session-labels.ts)
- Session exports now use more Chinese-first spreadsheet values in [src/lib/repository.ts](src/lib/repository.ts)
  - summary CSV now maps statuses/locations/match states to Chinese labels
  - timestamps are exported in `yyyy-LL-dd HH:mm:ss`
  - snapshot CSV uses `参与者标识` instead of raw `participantUUID` as the column header
  - summary CSV includes clearer fields like role, current location, current presence, shared-name hint, and notes
  - session export helpers now also support preparing a selectable subset of artifacts instead of always forcing JSON + both CSV files together
- Legacy tracker compatibility UI has been simplified in [src/components/common/TrackerDataDisplay.svelte](src/components/common/TrackerDataDisplay.svelte)
  - only roster snapshots and entrance history are surfaced
  - active-speaker timeline is no longer shown there
- Active-speaker cleanup is now complete in the active product path
  - [src/App.svelte](src/App.svelte) no longer requests `onActiveSpeakerChange`
  - [src/stores/zoom.ts](src/stores/zoom.ts) no longer captures or stores active-speaker timeline data
  - [src/components/common/SpeakerTimelineDisplay.svelte](src/components/common/SpeakerTimelineDisplay.svelte) has been removed
- `pnpm run check` continues to pass with `0 errors and 0 warnings` after each of the above chunks when run with escalated permissions in this environment
- Participant tracking has been updated to group by name instead of participantUUID:
  - [src/lib/session-engine.ts](src/lib/session-engine.ts) now uses normalized name as the state key instead of participantUUID
  - this prevents "stranded" people showing as `leftEarly` when someone exits and rejoins with the same name
  - the system now tracks all participantUUIDs seen for each name in `participantUUIDs` array
  - manual snapshots still use participantUUID for differentiation as intended
  - `AttendanceRow` model now includes optional `participantUUIDs` field
- Added simultaneous duplicate name detection and warning:
  - [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte) now detects when multiple participants with the same name are simultaneously present
  - a visible warning banner shows affected names and counts when duplicates are detected
  - this warning only appears when there are actual simultaneous duplicates in the current roster
- Event log panel added to live dashboard:
  - [src/components/meeting/LiveSessionDashboard.svelte](src/components/meeting/LiveSessionDashboard.svelte) now has a collapsible "Event Log" section
  - shows all raw events (join/leave/waiting-room) in a scrollable list with max-height
  - supports search by name/pinyin
  - supports filter by event type
  - shows event time, participant name, event type, and location
  - clear filters button resets search and type filter
- `getMeetingParticipants` is now called on every participant change event with debouncing:
  - [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte) queues participant change events and flushes them after a 1-second cooldown
  - this batches rapid events (e.g., moving multiple people to waiting room) into a single roster refresh
  - manual actions (refresh roster, manual snapshot) flush pending events immediately
  - reduces excessive API calls while ensuring all events are captured accurately
- Fixed race condition in event saving:
  - multiple concurrent event handlers were reading/writing session state simultaneously
  - now uses Dexie `update()` for atomic partial updates
  - creates plain JavaScript objects (not Dexie objects) when computing derived rows
  - JSON serialization applied before IndexedDB storage to prevent DataCloneError
- Event log panel text visibility fixed:
  - explicit colors set for search input, filter dropdown, and clear button
  - placeholder text has proper contrast color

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

## Session: Cross-WebView Sync & UI Improvements (Latest)

### Cross-WebView Sync Implementation
- **Problem**: Zoom changed app isolation; IndexedDB no longer shared between Meeting and Main Client webviews
- **Solution**: Implemented heartbeat-based sync via Zoom `postMessage` API
  - Meeting sends heartbeat every 15 seconds
  - Main Client tracks connection (45s timeout)
  - Auto-sync on first connection
  - Manual "Sync Data" button in app header
  - Two-way sync: Meeting sends sessions, Main Client sends config
  - Connection status displayed: "已连接" / "未连接"
  - Error messages properly translate and update on language change

### UI String Simplification
Comprehensive pass to reduce technical jargon and improve clarity:

**Terminology changes:**
- 别名 → 用户名匹配 (alias → name match)
- 花名册 → 名单 (roster → list)
- 快照 → 记录 (snapshot → record)
- 会话 → 会议 (session → meeting, when referring to meetings)

**Key UI updates:**
- LiveSessionDashboard: 实时会务面板 → 会议面板, 系统名单行 → 总人数, 事件日志 → 进出记录
- SessionRecordDisplay: 当前会话详情 → 会议记录详情, 原始事件 → 进出记录
- ConfigManager: 别名表 → 用户名匹配表, 别名管理 → 用户名匹配管理
- session-labels.ts: Simplified status labels (在会中 → 在会，花名册模式 → 名单模式, etc.)

### Full App Backup/Restore
- **New feature**: Export/import all app data in single JSON file
- `exportAllAppData()` / `importAllAppData()` in repository.ts
- Backup includes: sessions, roster, aliases, profiles, app meta
- Validation: version check, structure validation, detailed error messages
- UI: New "完整数据备份" section in ConfigManager with export/restore buttons
- Warning note about data overwriting on restore

### Meeting Operations Workspace Fix
- Removed routing dependency that was breaking inline display
- Now embeds MeetingOperationsWorkspace directly instead of via router
- Panel shows content immediately when expanded

### Bug Fixes
- Session JSON import validation (required fields, array validation)
- Multiple file import handling (properly processes all selected files)
- Removed Export Center workspace (redundant with per-session export)
- Added individual export buttons to Session Detail (JSON, Summary CSV, Records CSV)

### Files Modified
- `src/App.svelte` - Sync logic, heartbeat, connection status
- `src/lib/dexie-sync.ts` - New sync service (serialization, chunking, validation)
- `src/lib/repository.ts` - Backup/restore functions, import validation
- `src/lib/session-labels.ts` - Simplified status labels
- `src/components/meeting/Meeting.svelte` - Direct workspace embedding
- `src/components/meeting/LiveSessionDashboard.svelte` - UI string updates
- `src/components/common/SessionRecordDisplay.svelte` - Export buttons, UI strings
- `src/components/common/ConfigManager.svelte` - Backup/restore UI, UI strings
- `src/components/mainClient/ConfigWorkspace.svelte` - UI strings
- `src/components/mainClient/AliasBatchWorkspace.svelte` - UI strings
- `src/components/mainClient/Client.svelte` - UI strings, sync message handling
- `src/lib/new-app/contracts.ts` - Removed export-center from workspace list
- `src/lib/i18n.ts` - Removed export-center translations

### Testing Notes
- Test sync by opening both Meeting and Main Client
- Verify heartbeat in console: "Heartbeat started (Meeting client)"
- Check connection status updates in both clients
- Test backup/restore with full data export/import
- Verify all UI strings display correctly in both Chinese and English

## Session: Sliding Panels, Archive Redesign, and Animation Improvements

### SlideOverPanel Component (NEW)
- Created reusable sliding panel component in `src/components/common/SlideOverPanel.svelte`
- Features:
  - Slides in from right with smooth animation (slide + fade transitions)
  - Resizable width (drag left edge, 450-1200px range)
  - Keyboard support (ESC to close, arrow keys to resize)
  - Configurable z-index for layering control
  - Accessible (ARIA roles, keyboard navigation)

### Archive History Redesign
- Removed `ArchiveHistoryWorkspace.svelte` (deleted file)
- Integrated full archive history into Main Client's "All Meeting Records" panel
- **New features:**
  - Month-based search (ISO YYYY-MM format, defaults to current month)
  - Instant filtering on input change
  - Fixed-height scrollable table (max 24rem, prevents page spam)
  - Result count display
  - All sessions visible (removed 8-session limit)
- Removed archive-history from workspace routes and i18n

### LiveSessionDashboard Collapsible
- Dashboard now collapsible via `<details>` element
- Header row serves as clickable summary
- Collapse/expand arrow indicator (▸) rotates when open
- Reduces clutter when operator needs to focus on other panels

### ExportTray Improvements
- Converted to use SlideOverPanel (slides from right)
- **Z-index hierarchy fixed:**
  - ExportTray panel: 2000
  - ExportTray floating button: 2100
  - Other panels: 1000-1001
- Floating button always visible when tray closed (removed `hasAnyItems` condition)
- Panel auto-closes when download initiated (shows browser download page)
- Always mounted in App.svelte (removed conditional wrapper)

### Animation Improvements
- Replaced `fly` transition with `slide` + `fade` for smooth panel animations
- Backdrop: fade 200ms
- Panel: slide in 400ms, slide out 300ms (cubicOut easing)
- Removed conflicting CSS keyframe animations

### Meeting Operations Workspace Cleanup
- Removed "Recent Events" section (redundant with LiveSessionDashboard event log)
- Removed description text under title
- Kept only: Quick Actions + Operator Alerts

### UI String Refinements
- SessionRecordDisplay: 导出快照 CSV → 导出手动记录名单 CSV
- SessionRecordDisplay: Hide "待处理" and "人工判定" cards when count is 0
- LiveSessionDashboard: 考勤面板 as title

### Files Modified
- `src/components/common/SlideOverPanel.svelte` (NEW) - Sliding panel component
- `src/components/common/ExportTray.svelte` - Converted to SlideOverPanel, z-index fixes
- `src/components/mainClient/Client.svelte` - Archive search, session detail panel
- `src/components/mainClient/ArchiveHistoryWorkspace.svelte` (DELETED)
- `src/components/mainClient/ClientWorkspacesRouter.svelte` - Removed archive route
- `src/components/meeting/LiveSessionDashboard.svelte` - Collapsible dashboard
- `src/components/meeting/MeetingOperationsWorkspace.svelte` - Removed redundant sections
- `src/components/common/SessionRecordDisplay.svelte` - Conditional stat cards
- `src/lib/new-app/contracts.ts` - Removed archive-history workspace
- `src/lib/i18n.ts` - Removed archive-history translations

### Testing Notes
- Test sliding panel animation (should slide smoothly from right)
- Verify ExportTray appears on top of session detail panel
- Test month search in archive (should filter instantly)
- Test dashboard collapse/expand in Meeting
- Verify floating ExportTray button reappears after closing panel
- Test panel resize with mouse drag and keyboard (arrow keys)

Not done yet:

- Reconciliation UI now supports unresolved names and reviewing/editing current session decisions, but it is still limited
  - there is now a stronger alias review area in config with filtering and batch deletion, but it is still not a full import-review/batch-edit workflow
  - the dedicated alias batch workspace now covers most common add/edit/filter/history actions, but there is still no richer merge workflow or more advanced provenance-aware bulk editing
- Architecture/usability note:
  - the new config workspace is now much closer to being independently usable, because preview/import/export no longer relies only on the legacy shared config panel
  - the older shared `ConfigManager` is still mounted, but the new alias workspace now covers much more of the practical alias-management flow
- Readiness note:
  - the app is now close to usable for a fresh-install internal/pilot workflow because the core path is present:
    - config import/export
    - live meeting capture
    - manual snapshots
    - reconciliation
    - archive import/export/detail
    - export retry/history visibility
    - workspace-native config and alias management for common operations
  - it is still not fully “finished” or production-hardened because:
    - some richer config/alias workflows still live partly in the older shared panel instead of being fully retired into the newer architecture-native workspaces
    - export delivery now depends on the external Cloudflare worker being reachable and healthy
    - the current worker only supports single-file download links; multi-file ZIP packaging is still not implemented on the worker side
- Main/archive detail pages are improved, but still have room to grow
  - there is now a stronger multi-session archive analytics workspace with participant drilldown, but there is still no longer-range trend charting, subgroup-level aggregation, or richer timeline-style visualization of those participant transitions
- Architecture note:
  - the frontend architecture scaffold is now partially implemented and wired into real client workspaces
  - the meeting-side operations workspace route is now real, but only that first meeting workspace is implemented
  - the explicit Zoom cross-surface connect bridge has been removed from the active new-architecture UI path; shared Dexie/liveQuery state is the intended sync model unless Zoom storage isolation proves otherwise
- Export tray is now the operational UI for worker-backed export status, reopen, and failure handling
- The app no longer relies on browser blob-download behavior for the primary export path
- Export UX still has room to grow:
  - worker links are temporary
  - the current worker does not yet support multi-file ZIP responses
  - there is still no deeper native save/history integration beyond the in-app export status surfaces
- Theme note:
  - the repo still has a global dark-preferred base theme in `src/app.css`
  - several new custom panels use light backgrounds
  - future UI work must set both background and foreground colors together on those panels to avoid white-on-white or dark-on-dark regressions

Recommended next implementation batch:

1. Continue improving reconciliation depth
   - consider adding broader batch alias actions such as retargeting, merge, or shared note updates
   - consider deepening provenance further when operators need import-file or session-origin traces
2. Consider follow-up archive/detail polish
   - richer aggregate analytics if needed beyond the new cross-session summary table
   - deeper snapshot analytics if the user wants more than adjacent change summaries
   - side-by-side or timeline-style participant review if operators need denser drilldown tools
3. Continue the new architecture rollout
   - expand the meeting-side workspace beyond the current operations workspace if more meeting surfaces are needed
   - continue replacing reliance on the older shared panels with the newer workspace-native flows where needed
   - implement the backend job contracts under `functions/src/new-app/`
4. Continue improving worker-backed export/save UX
   - consider ZIP/multi-file worker support so one export action can produce one download
   - consider link refresh/regeneration flows when temporary worker URLs expire
   - consider richer per-file success/failure explanations if Zoom suppresses or blocks `openUrl`

## Tooling Notes
- Prefer `pnpm` over `npm` for dependency management and scripts in this repo.
- Use `pnpm add <pkg>` when introducing libraries.
- Use `pnpm <script>` or `pnpm run <script>` rather than the npm equivalent when recommending commands.
- A CSV library is already approved and installed: `papaparse`.
- The environment has been hitting `EPERM` errors when reading some binaries under `node_modules`, so verification commands may fail even when code changes are otherwise reasonable.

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
- Dexie is currently shared well enough between Meeting Client and Main Client.
- `connect` / `postMessage` should **not** be the new architecture.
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
- Profiles are like “class views” over a shared population
- Same person can appear in multiple profiles
- Profile can be guessed from:
  - Zoom Meeting ID
  - meeting topic/name
- Guess should preselect, not silently force
- User can switch profile during session

## Recommended Implementation Order
### Phase 1: Data Layer
- Extend Dexie schema to add:
  - `sessions`
  - `rosterPeople`
  - `aliasMappings`
  - `meetingProfiles`
  - `appMeta` or equivalent dirty-state storage
- Add import/export helpers for:
  - roster CSV
  - alias CSV
  - profiles JSON
  - session JSON
  - session summary CSV
  - snapshot CSV
- Add UTF-8 BOM export for Excel-friendly Chinese CSVs
- Add file import decoding tolerant of UTF-8 / UTF-8 BOM / common Chinese encodings if feasible

### Phase 2: Session Engine
- Add new raw event model independent of legacy local dump patterns
- Add derived-row calculation for live dashboard
- Add profile guessing helper
- Add name matching helper:
  - canonical name
  - stored pinyin
  - alias map
  - manual session decisions
- Add session lifecycle:
  - start/resume active session
  - append raw events
  - store latest roster
  - finalize session
  - mark `needsExport`

### Phase 3: Meeting Client UI
- Rebuild [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
- Add:
  - live dashboard
  - generic / roster mode switch
  - profile guess + manual override
  - manual snapshot button
  - reconciliation panel
  - export reminder banner
  - config manager access
- Remove active-speaker timeline from the main meeting UI

### Phase 4: Main Client UI
- Rebuild [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
- Add:
  - config import/export surface
  - current active session view
  - finished session list
  - session JSON import
  - session detail link
  - export reminder indicators
- Update [src/components/mainClient/SingleRecordPage.svelte](src/components/mainClient/SingleRecordPage.svelte) to show:
  - summary rows
  - raw event stats
  - manual snapshots
  - export buttons

### Phase 5: Cleanup
- Remove active-speaker timeline from core components and data flow
- Retire or rewrite any remaining migration-era components that are not part of the new session/archive product

## Concrete Next Files To Touch
- [src/database/db.ts](src/database/db.ts)
- [src/components/meeting/Meeting.svelte](src/components/meeting/Meeting.svelte)
- [src/components/mainClient/Client.svelte](src/components/mainClient/Client.svelte)
- [src/components/mainClient/SingleRecordPage.svelte](src/components/mainClient/SingleRecordPage.svelte)
- New helper modules under `src/lib/`

## Suggested New Helper Files
- `src/lib/models.ts`
- `src/lib/name-utils.ts`
- `src/lib/csv.ts`
- `src/lib/file-transfer.ts`
- `src/lib/session-engine.ts`
- `src/lib/repository.ts`

## Notes From Current Attempt
- A large `apply_patch` attempt failed because the command payload was too large for the Windows sandbox runner.
- Another agent should prefer smaller patches, one file at a time or a few files at a time.
- `pnpm add papaparse` has already been run successfully.
- `npm run check` currently fails in this environment with an `EPERM` read error inside `node_modules`, so verification may need either:
  - a smaller direct build/test command that avoids the failing tool path, or
  - escalated permissions if the environment is blocking file reads
- In practice, `pnpm run check` does pass reliably when rerun with escalated permissions in this environment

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
This repo needs to move from a single localStorage-backed “tracker dump” into a Dexie-centered live dashboard + archive workflow. The user wants a Chinese-first Zoom host/co-host tool with two modes: generic (no roster) and roster-based. The key deliverables are config import/export, session export/import, live attendance statuses, reconciliation, and manual participant snapshots. Keep internal schema in English, user-facing CSV/UI in Chinese, and do not redesign around Zoom app cross-instance messaging.
