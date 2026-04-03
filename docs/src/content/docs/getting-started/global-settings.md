---
title: Global Settings
description: Configure language and UI zoom/size before daily use.
---

Global settings control how AttendFlow displays information and exports data. Configure these once at the start, then adjust as needed for each meeting.

## UI Language

The UI language setting controls all menus, labels, and button text throughout the app.

- **Chinese**: Full Chinese interface for Chinese-speaking operators.
- **English**: Full English interface for English-speaking operators.

Access this setting in Settings panel > Global settings > UI Language.

**When to change**: Before your first meeting. You can also change it anytime if you switch to a different language preference.

## Export Language

The export language controls how Attendance records CSV files are labeled and organized. This is independent of your UI language—you might prefer to read the interface in Chinese but export records with English headers for international teams.

- **Chinese**: CSV column headers are in Chinese (e.g., 参与者名称, 抵达时间, 缺席). Useful for Chinese-first reporting.
- **English**: CSV column headers are in English (e.g., Participant Name, Arrival Time, Missing). Useful for international sharing or compliance reports.

See [Attendance Records CSV Columns](/technical-reference/attendance-records-csv-columns/) for exact header names in each language.

**Example**: You might set UI Language to Chinese but Export Language to English, so you navigate the app comfortably in Chinese, but exported CSV files use English column names for your downstream reporting system.

Access this setting in Settings panel > Global settings > Export Language.

## Meeting UI Size (Default)

The Meeting UI Size controls the visual scale of tables, buttons, and text in live meetings. A larger size is useful if you're presenting on a projector or viewing from a distance; a smaller size fits more data on one screen.

- **Small**: Compact layout; useful for desktop monitors with plenty of screen space.
- **Medium**: Balanced default; readable without zooming.
- **Large**: Expanded layout; easier to read from afar.

This setting is a **default for the next meeting**. You can also adjust the Meeting panel UI size on-the-fly during a live meeting by clicking the Zoom icon in the Meeting panel header.

Access this setting in Settings panel > Global settings > Meeting UI Size Default.

## Filter Defaults

Filter defaults control whether the Status filter in Meeting panel starts in the **open** or **closed** position.

- **Open**: Shows all participant statuses (Present, Late, Missing, Left early, etc.) by default.
- **Closed**: Hides the filter drawer, giving you more screen space for the table.

**Recommended**: Set to Open if you frequently adjust status filters during meetings. Set to Closed if you prefer to start with all statuses visible and rarely collapse the filter.

Access this setting in Settings panel > Global settings > Filter Default.

## First-time Setup Walkthrough

1. Open Settings panel > Global settings.
2. **Select UI Language**: Choose between Chinese or English based on your comfort.
3. **Select Export Language**: Choose between Chinese or English for CSV exports.
4. **Set Meeting UI Size Default**: Choose between Small, Medium, or Large based on your typical meeting setup.
5. **Set Filter Default**: Choose Open if you adjust filters frequently; Closed if you prefer a clean start.
6. Leave "Load Example Data" and "Clear Local Data" as-is for now (see [Troubleshooting](/settings-panel/troubleshooting/) for details on these).

After these settings are configured, you're ready to move to [Key Concepts](/getting-started/key-concepts/) or start a [First Meeting Quick Run](/getting-started/first-meeting-quick-run/).

## Related Links

- [Key Concepts](/getting-started/key-concepts/) – Understand attendance records, modes, and matching.
- [First Meeting Quick Run](/getting-started/first-meeting-quick-run/) – Complete your first meeting end-to-end.
- [Troubleshooting](/settings-panel/troubleshooting/) – Resolve global settings issues.

## Screenshots

- IMAGE NEEDED: Global settings page with all controls visible.
- IMAGE NEEDED: Export Language selector in action.
- IMAGE NEEDED: Meeting UI Size preview (Small/Medium/Large comparison).
