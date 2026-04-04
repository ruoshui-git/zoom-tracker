---
title: Attendance Records
description: Browse, filter, inspect, and manage Attendance Records.
---

Attendance Records store completed and in-progress data captured by Meeting Panel.

![Attendance Records list](../../../assets/gallery/5-view-historical-records.png)
*Attendance Records list showing past meetings and records*

## Available actions

- Open a record detail view.
- Filter records by start date.
- Export one record to JSON and/or CSV.
- Export manual attendance records within a record to CSV.
- Export selected records to JSON.
- Export all visible records to JSON.
- Import past records from JSON files.

## Export after a meeting

For most meetings, this is the page you return to first after the meeting ends.

- Open the new record and confirm the meeting title, time range, and attendance mode.
- If you need a durable archive or later re-import, export **JSON**.
- If you need a spreadsheet-ready report, export **CSV**.
- If you captured checkpoints during the meeting, export **manual attendance records CSV** as well.


## Record state notes
- In-progress records continue receiving updates from live tracking. They cannot be deleted.
- Export marks records as exported.

:::tip
If a record does not change from **In Progress** after the meeting ends, keep the Settings Panel open and either use the sync button or open a new Zoom meeting briefly so the Meeting Panel can finish syncing. AttendFlow cannot complete that sync unless both the Meeting Panel and the Settings Panel are running.
:::

## Attendance Score and Grade
Attendance Score is a percentage calculated as the ratio of present duration to total meeting duration.

Attendance Grade is a bucketed label derived from the attendance score. Current rules are:
 - 90% and above: Excellent
 - 75% to 89%: Good
 - 50% to 74%: Moderate
 - 1% to 49%: Poor
 - 0%: Absent

These thresholds are currently not configurable.

## Using Records Details View
Click on a record to open the details view.

Information here is largely the same as those in the Meeting Panel. However:
1. You cannot edit or adjust any data here. This is a read-only historical view.
2. Full participant statuses will be shown, instead of any status hiding rules that may be applied in the Meeting Panel. (Such as hiding "Seen" status if "Full Present" also applies.)
3. Profile and related settings will be shown as they were at the end of the meeting.

## Related Links

- [Import and Export Attendance Records](/settings-panel/import-export-attendance-records/) - Format options and file naming.
- [Attendance Records JSON Fields](/technical-reference/attendance-records-json-fields/) - Field-level reference.
- [Attendance Records CSV Columns](/technical-reference/attendance-records-csv-columns/) - Exact CSV columns.
