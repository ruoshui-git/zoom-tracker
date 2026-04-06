# UI Strings Inventory — Detailed Per-String Reference

> Updated: 2026-04-01
> Scope: Every user-facing string in `src/`, grouped by component

---

## Meeting Panel — Meeting.svelte

| ZH                                                               | EN                                                                                                   | Context                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------- |
| 自动考勤                                                         | Auto Attendance                                                                                      | Tab label                    |
| 手动考勤                                                         | Manual Attendance                                                                                    | Tab label                    |
| 进出记录                                                         | Entry/Exit                                                                                           | Tab label                    |
| 举手跟踪                                                         | Raise Hand                                                                                           | Tab label                    |
| 紧凑                                                             | Compact                                                                                              | Scale option                 |
| 中等                                                             | Medium                                                                                               | Scale option                 |
| 大号                                                             | Large                                                                                                | Scale option                 |
| 超大                                                             | Extra Large                                                                                          | Scale option                 |
| 特大                                                             | Maximum                                                                                              | Scale option                 |
| 切换窗口大小失败                                                 | Failed to toggle window size                                                                         | Toast error                  |
| 切换窗口模式失败                                                 | Failed to toggle window mode                                                                         | Toast error                  |
| 已同步                                                           | Synced                                                                                               | Toast success                |
| 同步失败，请检查会议端连接                                       | Sync failed. Check Meeting panel connection.                                                         | Toast error                  |
| 同步失败，请重试                                                 | Sync failed. Try again.                                                                              | Toast error                  |
| 考勤记录已开始。                                                 | Attendance record started.                                                                           | Toast success                |
| 已连接设置端                                                     | Connected to Settings                                                                                | Connection chip              |
| 未连接设置端                                                     | Not connected to Settings                                                                            | Connection chip              |
| 已连接设置端 (受限)                                              | Connected to Settings (Limited)                                                                      | Connection chip (non-host)   |
| 未连接设置端 (受限)                                              | Not connected to Settings (Limited)                                                                  | Connection chip (non-host)   |
| 已与设置端建立连接。可通过"同步数据"按钮手动同步配置和考勤数据。 | Connected to Settings panel. Use the "Sync Data" button to manually sync config and attendance data. | Tooltip (host, connected)    |
| 未连接设置端。请在 Zoom 设置端打开本应用以建立连接。             | Not connected to Settings panel. Open this app in Zoom Main Client to connect.                       | Tooltip (host, disconnected) |
| 同步数据                                                         | Sync Data                                                                                            | Button                       |

---

## Meeting Panel — StopSessionDialog.svelte

| ZH                                           | EN                                                                  | Context        |
| -------------------------------------------- | ------------------------------------------------------------------- | -------------- |
| 停止当前考勤记录？                           | Stop Attendance Session?                                            | Dialog title   |
| 停止后，当前记录将被保存并自动同步到设置端。 | Your recording will be saved and synced to the settings panel.      | Dialog message |
| 时长                                         | Duration                                                            | Summary label  |
| 分钟                                         | min                                                                 | Duration unit  |
| 进出记录                                     | Entry/Exit Events                                                   | Summary stat   |
| 参与者                                       | Participants                                                        | Summary stat   |
| 随时可点击开始按钮新建考勤记录。             | You can start a new recording anytime by clicking the start button. | Dialog note    |
| 取消                                         | Cancel                                                              | Button         |
| 停止中…                                      | Stopping...                                                         | Button busy    |
| 停止                                         | Stop                                                                | Button         |

---

## Meeting Panel — SessionStoppedState.svelte

| ZH                             | EN                                       | Context     |
| ------------------------------ | ---------------------------------------- | ----------- |
| 考勤已停止                     | Attendance Stopped                       | Title       |
| 数据已保存并同步到设置端。     | Data saved and synced to settings panel. | Message     |
| 点击下方按钮开始新的考勤记录。 | Click below to start a new record.       | Message     |
| 启动中…                        | Starting...                              | Button busy |
| 开始考勤                       | Start Attendance                         | Button      |

---

## Meeting Panel — InsufficientPrivilege.svelte

| ZH                                                          | EN                                                                        | Context |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- | ------- |
| 此功能需要 Host 或 Co-Host 权限。获得权限后页面将自动刷新。 | Host or Co-Host privileges required. Page will auto-refresh when granted. | Message |

---

## Meeting Panel — AttendanceLiveTab.svelte

| ZH                             | EN                                        | Context                    |
| ------------------------------ | ----------------------------------------- | -------------------------- |
| 自动考勤子导航                 | Auto attendance sub navigation            | Aria label                 |
| 状态                           | Status                                    | Subnav button              |
| 昵称匹配                       | Name Matching                             | Subnav button (with count) |
| 改名记录                       | Name Changes                              | Subnav button (with count) |
| 设置与信息                     | Settings & Info                           | Subnav button              |
| 当前还没有正在进行的考勤记录。 | There is no active attendance record yet. | Empty state                |

---

## Meeting Panel — AttendanceStatusSubview.svelte

| ZH                                         | EN                                                                          | Context                   |
| ------------------------------------------ | --------------------------------------------------------------------------- | ------------------------- |
| 范围筛选                                   | Roster Scope                                                                | ChipFilter section        |
| 应到成员                                   | Expected Roster                                                             | Filter chip               |
| 范围外成员                                 | Unexpected Roster                                                           | Filter chip               |
| 分组筛选                                   | Groups                                                                      | ChipFilter section        |
| ⚠ 检测到重复名称，以下考勤结果可能不准确。 | ⚠ Duplicate names detected. The attendance results below may be inaccurate. | Warning (when duplicates) |

---

## Meeting Panel — EntryExitLogTab.svelte

| ZH                                 | EN                                           | Context            |
| ---------------------------------- | -------------------------------------------- | ------------------ |
| 进出记录                           | Entry/Exit Logs                              | Section title      |
| 条记录                             | records                                      | Count badge        |
| 查看参与者进入、离开和等候室事件。 | Review join, leave, and waiting room events. | Description        |
| 筛选与搜索                         | Filters & Search                             | Filter toggle      |
| 清除筛选                           | Clear Filters                                | Tooltip/aria-label |
| 搜索姓名或拼音...                  | Search by name or pinyin...                  | Placeholder        |
| 事件类型                           | Event Type                                   | ChipFilter title   |
| 时间                               | Time                                         | Table header       |
| 姓名                               | Name                                         | Table header       |
| 事件类型                           | Event Type                                   | Table header       |
| 没有符合筛选条件的事件。           | No matching events.                          | Empty (filtered)   |
| 暂无事件记录。                     | No events recorded yet.                      | Empty (no data)    |
| 当前还没有正在进行的考勤记录。     | There is no active attendance record yet.    | Empty (no session) |

---

## Meeting Panel — ManualAttendanceTab.svelte

| ZH                             | EN                                            | Context            |
| ------------------------------ | --------------------------------------------- | ------------------ |
| 用于捕捉和回看手动考勤记录。   | Capture and review manual attendance records. | Panel copy         |
| 全部展开                       | Expand All                                    | Button             |
| 全部折叠                       | Collapse All                                  | Button             |
| 捕捉当前名单                   | Capture Attendance                            | Button             |
| 暂无手动考勤记录。             | No manual attendance records yet.             | Empty state        |
| 当前还没有正在进行的考勤记录。 | There is no active attendance record yet.     | Empty (no session) |

---

## Meeting Panel — NameChangeLogSubview.svelte

