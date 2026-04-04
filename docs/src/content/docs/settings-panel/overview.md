---
title: Overview
description: Settings Panel sections and daily operator responsibilities.
---

The **Settings Panel** is your control center for all administrative tasks outside of live meetings. Here you manage rosters, configure Attendance Profiles, set up Name Matching, browse and export Attendance records, and adjust global preferences.

## When You Use the Settings Panel

- **Before meetings**: Upload rosters, create/review Attendance Profiles, verify Name Matching rules.
- **After meetings**: Browse Attendance records, export data, archive records.
- **Anytime**: Adjust global settings (language, UI size, filter defaults).

## The Five Main Sections

### 1. Roster Management

**Purpose**: Upload, edit, and maintain your roster of expected attendees.

- Upload a CSV file with names, IDs, groups, and other attributes.
- Edit roster entries in the app (add, update, delete people).
- Search and filter by name or group.
- Export updated roster as CSV for backup or external use.
- Delete rows or clear the entire roster when no longer needed.

**When to use**:
- *First time*: Upload your initial roster CSV (class list, team roster, committee roster, etc.).
- *Ongoing*: Add new people, remove dropouts, update groups or attributes.
- *Before big meetings*: Verify roster is current (e.g., remove graduates, add new hires).

**Link**: [Roster Management](/settings-panel/roster-management/)

### 2. Attendance Profiles

**Purpose**: Create rules that define how attendance is calculated for specific meetings or meeting series.

Each profile specifies:
- **Included subgroups**: Which roster groups to expect (e.g., only "Team A" for a specific meeting).
- **Late threshold**: How many minutes after start before someone is marked "Late".
- **Return window**: How many minutes of absence before re-joining is marked "Returned".
- **Hints**: Optional keywords to auto-apply the profile to meetings with matching titles/IDs.

**When to use**:
- *Setup*: Create a profile for each type of recurring meeting (e.g., "Daily Standup", "Weekly Team Meeting", "Monthly Audit Meeting").
- *Before meeting*: Select the appropriate profile (or let it auto-apply via hints).
- *When rules change*: Update thresholds or included groups if your attendance policy changes.

Example: You have a "weekly team sync" that expects 8 people from "Team A", with a 5-minute late threshold. Create a profile for this meeting series so every time you start a meeting with "weekly team sync" in the title, AttendFlow auto-applies the profile.

**Link**: [Attendance Profiles](/settings-panel/meeting-profiles/)

### 3. Name Matching

**Purpose**: Map Zoom display names (what people type in Zoom) to canonical roster names (your official records).

- Import a CSV of Zoom name → Roster name mappings.
- Edit mappings in the app (add, update, delete rules).
- View unmatched names from previous meetings and resolve them.
- Export matching rules for backup or to share with co-operators.

**When to use**:
- *After first meeting*: Review unmatched participants and add Name Matching rules for next time.
- *Ongoing*: Update rules as people change their Zoom display names (nickname updates, role changes, etc.).
- *Multiple meetings*: Bulk-import a CSV if you've pre-prepared mappings.

Example: During your first meeting, you see "john wang" join but your roster has "John Wang". You add a Name Matching rule: `Zoom name "john wang"` → `Roster name "John Wang"`. Next meeting, when the same person joins as "john wang", they'll automatically match.

**Link**: [Name Matching](/settings-panel/name-matching/)

### 4. Attendance Records

**Purpose**: Browse, review, and export past meeting Attendance records.

- List all completed meetings with participants and statuses.
- Click to view detailed record (timeline, statuses, metadata, manual attendance records).
- Filter by meeting date, meeting name, or other criteria.
- Export as JSON (machine-readable) or CSV (spreadsheet).
- Export manual attendance records as separate CSV if taken during the meeting.

**When to use**:
- *After every meeting*: Export records for compliance, reporting, or archive.
- *Reconciliation*: Review a past record to verify who was present and resolve disputes.
- *Audit*: Access historical records for compliance checks or follow-up.
- *Import*: If you need to merge records from multiple operators or restore from backup.

**Link**: [Attendance Records](/settings-panel/attendance-records/)

