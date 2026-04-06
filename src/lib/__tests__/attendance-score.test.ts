import { describe, expect, it } from 'vitest';
import {
  computeAttendanceScore,
  derivePostSessionTags,
  getSessionDurationMinutes,
  POST_SESSION_TAGS,
} from '../attendance-score';
import type { AttendanceRow } from '../models';

describe('computeAttendanceScore', () => {
  it('returns absent for non-positive duration', () => {
    const result = computeAttendanceScore(10, 0);
    expect(result.percentage).toBe(0);
    expect(result.grade).toBe('absent');

    const resultNegative = computeAttendanceScore(10, -5);
    expect(resultNegative.percentage).toBe(0);
    expect(resultNegative.grade).toBe('absent');
  });

  it('clamps presence to duration and rounds', () => {
    const result = computeAttendanceScore(125, 120);
    expect(result.percentage).toBe(100);
    expect(result.grade).toBe('excellent');
  });

  it('assigns excellent at 90%', () => {
    const result = computeAttendanceScore(9, 10);
    expect(result.percentage).toBe(90);
    expect(result.grade).toBe('excellent');
  });

  it('assigns good at 75%', () => {
    const result = computeAttendanceScore(15, 20);
    expect(result.percentage).toBe(75);
    expect(result.grade).toBe('good');
  });

  it('assigns moderate at 50%', () => {
    const result = computeAttendanceScore(25, 50);
    expect(result.percentage).toBe(50);
    expect(result.grade).toBe('moderate');
  });

  it('assigns poor for >0 and <50', () => {
    const result = computeAttendanceScore(1, 10);
    expect(result.percentage).toBe(10);
    expect(result.grade).toBe('poor');
  });
});

describe('derivePostSessionTags', () => {
  const baseRow: AttendanceRow = {
    entityId: 'x',
    zoomName: '张三',
    zoomNames: ['张三'],
    matchStatus: 'matched',
    isExpected: true,
    hasBeenSeen: true,
    isCurrentlyPresent: true,
    currentStatus: 'present',
    wasLate: false,
    totalPresenceMinutes: 100,
    absenceCount: 0,
    sharedName: false,
  };

  it('includes seen and full_present when conditions met', () => {
    const tags = derivePostSessionTags(baseRow);
    expect(tags).toContain('seen');
    expect(tags).toContain('full_present');
  });

  it('includes late when wasLate', () => {
    const tags = derivePostSessionTags({ ...baseRow, wasLate: true });
    expect(tags).toContain('late');
  });

  it('includes left_early when not currently present and has been seen', () => {
    const tags = derivePostSessionTags({
      ...baseRow,
      isCurrentlyPresent: false,
      currentStatus: 'leftEarly',
    });
    expect(tags).toContain('left_early');
  });

  it('includes returned only when currentStatus is returnedAfterLongAbsence and currently present', () => {
    const tags = derivePostSessionTags({
      ...baseRow,
      currentStatus: 'returnedAfterLongAbsence',
      isCurrentlyPresent: true,
      absenceCount: 1,
    });
    expect(tags).toContain('returned');
  });

  it('includes missing when currentStatus missing', () => {
    const tags = derivePostSessionTags({
      ...baseRow,
      currentStatus: 'missing',
      hasBeenSeen: false,
      isCurrentlyPresent: false,
    });
    expect(tags).toContain('missing');
  });

  it('includes guest when matchStatus guest', () => {
    const tags = derivePostSessionTags({
      ...baseRow,
      matchStatus: 'guest',
      isCurrentlyPresent: true,
      hasBeenSeen: true,
    });
    expect(tags).toContain('guest');
  });

  it('includes unmatched when matchStatus unmatched', () => {
    const tags = derivePostSessionTags({
      ...baseRow,
      matchStatus: 'unmatched',
      isCurrentlyPresent: true,
      hasBeenSeen: true,
    });
    expect(tags).toContain('unmatched');
  });

  it('supports multi-tag combinations when returned state is explicit', () => {
    const tags = derivePostSessionTags({
      ...baseRow,
      wasLate: true,
      currentStatus: 'returnedAfterLongAbsence',
      isCurrentlyPresent: true,
      absenceCount: 1,
    });
    expect(tags).toEqual(expect.arrayContaining(['seen', 'late', 'returned']));
  });

  it('does not include full_present when late flag set', () => {
    const tags = derivePostSessionTags({ ...baseRow, wasLate: true });
    expect(tags).not.toContain('full_present');
  });

  it('does not include missing in generic mode', () => {
    const tags = derivePostSessionTags(
      {
        ...baseRow,
        currentStatus: 'missing',
        hasBeenSeen: false,
        isCurrentlyPresent: false,
      },
      'generic'
    );
    expect(tags).not.toContain('missing');
  });
});

describe('getSessionDurationMinutes', () => {
  it('computes duration when endedAt is provided', () => {
    const result = getSessionDurationMinutes({
      startedAt: '2026-01-01T10:00:00.000Z',
      endedAt: '2026-01-01T11:30:00.000Z',
    });
    expect(result).toBeCloseTo(90);
  });

  it('computes duration until now when endedAt is missing', () => {
    const start = new Date(Date.now() - 60 * 60000).toISOString();
    const result = getSessionDurationMinutes({
      startedAt: start,
      endedAt: undefined,
    });
    expect(result).toBeGreaterThanOrEqual(59);
    expect(result).toBeLessThanOrEqual(61);
  });

  it('returns 0 for invalid start', () => {
    expect(
      getSessionDurationMinutes({ startedAt: 'invalid', endedAt: undefined })
    ).toBe(0);
  });
});
