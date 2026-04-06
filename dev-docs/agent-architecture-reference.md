# AttendFlow Architecture Reference (Detailed)

This document contains detailed architecture and product notes moved out of `AGENTS.md`.
Use this as a long-form reference. The compact, always-on agent contract remains in `AGENTS.md`.

## Why This File Exists

- Prevent stale or excessive instructions in always-on agent context.
- Preserve detailed design rationale and operational notes.
- Keep architecture/history available without forcing every task to load it.

## Detailed Product Summary

`zoom-tracker` repository hosts AttendFlow, a Zoom App for meeting operators, with Chinese-first UX and export-first reliability.

Design intent:

- Live meeting operations must stay focused and lightweight.
- Dexie is local operational storage, but exported artifacts are the long-term portable record.
- Users may edit config externally (Excel) and re-import.

## Import / Export Reference

### Config files

- `roster.csv`
  - Chinese headers by default (with bilingual support)
  - Supports: `id`, `canonicalName/姓名`, `pinyin/拼音`, `group/分组`, `active/启用`, `delete/删除`
- `zoom-name-matching.csv`
  - Chinese headers by default (with bilingual support)
  - Supports: `id`, `canonicalName/姓名`, `nickname/昵称`, `delete/删除`, `lastUsed/最后使用时间`
- `meeting-profiles.json`
  - Internal English keys

### Session exports

- `session-<date>-<sessionId>.json` (canonical re-import format)
- `session-<date>-<sessionId>.csv` (reporting)
- `session-snapshots-<date>-<sessionId>.csv` (manual snapshots)

Canonical implementation:

- `src/lib/roster-import.ts`
- `src/lib/alias-import.ts`
- `src/lib/repository.ts`

## Ownership Model Details

- Zoom webviews are isolated; IndexedDB is not shared between Meeting and Main/Settings.
- Cross-webview sync uses Zoom `postMessage` envelopes.
- Heartbeat defaults: 15s interval, 45s timeout.

### Authority split

- Main/Settings owns durable config and archive policy.
- Meeting owns live session capture and revisioning.

### Session policy semantics

- `accepted`
- `suppressed`
- `imported_authoritative`

Canonical implementation:

- `src/App.svelte`
- `src/lib/dexie-sync.ts`
- `src/lib/sync-policy.ts`
- `src/lib/repository.ts`

## Runtime Surfaces

1. Install (web)
2. Settings panel (`inMainClient`)
3. Meeting panel (`inMeeting`)

Routing/context detection:

- `src/App.svelte`

## Operating Modes

### Generic mode

- No roster expected list.
- Tracks live seen/late/left/returned behavior.

### Roster mode

- Uses roster + alias + meeting profile.
- Adds expected/missing/unmatched/guest behaviors.

## Reconciliation Notes

- Canonical name visibility is required in reconciliation UX.
- Stored roster pinyin overrides generated fallback pinyin.
- Shared/duplicate display names should not be auto-stitched by guesswork.

Canonical logic:

- `src/lib/session-engine.ts`
- `src/components/meeting/tabs/AttendanceNameMatchingSubview.svelte`
- `src/components/meeting/tabs/NameChangeLogSubview.svelte`

## Meeting Profile Notes

- Profiles are scoped views over a shared roster population.
- Guessing may use meeting ID/topic but should preselect, not silently force.
- Subgroup matching and sort order may include `*` wildcard behavior.

Canonical code:

- `src/lib/profile-patterns.ts`
- `src/lib/repository.ts`
- `src/components/mainClient/MeetingProfileWorkspace.svelte`

## Design System Notes

Primary references:

- `src/designDemo/docs/Opus-DESIGN_SYSTEM_GUIDE.md`
- `src/designDemo/pages/OpusDesignDemo.svelte`

Implementation rules:

- Use `--haven-*` tokens.
- Keep Meeting UI compact for Zoom sidebar constraints.
- Reuse shared common components where possible.

## Historical / Temporary Work

Do not place temporary task logs in `AGENTS.md`.
Use these locations instead:

- `agent-tasks/`
- `notes-ignore/`
- targeted docs under `docs/`

## Maintenance Rule

When code changes conflict with this doc:

1. Verify source-of-truth behavior in code.
2. Update this doc and AGENTS accordingly.
3. Prefer linking canonical files over duplicating schema-level detail.