| ZH                                   | EN                                         | Context            |
| ------------------------------------ | ------------------------------------------ | ------------------ |
| 改名记录                             | Name Changes                               | Title              |
| 条记录                               | records                                    | Badge              |
| 记录参与者在会议中的 Zoom 名称变化。 | Track nickname changes during the meeting. | Description        |
| 筛选与搜索                           | Filters & Search                           | Filter toggle      |
| 搜索旧名、新名或拼音...              | Search old/new name or pinyin...           | Placeholder        |
| 时间                                 | Time                                       | Table header       |
| 旧名称                               | Previous Name                              | Table header       |
| 新名称                               | New Name                                   | Table header       |
| 没有符合筛选条件的改名记录。         | No matching rename events.                 | Empty (filtered)   |
| 暂无改名记录。                       | No rename events recorded yet.             | Empty (no data)    |
| 当前还没有正在进行的考勤记录。       | There is no active attendance record yet.  | Empty (no session) |

---

## Meeting Panel — OperationsTab.svelte

| ZH                                                         | EN                                                                                                  | Context            |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------ |
| 操作面板                                                   | Operations                                                                                          | Section title      |
| 快捷操作、考勤配置切换和特殊参与者处理。                   | Quick actions, profile switching, and special participant handling.                                 | Description        |
| 快捷操作                                                   | Quick Actions                                                                                       | Card header        |
| 刷新当前名单                                               | Refresh Current Roster                                                                              | Button             |
| 考勤配置：                                                 | Attendance Profile:                                                                                 | Label              |
| 默认配置                                                   | Default Profile                                                                                     | Option             |
| 当前选择：                                                 | Current selection:                                                                                  | Text               |
| 操作提醒                                                   | Operator Alerts                                                                                     | Subpanel header    |
| 条                                                         | items                                                                                               | Count suffix       |
| 当前还没有正在进行的会议，暂时无法使用操作面板。           | There is no active meeting yet, so the operations panel is not available.                           | Alert              |
| 当前考勤记录已标记待下载，结束后请尽快下载 JSON/CSV 记录。 | This attendance record is marked for download. Download the JSON/CSV record soon after the meeting. | Alert              |
| 当前未加载花名册，会议会保持在通用模式下运行。             | No roster is loaded, so the meeting will stay in generic mode.                                      | Alert              |
| 当前仍有 {count} 条未匹配记录，建议尽快处理。              | {count} unmatched record(s) still need attention.                                                   | Alert (dynamic)    |
| 当前有 {count} 位应到未到。                                | {count} expected attendee(s) are still absent.                                                      | Alert (dynamic)    |
| 当前检测到 {count} 位离开/早退。                           | {count} attendee(s) have left early or are away.                                                    | Alert (dynamic)    |
| 当前没有额外提醒，可以继续观察实时状态。                   | There are no extra alerts right now. You can continue monitoring the live state.                    | No alerts          |
| 当前还没有正在进行的考勤记录。                             | There is no active attendance record yet.                                                           | Empty (no session) |

---

## Meeting Panel — RaiseHandTab.svelte

| ZH                             | EN                                        | Context     |
| ------------------------------ | ----------------------------------------- | ----------- |
| 当前还没有正在进行的考勤记录。 | There is no active attendance record yet. | Empty state |

---

## Meeting Panel — RaiseHandPanel.svelte

| ZH                                                                                        | EN                                                                                                                                                 | Context          |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 查看当前举手、举手事件和捕捉记录。因 Zoom Apps SDK 限制，无法记录本软件打开前的举手情况。 | Monitor active hands, raise hand events, and captured records. Due to Zoom Apps SDK limits, hands raised before the app opened cannot be recorded. | Description      |
| 捕捉举手记录                                                                              | Capture Raise Hand Records                                                                                                                         | Button           |
| 当前举手                                                                                  | Current Hand Raises                                                                                                                                | Section          |
| 人                                                                                        | people                                                                                                                                             | Badge            |
| 时间                                                                                      | Time                                                                                                                                               | Table header     |
| 姓名                                                                                      | Name                                                                                                                                               | Table header     |
| 当前没有人举手。                                                                          | No one has raised their hand.                                                                                                                      | Empty            |
| 举手事件                                                                                  | Raise Hand Events                                                                                                                                  | Section          |
| 条记录                                                                                    | records                                                                                                                                            | Badge            |
| 搜索姓名/拼音...                                                                          | Search by name/pinyin...                                                                                                                           | Placeholder      |
| 清除                                                                                      | Clear                                                                                                                                              | Button           |
| 状态                                                                                      | Status                                                                                                                                             | Table header     |
| 举手                                                                                      | Raised                                                                                                                                             | Badge            |
| 放下                                                                                      | Lowered                                                                                                                                            | Badge            |
| 暂无举手事件。                                                                            | No raise hand events yet.                                                                                                                          | Empty            |
| 没有符合搜索条件的记录。                                                                  | No records matching your search.                                                                                                                   | Empty (filtered) |
| 举手记录                                                                                  | Raise Hand Records                                                                                                                                 | Section          |
| 次                                                                                        | captures                                                                                                                                           | Badge            |
| 人举手                                                                                    | people raised hands                                                                                                                                | Count            |
| 尚未捕捉举手记录。                                                                        | No raise hand records captured yet.                                                                                                                | Empty            |

---

## Meeting Panel — SpecialParticipantsPanel.svelte

| ZH                                                                                                                          | EN                                                                                                                                                                                 | Context |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 特殊参与者管理                                                                                                              | Special Participants Management                                                                                                                                                    | Header  |
| 特殊参与者列表                                                                                                              | Special Participants List                                                                                                                                                          | Section |
| 在场                                                                                                                        | Present                                                                                                                                                                            | Badge   |
| 缺席                                                                                                                        | Absent                                                                                                                                                                             | Badge   |
| 当前考勤配置中没有设置特殊参与者。                                                                                          | No special participants configured in current profile.                                                                                                                             | Empty   |
| 批量操作                                                                                                                    | Bulk Actions                                                                                                                                                                       | Section |
| 以下操作将影响所有普通参与者（不包括特殊参与者和黑名单人员）。操作者本人不受影响，主持人/联合主持人可能在某些操作中被排除。 | These actions affect all regular participants (excluding special participants and blacklisted users). The operator is excluded. Host/Co-Host may be excluded from certain actions. | Note    |
| 静音所有人                                                                                                                  | Mute All                                                                                                                                                                           | Button  |
| 请求视频                                                                                                                    | Request Video                                                                                                                                                                      | Button  |
| 黑名单管理                                                                                                                  | Blacklist Management                                                                                                                                                               | Section |
| 黑名单人员将被自动移入等候室。以下显示当前在会场的黑名单人员。                                                              | Blacklisted users will be automatically moved to the waiting room. Below shows blacklisted participants currently in the meeting.                                                  | Note    |
| 当前没有黑名单人员在会场。                                                                                                  | No blacklisted participants currently in the meeting.                                                                                                                              | Empty   |
| 将黑名单移入等候室                                                                                                          | Move Blacklist to Waiting Room                                                                                                                                                     | Button  |
| 移除黑名单                                                                                                                  | Remove Blacklist from Meeting                                                                                                                                                      | Button  |
| 当前考勤配置中没有设置黑名单。                                                                                              | No blacklist configured in current profile.                                                                                                                                        | Empty   |

---

## Meeting Panel — AttendanceSettingsInfoSubview.svelte

