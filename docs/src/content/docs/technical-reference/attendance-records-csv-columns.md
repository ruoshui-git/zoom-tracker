---
title: Attendance Records CSV Columns
description: Column-level reference for Attendance records CSV exports.
---

Per Attendance record export can generate two CSV files.

## Summary CSV columns

| Column key | Meaning |
|---|---|
| rowNumber | Row index in export output. |
| id | Entity ID used in row data. |
| canonicalName | Canonical roster name when matched. |
| zoomName | Current display name in Zoom. |
| zoomNameHistory | Known display-name history. |
| group | Roster group value. |
| role | Zoom role label. |
| statusTags | Status labels for quick scan. |
| location | Current participant location label. |
| matchStatus | Matched, unmatched, guest, or split label. |
| attendanceScore | Numeric attendance score. |
| attendanceGrade | Grade bucket derived from score. |
| firstJoinAt | First observed join timestamp. |
| lastSeenAt | Last observed presence timestamp. |
| totalPresenceMinutes | Total attended minutes. |
| absenceCount | Number of leave gaps counted. |
| sharedName | Flag for likely shared display name. |
| notes | Optional notes text. |

## Manual attendance snapshots CSV columns

| Column key | Meaning |
|---|---|
| manualAttendanceRecordedAt | Snapshot timestamp. |
| zoomName | Display name in snapshot. |
| participantUUID | Participant UUID in snapshot. |
| location | Meeting location label at capture time. |
| matchedPersonId | Matched roster ID if available. |
| matchedCanonicalName | Matched canonical roster name if available. |
| matchStatus | Match status at capture time. |

## Export language behavior

- CSV header labels follow export language setting.
- Data values remain based on actual record content.

## Screenshot placeholders

- IMAGE NEEDED: Summary CSV opened in spreadsheet.
- IMAGE NEEDED: Snapshot CSV opened in spreadsheet.
