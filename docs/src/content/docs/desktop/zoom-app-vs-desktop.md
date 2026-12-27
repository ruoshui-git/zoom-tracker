---
title: Zoom App vs Desktop
description: Compare the two AttendFlow versions.
---

| | AttendFlow (Zoom App) | AttendFlow Desktop |
|---|---|---|
| Where it runs | Inside Zoom, in the Apps panel | As a Windows program beside Zoom |
| Who can use it | Meeting host or co-host | Anyone in the meeting, including a regular participant |
| Computer | Zoom desktop app on Windows or macOS where Zoom Apps are supported | 64-bit Windows 10/11 and Zoom Workplace for Windows 7.0.2+ |
| Recording | Meeting panel must stay open | Records in the background while Desktop runs |
| Breakout rooms | Tracks joined members across rooms when Zoom supplies rosters | Saves check-ins for rooms you visit. Stay in main for meeting-wide coverage. |
| Data | On your computer, in Zoom app storage | On your computer, in `%LOCALAPPDATA%\AttendFlowDesktop` |
| Account | No AttendFlow account | No AttendFlow account; sign in with Zoom once |

## Which one should I use?

- Use the Zoom App if you use a Mac or need to open AttendFlow inside Zoom.
- Use Desktop if you are on Windows and want to record as a regular participant.
- Use Desktop if you want recording to keep going while you work in other windows.
- Keep using the Zoom App if you rely on its **Stop** / **Start** recording controls in the meeting panel.

## The same in both

Both versions support attendance rules, roster and generic modes, rosters, name matching, profiles, raise-hand history, manual attendance snapshots, entry/exit and name-change logs, and CSV/JSON exports. Desktop can import AttendFlow backups, configuration presets, and exported attendance records.

## Only in Desktop

- [Use it as a regular participant](../desktop-features/#regular-participant).
- [Record in the background](../desktop-features/#background-recording).
- [Use Compact view and Keep window on top](../desktop-features/#compact-view-and-keep-window-on-top).
- [Review camera and microphone activity](../desktop-features/#camera-and-microphone).
- [Filter by camera use](../desktop-features/#camera-filter).
- [Review reactions and feedback](../desktop-features/#reactions-and-feedback).
- [Rename a record](../desktop-features/#rename-a-record).
- [Start a new record during a meeting](../desktop-features/#start-a-new-record).
- [See host and co-host notes](../desktop-features/#host-and-co-host-notes).
- [Capture proof screenshots](../desktop-features/#proof-screenshots).
- [Sign in or out of Zoom in the app](../desktop-features/#zoom-sign-in-and-sign-out).
- [Import backups, presets, and records](../desktop-features/#import-data).
- [Clear local data](../desktop-features/#clear-local-data).

## Not in Desktop

Desktop does not have the Zoom App's stop/start attendance recording controls, home cards and backup reminders, separate meeting and settings panel sizes, install flow, or Main-to-Meeting sync button. Desktop records meetings automatically; use **Start new record** to split a meeting.

## Behaves differently on purpose

Desktop shows waiting-room time separately and does not count it as attendance. A regular participant cannot see the waiting room, so counting it would make records inconsistent. Reloading Desktop keeps the same record, and Desktop does not reopen a meeting record after the meeting ends.
