---
title: Roster Management
description: Import, edit, validate, and export roster data.
---

## What you can do

- Import roster CSV.
- Add or edit roster people.
- Delete roster rows.
- Export full roster or selected roster rows.

## Validation rules

- Canonical names must be unique after normalization.
- personId must be a positive integer when provided.
- delete and active fields accept boolean-like values such as true/false, yes/no, 1/0.

## Important side effect

Deleting a roster row can remove linked Name Matching rows for that person.

## Related Links

- [Settings Panel Overview](/settings-panel/overview/) – Understand all five settings sections.
- [Attendance Profiles](/settings-panel/meeting-profiles/) – Configure attendance rules for your roster.
- [Name Matching](/settings-panel/name-matching/) – Map Zoom names to canonical roster names.
- [First-Time Setup Workflow](/workflows/first-time-setup/) – Complete setup including roster import.
- [Technical Reference: Roster Import Fields](/technical-reference/roster-import-fields/) – Exact CSV column and field requirements.

## Screenshot placeholders

- IMAGE NEEDED: Roster table and import action.
- IMAGE NEEDED: Import preview with add/update/delete/reject counts.
