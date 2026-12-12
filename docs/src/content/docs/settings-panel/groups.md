---
title: Groups
description: Manage roster group codes and names, edit group assignments, and import or export groups.
---

Roster groups work in both AttendFlow (the Zoom App) and AttendFlow Desktop.

- **Group code** identifies the group in the roster, attendance tables, filters, CSV exports, and profile rules.
- **Group name** is an optional label for people reading the code. It appears in the Groups tab and group pickers. Hover over a code in a table, filter, or profile chip to see the name if one is set.

## Manage groups

In the Zoom App Settings Panel, open **Attendance Configuration > Groups**. In AttendFlow Desktop, open **Configuration > Groups**.

The list shows each code and name, the number of roster members (with inactive members shown in parentheses), and the number of attendance profiles that use the code exactly in their included groups or sort order. Search by code or name, ignoring case.

Choose **Add Group** to create a group, or open an existing group to edit its code or name. To assign a person to a group, use the searchable **Group code** picker in [Roster Management](/settings-panel/roster-management/).

### Change a code

Changing a code updates the group's roster members and exact code entries in [Attendance Profiles](/settings-panel/meeting-profiles/), including group sort order. Wildcard rules stay as written. The confirmation lists any wildcard rules that will stop matching the group, so you can review those rules separately.

### Delete a group

Review the member count and affected profiles before confirming. Members become **Ungrouped**, and exact entries for the deleted code are removed from profiles. Wildcard rules stay as written.

If removing the code would empty a profile's included groups, the app blocks the deletion and names the profiles to change first. An empty included-groups list means everyone in the roster is in scope. The same restriction applies to deletions through CSV import.

### What happens to past records

- **AttendFlow (Zoom App)** keeps the stored attendance rows in ended records. They retain their original group codes.
- **AttendFlow Desktop** recalculates native records from meeting events and current settings. Past records show the new code after a rename. After a deletion, former members show as **Ungrouped**.

## Code and name rules

- A code must be 1–32 characters and unique ignoring case. Codes can use any script.
- Codes cannot contain `*`, list separators (`,` `，` `、` `;` `；`), line breaks, or other control characters.
- `Ungrouped`, `未分组`, and `__UNGROUPED__` are reserved, including case variants.
- A name can be blank or up to 80 characters. It cannot contain line breaks or other control characters. The app trims leading and trailing whitespace from codes and names.

On your first start after the update, the app fills the Groups list from your roster and exact profile entries. The groups start with empty names and retain their existing codes. Older codes that break the rules still work and are marked **Invalid code — rename it**. You can still select those codes and edit their names.

## Import and export groups

Import a comma-delimited CSV from the **Groups** tab, then review the preview before confirming. Use these headers:

| English | Simplified Chinese | What the column does |
| --- | --- | --- |
| `code` | `分组代码` | Matches an existing code exactly first, then tries a unique match ignoring case. A new code adds a group. |
| `name` | `分组名称` | Sets the name. A blank cell keeps an existing name. |
| `delete` | `删除` | Optional. Use `yes`, `true`, `1`, or `是` to delete a matched group. |

The preview flags ambiguous matches, repeated targets, and unrecognized delete flags. To rename a code, edit it in **Groups**. CSV import keeps the stored code when updating an existing group. Export writes `code,name` or `分组代码,分组名称`, according to the export language.

### Group assignments in roster CSV

The roster CSV uses `group` or `分组` for the assignment. When updating a person, a blank group cell keeps their current group. To clear it, enter `Ungrouped`, `未分组`, or `__UNGROUPED__` (case-insensitive). If the trimmed value exactly matches an existing legacy code, the app assigns that group. Use `__UNGROUPED__` to clear the assignment when a localized token is also a legacy code.

Roster export writes `Ungrouped` in English or `未分组` in Chinese for ungrouped people. If that word is already an exact legacy group code, export uses `__UNGROUPED__` so the CSV can restore the original assignments. Cells containing a fullwidth comma (`，`) are quoted to preserve the value when you re-import the file.

## Example groups

Both apps use the following groups when you load example data in English or Simplified Chinese.

| English code | English name | Simplified Chinese code | Simplified Chinese name |
| --- | --- | --- | --- |
| `STAFF-ADM` | Administrative staff | `员工-行政` | 行政人员（校长室、教务处、财务） |
| `STAFF-TCH` | Teaching staff | `员工-教师` | 任课教师 |
| `STAFF-SUP` | Support staff (IT, facilities) | `员工-后勤` | 后勤保障（信息技术、总务） |
| `STU-HS` | High school students | `学生-高中` | 高中部学生 |
| `STU-MS` | Middle school students | `学生-初中` | 初中部学生 |
| `STU-ES` | Elementary school students | `学生-小学` | 小学部学生 |
