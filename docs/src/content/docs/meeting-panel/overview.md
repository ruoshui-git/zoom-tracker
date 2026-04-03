---
title: Overview
description: Meeting Panel structure and daily operating flow.
---

The **Meeting Panel** is where you actively monitor and manage attendance during a live Zoom meeting. It's designed for quick visual scanning and real-time decisions as the meeting happens.

## When You Use the Meeting Panel

- **During a meeting**: After you launch AttendFlow in the meeting apps panel.
- **Any role**: Host or co-host (participants and guests have limited access).
- **Duration**: From meeting start until meeting end (or whenever you're done monitoring).

## The Four Operating Tabs

AttendFlow provides four tabs to give you different views of the same meeting data:

### 1. Auto Attendance (Default Tab)

**Purpose**: Monitor live statuses of all participants at a glance.

- Real-time table showing participant names and current statuses (Present, Late, Missing, Left early, Returned, Guest, Unmatched).
- Color-coded status chips for quick visual scanning.
- Summary counts at the top (e.g., "45 Present, 2 Late, 5 Missing").
- Filterable by status type (e.g., show only "Missing" to follow up with absent attendees).

**When to use**: During the meeting. Check this tab regularly to:
- Verify expected attendees have arrived.
- Catch late arrivals and take action if needed.
- Spot unexpected guests or matches issues.
- Monitor who left early before the meeting ends.

**Learn more**: [Auto Attendance Tab](/meeting-panel/auto-attendance/)

### 2. Manual Attendance (Checkpoint Tab)

**Purpose**: Capture attendance manual attendance records at specific moments (e.g., roll call, check-in time, discussion breakout).

- "Capture Attendance" button to capture the state of all participants at that instant.
- Manual attendance records are time-stamped and saved to the Attendance record.
- Multiple manual attendance records per meeting are allowed.

**When to use**: During the meeting, at key moments:
- Starting roll call: Take a manual attendance record to mark official attendance time.
- During breakouts: Capture who's in each breakout at a specific moment.
- After questions: Manual attendance record participation after a key discussion point.
- Before break: Lock in attendance before an extended break.

**Learn more**: [Manual Attendance Tab](/meeting-panel/manual-attendance/)

### 3. Entry/Exit (Timeline Tab)

**Purpose**: See the exact chronological sequence of when people joined and left.

- Scrollable timeline of all join/leave/re-join events.
- Timestamps for each event (useful for verifying exact arrival time).
- Shows the complete meeting history from start to end.

**When to use**: During or after the meeting:
- **During**: If you need to verify exact join times (e.g., "Did they arrive before or after 2:05pm?").
- **After**: For follow-up or reconciliation (e.g., "When exactly did person X leave?").

**Learn more**: [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/)

### 4. Raise Hand (Participation Tab)

**Purpose**: Track who raised their hands during the meeting.

- Log of all raised hand events with timestamps.
- Useful if engagement or participation counts matter for your records.

**When to use**: During or after the meeting:
- **During**: If you're tracking speaker turn-taking or question engagement.
- **After**: For analysis of participation patterns or engagement metrics.

**Learn more**: [Raise Hand Tab](/meeting-panel/raise-hand/)

## Typical Meeting Operator Routine

Here's how a typical meeting flows:

1. **Before meeting**: Verify that your role is host or co-host. Do any needed roster or Meeting profile setup in Settings Panel beforehand.

2. **At meeting start**:
   - Launch AttendFlow in the meeting (Apps > AttendFlow).
   - Confirm the Auto Attendance tab shows participants as they join.

3. **During meeting**:
   - **Keep Auto Attendance tab visible** for live monitoring. Watch for late arrivals (status = "Late"), missing attendees (status = "Missing"), or unmatched names (status = "Unmatched").
   - **Capture attendance records** if you have scheduled check-in times (e.g., at 2:00pm, at break time, etc.). Click Manual Attendance > Capture Attendance.
   - **Monitor Raise Hand events** if you're tracking participation engagement. Glance at the Raise Hand tab occasionally.
   - **Reference Entry/Exit** if you need to verify exact join/leave times (e.g., "Did they arrive on time?").

4. **Before meeting ends**:
   - Confirm all expected participants are accounted for. Check your Missing, Late, and Left Early counts.
   - Take a final manual attendance record if you want to capture the true attendance-at-end state (optional but recommended).

5. **After meeting**:
   - Close AttendFlow and the meeting.
   - Open Settings Panel > Records.
   - Find your meeting record and export the records (JSON, CSV, and manual attendance records).

## Summary Metrics at a Glance

Good operators develop a routine to scan these at key moments:

- **Total Present**: How many people are actively in the meeting right now.
- **Late**: Arrivals after the late threshold.
- **Missing**: Expected people who haven't shown up yet.
- **Left Early**: People who left the meeting before it ended.
- **Returned**: People who were absent, then came back.
- **Unmatched**: People in the meeting with no matching roster entry.

These summary counts help you decide whether to pause and wait for stragglers, send a quick reminder to missing attendees, or proceed as normal.

## Meeting Panel Features in Scope

✅ **Fully supported**:
- Real-time participant status monitoring.
- Auto Attendance summary table with filtering.
- Manual attendance manual attendance records.
- Entry/exit timeline with exact timestamps.
- Raised hand event tracking.
- Live status color-coding for visual scanning.
- UI zoom control for readability on different displays.

❌ **Out of scope** (gated features):
- Special participant roles or VIP handling.
- Waiting room admission (use Zoom's native waiting room instead).
- Operations panel or host-only quick actions (handled in Settings Panel post-meeting).

## Troubleshooting Quick Links

Having an issue in the Meeting Panel? See:
- [Meeting Panel Troubleshooting](/meeting-panel/troubleshooting/) – Resolve common in-meeting issues.
- [Role Requirements](/reference/role-requirements/) – Verify you have the right role.
- [Global Settings](/getting-started/global-settings/) – Adjust UI size or language.

## Related Links

- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – Monitor live statuses.
- [Manual Attendance Tab](/meeting-panel/manual-attendance/) – Capture attendance checkpoints.
- [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/) – Review exact join/leave times.
- [Raise Hand Tab](/meeting-panel/raise-hand/) – Track participation.
- [Meeting Panel Troubleshooting](/meeting-panel/troubleshooting/) – Resolve issues.
- [Settings Panel Overview](/settings-panel/overview/) – Manage data before/after meetings.
- [First Meeting Quick Run](/getting-started/first-meeting-quick-run/) – Try AttendFlow for the first time.

## Screenshots

- IMAGE NEEDED: Meeting Panel with all four tabs visible (Auto Attendance active).
- IMAGE NEEDED: Auto Attendance table showing participants with status colors.
- IMAGE NEEDED: Summary counts (Present, Late, Missing, Left Early, Returned) at top of Meeting Panel.
