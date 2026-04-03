---
title: Import Attendance Records
description: Import Attendance records and full app backup files.
---

## Import modes

1. Attendance record import
- Accepts record JSON payload.
- Supports single record bundle and list payloads.

2. Full backup restore
- Accepts full backup JSON.
- Replaces local data atomically after validation.

## Blocking condition

- Full backup restore is blocked if a live meeting Attendance record is active.

## Required validations for Attendance record import

- sessionId must exist.
- originSessionKey must exist.
- startedAt must exist.
- mode must be generic or roster.
- movementEvents, sessionParticipants, rosterObservations, nameChangeEvents, manualSnapshots, reconciliationDecisions arrays must exist.

## Screenshot placeholders

- IMAGE NEEDED: Attendance record import dialog.
- IMAGE NEEDED: Full backup restore preview with section counts.
