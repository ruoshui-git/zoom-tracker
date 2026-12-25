import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import zoomSdk from '@zoom/appssdk';
import { db } from '../database/db';
import {
  parseSyncMessage,
  sendConfigSnapshot,
  sendSessionUpserts,
} from './dexie-sync';
import type { SessionRecord, ZoomParticipantRecord } from './models';
import {
  appendSessionEvents,
  applySessionAcks,
  applySessionUpsertsFromMeeting,
  finalizeSession,
  getPendingMeetingSessionsForSync,
  startNewSession,
} from './repository';

// Zoom documents postMessage as "Payload limit is <512KB". The Windows client
// (7.2.5) counts UTF-8 bytes after the SDK has JSON-encoded the message.
const ZOOM_LIMIT_BYTES = 512 * 1024;
const bytes = (value: string) => new TextEncoder().encode(value).length;
const postMessage = vi.mocked(zoomSdk.postMessage);

/** Stands in for the Zoom client: drops oversize messages, delivers the rest. */
function connectPanels() {
  const delivered: string[] = [];
  postMessage.mockImplementation(async (options) => {
    const message = (options as { message: string }).message;
    if (bytes(JSON.stringify({ message })) >= ZOOM_LIMIT_BYTES) {
      throw new Error('postMessage took longer than 10000ms to respond.');
    }
    delivered.push(message);
    return { message: 'Success' };
  });
  return delivered;
}

function receive(messages: string[]) {
  return messages
    .map((message) => parseSyncMessage(message))
    .filter((envelope) => envelope !== null);
}

function participant(index: number): ZoomParticipantRecord {
  return {
    participantUUID: `139C9320-7F7D-CAEF-EDA5-${String(index).padStart(12, '0')}`,
    screenName: `参会者 Participant ${index}`,
    screenNamePinyin: `canhuizhe participant ${index}`,
    role: 'attendee',
    location: 'meeting',
  };
}

/** Records a meeting the way the Meeting panel does: people arrive one by one. */
async function recordMeeting(people: number): Promise<SessionRecord> {
  const session = await startNewSession({
    meetingUUID: `uuid-${people}`,
    meetingId: '123',
    meetingTopic: `Meeting of ${people}`,
  });
  const roster: ZoomParticipantRecord[] = [];
  for (let index = 0; index < people; index += 1) {
    const joined = participant(index);
    roster.push(joined);
    const timestamp = new Date(
      Date.parse(session.startedAt) + index * 5000
    ).toISOString();
    await appendSessionEvents({
      sessionId: session.id!,
      events: [
        { id: `join-${index}`, timestamp, type: 'join', participant: joined },
      ],
      latestRoster: [...roster],
    });
  }
  await finalizeSession(session.id!);
  return (await db.sessions.get(session.id!))!;
}

/** Main and Meeting have separate databases in Zoom, so swap the contents. */
async function becomeMainPanel() {
  await db.sessions.clear();
  await db.sessionSyncAcks.clear();
  await db.sessionPolicies.clear();
}

describe('sync transport between the Meeting and Main panels', () => {
  beforeEach(async () => {
    await becomeMainPanel();
    postMessage.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    postMessage.mockReset().mockResolvedValue({ message: 'Success' });
  });

  it.each([128, 145])(
    'delivers the record of a %i-person meeting to Main',
    async (people) => {
      const recorded = await recordMeeting(people);
      expect(bytes(JSON.stringify(recorded))).toBeGreaterThan(ZOOM_LIMIT_BYTES);
      const delivered = connectPanels();

      await sendSessionUpserts(
        await getPendingMeetingSessionsForSync(),
        'meeting'
      );

      await becomeMainPanel();
      const envelopes = receive(delivered);
      for (const envelope of envelopes) {
        expect(envelope.type).toBe('SESSION_UPSERT');
        await applySessionUpsertsFromMeeting(
          envelope.payload as SessionRecord[]
        );
      }
      const stored = await db.sessions.toArray();
      expect(stored).toHaveLength(1);
      expect(stored[0].sessionParticipants).toHaveLength(people);
      expect(stored[0]).toEqual({ ...recorded, id: stored[0].id });
    },
    60_000
  );

  it('keeps every message under the limit after the SDK encodes it', async () => {
    const recorded = await recordMeeting(145);
    const delivered = connectPanels();

    await sendSessionUpserts([recorded], 'meeting');

    for (const message of delivered) {
      expect(bytes(JSON.stringify({ message }))).toBeLessThan(ZOOM_LIMIT_BYTES);
    }
  }, 60_000);

  it('counts bytes, not characters, for Chinese and emoji text', async () => {
    const delivered = connectPanels();
    const rosterPeople = Array.from({ length: 4000 }, (_, personId) => ({
      personId,
      canonicalName: '王小明'.repeat(15) + '😀',
      pinyin: '',
      group: '一组',
      active: true,
      createdAt: '',
      updatedAt: '',
    }));
    const payload = {
      configVersion: 1,
      rosterPeople,
      aliasMappings: [],
      meetingProfiles: [],
      meetingScale: 'compact',
      clientScale: 'compact',
      filterDefaultsClosed: false,
    } as unknown as Parameters<typeof sendConfigSnapshot>[0];

    await sendConfigSnapshot(payload, 'client');

    expect(delivered.length).toBeGreaterThan(1);
    expect(receive(delivered).map((entry) => entry.payload)).toEqual([payload]);
  });

  it('lets a small record through when an older large one is cut off', async () => {
    const large = await recordMeeting(145);
    const small = await recordMeeting(2);
    const delivered = connectPanels();
    const deliver = postMessage.getMockImplementation()!;
    // Zoom closes the connection 10 seconds after a meeting ends.
    let remaining = 3;
    postMessage.mockImplementation(async (options) => {
      if (remaining === 0) throw new Error('app instances are not connected');
      remaining -= 1;
      return deliver(options);
    });

    await expect(sendSessionUpserts([large, small], 'meeting')).rejects.toThrow(
      'not connected'
    );

    const received = receive(delivered).flatMap(
      (entry) => entry.payload as SessionRecord[]
    );
    expect(received.map((entry) => entry.originSessionKey)).toEqual([
      small.originSessionKey,
    ]);
    await applySessionAcks([
      {
        originSessionKey: small.originSessionKey,
        ackedRevision: small.sessionRevision,
      },
    ]);
    const pending = await getPendingMeetingSessionsForSync();
    expect(pending.map((entry) => entry.originSessionKey)).toEqual([
      large.originSessionKey,
    ]);
  }, 60_000);

  it('sends a still-running record last so Main keeps its live status', async () => {
    const ended = await recordMeeting(2);
    const live = await startNewSession({ meetingUUID: 'live' });
    const delivered = connectPanels();

    await sendSessionUpserts([live, ended], 'meeting');

    const flags = receive(delivered).map((entry) =>
      (entry.payload as SessionRecord[]).some((session) => session.isActive)
    );
    expect(flags).toEqual([false, true]);
  });

  it('keeps waiting while the pieces of a slow transfer still arrive', async () => {
    const recorded = await recordMeeting(145);
    const delivered = connectPanels();
    await sendSessionUpserts([recorded], 'meeting');
    expect(delivered.length).toBeGreaterThan(2);

    vi.useFakeTimers();
    const results = delivered.map((message) => {
      const envelope = parseSyncMessage(message);
      vi.advanceTimersByTime(9000);
      return envelope;
    });

    expect(results.at(-1)?.payload).toEqual([recorded]);
  }, 60_000);
});
