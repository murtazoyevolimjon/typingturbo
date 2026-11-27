// Matn ko'rinishi: so'zlar bir marta chiziladi, keyin faqat o'zgargan harfning class'i yangilanadi.
// Satrlar tepaga transform bilan suriladi (3 satr ko'rinadi).
export class TextView {
  constructor({ viewport, words, caret }) {
    this.viewport = viewport;
    this.words = words;
    this.caret = caret;
    this.els = [];
    this.scrollY = 0;
    this.lineH = 0;
    this.minIdx = 0; // ekrandan chiqib ketgan so'zlardan keyingi birinchi indeks
  }

  setWords(list) {
    this.els = [];
    this.curEl = null;
    this.scrollY = 0;
    this.minIdx = 0;
    this.words.style.transform = '';
    const frag = document.createDocumentFragment();
    this._build(list, frag);
    this.words.replaceChildren(this.caret, frag);
    this.measure();
  }

  appendWords(list) {
    const frag = document.createDocumentFragment();
    this._build(list, frag);
    this.words.appendChild(frag);
  }

  _build(list, parent) {
    for (const w of list) {
      const el = document.createElement('div');
      el.className = 'word';
      for (let k = 0; k < w.length; k++) {
        const s = document.createElement('span');
        s.textContent = w[k];
        el.appendChild(s);
      }
      this.els.push(el);
      parent.appendChild(el);
    }
  }

  measure() {
    const first = this.els[0];
    if (!first) return;
    this.lineH = first.getBoundingClientRect().height;
    const letter = first.firstChild;
    if (letter) this.caret.style.height = `${letter.getBoundingClientRect().height}px`;
  }

  // Faqat o'zgargan harflarning class'i yangilanadi.
  paint(i, word, typed, passed) {
    const el = this.els[i];
    if (!el) return;
    const extra = Math.max(0, typed.length - word.length);
    const want = word.length + extra;
    while (el.childNodes.length > want) el.lastChild.remove();
    while (el.childNodes.length < want) el.appendChild(document.createElement('span'));
    for (let k = 0; k < want; k++) {
      const s = el.childNodes[k];
      let cls = '';
      if (k < typed.length) {
        if (k >= word.length) {
          cls = 'x';
          if (s.textContent !== typed[k]) s.textContent = typed[k];
        } else {
          cls = typed[k] === word[k] ? 'ok' : 'bad';
        }
      } else if (passed) {
        cls = 'miss';
      }
      if (s.className !== cls) s.className = cls;
    }
    el.classList.toggle('err', passed && typed !== word);
  }

  moveCaret(i, typedLen) {
    const el = this.els[i];
    if (!el) return;
    if (this.curEl !== el) { // joriy so'z ajralib turadi
      this.curEl?.classList.remove('cur');
      el.classList.add('cur');
      this.curEl = el;
    }
    this._scrollTo(el);
    const kids = el.childNodes;
    let k = kids[typedLen];
    let x;
    if (k) {
      x = k.offsetLeft;
    } else {
      k = kids[kids.length - 1];
      x = k.offsetLeft + k.offsetWidth;
    }
    this.caret.style.transform = `translate(${x}px, ${k.offsetTop}px)`;
  }

  _scrollTo(el) {
    if (el.offsetTop - this.scrollY < this.lineH * 2 - 1) return;
    this._setScroll(el.offsetTop - this.lineH);
  }

  _setScroll(y) {
    this.scrollY = y;
    this.words.style.transform = y ? `translateY(${-y}px)` : '';
    while (this.minIdx < this.els.length - 1 && this.els[this.minIdx].offsetTop < y - 1) this.minIdx++;
  }

  // Shrift o'lchami yoki oyna o'zgargandan keyin qayta hisoblash.
  relayout(i, typedLen) {
    this.measure();
    this.minIdx = 0;
    const el = this.els[i];
    this._setScroll(el ? Math.max(0, el.offsetTop - this.lineH) : 0);
    this.moveCaret(i, typedLen);
  }

  setIdle(idle) { this.caret.classList.toggle('idle', idle); }
}
