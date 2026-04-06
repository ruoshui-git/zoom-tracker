import type { UiLanguage } from './i18n-core';

export type RejectionCode =
  | 'person_missing'
  | 'canonical_name_conflict'
  | 'alias_name_conflict'
  | 'alias_person_mismatch'
  | 'invalid_op';

interface RejectionMessage {
  zh: string;
  en: string;
}

const rejectionCodeMessages: Record<RejectionCode, RejectionMessage> = {
  person_missing: {
    zh: '目标花名册人员不存在。',
    en: 'Target roster person does not exist.',
  },
  canonical_name_conflict: {
    zh: 'Zoom 名称与花名册姓名冲突。',
    en: 'Zoom name conflicts with canonical roster name.',
  },
  alias_name_conflict: {
    zh: 'Zoom 名称已关联到其他人员。',
    en: 'Zoom name is already associated with another person.',
  },
  alias_person_mismatch: {
    zh: '要删除的别名与目标人员不匹配。',
    en: 'Alias to delete does not match the target person.',
  },
  invalid_op: {
    zh: '不支持的别名操作类型。',
    en: 'Unsupported alias operation type.',
  },
};

/**
 * Get translated rejection message for a code
 * @param code rejection code
 * @param language UI language ('zh-CN' | 'en')
 * @returns translated message
 */
export function getRejectionMessage(
  code: RejectionCode | string,
  language: UiLanguage
): string {
  const msg = rejectionCodeMessages[code as RejectionCode];
  if (!msg) {
    return code; // fallback to code itself if not found
  }
  return language === 'en' ? msg.en : msg.zh;
}
