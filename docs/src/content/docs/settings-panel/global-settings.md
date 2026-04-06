---
title: Other Settings
description: Settings Panel defaults for language, UI size, export language, and local data tools.
---

![Other Settings Page](../../../assets/settings-panel/other-settings-page.png)
_Other Settings page for language, UI size, and local data management_

## Available settings

- Export Language
- Meeting UI Size default
- Settings Panel UI Size
- Meeting filter defaults
- Load example data
- Export full backup
- Restore full backup
- Clear local data

:::caution
When a live meeting record is active, the following actions are blocked to prevent data corruption:

- Clear local data
- Full backup restore
  :::

## Other considerations

1. Restoring a full backup will overwrite all existing data. Use with caution.
2. Loading example data will not overwrite existing data, but it will add example profiles, roster entries, and records to your current data. This may cause confusion if you don't intend to use the example data.
   1. If conflicts are found with existing data, example data importing will be stopped and rolled back.
   2. If you want to test with example data, it's recommended to first export a full backup of your current data, then clear local data to start fresh before loading example data. This way you can easily restore your original data after testing.

## Related Links

- [Global Settings](/getting-started/global-settings/) - Concept guide for these defaults before day-to-day use.
- [Import and Export Behavior](/technical-reference/import-and-export-behavior/) - Reference for export language, backup, restore, and import preview rules.
- [FAQ](/reference/faq/) - Common operator questions about permissions, exports, and restore limits.