| ZH                                                         | EN                                                                                    | Context          |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------- |
| 考勤记录号                                                 | Record ID                                                                             | Info label       |
| 开始时间                                                   | Started                                                                               | Info label       |
| 当前模式                                                   | Current Mode                                                                          | Info label       |
| 考勤配置                                                   | Attendance Profile                                                                    | Info label       |
| 已删除                                                     | Deleted                                                                               | Orphaned profile |
| （使用已保存的设置）                                       | (using saved settings)                                                                | Orphaned note    |
| 恢复默认配置                                               | Restore Default                                                                       | Button           |
| 包含分组                                                   | Included Groups                                                                       | Info label       |
| 全部                                                       | All                                                                                   | Default          |
| 迟到判定                                                   | Late Threshold                                                                        | Info label       |
| 分钟                                                       | min                                                                                   | Unit             |
| 返回判定                                                   | Return Window                                                                         | Info label       |
| 自动考勤设置                                               | Auto Attendance Settings                                                              | Section title    |
| 切换配置时，会同时更新迟到和返回设置。                     | Changing the profile also updates the late and return settings.                       | Help text        |
| 迟到判定                                                   | Late Rule                                                                             | Field label      |
| 在 {0} 之后到会，将记为迟到（从会议开始后 {1} 分钟算起）。 | Arriving after {0} will count as late ({1} minutes after the meeting starts).         | Help text        |
| 返回判定                                                   | Return Rule                                                                           | Field label      |
| 离开会议 {0} 分钟或更久后再回来，会显示为"返回"。          | Leaving for {0} minutes or longer and then coming back will show a "Returned" status. | Help text        |
| 清除                                                       | Reset                                                                                 | Button           |
| 应用设置                                                   | Apply                                                                                 | Button           |
| 设置已应用                                                 | Settings applied                                                                      | Toast            |
| 保存失败：                                                 | Save failed:                                                                          | Toast error      |
| 切换模式失败：                                             | Failed to switch mode:                                                                | Toast error      |
| 已切换到默认配置                                           | Switched to default profile                                                           | Toast info       |
| 恢复默认配置失败：                                         | Failed to restore default profile:                                                    | Toast error      |

---

## Meeting Panel — meeting-runtime.ts

| ZH                                               | EN                                                           | Context         |
| ------------------------------------------------ | ------------------------------------------------------------ | --------------- |
| 当前还没有正在进行的考勤记录。                   | No active attendance record found.                           | Error (×2)      |
| 考勤记录已停止。                                 | Attendance record is not active.                             | Error           |
| 未命名用户                                       | Unnamed User                                                 | Default name    |
| 已刷新当前名单，共 {count} 人。                  | Roster refreshed with {count} participants.                  | Toast           |
| 已记录手动考勤名单：{timestamp}，共 {count} 人。 | Manual snapshot recorded: {timestamp}, {count} participants. | Toast           |
| 当前尚未导入花名册，不能切换到花名册模式。       | Roster not loaded yet, cannot switch to roster mode.         | Error           |
| 已切换到花名册模式。                             | Switched to roster mode.                                     | Toast           |
| 已切换到通用模式。                               | Switched to generic mode.                                    | Toast           |
| 已更新考勤配置。                                 | Attendance profile updated.                                  | Toast           |
| 已清除考勤配置。                                 | Attendance profile cleared.                                  | Toast           |
| 已捕捉举手记录。                                 | Raise hand records captured.                                 | Toast           |
| MVP 版本暂不提供该功能。                         | This feature is hidden in the MVP build.                     | Toast info (×4) |
| 已静音所有普通参与者。                           | Muted all regular participants.                              | Toast           |
| 已请求所有普通参与者开启视频。                   | Requested video from all regular participants.               | Toast           |
| 已将黑名单人员移入等候室。                       | Blacklisted participants moved to waiting room.              | Toast           |
| 当前没有可处理的黑名单人员。                     | No blacklisted participants to process.                      | Toast info (×2) |
| 已将黑名单人员移除会议。                         | Blacklisted participants removed from meeting.               | Toast           |

---

## Settings Panel — Client.svelte

| ZH                                                   | EN                                                                                  | Context         |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------- |
| Zoom 考勤追踪                                        | Zoom Attendance Tracker                                                             | App title       |
| 下载中心                                             | Download Center                                                                     | Export tray     |
| 收起下载中心                                         | Collapse download center                                                            | Tooltip         |
| 展开下载中心                                         | Expand download center                                                              | Tooltip         |
| 已连接会议端。可通过同步按钮手动同步配置和考勤数据。 | Connected to Meeting panel. Use the sync button to sync config and attendance data. | Tooltip         |
| 未连接会议端。请在 Zoom 会议中打开本应用以建立连接。 | Not connected to Meeting panel. Open this app inside a Zoom meeting to connect.     | Tooltip         |
| 已连接会议端                                         | Meeting connected                                                                   | Connection chip |
| 未连接会议端                                         | Meeting disconnected                                                                | Connection chip |
| 切换语言                                             | Switch language                                                                     | Aria-label      |

---

## Settings Panel — ClientHomePage.svelte

| ZH                                                       | EN                                                                                             | Context    |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------- |
| 主页                                                     | Home                                                                                           | Title      |
| 考勤记录、配置和其他设置。                               | Attendance records, configuration, and settings.                                               | Subtitle   |
| 考勤记录                                                 | Attendance Records                                                                             | Card       |
| 查看全部考勤记录，并打开记录详情。                       | Review all records and open record details.                                                    | Card desc  |
| 总记录数                                                 | Total records                                                                                  | Card meta  |
| 打开                                                     | Open                                                                                           | Link       |
| 考勤配置                                                 | Attendance Configuration                                                                       | Card       |
| 管理花名册、考勤配置和昵称匹配，不改变现有导入导出流程。 | Manage roster, attendance profiles, and name matching without changing the existing workflows. | Card desc  |
| 花名册                                                   | Roster                                                                                         | Meta       |
| 考勤配置                                                 | Profiles                                                                                       | Meta       |
| 名称匹配                                                 | Matching                                                                                       | Meta       |
| 其他设置                                                 | Other Settings                                                                                 | Card       |
| 导出、恢复完整应用备份，以及更多设置。                   | Export or restore full app backups and more settings.                                          | Card desc  |
| 设计系统                                                 | Design System                                                                                  | Card       |
| Haven 设计系统参考 — 沉稳权威风格的交互演示。            | Haven Design System reference — interactive demo of the Calm Authority style.                  | Card desc  |
| 查看                                                     | View                                                                                           | Link       |
| 同步复核待处理                                           | Sync Review Pending                                                                            | Alert      |
| 当前会议                                                 | Active Meeting                                                                                 | Strip      |
| 未命名会议                                               | Untitled Meeting                                                                               | Default    |
| 会议编号：                                               | Meeting ID:                                                                                    | Label      |
| 考勤模式：                                               | Attendance Mode:                                                                               | Label      |
| 花名册模式                                               | Roster Mode                                                                                    | Mode label |
| 通用模式                                                 | Generic Mode                                                                                   | Mode label |
| 开始于：                                                 | Started:                                                                                       | Label      |

---

## Settings Panel — ClientSettingsPage.svelte

