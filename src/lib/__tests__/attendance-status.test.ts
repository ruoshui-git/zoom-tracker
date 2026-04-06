import { describe, expect, it } from 'vitest';
import {
  ATTENDANCE_TAGS,
  computeAttendanceSummary,
  deriveAttendanceTags,
  sortAttendanceTagsByPriority,
} from '../attendance-status';
import type { AttendanceRow } from '../models';

function makeRow(overrides: Partial<AttendanceRow> = {}): AttendanceRow {
  return {
    entityId: `row-${Math.random()}`,
    zoomName: 'Test User',
    zoomNames: ['Test User'],
    matchStatus: 'matched',
    isExpected: true,
    hasBeenSeen: true,
    isCurrentlyPresent: true,
    currentStatus: 'present',
    wasLate: false,
    totalPresenceMinutes: 30,
    absenceCount: 0,
    sharedName: false,
    ...overrides,
  };
}

describe('deriveAttendanceTags', () => {
  it('marks returned only when currentStatus is returnedAfterLongAbsence and participant is currently present', () => {
    const tags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'returnedAfterLongAbsence',
        isCurrentlyPresent: true,
        absenceCount: 1,
      }),
      'generic'
    );

    expect(tags).toContain('returned');
  });

  it('does not mark returned for late participants who never left', () => {
    const tags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'late',
        wasLate: true,
        isCurrentlyPresent: true,
        absenceCount: 0,
      }),
      'generic'
    );

    expect(tags).toContain('late');
    expect(tags).not.toContain('returned');
  });

  it('keeps returned and left_early mutually exclusive', () => {
    const leftEarlyTags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'leftEarly',
        isCurrentlyPresent: false,
        absenceCount: 2,
      }),
      'generic'
    );
    const returnedTags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'returnedAfterLongAbsence',
        isCurrentlyPresent: true,
        absenceCount: 2,
      }),
      'generic'
    );

    expect(leftEarlyTags).toContain('left_early');
    expect(leftEarlyTags).not.toContain('returned');
    expect(returnedTags).toContain('returned');
    expect(returnedTags).not.toContain('left_early');
  });

  it('can show late and returned together when both conditions are true', () => {
    const tags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'returnedAfterLongAbsence',
        isCurrentlyPresent: true,
        wasLate: true,
        absenceCount: 1,
      }),
      'generic'
    );

    expect(tags).toEqual(expect.arrayContaining(['late', 'returned']));
  });

  it('only marks full_present for present/on-time/no-absence rows', () => {
    const fullPresent = deriveAttendanceTags(
      makeRow({
        currentStatus: 'present',
        isCurrentlyPresent: true,
        wasLate: false,
        absenceCount: 0,
      }),
      'generic'
    );
    const notFullPresent = deriveAttendanceTags(
      makeRow({
        currentStatus: 'late',
        isCurrentlyPresent: true,
        wasLate: true,
        absenceCount: 0,
      }),
      'generic'
    );

    expect(fullPresent).toContain('full_present');
    expect(notFullPresent).not.toContain('full_present');
  });

  it('marks full_present when user left and returned within window (not returned)', () => {
    // User left and came back, but within the return window, so not marked as returned.
    // Should still be full_present because absence was forgivable.
    const tags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'present',
        isCurrentlyPresent: true,
        wasLate: false,
        absenceCount: 1, // Has absences, but...
        // currentStatus is 'present' (not 'returnedAfterLongAbsence'), so full_present should apply
      }),
      'generic'
    );

    expect(tags).toContain('full_present');
  });

  it('does not mark full_present when user returned after long absence', () => {
    // User was gone longer than the return window, so marked as returned.
    const tags = deriveAttendanceTags(
      makeRow({
        currentStatus: 'returnedAfterLongAbsence',
        isCurrentlyPresent: true,
        wasLate: false,
        absenceCount: 1,
      }),
      'generic'
    );

    expect(tags).not.toContain('full_present');
    expect(tags).toContain('returned');
  });
});

describe('computeAttendanceSummary', () => {
  it('counts returned from returnedAfterLongAbsence rows and excludes leftEarly rows', () => {
    const rows: AttendanceRow[] = [
      makeRow({
        zoomName: 'A',
        currentStatus: 'returnedAfterLongAbsence',
        isCurrentlyPresent: true,
        absenceCount: 1,
      }),
      makeRow({
        zoomName: 'B',
        currentStatus: 'leftEarly',
        isCurrentlyPresent: false,
        absenceCount: 2,
      }),
      makeRow({
        zoomName: 'C',
        currentStatus: 'late',
        isCurrentlyPresent: true,
        wasLate: true,
        absenceCount: 0,
      }),
    ];

    const summary = computeAttendanceSummary(rows, 'generic');

    expect(summary.returned).toBe(1);
    expect(summary.leftEarly).toBe(1);
  });

  it('does not infer returned from absenceCount alone', () => {
    const rows: AttendanceRow[] = [
      makeRow({
        zoomName: 'A',
        currentStatus: 'leftEarly',
        isCurrentlyPresent: false,
        absenceCount: 3,
      }),
      makeRow({
        zoomName: 'B',
        currentStatus: 'present',
        isCurrentlyPresent: true,
        absenceCount: 2,
      }),
    ];

    const summary = computeAttendanceSummary(rows, 'generic');

    expect(summary.returned).toBe(0);
  });
});

describe('sortAttendanceTagsByPriority', () => {
  it('orders status chips by severity: left_early > late > returned > full_present > seen', () => {
    const sorted = sortAttendanceTagsByPriority([
      'seen',
      'returned',
      'full_present',
      'late',
      'left_early',
    ]);

    expect(sorted).toEqual([
      'left_early',
      'late',
      'returned',
      'full_present',
      'seen',
    ]);
  });
});

describe('ATTENDANCE_TAGS', () => {
  it('keeps returned tag registered for UI rendering', () => {
    expect(ATTENDANCE_TAGS.some((tag) => tag.id === 'returned')).toBe(true);
  });
});
