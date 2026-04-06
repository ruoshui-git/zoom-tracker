import { describe, expect, it } from 'vitest';
import {
  getEventTypeVariant,
  getLiveStatusLabel,
  getLiveStatusVariant,
  getLocationVariant,
  getMatchStatusLabel,
  getMatchStatusVariant,
  getRecordSourceLabel,
} from './session-labels';

describe('session-labels', () => {
  it('returns translated live status labels', () => {
    expect(getLiveStatusLabel('present', 'zh-CN')).toBe('到过');
    expect(getLiveStatusLabel('missing', 'zh-CN')).toBe('缺席');
    expect(getLiveStatusLabel('late', 'zh-CN')).toBe('迟到');
    expect(getLiveStatusLabel('leftEarly', 'zh-CN')).toBe('早退');
    expect(getLiveStatusLabel('returnedAfterLongAbsence', 'zh-CN')).toBe(
      '返回'
    );
    expect(getLiveStatusLabel('guest', 'zh-CN')).toBe('来宾');
    expect(getLiveStatusLabel('unmatched', 'zh-CN')).toBe('未匹配');
  });

  it('returns expected match status variants', () => {
    expect(getMatchStatusVariant('matched')).toBe('success');
    expect(getMatchStatusVariant('unmatched')).toBe('warning');
    expect(getMatchStatusVariant('guest')).toBe('neutral');
    expect(getMatchStatusVariant('split')).toBe('info');
    expect(getMatchStatusVariant('not-applicable')).toBe('muted');
  });

  it('returns expected live status variants', () => {
    expect(getLiveStatusVariant('present')).toBe('info');
    expect(getLiveStatusVariant('late')).toBe('warning');
    expect(getLiveStatusVariant('leftEarly')).toBe('warning');
    expect(getLiveStatusVariant('returnedAfterLongAbsence')).toBe('info');
    expect(getLiveStatusVariant('missing')).toBe('danger');
    expect(getLiveStatusVariant('guest')).toBe('neutral');
    expect(getLiveStatusVariant('unmatched')).toBe('warning');
  });

  it('returns location variants', () => {
    expect(getLocationVariant('meeting')).toBe('success');
    expect(getLocationVariant('waiting-room')).toBe('warning');
    expect(getLocationVariant(undefined)).toBe('muted');
  });

  it('returns event type variants', () => {
    expect(getEventTypeVariant('join')).toBe('success');
    expect(getEventTypeVariant('joinedBefore')).toBe('success');
    expect(getEventTypeVariant('leave')).toBe('danger');
    expect(getEventTypeVariant('waitingRoomJoinFromOutside')).toBe('warning');
    expect(getEventTypeVariant('waitingRoomJoinFromMeeting')).toBe('warning');
    expect(getEventTypeVariant('waitingRoomJoinedBefore')).toBe('warning');
    expect(getEventTypeVariant('waitingRoomLeave')).toBe('warning');
  });

  it('returns record source text and variant', () => {
    expect(getRecordSourceLabel('meeting_live', 'zh-CN')).toEqual({
      label: '实时采集',
      variant: 'info',
    });
    expect(getRecordSourceLabel('main_import', 'zh-CN')).toEqual({
      label: '导入',
      variant: 'neutral',
    });
    expect(getRecordSourceLabel('main_restore', 'zh-CN')).toEqual({
      label: '恢复',
      variant: 'warning',
    });
  });
});