### 5. Global Settings

**Purpose**: Configure system-wide defaults for all meetings.

- **UI Language**: Choose Chinese or English for the app interface.
- **Export Language**: Choose Chinese or English for CSV column headers.
- **Meeting UI Size Default**: Set the default zoom level (Small, Medium, Large) when launching in meetings.
- **Filter Defaults**: Whether the status filter starts "Open" or "Closed" in meetings.
- **Load Example Data** (admin): Pre-populate app with example roster, profiles, and Name Matching for testing.
- **Clear Local Data** (admin): Wipe all local app data (rosters, records, settings) to reset.

**When to use**:
- *First-time setup*: Configure language and UI preferences.
- *Weekly/monthly*: Rarely changed unless your operating preferences shift.
- *Admin/troubleshooting*: Use "Clear Local Data" if the app is misbehaving or you want a fresh start.

**Link**: [Global Settings](/settings-panel/global-settings/)

## Typical Operator Routines

### Daily Routine (Before/After Meetings)

1. **Before big meeting**: Open Attendance Profiles and verify the right profile is selected for your meeting topic. Check Roster and Name Matching are up to date.
2. **After meeting**: Open Attendance Records, find the latest record, and export it as JSON and CSV.
3. **Weekly cleanup**: Review unmatched names in Name Matching, add rules for any new patterns you see.

### Weekly Routine

1. **Monday morning**: Review last week's Attendance records for any discrepancies or follow-up needed.
2. **Mid-week**: Add any new roster members who joined your organization.
3. **Friday afternoon**: Back up your Attendance records export (save to secure storage).

### Monthly Routine

1. **First of month**: Review Global Settings; update Attendance Profiles if your attendance policy changed.
2. **Mid-month**: Bulk-export all Attendance records from the previous month for executive reporting.
3. **End of month**: Archive all records; optionally clear local data if you want a fresh database for next month.

## All Settings Panel Pages at a Glance

| Section | Purpose | When to Use |
|---------|---------|-------------|
| **Roster Management** | Upload and edit expected attendees | Before/during meetings; add/remove people |
| **Attendance Profiles** | Define attendance rules (late threshold, return window, groups) | Setup for meeting series; before each meeting |
| **Name Matching** | Map Zoom names to roster names | After first meeting; add new rules for unmatched |
| **Records** | Browse and export past Attendance records | After every meeting; compliance audits |
| **Global Settings** | Configure language, UI size, and system defaults | First-time setup; rarely thereafter |
| **Troubleshooting** | Resolve common issues | When something isn't working |

## Quick Navigation

- **Don't know where to start?** → [Getting Started Overview](/getting-started/overview/)
- **First time with roster?** → [Roster Management](/settings-panel/roster-management/) and [First-Time Setup Workflow](/workflows/first-time-setup/)
- **Need exact field names for import?** → [Technical References](/technical-reference/)
- **Stuck or confused?** → [Glossary](/reference/glossary/) or [FAQ](/reference/faq/)
- **Exporting data?** → [Attendance Records Export Workflow](/workflows/attendance-records-export-workflow/)
- **Importing data?** → [Attendance Records Import Workflow](/workflows/attendance-records-import-workflow/)

## Related Links

- [Getting Started Overview](/getting-started/overview/) – Understand what AttendFlow does.
- [First-Time Setup Workflow](/workflows/first-time-setup/) – End-to-end first-day checklist.
- [Roster Mode Workflow](/workflows/roster-mode-workflow/) – Using roster for accurate attendance.
- [Attendance Records Export Workflow](/workflows/attendance-records-export-workflow/) – How to export records.
- [Settings Panel Troubleshooting](/settings-panel/troubleshooting/) – Resolve common issues.
- [Meeting Panel Overview](/meeting-panel/overview/) – Understand live meeting operations.

## Screenshots

- IMAGE NEEDED: Settings Panel home screen with five main section cards.
- IMAGE NEEDED: Settings Panel navigation menu (if sidebar-based).
- IMAGE NEEDED: Typical workflow showing progression from Roster → Profiles → Name Matching → Export.
