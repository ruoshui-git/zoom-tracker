---
title: Import and Export Roster, Name Matching, and Attendance Profile
description: Import and export Roster, Name Matching, and Attendance Profile data as JSON or CSV files.
---

You can import and export Roster and Name Matching as CSV files, and Attendance Profile data as JSON files for backup, bulk editing, or transferring data between computers.

## Importing
When importing, the app will validate the file and show a preview of changes before applying them. Results may be to add new entries, update existing entries, delete entries, or reject changes, all of which will be clearly indicated in the preview.

CSV files can be in either English or Chinese header format regardless of the app's current language settings, so you can choose the header language that works best for you when preparing files for import. The app will correctly parse the content as long as the required columns are present and properly formatted.

## Updating/Deleting existing entries via import
When importing CSV files (Roster and Name Matching), you can update existing entries by including the ID in the file. The app will match entries based on these IDs and apply updates accordingly. If an ID is missing or does not match any existing entry, the app will treat it as a new entry to be added.

Similarly, you can delete existing entries by including the ID and setting the "delete" field to true (or yes/1). The app will identify these entries by their IDs and remove them from the roster or name matching rules.

All updates and deletions will be clearly indicated in the import preview before you confirm the changes. This allows you to review the impact of your import and make any necessary adjustments before applying it.

## Exporting
When exporting, you can choose to export all entries or only selected entries. The exported file will be in the appropriate format (CSV for Roster and Name Matching, JSON for Attendance Profiles).

CSV header language can be configured in Global Settings to be either English or Chinese. The content of the CSV files will be the same regardless of the header language, so you can choose the header language that works best for you when exporting data.

Exported files will start downloading in your system browser.