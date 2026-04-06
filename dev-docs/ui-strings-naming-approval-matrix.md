# UI Naming Approval Matrix

Generated: 2026-04-01  
Purpose: Review and approve final user-facing terminology before code-wide replacement.

## How To Use This Doc

1. Review Concept Decisions first.
2. For each row in the Approval Matrix, set Decision to Approve, Reject, or Defer.
3. If rejecting, write the replacement you want in Final ZH and Final EN.
4. Implementation will only apply rows marked Approve.

Decision values:

- Approve
- Reject
- Defer

---

## Scope And Guardrails

Included:

- User-facing labels, tabs, headers, toasts, tooltips, empty states, menu text.

Excluded unless explicitly approved:

- Internal identifiers (for example: manualSnapshots, SessionRecord, originSessionKey).
- Import/export contract keys and accepted headers.
- Stable export filename patterns.

---

## Concept Decisions

Use this section to lock one canonical term per concept.

Compact English recommendation for C2:

- Prefer `Matching` as the short form.
- Avoid `Alias` in user-facing compact labels.

| Concept ID | Concept                    | Current Variants                                                 | Recommended Canonical ZH | Recommended Canonical EN       | Compact EN         | Compact Variant Allowed?                                       | Decision | Notes                                                                                                          |
| ---------- | -------------------------- | ---------------------------------------------------------------- | ------------------------ | ------------------------------ | ------------------ | -------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------- |
| C1         | Manual snapshot concept    | 手动考勤, 手动考勤记录, 手动记录, Snapshots, Manual Snapshots    | 手动考勤记录             | Manual Attendance Records      | Manual Attendance  | Yes, only in tight chips/buttons: 手动考勤 / Manual Attendance | Approve  | User requested this direction explicitly                                                                       |
| C2         | Name matching concept      | 姓名对照, 名称匹配, 昵称匹配, 别名, Alias                        | 昵称匹配                 | Name Matching                  | Matching           | Yes: 昵称 / Matching only where space-constrained              | Approve  | Avoid exposing Alias in primary UI copy                                                                        |
| C3         | Entry/exit concept         | 进出记录, 事件, Events, Entry/Exit                               | 进出记录                 | Entry/Exit                     | Entry/Exit         | Yes: 进出 / Entry/Exit only in very small controls             | Approve  | Keep Event Type as event subtype label                                                                         |
| C4         | Attendance profile concept | 使用的设置, 使用的配置, 会议配置, Meeting Profile, Settings Used | 考勤配置                 | Attendance Profile             | Profile            | No                                                             | Approve  | Use this everywhere for the concept; reserve 设置/Settings for app preferences                                 |
| C5         | Panel naming concept       | Meeting Client, Main Client, 会议端, 设置端                      | 会议端 / 设置端          | Meeting panel / Settings panel | Meeting / Settings | No                                                             | Approve  | Remove mixed Chinese+English client wording                                                                    |
| C6         | Attendance record concept  | 归档, 档案, 历史记录, 考勤记录                                   | 考勤记录                 | Attendance Record              | Record             | No                                                             | Approve  | Remove archive/history wording in user-facing history/browse contexts and use direct attendance record wording |
| C7         | Archive policy concept     | 归档策略, Archive Policy, authoritative archive                  | 归档策略                 | Archive Policy                 | Policy             | No                                                             | Approve  | Keep for sync/archive authority rules and restore/import policy                                                |

---

## Approval Matrix (P0 - High Confusion)

