---
title: 导入应用预设或备份文件
description: 导入应用预设或完整备份。
---

使用此流程导入 AttendFlow 预设或备份文件。适用于类似以下的场景：

1. 在新计算机上设置您现有的预设。
2. 重置后或数据被 Zoom 清除后恢复数据。
3. 导入同事与您共享的预设。

备份/预设文件始终为 JSON 格式，包含导出时应用数据的完整副本。

:::danger
导入备份或预设文件将覆盖应用中的任何现有数据。
:::

## 操作步骤

1. 前往设置端，点击"其他设置"。
   ![第一步](../../../../assets-zhCN/workflow-import-preset-bk/s1-click-other-settings.png)
2. 在"恢复完整备份"下，点击"打开恢复面板"。
   ![第二步](../../../../assets-zhCN/workflow-import-preset-bk/s2-open-panel.png)
3. 点击"选择文件"并选择您要导入的 JSON 文件。
   ![第三步](../../../../assets-zhCN/workflow-import-preset-bk/s3-choose-file.png)
4. 点击"预览恢复"，并审查数据摘要以确认包含预期数据。
   ![第四步](../../../../assets-zhCN/workflow-import-preset-bk/s4-preview.png)
5. 点击"确认恢复"以导入备份或预设文件。
   ![第五步](../../../../assets-zhCN/workflow-import-preset-bk/s5-confirm.png)

导入完成后您应看到成功提示。
![数据成功从文件恢复](../../../../assets-zhCN/workflow-import-preset-bk/s6-success.png)
_数据成功从文件恢复_

## 示例预设文件

以下是您可以尝试的一些预设文件。它们添加的数据与软件中"导入示例数据"按钮相同。

- <a href="/preset-English.json" download>英文预设</a>
- <a href="/preset-Chinese.json" download>中文预设</a>

:::note
使用预设文件导入将覆盖所有现有数据，而"导入示例数据"按钮会将示例数据与您现有的数据合并。
:::
