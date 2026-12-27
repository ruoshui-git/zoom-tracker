---
title: Desktop-only features
description: How to use the features that only AttendFlow Desktop has.
---

Both apps support rosters, groups, name matching, attendance profiles, records, and exports.
See [Zoom App vs Desktop](../zoom-app-vs-desktop/) for an overview of the two apps.

Manage [Groups](/settings-panel/groups/) under **Configuration** in Desktop. The roster group picker, profile chips, and group names on hover work in both apps. Desktop recalculates its own past records from current settings, so group code changes and deletions show there too.

## Breakout room visits

For meeting-wide attendance, stay in the main room. While you visit a breakout, Desktop can see only that room. It pauses attendance time for people it cannot observe. If someone leaves another room during your visit, Desktop may only confirm the departure when you return.

Open **Breakout Rooms** in Live or Records to see timestamped check-ins. Desktop reads the room name from the Zoom window and saves changes to the visible roster. A round covers a continuous visit away from main. An observation gap means Desktop could not verify the room or its roster. A visit shows who was there at that moment. The JSON export includes these observations in `session.roomObservations`.

Choose **Export rooms CSV** for a list of observations and gaps. Imported Zoom App sessions show confirmed joins. The original room assignments are preserved in JSON.

In roster mode, look for **Unmatched** beside the Zoom name. You can search for the person, match them to the roster or mark them as a guest. Unmatched people and guests stay outside roster totals.

## Regular participant

You do not need to be the host or co-host. Join the meeting in the Zoom app as usual while
AttendFlow Desktop is open: the **Live** page lists everyone in the meeting with their join,
leave and return times, using the participant list the Zoom app already shows you.

## Background recording

AttendFlow Desktop records while it is open, even when its window is minimized or behind
other windows. You do not need to click anything to start: each meeting becomes one record.

If you close AttendFlow Desktop or restart your computer during a meeting, open it again
within 15 minutes: it continues the same record. After a longer gap it starts a new record.
Joins and leaves that happen while it is closed are not seen, so keep it open for the whole
meeting.

## Compact view and Keep window on top

At the top right of the window:

- **Compact view** switches to a small window with the same live tabs, the summary counts
  shown as one-letter badges, and a **⋯** menu for actions (**Capture proof** and
  **Start new record** are in that menu). Choose **Expand to full window** to go back.
- **Keep window on top** keeps AttendFlow Desktop above other windows, including Zoom.
  Choose **Stop keeping on top** to undo it.

AttendFlow Desktop remembers the window size, position, view and pin for next time.

## Camera and microphone

- **Live:** the attendance table shows each person's camera state, and the header shows how
  many people have their camera off. Turn on **Show mic** to add microphone columns.
- **Records:** the attendance table and the summary CSV show minutes with camera on and off,
  the share of time with camera on, how many times someone unmuted, and minutes unmuted.
  People who joined without audio or by phone are marked.

Unmuted time only means the microphone was on; it does not prove that someone spoke.
The manual attendance CSV also has a **Camera** column.

## Camera filter

In the filter panel of the attendance table, the **Camera** section shows or hides people by
camera:

- **Live:** camera on or off right now.
- **Records:** camera ever turned on, or never turned on.

The filter only changes which rows you see. It never changes anyone's attendance status.

## Reactions and feedback

Open a record and choose the **Reactions & feedback** tab. It lists each emoji reaction and
each nonverbal feedback (Yes, No, Faster, Slower, I'm away) with the person and time, and counts
how many people answered **Yes**, which is handy for a quick "click Yes if you can hear me"
check-in. Feedback that someone set before AttendFlow Desktop connected is not visible.

## Rename a record

Click **Rename record** next to the meeting title, on the **Live** page or in a record.
The new name is used in the Records list and in export file names; the original meeting
title stays visible below it.

## Start a new record

On the **Live** page, choose **Start new record** and confirm. The current record ends at
that moment and a new record starts for the same meeting. Everyone present is counted as
already in the meeting in the new record. Use this, for example, to split a morning and an
afternoon session held in one Zoom meeting.

## Host and co-host notes

A record shows whether you were host or co-host, and from when. Only the host and co-hosts
can see the waiting room, so while you are a regular participant the app tells you that
waiting-room names and waiting time are not recorded. Waiting time is always shown
separately and never counts as attendance.

## Proof screenshots

:::caution[Experimental]
This feature is new and has not been tested in large meetings. It may not work in every
Zoom layout.
:::

On the **Live** page, choose **Capture proof**. AttendFlow Desktop:

1. switches your own Zoom view to gallery view for a moment,
2. takes a screenshot of each gallery page of the Zoom meeting window (at most 20 pages),
3. saves the screenshots in the record together with the participant list and camera states
   at that moment,
4. switches your Zoom view back.

Other participants do not see anything change. The screenshots are stored only on your
computer (in `%LOCALAPPDATA%\AttendFlowDesktop\captures`) and are deleted when you delete the
record. They can show participants' faces and video: tell participants before you capture,
and get their consent where your organization or local law requires it.

## Zoom sign-in and sign-out

The first time, click **Sign in with Zoom** and allow access in your browser. To disconnect,
open **Settings** and click **Sign out of Zoom**: this asks Zoom to remove AttendFlow
Desktop's access from your Zoom account and deletes the sign-in stored on your computer. If
Zoom cannot be reached at that moment, remove the app from the Zoom App Marketplace as well. See
[Install, use and remove](../install-use-remove/).

## Import data

- **Settings > Restore Full Backup:** replaces all Desktop data with an AttendFlow full
  backup, after a preview.
- **Settings > Import Configuration Preset:** replaces the roster, groups, name matching and
  attendance profiles (and app settings, if the file includes them), after a preview.
  Records are kept.
- **Records > Import:** adds attendance records exported from AttendFlow (JSON).

See [Move from the Zoom App to Desktop](../move-from-zoom-app/).

## Clear local data

**Settings > Clear Local Data** deletes all records (with their screenshots and event logs),
the roster, groups, name matching and attendance profiles. App settings such as language and UI size
are kept. It cannot be undone, so export a full backup first. To delete only some
records, select them in **Records** and delete them.
