---
title: Auto Attendance
description: Monitor real-time attendance statuses and summaries.
---

The **Auto Attendance tab** is the main hub for live monitoring. It shows a table of all participants in the meeting with their current statuses, and provides summary counts for quick decision-making.

## What You See

### Summary Bar (Top)

At the very top, you'll see color-coded summary counts:

- **Present** (green): Participants currently in the meeting.
- **Late** (yellow/orange): Expected participants who arrived after the late threshold.
- **Missing** (red): Expected participants who have not yet appeared.
- **Left Early** (purple): Participants who left before the meeting ended.
- **Returned** (blue): Participants who were absent for a period, then came back.
- **Guest** (gray): Participants not on the roster.
- **Unmatched** (gray with alert): Participants in the meeting with no Name Matching rule.

**Tip**: These counts update in real-time as the meeting progresses. Use them to scan the overall situation at a glance (e.g., "5 people are still missing; do we wait or start?").

### Participant Table (Main Area)

Below the summary bar, you'll see a scrollable table with one row per participant:

| Column | What It Shows | Example |
|--------|---------------|---------|
| **Name** | Participant's display name or matched roster name. | "John Wang" or "李明" |
| **Status** | Current status with a colored chip. | "Present" (green), "Late" (orange), "Missing" (red) |
| **Arrival Time** | When the participant joined. *Only shown for those who joined.* | "2:05 PM" |
| **Duration** | How long they've been in the meeting. *Updates live.* | "15 minutes" |

**Tip**: Use the Name column to verify Name Matching worked correctly. If you see "Unmatched" status, the person's Zoom name couldn't be mapped to the roster.

## Filtering by Status

In Roster Mode, you can filter the table to show only certain statuses:

1. Click the **Filter** button or icon at the top of the Auto Attendance tab.
2. A filter panel expands showing status checkboxes (Present, Late, Missing, Left Early, Returned, Guest, Unmatched).
3. **Check** the statuses you want to see; **uncheck** others.
4. The table updates in real-time to show only rows matching your selections.

**Common filter use cases**:
- **Filter: Missing only** → Focus on who you still need to follow up with.
- **Filter: Late only** → Verify late arrivals and check if they need attendance warnings.
- **Filter: Unmatched only** → See if there are people you forgot to add Name Matching rules for.
- **No filter** → See the full picture of all participants.

## Using Auto Attendance During a Meeting

### Early in the Meeting (First 10–15 Minutes)

1. **Open Auto Attendance tab** (default when you launch AttendFlow).
2. **Watch for arrivals**:
   - Participants appear in the table as they join.
   - Status starts as blank, then updates based on late threshold and roster rules.
3. **Note missing people**:
   - If someone important is still Missing, consider sending a reminder.
   - Use the Filter to show only Missing if you want to focus on who's absent.

### Mid-Meeting

1. **Monitor status changes**:
   - If someone's status was "Present" and becomes "Left Early", they've left the meeting but might return.
2. **Spot unmatched arrivals**:
   - If an "Unmatched" person joins, verify:
     - Is this person on your roster? If yes, add a Name Matching rule.
     - Is this a guest or external attendee? Confirm whether they should be expected.
3. **Capture attendance records** (if needed):
   - Switch to Manual Attendance tab and capture a checkpoint attendance record.

### Near End of Meeting

1. **Final count**:
   - Verify final Present count before closing the meeting.
   - Confirm there are no surprising Missing entries.
2. **Prepare for export**:
   - Note the final statuses so you know what to expect in the Attendance record export.

## Status Reference

### Generic Mode (No Roster)

In Generic Mode, statuses are simpler:
- **Present**: In the meeting right now.
- **Left Early**: Was in the meeting, left before the meeting closed, and is not currently present.
- **Returned**: Was absent for longer than the configured return window, then came back.

### Roster Mode (Roster Loaded)

In Roster Mode, you get richer statuses:
- **Present**: Expected and in the meeting now.
- **Late**: Expected and in the meeting, but arrived after the late threshold.
- **Missing**: Expected but has not appeared yet (or the meeting ended and they never joined).
- **Left Early**: Expected, was present at some point, then left and is still gone.
- **Returned**: Was absent beyond the return window, then re-appeared.
- **Guest**: Not on the roster; marked as outside the scope.
- **Unmatched**: In the meeting but the Zoom name couldn't be matched to a roster entry.

