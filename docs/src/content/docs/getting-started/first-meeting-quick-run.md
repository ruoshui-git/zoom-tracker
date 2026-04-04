---
title: First Meeting Quick Run
description: End-to-end first run from launch to export.
---

This guide walks you through a complete first-time experience: launching AttendFlow, monitoring attendance during a meeting, and exporting your first Attendance Records.

## Before You Start

Make sure you have:

- AttendFlow installed (see [Install and Launch](/getting-started/install-and-launch/)).
- A Zoom meeting ready (either start a personal meeting room or join a scheduled meeting where you're host or co-host).

## Part 1: Launch During a Meeting

1. **Start or join a Zoom meeting** as a host or co-host.
   - You need host/co-host role to access all features. Participant or guest roles won't work.

2. **Open the Apps panel**:
   - In the Zoom meeting toolbar (bottom of screen), find the **Apps** icon.
   - Click it to open the apps panel.

![Zoom Apps Panel Location](../../../assets/getting-started/meeting-apps-location.png)
*Zoom meeting toolbar with Apps icon highlighted*

3. **Launch AttendFlow**:
   - Scroll through or search for "AttendFlow".
   - Click "AttendFlow" to launch it.
   - The app opens in a side panel on the right side of your meeting window.

![AttendFlow location](../../../assets/getting-started/attendflow-location.png)
*AttendFlow in Zoom meeting side panel*

4. **Verify you can see the four tabs**:
   - At the top of the AttendFlow panel, you should see four tabs:
     1. **Auto Attendance** – Live participant status table.
     2. **Manual Attendance** – Capture Attendance checkpoints.
     3. **Entry/Exit** – Chronological join/leave timeline.
     4. **Raise Hand** – Raised hand events.
   - If you do not see these tabs, confirm that you are host or co-host and relaunch the app. See [Install and Launch](/getting-started/install-and-launch/) if you need to recheck role or launch steps.

![4 tabs on app top bar](../../../assets/getting-started/app-4-tabs.png)
*AttendFlow Meeting Panel tabs*

5. **Keep the app open** as you run the meeting.

## Part 2: Monitor Live Attendance

1. **Click on the Auto Attendance tab** (should be open by default).
   - You'll see a table of participants currently in the meeting.
   - Each row shows a participant name, their current status (Present, Late,etc.), location (Meeting or Waiting Room), join time, last entry/exit time, and present duration.
   - This table updates in real time as participants join, leave, or change status.

![Meeting status table, Generic Mode](../../../assets/getting-started/meeting-status-table-generic.png)
*Meeting status table, Generic Mode (no roster)*

![Meeting status table, Roster Mode](../../../assets/getting-started/meeting-status-table.png)
*Meeting status table, Roster Mode*

2. **Invite or wait for participants to join**:
   - Simulate a real meeting by waiting a few minutes, or ask colleagues to join.
   - Watch the participant list update in real-time as people join.
   - Notice that as participants appear, their status updates automatically.

3. **Take note of statuses**:
   - **Full Present**: Currently in the meeting and not late.
   - **Late**: Joined after you set a late threshold (you can customize in the *Settings & Info* tab per meeting, or create an Attendance Profile for defaults).
   - **Left Early**: Was in the meeting but has left.
   - **Seen**: Participant has been in the meeting at some point (even if currently absent).

In addition, you'll see these statuses in Roster Mode:
   - **Absent**: Expected but never appeared (only visible in Roster Mode).

A participant can have multiple statuses at once (e.g., Seen and Late if they joined late but are currently in the meeting). The app calculates these based on your roster, attendance profile, and live data.

4. At the top, you will see summary counts for statuses such as Full Present, Late, Left Early, and more. This gives you a quick snapshot of attendance at any moment. Click a status count to filter the table to just those participants.

5. **Optionally, take a manual attendance record**:
   - Click the **Manual Attendance** tab.
   - Click "Capture Attendance" at a specific moment (e.g., during a roll call or key segment of the meeting).
   - The app captures the state of all participants at that exact time.
   - You can take multiple manual attendance records throughout the meeting.
   - These records are saved and can be exported separately from the main attendance record, which captures the full timeline.

![Manual attendance](../../../assets/getting-started/manual-attendance.png)
*Manual Attendance tab with "Capture Attendance" button*

## Part 3: Explore Other Tabs

While the meeting is still running:

1. **Entry/Exit tab**:
   - Shows a chronological list of all joins and leaves.
   - Useful for seeing when people arrived (for verifying late arrivals) or left (for verifying early departures).


2. **Raise Hand tab**:
   - Shows any participants who raised their hands during the meeting.
   - Useful if tracking participation or engagement matters for your records.

## Part 4: Export After the Meeting

Once the meeting ends and you're ready to view the attendance data:

1. **Open the Settings Panel**:
   - Exit the meeting.
   - Open the Zoom Main Client application (the desktop app, not a web browser).
     - This could be in your system tray.
   - Open AttendFlow from the Apps section.
   - You should see the Settings Panel interface.

![AttendFlow location in Settings Panel](../../../assets/getting-started/client-app-location.png)
*AttendFlow in Zoom Main Client (Settings Panel)*

2. **Navigate to Attendance Records**:
   - Click "**Attendance Records**".
   - You'll see a list of past meeting records, with the most recent one at the top.

![View of past records](../../../assets/getting-started/records.png)
*Attendance Records list in Settings Panel*


3. **Find your meeting record**:
   - Look for the meeting you just completed. It should show:
     - Meeting Topic
     - Start time.
     - End time.
     - Attendance Mode (Generic or Roster).
     - Number of participants ("Seen" status).
     - Status (whether you have downloaded the record; or if the meeting is still in progress).
   - Click on it to show details.


![Detail view of an attendance record](../../../assets/getting-started/records-detail.png)
*Detail view of an attendance record*

:::note
If the record still shows "In Progress" after you close the meeting, open a new Zoom Meeting (it can be a personal meeting room, or one that you're not the host), and wait for the sync to complete. The app cannot sync the records without both the Meeting Panel and the Settings Panel running. This is a known limitation.
:::

4. **Export options**:
   - Once selected, you'll see export buttons or actions. You can export in multiple formats:
     - **JSON**: Machine-readable, includes full timeline and metadata. Good for backup or import again in the future.
     - **CSV**: Spreadsheet-ready format. Good for sharing, compliance reports, or analysis.
     - **Manual attendance records** (if you took any): Separate CSV of manual attendance record timestamps and data.
   - Click "**Export**" and choose the format you prefer. If you are not sure, export JSON for archive safety and CSV for reporting.

5. **Save the files**:
   - Your browser will download one or more files (for example, `session-20250403-082227-session-1775305347532.json` and `session-manual-attendance-records-20250403-082227-session-1775305347532.csv`).
   - Save them to a folder where you keep meeting records.

6. **Verify the files**:
   - Open the CSV in a spreadsheet app (Excel, Google Sheets, etc.) and verify it contains your participant data.
   - Save the JSON as a backup (don't need to open it, but keep it safe).

   :::note
   It's important that you export and save important records after each meeting. If you don't export them, Zoom might clear them at unexpected times. 
   :::

## Next Steps

You have now completed a basic end-to-end AttendFlow run.

- Go to [First-Time Setup](/workflows/first-time-setup/) for the broader setup checklist.
- Go to [Attendance Records](/settings-panel/attendance-records/) for the day-to-day view.
- Go to [Import and Export Attendance Records](/settings-panel/import-export-attendance-records/) for format details and file naming.
- Go to [Glossary](/reference/glossary/) to look up unfamiliar terms.
- Go to [FAQ](/reference/faq/) for answers to common questions.
