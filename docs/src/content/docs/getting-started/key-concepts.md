---
title: Key Concepts
description: Core concepts you need before running Attendance workflows.
---

AttendFlow uses a few key terms and concepts. Understanding these will help you use the app effectively and interpret your attendance records.

## Attendance Records

Attendance records are the permanent, exportable output of a meeting. They capture:

- **Who attended**: Full participant list with names and person IDs.
- **Timeline**: When each person joined, left, and re-joined.
- **Status outcomes**: Whether each person was present, late, missing, left early, returned, or marked as a guest.
- **Manual attendance records** (optional): Hand-taken attendance checkpoints you capture during the meeting.
- **Metadata**: Meeting ID, start time, duration, mode (generic or roster), and reconciliation notes.

After every meeting, you export attendance records in JSON format (machine-readable, for import or archival) or CSV format (spreadsheet-ready, for reports).

**Why it matters**: Attendance records are your source of truth for compliance, reconciliation, and follow-up decisions. They're immutable once exported, so they double as audit logs.

See [Attendance Records Management](/settings-panel/attendance-records/) for browsing and exporting. See [Technical References](/technical-reference/) for exact JSON field names and CSV columns.

## Operating Modes: Generic vs Roster

AttendFlow has two operating modes, determined by whether you've loaded a roster file.

### Generic Mode (No Roster)

In Generic Mode, AttendFlow simply tracks who is in the meeting as a chronological log.

- **No expectations**: You're not comparing against a roster, so everyone who shows up is just listed as "present" or with their arrival time.
- **Minimal filtering**: Status types are limited to present, left early, and returned.
- **Use case**: Ad-hoc meetings, public seminars, or any context where you don't have a pre-defined attendee list.
- **Export output**: Simplified Attendance records with only participants who were actually seen.

### Roster Mode (Roster Loaded)

In Roster Mode, you've uploaded a CSV file with expected attendees (your roster). AttendFlow then compares meeting reality against expectations.

- **Expectations enforced**: AttendFlow knows who should have been there, so it can label statuses like "Missing" (expected but never appeared), "Late" (expected, arrived after the threshold), or "Unmatched" (showed up but not on roster).
- **Richer semantics**: You get expected, missing, unmatched, and guest classifications in addition to arrival times.
- **Filter options**: More status options to filter by (Present, Late, Missing, Left early, Returned, Guest, Unmatched).
- **Use case**: Classroom attendance, certification courses, required organizational meetings, or any formal context where you have a defined attendee list.
- **Export output**: Comprehensive Attendance records with not just those present, but also those expected but missing.

**Example:**
- **Generic Mode**: You see 50 people in the meeting. You export a list of all 50 with join/leave times.
- **Roster Mode**: You have a roster of 60 expected attendees. After the meeting, you see that 48 were present, 2 arrived late, 8 were missing, and 2 showed up but had no roster entry (unmatched guests).

See [Generic Mode Workflow](/workflows/generic-mode-workflow/) and [Roster Mode Workflow](/workflows/roster-mode-workflow/) for how to set up and use each.

## Name Matching

**Name Matching** is the process of mapping Zoom display names (what people actually typed in Zoom) to canonical roster names (your official roster records).

### Why it exists

Zoom display names are freeform—people type whatever they want. Your roster has clean, official names. Example:

| Zoom Display Name | Canonical Name (Roster) | Match Status |
|-------------------|-------------------------|--------------|
| john wang         | John Wang               | Matched     |
| 李明              | Li Ming                 | Unmatched   |
| PM (Bob Smith)    | Bob Smith               | Unmatched   |

Without Name Matching, "john wang" in Zoom and "John Wang" in your roster look like two different people.

### How it works

You create **Name Matching rules** (usually via CSV import) that say: "Whenever you see Zoom name `john wang`, treat it as `John Wang` from the roster." This bridges the gap between real-time Zoom names and your official records.

### Output

Once Name Matching is configured, Attendance records become much more accurate:
- Matched entries show the canonical roster name + metadata (person ID, group, etc.).
- Unmatched entries (no rule found) are flagged so you can review them later and add rules if needed.