| ZH                                                                                                 | EN                                                                                                                                                      | Context                    |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 其他设置                                                                                           | Other Settings                                                                                                                                          | Page title                 |
| 管理完整应用备份，并为后续设置项预留空间。                                                         | Manage full app backups and leave room for future settings.                                                                                             | Summary                    |
| 完整数据备份                                                                                       | Full Data Backup                                                                                                                                        | Card header                |
| 导出包含考勤记录、花名册、名称匹配、考勤配置和应用元数据的 JSON 备份。                             | Export a JSON backup containing attendance records, roster, name matching, attendance profiles, and app metadata.                                       | Description                |
| 导出完整备份                                                                                       | Export Full Backup                                                                                                                                      | Button                     |
| 恢复完整备份                                                                                       | Restore Full Backup                                                                                                                                     | Card header / Panel title  |
| 恢复时会先清空当前本地数据库，再导入备份内容，请务必确认文件来源正确。                             | Restore clears the current local database first, then imports the backup, so confirm the file source carefully.                                         | Description                |
| 会议端当前正在记录考勤，无法恢复数据。请先结束考勤。                                               | Meeting panel is still capturing attendance. End the session before restoring data.                                                                     | Tooltip                    |
| 打开恢复面板                                                                                       | Open Restore Panel                                                                                                                                      | Button                     |
| 导出语言                                                                                           | Export Language                                                                                                                                         | Card header                |
| 选择导出 CSV 文件时使用的语言。导入时会自动识别中英文表头。                                        | Select the language for CSV exports. Imports automatically detect both Chinese and English headers.                                                     | Description                |
| 会议界面字号                                                                                       | Meeting UI Size                                                                                                                                         | Card header                |
| 设置 Meeting 界面的默认显示大小。会议中也可随时通过标题栏切换。                                    | Set the default display size for the Meeting panel. You can also change it on the fly during a meeting.                                                 | Description                |
| 当前：                                                                                             | Current:                                                                                                                                                | Label                      |
| 会议筛选器默认                                                                                     | Meeting Filter Defaults                                                                                                                                 | Card header                |
| 在会议界面中，控制筛选容器（范围筛选、分组筛选等）是否默认处于展开状态。                           | In the Meeting panel, control whether filter containers (Roster Scope, Groups, etc.) are expanded by default.                                           | Description                |
| 筛选器默认打开                                                                                     | Filters start open                                                                                                                                      | Toggle label               |
| 示例数据                                                                                           | Example Data                                                                                                                                            | Card header                |
| 追加一套可立即体验的示例花名册、名称匹配和考勤配置。若与现有配置冲突，系统会停止写入并保留原数据。 | Append a ready-to-use sample roster, name matching, and attendance profiles. If any conflicts are found, the app aborts without changing existing data. | Description                |
| 导入示例数据                                                                                       | Load Example Data                                                                                                                                       | Button                     |
| 清空本地数据                                                                                       | Clear Local Data                                                                                                                                        | Card header / Dialog title |
| 删除当前设备上的考勤记录、花名册、名称匹配、考勤配置和同步状态，并恢复为全新空白状态。             | Delete attendance records, roster, name matching, attendance profiles, and sync state on this device, then reset the app to a blank-slate state.        | Description                |
| 会议端当前正在记录考勤，无法清空数据。请先结束考勤。                                               | Meeting panel is still capturing attendance. End the session before clearing data.                                                                      | Tooltip                    |
| 清空并重置                                                                                         | Clear and Reset                                                                                                                                         | Button                     |
| 确认清空                                                                                           | Clear Data                                                                                                                                              | Confirm button             |
| 确定要清空当前设备上的所有本地数据吗？…此操作无法撤销。                                            | Are you sure you want to clear all local data on this device?…This cannot be undone.                                                                    | Confirm message            |
| 恢复完整备份是一次全量替换操作。…                                                                  | Full backup restore is a full replacement.…                                                                                                             | Import panel intro         |
| 选择完整备份 JSON                                                                                  | Choose Full Backup JSON                                                                                                                                 | File label                 |
| 备份 JSON 原始文本                                                                                 | Raw Backup JSON Text                                                                                                                                    | Text label                 |
| 预览恢复                                                                                           | Preview Restore                                                                                                                                         | Button                     |
| 确认恢复                                                                                           | Confirm Restore                                                                                                                                         | Button                     |
| 备份版本                                                                                           | Backup Version                                                                                                                                          | Restore meta               |
| 备份时间                                                                                           | Backed Up At                                                                                                                                            | Restore meta               |
| 数据区域                                                                                           | Data Area                                                                                                                                               | Table header               |
| 当前本地                                                                                           | Current Local                                                                                                                                           | Table header               |
| 备份内容                                                                                           | Backup Content                                                                                                                                          | Table header               |
| 内容说明                                                                                           | What This Contains                                                                                                                                      | Table header               |

### Restore section labels

| ZH             | EN                       | Section key              |
| -------------- | ------------------------ | ------------------------ |
| 考勤记录       | Attendance Records       | sessions                 |
| 归档策略       | Archive Policy           | sessionPolicies          |
| 花名册         | Roster                   | rosterPeople             |
| 名称匹配       | Name Matching            | aliasMappings            |
| 考勤配置       | Attendance Profiles      | meetingProfiles          |
| 同步复核项     | Review Queue             | aliasMutationReviewItems |
| 已处理别名请求 | Processed Alias Requests | processedAliasRequests   |
| 应用设置       | App Settings             | appMeta                  |

### Restore section descriptions

| ZH                                             | EN                                                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 已保存的考勤记录，包括参与者、事件和手动记录。 | Saved attendance records, including participants, events, and manual snapshots.                               |
| 控制哪些考勤记录被接受、抑制或视为主档。       | Rules that decide which attendance records are accepted, suppressed, or treated as the authoritative archive. |
| 花名册中的人员主数据。                         | The people list used by the roster.                                                                           |
| 昵称与花名册实名之间的匹配关系。               | The matching rules between nicknames and roster names.                                                        |
| 用于自动识别会议和控制显示范围的配置。         | Profiles used to identify meetings and control attendance scope.                                              |
| 来自会议端的名称匹配请求，等待确认。           | Name matching requests from Meeting panel, awaiting confirmation.                                             |
| 已处理的名称匹配请求记录。                     | Processed name matching request history.                                                                      |
| 导出语言、下一个 roster ID 等本地应用设置。    | Local app settings such as export language and the next roster ID.                                            |

### Toast messages

| ZH                                               | EN                                                                                           | Type    |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------- |
| 会议界面字号已设为{option}。                     | Meeting UI size set to {option}.                                                             | Success |
| 保存会议界面字号失败：                           | Failed to save Meeting UI size:                                                              | Error   |
| 导出语言已设置为中文。                           | Export language set to Chinese.                                                              | Success |
| 导出语言已设置为英文。                           | Export language set to English.                                                              | Success |
| 筛选器默认打开。                                 | Filters default to open.                                                                     | Success |
| 筛选器默认关闭。                                 | Filters default to closed.                                                                   | Success |
| 完整备份已导出：{filename}                       | Full app backup exported: {filename}                                                         | Success |
| 导出备份失败：                                   | Backup export failed:                                                                        | Error   |
| 会议端当前仍在记录考勤，请结束后再恢复备份。     | Meeting panel is still capturing attendance. End the session before restoring a full backup. | Error   |
| 备份文件已选择，请先预览恢复结果。               | Backup file selected. Preview the restore result before confirming.                          | Status  |
| 预览已生成。…                                    | Preview generated.…                                                                          | Status  |
| 预览失败：                                       | Preview failed:                                                                              | Error   |
| 当前没有可恢复的备份内容，请先运行预览。         | There is no reviewed backup content to restore yet. Run preview first.                       | Error   |
| 完整备份已恢复。                                 | Backup restored.                                                                             | Success |
| 本地数据已清空。                                 | Local data cleared.                                                                          | Success |
| 清空本地数据失败：                               | Failed to clear local data:                                                                  | Error   |
| 会议端当前仍在记录考勤，请结束后再清空本地数据。 | Meeting panel is still capturing attendance. End the session before clearing local data.     | Error   |

---

## Settings Panel — ConfigWorkspace.svelte (Roster Management)

### Import workflow

| ZH                                       | EN                                                              | Context |
| ---------------------------------------- | --------------------------------------------------------------- | ------- |
| 文件已载入，请先预览再确认导入。         | File loaded. Review the preview before confirming the import.   | Status  |
| 读取文件失败：                           | Failed to read file:                                            | Error   |
| 请先粘贴 roster.csv 内容或选择一个文件。 | Paste roster.csv content or choose a file first.                | Error   |
| 预览已生成。请核对变更，再确认导入。     | Preview generated. Review the changes, then confirm the import. | Status  |
| 预览失败：                               | Preview failed:                                                 | Error   |
| 当前没有可确认提交的变更，请先运行预览。 | There are no reviewed changes to commit yet. Run preview first. | Error   |
| 花名册导入成功。                         | Roster imported successfully.                                   | Toast   |
| 导入失败：                               | Import failed:                                                  | Error   |

