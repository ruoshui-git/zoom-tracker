# UI Strings Inventory — Full App Audit

> Generated: 2026-04-01  
> Purpose: Review artifact for UI wording overhaul. Each entry has current text, proposed text, location, usage type, and risk flags.  
> **Review workflow**: Owner reviews proposed text per surface, approves or edits, then implementation proceeds per section.

---

## Terminology Glossary (Pending Approval)

| Concept                 | Current (mixed)                         | Proposed ZH         | Proposed EN        | Rationale                                                   |
| ----------------------- | --------------------------------------- | ------------------- | ------------------ | ----------------------------------------------------------- |
| Meeting webview         | 会议端 / Meeting panel                  | **会议端**          | Meeting panel      | Short, already used in some places                          |
| Main Client webview     | 设置端 / Config panel / Main Client     | **设置端**          | Settings panel     | User thinks of it as settings, not "config"                 |
| Attendance session      | 会议记录 / Attendance Session / session | **考勤记录**        | Attendance record  | "会议" conflicts with Zoom meeting; "session" too technical |
| Session archive         | 会议记录 / Session Archive              | **考勤存档**        | Attendance archive | Distinguish active from archived                            |
| Roster                  | 花名册                                  | **花名册** (keep)   | Roster             | Well understood                                             |
| Alias / Name matching   | 名称匹配 / 别名                         | **名称匹配**        | Name matching      | "别名" is developer jargon                                  |
| Meeting profile         | 会议配置                                | **会议配置** (keep) | Meeting profile    | Acceptable                                                  |
| Sync                    | 同步数据                                | **同步**            | Sync               | Short enough for chip/button                                |
| Feature gate / MVP gate | MVP 功能门控规则                        | ❌ Remove           | ❌ Remove          | Dev jargon, not user-facing                                 |

---

## Surface 1: Meeting Panel — Header Bar

**File**: `src/components/meeting/Meeting.svelte` (lines ~1175–1200)

### Connection Status (Short Chip + Tooltip)

| #   | Current ZH                               | Current EN                                                  | Proposed ZH                                                        | Proposed EN                                                                                 | Usage                        | Risk                    |
| --- | ---------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------- |
| M1  | 已连接                                   | Connected                                                   | **已连接设置端**                                                   | Connected to settings                                                                       | chip text (host)             | ⚠️ NO CONTEXT currently |
| M2  | 未连接                                   | Disconnected                                                | **未连接设置端**                                                   | Settings disconnected                                                                       | chip text (host)             | ⚠️ NO CONTEXT           |
| M3  | 已连接 (受限)                            | Connected (Limited)                                         | **已连接设置端 (受限)**                                            | Settings connected (limited)                                                                | chip text (non-host)         | ⚠️ NO CONTEXT           |
| M4  | 未连接 (受限)                            | Disconnected (Limited)                                      | **未连接设置端 (受限)**                                            | Settings disconnected (limited)                                                             | chip text (non-host)         | ⚠️ NO CONTEXT           |
| M5  | 权限受限：可同步配置，但无法进行考勤记录 | Limited mode: Can sync config but cannot capture attendance | **受限模式：可同步配置数据，但需要 Host/Co-Host 权限才能记录考勤** | Limited mode: Can sync config, but Host/Co-Host privileges are needed to capture attendance | tooltip (non-host)           | OK                      |
| M6  | (none for host)                          | (none)                                                      | **已与设置端建立连接，点击同步按钮可手动同步**                     | Connected to settings panel. Use the sync button to sync manually.                          | tooltip (host, connected)    | 🆕 ADD                  |
| M7  | (none for host)                          | (none)                                                      | **未连接设置端。请在设置端打开本应用以建立连接**                   | Not connected to settings panel. Open this app in the settings panel to connect.            | tooltip (host, disconnected) | 🆕 ADD                  |

### Session Control

| #   | Current ZH           | Current EN                          | Proposed ZH        | Proposed EN                | Usage                 | Risk    |
| --- | -------------------- | ----------------------------------- | ------------------ | -------------------------- | --------------------- | ------- |
| M8  | 停止考勤记录         | Stop Attendance Session             | **停止考勤**       | Stop attendance            | tooltip (stop button) | Shorten |
| M9  | 新的考勤记录已开始。 | New attendance session started.     | **考勤记录已开始** | Attendance record started. | toast                 | OK      |
| M10 | 启动考勤记录失败。   | Failed to start attendance session. | **启动失败：**     | Failed to start:           | toast                 | OK      |

