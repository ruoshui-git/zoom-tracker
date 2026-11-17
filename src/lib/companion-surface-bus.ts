const group = new URLSearchParams(location.search).get('windowId') ?? 'default';
const CHANNEL = `attendflow-companion-surfaces-v1:${group}`;
let channel: BroadcastChannel | null = null;
const listeners = new Set<(message: any) => void>();

function getChannel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = (event) => listeners.forEach((listener) => listener(event.data));
  }
  return channel;
}

export function postCompanionSurfaceMessage(message: unknown) {
  getChannel()?.postMessage(message);
}

export function subscribeCompanionSurfaceMessages(listener: (message: any) => void) {
  listeners.add(listener);
  getChannel();
  return () => listeners.delete(listener);
}