### Preview action labels

| ZH   | EN     |
| ---- | ------ |
| 新增 | Add    |
| 更新 | Update |
| 删除 | Delete |
| 拒绝 | Reject |

### Record formatting

| ZH       | EN             | Context       |
| -------- | -------------- | ------------- |
| 无       | None           | Empty value   |
| 姓名     | Canonical Name | Field         |
| 昵称     | Nickname       | Field         |
| ID       | ID             | Field         |
| 备注     | Notes          | Field         |
| 拼音     | Pinyin         | Field         |
| 分组     | Group          | Field         |
| 分组: 空 | Group: blank   | Empty group   |
| 启用     | Active         | Status        |
| 停用     | Inactive       | Status        |
| 未分组   | Ungrouped      | Group display |

### Form & CRUD

| ZH                                                   | EN                                                               | Context    |
| ---------------------------------------------------- | ---------------------------------------------------------------- | ---------- |
| 姓名不能为空。                                       | Canonical name cannot be empty.                                  | Validation |
| 请修正以下错误后再保存。                             | Please fix the following errors before saving.                   | Form error |
| 花名册已更新。                                       | Roster row updated.                                              | Toast      |
| 花名册已添加。                                       | Roster row added.                                                | Toast      |
| 保存失败：                                           | Save failed:                                                     | Error      |
| 已删除 {n} 位花名册人员，并级联删除 {m} 条昵称匹配。 | Deleted {n} roster person and cascaded {m} name matching row(s). | Toast      |
| 批量删除失败：                                       | Bulk delete failed:                                              | Error      |

---

## Settings Panel — AliasBatchWorkspace.svelte (Name Matching)

### Import workflow

| ZH                                                   | EN                                                              | Context |
| ---------------------------------------------------- | --------------------------------------------------------------- | ------- |
| 文件已载入，请先预览再确认导入。                     | File loaded. Preview the changes before confirming the import.  | Status  |
| 读取文件失败：                                       | Failed to read file:                                            | Error   |
| 请先粘贴 zoom-name-matching.csv 内容或选择一个文件。 | Paste zoom-name-matching.csv content or choose a file first.    | Error   |
| 预览已生成。请核对变更，再确认导入。                 | Preview generated. Review the changes, then confirm the import. | Status  |
| 预览失败：                                           | Preview failed:                                                 | Error   |
| 当前没有可确认提交的变更，请先运行预览。             | There are no reviewed changes to commit yet. Run preview first. | Error   |
| 名称匹配导入成功。                                   | Name matching imported successfully.                            | Toast   |
| 导入失败：                                           | Import failed:                                                  | Error   |

### CRUD

| ZH                              | EN                                         | Context |
| ------------------------------- | ------------------------------------------ | ------- |
| 新增昵称匹配。                  | Name matching row added.                   | Toast   |
| 已更新昵称匹配。                | Name matching row updated.                 | Toast   |
| 保存失败：                      | Save failed:                               | Error   |
| 已批量更新 {count} 条昵称匹配。 | Bulk updated {count} name matching row(s). | Toast   |
| 批量更新失败：                  | Bulk update failed:                        | Error   |
| 已删除昵称匹配。                | Name matching row deleted.                 | Toast   |
| 删除失败：                      | Delete failed:                             | Error   |
| 已删除 {n} 条昵称匹配。         | Deleted {n} name matching row(s).          | Toast   |
| 批量删除失败：                  | Bulk delete failed:                        | Error   |

### Validation

| ZH               | EN                             |
| ---------------- | ------------------------------ |
| 昵称不能为空。   | Nickname cannot be empty.      |
| 请选择对应人员。 | Please select a roster person. |

### Labels

| ZH       | EN             |
| -------- | -------------- |
| 未使用   | Unused         |
| 未知人员 | Unknown person |

---

## Settings Panel — MeetingProfileWorkspace.svelte

### CRUD

| ZH                           | EN                                                | Context    |
| ---------------------------- | ------------------------------------------------- | ---------- |
| 配置名称不能为空。           | Profile name cannot be empty.                     | Validation |
| 迟到分钟数必须是正整数。     | Late minutes must be a positive integer.          | Validation |
| 返回窗口分钟数必须是正整数。 | Return window minutes must be a positive integer. | Validation |
| 请修正以下错误后再保存。     | Please fix the following errors before saving.    | Form error |
| 考勤配置已更新。             | Attendance profile updated.                       | Toast      |
| 已新增考勤配置。             | Attendance profile added.                         | Toast      |
| 保存失败：                   | Save failed:                                      | Error      |
| 默认配置不能删除。           | Default profile cannot be deleted.                | Status     |
| 无法删除默认配置。           | Cannot delete default profile.                    | Warning    |
| 考勤配置已删除。             | Attendance profile deleted successfully.          | Toast      |
| 删除失败：                   | Delete failed:                                    | Error      |
| 已删除 {n} 个考勤配置。      | Deleted {n} attendance profile(s).                | Toast      |
| 批量删除失败：               | Bulk delete failed:                               | Error      |

### Reset

| ZH                                     | EN                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------- |
| 确定要重置默认配置吗？此操作无法撤销。 | Are you sure you want to reset the default profile? This cannot be undone. |
| 默认配置已重置为出厂设置。             | Default profile reset to factory defaults.                                 |
| 重置失败：                             | Reset failed:                                                              |

### Import

| ZH                                                     | EN                                                                                | Context |
| ------------------------------------------------------ | --------------------------------------------------------------------------------- | ------- |
| 文件已载入，请先预览，再确认导入。                     | File loaded. Preview the changes before confirming the import.                    | Status  |
| 读取文件失败：                                         | Failed to read file:                                                              | Error   |
| 请先选择文件或粘贴 JSON 内容。                         | Choose a file or paste JSON content first.                                        | Error   |
| 预览已生成。请核对将新增或更新的考勤配置，再确认导入。 | Preview generated. Review the profiles to add or update, then confirm the import. | Status  |
| 预览失败：                                             | Preview failed:                                                                   | Error   |
| 当前没有可确认提交的变更，请先运行预览。               | There are no reviewed changes to commit yet. Run preview first.                   | Error   |
| 考勤配置导入成功。                                     | Attendance profiles imported successfully.                                        | Toast   |
| 导入失败：                                             | Import failed:                                                                    | Error   |

### Record formatting

| ZH         | EN             |
| ---------- | -------------- |
| 名称       | Name           |
| 描述       | Description    |
| 包含分组   | Subgroups      |
| 迟到阈值   | Late Threshold |
| 返回窗口   | Return Window  |
| 会议 ID    | Meeting IDs    |
| 主题关键词 | Topic Keywords |
| 启用       | Active         |
| 是         | Yes            |
| 否         | No             |
| 无         | None           |

---

## Settings Panel — MeetingRecordsWorkspace.svelte

| ZH                            | EN                                     | Context              |
| ----------------------------- | -------------------------------------- | -------------------- |
| 全部考勤记录                  | All Attendance Records                 | DataTable header     |
| 考勤记录详情                  | Attendance Record Detail               | SlideOverPanel title |
| 删除考勤记录                  | Delete Attendance Record               | ConfirmDialog        |
| 批量删除考勤记录              | Delete Attendance Records              | ConfirmDialog (bulk) |
| 暂无考勤记录                  | No attendance records yet              | Empty state          |
| 导入考勤记录 JSON             | Import Attendance Record JSON          | Import title         |
| 成功导入 {count} 份考勤记录。 | Imported {count} attendance record(s). | Toast                |
| 未结束                        | Not Ended                              | Default date         |
| 结束时间                      | Ended At                               | Tooltip meta         |
| 模式                          | Mode                                   | Tooltip meta         |
| 花名册模式                    | Roster Mode                            | Mode label           |
| 通用模式                      | Generic Mode                           | Mode label           |
| 修订号                        | Revision                               | Meta                 |
| 参与者                        | Participants                           | Meta                 |
| 进出事件                      | Movement Events                        | Meta                 |
| 手动考勤                      | Manual Snapshots                       | Meta                 |