---

## Surface 2: Meeting Panel — Stop Session Dialog

**File**: `src/components/meeting/StopSessionDialog.svelte`

| #   | Current ZH                                       | Current EN                                                          | Proposed ZH                        | Proposed EN                                        | Usage        | Risk                     |
| --- | ------------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------- | ------------ | ------------------------ |
| S1  | 停止当前考勤记录？                               | Stop Attendance Session?                                            | **停止考勤记录？**                 | Stop attendance record?                            | dialog title | Term harmonize           |
| S2  | 停止后，当前记录将被保存并自动同步到设置端。     | Your recording will be saved and synced to the settings panel.      | **记录将保存并自动同步到设置端**   | Record will be saved and synced to settings panel. | dialog body  | OK (already uses 设置端) |
| S3  | 您可以随时点击开始按钮重新开始记录新的会议记录。 | You can start a new recording anytime by clicking the start button. | **随时可点击开始按钮新建考勤记录** | You can start a new record anytime.                | dialog note  | Shorten                  |

---

## Surface 3: Meeting Panel — Session Stopped State

**File**: `src/components/meeting/SessionStoppedState.svelte`

| #   | Current ZH                       | Current EN                                                 | Proposed ZH                             | Proposed EN                              | Usage       | Risk                      |
| --- | -------------------------------- | ---------------------------------------------------------- | --------------------------------------- | ---------------------------------------- | ----------- | ------------------------- |
| SS1 | 考勤记录已停止                   | Attendance Session Stopped                                 | **考勤已停止**                          | Attendance stopped                       | heading     | Term                      |
| SS2 | 数据已保存并自动同步到设置面板。 | Your data has been saved and synced to the settings panel. | **数据已保存并同步到设置端**            | Data saved and synced to settings panel. | description | ⚠️ Uses 设置面板 → 设置端 |
| SS3 | 点击下方按钮开始新的考勤记录。   | Click below to start a new attendance session.             | **点击下方按钮开始新的考勤记录** (keep) | Click below to start a new record.       | description | OK                        |
| SS4 | 开始考勤                         | Start Attendance Session                                   | **开始考勤** (keep)                     | Start attendance                         | button      | OK                        |

---

## Surface 4: Meeting Panel — Attendance Live Tab

**File**: `src/components/meeting/tabs/AttendanceStatusSubview.svelte`

### Duplicate Name Warning

| #   | Current ZH                | Current EN              | Proposed ZH                                | Proposed EN                                                      | Usage                   | Risk                                  |
| --- | ------------------------- | ----------------------- | ------------------------------------------ | ---------------------------------------------------------------- | ----------------------- | ------------------------------------- |
| A1  | 重复姓名提醒：            | Duplicate name warning: | **⚠ 重复姓名：**                           | ⚠ Duplicate names:                                               | warning label           | Shorten                               |
| A2  | (none — just lists names) | (none)                  | **检测到同名参与者，考勤匹配可能不准确。** | Duplicate names detected. Attendance matching may be inaccurate. | 🆕 warning context line | ⚠️ MISSING — user doesn't know impact |

---

## Surface 5: Meeting Panel — Insufficient Privilege

**File**: `src/components/meeting/InsufficientPrivilege.svelte`

| #   | Current ZH                                                                                    | Current EN                                 | Proposed ZH                                                     | Proposed EN                                                               | Usage         | Risk                       |
| --- | --------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------- | ------------- | -------------------------- |
| IP1 | 需要 Host 或 Co-Host 权限才能使用此功能。获得权限后请刷新重试。权限更改时，此页面会自动刷新。 | Host or Co-Host privileges are required... | **此功能需要 Host 或 Co-Host 权限。获得权限后页面将自动刷新。** | Host or Co-Host privileges required. Page will auto-refresh when granted. | error/heading | Shorten, remove redundancy |

---

## Surface 6: Meeting Panel — Tabs

**File**: `src/components/meeting/Meeting.svelte` (lines ~69-80)

