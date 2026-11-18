---
title: 安装、使用与卸载 AttendFlow Desktop
description: 如何在 Windows 和 Zoom 账号中添加 AttendFlow Desktop、在会议中使用，以及如何卸载（包括数据如何处理）。
---

AttendFlow Desktop 是一款 Windows 应用，即使你不是主持人或联席主持人，也能记录你参加的 Zoom 会议的考勤。
它与 Zoom 客户端（Zoom Workplace）一起运行，所有数据都保存在你的电脑上。

## 系统要求

- Windows 10 或 11（64 位）。
- Windows 版 Zoom 客户端（Zoom Workplace）7.0.2 或更高版本。
- 一个 Zoom 账号。AttendFlow Desktop 必须与 Zoom 客户端登录**同一个 Zoom 账号**。

## 添加应用

1. 通过 [attendflow.org/zh-cn/desktop](https://www.attendflow.org/zh-cn/desktop) 上的链接安装 AttendFlow Desktop，然后从开始菜单打开。
2. 如果 Zoom 客户端没有运行，请打开并登录。
3. 在 AttendFlow Desktop 中点击**使用 Zoom 登录**。浏览器会打开 Zoom 登录页面。
4. 使用与 Zoom 客户端相同的 Zoom 账号登录，查看权限说明后点击**允许**。
5. 回到 AttendFlow Desktop。左下角的状态会变为**已连接 Zoom**。

AttendFlow Desktop 只申请一项权限 `plugin_sdk:read:connection_meta`，仅用于连接你电脑上的 Zoom 客户端。
它无法访问 Zoom 网站上的会议、录制、联系人或账号设置。

## 使用应用

- **出勤：**照常在 Zoom 客户端中加入会议。“出勤”页面会列出参会者及其加入、离开和返回时间。
  AttendFlow Desktop 打开期间会在后台记录，无需保持在前台。
- **名称匹配：**配置花名册（考勤配置 > 花名册）后，可将 Zoom 显示名称与花名册姓名匹配。
- **考勤记录：**会后打开记录，查看考勤、举手记录和改名记录，并导出为 CSV 或 JSON。
- **其他设置：**语言、备份和 Zoom 账号。

如果应用显示**Zoom 账号不一致**或**Zoom 客户端没有响应**，请确认 Zoom 客户端已打开，并且登录的账号与 AttendFlow Desktop 相同。

## 卸载应用

### 1. 从 Zoom 账号中移除 AttendFlow Desktop

在 AttendFlow Desktop 中打开**其他设置**，点击**退出 Zoom 登录**并确认。
这会在 Zoom 撤销应用的访问权限（它会从你 Zoom 账号的已添加应用中消失），并删除保存在电脑上的登录令牌。

也可以在 Zoom 网站上移除：

1. 登录 [Zoom App Marketplace](https://marketplace.zoom.us/)。
2. 点击**管理** > **已添加的应用**。
3. 找到 **AttendFlow Desktop**，点击**移除**。

移除后，AttendFlow Desktop 将不再连接 Zoom 客户端，直到你再次登录。

### 2. 卸载 Windows 应用

打开 Windows **设置** > **应用** > **已安装的应用**，找到 **AttendFlow Desktop**，点击**卸载**。

### 你的数据如何处理

AttendFlow Desktop 没有服务器，因此没有需要删除的 AttendFlow 账号或在线数据副本。所有数据都保存在你电脑上的
`%LOCALAPPDATA%\zoom-companion`：

| 内容 | 删除方式 |
|---|---|
| Zoom 登录令牌（已加密） | **退出 Zoom 登录**，或在 Zoom 网站上移除应用（令牌随即失效） |
| 考勤记录 | **其他设置 > 清除本地记录** |
| 花名册、别名、配置、设置、日志 | 删除 `%LOCALAPPDATA%\zoom-companion` 文件夹 |

卸载后此文件夹可能仍会保留，以便重新安装后记录仍在。如需删除全部数据，请先导出需要保留的内容，卸载应用，再删除该文件夹。
你自己导出的文件不受影响。
