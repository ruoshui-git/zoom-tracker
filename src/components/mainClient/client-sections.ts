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
    labelZh: '考勤配置',
    labelEn: 'Attendance Profiles',
  },
  {
    href: '/client/config/aliases',
    labelZh: '昵称匹配',
    labelEn: 'Name Matching',
  },
  {
    href: '/client/config/groups',
    labelZh: '分组',
    labelEn: 'Groups',
  },
  {
    href: '/client/config/sync-review',
    labelZh: '同步复核',
    labelEn: 'Sync Review',
  },
];