---

## Settings Panel — MeetingRecordsAnalysisPage.svelte

| ZH                                   | EN                                                      | Context    |
| ------------------------------------ | ------------------------------------------------------- | ---------- |
| 考勤记录                             | Attendance Records                                      | Page title |
| 按会次和参与者视角查看归档分析结果。 | Review archive analytics by session and by participant. | Summary    |

---

## Settings Panel — SyncReviewWorkspace.svelte

| ZH                                 | EN                                               | Context |
| ---------------------------------- | ------------------------------------------------ | ------- |
| 同步复核                           | Sync Review                                      | Header  |
| 条待复核                           | pending items                                    | Count   |
| 当前没有待复核的同步冲突。         | There are no sync conflicts to review right now. | Empty   |
| 操作                               | Op                                               | Column  |
| 删除                               | Delete                                           | Op type |
| 新增/更新                          | Upsert                                           | Op type |
| Zoom 名称                          | Zoom Name                                        | Column  |
| 目标人员                           | Target Person                                    | Column  |
| 请填写有效的 Zoom 名称和固定编号。 | Enter a valid Zoom name and roster ID.           | Error   |
| 请填写有效的 Zoom 名称。           | Enter a valid Zoom name.                         | Error   |
| 已批准并删除别名。                 | Approved and deleted alias.                      | Toast   |
| 已批准并写入名称匹配。             | Approved and saved to alias mappings.            | Toast   |
| 处理失败：                         | Resolution failed:                               | Error   |
| 已忽略该待复核项。                 | Dismissed the review item.                       | Toast   |

---

## Record Detail — SessionRecordDetail.svelte

### Tabs

| ZH           | EN                        | Tab ID          |
| ------------ | ------------------------- | --------------- |
| 概况         | Overview                  | overview        |
| 自动考勤     | Auto Attendance           | autoAttendance  |
| 进出记录     | Entry/Exit                | events          |
| 举手记录     | Raise Hand                | raiseHand       |
| 手动考勤记录 | Manual Attendance Records | manualSnapshots |

### Auto Attendance subtabs

| ZH       | EN                 | Subtab ID   |
| -------- | ------------------ | ----------- |
| 状态     | Status             | status      |
| 昵称匹配 | Name Matching      | matching    |
| 考勤配置 | Attendance Profile | settings    |
| 改名记录 | Name Changes       | nameChanges |

### Overview — Meeting Metadata

| ZH             | EN                   |
| -------------- | -------------------- |
| 会议信息       | Meeting Metadata     |
| 会议号         | Meeting ID           |
| 开始时间       | Start                |
| 结束时间       | End                  |
| 进行中         | In Progress          |
| 时长           | Duration             |
| 使用的配置     | Profile Used         |
| 未设定         | Not Set              |
| 数据来源       | Record Source        |
| 会议端实时记录 | Live capture         |
| 导入           | Imported             |
| 备份恢复       | Restored from backup |
| 版本号         | Revision             |
| 权限获取时间   | Privilege Acquired   |
| 导出状态       | Export Status        |
| 待导出         | Pending Export       |
| 已导出         | Exported             |
| 会议 UUID      | Meeting UUID         |
| 未知           | Unknown              |

### Overview — Operator Actions

| ZH           | EN                        |
| ------------ | ------------------------- |
| 操作记录     | Operator Actions          |
| 手动考勤记录 | Manual Attendance Records |
| 名单匹配记录 | Matching Decisions        |
| 进出记录     | Events                    |
| 未匹配       | Unmatched                 |
| 来宾         | Guests                    |

### Settings subtab

| ZH                           | EN                                       |
| ---------------------------- | ---------------------------------------- |
| 考勤设置                     | Attendance Settings                      |
| 使用的配置                   | Profile Used                             |
| 迟到阈值                     | Late Threshold                           |
| 分钟                         | minutes                                  |
| 返回窗口                     | Return Window                            |
| 适用范围                     | Included Subgroups                       |
| 全部                         | All                                      |
| 普通模式                     | Generic                                  |
| 花名册模式                   | Roster                                   |
| 无可用花名册，请先导入花名册 | No roster loaded. Import a roster first. |
| 出席情况                     | Attendance Status                        |

### Delete dialog

| ZH           | EN                       |
| ------------ | ------------------------ |
| 删除考勤记录 | Delete Attendance Record |
| 删除         | Delete                   |
| 取消         | Cancel                   |

---

## Record Detail — SessionDetailHeader.svelte

| ZH                         | EN                                      | Context      |
| -------------------------- | --------------------------------------- | ------------ |
| 会议                       | Meeting                                 | Title prefix |
| 删除                       | Delete                                  | Button       |
| 正在进行的会议不能被删除。 | Meeting in progress, cannot be deleted. | Tooltip      |

---

## Record Detail — SessionExportDropdown.svelte

| ZH                            | EN                                           | Context    |
| ----------------------------- | -------------------------------------------- | ---------- |
| 导出                          | Export                                       | Button     |
| 导出选项                      | Export options                               | Aria-label |
| 导出全部                      | Export All                                   | Menu item  |
| 导出 JSON                     | Export JSON                                  | Menu item  |
| 导出汇总 CSV                  | Export Summary CSV                           | Menu item  |
| 导出手动考勤记录 CSV          | Export Manual Attendance Records CSV         | Menu item  |
| 导出失败：无效的考勤记录 ID。 | Export failed: invalid attendance record ID. | Error      |
| 导出成功。                    | Export succeeded.                            | Toast      |
| 导出失败：                    | Export failed:                               | Error      |

---

## Record Detail — SessionEventsTab.svelte

| ZH                                 | EN                                                | Context          |
| ---------------------------------- | ------------------------------------------------- | ---------------- |
| 进出记录                           | Entry/Exit Log                                    | Section title    |
| 条记录                             | records                                           | Badge            |
| 查看参与者进入、离开和等候室事件。 | Review join, leave, and waiting room events.      | Description      |
| 筛选与搜索                         | Filters & Search                                  | Toggle           |
| 类型                               | types                                             | Filter count     |
| 全部清除                           | Clear all                                         | Button           |
| 搜索                               | Search                                            | Label            |
| 输入姓名或拼音…                    | Name or pinyin…                                   | Placeholder      |
| 清除                               | Clear                                             | Aria-label       |
| 事件类型                           | Event Type                                        | ChipFilter title |
| 时间                               | Time                                              | Table header     |
| 姓名                               | Name                                              | Table header     |
| 事件                               | Event                                             | Table header     |
| 没有符合筛选条件的事件。           | No matching events.                               | Empty (filtered) |
| 此会议无进出记录。                 | There are no entry/exit records for this meeting. | Empty            |

---

## Record Detail — SessionSnapshotsTab.svelte

| ZH                 | EN                                | Context      |
| ------------------ | --------------------------------- | ------------ |
| 手动考勤记录       | Manual Attendance Records         | Header       |
| 次                 | items                             | Badge        |
| 暂无手动考勤记录。 | No manual attendance records yet. | Empty        |
| 共                 | Total                             | Count prefix |
| 人                 | participants                      | Count suffix |
| 姓名               | Name                              | Table header |
| 昵称显示在徽章中   | Nickname shown in badge           | Tooltip      |
| 位置               | Location                          | Table header |
| 姓名匹配           | Name Match                        | Table header |
| 昵称               | Nickname                          | Tooltip      |

