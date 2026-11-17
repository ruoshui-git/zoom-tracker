import { beforeEach, describe, expect, it } from 'vitest';
import {
  canCaptureWithBackend,
  CompanionBackendClient,
  mapCompanionEvent,
} from './companion-backend';
import { resolveSessionParticipantForRecord } from './session-engine';
import type { ZoomParticipantRecord } from './models';

class FakeSocket {
  readyState = 0;
  sent: any[] = [];
  onopen: ((event?: any) => void) | null = null;
  onclose: ((event?: any) => void) | null = null;
  onerror: ((event?: any) => void) | null = null;
  onmessage: ((event: any) => void) | null = null;
  send(data: string) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; this.onclose?.(); }
  open() { this.readyState = 1; this.onopen?.(); }
  receive(data: unknown) { this.onmessage?.({ data: JSON.stringify(data) }); }
}

describe('companion backend mapping and replay', () => {
  beforeEach(() => localStorage.clear());

  it('maps users with prescribed UUIDs and seconds timestamps, including rename updates', () => {
    const mapped = mapCompanionEvent({
      type: 'event', seq: 4, at: 1794893640123, instanceId: 'pz-849-1', kind: 'users', action: 'update',
      users: [{ userId: 42, name: 'Renamed', host: false }],
    });
    expect(mapped[0]).toMatchObject({
      type: 'onParticipantChange',
      data: { timestamp: 1794893640.123, participants: [{ participantUUID: 'pz-849-1:42', screenName: 'Renamed', status: 'update' }] },
    });
  });

  it('seeds replay from sync_all and preserves original event times', async () => {
    const socket = new FakeSocket();
    const client = new CompanionBackendClient({ socketFactory: () => socket as any, url: 'ws://localhost/bridge' });
    client.connect();
    socket.open();
    socket.receive({ type: 'hello', protocol: 1, connected: true, instanceId: 'pz-1-1000', seqHead: 3 });
    client.subscribeFromStart();
    expect(socket.sent[0]).toEqual({ type: 'subscribe' });
    const seedPromise = client.getReplaySeed();
    socket.receive({ type: 'state', meeting: { instanceId: 'pz-1-1000', meetingNumber: '1', startedAt: 1000 }, participants: [], seqHead: 3, at: 2000 });
    socket.receive({ type: 'event', seq: 1, at: 1000, instanceId: 'pz-1-1000', kind: 'instance_started', meeting: { instanceId: 'pz-1-1000', meetingNumber: '1', startedAt: 1000 } });
    socket.receive({ type: 'event', seq: 2, at: 1800, instanceId: 'pz-1-1000', kind: 'users', action: 'sync_all', users: [{ userId: 5, name: 'Ada', waitingRoom: false }] });
    await expect(seedPromise).resolves.toEqual({ users: [{ userId: 5, name: 'Ada', waitingRoom: false }], at: 1800, seq: 2 });
    let change: any;
    client.on('onParticipantChange', (event) => { change = event; });
    socket.receive({ type: 'event', seq: 3, at: 1900, instanceId: 'pz-1-1000', kind: 'users', action: 'add', users: [{ userId: 6, name: 'Lin', waitingRoom: false }] });
    expect(change.timestamp).toBe(1.9);
    expect(change.participants[0].participantUUID).toBe('pz-1-1000:6');
  });

  it('resumes the same instance using its persisted sinceSeq', () => {
    localStorage.setItem('attendflow-companion-instance', 'pz-1-1000');
    localStorage.setItem('attendflow-companion-seq:session-abc', '17');
    const socket = new FakeSocket();
    const client = new CompanionBackendClient({ socketFactory: () => socket as any, url: 'ws://localhost/bridge' });
    client.connect();
    socket.open();
    socket.receive({ type: 'hello', protocol: 1, connected: true, instanceId: 'pz-1-1000', seqHead: 20 });
    client.subscribeSinceSeq('pz-1-1000', 'session-abc');
    expect(socket.sent[0]).toEqual({ type: 'subscribe', instanceId: 'pz-1-1000', sinceSeq: 17 });
  });

  it('maps waiting-room moves, hand changes, and meeting end', () => {
    expect(mapCompanionEvent({ type: 'event', at: 1000, instanceId: 'pz-1', kind: 'users', action: 'add', users: [{ userId: 1, name: 'A', waitingRoom: true }] })[0]).toMatchObject({
      type: 'onWaitingRoomParticipantJoin', data: { timestamp: 1, participant: { participantUUID: 'pz-1:1', action: 'joinMeeting', location: 'waiting-room' } },
    });
    expect(mapCompanionEvent({ type: 'event', at: 2000, instanceId: 'pz-1', kind: 'hand', userId: 1, raised: true })[0]).toMatchObject({ type: 'onFeedbackReaction', data: { timestamp: 2, participantUUID: 'pz-1:1', feedback: 'raiseHand' } });
    expect(mapCompanionEvent({ type: 'event', at: 2100, instanceId: 'pz-1', kind: 'hand', userId: 1, raised: false })[0]).toMatchObject({ type: 'onRemoveFeedbackReaction', data: { timestamp: 2.1, participantUUID: 'pz-1:1' } });
    expect(mapCompanionEvent({ type: 'event', at: 3000, instanceId: 'pz-1', kind: 'instance_ended', reason: 'ended' })[0]).toMatchObject({ type: 'onMeeting', data: { timestamp: 3, action: 'ended' } });
  });

  it('joins waiting-room admission UUIDs into one session participant within 100 ms', () => {
    const waiting: ZoomParticipantRecord = { participantUUID: 'pz-1:old', screenName: 'Morgan', screenNamePinyin: 'Morgan', role: '', location: 'waiting-room' };
    const admitted: ZoomParticipantRecord = { ...waiting, participantUUID: 'pz-1:new', location: 'meeting' };
    const seed = resolveSessionParticipantForRecord({ sessionParticipants: [], participant: waiting, timestamp: '2026-01-01T00:00:00.000Z' });
    const left = resolveSessionParticipantForRecord({ sessionParticipants: seed.participants, participant: waiting, timestamp: '2026-01-01T00:00:10.000Z' });
    const joined = resolveSessionParticipantForRecord({ sessionParticipants: left.participants, participant: admitted, timestamp: '2026-01-01T00:00:10.100Z', activeUUIDs: new Set([admitted.participantUUID]) });
    expect(joined.participants).toHaveLength(1);
    expect(joined.participant.sessionParticipantId).toBe(seed.participant.sessionParticipantId);
    expect(joined.participant.participantUUIDs).toEqual(['pz-1:old', 'pz-1:new']);
  });

  it('allows capture for a non-host only with the companion backend', () => {
    expect(canCaptureWithBackend('attendee', true)).toBe(true);
    expect(canCaptureWithBackend('attendee', false)).toBe(false);
    expect(canCaptureWithBackend('coHost', false)).toBe(true);
  });
});
