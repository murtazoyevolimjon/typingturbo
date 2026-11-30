// Node serveri uchun matn manbasi: fayllar diskdan o'qiladi.
import fs from 'node:fs';
import path from 'node:path';
import { TextSource } from '../public/js/host/textsource.js';

export const textSourceFromDir = (dir) => new TextSource((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