| #   | Current ZH | Current EN        | Proposed ZH  | Proposed EN | Usage | Risk                               |
| --- | ---------- | ----------------- | ------------ | ----------- | ----- | ---------------------------------- |
| T1  | 自动考勤   | Auto Attendance   | keep         | keep        | tab   | OK                                 |
| T2  | 手动考勤   | Manual Attendance | keep         | keep        | tab   | OK                                 |
| T3  | 事件日志   | Event Logs        | **进出记录** | Entry/Exit  | tab   | ⚠️ "事件日志" sounds too technical |
| T4  | 举手跟踪   | Raise Hand        | keep         | keep        | tab   | OK                                 |

---

## Surface 7: Meeting Panel — Entry/Exit Log Tab

**File**: `src/components/meeting/tabs/EntryExitLogTab.svelte`

| #   | Current ZH                                   | Current EN                                   | Proposed ZH | Proposed EN | Usage           | Risk |
| --- | -------------------------------------------- | -------------------------------------------- | ----------- | ----------- | --------------- | ---- |
| EE1 | 进出记录                                     | Entry/Exit Logs                              | keep        | keep        | section heading | OK   |
| EE2 | 查看参与者进入、离开和等候室事件。           | Review join, leave, and waiting room events. | keep        | keep        | description     | OK   |
| EE3 | 搜索姓名或拼音...                            | Search by name or pinyin...                  | keep        | keep        | placeholder     | OK   |
| EE4 | 改名记录                                     | Name Change Logs                             | keep        | keep        | section heading | OK   |
| EE5 | 单独记录同一参与者在会议中的 Zoom 名称变化。 | Track Zoom name changes separately...        | keep        | keep        | description     | OK   |

---

## Surface 8: Settings Panel (Main Client) — Header & Navigation

**File**: `src/components/mainClient/Client.svelte`

### Connection Status

| #   | Current ZH                                   | Current EN                                                       | Proposed ZH                                              | Proposed EN                                                                         | Usage     | Risk             |
| --- | -------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------- | ---------------- |
| C1  | 已连接                                       | Connected                                                        | **已连接会议端**                                         | Meeting connected                                                                   | chip text | ⚠️ NO CONTEXT    |
| C2  | 未连接                                       | Disconnected                                                     | **未连接会议端**                                         | Meeting disconnected                                                                | chip text | ⚠️ NO CONTEXT    |
| C3  | 已连接到会议端。可以同步配置和会议数据。     | Connected to Meeting panel. Config and session data can sync.    | **已连接会议端。可通过同步按钮手动同步配置和考勤数据。** | Connected to Meeting panel. Use the sync button to sync config and attendance data. | tooltip   | OK (minor tweak) |
| C4  | 未连接到会议端。请在 Zoom 会议中打开本应用。 | Not connected to Meeting panel. Open this app in a Zoom meeting. | **未连接会议端。请在 Zoom 会议中打开本应用以建立连接。** | Not connected. Open this app inside a Zoom meeting to connect.                      | tooltip   | OK (minor tweak) |

### Navigation Labels

| #   | Current ZH    | Current EN              | Proposed ZH | Proposed EN | Usage     | Risk |
| --- | ------------- | ----------------------- | ----------- | ----------- | --------- | ---- |
| C5  | Zoom 考勤追踪 | Zoom Attendance Tracker | keep        | keep        | app title | OK   |

---

## Surface 9: Settings Panel — Settings Page

**File**: `src/components/mainClient/ClientSettingsPage.svelte`