See [Name Matching Workflow](/workflows/name-matching-workflow/) to set up and refine your rules. See [Technical Reference: Name Matching Import Fields](/technical-reference/name-matching-import-fields/) for CSV format details.

## Meeting Profile

A **Meeting profile** is a set of rules that define how attendance is calculated for a specific meeting or meeting series.

### What a profile controls

- **Included subgroups**: Which roster groups to expect (e.g., if your roster has "Team A", "Team B", and "Managers", a specific profile might only expect "Team A").
- **Late threshold**: How many minutes after meeting start before someone is marked "Late" (e.g., 10 minutes).
- **Return window**: How long someone can be absent before re-joining is marked "Returned" vs. re-entry is ignored (e.g., 30 minutes).
- **Meeting hints** (optional): Keywords to match meeting topics or IDs to auto-apply the profile.

### Example

You might create a profile called "Weekly Team Standup" with:
- Included subgroups: "Team A"
- Late threshold: 5 minutes
- Return window: 15 minutes
- Hints: "standup", "weekly"

Then every time you run a meeting with "standup" or "weekly" in the title, this profile auto-applies, so anyone from Team A who joins after 5 minutes is marked "Late", and anyone absent for more than 15 minutes is marked "Returned" if they re-join.

See [Attendance Profiles Page](/settings-panel/meeting-profiles/) to create and edit profiles. See [Workflows](/workflows/first-time-setup/) to apply profiles to meetings.

## Live Status Semantics

During a live meeting, participants have real-time statuses. Understanding these helps you know what's happening and what actions might be needed.

### Status Types

| Status       | Meaning | Next Steps |
|--------------|---------|-----------|
| **Present**  | Participant is in the meeting right now and has not been absent beyond the return window. | None needed; standard observation. |
| **Late**     | Participant was expected (roster) but joined after the meeting start time + late threshold. | Note the lateness; may affect attendance policy. |
| **Missing**  | Participant was expected (roster) but has never appeared in this meeting. | Follow up during or after meeting. |
| **Left Early** | Participant was present at some point but left before the meeting end and is not currently present. | Verify if early departure is expected. |
| **Returned** | Participant was absent for longer than the return window, then came back. | Note the re-attendance; may affect attendance policy. |
| **Guest**    | Participant is not on the roster but was explicitly marked as a guest (out-of-scope attendee). | Standard; used when external attendees join. |
| **Unmatched** | Participant is in the meeting but no Name Matching rule exists to connect their Zoom name to a roster entry. | Review after meeting and add Name Matching rule if needed. |

### Statuses in Generic Mode

In Generic Mode (no roster), only simpler statuses apply:
- Present
- Left early
- Returned

Statuses like Missing, Late, Guest, and Unmatched require roster comparison to be meaningful.

## Relationships Between Concepts

Here's how these concepts work together:

1. **You decide on a mode**: Generic (no roster) or Roster (with roster file).
2. **If Roster Mode**: You upload a roster CSV and create Name Matching rules so Zoom names map to roster names.
3. **You create or select a Meeting profile**: This defines the attendance rules for this specific meeting (late threshold, return window, included groups).
4. **During the meeting**: You monitor live statuses (Present, Late, Missing, etc.) and optionally take manual attendance records.
5. **After the meeting**: You export Attendance records, which capture the full timeline, final statuses, and metadata.
6. **Later (optional)**: You import Attendance records into another system or archive for audit.

## Next Steps

- See [Install and Launch](/getting-started/install-and-launch/) if you haven't set up the app yet.
- See [First Meeting Quick Run](/getting-started/first-meeting-quick-run/) to complete a full end-to-end workflow.
- See [Glossary](/reference/glossary/) for quick def lookups.

## Diagrams

- DIAGRAM NEEDED: Generic Mode vs. Roster Mode comparison table.
- DIAGRAM NEEDED: Meeting profile inputs (subgroups, thresholds) and their effect on status calculation.
- DIAGRAM NEEDED: Relationship flow (mode → roster → profile → live statuses → Attendance records).
