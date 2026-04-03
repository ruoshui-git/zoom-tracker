---
title: Entry and Exit Log
description: Review participant movement timeline with timestamps.
---

The **Entry/Exit Log tab** provides a complete chronological record of all join, leave, and re-join events during the meeting. This is useful when you need exact timestamps or want to understand participant movement patterns.

## What the Log Shows

A scrollable timeline with one row per event:

| Event | Time | Participant | Notes |
|-------|------|-------------|-------|
| Join | 2:05:13 PM | John Wang | Person enters meeting |
| Join | 2:06:45 PM | Li Ming | Another person enters |
| Leave | 2:23:00 PM | John Wang | Person leaves meeting |
| Join | 2:28:15 PM | John Wang | Same person re-joins |
| Leave | 3:00:00 PM | All participants | Meeting ends (implicit) |

Each event captures:
- **Event type**: Join or Leave (or Re-join if they left and came back).
- **Exact timestamp**: Down to the second.
- **Participant name**: Display name or matched roster name.
- **Duration** (if visible): How long they were present in that session.

## When to Use This Tab

### During the Meeting
- **Verify exact join time**: If someone claims they were on time, check the Entry/Exit Log to see their exact join timestamp.
- **Track disappearances**: If an important participant leaves mid-meeting, the log shows exactly when.
- **Monitor participation patterns**: See if there are multiple join/leave cycles (e.g., people dropping due to connection issues).

### After the Meeting (From Attendance Records)
- **Reconciliation**: Settle disputes about attendance time ("Didn't I arrive on time?").
- **Audit trail**: Document exact entry/exit times for compliance.
- **Analysis**: Understand dropout patterns (e.g., "Three people left at the 2:30 PM mark—connection issue?").

## Comparing Entry/Exit Log with Auto Attendance

**Entry/Exit Log**: Shows the *timeline*—every join/leave event in order.

**Auto Attendance**: Shows the *current state*—who's present right now and their status.

**Together**: Use Entry/Exit Log to understand the *why* behind Auto Attendance statuses.

*Example*: Auto Attendance shows "John Wang - Left Early" (status). Entry/Exit Log shows he joined at 2:05, left at 2:45, and never came back (timeline). So the "Left Early" status is accurate.

## Operator Tips

### Tip 1: Verify On-Time Arrivals

If someone claims they were on time but the Auto Attendance tab shows "Late":
1. Open Entry/Exit Log.
2. Find their join timestamp.
3. Compare to meeting start time + late threshold.
4. If timestamp is within threshold, the status may be incorrect; investigate further.

### Tip 2: Diagnose Connection Issues

If you see unusual join/leave patterns (rapid cycling):
1. Open Entry/Exit Log.
2. Look for participants with multiple join/leave pairs close together (e.g., join, leave 5 seconds later, re-join).
3. These indicate connection problems, not actual participation gaps.
4. Note in post-meeting follow-ups.

### Tip 3: Identify Late Arrivals

If you need to give people credit for partial attendance:
1. Open Entry/Exit Log.
2. Identify join timestamps after your late threshold (e.g., after 2:10 PM if meeting started at 2:00 PM).
3. These are your "late" arrivals.
4. Decide if they still meet your attendance requirement.

### Tip 4: Final Presence at Meeting End

To confirm who was actually present at the end:
1. Scroll to the end of Entry/Exit Log.
2. Look for the last "Leave" events before meeting end.
3. Anyone without a Leave event was still in the meeting at end (Present).
4. Anyone with a Leave before the meeting ended was present but left early.

## Accessing Entry/Exit Log After the Meeting

After the meeting ends, the complete Entry/Exit Log is embedded in your Attendance records:

1. Go to Settings panel > Attendance Records.
2. Find and click your meeting record.
3. Look for an "Entry/Exit Log" section or tab in the record details.
4. You'll see the full timeline from meeting start to end.

This log is included in both JSON and CSV exports for archival.

## Troubleshooting Entry/Exit Log

| Issue | Solution |
|-------|----------|
| Tab is empty (no events) | Either no one has joined yet, or the meeting hasn't started. Wait a moment; events should appear as people join. |
| Timestamps seem off | Verify that your device clock is correct. AttendFlow uses exact system time. |
| Missing some participants | If someone joined before you launched AttendFlow, their earlier join won't appear. Only events *after* launch are logged. |
| Export doesn't include log | Make sure you're exporting the full JSON (not just CSV). The Entry/Exit Log is part of the JSON export. |

## Related Links

- [Meeting Panel Overview](/meeting-panel/overview/) – Understand all four tabs.
- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – See current statuses (compare with timeline).
- [Manual Attendance Tab](/meeting-panel/manual-attendance/) – Capture snapshot checkpoints.
- [Attendance Records Export](/settings-panel/attendance-records/) – Export full logs after meeting.
- [Technical Reference: JSON Fields](/technical-reference/attendance-records-json-fields/) – Entry/exit log JSON structure.

## Screenshots

- IMAGE NEEDED: Entry/Exit Log showing join/leave events in chronological order.
- IMAGE NEEDED: Timestamps in Entry/Exit Log (showing hours, minutes, seconds).
- IMAGE NEEDED: Comparison: Auto Attendance tab showing current state vs. Entry/Exit Log showing timeline.
