---
title: Troubleshooting
description: Solve common Meeting Panel issues quickly.
---

This page covers common problems you might encounter while using AttendFlow during live meetings.

## Issue: Cannot Use Controls (Buttons Grayed Out or Disabled)

### Symptoms
- Tabs are visible but most buttons are disabled.
- You see a "Permission denied" or similar message.
- Auto Attendance table is visible but no filters or actions work.

### Root Causes
1. **You're not the host or co-host** — Guests and participants have limited access.
2. **Role changed during meeting** — You were promoted/demoted but the app didn't refresh.
3. **App version mismatch** — Zoom updated; app needs reload.

### Solutions

**Solution 1: Verify Your Role (Most Common)**
1. In the Zoom meeting, check your role indicator (usually shown in your name or profile).
2. If it says "Participant" or "Guest": Ask the host or co-host to promote you.
3. If it says "Host" or "Co-host": Proceed to Solution 2.

**Solution 2: Refresh the App**
1. Close AttendFlow (click the X or minimize it).
2. Wait 5 seconds.
3. Re-open AttendFlow via Apps > AttendFlow.
4. Try using controls again.

**Solution 3: Check Zoom Account Permissions**
1. Ask your Zoom workspace owner: Can my account use third-party apps?
2. Some workspaces restrict app access. Ask for permissions to be granted.
3. Once granted, refresh and try again.

**If still stuck**:
- See [Role Requirements](/reference/role-requirements/).
- Contact [Support](/reference/support/).

## Issue: Statuses Look Incorrect

### Symptoms
- Everyone shows "Unmatched" instead of proper statuses.
- Statuses don't update as people join/leave.
- "Missing" count is wrong or too high.
- All participants show "Guest" even though you have a roster loaded.

### Root Causes
1. **No roster loaded** — App is in Generic Mode; no expected/missing semantics.
2. **Wrong Meeting profile selected** — Profile doesn't match your meeting.
3. **Name Matching rules missing** — Zoom names can't be matched to roster.
4. **Sync lag** — App hasn't updated from Settings Panel yet.

### Solutions

