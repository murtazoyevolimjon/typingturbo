import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server/app.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Matnlar public/data ichida bo'lishi shart: Vercel kabi statik hostingda faqat public papkasi beriladi
// (data/ tashqarida bo'lganda sayt "Matnlar yuklanmadi" deb turib qolgan edi).
test('matn fayllari public/data ichida va serverdan /data/... orqali beriladi', async () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'data')), 'data/ papkasi public tashqarisida qolmasin');
  const app = createApp();
  const port = await app.listen(0, '127.0.0.1');
  try {
    const meta = await (await fetch(`http://127.0.0.1:${port}/data/meta.json`)).json();
    assert.ok(meta.languages.length >= 3);
    for (const l of meta.languages) {
      for (const f of [l.words, l.quotes]) {
        const r = await fetch(`http://127.0.0.1:${port}/data/${f}`);
        assert.equal(r.status, 200, f);
        await r.arrayBuffer();
      }
    }
    // papkadan chiqib ketish yo'q
    const bad = await fetch(`http://127.0.0.1:${port}/..%2Fpackage.json`);
    assert.ok([400, 403, 404].includes(bad.status));
    await bad.arrayBuffer();
  } finally {
    await app.close();
  }
});

test("port band bo'lsa server qulamaydi, tushunarli xato qaytaradi (npm start ikki marta)", async () => {
  const first = createApp();
  const port = await first.listen(0, '127.0.0.1');
  const second = createApp();
  try {
    await assert.rejects(second.listen(port, '127.0.0.1'), { code: 'EADDRINUSE' });
  } finally {
    await second.close();
    await first.close();
  }
});

test('sahifa Chrome tarjimasidan himoyalangan (o\'zbekcha matn buzilmasin)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8');
  assert.match(html, /<html[^>]*translate="no"/);
  assert.match(html, /<meta name="google" content="notranslate">/);
});
