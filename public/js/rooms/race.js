// Poyga ekrani. O'yinchi: faqat o'z qurti va matni. Kuzatuvchi-host: hamma qurt jonli (server faqat unga progress yuboradi).
// Hisob-kitob brauzerda; serverga har ~1 soniyada yengil progress, oxirida bir marta natija ketadi.
import { Session } from '../engine/typing.js';
import { keyAction, applyAction } from '../engine/keys.js';
import { summarize } from '../engine/stats.js';
import { TextView } from '../ui/text-view.js';
import { applyFontTo } from '../ui/font.js';
import { esc } from '../ui/esc.js';
import { icon } from '../ui/icons.js';
import { formatClock, shortDuration } from '../engine/timeparse.js';
import { Track } from '../worm/track.js';
import { isModalOpen } from '../ui/modal.js';
import { timeTrack, fracOf, TARGET_WPM } from '../worm/scale.js';
import { t } from '../i18n/index.js';
import * as sound from '../ui/sound.js';

export class Race {
  // msg — serverdan kelgan "round" xabari; racers — [{ id, name }]
  constructor({ root, net, fontSize, msg, spectator, canStop, myName, mySkin, racers }) {
    this.root = root;
    this.net = net;
    this.fontSize = fontSize;
    this.spectator = spectator;
    this.canStop = canStop;
    this.myName = myName;
    this.mySkin = mySkin;
    this.racers = racers;
    this.round = msg.round;
    this.startAt = msg.startAt;
    this.endAt = msg.endAt;
    this.time = msg.settings.time;
    this.words = msg.words || [];
    this.trackMax = timeTrack(this.time).max;
    this.phase = 'wait'; // wait (3-2-1) -> run -> done
    this.snaps = [];
    this.sec = 0;
    this.payload = null;
    this.finishedInfo = null;
    this.lastCount = null;

    // Poyga paytida ortiqcha elementlar (sarlavha, menyu) yashiriladi va sahifa tepaga qaytadi —
    // kichik ekranda ham yoziladigan matn maydoni albatta ko'rinib turishi uchun.
    document.body.dataset.race = spectator ? 'spectator' : 'player';
    window.scrollTo(0, 0);
    this.mount();
    this.onKey = (e) => this.key(e);
    this.onResize = () => this.relayout();
    document.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', this.onResize);
    this.ticker = setInterval(() => this.tick(), 50);
    this.tick();
  }

  q(sel) { return this.root.querySelector(sel); }

  mount() {
    this.root.innerHTML = `
      <section class="arena race">
        <div class="arena-head">
          <div class="chips">
            <span class="chip strong">${this.spectator ? icon('eye', 14) + ' ' + t('race.spectator') : t('race.title')}</span>
            <span class="chip">${shortDuration(this.time)}</span>
            ${this.spectator ? `<span class="chip">${t('race.n', { n: this.racers.length })}</span>` : ''}
          </div>
          <div class="race-tools">
            ${this.canStop ? `<button type="button" id="r-stop" class="btn">${icon('stop', 16)} ${t('race.stop')}${this.spectator ? ' <kbd>Esc</kbd>' : ''}</button>` : ''}
            ${this.spectator ? '' : `<span class="chip words-chip" id="r-wordcount" title="${t('live.words.title', { n: 0, total: 0 })}">${t('live.words', { n: 0 })}</span>`}
            <div class="timer" id="r-timer" style="--p:1" title="${t('arena.timeLeft')}"><span id="r-clock">${formatClock(this.time)}</span></div>
          </div>
        </div>
        <div class="scene">
          <div id="r-count" class="race-count"></div>
          <svg id="r-track" class="track" aria-hidden="true"></svg>
        </div>
        ${this.spectator ? '' : `<div class="paper"><div id="r-viewport" class="viewport"><div id="r-words" class="words"><div id="r-caret" class="idle"></div></div></div></div>`}
        <div id="r-wait" class="race-wait" hidden></div>
      </section>`;

    const svg = this.q('#r-track');
    const target = timeTrack(this.time).target / this.trackMax;
    if (this.spectator) {
      // proyektorda hamma qurt aylantirmasdan ko'rinadi (oyna o'lchami o'zgarsa qayta hisoblanadi)
      const fitHeight = () => window.innerHeight - (svg.getBoundingClientRect().top + window.scrollY) - 40;
      this.track = new Track(svg, { fitHeight });
      this.track.setLanes(this.racers.map((r) => ({ id: r.id, name: r.name, skin: r.skin, ease: 2.2 })));
    } else {
      this.track = new Track(svg, { u: window.innerWidth < 640 ? 1 : 1.2 });
      this.track.setLanes([{ id: 'me', name: this.myName, skin: this.mySkin }]);
      this.me = this.track.lane('me');
    }
    this.track.configure({ target, label: `${TARGET_WPM} wpm` });
    this.track.reset();

    if (!this.spectator) {
      const vp = this.q('#r-viewport');
      applyFontTo(vp, this.fontSize);
      this.view = new TextView({ viewport: vp, words: this.q('#r-words'), caret: this.q('#r-caret') });
      this.view.setWords(this.words);
      this.view.moveCaret(0, 0);
      this.session = new Session(this.words.slice(), { endOnLast: false });
    }
    this.q('#r-stop')?.addEventListener('click', () => this.stop());
  }

