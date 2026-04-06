---
title: Import an App Preset or Backup File
description: Import app presets or full backups.
---

Use this workflow to import a preset or backup file that you exported from AttendFlow. This can be useful for situations like:

1. Setting up a new computer with your existing presets.
2. Restoring data after a reset or if data was cleared by Zoom.
3. Importing presets that a teammate shared with you.

A backup/preset file is always in JSON format and contains an entire copy of the app data at the time of export.

:::danger
Importing a backup or preset file will overwrite any existing data in the app.
:::

## Steps

1. Go to the Settings Panel and click on "Other Settings".
   ![Step 1](../../../assets/workflow-import-preset-bk/s1-click-other-settings.png)
2. Under "Restore Full Backup", click "Open Restore Panel".
   ![Step 2](../../../assets/workflow-import-preset-bk/s2-open-panel.png)
3. Click "Choose File" and select the JSON file you want to import.
   ![Step 3](../../../assets/workflow-import-preset-bk/s3-choose-file.png)
4. Click "Preview Restore", and review the data summary to confirm it contains the expected data.
   ![Step 4](../../../assets/workflow-import-preset-bk/s4-preview.png)
5. Click "Confirm Restore" to import the backup or preset file.
   ![Step 5](../../../assets/workflow-import-preset-bk/s5-confirm.png)

You should see a success message after the import is complete.
![Data successfully restored from file](../../../assets/workflow-import-preset-bk/s6-success.png)
_Data successfully restored from file_

## Sample Preset Files

Here are the some preset files you can try. These add the same data as the "Load Example Data" button in the app.

- <a href="/preset-English.json" download>English Preset</a>
- <a href="/preset-Chinese.json" download>Chinese Preset</a>

:::note
Importing with a preset file will overwrite all existing data, while the "Load Example Data" button will merge the example data with your existing data.
:::
