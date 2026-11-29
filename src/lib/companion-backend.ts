export const COMPANION_BACKEND = import.meta.env.VITE_ZOOM_BACKEND === 'companion';
export function canCaptureWithBackend(role: string, companionMode: boolean) {
  return companionMode || role === 'host' || role === 'coHost';
}

export type CompanionUser = {
  userId: string | number;
  name: string;
  host?: boolean;
  myself?: boolean;
  waitingRoom?: boolean;
  audioMuted?: boolean;
  videoOn?: boolean;
  raisedHand?: boolean;
};

export type CompanionMeeting = {
  instanceId: string;
  meetingNumber: string;
  topic?: string;
  startedAt: number;
  myself?: CompanionUser | null;
  isHost?: boolean;
};

export type CompanionFrame = Record<string, any> & { type: string };

export function participantUUID(instanceId: string, userId: string | number) {
  return `${instanceId}:${userId}`;
}

export function mapCompanionParticipant(
  user: CompanionUser,
  instanceId: string,
  waitingRoom = Boolean(user.waitingRoom)
) {
  return {
    participantUUID: participantUUID(instanceId, user.userId),
    screenName: user.name,
    role: user.host ? 'host' : '',
    status: 'join',
    location: waitingRoom ? 'waiting-room' : 'meeting',
    audio: user.audioMuted ? 'muted' : 'unmuted',
    video: user.videoOn ? 'on' : 'off',
  };
}

export function mapCompanionEvent(frame: CompanionFrame) {
  const instanceId = String(frame.instanceId ?? frame.meeting?.instanceId ?? '');
  const timestamp = Number(frame.at ?? 0) / 1000;
  if (frame.type !== 'event') return [] as Array<{ type: string; data: any }>;
  const emit = (type: string, data: any) => [{ type, data: { timestamp, ...data } }];
  const users: CompanionUser[] = frame.users ?? [];
  if (frame.kind === 'users') {
    if (frame.action === 'sync_all') return [];
    if (frame.action === 'update') {
      return users.map((user) => ({
        type: 'onParticipantChange',
        data: { timestamp, participants: [{ ...mapCompanionParticipant(user, instanceId), status: 'update' }] },
      }));
    }
    return users.flatMap((user) => {
      const waiting = Boolean(user.waitingRoom);
      const participant = mapCompanionParticipant(user, instanceId, waiting);
      if (waiting && frame.action === 'add') {
        return emit('onWaitingRoomParticipantJoin', { participant: { ...participant, action: frame.fromMainMeeting ? 'putFromMainMeeting' : 'joinMeeting' } });
      }
      if (waiting && frame.action === 'left') {
        return emit('onWaitingRoomParticipantLeave', { participant });
      }
      return emit('onParticipantChange', { participants: [{ ...participant, status: frame.action === 'add' ? 'join' : 'leave' }] });
    });
  }
  if (frame.kind === 'hand') {
    const uuid = participantUUID(instanceId, frame.userId);
    return frame.raised
      ? emit('onFeedbackReaction', { participantUUID: uuid, feedback: 'raiseHand' })
      : emit('onRemoveFeedbackReaction', { participantUUID: uuid, feedback: 'raiseHand' });
  }
  if (frame.kind === 'all_hands_lowered') return [];
  if (frame.kind === 'self_changed') return emit('onMyUserContextChange', { role: frame.isHost ? 'host' : 'attendee', participantUUID: frame.myself ? participantUUID(instanceId, frame.myself.userId) : undefined });
  if (frame.kind === 'instance_ended') return emit('onMeeting', { action: 'ended', reason: frame.reason });
  return [];
}

type SocketLike = Pick<WebSocket, 'send' | 'close' | 'readyState' | 'onopen' | 'onclose' | 'onerror' | 'onmessage'>;
type SocketFactory = (url: string) => SocketLike;

export class CompanionBackendClient {
  private socket: SocketLike | null = null;
  private listeners = new Map<string, Array<(event: any) => void>>();
  private bufferedEvents: Array<{ type: string; event: any }> = [];
  private firstSyncAll!: Promise<{ users: CompanionUser[]; at: number; seq: number }>;
  private resolveFirstSyncAll!: (seed: { users: CompanionUser[]; at: number; seq: number }) => void;
  private pending = new Map<string, { resolve: (value: any) => void; reject: (error: Error) => void }>();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private requestId = 0;
  private instanceId: string | null = null;
  private state: any = { meeting: null, participants: [], seqHead: 0 };
  private connected = false;
  private activeSessionKey: string | null = null;
  private subscription: { type: 'start' } | { type: 'resume'; instanceId: string; sinceSeq: number } | null = null;
  private factory: SocketFactory;
  private url: string;

