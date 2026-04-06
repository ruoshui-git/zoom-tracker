---
title: Name Matching Workflow
description: Clean up unmatched names before, during, and after meetings.
---

Use this workflow when your roster names and Zoom display names do not naturally line up.

## Before the meeting

1. Confirm your roster is already imported.
2. Import known nickname or display-name variants into Name Matching.
3. Review any frequently reused shared-account names and plan how you want to handle them.

## During the meeting

1. Open the **Name Matching** sub-tab under Auto Attendance.
2. Review unmatched participants early, while you still know who is who.
3. Use the appropriate action:
   - **Mark Guest** for out-of-scope attendees.
   - **Manual Match** when you know the correct roster person.
   - **Confirm Match** for detected name changes.
   - **Split Shared Account** when one Zoom name represents multiple people.
4. Recheck the attendance table after each action so you can confirm the expected status change.

:::note
One-off decisions made during a meeting can affect later reporting. Resolve obvious unmatched rows while the meeting context is still fresh.
:::

## After the meeting

1. Review unresolved unmatched names in the attendance record.
2. Add durable Name Matching rules in the Settings Panel for names you expect to see again.
3. Export your Name Matching rules if you want a backup or need to move them to another computer.

## When Sync Review appears

If a live-meeting Name Matching change conflicts with an existing saved rule, AttendFlow may hold it for review instead of applying it immediately. Use **Sync Review** in the Settings Panel to approve or reject that proposed change.

## Related Links

- [Name Matching](/settings-panel/name-matching/) - Manage saved matching rules.
- [Roster Management](/settings-panel/roster-management/) - Make sure the canonical roster entries are ready first.
- [Auto Attendance](/meeting-panel/auto-attendance/) - Use the Name Matching sub-tab during live meetings.
- [Roster Mode Workflow](/workflows/roster-mode-workflow/) - See the full roster-based meeting flow.
- [Name Matching Import Fields](/technical-reference/name-matching-import-fields/) - Check the exact CSV fields.
