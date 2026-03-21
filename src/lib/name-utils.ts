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
  return /[\/,&，、和]/.test(value);
}
