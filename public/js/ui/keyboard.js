// Ekrandagi klaviatura va uning ustidagi yarim shaffof qo'llar. Barmoqlar asosiy qatorda turadi,
// faol barmoq keyingi tugmaga cho'ziladi va yonadi.
import { LAYOUT, HOME_KEYS, fingerOf, targetFor, baseKey } from '../engine/fingers.js';

const MOD_LABEL = { tab: 'Tab', caps: 'Caps', enter: 'Enter', back: '⌫', shiftL: 'Shift', shiftR: 'Shift', space: '' };

// Qo'llar chiziladigan koordinatalar: klaviatura 300 × 96 birlik (30 ustun × 10, 5 qator × 19.2)
const VW = 300;
const VH = 96;
const ROW_Y = 48; // asosiy qator (A S D F ... ) markazi
// barmoq: [tugma markazi (uchi) x, y, kaft tomondagi asosi x, y]
const FINGER = {
  0: [50, ROW_Y, 60, 95], 1: [70, ROW_Y, 76, 99], 2: [90, ROW_Y, 92, 101], 3: [110, ROW_Y, 107, 99],
  4: [128, 85, 104, 106],
  // o'ng qo'l — chap qo'lning x = 140 atrofidagi aksi: J K L ; ustida turadi
  5: [152, 85, 176, 106],
  6: [170, ROW_Y, 173, 99], 7: [190, ROW_Y, 188, 101], 8: [210, ROW_Y, 204, 99], 9: [230, ROW_Y, 220, 95],
};
export function keyboardHtml() {
  const rows = LAYOUT.map((r) => `<div class="kb-row">${r.map((c) => {
    if (c.gap) return `<i class="kb-gap" style="grid-column: span ${c.gap}"></i>`;
    const f = fingerOf(c.k === 'space' ? ' ' : c.k);
    const label = c.mod ? MOD_LABEL[c.k] : c.k.toUpperCase();
    const cls = ['key', f !== null ? `f${f}` : '', c.mod ? 'mod' : '', HOME_KEYS.includes(c.k) ? 'home' : '', c.k === 'f' || c.k === 'j' ? 'bump' : ''];
    return `<i class="${cls.filter(Boolean).join(' ')}" data-k="${c.k}" style="grid-column: span ${c.w}">${label}</i>`;
  }).join('')}</div>`).join('');
  const fingers = Object.entries(FINGER).map(([f, [tx, ty, bx, by]]) =>
    `<line class="fg f${f}" data-f="${f}" data-tx="${tx}" data-ty="${ty}" x1="${bx}" y1="${by}" x2="${tx}" y2="${ty}"/>`).join('');
  const hands = `<svg class="kb-hands" viewBox="0 0 ${VW} ${VH}" preserveAspectRatio="none" aria-hidden="true">
    <ellipse class="palm" cx="86" cy="108" rx="40" ry="13"/><ellipse class="palm" cx="194" cy="108" rx="40" ry="13"/>${fingers}</svg>`;
  return `<div class="kb" aria-hidden="true">${rows}${hands}</div>`;
}

// Tugma va qo'llarni boshqaradi
export class KeyHints {
  constructor(root) {
    this.root = root;
    this.target = null;
  }

  _key(k) { return this.root.querySelector(`.key[data-k="${CSS.escape(k)}"]`); }
  _finger(f) { return this.root.querySelector(`.fg[data-f="${f}"]`); }

  clear() {
    for (const el of this.root.querySelectorAll('.target, .on')) el.classList.remove('target', 'on');
    for (const el of this.root.querySelectorAll('.fg[transform]')) el.removeAttribute('transform'); // barmoqlar o'z joyiga qaytadi
    this.target = null;
  }

  // Barmoqni tugma ustiga siljitadi (butun barmoq bir xil uzunlikda qoladi)
  _reach(f, keyEl) {
    const line = this._finger(f);
    const kb = this.root.querySelector('.kb');
    if (!line || !kb || !keyEl) return;
    const kr = kb.getBoundingClientRect();
    const r = keyEl.getBoundingClientRect();
    if (!kr.width || !kr.height) return;
    const x = ((r.left + r.width / 2 - kr.left) / kr.width) * VW;
    const y = ((r.top + r.height / 2 - kr.top) / kr.height) * VH;
    const dx = x - Number(line.dataset.tx);
    const dy = y - Number(line.dataset.ty);
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) line.setAttribute('transform', `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
  }

  // ch — keyingi bosilishi kerak bo'lgan belgi; { key, finger, shift } qaytaradi
  show(ch) {
    this.clear();
    const tg = ch === undefined ? null : targetFor(ch);
    if (!tg) return null;
    const keyEl = this._key(tg.key);
    keyEl?.classList.add('target');
    this._finger(tg.finger)?.classList.add('on');
    this._reach(tg.finger, keyEl);
    if (tg.shift) {
      const sEl = this._key(tg.shift);
      sEl?.classList.add('target', 'shift-hint');
      const sf = tg.finger <= 4 ? 9 : 0; // qarama-qarshi qo'l jimjilog'i Shift'ni bosadi
      this._finger(sf)?.classList.add('on');
      this._reach(sf, sEl);
    }
    this.target = tg;
    return tg;
  }

  // Bir nechta belgi birdan (yangi dars tugmalari) va ularning barmoqlari yoritiladi
  showMany(chars) {
    this.clear();
    for (const ch of chars) {
      const tg = targetFor(ch);
      if (!tg) continue;
      this._key(tg.key)?.classList.add('target');
      if (tg.shift) this._key(tg.shift)?.classList.add('target', 'shift-hint');
      this._finger(tg.finger)?.classList.add('on');
    }
  }

  // Bitta barmoq va uning hamma tugmalari (Xarita va Sinov); bosh barmoq — probel
  showFinger(f, withKeys = true) {
    this.clear();
    this._finger(f)?.classList.add('on');
    if (!withKeys) return;
    const sel = f === 4 || f === 5 ? '.key[data-k="space"]' : `.key.f${f}`;
    for (const el of this.root.querySelectorAll(sel)) el.classList.add('target');
  }

  // Bitta tugmani tanlangan qilib belgilaydi (Xarita)
  select(k) {
    for (const el of this.root.querySelectorAll('.key.sel')) el.classList.remove('sel');
    if (k) this._key(k)?.classList.add('sel');
  }

  // Bosilgan tugma qisqa vaqt yashil (to'g'ri) yoki qizil (xato) yonadi
  press(ch, ok) {
    const el = this._key(baseKey(ch).key);
    if (!el) return;
    const cls = ok ? 'hit' : 'miss';
    el.classList.remove('hit', 'miss');
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 220);
  }
}