| ID    | Surface                             | File                                                                | Current ZH                                                                  | Current EN                                                                       | Suggested Final ZH                                                | Suggested Final EN                                                                                | Recommendation | Decision | Final ZH                                                          | Final EN                                                                                          | Notes                                                |
| ----- | ----------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------- | -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| P0-01 | Record detail main tabs             | src/components/mainClient/recordDetail/SessionRecordDetail.svelte   | 手动考勤                                                                    | Snapshots                                                                        | 手动考勤记录                                                      | Manual Attendance Records                                                                         | Approve        | Approve  | 手动考勤记录                                                      | Manual Attendance Records                                                                         | Tab label must align with concept C1                 |
| P0-02 | Record detail overview summary card | src/components/mainClient/recordDetail/SessionRecordDetail.svelte   | 手动考勤                                                                    | Manual Snapshots                                                                 | 手动考勤记录                                                      | Manual Attendance Records                                                                         | Approve        | Approve  | 手动考勤记录                                                      | Manual Attendance Records                                                                         | Same concept as tab                                  |
| P0-03 | Record detail sub-tab title         | src/components/mainClient/recordDetail/SessionSnapshotsTab.svelte   | 手动考勤记录                                                                | Manual Snapshots                                                                 | 手动考勤记录                                                      | Manual Attendance Records                                                                         | Approve        | Approve  | 手动考勤记录                                                      | Manual Attendance Records                                                                         | EN needs update only                                 |
| P0-04 | Export menu item                    | src/components/mainClient/recordDetail/SessionExportDropdown.svelte | 导出手动考勤 CSV                                                            | Export Snapshots CSV                                                             | 导出手动考勤记录 CSV                                              | Export Manual Attendance Records CSV                                                              | Approve        | Approve  | 导出手动考勤记录 CSV                                              | Export Manual Attendance Records CSV                                                              | Align export action wording with C1                  |
| P0-05 | Backup restore section description  | src/components/mainClient/ClientSettingsPage.svelte                 | 已保存的考勤记录，包括参与者、事件和手动记录。                              | Saved attendance records, including participants, events, and manual snapshots.  | 已保存的考勤记录，包括参与者、进出记录和手动考勤记录。            | Saved attendance records, including participants, entry/exit logs, and manual attendance records. | Approve        | Approve  | 已保存的考勤记录，包括参与者、进出记录和手动考勤记录。            | Saved attendance records, including participants, entry/exit logs, and manual attendance records. | Also normalizes 事件 to 进出记录                     |
| P0-06 | Meeting auto-attendance subnav      | src/components/meeting/tabs/AttendanceLiveTab.svelte                | 姓名对照                                                                    | Name Matching                                                                    | 昵称匹配                                                          | Name Matching                                                                                     | Approve        | Approve  | 昵称匹配                                                          | Name Matching                                                                                     | C2 consistency across meeting/settings               |
| P0-07 | Record detail summary card          | src/components/mainClient/recordDetail/SessionRecordDetail.svelte   | 进出记录                                                                    | Events                                                                           | 进出记录                                                          | Entry/Exit                                                                                        | Approve        | Approve  | 进出记录                                                          | Entry/Exit                                                                                        | C3 consistency                                       |
| P0-08 | Record detail settings sub-tab      | src/components/mainClient/recordDetail/SessionRecordDetail.svelte   | 使用的设置                                                                  | Settings Used                                                                    | 使用的配置                                                        | Attendance Profile                                                                                | Approve        | Approve  | 考勤配置                                                          | Attendance Profile                                                                                | C4 consistency; use approved concept term everywhere |
| P0-09 | Sync review alert text              | src/components/mainClient/ClientHomePage.svelte                     | 当前有 ${pendingReviewCount} 条来自 Meeting Client 的名称匹配冲突需要处理。 | ${pendingReviewCount} alias mutations from Meeting Client need review.           | 当前有 ${pendingReviewCount} 条来自会议端的昵称匹配冲突需要处理。 | ${pendingReviewCount} name matching changes from Meeting panel need review.                       | Approve        | Approve  | 当前有 ${pendingReviewCount} 条来自会议端的昵称匹配冲突需要处理。 | ${pendingReviewCount} name matching changes from Meeting panel need review.                       | C2 + C5 consistency                                  |
| P0-10 | Config sync review page summary     | src/components/mainClient/ConfigSyncReviewPage.svelte               | 查看并处理来自 Meeting Client 的同步冲突与待复核别名变更。                  | Review and resolve sync conflicts and pending alias changes from Meeting Client. | 查看并处理来自会议端的同步冲突与待复核昵称匹配变更。              | Review and resolve sync conflicts and pending name matching changes from Meeting panel.           | Approve        | Approve  | 查看并处理来自会议端的同步冲突与待复核昵称匹配变更。              | Review and resolve sync conflicts and pending name matching changes from Meeting panel.           | C2 + C5 consistency                                  |
| P0-11 | Backup/clear blocking errors        | src/lib/repository.ts                                               | Meeting Client 仍有正在进行的会议，当前不能恢复完整备份。                   | N/A                                                                              | 会议端仍有正在进行的会议，当前不能恢复完整备份。                  | N/A                                                                                               | Approve        | Approve  | 会议端仍有正在进行的会议，当前不能恢复完整备份。                  | N/A                                                                                               | User-facing error text                               |
| P0-12 | Backup/clear blocking errors        | src/lib/repository.ts                                               | Meeting Client 仍有正在进行的会议，当前不能清空本地数据。                   | N/A                                                                              | 会议端仍有正在进行的会议，当前不能清空本地数据。                  | N/A                                                                                               | Approve        | Approve  | 会议端仍有正在进行的会议，当前不能清空本地数据。                  | N/A                                                                                               | User-facing error text                               |

---

## Approval Matrix (P1 - Consistency)

