---
title: 考勤记录 CSV 列
description: 考勤记录 CSV 导出的列级参考。
---

从考勤记录中，您可以导出两种类型的 CSV 文件。

## 汇总 CSV 列

| 列名             | 含义                                     | English（英文）      |
| ---------------- | ---------------------------------------- | -------------------- |
| 固定编号         | 导出数据中使用的实体 ID。                | id                   |
| 姓名             | 匹配时的花名册标准姓名。                 | canonicalName        |
| Zoom名称         | Zoom 中的当前显示名称。                  | zoomName             |
| 改名历史         | 已知的显示名称历史。                     | zoomNameHistory      |
| 组别             | 花名册分组值。                           | group                |
| 角色             | Zoom 角色标签。                          | role                 |
| 状态标签         | 人员状态标签（全程到场、到过、缺席等）。 | statusTags           |
| 当前所在位置     | 结束时参与者在会议中还是在等候室。       | location             |
| 匹配状态         | 已匹配、未匹配、来宾或多人共用标签。     | matchStatus          |
| 出勤分数         | 数值出勤分数。（在场时长 / 会议总时长）  | attendanceScore      |
| 出勤等级         | 从分数导出的等级桶。                     | attendanceGrade      |
| 首次进入时间     | 首次观察到的加入时间戳。                 | firstJoinAt          |
| 最后出现时间     | 最后一次在场的时间戳。                   | lastSeenAt           |
| 累计在线分钟     | 总考勤分钟数。                           | totalPresenceMinutes |
| 离开次数         | 计数的离开间隔数。                       | absenceCount         |
| 是否疑似共用名称 | 可能的共用显示名称标志。                 | sharedName           |
| 备注             | 可选备注文本。                           | notes                |

## 手动考勤捕获 CSV 列

| 列名         | 含义                                     | English（英文）            |
| ------------ | ---------------------------------------- | -------------------------- |
| 手动考勤时间 | 捕获时间戳。                             | manualAttendanceRecordedAt |
| Zoom名称     | 捕获时的显示名称。                       | zoomName                   |
| 参与者标识   | 捕获时的参与者 UUID。                    | participantUUID            |
| 位置         | 捕获时的会议位置标签。（会议中或等候室） | location                   |
| 匹配固定编号 | 如有，匹配的花名册 ID。                  | matchedPersonId            |
| 匹配姓名     | 如有，匹配的花名册标准姓名。             | matchedCanonicalName       |
| 匹配状态     | 捕获时的匹配状态。                       | matchStatus                |

## 导出语言行为

- CSV 表头标签和部分数据遵循导出语言设置。
