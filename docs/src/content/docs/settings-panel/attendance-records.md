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


## Record state notes
- In-progress records continue receiving updates from live tracking. They cannot be deleted.
- Export marks records as exported.

:::tip
If a record does not stop from "In Progress" after the meeting ends, open a new Zoom Meeting (it can be a personal meeting room, or one that you're not the host), and wait for the sync to complete, or manually use the sync button on the top right. The app cannot sync the records without both the Meeting Panel and the Settings Panel running. This is a known limitation.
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
