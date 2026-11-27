import { WebSocketServer } from 'ws';
import { parseMessage } from './protocol.js';
import { send } from './rooms.js';

// WebSocket ulanishlari. Vaqt sinxroni: mijoz "ping" yuboradi, server o'z soatini qaytaradi.
export function attachWebSocket(httpServer, hub) {
  const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 });

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.ctx = null;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('error', () => {});
    ws.on('close', () => hub.disconnect(ws));
    ws.on('message', (data) => {
      const msg = parseMessage(data);
      if (!msg) return;
      switch (msg.t) {
        case 'ping': send(ws, { t: 'pong', c: msg.c, s: Date.now() }); break;
        case 'create': if (!ws.ctx) hub.create(ws, msg); break;
        case 'join': if (!ws.ctx) hub.join(ws, msg); break;
        default: if (ws.ctx) ws.ctx.room.handle(ws.ctx.player, msg);
      }
    });
  });

  // o'lik ulanishlarni topish
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 15000);
  wss.on('close', () => clearInterval(beat));
  return wss;
}
