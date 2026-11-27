// Poyga sahnasi demosi: 10 ta qurt tasodifiy tezlikda yuguradi (haqiqiy yozish yo'q).
import { Track } from './worm/track.js';
import { timeTrack, TARGET_WPM } from './worm/scale.js';
import { TURBO_WORDS } from './engine/typing.js';
import { formatClock } from './engine/timeparse.js';
import { SKINS, characterSvg } from './worm/skins.js';
import { initLang, applyI18n, onLangChange } from './i18n/index.js';
import { mountLangSwitch } from './ui/langswitch.js';
import { LANE_H } from './worm/worm.js';

const NAMES = ['Azizbek', 'Madina', 'Jasur', 'Dilnoza', 'Sardor', 'Malika', 'Bekzod', 'Zilola', 'Otabek', 'Nilufar'];
const DURATION = 30;
const TICK = 100; // ms
const $ = (id) => document.getElementById(id);

// 10 qator ekranga sig'sin (proyektor uchun)
const u = Math.max(0.4, Math.min(0.8, (window.innerHeight - 330) / (NAMES.length * LANE_H)));
const track = new Track($('track'), { u });
const { target, max } = timeTrack(DURATION);
let bots = [];
let timer = null;
let elapsed = 0;

function start() {
  clearInterval(timer);
  $('rank-card').hidden = true;
  track.setLanes(NAMES.map((name, i) => ({ id: i, name, skin: SKINS[i % SKINS.length].id, ease: 2.6 })));
  track.configure({ target: target / max, label: `${TARGET_WPM} wpm` });
  track.reset();
  bots = NAMES.map((name, i) => ({
    name, lane: track.lane(i),
    wpm: 25 + Math.random() * 65,   // qurtning tabiiy tezligi
    acc: 0.9 + Math.random() * 0.09, // so'zni xatosiz yozish ehtimoli
    chars: 0, word: 0, clean: 0, turbo: false,
  }));
  elapsed = 0;
  tick();
  timer = setInterval(tick, TICK);
}

function setClock() {
  const left = Math.max(0, DURATION - elapsed);
  $('clock').textContent = formatClock(left);
  $('timer').style.setProperty('--p', (left / DURATION).toFixed(3));
}

function tick() {
  setClock();
  if (elapsed >= DURATION) { finish(); return; }
  for (const b of bots) {
    const d = ((b.wpm * 5) / 60) * (TICK / 1000) * (0.8 + Math.random() * 0.4);
    b.chars += d;
    b.word += d;
    if (b.word >= 5.5) { // bitta so'z yozildi
      b.word -= 5.5;
      if (Math.random() > b.acc) {
        b.lane.hit();
        b.clean = 0;
        if (b.turbo) { b.turbo = false; b.lane.setTurbo(false); }
      } else if (++b.clean >= TURBO_WORDS && !b.turbo) {
        b.turbo = true;
        b.lane.setTurbo(true);
      }
    }
    b.lane.setFrac(b.chars / max);
  }
  elapsed += TICK / 1000;
}

function finish() {
  clearInterval(timer);
  const ranked = [...bots].sort((a, b) => b.chars - a.chars);
  const best = ranked[0].chars;
  $('rank').innerHTML = ranked.map((b, i) => `
    <li class="brow${i === 0 ? ' first' : ''}">
      <span class="medal m${i < 3 ? i + 1 : 'n'}">${i + 1}</span>
      <span class="pthumb">${characterSvg(SKINS[bots.indexOf(b) % SKINS.length].id, 58)}</span>
      <div class="bmain"><div class="bname">${b.name}</div><div class="bbar"><i style="width:${Math.round((b.chars / best) * 100)}%"></i></div></div>
      <div class="bnum"><b>${Math.round(b.chars / 5 / (DURATION / 60))}</b><small>wpm</small></div>
    </li>`).join('');
  $('rank-card').hidden = false;
}

initLang();
applyI18n();
mountLangSwitch($('lang-switch'));
onLangChange(() => applyI18n());
$('again').addEventListener('click', start);
document.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); start(); } });
window.addEventListener('resize', () => track.resize());
start();
