import { normalizeGroup } from './name-utils';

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

  const segments = trimmedPattern.split('*');

  if (segments.every((segment) => segment.length === 0)) {
    return true;
  }

  const startsWithWildcard = trimmedPattern.startsWith('*');
  const endsWithWildcard = trimmedPattern.endsWith('*');
  let searchIndex = 0;

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];

    if (!segment) {
      continue;
    }

    if (index === 0 && !startsWithWildcard) {
      if (!trimmedValue.startsWith(segment)) {
        return false;
      }

      searchIndex = segment.length;
      continue;
    }

    if (index === segments.length - 1 && !endsWithWildcard) {
      return trimmedValue.endsWith(segment) &&
        trimmedValue.length - segment.length >= searchIndex;
    }

    const matchIndex = trimmedValue.indexOf(segment, searchIndex);
    if (matchIndex < 0) {
      return false;
    }

    searchIndex = matchIndex + segment.length;

  }

  return endsWithWildcard || searchIndex === trimmedValue.length;
}

export function profileIncludesGroup(
  patterns: string[],
  group: string
): boolean {
  return (
    patterns.length === 0 ||
    patterns.some((pattern) => matchesSimpleWildcardPattern(pattern, normalizeGroup(group)))
  );
}

export function getGroupSortOrderIndex(
  patterns: string[] | undefined,
  group: string
): number {
  if (!patterns?.length) {
    return -1;
  }

  const identity = normalizeGroup(group);
  return patterns.findIndex((pattern) => matchesSimpleWildcardPattern(pattern, identity));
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
    return left.localeCompare(right, 'zh-CN', { numeric: true });
  });
}