---

## Record Detail — SessionRaiseHandTab.svelte

| ZH                   | EN                                                | Context      |
| -------------------- | ------------------------------------------------- | ------------ |
| 此会议没有举手记录。 | There are no raise hand records for this meeting. | Empty        |
| 举手事件             | Raise Hand Events                                 | Section      |
| 条                   | items                                             | Badge        |
| 时间                 | Time                                              | Table header |
| 姓名                 | Name                                              | Table header |
| 事件                 | Event                                             | Table header |
| 举手                 | Raise                                             | Badge        |
| 放下                 | Lower                                             | Badge        |
| 此会议无举手事件。   | No raise hand events in this meeting.             | Empty        |
| 举手记录             | Raise Hand Records                                | Section      |
| 次                   | times                                             | Badge        |
| 人举手               | hands raised                                      | Count        |
| 此快照无举手人员。   | No raised hands in this snapshot.                 | Empty        |
| 此会议无举手记录。   | No raise hand records in this meeting.            | Empty        |

---

## Record Detail — SessionAttendanceTable.svelte

| ZH                           | EN                                                         | Context                |
| ---------------------------- | ---------------------------------------------------------- | ---------------------- |
| 显示                         | Showing                                                    | Count prefix           |
| 人                           | people                                                     | Count suffix           |
| 筛选                         | Filters                                                    | Toggle                 |
| 标签                         | tags                                                       | Filter summary         |
| 组                           | groups                                                     | Filter summary         |
| 全部清除                     | Clear all                                                  | Button                 |
| 搜索                         | Search                                                     | Label                  |
| 输入姓名、拼音或 Zoom 名称…  | Name, pinyin, or Zoom name…                                | Placeholder            |
| 清除                         | Clear                                                      | Aria-label             |
| 标签                         | Tags                                                       | ChipFilter title       |
| 组别                         | Groups                                                     | ChipFilter title       |
| 姓名                         | Name                                                       | Table header (roster)  |
| Zoom名称                     | Name                                                       | Table header (generic) |
| 昵称显示在徽章中             | Nickname shown in badge                                    | Tooltip                |
| 出勤率                       | Score                                                      | Table header           |
| 出席时长占会议总时长的百分比 | Percentage of meeting duration the participant was present | Title tooltip          |
| 组别                         | Group                                                      | Table header           |
| 姓名匹配                     | Name Match                                                 | Table header           |
| 状态                         | Status                                                     | Table header           |
| 首次加入                     | First Join                                                 | Table header           |
| 总时长                       | Total                                                      | Table header           |
| 分钟                         | min                                                        | Unit                   |
| 无匹配结果。                 | No matching rows.                                          | Empty                  |

---

## Record Detail — SessionNameChangeTab.svelte

| ZH                                 | EN                                                 | Context          |
| ---------------------------------- | -------------------------------------------------- | ---------------- |
| 改名记录                           | Name Changes                                       | Title            |
| 条记录                             | records                                            | Badge            |
| 记录会议中参与者的 Zoom 名称变化。 | Track nickname changes during the meeting.         | Description      |
| 筛选与搜索                         | Filters & Search                                   | Toggle           |
| 搜索                               | Search                                             | Label            |
| 搜索旧名、新名或拼音…              | Old/new name or pinyin…                            | Placeholder      |
| 清除                               | Clear                                              | Aria-label       |
| 时间                               | Time                                               | Table header     |
| 之前名称                           | Previous                                           | Table header     |
| 新名称                             | New                                                | Table header     |
| 没有符合筛选条件的改名记录。       | No matching rename events.                         | Empty (filtered) |
| 此会议无改名记录。                 | There are no name change records for this meeting. | Empty            |

---

## Record Detail — SessionReconciliationSummary.svelte

| ZH                     | EN                                                 | Context      |
| ---------------------- | -------------------------------------------------- | ------------ |
| 名单匹配结果           | Reconciliation Summary                             | Header       |
| 此会议无手动匹配记录。 | No manual reconciliation records for this meeting. | Empty        |
| 共                     | Total                                              | Count        |
| 条匹配记录             | match records                                      | Count suffix |
| 未处理                 | Unresolved                                         | Label        |
| 项                     | items                                              | Count suffix |
| 已关联                 | Matched                                            | Badge        |
| 来宾                   | Guest                                              | Badge        |
| 已拆分                 | Split                                              | Badge        |
| 保持匹配               | Keep Match                                         | Badge        |
| 恢复匹配               | Revert Match                                       | Badge        |
| 未知人员               | Unknown person                                     | Fallback     |
| 未知                   | Unknown                                            | Fallback     |

---

## Library — session-labels.ts

### LiveStatus labels

| ZH     | EN         | Key                      |
| ------ | ---------- | ------------------------ |
| 到过   | Seen       | present                  |
| 缺席   | Absent     | missing                  |
| 迟到   | Late       | late                     |
| 早退   | Left Early | leftEarly                |
| 返回   | Returned   | returnedAfterLongAbsence |
| 来宾   | Guest      | guest                    |
| 未匹配 | Unmatched  | unmatched                |

### MatchStatus labels

| ZH       | EN        | Key        |
| -------- | --------- | ---------- |
| 已匹配   | Matched   | matched    |
| 未匹配   | Unmatched | unmatched  |
| 来宾     | Guest     | guest      |
| 多人共用 | Shared    | split      |
| 不适用   | N/A       | (fallback) |

### ParticipantLocation labels

| ZH     | EN           | Key          |
| ------ | ------------ | ------------ |
| 会议中 | Meeting      | meeting      |
| 等候室 | Waiting Room | waiting-room |

### SessionMode labels

| ZH         | EN      | Key     |
| ---------- | ------- | ------- |
| 通用模式   | Generic | generic |
| 花名册模式 | Roster  | roster  |

---

## Library — event-type-labels.ts

| ZH               | EN                                 | Key                        |
| ---------------- | ---------------------------------- | -------------------------- |
| 启动时已加入     | Already In Meeting At Startup      | joinedBefore               |
| 进入会议         | Joined Meeting                     | join                       |
| 离开会议         | Left Meeting                       | leave                      |
| 进入等候室       | Entered Waiting Room               | waitingRoomJoinFromOutside |
| 被移到等候室     | Moved To Waiting Room              | waitingRoomJoinFromMeeting |
| 启动时已在等候室 | Already In Waiting Room At Startup | waitingRoomJoinedBefore    |
| 离开等候室       | Left Waiting Room                  | waitingRoomLeave           |

---

## Library — status-summary-config.ts

| ZH (full) | EN (full)  | ZH (compact) | EN (compact) | Key       |
| --------- | ---------- | ------------ | ------------ | --------- |
| 到过      | Seen       | 到           | Se           | seen      |
| 迟到      | Late       | 迟           | Lt           | late      |
| 返回      | Returned   | 返           | R            | returned  |
| 早退      | Left Early | 退           | LE           | leftEarly |
| 缺席      | Absent     | 缺           | A            | absent    |
| 不计入    | Ignored    | 忽           | Ig           | ignored   |
| 总计      | Total      | 总           | T            | total     |

---

## Library — attendance-score.ts

### Grade labels

| ZH   | EN        | Type |
| ---- | --------- | ---- |
| 优秀 | Excellent | 90%+ |
| 良好 | Good      | 75%+ |
| 一般 | Moderate  | 50%+ |
| 较差 | Poor      | 1%+  |
| 缺席 | Absent    | 0%   |

### Post-session tags

