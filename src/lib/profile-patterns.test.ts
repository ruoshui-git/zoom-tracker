import { describe, expect, it } from 'vitest';

import {
  getGroupSortOrderIndex,
  matchesSimpleWildcardPattern,
  parseDelimitedEntries,
  sortGroupsByProfilePatterns,
} from './profile-patterns';

describe('profile-patterns', () => {
  it('parses comma and newline separated entries', () => {
    expect(
      parseDelimitedEntries('Staff-*,\nStudents-*\nGroup-*-Section2')
    ).toEqual(['Staff-*', 'Students-*', 'Group-*-Section2']);
  });

  it('matches simple wildcard patterns in the middle of a string', () => {
    expect(
      matchesSimpleWildcardPattern('Group-*-Section2', 'Group-Blue-Section2')
    ).toBe(true);
    expect(
      matchesSimpleWildcardPattern('Group-*-Section2', 'Group--Section2')
    ).toBe(true);
    expect(
      matchesSimpleWildcardPattern('Group-*-Section2', 'Group-Blue-Section3')
    ).toBe(false);
  });

  it('supports leading, trailing, and repeated wildcards', () => {
    expect(matchesSimpleWildcardPattern('*Admin', 'Staff-Admin')).toBe(true);
    expect(matchesSimpleWildcardPattern('Staff*', 'Staff-Admin')).toBe(true);
    expect(
      matchesSimpleWildcardPattern('Staff**Admin', 'Staff-Support-Admin')
    ).toBe(true);
    expect(matchesSimpleWildcardPattern('**', 'Anything')).toBe(true);
  });

  it('treats regex metacharacters as literal text', () => {
    expect(matchesSimpleWildcardPattern('(a+)+$', '(a+)+$')).toBe(true);
    expect(matchesSimpleWildcardPattern('(a+)+$', 'aaaaaaaa')).toBe(false);
    expect(
      matchesSimpleWildcardPattern('Group.[2026]*', 'Group.[2026]-A')
    ).toBe(true);
  });

  it('requires exact matches when there is no wildcard', () => {
    expect(matchesSimpleWildcardPattern('Staff-Admin', 'Staff-Admin')).toBe(
      true
    );
    expect(matchesSimpleWildcardPattern('Staff-Admin', 'Staff-Admin-2')).toBe(
      false
    );
  });

  it('returns the first matching sort rule for a group', () => {
    expect(getGroupSortOrderIndex(['Staff-*', '*'], 'Staff-Admin')).toBe(0);
    expect(
      getGroupSortOrderIndex(['Staff-*', '*'], 'Students-HighSchool')
    ).toBe(1);
  });

  it('sorts matched groups before unmatched groups by first matching rule', () => {
    expect(
      sortGroupsByProfilePatterns(
        ['Students-MiddleSchool', 'Guests', 'Staff-Support', 'Staff-Admin'],
        ['Staff-*', 'Students-*']
      )
    ).toEqual([
      'Staff-Admin',
      'Staff-Support',
      'Students-MiddleSchool',
      'Guests',
    ]);
  });
});
