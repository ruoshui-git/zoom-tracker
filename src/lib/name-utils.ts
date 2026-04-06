import pinyin from 'tiny-pinyin';

export function buildPinyin(value: string): string {
  return pinyin.convertToPinyin(value, '', true).toLowerCase();
}

export function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s\u3000]+/g, '')
    .replace(/[()（）[\]【】{}<>《》"'“”‘’.,，。!！?？、:：;；\-_]/g, '');
}

export const GROUP_UNGROUPED = '__UNGROUPED__';

export function normalizeGroup(group: string | null | undefined): string {
  const trimmed = String(group ?? '').trim();
  return trimmed ? trimmed : GROUP_UNGROUPED;
}

export function isUngroupedGroup(group: string | null | undefined): boolean {
  return normalizeGroup(group) === GROUP_UNGROUPED;
}

export function formatGroupLabel(
  group: string | null | undefined,
  zh = '未分组',
  en = 'Ungrouped'
): string {
  const normalized = normalizeGroup(group);
  return normalized === GROUP_UNGROUPED
    ? zh && en
      ? `${zh} / ${en}`
      : zh
    : normalized;
}

const CHINESE_NAME_SPACE_PATTERN = /[\u4e00-\u9fff]+\s+[\u4e00-\u9fff]+/;

export function isLikelySharedName(value: string): boolean {
  // Detect common name separators in Chinese and English:
  // Chinese: 、(enumeration comma), ，(comma), 和(and), & and Chinese space between Chinese chars
  // English: comma, ampersand, pipe, "and" (with word boundaries)
  return (
    /[\/,&，、和|]|\band\b/i.test(value) ||
    CHINESE_NAME_SPACE_PATTERN.test(value)
  );
}

export function parseSharedNameTokens(value: string): string[] {
  if (!value) {
    return [];
  }

  // Split by common delimiters used in shared account names.
  // Keep Chinese and English variants, including optional surrounding whitespace.
  const baseSeparatorRegex =
    /(?:\s*[、，,\/&|]\s*|\s+和\s+|\s+and\s+|\s+AND\s+|\s+And\s+)/g;

  let parts = value
    .split(baseSeparatorRegex)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length <= 1 && CHINESE_NAME_SPACE_PATTERN.test(value)) {
    parts = value
      .split(/\s+/g)
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
  }

  return parts;
}
