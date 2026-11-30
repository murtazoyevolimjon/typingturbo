import { WebSocketServer } from 'ws';
import { parseMessage } from '../public/js/host/protocol.js';
import { handleClientMessage } from '../public/js/host/dispatch.js';

// WebSocket ulanishlari. Vaqt sinxroni: mijoz "ping" yuboradi, server o'z soatini qaytaradi.
export function attachWebSocket(httpServer, hub) {
  const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 });
  // ws kutubxonasi HTTP server xatosini (masalan, port band) shu yerga ham uzatadi; tinglovchi bo'lmasa dastur qulaydi.
  // Xatoning o'zini listen() qaytaradi (app.js).
  wss.on('error', () => {});

  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.ctx = null;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('error', () => {});
    ws.on('close', () => hub.disconnect(ws));
    ws.on('message', (data) => {
      const msg = parseMessage(data);
      if (msg) handleClientMessage(hub, ws, msg);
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
