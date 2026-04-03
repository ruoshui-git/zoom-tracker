---
title: Import and Export Behavior
description: Detailed runtime behavior for Attendance records and full backup data movement.
---

## Attendance records export behavior

- Per-record export can produce JSON, summary CSV, and manual attendance snapshots CSV.
- If no file type is selected, export fails.
- Successful export updates record as exported.

## Attendance records import behavior

- Accepts array payload, single bundle payload, or single record payload.
- Bundle payload must use version 3.
- Validation runs before write.
- Invalid payload throws explicit errors.

## Full backup export behavior

Full backup JSON includes:

- sessions
- sessionPolicies
- rosterPeople
- aliasMappings
- attendanceProfiles
- aliasMutationReviewItems
- processedAliasMutations
- appMeta

Backup metadata:

- version (must be 3)
- backedUpAt timestamp

## Full backup restore behavior

- Restore is blocked when live meeting tracking is active.
- Preview phase shows current vs incoming counts by section.
- Commit replaces local data atomically in one transaction.
- If restore fails in transaction, no partial state remains.

## Safety behavior

- Clear local data is blocked when live meeting tracking is active.
- Full restore and clear local data are intentionally destructive operations.

## Compatibility notes

- Unsupported backup version is rejected.
- Invalid JSON is rejected.
- Missing required top-level arrays in backup are rejected.

## Screenshot placeholders

- IMAGE NEEDED: Full backup restore preview section table.
- IMAGE NEEDED: Warning dialog before destructive restore commit.
