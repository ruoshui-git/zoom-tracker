---
title: Troubleshooting
description: Resolve common Settings Panel issues.
---

## Roster import rejects rows

- Check canonicalName is present and unique.
- Check personId format when provided.
- Check active/delete values use boolean-like text.

## Name Matching import rejects rows

- Check nickname exists.
- Check personId points to an existing roster row.
- Check nickname does not collide with canonical roster names.

## Attendance records import fails

- Validate required JSON fields.
- Confirm JSON version compatibility.
- Confirm no live meeting Attendance record blocks full restore.

## Screenshot placeholders

- IMAGE NEEDED: Roster import rejection messages.
- IMAGE NEEDED: Name Matching import rejection messages.
- IMAGE NEEDED: Backup restore blocked warning.
