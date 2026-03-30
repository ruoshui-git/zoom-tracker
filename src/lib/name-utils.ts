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

export function isLikelySharedName(value: string): boolean {
  // Detect common name separators in Chinese and English:
  // Chinese: 、(enumeration comma), ，(comma), 和(and), &
  // English: comma, ampersand, pipe, "and" (with word boundaries)
  return /[\/,&，、和|]|\band\b/i.test(value);
}