| ZH       | EN           | Key          |
| -------- | ------------ | ------------ |
| 到过     | Seen         | seen         |
| 全程到场 | Full Present | full_present |
| 迟到     | Late         | late         |
| 早退     | Left Early   | left_early   |
| 返回     | Returned     | returned     |
| 缺席     | Absent       | missing      |
| 来宾     | Guest        | guest        |
| 未匹配   | Unmatched    | unmatched    |

---

## CSV Export/Import — Column Headers

### Roster CSV (roster-import.ts / i18n.ts)

Export headers (bilingual, controlled by export language setting):

| ZH   | EN            | Internal key  |
| ---- | ------------- | ------------- |
| id   | id            | personId      |
| 姓名 | canonicalName | canonicalName |
| 拼音 | pinyin        | pinyin        |
| 分组 | group         | group         |
| 启用 | active        | active        |
| 删除 | delete        | delete        |

Import accepts these aliases (case-insensitive):
`id`, `姓名`, `canonicalName`, `canonicalName/姓名`, `拼音`, `pinyin`, `pinyin/拼音`, `分组`, `group`, `group/分组`, `启用`, `active`, `active/启用`, `删除`, `delete`, `delete/删除`

### Alias CSV (alias-import.ts / i18n.ts)

Export headers:

| ZH           | EN            | Internal key  |
| ------------ | ------------- | ------------- |
| 固定编号     | personId      | personId      |
| 姓名         | canonicalName | canonicalName |
| 昵称         | nickname      | zoomName      |
| 删除         | delete        | delete        |
| 最后使用时间 | lastUsedAt    | lastUsedAt    |

Import accepts these aliases:
`id`, `personId`, `姓名`, `canonicalName`, `canonicalName/姓名`, `昵称`, `nickname`, `nickname/昵称`, `删除`, `delete`, `delete/删除`, `最后使用时间`, `lastUsed`, `lastUsedAt`, `lastUsed/最后使用时间`

### Session Summary CSV (repository.ts)

| ZH               | EN                   | Internal key         |
| ---------------- | -------------------- | -------------------- |
| 固定编号         | id                   | personId             |
| 姓名             | canonicalName        | canonicalName        |
| Zoom名称         | zoomName             | zoomName             |
| 组别             | group                | group                |
| 角色             | role                 | role                 |
| 当前状态         | status               | currentStatus        |
| 当前所在位置     | location             | currentLocation      |
| 是否应到         | expected             | isExpected           |
| 是否当前在会     | currentlyPresent     | isCurrentlyPresent   |
| 匹配状态         | matchStatus          | matchStatus          |
| 首次进入时间     | firstJoinAt          | firstJoinAt          |
| 最后出现时间     | lastSeenAt           | lastSeenAt           |
| 累计在线分钟     | totalPresenceMinutes | totalPresenceMinutes |
| 离开次数         | absenceCount         | absenceCount         |
| 是否疑似共用名称 | sharedName           | sharedName           |
| 备注             | notes                | notes                |

### Snapshot CSV (repository.ts)

| ZH           | EN              | Internal key         |
| ------------ | --------------- | -------------------- |
| 手动考勤时间 | snapshotTime    | timestamp            |
| Zoom名称     | zoomName        | screenName           |
| 参与者标识   | participantUUID | participantUUID      |
| 位置         | location        | location             |
| 匹配固定编号 | matchedPersonId | matchedPersonId      |
| 匹配姓名     | matchedName     | matchedCanonicalName |
| 匹配状态     | matchStatus     | matchStatus          |

---

## Export/Import Keys & Headers Rework Plan

Goal: align export/import naming with current UI terminology while keeping backward compatibility for existing user files.

### Phase 0 — Freeze current contracts and test baseline

| Task                                                                                                                                   | Output                        |
| -------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Enumerate all import parsers and export builders (roster, alias, profile, session summary, manual attendance, raise hand, backup JSON) | Source-of-truth contract list |
| Tag each field as Internal Key vs Export Header vs Accepted Import Alias                                                               | Contract classification table |
| Add baseline tests that assert currently accepted aliases still parse                                                                  | Regression guardrail          |

### Phase 1 — Canonical naming map (no behavior change)

| Concept                   | Canonical UI term                                          | CSV header direction                                   | JSON key direction                                          |
| ------------------------- | ---------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------- |
| Name matching             | 昵称匹配 / Name Matching                                   | Prefer nickname over alias phrasing                    | Keep stable internal keys unless migration approved         |
| Attendance profile        | 考勤配置 / Attendance Profile                              | Replace meeting-profile wording in human-facing labels | Keep `meetingProfiles` key in backup JSON for compatibility |
| Manual attendance records | 手动考勤记录 / Manual Attendance Records                   | Replace snapshot wording in export labels              | Keep internal `manualSnapshots` until explicit migration    |
| Raise hand events/records | 举手事件, 举手记录 / Raise Hand Events, Raise Hand Records | Event table headers use 事件/Event                     | Keep existing structural keys unless migration approved     |

### Phase 2 — Dual-read / canonical-write rollout

| Rule                                     | Implementation                                      |
| ---------------------------------------- | --------------------------------------------------- |
| Import accepts old + new headers         | Keep alias map broad (old headers remain accepted)  |
| Export writes canonical headers only     | New files always use latest approved wording        |
| Error messages reference canonical terms | Validation text uses 昵称匹配 / 考勤配置 / 举手记录 |
| Preview UIs show canonical field names   | Import preview and diff summaries use new naming    |

### Phase 3 — JSON key migration (optional, explicit approval required)

| Option                                                                | Risk                            | Recommendation                           |
| --------------------------------------------------------------------- | ------------------------------- | ---------------------------------------- |
| Keep internal JSON keys stable (`meetingProfiles`, `manualSnapshots`) | Lowest risk, no re-import break | Default                                  |
| Introduce versioned key aliases in backup/session JSON                | Medium complexity               | Only if strong product need              |
| Hard rename JSON keys                                                 | High break risk                 | Avoid unless a migration tool is shipped |

### Phase 4 — Validation & release checklist

| Check                     | Pass criteria                                      |
| ------------------------- | -------------------------------------------------- |
| Round-trip tests          | Export → Import preserves semantics                |
| Mixed-header import tests | Old and new CSV headers both parse                 |
| UI consistency scan       | No legacy user-facing terms in import/export flows |
| Release notes             | Explicit compatibility note for old templates      |

### Suggested implementation order in this repo

1. Update header label generators in export paths first.
2. Update import alias maps to include canonical names where missing.
3. Update import preview/validation wording in `src/lib/repository.ts`, `src/lib/roster-import.ts`, `src/lib/alias-import.ts`.
4. Update tests in `src/lib/export-import.test.ts` and related fixture assertions.
5. Ship with dual-read compatibility and document deprecation horizon for old templates.

---

## Config — example-config-data.ts (Placeholder Strings)

### Profile placeholders

| ZH                                   | EN                                         | Field             |
| ------------------------------------ | ------------------------------------------ | ----------------- |
| 例：员工会议                         | e.g., Staff Meeting                        | name              |
| 例：仅统计此分组成员，不启用迟到规则 | e.g., Count only this group…               | description       |
| 例：员工-_（支持通配符 _）           | e.g., Staff-\* (wildcards supported)       | includedSubgroups |
| 例：1234567890                       | e.g., 1234567890                           | meetingIds        |
| 例：全体会议, 周会                   | e.g., All Hands, Weekly                    | topicKeywords     |
| 员工-行政\n员工-教师\n员工-后勤      | Staff-Admin\nStaff-Teachers\nStaff-Support | groupSortOrder    |

### Example profile names

| ZH           | EN                    |
| ------------ | --------------------- |
| 员工会议     | Staff Meetings        |
| 学生会议     | Student Meeting       |
| 全员会议     | All Personnel Meeting |
| 我的个人会议 | My Personal Meeting   |
