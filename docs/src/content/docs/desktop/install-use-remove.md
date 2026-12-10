---
title: Install, use and remove AttendFlow Desktop
description: How to add AttendFlow Desktop to Windows and your Zoom account, use it in meetings, and remove it, including what happens to your data.
---

AttendFlow Desktop is a Windows app that records attendance for the Zoom meetings you attend,
even when you are not the host or co-host. It runs next to the Zoom app (Zoom Workplace) and keeps
all data on your computer. See the [AttendFlow Desktop overview](/desktop/overview/) for a comparison
with the Zoom App version.

## Requirements

- Windows 10 or 11, 64-bit.
- The Zoom app (Zoom Workplace) for Windows, version 7.0.2 or later.
- A Zoom account. AttendFlow Desktop must be signed in with **the same Zoom account** as the Zoom app.

## Add the app

1. Install AttendFlow Desktop from the link on [attendflow.org/desktop](https://www.attendflow.org/desktop),
   then open it from the Start menu.
2. Open the Zoom app and sign in, if it is not already running.
3. In AttendFlow Desktop, click **Sign in with Zoom**. Your browser opens Zoom's sign-in page.
4. Sign in with the same Zoom account that is signed in to the Zoom app, review the permission, and click **Allow**.
5. Zoom opens an attendflow.org page that hands the sign-in back to the app. When your browser asks
   whether to open **AttendFlow Desktop**, allow it.
6. Return to AttendFlow Desktop. The status at the bottom left changes to **Connected to Zoom**.

AttendFlow Desktop requests one permission, `plugin_sdk:read:connection_meta`. It only lets the app
connect to the Zoom app on your computer. It does not give access to your meetings, recordings,
contacts or account settings on the Zoom website.

## Use the app

- **Live:** join a meeting in the Zoom app as usual. The Live page lists participants with their join,
  leave and return times. You do not need to keep AttendFlow Desktop in front; it records in the background
  while it is open.
- **Name Matching:** with a roster (Configuration > Roster), match Zoom display names to roster names.
- **Records:** after the meeting, open the record to review attendance, raise-hand history and name changes,
  and export it to CSV or JSON.
- **Settings:** language, backups, and your Zoom account.

If the app shows **Different Zoom accounts** or **The Zoom app did not respond**, make sure the Zoom app is
open and signed in with the same account you used for AttendFlow Desktop.

## Remove the app

### 1. Remove AttendFlow Desktop from your Zoom account

In AttendFlow Desktop, open **Settings** and click **Sign out of Zoom**, then confirm.
This deletes the sign-in tokens stored on your computer. Zoom doesn't let desktop apps remove their own
access, so to remove AttendFlow Desktop from your Zoom account, also do this on the Zoom website:

1. Sign in to the [Zoom App Marketplace](https://marketplace.zoom.us/).
2. Click **Manage** > **Added Apps**.
3. Find **AttendFlow Desktop** and click **Remove**.

After removal, AttendFlow Desktop stops connecting to the Zoom app until you sign in again.

### 2. Uninstall the Windows app

Open Windows **Settings** > **Apps** > **Installed apps**, find **AttendFlow Desktop**, and click **Uninstall**.

### What happens to your data

AttendFlow Desktop has no server, so there is no AttendFlow account or online copy of your data to delete.
Everything is stored on your computer in `%LOCALAPPDATA%\AttendFlowDesktop`:

| What | Removed by |
|---|---|
| Zoom sign-in tokens (encrypted) | **Sign out of Zoom**, or removing the app on the Zoom website (the tokens stop working) |
| Records (with their screenshots and event logs), roster, name matching, profiles | **Clear Local Data** in Settings |
| One record, its proof screenshots and its event log | Deleting that record |
| Camera, microphone, reactions and feedback for a meeting | Deleting that record |
| Other files and diagnostic logs | Deleting the `%LOCALAPPDATA%\AttendFlowDesktop` folder |

Early test builds used the folder `%LOCALAPPDATA%\zoom-companion`; AttendFlow Desktop moves it to the new name
the first time it starts.

Uninstalling may leave this folder in place so that your records survive a reinstall. To remove everything,
export anything you want to keep, uninstall the app, then delete the folder. Files you exported yourself
are not touched.
