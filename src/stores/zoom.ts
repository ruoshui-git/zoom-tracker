import { writable, type Writable } from 'svelte/store';
import ZoomUser from '../lib/zoomUser';

export enum EntranceHistoryItemStatus {
  Join = '进入',
  Leave = '离开',
  JoinedBefore = '已进入',
  WaitingRoomJoin_JoinMeeting = '进入等候室',
  WaitingRoomJoin_PutFromMeeting = '被踢到等候室',
  WaitingRoomLeave = '退出等候室',
  WaitingRoomJoinedBefore = '已进入等候室',
}

export interface EntranceHistoryItem {
  // timestamp: DateTime;
  timestamp: string;
  // status:
  //   | 'join'
  //   | 'leave'
  //   | 'joined-before'
  //   | 'waiting-room-join-joinMeeting'
  //   | 'waiting-room-join-putFromMainMeeting'
  //   | 'waiting-room-leave'
  //   | 'waiting-room-joined-before';
  status: EntranceHistoryItemStatus;
  user: ZoomUser;
}

// export const entranceEvents: Writable<OnParticipantChangeEvent[]> = writable(
//   []
// );

// export const participantsJoinedBefore: Writable<EntranceHistoryItem[]> =
//   writable([]);

// export const entranceHistory: Writable<EntranceHistoryItem[]> = writable([]);
// derived(
//   entranceEvents,
//   (events) => {
//     return [
//       ...get(participantsJoinedBefore),
//       ...events.flatMap((e) =>
//         e.participants.map((participant) => {
//           return {
//             timestamp: DateTime.fromSeconds(e.timestamp).toLocal(),
//             status: participant.status,
//             user: new ZoomUser(
//               participant.participantUUID,
//               participant.screenName,
//               participant.role
//             ),
//           };
//         })
//       ),
//     ];
//   }
// );

export const userRole: Writable<string> = writable('');

export interface RosterRecord {
  // timestamp: DateTime;
  timestamp: string;
  participants: RosterItem[];
}

export interface RosterItem {
  location: 'meeting' | 'waiting-room';
  participant: ZoomUser;
}

export interface ITrackerAppData {
  id?: number;
  startTime: string;
  // endTime?: DateTime;
  endTime?: string;
  entranceHistory: EntranceHistoryItem[];
  rosterRecords: RosterRecord[];
}

// export class TrackerAppData implements ITrackerAppData {
//   id?: number;
//   startTime: string;
//   // endTime?: DateTime;
//   endTime?: string;
//   entranceHistory: EntranceHistoryItem[];
//   rosterRecords: RosterRecord[];

//   constructor(opts: {
//     id?: number;
//     startTime: string;
//     // endTime?: DateTime,
//     endTime?: string;
//     entranceHistory: EntranceHistoryItem[];
//     rosterRecords: RosterRecord[];
//   }) {
//     this.id = opts.id;
//     this.startTime = opts.startTime;
//     this.endTime = opts.endTime;
//     this.entranceHistory = opts.entranceHistory;
//     this.rosterRecords = opts.rosterRecords;
//   }
// }
