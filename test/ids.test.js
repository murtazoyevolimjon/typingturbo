import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Bir HTML shablon ichida bir xil id ikki marta uchrasa, querySelector birinchisini qaytaradi va
// matn noto'g'ri elementga chiziladi (poyga matn maydoni bo'sh qolgan xato shundan chiqqan edi).
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const duplicates = (text) => {
  const seen = new Set();
  const dup = [];
  for (const m of text.matchAll(/\bid="([\w-]+)"/g)) {
    if (seen.has(m[1])) dup.push(m[1]);
    seen.add(m[1]);
  }
  return dup;
};

test('HTML fayllarda id takrorlanmaydi', () => {
  for (const f of walk(PUBLIC).filter((p) => p.endsWith('.html'))) {
    assert.deepEqual(duplicates(fs.readFileSync(f, 'utf8')), [], path.basename(f));
  }
});

test('JS shablonlarida (`...`) id takrorlanmaydi', () => {
  for (const f of walk(path.join(PUBLIC, 'js')).filter((p) => p.endsWith('.js'))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/`([^`]*)`/gs)) {
      assert.deepEqual(duplicates(m[1]), [], `${path.relative(PUBLIC, f)}`);
    }
  }
});

test('race.js: matn konteyneri va hisoblagich turli id bilan', () => {
  const src = fs.readFileSync(path.join(PUBLIC, 'js', 'rooms', 'race.js'), 'utf8');
  assert.equal((src.match(/id="r-words"/g) || []).length, 1);
  assert.equal((src.match(/id="r-wordcount"/g) || []).length, 1);
});