  relayout() {
    if (this.view) {
      applyFontTo(this.q('#r-viewport'), this.fontSize);
      this.view.relayout(this.session.idx, this.session.typed[this.session.idx].length);
    }
    this.track.resize();
  }

  stop() {
    if (this.phase === 'done') return;
    this.net.send({ t: 'stop' });
    const b = this.q('#r-stop');
    if (b) b.disabled = true;
  }

  // ---------- vaqt ----------
  tick() {
    const now = this.net.serverNow();
    const toStart = this.startAt - now;
    this.showCount(toStart);

    if (this.phase === 'wait' && toStart <= 0) {
      this.phase = 'run';
      if (!this.spectator) {
        document.body.classList.add('typing');
        this.view.setIdle(false);
      }
    }
    if (this.phase !== 'run') return;

    const elapsed = (now - this.startAt) / 1000;
    const dur = (this.endAt - this.startAt) / 1000;
    this.setClock(Math.max(0, dur - elapsed), dur);

    // har soniyada: snapshot va yengil progress
    while (this.sec < Math.min(Math.floor(elapsed), Math.floor(dur))) {
      this.sec++;
      if (this.session) {
        this.session.sampleTo(this.sec);
        this.snaps.push(this.session.progressChars());
        this.net.send({ t: 'progress', round: this.round, chars: this.session.progressChars(), turbo: this.session.turbo });
      }
    }
    if (now >= this.endAt) this.end(dur);
  }

  setClock(left, total) {
    this.q('#r-clock').textContent = formatClock(left);
    this.q('#r-timer').style.setProperty('--p', (total > 0 ? left / total : 0).toFixed(3));
  }

  showCount(toStart) {
    let txt = '';
    if (toStart > 3000) txt = t('race.ready');
    else if (toStart > 0) txt = String(Math.ceil(toStart / 1000));
    else if (toStart > -700) txt = t('race.go');
    if (txt === this.lastCount) return;
    this.lastCount = txt;
    const el = this.q('#r-count');
    el.textContent = txt;
    el.classList.toggle('word', !/^\d$/.test(txt));
    el.hidden = !txt;
    el.classList.remove('pop');
    void el.offsetWidth; // animatsiyani qayta ishga tushirish
    el.classList.add('pop');
    if (/^\d$/.test(txt) || txt === t('race.go')) sound.tick(txt === t('race.go'));
  }

