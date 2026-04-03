---
title: Manual Attendance
description: Capture manual snapshots and point-in-time attendance.
---

The **Manual Attendance tab** lets you take point-in-time snapshots of attendance. This is useful when you have scheduled check-in moments or want to record attendance state at specific milestones.

## When to Use Manual Snapshots

### Classroom or Training Sessions
- **Snapshot at start of class**: Lock in who was on-time.
- **Snapshot before break**: Record official attendance before people leave for breaks.
- **Snapshot after discussion**: Capture participation state after a key activity.

### Formal Meetings with Multiple Time Checks
- **Snapshot at 5-minute mark**: For compliance (e.g., "official attendance taken at meeting start plus 5 min").
- **Snapshot at key agenda items**: If different people are expected at different segments (e.g., opening, discussion, closing).

### Hybrid Meetings
- **Snapshot for in-person attendees**: Validate that phone/video participants match the in-person roster.
- **Snapshot for each breakout**: If you have separate breakout rooms, capture attendance in each.

### Verification & Audit
- **Before exporting records**: Take one final snapshot to document the absolute final state (who was definitely present at meeting end).

## How to Take a Snapshot

1. **Click the Manual Attendance tab** at the top of the Meeting panel.
2. Click the **Take Snapshot** button (or similar action button).
3. The app captures the current state of all participants:
   - Who's present or absent.
   - Which statuses they have (Present, Late, Missing, Left Early, Returned, Guest, Unmatched).
   - The exact timestamp (e.g., "2:31 PM").
4. The snapshot is saved to the Attendance record automatically.
5. You can take **multiple snapshots** throughout the meeting. Each one gets its own timestamp.

## What a Snapshot Includes

Each snapshot captures:
- **Timestamp**: Exact time the snapshot was taken.
- **All participants**: Full list of expected attendees (in roster mode) or all observed participants (in generic mode).
- **Status for each person**: Present, Late, Missing, Left Early, Returned, Guest, Unmatched.
- **Metadata**: Which meeting and which profile (if applicable).

Snapshots are optional but recommended. They serve as checkpoints if you need to verify attendance state at a specific point in time.

## Snapshot Export

When you export Attendance records, manual snapshots are included in:
- **JSON export**: Full snapshot data embedded.
- **Snapshot CSV**: Separate CSV file with snapshot-specific data (one row per person per snapshot).

You can use snapshots for:
- Compliance audits (proof of who was present at 2:30 PM).
- Hybrid meeting reconciliation (compare snapshot times across different rooms).
- Detailed timeline analysis (who arrived between snapshot 1 and snapshot 2?).

## Example Workflow: Class Attendance

You're teaching a 1-hour class with 30 students:

1. **Meeting starts; students join over 5–10 minutes.**
   - Launch AttendFlow.
   - Monitor Auto Attendance to see who's arriving (in your roster as expected or as Unmatched guests).

2. **At 2:10 PM (official start + 5 min), take Snapshot #1.**
   - Click Manual Attendance > Take Snapshot.
   - This records official attendance for your institution (everyone present at this time).

3. **Class runs; a few students leave early, then come back after a break.**
   - Monitor Auto Attendance; you see statuses change from "Present" to "Left Early" to "Returned".

4. **At 2:50 PM (before break), take Snapshot #2.**
   - Click Manual Attendance > Take Snapshot.
   - This records mid-class attendance (useful if you have break-time attendance policies).

5. **Meeting ends; close the app.**
   - Later in Settings panel, export Snapshot CSV.
   - You now have two snapshots: one from 2:10 PM (official start count) and one from 2:50 PM (before break).

## Snapshot Storage

Snapshots are stored locally on your device (in your browser's IndexedDB database) until you export them:

- **Before export**: Snapshots are temporary. If the app crashes or you clear browser data, snapshots are lost.
- **After export**: Export the JSON or Snapshot CSV to your computer as a permanent backup.

**Recommendation**: After important meetings (class sessions, certification exams, formal evaluations), export your Attendance records immediately to back up the snapshots.

## Viewing Snapshots in Attendance Records

After the meeting, you can review snapshots in Settings panel:

1. Go to Settings panel > Attendance Records.
2. Find your meeting record and click to expand details.
3. Look for a "Snapshots" section or tab.
4. You'll see a list of all snapshots taken during that meeting (with timestamps).
5. Click each snapshot to see the detailed participant state at that time.

## Troubleshooting Manual Snapshots

| Issue | Solution |
|-------|----------|
| Take Snapshot button is not visible | Make sure you're on the Manual Attendance tab (not Auto Attendance). The button should be at the top of that tab. |
| Snapshot taken but not appearing in export | Wait a few seconds; allow the app to sync. Then re-export. If not, try [Troubleshooting](/meeting-panel/troubleshooting/). |
| Too many or too few people in snapshot | This is expected if people join/leave after you took the snapshot. Snapshots capture the state *at that moment*. |
| Forgot to take snapshots | Don't worry; Auto Attendance data is still captured in the timeline. You can still review overall attendance in the Attendance Records export. Snapshots are an *optional* enhancement. |

## Tips for Effective Snapshotting

- **Plan your snapshots ahead**: Know when you'll take them (e.g., "I'll take snapshots at 2:10, 2:50, and 3:00 PM").
- **Use descriptive notes** (if the app allows): Some versions let you add a note to each snapshot (e.g., "Roll call at start" or "Before breakout discussion"). Use these notes to remember what each snapshot was for.
- **Don't over-snapshot**: 2–5 snapshots per meeting is typical. Taking one every minute adds noise and is overkill.
- **Take a final snapshot before ending the meeting**: It's a good audit checkpoint to verify the final attendance state.

## Related Links

- [Meeting Panel Overview](/meeting-panel/overview/) – Understand all four tabs.
- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – Monitor live statuses.
- [Entry/Exit Log Tab](/meeting-panel/entry-and-exit-log/) – Review exact join/leave times.
- [Attendance Records Management](/settings-panel/attendance-records/) – Browse and export snapshots after meetings.
- [Attendance Records CSV Columns](/technical-reference/attendance-records-csv-columns/) – Snapshot CSV format details.

## Screenshots

- IMAGE NEEDED: Manual Attendance tab with "Take Snapshot" button highlighted.
- IMAGE NEEDED: Snapshot confirmation message (e.g., "Snapshot taken at 2:31 PM").
- IMAGE NEEDED: Snapshots list in Attendance Records detail view (after meeting).