| #   | Current ZH                                                      | Current EN                                                                  | Proposed ZH                                            | Proposed EN                                                                           | Usage         | Risk                             |
| --- | --------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------- | -------------------------------- |
| CS1 | 会议记录                                                        | Session Archive                                                             | **考勤记录**                                           | Attendance Records                                                                    | sidebar label | Term harmonize                   |
| CS2 | 归档策略                                                        | Archive Policy                                                              | keep                                                   | keep                                                                                  | sidebar label | OK                               |
| CS3 | 同步复核项                                                      | Review Queue                                                                | keep                                                   | keep                                                                                  | sidebar label | OK                               |
| CS4 | 已处理别名请求                                                  | Processed Alias Requests                                                    | keep                                                   | keep                                                                                  | sidebar label | OK                               |
| CS5 | 保存的会议归档，包括参与者、事件和手动快照。                    | Saved meeting archives...                                                   | **已保存的考勤记录，包括参与者、进出事件和手动快照。** | Saved attendance records, including participants, events, and manual snapshots.       | description   | Term                             |
| CS6 | 等待 Main Client 处理的别名复核项目。                           | Alias review items still waiting for Main Client review.                    | **等待处理的名称匹配复核项。**                         | Name matching review items pending processing.                                        | description   | ⚠️ "Main Client" exposed to user |
| CS7 | 已经处理过的别名请求记录，用来避免重复应用。                    | Records of handled alias requests so the same request is not applied twice. | **已处理的名称匹配请求记录。**                         | Processed name matching requests.                                                     | description   | Shorten                          |
| CS8 | Meeting Client 当前仍有正在进行的会议，结束后才能恢复完整备份。 | A live Meeting Client session is still active...                            | **会议端当前仍在记录考勤，请结束后再恢复备份。**       | Meeting panel is still capturing attendance. End the session before restoring backup. | error         | ⚠️ "Meeting Client" exposed      |

---

## Surface 10: Settings Panel — Meeting Profile Editor

**File**: `src/components/mainClient/MeetingProfileWorkspace.svelte`

### Feature Gate Jargon (HIGH PRIORITY)

| #   | Current ZH                                    | Current EN                                                         | Proposed ZH                                    | Proposed EN                                                                  | Usage            | Risk                |
| --- | --------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------- | ---------------- | ------------------- |
| P1  | 等字段会按当前 MVP 功能门控规则清洗后再保存。 | ...sanitized using the current MVP feature-gate rules before save. | **等字段在当前版本暂未启用，保存时将被忽略。** | ...fields are not yet available in this version and will be ignored on save. | import rule note | ⚠️ DEV JARGON in UI |

### Placeholders (Need Context Not Examples)

| #   | Field              | Current Placeholder             | Proposed Placeholder ZH           | Proposed Placeholder EN             | Risk                                      |
| --- | ------------------ | ------------------------------- | --------------------------------- | ----------------------------------- | ----------------------------------------- |
| P2  | Profile Name       | 员工会议                        | **例：员工会议**                  | e.g., Staff Meeting                 | ⚠️ Looks like actual value                |
| P3  | Description        | 仅统计员工出席...               | **例：仅统计此分组成员**          | e.g., Count this group only         | ⚠️ Too long                               |
| P4  | Included Subgroups | 员工-_\n分组-_-第二班           | **例：部门-_（支持通配符 _）**    | e.g., Dept-\* (wildcards supported) | ⚠️ No context on format                   |
| P5  | Late Threshold     | 10                              | **例：10**                        | e.g., 10                            | ⚠️ Bare number, label already says (分钟) |
| P6  | Return Window      | 8                               | **例：8**                         | e.g., 8                             | ⚠️ Same                                   |
| P7  | Meeting IDs        | 7492058316                      | **例：1234567890**                | e.g., 1234567890                    | ⚠️ Looks like real ID                     |
| P8  | Topic Keywords     | 员工, 全体                      | **例：全体会议, 周会**            | e.g., All Hands, Weekly             | OK                                        |
| P9  | Group Sort Order   | 员工-行政\n员工-教师\n员工-后勤 | keep (has context from help text) | keep                                | OK                                        |

---

## Surface 11: Settings Panel — Session Record Detail

**File**: `src/components/mainClient/recordDetail/SessionRecordDetail.svelte`

### Roster Mode Button (Missing Tooltip)

| #   | Current ZH                            | Current EN        | Proposed ZH                                   | Proposed EN                              | Usage               | Risk                      |
| --- | ------------------------------------- | ----------------- | --------------------------------------------- | ---------------------------------------- | ------------------- | ------------------------- |
| D1  | 花名册模式 (disabled, no explanation) | Roster (disabled) | Add tooltip: **无可用花名册，请先导入花名册** | No roster loaded. Import a roster first. | tooltip on disabled | ⚠️ NO CONTEXT on disabled |

### Section Labels

