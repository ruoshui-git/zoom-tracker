# AttendFlow Agent Contract

This file is the always-on instruction contract for coding agents in this repo.
Keep this file concise and stable. Detailed product specs and historical notes are in `docs/agent-architecture-reference.md`.

## Purpose

`zoom-tracker` repository hosts AttendFlow, a Zoom App attendance workflow for Chinese and English-speaking host/co-host operators.

Core goal:

- Provide reliable live meeting operations plus exportable records for later reconciliation.

Durability rule:

- Dexie/IndexedDB is local operational storage, not the only long-term record.
- Export/import formats are first-class and must remain stable.

## Runtime Surfaces

The app has 3 runtime surfaces:

1. Install (web)
2. Settings panel (`inMainClient`)
3. Meeting panel (`inMeeting`)

Entry routing and runtime detection are in `src/App.svelte`.

## Ownership And Sync (Non-Negotiable)

These are hard invariants. Do not bypass.

- Main/Settings panel is the only durable writer for config tables:
  - `rosterPeople`
  - `aliasMappings`
  - `meetingProfiles`
- Meeting panel owns live capture for active sessions.
- Main/Settings panel owns archive authority and policy decisions.

Cross-panel protocol:

- Config sync direction: Main -> Meeting snapshot replace only.
- Session sync direction: Meeting -> Main revisioned upsert only.
- Alias mutations from Meeting are requests only:
  - `aliasMutationOutbox` -> Main validate -> commit or review item.
- Cross-client logical identity is `originSessionKey`.
- Session monotonic revision is Meeting-owned (`sessionRevision`).

Policy authority:

- `sessionPolicies` in Main controls `accepted | suppressed | imported_authoritative`.
- Imported/restore-authoritative Main sessions must win over later Meeting updates.

Cleanup and lifecycle:

- Session cleanup is retention-only, never correctness-critical.
- Main fallback closure is defensive only; Meeting revisioned `SESSION_UPSERT` remains authoritative.

Canonical code:

- `src/App.svelte`
- `src/lib/dexie-sync.ts`
- `src/lib/sync-policy.ts`
- `src/lib/repository.ts`

## Product Guardrails

- Chinese-first UI copy; English schema/constants.
- Human-edited CSV config should default to Chinese headers.
- Session archive JSON uses stable English keys.
- Generic mode must remain useful without roster.
- Roster mode adds expected/absent/unmatched/guest semantics.
- Live meeting surface should avoid archive-style weekly/monthly aggregation.
- Manual participant snapshots must remain supported.

## Name Integrity Rules

- Canonical roster names must be unique (normalized).
- Alias Zoom names must be unique (normalized).
- Alias name cannot collide with any canonical name (normalized).
- Runtime duplicate match detection must fail safely rather than guessing.

Canonical code:

- `src/lib/config-name-rules.ts`
- `src/lib/roster-import.ts`
- `src/lib/alias-import.ts`
- `src/lib/session-engine.ts`

## Data Model Source Of Truth

Do not treat this file as schema source.

Canonical schema/types are in:

- `src/lib/models.ts`
- `src/database/db.ts`

If docs conflict with code, update docs to code (or explicitly change code + tests).

## UI / Design System Rules

For UI work, follow Haven design tokens and component patterns.

Canonical references:

- `src/designDemo/docs/Opus-DESIGN_SYSTEM_GUIDE.md`
- `src/designDemo/pages/OpusDesignDemo.svelte`
- `src/app.css`

Hard constraints:

- Use `--haven-*` tokens; avoid hardcoded colors in component styles.
- Respect compact meeting viewport constraints.
- Prefer existing shared components (`DataTable`, `SlideOverPanel`, `ConfirmDialog`, `Toast`, etc.).
- Do not use `title` attr on html elements. Use existing `Tooltip` component. `title` will no render correctly in the current environment.

## Tooling Notes

- Use `pnpm` for package/script workflows.
- `papaparse` is approved and already installed.
- Environment may produce intermittent `EPERM` reads under `node_modules`; request elevation when checking code hit these errors.

## Keep This File Healthy

When architecture/product details grow:

- Keep only stable, always-needed invariants here.
- Move volatile detail to `docs/agent-architecture-reference.md`.
- Avoid task logs, rollback notes, or temporary checklists in this file.