  constructor(options: { url?: string; socketFactory?: SocketFactory } = {}) {
    const bridge = new URLSearchParams(location.search).get('bridge');
    this.url = options.url ?? bridge ?? `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/bridge`;
    this.factory = options.socketFactory ?? ((url) => new WebSocket(url));
    this.instanceId = localStorage.getItem('attendflow-companion-instance');
    this.resetFirstSyncAll();
  }

  get isConnected() { return this.connected; }
  get currentState() { return this.state; }
  get meeting() { return this.state.meeting as CompanionMeeting | null; }

  connect() {
    if (this.socket && this.socket.readyState <= 1) return;
    const socket = this.factory(this.url);
    this.socket = socket;
    socket.onopen = () => {
      this.attempts = 0;
      this.connected = true;
      this.dispatch('companionConnectionChange', { connected: true });
    };
    socket.onmessage = (event: MessageEvent | any) => this.receive(JSON.parse(String(event.data)));
    socket.onerror = () => socket.close();
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.connected = false;
      this.dispatch('companionConnectionChange', { connected: false });
      this.scheduleReconnect();
    };
  }

  close() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.socket?.close();
    this.socket = null;
  }

  on(type: string, callback: (event: any) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(callback);
    this.listeners.set(type, list);
  }

  flushBufferedEvents() {
    const queued = this.bufferedEvents;
    this.bufferedEvents = [];
    queued.sort((left, right) => (left.event.sequence ?? 0) - (right.event.sequence ?? 0));
    for (const { type, event } of queued) this.dispatch(type, event);
  }

  async getReplaySeed() {
    return this.firstSyncAll;
  }

  subscribeFromStart() {
    if (!this.socket || !this.connected) throw new Error('Companion is not connected.');
    this.bufferedEvents = [];
    this.resetFirstSyncAll();
    this.subscription = { type: 'start' };
    this.socket.send(JSON.stringify({ type: 'subscribe' }));
  }

  subscribeSinceSeq(instanceId: string, sessionKey: string) {
    if (!this.socket || !this.connected) throw new Error('Companion is not connected.');
    const sinceSeq = this.getAppliedSequence(sessionKey);
    this.activeSessionKey = sessionKey;
    this.subscription = { type: 'resume', instanceId, sinceSeq };
    this.bufferedEvents = [];
    this.socket.send(JSON.stringify({ type: 'subscribe', instanceId, sinceSeq }));
  }

  bindSession(sessionKey: string) {
    this.activeSessionKey = sessionKey;
    if (this.instanceId) this.subscription = { type: 'resume', instanceId: this.instanceId, sinceSeq: this.getAppliedSequence(sessionKey) };
  }
  getAppliedSequence(sessionKey: string) { return Number(localStorage.getItem(`attendflow-companion-seq:${sessionKey}`) ?? 0); }
  acknowledgeSequence(sequence: number) {
    if (!this.activeSessionKey || !Number.isFinite(sequence)) return;
    const key = `attendflow-companion-seq:${this.activeSessionKey}`;
    const current = Number(localStorage.getItem(key) ?? 0);
    if (sequence > current) localStorage.setItem(key, String(sequence));
    if (this.subscription?.type === 'resume') this.subscription.sinceSeq = Math.max(this.subscription.sinceSeq, sequence);
  }

  private resetFirstSyncAll() {
    this.firstSyncAll = new Promise((resolve) => { this.resolveFirstSyncAll = resolve; });
  }

  async request(method: string, params: Record<string, unknown> = {}) {
    if (!this.connected || !this.socket) throw new Error('Companion is not connected. Start attendflow-cli serve and join a meeting.');
    const id = `attendflow-${++this.requestId}`;
    const response = new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
    this.socket.send(JSON.stringify({ type: 'request', id, method, params }));
    return response;
  }

  async getState() {
    if (!this.connected) return this.state;
    this.state = await this.request('getState');
    return this.state;
  }

  private receive(frame: CompanionFrame) {
    if (frame.type === 'hello') {
      const nextInstance = frame.instanceId ?? null;
      if (nextInstance && nextInstance !== this.instanceId) this.resetFirstSyncAll();
      this.instanceId = nextInstance;
      if (nextInstance) localStorage.setItem('attendflow-companion-instance', nextInstance);
      this.connected = Boolean(frame.connected);
      if (this.subscription?.type === 'start') this.socket?.send(JSON.stringify({ type: 'subscribe' }));
      else if (this.subscription?.type === 'resume' && this.subscription.instanceId === nextInstance) this.socket?.send(JSON.stringify({ type: 'subscribe', instanceId: nextInstance, sinceSeq: this.subscription.sinceSeq }));
      this.dispatch('companionConnectionChange', { connected: this.connected });
    } else if (frame.type === 'state') {
      this.state = frame;
      this.instanceId = frame.meeting?.instanceId ?? null;
      this.dispatch('companionState', frame);
      this.dispatch('onMyUserContextChange', { role: frame.meeting?.isHost ? 'host' : 'attendee', participantUUID: frame.meeting?.myself && frame.meeting?.instanceId ? participantUUID(frame.meeting.instanceId, frame.meeting.myself.userId) : undefined });
    } else if (frame.type === 'reply') {
      const pending = this.pending.get(frame.id);
      if (!pending) return;
      this.pending.delete(frame.id);
      frame.ok ? pending.resolve(frame.result) : pending.reject(new Error(frame.error?.message ?? 'Companion request failed'));
    } else if (frame.type === 'event') {
      this.state.seqHead = Math.max(this.state.seqHead ?? 0, frame.seq ?? 0);
      if (frame.kind === 'ipc') {
        this.connected = Boolean(frame.connected);
        this.dispatch('companionConnectionChange', { connected: this.connected, detail: frame.detail });
      }
      if (frame.kind === 'instance_started') {
        if (frame.meeting?.instanceId && frame.meeting.instanceId !== this.instanceId) this.resetFirstSyncAll();
        this.state.meeting = frame.meeting;
        this.instanceId = frame.meeting?.instanceId ?? null;
        if (this.instanceId) localStorage.setItem('attendflow-companion-instance', this.instanceId);
        this.dispatch('onMyUserContextChange', { role: frame.meeting?.isHost ? 'host' : 'attendee', participantUUID: frame.meeting?.myself && frame.meeting?.instanceId ? participantUUID(frame.meeting.instanceId, frame.meeting.myself.userId) : undefined });
      } else if (frame.kind === 'users') {
        const mappedFrame = { ...frame };
        if (frame.action === 'add' && (frame.users ?? []).some((user: CompanionUser) => user.waitingRoom && (this.state.participants ?? []).some((current: CompanionUser) => String(current.userId) === String(user.userId) && !current.waitingRoom))) {
          mappedFrame.fromMainMeeting = true;
        }
        this.applyUsers(frame);
        if (frame.action === 'sync_all') this.resolveFirstSyncAll({ users: [...(frame.users ?? [])], at: Number(frame.at ?? 0), seq: Number(frame.seq ?? 0) });
        frame = mappedFrame;
      } else if (frame.kind === 'instance_ended') {
        this.state.meeting = null;
      }
      const mappedEvents = frame.kind === 'all_hands_lowered'
        ? (this.state.participants as CompanionUser[]).filter((user) => user.raisedHand).map((user) => ({ type: 'onRemoveFeedbackReaction', data: { timestamp: Number(frame.at ?? 0) / 1000, participantUUID: participantUUID(String(frame.instanceId ?? ''), user.userId), feedback: 'raiseHand' } }))
        : mapCompanionEvent(frame);
      for (const mapped of mappedEvents) this.dispatch(mapped.type, { ...mapped.data, sequence: frame.seq }, true);
      this.dispatch('companionRawEvent', frame);
    }
  }

  private applyUsers(frame: CompanionFrame) {
    const current: CompanionUser[] = this.state.participants ?? [];
    if (frame.action === 'sync_all') this.state.participants = [...(frame.users ?? [])];
    else if (frame.action === 'add') this.state.participants = [...current, ...(frame.users ?? [])];
    else if (frame.action === 'left') {
      const ids = new Set((frame.users ?? []).map((user: CompanionUser) => String(user.userId)));
      this.state.participants = current.filter((user) => !ids.has(String(user.userId)));
    } else if (frame.action === 'update') {
      const updates = new Map<string, CompanionUser>((frame.users ?? []).map((user: CompanionUser) => [String(user.userId), user] as [string, CompanionUser]));
      this.state.participants = current.map((user) => updates.has(String(user.userId)) ? { ...user, ...updates.get(String(user.userId)) } : user);
    }
  }

  private dispatch(type: string, event: any, buffer = false) {
    const callbacks = this.listeners.get(type) ?? [];
    if (buffer && callbacks.length === 0) {
      this.bufferedEvents.push({ type, event });
      return;
    }
    for (const callback of callbacks) callback(event);
  }

  private scheduleReconnect() {
    if (this.retryTimer) return;
    const delay = Math.min(30000, 500 * 2 ** Math.min(this.attempts++, 6));
    this.retryTimer = setTimeout(() => { this.retryTimer = null; this.connect(); }, delay);
  }
}

export const companionBackend = COMPANION_BACKEND ? new CompanionBackendClient() : null;
