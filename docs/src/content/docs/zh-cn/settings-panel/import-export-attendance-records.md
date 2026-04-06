---
title: 导入导出考勤记录
description: 以 JSON 和 CSV 文件格式导入导出考勤记录。
---

当您已确定需要移动或导出考勤记录时，请使用此页面。对于日常操作视图，请先从[考勤记录](/zh-cn/settings-panel/attendance-records/)开始。

## 导入考勤记录

![考勤记录列表视图中的导入考勤记录按钮](../../../../assets-zhCN/settings-panel/import-attend-records.png)
_考勤记录列表视图中的导入考勤记录按钮_

- 接受记录 JSON 文件。
- 支持文件中的单记录包和列表载荷。
- 当您需要恢复质量的归档而不仅仅是电子表格导出时，请使用 JSON。

## 单记录导出选项

- JSON 包
- 汇总 CSV
- 手动考勤记录 CSV

这些选项在每条会议记录的详情视图中可用。

![考勤记录的导出选项](../../../../assets-zhCN/settings-panel/import-export-attend-records.png)
_记录详情视图中考勤记录的导出选项_

如果不确定选择哪种格式：

- 导出 **JSON** 用于归档、传输或以后重新导入。
- 导出 **汇总 CSV** 用于汇报或电子表格处理。
- 导出 **手动考勤记录 CSV** 适用于在会议期间使用了手动考勤人员名单的情况。

## 文件命名模式

- session-{timestamp}-{sessionId}.json
- session-{timestamp}-{sessionId}.csv
- session-manual-attendance-records-{timestamp}-{sessionId}.csv

## 多记录导出

- 将选中的考勤记录导出为 JSON。
- 将所有可见的考勤记录导出为 JSON。

这些选项在考勤记录列表视图中可用。

## 导出语言

CSV 导出语言可以在**其他设置**中配置为英文或中文。文件内容会根据导出语言设置有所不同。

## 相关链接

- [考勤记录](/zh-cn/settings-panel/attendance-records/) – 浏览记录并选择要导出的内容。
- [导入导出行为](/zh-cn/technical-reference/import-and-export-behavior/) – 导入预览、导出、备份和恢复规则。
- [考勤记录 JSON 字段](/zh-cn/technical-reference/attendance-records-json-fields/) – JSON 字段级参考。
