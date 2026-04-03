---
title: Manual Attendance
description: Capture manual attendance records and point-in-time attendance.
---

The **Manual Attendance tab** lets you capture point-in-time attendance records. This is useful when you have scheduled check-in moments or want to record attendance state at specific milestones.

## When to Use Manual Attendance Records

### Classroom or Training Sessions
- **Manual attendance record at start of class**: Lock in who was on-time.
- **Manual attendance record before break**: Record official attendance before people leave for breaks.
- **Manual attendance record after discussion**: Capture participation state after a key activity.

### Formal Meetings with Multiple Time Checks
- **Manual attendance record at 5-minute mark**: For compliance (e.g., "official attendance taken at meeting start plus 5 min").
- **Manual attendance record at key agenda items**: If different people are expected at different segments (e.g., opening, discussion, closing).

### Hybrid Meetings
- **Manual attendance record for in-person attendees**: Validate that phone/video participants match the in-person roster.
- **Manual attendance record for each breakout**: If you have separate breakout rooms, capture attendance in each.

### Verification & Audit
- **Before exporting records**: Take one final manual attendance record to document the absolute final state (who was definitely present at meeting end).

## How to Capture a Manual Attendance Record

1. **Click the Manual Attendance tab** at the top of the Meeting Panel.
2. Click the **Capture Attendance** button (or similar action button).
3. The app captures the current state of all participants:
   - Who's present or absent.
   - Which statuses they have (Present, Late, Missing, Left Early, Returned, Guest, Unmatched).
   - The exact timestamp (e.g., "2:31 PM").
4. The manual attendance record is saved to the Attendance record automatically.
5. You can take **multiple manual attendance records** throughout the meeting. Each one gets its own timestamp.

## What a Manual Attendance Record Includes

Each manual attendance record captures:
- **Timestamp**: Exact time the manual attendance record was taken.
- **All participants**: Full list of expected attendees (in roster mode) or all observed participants (in generic mode).
- **Status for each person**: Present, Late, Missing, Left Early, Returned, Guest, Unmatched.
- **Metadata**: Which meeting and which profile (if applicable).

Manual attendance records are optional but recommended. They serve as checkpoints if you need to verify attendance state at a specific point in time.

## Manual Attendance Record Export

When you export Attendance records, manual attendance records are included in:
- **JSON export**: Full manual attendance record data embedded.
- **Manual attendance record CSV**: Separate CSV file with manual attendance record-specific data (one row per person per manual attendance record).

You can use manual attendance records for:
- Compliance audits (proof of who was present at 2:30 PM).
- Hybrid meeting reconciliation (compare manual attendance record times across different rooms).
- Detailed timeline analysis (who arrived between manual attendance record 1 and manual attendance record 2?).

## Example Workflow: Class Attendance

You're teaching a 1-hour class with 30 students:

1. **Meeting starts; students join over 5–10 minutes.**
   - Launch AttendFlow.
   - Monitor Auto Attendance to see who's arriving (in your roster as expected or as Unmatched guests).

2. **At 2:10 PM (official start + 5 min), take Manual attendance record #1.**
   - Click Manual Attendance > Capture Attendance.
   - This records official attendance for your institution (everyone present at this time).

3. **Class runs; a few students leave early, then come back after a break.**
   - Monitor Auto Attendance; you see statuses change from "Present" to "Left Early" to "Returned".

4. **At 2:50 PM (before break), take Manual attendance record #2.**
   - Click Manual Attendance > Capture Attendance.
   - This records mid-class attendance (useful if you have break-time attendance policies).

5. **Meeting ends; close the app.**
   - Later in Settings Panel, export Manual attendance record CSV.
   - You now have two manual attendance records: one from 2:10 PM (official start count) and one from 2:50 PM (before break).

## Manual Attendance Record Storage

Manual attendance records are stored locally on your device (in your browser's IndexedDB database) until you export them:

- **Before export**: Manual attendance records are temporary. If the app crashes or you clear browser data, manual attendance records are lost.
- **After export**: Export the JSON or Manual attendance record CSV to your computer as a permanent backup.

**Recommendation**: After important meetings (class sessions, certification exams, formal evaluations), export your Attendance records immediately to back up the manual attendance records.

## Viewing Manual Attendance Records in Attendance Records

After the meeting, you can review manual attendance records in Settings Panel:

1. Go to Settings Panel > Records.
2. Find your meeting record and click to expand details.
3. Look for a "Manual attendance records" section or tab.
4. You'll see a list of all manual attendance records taken during that meeting (with timestamps).
5. Click each manual attendance record to see the detailed participant state at that time.

## Troubleshooting Manual Attendance Records

| Issue | Solution |
|-------|----------|
| Capture Attendance button is not visible | Make sure you're on the Manual Attendance tab (not Auto Attendance). The button should be at the top of that tab. |
| Manual attendance record taken but not appearing in export | Wait a few seconds; allow the app to sync. Then re-export. If not, try [Troubleshooting](/meeting-panel/troubleshooting/). |
| Too many or too few people in manual attendance record | This is expected if people join/leave after you took the manual attendance record. Manual attendance records capture the state *at that moment*. |
| Forgot to take manual attendance records | Don't worry; Auto Attendance data is still captured in the timeline. You can still review overall attendance in the Attendance Records export. Manual attendance records are an *optional* enhancement. |

## Tips for Effective Manual Attendance Capture

- **Plan your capture times ahead**: Know when you'll capture records (e.g., "I'll capture at 2:10, 2:50, and 3:00 PM").
- **Use descriptive notes** (if the app allows): Some versions let you add a note to each record (e.g., "Roll call at start" or "Before breakout discussion").
- **Don't over-capture**: 2–5 manual attendance records per meeting is typical. Capturing every minute adds noise.
- **Capture a final record before ending the meeting**: It's a useful audit checkpoint for final attendance state.

## Related Links

- [Meeting Panel Overview](/meeting-panel/overview/) – Understand all four tabs.
- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – Monitor live statuses.
- [Entry/Exit Tab](/meeting-panel/entry-and-exit-log/) – Review exact join/leave times.
- [Attendance Records Management](/settings-panel/attendance-records/) – Browse and export manual attendance records after meetings.
- [Attendance Records CSV Columns](/technical-reference/attendance-records-csv-columns/) – Manual attendance record CSV format details.

## Screenshots

- IMAGE NEEDED: Manual Attendance tab with "Capture Attendance" button highlighted.
- IMAGE NEEDED: Manual attendance record confirmation message (e.g., "Manual attendance record taken at 2:31 PM").
- IMAGE NEEDED: Manual attendance records list in Attendance Records detail view (after meeting).
