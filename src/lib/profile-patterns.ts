function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseDelimitedEntries(value: string): string[] {
  return value
    .split(/[\n,]+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function matchesSimpleWildcardPattern(
  pattern: string,
  value: string
): boolean {
  const trimmedPattern = pattern.trim();
  const trimmedValue = value.trim();

  if (!trimmedPattern) {
    return false;
  }

  if (trimmedPattern === '*') {
    return true;
  }

  const regexSource = trimmedPattern
    .split('*')
    .map((segment) => escapeRegex(segment))
    .join('.*');
  return new RegExp(`^${regexSource}$`).test(trimmedValue);
}

export function profileIncludesGroup(
  patterns: string[],
  group: string
): boolean {
  return (
    patterns.length === 0 ||
    patterns.some((pattern) => matchesSimpleWildcardPattern(pattern, group))
  );
}

export function getGroupSortOrderIndex(
  patterns: string[] | undefined,
  group: string
): number {
  if (!patterns?.length) {
    return -1;
  }

  return patterns.findIndex((pattern) =>
    matchesSimpleWildcardPattern(pattern, group)
  );
}

export function sortGroupsByProfilePatterns(
  groups: string[],
  patterns: string[] | undefined
): string[] {
  return [...groups].sort((left, right) => {
    const leftIndex = getGroupSortOrderIndex(patterns, left);
    const rightIndex = getGroupSortOrderIndex(patterns, right);

    if (leftIndex >= 0 && rightIndex >= 0 && leftIndex !== rightIndex) {
      return leftIndex - rightIndex;
    }
    if (leftIndex >= 0 && rightIndex < 0) {
      return -1;
    }
    if (leftIndex < 0 && rightIndex >= 0) {
      return 1;
    }
    return left.localeCompare(right, 'zh-CN');
  });
}