| ID    | Surface                           | File                                                       | Current ZH               | Current EN                               | Suggested Final ZH         | Suggested Final EN                                    | Recommendation | Decision | Final ZH                   | Final EN                                              | Notes                                                                              |
| ----- | --------------------------------- | ---------------------------------------------------------- | ------------------------ | ---------------------------------------- | -------------------------- | ----------------------------------------------------- | -------------- | -------- | -------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| P1-01 | Feature-gate toast                | src/components/meeting/meeting-runtime.ts                  | MVP 版本暂不提供该功能。 | This feature is hidden in the MVP build. | 此功能在当前版本暂不可用。 | This feature is not available in the current version. | Approve        | Approve  | 此功能在当前版本暂不可用。 | This feature is not available in the current version. | Remove dev jargon                                                                  |
| P1-02 | Roster dropdown empty text        | src/components/meeting/SearchableRosterSelect.svelte       | No results               | No results                               | 未找到结果                 | No results                                            | Approve        | Approve  | 未找到结果                 | No results                                            | Chinese-first bilingual consistency                                                |
| P1-03 | Sync button label                 | src/components/common/SyncButton.svelte                    | 同步数据                 | Sync Data                                | 同步                       | Sync                                                  | Defer          | Approve  | 同步                       | Sync                                                  | Approved from previously deferred option                                           |
| P1-04 | Archive analytics action          | src/components/mainClient/ArchiveAnalyticsWorkspace.svelte | 打开档案                 | Open Archive                             | 打开考勤记录               | Open Attendance Record                                | Defer          | Approve  | 打开考勤记录               | Open Attendance Record                                | Approved from previously deferred option; C6 uses direct attendance record wording |
| P1-05 | Archive analytics summary wording | src/components/mainClient/ArchiveAnalyticsWorkspace.svelte | 所选档案                 | selected archives                        | 所选考勤记录               | selected attendance records                           | Defer          | Approve  | 所选考勤记录               | selected attendance records                           | Approved from previously deferred option; remove archive/history wording per C6    |

---

## Approval Matrix (P2 - Optional Polish)

| ID    | Surface                          | File                                        | Current ZH                     | Current EN                                | Suggested Final ZH | Suggested Final EN | Recommendation | Decision | Final ZH | Final EN | Notes                                    |
| ----- | -------------------------------- | ------------------------------------------- | ------------------------------ | ----------------------------------------- | ------------------ | ------------------ | -------------- | -------- | -------- | -------- | ---------------------------------------- |
| P2-01 | Slide-over back button aria      | src/components/common/SlideOverPanel.svelte | N/A                            | Back                                      | 返回               | Back               | Defer          | Approve  | 返回     | Back     | Approved from previously deferred option |
| P2-02 | Empty-state wording micro-tuning | multi-file                                  | 当前还没有正在进行的考勤记录。 | There is no active attendance record yet. | Keep               | Keep               | Defer          | Approve  | Keep     | Keep     | Approved from previously deferred option |

---

## Contract-Sensitive Items (Do Not Change Without Explicit Migration Approval)

1. Internal model and sync keys:

- manualSnapshots
- SessionRecord
- sessionParticipants
- originSessionKey
- sessionRevision

2. Export/import contracts and accepted headers:

- JSON archive keys used for re-import.
- CSV import accepted aliases.

3. Filename contracts currently used by user workflows:

- session-<date>-<sessionId>.json
- session-<date>-<sessionId>.csv
- session-snapshots-<date>-<sessionId>.csv

If you want to rename contract-sensitive items too, record explicit approval in a separate migration appendix.

---

## Implementation Batch Plan (After Approval)

Batch A (P0 only):

- Apply all Approved rows in P0.
- Verify no old terms remain for C1/C2/C3/C4/C5 in user-facing components.

Batch B (P1 approved rows):

- Apply consistency rows that were approved.

Batch C (P2 approved rows):

- Apply optional polish rows.

Validation checklist after each batch:

1. Grep for deprecated strings in src/components and user-facing src/lib strings.
2. Run tests and update only intentional string assertions.
3. Manual smoke in meeting panel + settings panel for changed surfaces.

---

## Decision Summary

Use this section after review.

- C1 Manual attendance records: Approve
- C2 Name matching: Approve
- C3 Entry/Exit: Approve
- C4 Attendance profile: Approve
- C5 Panel naming: Approve
- C6 Attendance record wording: Approve
- C7 Archive policy: Approve

Approved rows:

- P0-01 to P0-12
- P1-01 to P1-05
- P2-01 to P2-02

Rejected rows:

- None yet

Deferred rows:

- None yet
