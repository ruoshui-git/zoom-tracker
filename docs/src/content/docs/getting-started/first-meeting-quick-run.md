---
title: First Meeting Quick Run
description: End-to-end first run from launch to export.
---

This guide walks you through a complete first-time experience: launching AttendFlow, monitoring attendance during a meeting, and exporting your first Attendance records.

**Time commitment**: ~10–15 minutes (including the meeting itself).

## Before You Start

Make sure you have:

- AttendFlow installed (see [Install and Launch](/getting-started/install-and-launch/)).
- Global settings configured (see [Global Settings](/getting-started/global-settings/)).
- A Zoom meeting ready (either start a personal meeting room or join a scheduled meeting where you're host or co-host).

## Part 1: Launch During a Meeting

1. **Start or join a Zoom meeting** as a host or co-host.
   - You need host/co-host role to access all features. Participant or guest roles won't work.

2. **Open the Apps panel**:
   - In the Zoom meeting toolbar (bottom of screen), find the **Apps** icon (puzzle piece or grid).
   - Click it to open the apps panel.

3. **Launch AttendFlow**:
   - Scroll through or search for "AttendFlow".
   - Click "AttendFlow" to launch it.
   - The app opens in a side panel on the right side of your meeting window.

4. **Verify you can see the four tabs**:
   - At the top of the AttendFlow panel, you should see four tabs:
     1. **Auto Attendance** – Live participant status table.
     2. **Manual Attendance** – Capture Attendance checkpoints.
     3. **Entry/Exit** – Chronological join/leave timeline.
     4. **Raise Hand** – Raised hand events.
   - If you see fewer tabs or a warning, your role may not be host/co-host. Go to [Troubleshooting](/meeting-panel/troubleshooting/) for help.

5. **Keep the app open** as you run the meeting.

## Part 2: Monitor Live Attendance

1. **Click on the Auto Attendance tab** (should be open by default).
   - You'll see a table of participants currently in the meeting.
   - Each row shows a participant name, their current status (Present, Late, Missing, etc.), and arrival time.

2. **Invite or wait for participants to join**:
   - Simulate a real meeting by waiting a few minutes, or ask colleagues to join.
   - Watch the participant list update in real-time as people join.
   - Notice that as participants appear, their status updates automatically.

3. **Take note of statuses**:
   - **Present**: Now in the meeting.
   - **Late**: Joined after you set a late threshold (usually 10–15 mins).
   - **Missing**: Expected but never appeared (only visible in roster mode).
   - **Left Early**: Was in the meeting but has left.

4. **Optionally, take a manual attendance record**:
   - Click the **Manual Attendance** tab.
   - Click "Capture Attendance" at a specific moment (e.g., during a roll call or key segment of the meeting).
   - The app captures the state of all participants at that exact time.
   - You can take multiple manual attendance records throughout the meeting.

## Part 3: Explore Other Tabs

While the meeting is still running:

1. **Entry/Exit tab**:
   - Shows a chronological list of all joins and leaves.
   - Useful for seeing when people arrived (for verifying late arrivals) or left (for verifying early departures).

2. **Raise Hand tab**:
   - Shows any participants who raised their hands during the meeting.
   - Useful if tracking participation or engagement matters for your records.

3. **Back to Auto Attendance tab**:
   - Return to the main Auto Attendance tab to keep monitoring the live status table.

## Part 4: Export After the Meeting

Once the meeting ends and you're ready to save the attendance data:

1. **Open the Settings Panel**:
   - Exit the meeting.
   - Open the Zoom Main Client application (the desktop app, not a web browser).
   - Open AttendFlow from the main menu (or click the AttendFlow icon).
   - You should see the Settings Panel interface.

2. **Navigate to Records**:
   - In the Settings Panel, find and click "**Records**" (Attendance records page, typically in the main menu or left sidebar).
   - You'll see a list of past meeting records, with the most recent one at the top.

3. **Find your meeting record**:
   - Look for the meeting you just completed. It should show:
     - Meeting name/ID.
     - Start time.
     - Duration.
     - Number of participants.
     - Mode (generic or roster).
   - Click on it to select it.

4. **Export options**:
   - Once selected, you'll see export buttons or actions. You can export in multiple formats:
     - **JSON**: Machine-readable, includes full timeline and metadata. Good for backup or import into other systems.
     - **CSV**: Spreadsheet-ready format. Good for sharing, compliance reports, or analysis.
     - **Manual attendance records** (if you took any): Separate CSV of manual attendance record timestamps and data.
   - Click "**Export**" or the format you prefer.

5. **Save the files**:
   - Your browser will download one or more files (e.g., `attendance-record-20250403.json`, `attendance-record-20250403.csv`).
   - Save them to a folder where you keep meeting records.

6. **Verify the files**:
   - Open the CSV in a spreadsheet app (Excel, Google Sheets, etc.) and verify it contains your participant data.
   - Save the JSON as a backup (don't need to open it, but keep it safe).

## Part 5: Quick Troubleshooting

| Issue | Solution |
|-------|----------|
| App doesn't launch in the meeting | Make sure your role is host or co-host; guests and participants can't access the app. |
| No participants visible | Make sure others have actually joined the meeting, or the status sync may be delayed. Refresh the app panel. |
| Attendance records don't appear in Settings Panel | Wait a few seconds after the meeting ends. The app syncs records in the background. |
| Can't export; buttons are grayed out | Make sure you're in the Settings Panel (not the Meeting Panel). You export after the meeting ends. |
| CSV file is empty or has wrong data | Verify the correct record is selected before exporting. Try exporting again. |

## Next Steps

Congratulations on running your first meeting with AttendFlow! 🎉

- Go to [Workflows](/workflows/) to explore task-based guides for common scenarios.
- Go to [Glossary](/reference/glossary/) to look up unfamiliar terms.
- Go to [FAQ](/reference/faq/) for answers to common questions.
- Go to [Roster Mode Workflow](/workflows/roster-mode-workflow/) if you have a roster file ready.

## Related Links

- [Install and Launch](/getting-started/install-and-launch/) – Reinstall or troubleshoot startup.
- [Global Settings](/getting-started/global-settings/) – Adjust language, UI size, or export format.
- [Meeting Panel Overview](/meeting-panel/overview/) – Learn all four Meeting Panel tabs in detail.
- [Attendance Records Export Workflow](/workflows/attendance-records-export-workflow/) – Advanced export techniques.
- [Troubleshooting](/meeting-panel/troubleshooting/) – Resolve common issues.
- [Settings Panel Overview](/settings-panel/overview/) – Explore all settings sections.

## Screenshots

- IMAGE NEEDED: Apps panel in Zoom meeting toolbar with AttendFlow highlighted.
- IMAGE NEEDED: Four Meeting Panel tabs (Auto Attendance, Manual Attendance, Entry/Exit, Raise Hand).
- IMAGE NEEDED: Auto Attendance table showing live participant statuses.
- IMAGE NEEDED: Manual Attendance tab with "Capture Attendance" button.
- IMAGE NEEDED: Attendance Records list in Settings Panel.
- IMAGE NEEDED: Export dialog with JSON, CSV, and manual attendance record options.