## Common Actions in Auto Attendance

### Action: Follow Up with Late Arrivals

1. Filter by **Late**.
2. Note the names and arrival times.
3. Consider whether to wait for more people, or proceed with the meeting.
4. Send a message (e.g., "We'll get started; recordings will be available") if you decide to start without latecomers.

### Action: Identify Unmatched People

1. Filter by **Unmatched**.
2. For each person, decide:
   - Are they on the roster but just need a Name Matching rule? (e.g., "李明" needs to map to "Li Ming").
   - Or are they a legitimate guest who should stay as Unmatched?
3. After the meeting, add Name Matching rules for next time to improve matching accuracy.

### Action: Verify Missing People

1. Filter by **Missing**.
2. For each person, verify:
   - Did they RSVP? Are they definitely expected?
   - Can you send them a reminder or text?
3. Wait until you're confident they won't join before marking the meeting as fully tracked.

### Action: Monitor Overall Engagement

1. Keep the Full (unfiltered) view open.
2. Scan the Present count periodically:
   - If the main speaker or essential attendee left early (Left Early status), that may be notable.
   - If you see lots of people coming and going (high Returned / Left Early counts), that may signal connection issues or a split-schedule event.

## Tips for Effective Monitoring

- **Maximize the Meeting Panel**: If text is too small, adjust the UI size in [Global Settings](/getting-started/global-settings/) before your next meeting.
- **Keep Auto Attendance visible**: Minimize or close other apps so you can quickly scan the table.
- **Use filter strategically**: Don't leave the filter on one status all meeting long; switch between Full view and targeted filters to keep awareness of the big picture.
- **Capture attendance records at key moments**: If the meeting has distinct phases (intro, breakout, Q&A), capture one at each phase boundary. This creates a useful historical record.
- **Don't get distracted**: You're monitoring; let Zoom handle technical issues. Focus on attendance data.

## Troubleshooting Auto Attendance

| Issue | Likely Cause | Solution |
|-------|--------------|----------|
| Participant not appearing | They haven't joined yet, or Zoom hasn't synced their data to the app. | Wait a few seconds; the list updates every few seconds. |
| Status not updating | The app may have stalled or lost connection. | Refresh the Meeting Panel by minimizing and re-opening it. |
| Everyone shows "Unmatched" | Name Matching rules weren't loaded, or the app is in Generic Mode. | Check [Settings Panel](/settings-panel/overview/) to verify Name Matching rules are configured. |
| Table is too small to read | UI size setting needs adjustment. | Go to [Global Settings](/getting-started/global-settings/) and increase Meeting UI Size. |
| Filter button not visible | The Meeting Panel may be too narrow. | Expand the Meeting Panel side panel or adjust screen layout. |

## Next Steps

- **Want to take manual attendance records?** → [Manual Attendance Tab](/meeting-panel/manual-attendance/)
- **Need exact join/leave times?** → [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/)
- **Tracking raised hands?** → [Raise Hand Tab](/meeting-panel/raise-hand/)
- **After the meeting, export records** → [Attendance Records Export Workflow](/workflows/attendance-records-export-workflow/)

## Related Links

- [Meeting Panel Overview](/meeting-panel/overview/) – Understand all four tabs.
- [Manual Attendance Tab](/meeting-panel/manual-attendance/) – Capture attendance checkpoints.
- [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/) – Review exact join/leave times.
- [Name Matching Workflow](/workflows/name-matching-workflow/) – Set up accurate name mappings.
- [Global Settings](/getting-started/global-settings/) – Adjust UI size and language.
- [Meeting Panel Troubleshooting](/meeting-panel/troubleshooting/) – Resolve issues.

## Screenshots

- IMAGE NEEDED: Auto Attendance table showing participants with status colors (green=Present, yellow=Late, red=Missing, purple=Left Early).
- IMAGE NEEDED: Summary bar at top showing count badges.
- IMAGE NEEDED: Filter panel open with status checkboxes.
- IMAGE NEEDED: Filtered view showing only "Missing" status participants.
