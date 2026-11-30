// Mijozdan kelgan bitta xabarni xona mantig'iga yo'naltiradi.
// Node WebSocket serveri ham, brauzerdagi host (WebRTC) ham shu bitta joydan o'tadi.
import { send } from './rooms.js';

// socket — { readyState, send(satr), ctx } ko'rinishidagi ulanish; msg — parseMessage() natijasi
export function handleClientMessage(hub, socket, msg) {
  switch (msg.t) {
    case 'ping': send(socket, { t: 'pong', c: msg.c, s: Date.now() }); break; // soat sinxroni
    case 'create': if (!socket.ctx) hub.create(socket, msg); break;
    case 'join': if (!socket.ctx) hub.join(socket, msg); break;
    default: if (socket.ctx) socket.ctx.room.handle(socket.ctx.player, msg);
  }
}
