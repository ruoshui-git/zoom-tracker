// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
  site: 'https://docs.attendflow.org',
  integrations: [
    starlight({
      title: {
        en: 'AttendFlow Docs',
        'zh-CN': 'AttendFlow 使用文档',
      },
      defaultLocale: 'root',
      locales: {
        root: {
          label: 'English',
          lang: 'en',
        },
        'zh-cn': {
          label: '简体中文',
          lang: 'zh-CN',
        },
      },
      logo: {
        light: '/public/icon-light.png',
        dark: '/public/icon-dark.png',
        // alt: 'AttendFlow Logo',
      },
      head: [
        { tag: 'script', attrs: { src: '/lang-redirect.js', defer: true } },
      ],
      disable404Route: true,
      sidebar: [
        {
          label: 'Getting Started',
          translations: { 'zh-CN': '入门指南' },
          items: [
            {
              label: 'Overview',
              translations: { 'zh-CN': '概览' },
              slug: 'getting-started/overview',
            },
            {
              label: 'Install and Launch',
              translations: { 'zh-CN': '安装与启动' },
              slug: 'getting-started/install-and-launch',
            },
            {
              label: 'Global Settings',
              translations: { 'zh-CN': '全局设置' },
              slug: 'getting-started/global-settings',
            },
            {
              label: 'Key Concepts',
              translations: { 'zh-CN': '核心概念' },
              slug: 'getting-started/key-concepts',
            },
            {
              label: 'First Meeting Quick Run',
              translations: { 'zh-CN': '第一次会议快速运行' },
              slug: 'getting-started/first-meeting-quick-run',
            },
            {
              label: 'Uninstalling AttendFlow',
              translations: { 'zh-CN': '卸载 AttendFlow' },
              slug: 'getting-started/uninstalling',
            },
          ],
        },
        {
          label: 'Meeting Panel',
          translations: { 'zh-CN': '会议端' },
          items: [
            {
              label: 'Overview',
              translations: { 'zh-CN': '概览' },
              slug: 'meeting-panel/overview',
            },
            {
              label: 'Auto Attendance',
              translations: { 'zh-CN': '自动考勤' },
              slug: 'meeting-panel/auto-attendance',
            },
            {
              label: 'Manual Attendance',
              translations: { 'zh-CN': '手动考勤记录' },
              slug: 'meeting-panel/manual-attendance',
            },
            {
              label: 'Entry/Exit',
              translations: { 'zh-CN': '进出记录' },
              slug: 'meeting-panel/entry-and-exit-log',
            },
            {
              label: 'Raise Hand',
              translations: { 'zh-CN': '举手跟踪' },
              slug: 'meeting-panel/raise-hand',
            },
          ],
        },
        {
          label: 'Settings Panel',
          translations: { 'zh-CN': '设置端' },
          items: [
            {
              label: 'Overview',
              translations: { 'zh-CN': '概览' },
              slug: 'settings-panel/overview',
            },
            {
              label: 'Roster Management',
              translations: { 'zh-CN': '花名册管理' },
              slug: 'settings-panel/roster-management',
            },
            {
              label: 'Groups',
              translations: { 'zh-CN': '分组' },
              slug: 'settings-panel/groups',
            },
            {
              label: 'Attendance Profiles',
              translations: { 'zh-CN': '考勤配置' },
              slug: 'settings-panel/meeting-profiles',
            },
            {
              label: 'Name Matching',
              translations: { 'zh-CN': '昵称匹配' },
              slug: 'settings-panel/name-matching',
            },
            {
              label: 'Attendance Records',
              translations: { 'zh-CN': '考勤记录' },
              slug: 'settings-panel/attendance-records',
            },
            {
              label: 'Import and Export Attendance Records',
              translations: { 'zh-CN': '导入导出考勤记录' },
              slug: 'settings-panel/import-export-attendance-records',
            },
            {
              label: 'Other Settings',
              translations: { 'zh-CN': '其他设置' },
              slug: 'settings-panel/global-settings',
            },
          ],
        },
        {
          label: 'Workflows',
          translations: { 'zh-CN': '操作流程' },
          items: [
            {
              label: 'First-Time Setup',
              translations: { 'zh-CN': '初次设置' },
              slug: 'workflows/first-time-setup',
            },
            {
              label: 'Import an App Preset or Backup File',
              translations: { 'zh-CN': '导入应用预设或备份文件' },
              slug: 'workflows/import-backup-preset',
            },
            {
              label: 'Generic Mode Workflow',
              translations: { 'zh-CN': '通用模式流程' },
              slug: 'workflows/generic-mode-workflow',
            },
            {
              label: 'Roster Mode Workflow',
              translations: { 'zh-CN': '花名册模式流程' },
              slug: 'workflows/roster-mode-workflow',
            },
            {
              label: 'Name Matching Workflow',
              translations: { 'zh-CN': '昵称匹配流程' },
              slug: 'workflows/name-matching-workflow',
            },
            {
              label: 'Attendance Records Import Workflow',
              translations: { 'zh-CN': '考勤记录导入流程' },
              slug: 'workflows/attendance-records-import-workflow',
            },
            {
              label: 'Bulk Cleanup Workflow',
              translations: { 'zh-CN': '批量清理流程' },
              slug: 'workflows/bulk-cleanup-workflow',
            },
          ],
        },
        {
          label: 'Reference',
          translations: { 'zh-CN': '参考资料' },
          items: [
            {
              label: 'Glossary',
              translations: { 'zh-CN': '术语表' },
              slug: 'reference/glossary',
            },
            {
              label: 'FAQ',
              translations: { 'zh-CN': '常见问题' },
              slug: 'reference/faq',
            },
            {
              label: 'Support',
              translations: { 'zh-CN': '支持' },
              slug: 'reference/support',
            },
          ],
        },
        {
          label: 'Technical Reference',
          translations: { 'zh-CN': '技术参考' },
          items: [
            {
              label: 'Attendance Records JSON Fields',
              translations: { 'zh-CN': '考勤记录 JSON 字段' },
              slug: 'technical-reference/attendance-records-json-fields',
            },
            {
              label: 'Attendance Records CSV Columns',
              translations: { 'zh-CN': '考勤记录 CSV 列' },
              slug: 'technical-reference/attendance-records-csv-columns',
            },
            {
              label: 'Roster Import Fields',
              translations: { 'zh-CN': '花名册导入字段' },
              slug: 'technical-reference/roster-import-fields',
            },
            {
              label: 'Name Matching Import Fields',
              translations: { 'zh-CN': '昵称匹配导入字段' },
              slug: 'technical-reference/name-matching-import-fields',
            },
            {
              label: 'Import and Export Behavior',
              translations: { 'zh-CN': '导入导出行为' },
              slug: 'technical-reference/import-and-export-behavior',
            },
          ],
        },
        {
          label: 'AttendFlow Desktop',
          translations: { 'zh-CN': 'AttendFlow 桌面版' },
          items: [
            { label: 'Overview', translations: { 'zh-CN': '概览' }, slug: 'desktop/overview' },
            { label: 'Zoom App vs Desktop', translations: { 'zh-CN': 'Zoom 应用与桌面版对比' }, slug: 'desktop/zoom-app-vs-desktop' },
            {
              label: 'Install, Use and Remove',
              translations: { 'zh-CN': '安装、使用与移除' },
              slug: 'desktop/install-use-remove',
            },
            { label: 'Desktop-only features', translations: { 'zh-CN': '桌面版独有功能' }, slug: 'desktop/desktop-features' },
            { label: 'Move from the Zoom App', translations: { 'zh-CN': '从 Zoom 应用迁移到桌面版' }, slug: 'desktop/move-from-zoom-app' },
          ],
        },
      ],
    }),
  ],
});
