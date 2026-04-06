---
title: Overview
description: Settings Panel sections and daily operator responsibilities.
---

The **Settings Panel** is your control center for all administrative tasks outside of live meetings. Here you manage rosters, configure Attendance Profiles, set up Name Matching, browse and export Attendance Records, and adjust defaults in **Other Settings**.

![Settings Panel](../../../assets/getting-started/main-client.png)
_Settings Panel (Zoom Main Client runtime)_

## When You Use the Settings Panel

- **Before meetings**: Upload rosters, create/review Attendance Profiles, verify Name Matching rules.
- **After meetings**: Browse Attendance Records and optionally export data.
- **During meeting**: If you need to add to roster or adjust Name Matching on-the-fly, you can open the Settings Panel while the meeting is live. Click Sync button on the top right after making changes to see updates in the Meeting Panel.

## The Five Main Sections

### 1. Roster Management

![Roster Management page](../../../assets/gallery/6-roster.png)
_Roster Management page_

**Purpose**: Create (import), edit, and maintain your roster of expected attendees.

**Link**: [Roster Management](/settings-panel/roster-management/)

### 2. Attendance Profiles

![Attendance Profiles page](../../../assets/settings-panel/profile-page.png)
_Attendance Profiles page_

**Purpose**: Create rules that define how attendance is calculated for specific meetings or meeting series.

Each profile specifies:

- **Included subgroups**: Which roster groups to expect (e.g., only "Team A" for a specific meeting).
- **Late threshold**: How many minutes after start before someone is marked "Late".
- **Return window**: How many minutes of absence before re-joining is marked "Returned".
- **Hints**: Optional keywords to auto-apply the profile to meetings with matching titles/IDs.

Example: You have a "weekly team sync" that expects 8 people from "Team A", with a 5-minute late threshold. Create a profile for this meeting series so every time you start a meeting with "weekly team sync" in the title, AttendFlow auto-applies the profile.

**Link**: [Attendance Profiles](/settings-panel/meeting-profiles/)

### 3. Name Matching

![Name Matching page](../../../assets/settings-panel/name-matching-page.png)
_Name Matching page_

**Purpose**: Map Zoom display names (what people type in Zoom) to canonical roster names (your official records).

**Link**: [Name Matching](/settings-panel/name-matching/)

### 4. Attendance Records

![Attendance Records page](../../../assets/gallery/5-view-historical-records.png)
_Attendance Records page showing past meetings and records_

**Purpose**: Browse, review, and export past meeting Attendance Records.

**Link**: [Attendance Records](/settings-panel/attendance-records/)

### 5. Other Settings

![Other Settings page](../../../assets/settings-panel/other-settings-page.png)
_Other Settings page_

**Purpose**: Configure system-wide defaults and maintenance actions, including export language, UI sizing, backup, and restore.

**Link**: [Other Settings](/settings-panel/global-settings/)

## Other Features

### Sync Review (if applicable)

If you manually apply a Name Match in the Meeting Panel that conflicts with existing Name Matching rules, that rule will not sync to the Settings Panel until you review and approve it in the Sync Review section. This is a safety mechanism to prevent accidental overwriting of Name Matching rules.

:::note
This section is not usually needed for daily operations.
:::

## Related Links

- [Getting Started Overview](/getting-started/overview/) – Understand what AttendFlow does.
- [First-Time Setup Workflow](/workflows/first-time-setup/) – End-to-end first-day checklist.
- [Roster Mode Workflow](/workflows/roster-mode-workflow/) – Using roster for accurate attendance.
- [Attendance Records](/settings-panel/attendance-records/) – Review what to export after a meeting.
- [Import and Export Attendance Records](/settings-panel/import-export-attendance-records/) – Choose the right export format.
- [Import and Export Behavior](/technical-reference/import-and-export-behavior/) – Review preview, backup, and restore rules.
- [Meeting Panel Overview](/meeting-panel/overview/) – Understand live meeting operations.
