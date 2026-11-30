import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { staticHandler } from './static.js';
import { attachWebSocket } from './ws.js';
import { Hub } from '../public/js/host/rooms.js';
import { textSourceFromDir } from './textsource.js';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data'); // matnlar public ichida: statik hostingda (Vercel) ham yuklanadi

export function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
    }
  }
  return out;
}

// hubOptions: sinov uchun qisqa vaqtlar (countdownMs, graceMs, ...)
export function createApp(hubOptions = {}) {
  const hub = new Hub({ text: textSourceFromDir(DATA), ...hubOptions });
  const server = http.createServer((req, res) => {
    // LAN manzillari: host localhost orqali kirsa ham o'quvchilarga to'g'ri havola ko'rsatish uchun
    if (req.url === '/info') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ lan: lanAddresses(), port: server.address()?.port }));
      return;
    }
    staticHandler(req, res);
  });
  const wss = attachWebSocket(server, hub);
  const sweeper = setInterval(() => hub.sweep(), 30000);
  sweeper.unref();

  return {
    hub,
    server,
    listen: (port, host = '0.0.0.0') => new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => resolve(server.address().port));
    }),
    close: () => new Promise((resolve) => {
      clearInterval(sweeper);
      for (const room of [...hub.rooms.values()]) room.destroy();
      for (const ws of wss.clients) ws.terminate();
      wss.close(() => server.close(() => resolve()));
    }),
  };
}