  // ---------- yozish ----------
  key(e) {
    if (isModalOpen()) return; // ochiq oyna (sozlamalar, tasdiqlash) paytida yozuv ham, Esc ham poygaga ta'sir qilmaydi
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (this.spectator) {
      if (e.key === 'Escape' && this.canStop) { e.preventDefault(); this.stop(); }
      return;
    }
    if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); return; } // poygada qayta boshlash yo'q
    const a = keyAction(e);
    if (!a) return;
    e.preventDefault();
    if (this.phase !== 'run') return;

    const r = applyAction(this.session, a, performance.now());
    if (!r) return;
    if (a.kind === 'space' || a.kind === 'char') sound.key(r.ok);
    const s = this.session;
    for (const i of r.paint) this.view.paint(i, s.words[i], s.typed[i], i < s.idx);
    this.view.moveCaret(s.idx, s.typed[s.idx].length);
    s.minIdx = this.view.minIdx;
    const words = this.q('#r-wordcount');
    if (words && words.dataset.n !== String(s.correctWords)) {
      words.dataset.n = s.correctWords;
      words.innerHTML = t('live.words', { n: s.correctWords });
      words.title = t('live.words.title', { n: s.correctWords, total: s.wordCounts().typed });
    }
    if (r.wrong) this.me.hit();
    if (r.turbo) { this.me.setTurbo(r.turbo === 'on'); if (r.turbo === 'on') sound.turbo(); }
    this.me.setFrac(fracOf(s.progressChars(), this.trackMax));
  }

  // ---------- tugash ----------
  end(dur) {
    if (this.phase === 'done') return;
    this.phase = 'done';
    clearInterval(this.ticker);
    document.body.classList.remove('typing');
    this.setClock(0, 1);
    this.q('#r-count').hidden = true;
    const stopBtn = this.q('#r-stop');
    if (stopBtn) stopBtn.disabled = true;

    if (!this.spectator) {
      const s = this.session;
      s.finished = true;
      s.sampleTo(Math.floor(dur));
      const d = s.exportData(dur);
      const res = summarize(d);
      this.snaps.push(s.progressChars());
      this.payload = {
        t: 'finish',
        round: this.round,
        result: {
          wpm: res.wpm, raw: res.raw, acc: res.acc, correctChars: d.correctChars,
          correct: res.counts.correct, incorrect: res.counts.incorrect, extra: res.counts.extra, missed: res.counts.missed,
          keys: res.keys, wrongKeys: res.wrongKeys,
        },
        snaps: this.snaps,
      };
      this.net.send(this.payload);
    }
    this.renderWait();
  }

  // Ulanish qaytganda natija yetib bormagan bo'lsa qayta yuboriladi.
  resend() {
    if (this.payload) this.net.send(this.payload);
  }

  // ---------- serverdan ----------
  onLive(msg) {
    if (!this.spectator || msg.round !== this.round) return;
    for (const p of msg.p) {
      const lane = this.track.lane(p.id);
      if (!lane) continue;
      lane.setFrac(fracOf(p.chars, this.trackMax));
      lane.setTurbo(p.turbo);
    }
  }

  onStop(msg) {
    if (msg.round === this.round) this.endAt = msg.endAt;
  }

  onFinished(msg) {
    this.finishedInfo = msg;
    this.renderWait();
  }

  // Faqat umumiy hisoblagich va tugatganlarning ismi
  renderWait() {
    if (this.phase !== 'done') return;
    const info = this.finishedInfo;
    const total = info ? info.total : this.racers.length;
    const names = info ? info.finished.map((f) => `<span class="chip">${esc(f.name)}</span>`).join('') : '';
    const el = this.q('#r-wait');
    el.hidden = false;
    el.innerHTML = `<div class="wait-line"><i class="pulse"></i> ${t('race.wait', { n: info ? info.finished.length : 0, total })}</div><div class="chips">${names}</div>`;
  }

  dispose() {
    clearInterval(this.ticker);
    document.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onResize);
    document.body.classList.remove('typing');
    delete document.body.dataset.race;
  }
}