| #   | Current ZH           | Current EN                           | Proposed ZH         | Proposed EN                | Usage          | Risk                                  |
| --- | -------------------- | ------------------------------------ | ------------------- | -------------------------- | -------------- | ------------------------------------- |
| D2  | 会议信息             | Meeting Metadata                     | **会议信息** (keep) | Meeting info               | section header | "Metadata" too technical in EN        |
| D3  | 使用 Profile         | Profile Used                         | **使用的配置**      | Profile used               | label          | ⚠️ English "Profile" mixed in Chinese |
| D4  | 删除会议记录         | Delete Meeting Record                | **删除考勤记录**    | Delete attendance record   | dialog title   | Term                                  |
| D5  | 已成功删除会议记录。 | Meeting record deleted successfully. | **考勤记录已删除**  | Attendance record deleted. | toast          | Term                                  |
| D6  | 会议记录详情标签页   | Meeting record detail tabs           | **考勤记录详情**    | Attendance record details  | aria-label     | Term                                  |

---

## Surface 12: Sync Button (Shared Component)

**File**: `src/components/common/SyncButton.svelte`

| #   | Current ZH       | Current EN                     | Proposed ZH                 | Proposed EN                 | Usage                | Risk                  |
| --- | ---------------- | ------------------------------ | --------------------------- | --------------------------- | -------------------- | --------------------- |
| SB1 | 同步数据         | Sync Data                      | **同步**                    | Sync                        | button label/tooltip | Shorten (icon button) |
| SB2 | 未连接，无法同步 | Not connected. Unable to sync. | **未连接，无法同步** (keep) | Not connected. Cannot sync. | error state label    | OK                    |
| SB3 | 同步失败，请重试 | Sync failed. Try again.        | keep                        | keep                        | error state label    | OK                    |

---

## Surface 13: Download Center (Export Tray)

**File**: `src/components/common/ExportTray.svelte`

| #   | Current ZH           | Current EN                             | Proposed ZH              | Proposed EN                               | Usage | Risk |
| --- | -------------------- | -------------------------------------- | ------------------------ | ----------------------------------------- | ----- | ---- |
| ET1 | 会议记录文件准备失败 | Meeting record file preparation failed | **考勤记录文件准备失败** | Attendance record file preparation failed | error | Term |

---

## Surface 14: Import Preview

**File**: `src/components/common/ImportPreviewSummary.svelte`

All labels OK (新增/更新/删除/拒绝/预警/可导入). No changes needed.

---

## Cross-Cutting Issues

### Issue A: "Meeting Client" / "Main Client" in user text

| Location                        | Current          | Proposed |
| ------------------------------- | ---------------- | -------- |
| ClientSettingsPage descriptions | "Main Client"    | 设置端   |
| ClientSettingsPage error        | "Meeting Client" | 会议端   |

### Issue B: Inconsistent "考勤记录" vs "会议记录"

Found ~30 instances of "会议记录" that should be "考勤记录" in user-facing text.
Key files: SessionRecordDetail.svelte, ClientSettingsPage.svelte, ExportTray.svelte, repository.ts export labels.

### Issue C: Missing tooltips on disabled controls

| Control                        | File                         | Fix         |
| ------------------------------ | ---------------------------- | ----------- |
| Roster mode button (disabled)  | SessionRecordDetail.svelte   | Add tooltip |
| Roster mode toggle (no roster) | Meeting.svelte mode switcher | Add tooltip |

### Issue D: Placeholder styling

Profile editor placeholders look like real values. Consider:

- Prefixing with "例：" / "e.g.,"
- Or using lighter placeholder color (CSS `::placeholder` opacity)

---

## Summary: Priority Order for Implementation

1. **🔴 Connection status context** (M1–M7, C1–C4) — users confused now
2. **🔴 Feature gate jargon removal** (P1) — dev term in UI
3. **🔴 Duplicate name warning context** (A1–A2) — missing accuracy caveat
4. **🟠 Disabled roster mode tooltip** (D1) — no explanation for disabled
5. **🟠 Profile placeholders** (P2–P8) — misleading placeholders
6. **🟠 Panel naming standardization** — "Meeting Client"/"Main Client" → 会议端/设置端
7. **🟡 Session terminology** — 会议记录 → 考勤记录 sweep
8. **🟡 Minor wording improvements** — shortening, consistency
