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
