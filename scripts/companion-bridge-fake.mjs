#!/usr/bin/env node
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const file = process.argv[2];
if (!file) throw new Error('Usage: node scripts/companion-bridge-fake.mjs <bridge-events.jsonl> [port]');
const port = Number(process.argv[3] ?? 47812);
const frames = (await readFile(file, 'utf8')).split(/\r?\n/).filter(Boolean).map((line) => JSON.parse(line));
const events = frames.filter((frame) => frame.type === 'event');
const started = events.find((event) => event.kind === 'instance_started');
const meeting = started?.meeting ?? null;
const users = new Map();
for (const event of events) {
  if (event.kind !== 'users') continue;
  if (event.action === 'sync_all') { users.clear(); for (const user of event.users ?? []) users.set(String(user.userId), user); }
  if (event.action === 'add' || event.action === 'update') for (const user of event.users ?? []) users.set(String(user.userId), { ...users.get(String(user.userId)), ...user });
  if (event.action === 'left') for (const user of event.users ?? []) users.delete(String(user.userId));
}
const state = { type: 'state', meeting, participants: [...users.values()], seqHead: Math.max(0, ...events.map((event) => event.seq ?? 0)), at: Date.now() };

function send(socket, value) {
  const payload = Buffer.from(JSON.stringify(value));
  const head = payload.length < 126 ? Buffer.from([0x81, payload.length]) : Buffer.from([0x81, 126, payload.length >> 8, payload.length & 255]);
  socket.write(Buffer.concat([head, payload]));
}

function decode(buffer) {
  if (buffer.length < 2) return null;
  const masked = Boolean(buffer[1] & 0x80);
  let length = buffer[1] & 0x7f;
  let offset = 2;
  if (length === 126) { if (buffer.length < 4) return null; length = buffer.readUInt16BE(2); offset = 4; }
  if (length === 127 || buffer.length < offset + (masked ? 4 : 0) + length) return null;
  let mask;
  if (masked) { mask = buffer.subarray(offset, offset + 4); offset += 4; }
  const body = Buffer.from(buffer.subarray(offset, offset + length));
  if (mask) for (let index = 0; index < body.length; index += 1) body[index] ^= mask[index % 4];
  return { text: body.toString('utf8'), rest: buffer.subarray(offset + length) };
}

const server = createServer((_request, response) => { response.writeHead(404).end('WebSocket bridge only'); });
server.on('upgrade', (request, socket) => {
  if (request.url !== '/bridge' || !request.headers['sec-websocket-key']) { socket.end('HTTP/1.1 404 Not Found\r\n\r\n'); return; }
  const accept = createHash('sha1').update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  let buffer = Buffer.alloc(0);
  const currentId = meeting?.instanceId ?? events[0]?.instanceId ?? null;
  send(socket, { type: 'hello', protocol: 1, companionVersion: 'fake', connected: true, instanceId: currentId, seqHead: state.seqHead });
  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    let decoded;
    while ((decoded = decode(buffer))) {
      buffer = decoded.rest;
      const requestFrame = JSON.parse(decoded.text);
      if (requestFrame.type === 'subscribe') {
        send(socket, state);
        const sameInstance = requestFrame.instanceId === currentId;
        for (const event of events) if (!sameInstance || event.seq > (requestFrame.sinceSeq ?? 0)) send(socket, event);
      } else if (requestFrame.type === 'request') {
        const result = requestFrame.method === 'getState' ? state
          : requestFrame.method === 'getParticipants' ? [...users.values()].filter((user) => !user.waitingRoom)
          : requestFrame.method === 'getWaitingRoom' ? [...users.values()].filter((user) => user.waitingRoom)
          : { submitted: true };
        send(socket, { type: 'reply', id: requestFrame.id, ok: true, result });
      }
    }
  });
});
server.listen(port, '127.0.0.1', () => console.log(`Fake AttendFlow bridge at ws://127.0.0.1:${port}/bridge`));
