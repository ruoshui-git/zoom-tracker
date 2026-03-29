export interface ClientSectionTab {
  href: string;
  labelZh: string;
  labelEn: string;
}

export const MEETING_RECORD_TABS: ClientSectionTab[] = [
  {
    href: '/client/meeting-records/records',
    labelZh: '记录',
    labelEn: 'Records',
  },
];

export const CONFIG_TABS: ClientSectionTab[] = [
  {
    href: '/client/config/roster',
    labelZh: '花名册',
    labelEn: 'Roster',
  },
  {
    href: '/client/config/profiles',
    labelZh: '会议配置',
    labelEn: 'Meeting Profiles',
  },
  {
    href: '/client/config/aliases',
    labelZh: 'Zoom 名称匹配',
    labelEn: 'Zoom Name Matching',
  },
  {
    href: '/client/config/sync-review',
    labelZh: '同步复核',
    labelEn: 'Sync Review',
  },
];

export const DESIGN_DEMO_TABS: ClientSectionTab[] = [
  {
    href: '/client/design-system/meridian',
    labelZh: 'Cursor Meridian',
    labelEn: 'Cursor Meridian',
  },
  {
    href: '/client/design-system/codex',
    labelZh: 'Codex Atlas',
    labelEn: 'Codex Atlas',
  },
  {
    href: '/client/design-system/grok',
    labelZh: 'Grok',
    labelEn: 'Grok',
  },
  {
    href: '/client/design-system/qwen',
    labelZh: 'Qwen',
    labelEn: 'Qwen',
  },
  {
    href: '/client/design-system/claude',
    labelZh: 'Claude ⭐',
    labelEn: 'Claude ⭐',
  },
  {
    href: '/client/design-system/trinity',
    labelZh: 'Trinity',
    labelEn: 'Trinity',
  },
  {
    href: '/client/design-system/mimo',
    labelZh: 'Mimo',
    labelEn: 'Mimo',
  },
  {
    href: '/client/design-system/opus',
    labelZh: 'Opus ✦',
    labelEn: 'Opus ✦',
  },
];
