---
title: Entry/Exit
description: Review participant movement timeline with timestamps.
---

The **Entry/Exit tab** provides a complete chronological record of all join, leave events during the meeting. This is useful when you need exact timestamps or want to understand participant movement patterns.

![Entry/Exit tab](../../../assets/gallery/3-entry-exit-logs.png)
_Entry/Exit tab showing join and leave events with timestamps_

## What the Log Shows

A scrollable timeline with one row per event:

| Time     | Name      | Event Type          |
| -------- | --------- | ------------------- |
| 18:51:35 | John Wang | Left Meeting        |
| 18:40:52 | Li Ming   | Joined Waiting Room |
| 18:35:00 | John Wang | Joined Meeting      |
| 18:35:00 | John Wang | Left Waiting Room   |

Each event captures:

- **Exact timestamp** (to the second).
- **Participant name** (as shown in Zoom).
- **Event type**
  - Joined Meeting
  - Left Meeting
  - Joined Waiting Room
  - Left Waiting Room
  - In Meeting At Startup (if they were already in the meeting when you launched AttendFlow)
  - In Waiting Room At Startup (if they were in the waiting room when you launched AttendFlow)

## Filters & Search

You can filter the log by event type. Or search by participant name or pinyin to find specific events.

![Filter and sort stack for Entry/Exit panel](../../../assets/meeting-panel/entry-exit-filters.png)
_Entry/Exit filters: filter by event type or search by name/pinyin_

:::note
Filters here are not sortable as they are in Auto Attendance.
:::

## Comparing Entry/Exit with Auto Attendance

**Entry/Exit**: Shows the _timeline_—every join/leave event in order.

**Auto Attendance**: Shows the _current state_—who's present right now and their status.

## Related Links

- [Meeting Panel Overview](/meeting-panel/overview/) – Understand all four tabs.
- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – See current statuses (compare with timeline).
- [Manual Attendance Tab](/meeting-panel/manual-attendance/) – Capture manual attendance record checkpoints.
- [Attendance Records Export](/settings-panel/attendance-records/) – Export full logs after meeting.
- [Technical Reference: JSON Fields](/technical-reference/attendance-records-json-fields/) – Entry/exit log JSON structure.