**Solution 1: Verify Roster is Loaded**
1. During the meeting, look at the summary bar in Auto Attendance.
2. If you see a "(Generic Mode)" tag → No roster is loaded.
3. **How to fix**:
   - Go to Settings Panel > Roster Management and verify a roster file is uploaded.
   - If not, upload your roster CSV now (this won't affect current meeting; apply to next meeting).
   - For this meeting, you're stuck in Generic Mode.

**Solution 2: Verify Meeting Profile**
1. Check if the Meeting Panel shows which profile is active (usually at the top or in settings).
2. If the wrong profile is selected (or no profile):
   - Open Settings Panel > Attendance Profiles.
   - Verify the profile you want is created.
   - Note its name and settings.
3. In the Meeting Panel, if there's a profile selector, choose the right one and refresh.

**Solution 3: Check Name Matching Rules**
1. Open Settings Panel > Name Matching.
2. Review your Name Matching rules (mappings).
3. If you see "many Unmatched" in Auto Attendance:
   - Check if Zoom display names match your mappings.
   - Example: If "李明" joined but you have no matching rule for that name, they'll be "Unmatched".
4. **Quick fix**: If you see a pattern of unmatched names, you can:
   - Add new Name Matching rules in Settings Panel (takes effect in next meeting).
   - For this meeting, Unmatched people will stay unmatched.

**Solution 4: Wait for Sync**
1. Close and re-open AttendFlow.
2. Give it 10 seconds to sync data from Settings Panel.
3. Check statuses again.

**If still incorrect**:
- Check [Entry/Exit](/meeting-panel/entry-and-exit-log/) to verify exact join times against your Meeting profile late threshold.
- See [Name Matching Workflow](/workflows/name-matching-workflow/) to understand matching in detail.
- Contact [Support](/reference/support/).

## Issue: Text is Too Small or Too Large

### Symptoms
- Auto Attendance table text is hard to read.
- Buttons are tiny and hard to click.
- Text overflows outside the Meeting Panel.

### Root Causes
1. **UI zoom percentage is too low/high**.
2. **Meeting Panel is very narrow** (your Zoom window layout is cramped).
3. **Device DPI/zoom is very high** (ultra-high-res monitor).

### Solutions

**Solution 1: Adjust UI Size in Meeting Panel Header** (Immediate)
1. Look at the top of the AttendFlow Meeting Panel.
2. Find the zoom/size icon (usually looks like "±" or magnifying glass).
3. Click it and adjust:
   - Click "-" to shrink (more data visible, smaller text).
   - Click "+" to enlarge (less data visible, larger text).
4. Pick a size that's readable for you.

**Solution 2: Set a Better Default** (For Future Meetings)
1. Close the meeting.
2. Open Settings Panel > Global Settings.
3. Look for "Meeting UI Size Default".
4. Select: Small, Medium, or Large.
5. Next meeting, this default will apply automatically.

**Solution 3: Expand the Meeting Panel** (UI Redesign)
1. Look at your Zoom window layout.
2. If the Meeting Panel is squeezed to the right, expand it:
   - In some Zoom versions, drag the panel border to make it wider.
   - In others, close other side panels or use full-screen mode.
3. More space often makes text more readable.

**Solution 4: Adjust Your Display Zoom**
1. If your monitor or device is set to very high zoom (e.g., 150% DPI):
   - Zoom your browser to 80% or 90% (Ctrl+Minus on Windows/Linux, Cmd+Minus on Mac).
   - This temporary zoom can make app text more readable.

## Issue: Participant Data is Missing or Incomplete

### Symptoms
- Some participants don't appear in the table.
- Join/leave events are missing from Entry/Exit.
- Manually took a manual attendance record but it didn't save.

### Root Causes
1. **App was launched after they joined** — Earlier joins weren't logged.
2. **Connection glitch** — Sync failed; data lost.
3. **App or Zoom crashed** — Data wasn't persisted.

### Solutions

**Solution 1: Be Aware of Launch Timing**
- If you launch AttendFlow *after* someone has already joined, that person's join event won't appear in Entry/Exit.
- **Best practice**: Launch AttendFlow *before or at meeting start* to capture all events.

**Solution 2: Try a Refresh**
1. Close AttendFlow.
2. Close and re-open the Zoom meeting.
3. Re-open AttendFlow.
4. Check if missing data reappears.

**Solution 3: Check Local Data Integrity**
1. Go to Settings Panel > Global Settings.
2. Look for "Clear Local Data" button.
3. **Only use this if**:
   - Data is severely corrupted, OR
   - You want a fresh start (WARNING: This deletes all rosters, profiles, settings, AND past Attendance records).
4. If used, you'll need to:
   - Re-upload roster.
   - Re-create Attendance Profiles.
   - Re-set Name Matching rules.

**If data is lost or critical**:
- See [Support](/reference/support/) for data recovery options.
- Backup your Attendance records regularly (export JSON after important meetings).

## Issue: App Crashes or Becomes Unresponsive

### Symptoms
- AttendFlow freezes or becomes "Not responding".
- Clicking buttons does nothing.
- App disappears or shows a blank panel.

### Root Causes
1. **Browser memory issue** — App using too much RAM.
2. **Zoom client glitch** — Rare, but can affect Zoom apps.
3. **Network disruption** — Lost connection to data.

### Solutions

**Solution 1: Refresh the App**
1. Close AttendFlow (click X).
2. Wait 10 seconds.
3. Re-open AttendFlow via Apps > AttendFlow.
4. Try again.

**Solution 2: Refresh the Zoom Meeting**
1. Close AttendFlow.
2. Leave and rejoin the Zoom meeting.
3. Re-open AttendFlow.

**Solution 3: Clear Browser Cache** (Nuclear Option)
1. After leaving the meeting, go to your browser settings.
2. Clear cache/browsing data (be aware this may log you out of other sites).
3. Restart your browser and rejoin the Zoom meeting.
4. Reopen AttendFlow.

**Solution 4: Reduce Load**
1. If you have many apps open, close some (free up RAM).
2. Restart your computer if available.
3. Try again with fewer apps running.

## Related Links

- [Home](/getting-started/overview/) – Start from the beginning.
- [Role Requirements](/reference/role-requirements/) – Understand permission requirements.
- [Name Matching Workflow](/workflows/name-matching-workflow/) – Fix matching issues.
- [Global Settings](/getting-started/global-settings/) – Adjust defaults including UI size.
- [Support](/reference/support/) – Report issues to support team.

## Still Stuck?

If none of these solutions work:
1. **Document the issue**: Screenshot, note the exact error message, and time it occurred.
2. **Visit [Support](/reference/support/)** – Submit a detailed report with the information above.
3. **Workaround**: If the app is critical for your meeting, rely on manual Export after the meeting to export records once you exit the meeting and return to Settings Panel.

## Screenshots

- IMAGE NEEDED: Host/co-host role indicator in Zoom meeting.
- IMAGE NEEDED: Meeting UI size selector/zoom control in Meeting Panel header.
- IMAGE NEEDED: Permission denied or error message example.
