---
title: Overview
description: Meeting Panel structure and daily operating flow.
---

The **Meeting Panel** is where you actively monitor and manage attendance during a live Zoom meeting. It's designed for quick visual scanning and real-time decisions as the meeting happens.

## Meeting Panel Tabs

### 1. Auto Attendance (Default Tab)

**Purpose**: Monitor live statuses of all participants at a glance.

![Auto Attendanc tab](../../../assets/getting-started/meeting-status-table.png)
_Auto Attendance tab showing participant statuses_

- Real-time table showing participant names and current statuses (Full Present, Late, Absent, Left early, Returned, Guest, Unmatched).
- Color-coded status chips for quick visual scanning.
- Summary counts at the top (e.g., "45 Full Present, 2 Late, 5 Absent").
- Filterable by status type, group, or search by name (and pinyin).

**When to use**: During the meeting. Check this tab regularly to:

- Verify expected attendees have arrived.
- Catch late arrivals and take action if needed.
- Spot unexpected guests or Name Matching issues.
- Monitor who left early before the meeting ends.

**Learn more**: [Auto Attendance Tab](/meeting-panel/auto-attendance/)

### 2. Manual Attendance (Checkpoint Tab)

**Purpose**: Capture manual records at specific moments (e.g., roll call, check-in time, discussion breakout).

![Manual Attendance tab](../../../assets/getting-started/manual-attendance.png)
_Manual Attendance tab showing capture button_

- "Capture Attendance" button to capture the state of all participants at that instant.
- Manual Attendance Records are time-stamped and saved to the Attendance Record.
- Multiple manual captures per meeting are allowed.

**When to use**: During the meeting, at key moments:

- Starting roll call: Take a manual record to mark official attendance time.
- During breakouts: Capture the participants visible from your current Zoom room.
- After questions: Take a manual record to capture participation after a key discussion point.
- Before break: Lock in attendance before an extended break.

**Learn more**: [Manual Attendance Tab](/meeting-panel/manual-attendance/)

### 3. Entry/Exit (Timeline Tab)

**Purpose**: See the exact chronological sequence of when people joined and left (meeting or waiting room).

![Entry/Exit Tab](../../../assets/gallery/3-entry-exit-logs.png)
_Entry/Exit tab showing join/leave events_

- Scrollable timeline of all join/leave/re-join events.
- Timestamps for each event (useful for verifying exact arrival time).
- Shows the complete meeting history from start to end.

**When to use**: During or after the meeting:

- **During**: If you need to verify exact join times (e.g., "Did they arrive before or after 2:05pm?").
- **After**: For follow-up or reconciliation (e.g., "When exactly did person X leave?").

**Learn more**: [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/)

### 4. Raise Hand (Participation Tab)

**Purpose**: Track who raised their hands during the meeting.

![Raise Hand tab](../../../assets/gallery/4-hand-raises.png)
_Raise Hand tab showing raised hand events_

- Log of all raised hand events with timestamps.
- Useful if engagement or participation counts matter for your records.

**When to use**: During or after the meeting:

- **During**: If you're tracking speaker turn-taking or question engagement.
- **After**: For analysis of participation patterns or engagement metrics.

**Learn more**: [Raise Hand Tab](/meeting-panel/raise-hand/)

### 5. Breakout Rooms

Open **Breakout Rooms** to see the rooms Zoom reports and check who is assigned or has joined. The round selector keeps earlier rounds available after rooms close or reopen. Confirmed room time starts at the first observation of a join. It ends when Zoom reports a change, visibility is lost, or the record ends.

Zoom may hide membership from co-hosts or limit what the app can see while the operator is inside a breakout room. The app retries temporary failures and labels gaps as unknown. Confirmed room moves stay within the same attendance record. Assignment alone does not count toward attendance.

In Settings, open a completed record's **Breakout Rooms** tab to review the rounds. JSON export contains the observations. Exporting the summary CSV also produces a breakout CSV for records with rounds.

## Typical Meeting Operator Routine

Here's how a typical meeting flows:

1. **Before meeting**: Do any needed Roster or Attendance Profile setup in Settings Panel beforehand.

2. **At meeting start**:
   - Launch AttendFlow in the meeting (Apps > AttendFlow).
   - Confirm the Auto Attendance tab shows participants as they join.

3. **During meeting**:
   - **Keep Auto Attendance tab visible** for live monitoring. Watch for late arrivals (status = "Late"), absent attendees (status = "Absent"), or unmatched names (status = "Unmatched").
   - **Capture attendance records** if you have scheduled check-in times (e.g., at 2:00pm, at break time, etc.). Click Manual Attendance > Capture Attendance.
   - **Monitor Raise Hand events** if you're tracking participation engagement. Glance at the Raise Hand tab occasionally.
   - **Reference Entry/Exit** if you need to verify exact join/leave times.

4. **Before meeting ends**:
   - Confirm all expected participants are accounted for. Check your Absent, Late, and Left Early counts.
   - Take a final manual attendance record if you want to capture the true attendance-at-end state.

5. **After meeting**:
   - Close AttendFlow and the meeting.
   - Open Settings Panel > Attendance Records.
   - Find your meeting record and export the records.

## Troubleshooting Quick Links

Having an issue in the Meeting Panel?

- Recheck [Install and Launch](/getting-started/install-and-launch/) if you are missing tabs or do not appear to have host or co-host access.
- Use [Other Settings](/settings-panel/global-settings/) if the panel size or export language defaults need adjustment.
- Use [FAQ](/reference/faq/) for short answers about permissions, exports, and sync behavior.

## Related Links

- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – Monitor live statuses.
- [Manual Attendance Tab](/meeting-panel/manual-attendance/) – Capture attendance checkpoints.
- [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/) – Review exact join/leave times.
- [Raise Hand Tab](/meeting-panel/raise-hand/) – Track participation.
- [Attendance Records](/settings-panel/attendance-records/) – Review and export meeting results afterward.
- [Settings Panel Overview](/settings-panel/overview/) – Manage data before/after meetings.
- [First Meeting Quick Run](/getting-started/first-meeting-quick-run/) – Try AttendFlow for the first time.
