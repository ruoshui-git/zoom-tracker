---
title: Key Concepts
description: Core concepts you need before running Attendance workflows.
---

## Attendance records

Attendance records are the durable output of meeting tracking. They include participant timeline data, status outcomes, and optional manual attendance snapshots.

## Generic mode and roster mode

- Generic mode: No roster loaded. You can still track live attendance changes.
- Roster mode: Roster loaded. You get expected, missing, unmatched, and guest semantics.

## Name matching

Name matching maps Zoom display names to canonical roster names. This improves accuracy for Attendance records and summary results.

## Meeting profile

Meeting profile defines attendance logic, including:

- Included subgroups.
- Late threshold minutes.
- Return window minutes.
- Meeting ID and topic matching hints.

## Live status semantics

Common statuses include present, late, missing, left early, returned, guest, and unmatched.

## Screenshot placeholders

- DIAGRAM NEEDED: Generic mode vs roster mode.
- DIAGRAM NEEDED: Meeting profile inputs and effect on attendance results.
