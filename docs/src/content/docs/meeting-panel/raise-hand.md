---
title: Raise Hand
description: Track raised hand events captured during the meeting.
---

The **Raise Hand tab** logs every time a participant raises or lowers their hand during the meeting. This is useful for tracking participation, engagement, and question-asking patterns.

## What the Tab Shows

A scrollable list of hand-raise events:

| Participant | Event | Time | Raised Count |
|-------------|-------|------|---------------|
| John Wang | Raised | 2:15:30 PM | 1st time |
| Li Ming | Raised | 2:16:45 PM | 1st time |
| John Wang | Lowered | 2:17:00 PM | — |
| Li Ming | Raised | 2:35:20 PM | 2nd time |
| Sarah Johnson | Raised | 2:40:10 PM | 1st time |

**Useful for**:
- Engagement metrics (who participated).
- Speaking order (who raised hand first, second, etc.).
- Multiple round tracking (who asked follow-up questions?).
- Compliance or participation records (proof of engagement).

## When to Use This Tab

### During the Meeting

**If you're moderating a Q&A session**:
- Keep the Raise Hand tab visible.
- Monitor the list as participants raise hands.
- Call on people in order (or by priority).
- Watch for patterns (e.g., "same 3 people always ask questions?").

**If you're facilitating breakout discussions**:
- Check Raise Hand periodically to see who wants to speak.
- Manage talk time and equal participation.

**If you're tracking engagement for evaluation**:
- Note who participated (by hand raise) for performance reviews or class grading.

### After the Meeting

**For analysis or reporting**:
- Review the full Raise Hand log to count total participants who engaged.
- Identify patterns (e.g., "75% of questions came from 3 people").
- Document engagement levels for follow-up coaching or recognition.

## Example Workflow: Q&A Session

You're hosting a town hall with 150 attendees:

1. **During presentation**: Raise Hand tab is hidden (people are listening, not asking).

2. **Q&A time starts**: You announce "Questions welcome! Raise your hand."
   - Open Raise Hand tab.
   - Watch as hands appear.
   - First hand: "John Wang" at 2:15 PM.
   - You call on John.
   - John asks his question.
   - John lowers his hand (or is auto-lowered by host).

3. **Second question**: Next hand: "Li Ming" at 2:16:45 PM.
   - You call on Li Ming.
   - Repeat.

4. **Flow continues**: For 30 minutes, you use the Raise Hand tab to queue questions in order.

5. **After meeting**: Export Attendance records.
   - Hand-raise log shows 28 people asked questions.
   - 5 people asked multiple times (follow-up questions).
   - You use this for thank-you notes or recognized speakers.

## Capture Methods

**Automatic capture**:
- Raise Hand events are automatically logged whenever anyone raises their hand in Zoom.
- Works whether you're looking at the tab or not.

**Manual tracking** (if needed):
- If your Zoom meeting has hand raise disabled, you can use manual attendance records ([Manual Attendance](/meeting-panel/manual-attendance/)) to timestamp key moments.

## Using Raise Hand Events in Exports

When you export Attendance records:

- **JSON export**: Full raise/lower event log with timestamps.
- **CSV export**: Simplified view showing participation counts.

You can then use this data for:
- Engagement dashboards ("Top 5 questioners").
- Fairness audits ("Did all groups get to ask questions?").
- Attendance + engagement records ("Present ✓, Participated ✓").

## Troubleshooting Raise Hand

| Issue | Solution |
|-------|----------|
| Tab shows no events | Either no one has raised hands yet, or hand raise feature is disabled in your Zoom settings. Check Zoom meeting settings. |
| Someone's hand appears but I didn't see it | In large meetings, hands go up quickly. The tab captures all events even if you're not watching in real-time. |
| Export doesn't include hand-raise data | Make sure you're exporting JSON (recommended for complete data) not just CSV. Check that you're exporting the right meeting record. |
| False positives (accidental hand raises) | This is normal. Participants sometimes raise hands accidentally. The log captures intent, not accuracy. Review in context. |

## Tips for Effective Use

- **Large meetings**: Raise hand is essential for managing Q&A fairly (prevents "everyone shouting").
- **Small meetings**: Less critical; you can manage verbally.
- **Hybrid meetings**: Very useful (remote participants raise hands in Zoom; in-person people speak casually).
- **Classrooms**: Great for tracking student engagement and understanding who's shy vs. outspoken.
- **Combine with Manual Attendance**: If you also take manual attendance records, you can cross-reference "who was present at which segment" with "who asked questions".

## Related Links

- [Meeting Panel Overview](/meeting-panel/overview/) – Understand all four tabs.
- [Auto Attendance Tab](/meeting-panel/auto-attendance/) – Monitor presence alongside participation.
- [Manual Attendance Tab](/meeting-panel/manual-attendance/) – Capture manual attendance record checkpoints.
- [Attendance Records Export](/settings-panel/attendance-records/) – Export participation data.
- [FAQ](/reference/faq/) – Common questions about engagement tracking.

## Screenshots

- IMAGE NEEDED: Raise Hand tab showing list of raised/lowered events with timestamps.
- IMAGE NEEDED: Participant "John Wang" with hand raised indicator.
- IMAGE NEEDED: Hand-raise queue filling up during active Q&A session.
