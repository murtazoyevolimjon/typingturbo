// Ko'p o'yinchi rejimi: kirish, lobbi, poyga va natijalar ekranlari.
import { Net } from './net.js';
import { Race } from './race.js';
import { shortDuration } from '../engine/timeparse.js';
import { t } from '../i18n/index.js';
import { durationFeedback } from '../i18n/format.js';
import { openModal, openConfirm, closeModal } from '../ui/modal.js';
import { esc } from '../ui/esc.js';
import { icon } from '../ui/icons.js';
import { characterSvg, makeLook, DEFAULT_SKIN } from '../worm/skins.js';
import { openProfile } from '../ui/profile.js';
import { podiumHtml, celebrate } from '../ui/podium.js';
import { openCard } from '../ui/card.js';
import { levelFor } from '../engine/stats.js';
import { leaveRisk } from './leave.js';

const $ = (id) => document.getElementById(id);
const TIME_PRESETS = [15, 30, 60, 120];
const RULES = ['chars', 'wpm', 'wpm_acc'];
const SESSION_KEY = 'tq.room';
const WAKE_MS = 100000; // uxlab qolgan uzoqdagi server uyg'onishi uchun kutiladigan vaqt

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; }
}
function writeSession(v) {
  try { v ? sessionStorage.setItem(SESSION_KEY, JSON.stringify(v)) : sessionStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

// Server xato kodlarini joriy tilga o'giradi (noma'lum kod bo'lsa serverning matni)
const errText = (m) => {
  const key = `err.${m.code}`;
  const text = t(key);
  return text === key ? m.msg || m.code : text;
};

// S — sozlamalar obyekti (ism, shrift, ...); hooks: { onEnter(), onExit(), saveSettings() }
export function initRooms({ S, meta, hooks }) {
  const root = $('room');
  const net = new Net();
  let saved = readSession();   // { code, token, name }
  let room = null;             // serverdan kelgan xona holati
  let me = null;               // { id }
  let race = null;
  let results = null;
  let lanIp = null;
  let lastSettingsKey = '';
  let lastCode = '';
  let active = false;
  let offlineTimer = 0;        // server javob bermasa kirish ekranida sabab ko'rsatadi
  let waitTimer = 0;           // xona ochish/qo'shilish javobi kechiksa
  let screen = 'none';        // none | connecting | entry | lobby | race | results | busy
  let celebrated = '';        // konfetti har bir poyga natijasi uchun bir marta
  let party = null;           // ketayotgan bayramni to'xtatish funksiyasi
  const stopParty = () => { party?.(); party = null; };

  const mySkin = () => makeLook(S.skin || DEFAULT_SKIN, S.hat);
  const thumb = (skin, w = 64) => `<span class="pthumb">${characterSvg(skin, w)}</span>`;
  const isHost = () => room && me && room.hostId === me.id;
  const myPlayer = () => room?.players.find((p) => p.id === me?.id);
  const ruleLabel = (id) => t(`s.rule.${id}`);
  const langLabel = (l) => l.label.charAt(0).toUpperCase() + l.label.slice(1);

  // ---------- skelet ----------
  function frame() {
    const banner = $('room-banner');
    const text = banner && !banner.hidden ? banner.textContent : '';
    root.innerHTML = `
      <div class="room-top fade">
        <button type="button" data-a="exit" class="link">${icon('back', 16)} ${t('room.back')}</button>
        <span id="room-banner" class="banner" hidden></span>
      </div>
      <div id="room-body"></div>`;
    if (text) showBanner(text);
  }
  const body = () => $('room-body');

  function showBanner(text) {
    const b = $('room-banner');
    if (!b) return;
    b.textContent = text || '';
    b.hidden = !text;
  }

  function flash(text) {
    showBanner(text);
    setTimeout(() => { if ($('room-banner')?.textContent === text) showBanner(''); }, 5000);
  }

  // ---------- kirish ----------
  function hashCode() {
    const m = /^#xona=(\d{4})$/.exec(location.hash);
    return m ? m[1] : '';
  }

  // Til almashganda yozilgan qiymatlar yo'qolmasligi uchun
  function entryValues() {
    const v = (id) => $(id)?.value ?? '';
    return { name1: v('e-name1'), name2: v('e-name2'), code: v('e-code'), watch: root.querySelector('input[name=role][value=watch]')?.checked };
  }

  function renderEntry(error = '', keep = null) {
    stopParty();
    screen = 'entry';
    const name = S.name || '';
    const k = keep || { name1: name, name2: name, code: hashCode() || lastCode, watch: false };
    body().innerHTML = `
      <div class="entry">
        <section class="card pad entry-card">
          <span class="card-icon">${icon('plus', 22)}</span>
          <h2>${t('e.create.title')}</h2>
          <p class="muted">${t('e.create.sub')}</p>
          <label class="field"><span>${t('e.name')}</span><input id="e-name1" maxlength="16" autocomplete="off" value="${esc(k.name1)}"></label>
          <div class="choice">
            <label class="opt"><input type="radio" name="role" value="play"${k.watch ? '' : ' checked'}><span><b>${t('e.role.play')}</b><small>${t('e.role.play.sub')}</small></span></label>
            <label class="opt"><input type="radio" name="role" value="watch"${k.watch ? ' checked' : ''}><span><b>${t('e.role.watch')}</b><small>${t('e.role.watch.sub')}</small></span></label>
          </div>
          <button type="button" class="btn primary" data-a="create">${t('e.create.btn')}</button>
        </section>
        <section class="card pad entry-card">
          <span class="card-icon alt">${icon('join', 22)}</span>
          <h2>${t('e.join.title')}</h2>
          <p class="muted">${t('e.join.sub')}</p>
          <label class="field"><span>${t('e.code')}</span><input id="e-code" class="code-input" inputmode="numeric" maxlength="4" placeholder="0000" autocomplete="off" value="${esc(k.code)}"></label>
          <label class="field"><span>${t('e.name')}</span><input id="e-name2" maxlength="16" autocomplete="off" value="${esc(k.name2)}"></label>
          <button type="button" class="btn primary" data-a="join">${t('e.join.btn')}</button>
        </section>
      </div>
      <p id="e-err" class="form-err">${esc(error)}</p>`;
    if (!keep) (hashCode() ? $('e-name2') : $('e-name1')).focus();
  }

  function rememberName(name) {
    S.name = name;
    hooks.saveSettings();
  }

  function doCreate() {
    const name = $('e-name1').value.trim();
    if (!name) { entryMsg(t('e.err.name')); return; }
    rememberName(name);
    const plays = root.querySelector('input[name=role]:checked').value === 'play';
    saved = { code: null, token: null, name, creating: { name, plays } };
    if (!net.send({ t: 'create', name, plays, skin: mySkin() })) offline(); else waiting();
  }

  function doJoin() {
    const code = $('e-code').value.trim();
    const name = $('e-name2').value.trim();
    if (!/^\d{4}$/.test(code)) { entryMsg(t('e.err.code')); return; }
    if (!name) { entryMsg(t('e.err.name')); return; }
    rememberName(name);
    lastCode = code;
    saved = { code, token: null, name };
    if (!net.send({ t: 'join', code, name, skin: mySkin() })) offline(); else waiting();
  }

  // kirish ekranidagi xabar: xato (qizil) yoki holat (kulrang)
  function entryMsg(text, info = false) {
    const el = $('e-err');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('info', info);
  }

  // server javob bermayotganda ko'rsatiladigan xabar
  const offlineKey = () => (net.remote ? 'err.server' : 'e.err.offline');

  // javob kelguncha holat ko'rsatiladi (brauzerlararo ulanish bir necha soniya olishi mumkin)
  function waiting() {
    // uzoqdagi bepul server uxlab qolgan bo'lsa, uyg'onishi bir daqiqacha cho'ziladi
    const waking = net.remote && !net.connected;
    entryMsg(t(waking ? 'e.waking' : 'e.connecting'), true);
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => {
      if (active && screen === 'entry' && $('e-err')?.classList.contains('info')) entryMsg(t(net.p2pMode ? 'err.p2p' : offlineKey()));
    }, waking ? WAKE_MS : 25000);
  }

  // Server bilan aloqa yo'q
  function offline() {
    saved = null;
    net.connect();
    entryMsg(t(offlineKey()));
  }

  // ---------- lobbi ----------
  async function loadLan() {
    // LAN manzili faqat localhost orqali kirilganda kerak; internetdagi saytda /info yo'q
    if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return;
    try {
      const info = await (await fetch('/info')).json();
      lanIp = info.lan?.[0] ? { ip: info.lan[0], port: info.port } : null;
    } catch { lanIp = null; }
  }

  function joinLink() {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const origin = local && lanIp ? `http://${lanIp.ip}:${lanIp.port}` : location.origin;
    return `${origin}/#xona=${room.code}`;
  }

  function renderLobby() {
    stopParty();
    screen = 'lobby';
    results = null;
    lastSettingsKey = '';
    body().innerHTML = `
      <div class="lobby">
        <section class="ticket">
          <div class="ticket-main">
            <span class="eyebrow">${t('l.code')}</span>
            <div class="code">${[...room.code].map((d) => `<i>${esc(d)}</i>`).join('')}</div>
          </div>
          <div class="ticket-link">
            <span class="eyebrow">${t('l.link')}</span>
            <div class="linkrow">
              <input id="lb-link" readonly value="${esc(joinLink())}">
              <button type="button" class="btn" data-a="copy">${icon('copy', 16)} ${t('l.copy')}</button>
            </div>
          </div>
        </section>
        ${net.hosting ? `<p class="p2p-note">${t('l.p2p.note')}</p>` : ''}
        <section class="card pad players-card">
          <div class="card-head"><h3>${t('l.players')}</h3><span class="count" id="lb-count"></span></div>
          <ul id="lb-players" class="players"></ul>
        </section>
        <section class="card pad" id="lb-settings"></section>
      </div>
      <div class="actions" id="lb-actions"></div>`;
    updateLobby();
  }

  function updateLobby() {
    if (!$('lb-players')) return;
    const racers = room.players.filter((p) => !p.spectator).length;
    $('lb-count').textContent = `${racers}/${room.max}`;
    $('lb-players').innerHTML = room.players.map((p) => `
      <li class="pl${p.id === me.id ? ' me' : ''}${p.connected ? '' : ' off'}">
        ${thumb(p.skin)}
        <span class="pname">${esc(p.name)}${p.id === me.id ? ` <em>(${t('l.you')})</em>` : ''}</span>
        ${p.id === room.hostId ? `<span class="badge host">${t('l.host')}</span>` : ''}
        ${p.spectator ? `<span class="badge">${icon('eye', 12)} ${t('l.spectator')}</span>` : ''}
        ${p.connected ? '' : `<span class="badge warn">${t('l.off')}</span>`}
      </li>`).join('');

    // sozlamalar paneli faqat o'zgarganda qayta chiziladi (kiritish maydoni fokusini yo'qotmaslik uchun)
    const key = JSON.stringify([room.settings, isHost()]);
    const panel = $('lb-settings');
    if (key !== lastSettingsKey && !panel.contains(document.activeElement)) {
      lastSettingsKey = key;
      panel.innerHTML = isHost() ? settingsForm(room.settings) : settingsSummary(room.settings);
    }

    $('lb-actions').innerHTML = (isHost()
      ? `<button type="button" class="btn primary big" data-a="start">${icon('play', 18)} ${t('l.start')}</button>`
      : `<span class="waiting"><i class="pulse"></i> ${t('l.waiting')}</span>`)
      + `<button type="button" class="btn" data-a="skin">${t('l.skin')}</button>`
      + `<button type="button" class="btn ghost" data-a="leave">${t('l.leave')}</button>`;
  }

  const sbtn = (k, v, label, on) => `<button type="button" data-a="set" data-k="${k}" data-v="${v}" class="${on ? 'on' : ''}">${label}</button>`;
  const stoggle = (k, on, label, hint) => `<button type="button" data-a="set" data-k="${k}" data-v="toggle" class="switch${on ? ' on' : ''}" role="switch" aria-checked="${on}"><span class="knob"></span><span class="sw-text">${label} <em>${hint}</em></span></button>`;

  function settingsForm(s) {
    const custom = !TIME_PRESETS.includes(s.time);
    const words = s.textType === 'words';
    return `
      <div class="card-head"><h3>${t('s.title')}</h3></div>
      <div class="frow"><span class="flabel">${t('s.time')}</span><div class="seg">
        ${TIME_PRESETS.map((v) => sbtn('time', v, `${v}${t('unit.s')}`, s.time === v)).join('')}
        <button type="button" data-a="time-custom" class="${custom ? 'on' : ''}">${icon('sliders', 16)}${custom ? shortDuration(s.time) : t('len.other')}</button>
      </div></div>
      <div class="frow"><span class="flabel">${t('s.type')}</span><div class="seg">
        ${sbtn('textType', 'words', `${icon('words', 16)}${t('s.type.words')}`, words)}${sbtn('textType', 'quote', `${icon('quote', 16)}${t('s.type.quote')}`, !words)}
      </div></div>
      <div class="frow"><span class="flabel">${t('s.lang')}</span><div class="seg">
        ${meta.languages.map((l) => sbtn('lang', l.id, esc(langLabel(l)), l.id === s.lang)).join('')}
      </div></div>
      <div class="frow${words ? '' : ' ghost'}"><span class="flabel">${t('s.extra')}</span><div class="switches">
        ${stoggle('punctuation', s.punctuation, t('sw.punct'), '@')}${stoggle('numbers', s.numbers, t('sw.numbers'), '#')}
      </div></div>
      <div class="frow col"><span class="flabel">${t('s.rule')}</span><div class="seg wrap">
        ${RULES.map((id) => sbtn('rule', id, ruleLabel(id), s.rule === id)).join('')}
      </div></div>
      <div class="frow"><span class="flabel">${t('s.minacc')}</span><div class="stepper">
        <input type="number" min="0" max="100" data-k="minAcc" value="${s.minAcc}"><span>%</span>
        <small>${t('s.minacc.hint')}</small>
      </div></div>`;
  }

  function settingsSummary(s) {
    const lang = meta.languages.find((l) => l.id === s.lang);
    const type = t(`s.type.${s.textType}`);
    const extra = s.textType === 'words' ? `${s.punctuation ? ` &middot; ${t('meta.punct')}` : ''}${s.numbers ? ` &middot; ${t('meta.numbers')}` : ''}` : '';
    return `
      <div class="card-head"><h3>${t('s.title')}</h3><span class="muted small">${t('s.byHost')}</span></div>
      <dl class="summary">
        <div><dt>${t('s.time')}</dt><dd>${shortDuration(s.time)}</dd></div>
        <div><dt>${t('s.type')}</dt><dd>${type} &middot; ${esc(lang ? langLabel(lang) : s.lang)}${extra}</dd></div>
        <div><dt>${t('s.sum.winner')}</dt><dd>${ruleLabel(s.rule)}</dd></div>
        <div><dt>${t('s.minacc')}</dt><dd>${s.minAcc}%</dd></div>
      </dl>`;
  }

  function sendSettings(patch) { net.send({ t: 'settings', settings: patch }); }

  async function timeModal() {
    const v = await openModal({
      title: t('m.rtime.title'),
      hint: t('m.time.hint'),
      placeholder: '1m30s',
      initial: shortDuration(room.settings.time),
      parse: durationFeedback,
    });
    if (v !== null) sendSettings({ time: v });
  }

  // ---------- natijalar ----------
  function statusText(r) {
    if (r.status === 'lowacc') return t('r.status.lowacc', { n: results.settings.minAcc });
    return { disconnected: t('r.status.disconnected'), suspicious: t('r.status.suspicious') }[r.status] || '';
  }

  // o'rin olgan o'z natijam (rasm uchun); aniqligi past yoki uzilgan natija uchun rasm yo'q
  const myResult = () => results?.results.find((r) => r.id === me?.id && r.status === 'ok');

  function raceCard() {
    const r = myResult();
    const lang = meta.languages.find((l) => l.id === results.settings.lang);
    return {
      name: r.name,
      skin: r.skin,
      wpm: r.wpm,
      kind: t('card.race'),
      detail: `${shortDuration(results.settings.time)} · ${lang ? langLabel(lang) : results.settings.lang}`,
      stats: [[`${Math.round(r.acc)}%`, t('card.acc')], [r.correct, t('card.chars')], [t(`level.${levelFor(r.wpm).id}`), t('card.level')]],
      place: r.rank,
      total: results.results.length,
    };
  }

  // animate — natija birinchi marta ko'rsatilyapti: shohsupa ketma-ket chiqadi va konfetti yog'adi
  function renderResults(animate = false) {
    stopParty();
    screen = 'results';
    const list = results.results;
    const maxWpm = Math.max(1, ...list.map((r) => r.wpm));
    const rows = list.map((r) => {
      const isMe = r.id === me?.id;
      const status = statusText(r);
      return `<li class="brow${isMe ? ' me' : ''}${r.rank === 1 ? ' first' : ''}">
        <span class="medal m${r.rank && r.rank <= 3 ? r.rank : 'n'}">${r.rank ?? '&ndash;'}</span>
        ${thumb(r.skin, 58)}
        <div class="bmain">
          <div class="bname">${esc(r.name)}${isMe ? ` <em>(${t('l.you')})</em>` : ''}${status ? `<span class="badge warn">${esc(status)}</span>` : ''}</div>
          <div class="bbar"><i style="width:${Math.round((r.wpm / maxWpm) * 100)}%"></i></div>
        </div>
        <div class="bnum"><b>${Math.round(r.wpm)}</b><small>${t('unit.wpm')}</small></div>
        <div class="bnum"><b>${Math.round(r.acc)}%</b><small>${t('r.acc')}</small></div>
        <div class="bnum hide-sm"><b>${r.correct}<span>/${r.wrongKeys}</span></b><small>${t('r.cw')}</small></div>
      </li>`;
    }).join('');
    body().innerHTML = `
      <div class="results">
        ${podiumHtml(list, { meId: me?.id, animate })}
        <section class="card pad">
          <div class="card-head"><h3>${icon('trophy', 18)} ${t('r.title')}</h3><span class="muted small">${t('r.count', { n: list.length, rule: ruleLabel(results.settings.rule) })}</span></div>
          <ol class="board">${rows}</ol>
        </section>
        <div class="actions" id="rs-actions"></div>
      </div>`;
    updateResultActions();
    if (animate && list.some((r) => r.rank)) party = celebrate();
  }

  function updateResultActions() {
    const el = $('rs-actions');
    if (!el) return;
    el.innerHTML = (isHost()
      ? `<button type="button" class="btn primary big" data-a="start">${icon('refresh', 18)} ${t('r.again')}</button><button type="button" class="btn" data-a="tolobby">${t('r.settings')}</button>`
      : `<span class="waiting"><i class="pulse"></i> ${t('r.waiting')}</span>`)
      + (myResult() ? `<button type="button" class="btn" data-a="card">${icon('image', 16)} ${t('card.btn')}</button>` : '')
      + `<button type="button" class="btn ghost" data-a="leave">${t('l.leave')}</button>`;
  }

  function renderBusy() {
    stopParty();
    screen = 'busy';
    body().innerHTML = `<section class="card pad center"><h2>${t('r.busy.title')}</h2><p class="muted">${t('r.busy.sub')}</p></section>`;
  }

  // ---------- poyga ----------
  function startRace(msg) {
    if (race && race.round === msg.round) return; // qayta ulanish: poyga davom etadi
    closeModal(); // ochiq qolgan oyna (qurt tanlash, sozlamalar) yozuv maydonini to'sib qolmasin
    stopParty();
    race?.dispose();
    race = null;
    const spectator = msg.words === undefined;
    screen = 'race';
    // Kech qo'shilgan o'yinchi (sahifa yangilangan yoki ulanish uzilgan) "qotib" qolmaydi:
    // qolgan vaqt ichida yoza oladi, natijasi shunga yarasha hisoblanadi.
    if (!spectator && net.serverNow() > msg.startAt + 1500) flash(t('race.late'));
    try {
      race = new Race({
        root: body(),
        net,
        fontSize: S.fontSize,
        msg,
        spectator,
        canStop: isHost(),
        myName: myPlayer()?.name || S.name || t('you'),
        mySkin: myPlayer()?.skin || mySkin(),
        racers: room.players.filter((p) => !p.spectator).map((p) => ({ id: p.id, name: p.name, skin: p.skin })),
      });
    } catch (err) {
      // Poyga ekrani qurilmasa ham xona ishlashda davom etadi, xato konsolda ko'rinadi
      console.error('Race mount failed', err);
      race = null;
      renderBusy();
    }
  }

  function endRace() {
    race?.dispose();
    race = null;
  }

  // ---------- serverdan xabarlar ----------
  net.on('open', () => {
    showBanner('');
    const errEl = $('e-err');
    if (errEl && ['e.err.offline', 'err.server', 'e.waking'].some((k) => errEl.textContent === t(k))) entryMsg('');
    // qayta ulanish: token bilan o'z joyimizga qaytamiz
    if (saved?.token && saved.code) net.send({ t: 'join', code: saved.code, token: saved.token, name: saved.name, skin: mySkin() });
    race?.resend();
  });
  // "qayta ulanmoqda" faqat xonada bo'lgan o'yinchiga; kirish ekranida ulanish yo'qligini e.err.offline aytadi
  net.on('close', () => { if (active && me) showBanner(t('room.reconnect')); });

  net.on('joined', (m) => {
    me = { id: m.id };
    room = m.room;
    saved = { code: m.code, token: m.token, name: saved?.name || S.name };
    writeSession(saved);
    if (location.hash) history.replaceState(null, '', location.pathname);
    if (room.state === 'lobby') renderLobby();
  });

  net.on('room', (m) => {
    room = m.room;
    if (!me) return;
    if (room.state === 'lobby') {
      endRace();
      if ($('lb-players')) updateLobby(); else renderLobby();
    } else if (room.state === 'results') {
      updateResultActions();
    } else if (room.state === 'race') {
      // host o'zgargan bo'lsa to'xtatish tugmasi huquqi yangilanadi
      if (race) race.canStop = isHost();
    }
  });

  net.on('round', startRace);
  net.on('live', (m) => race?.onLive(m));
  net.on('stop', (m) => race?.onStop(m));
  net.on('finished', (m) => race?.onFinished(m));

  net.on('results', (m) => {
    endRace();
    results = m;
    const key = `${room?.code}:${m.round}`;
    const fresh = key !== celebrated; // qayta ulanishda o'sha natija uchun konfetti takrorlanmaydi
    celebrated = key;
    renderResults(fresh);
  });

  net.on('error', (m) => {
    // saqlangan seansga qayta ulana olmadik: xona yo'q bo'lib ketgan
    if (saved?.token && m.code === 'notfound') {
      saved = null; writeSession(null); me = null; room = null;
      renderEntry(t('e.prev.gone'));
      return;
    }
    if (!me) renderEntry(errText(m)); else flash(errText(m));
  });

  // shu o'yinchi boshqa oynada ochildi (masalan, tab nusxalandi): bu oyna to'xtaydi, aks holda ikkalasi navbatma-navbat bir-birini uzadi
  net.on('replaced', () => {
    closeModal();
    endRace();
    saved = null; writeSession(null); me = null; room = null;
    net.close();
    net.connect(); // shu oynadan yana xona ochish yoki kirish mumkin bo'lsin
    showBanner('');
    renderEntry(t('e.replaced'));
  });

  net.on('closed', () => {
    closeModal(); // "chiqasizmi?" deb so'rab turgan oyna eskirdi
    endRace();
    saved = null; writeSession(null); me = null; room = null;
    renderEntry(t('e.closed'));
  });

  // ---------- hodisalar ----------
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    switch (b.dataset.a) {
      case 'exit': if (await confirmLeave()) exit(); break;
      case 'card': if (myResult()) openCard(raceCard()); break;
      case 'create': doCreate(); break;
      case 'join': doJoin(); break;
      case 'start': net.send({ t: 'start' }); break;
      case 'tolobby': net.send({ t: 'lobby' }); break;
      case 'skin': {
        const r = await openProfile({ skin: S.skin || DEFAULT_SKIN, hat: S.hat, editName: false });
        if (r) { S.skin = r.skin; S.hat = r.hat; hooks.saveSettings(); net.send({ t: 'skin', skin: mySkin() }); }
        break;
      }
      case 'leave':
        if (await confirmLeave()) { net.send({ t: 'leave' }); saved = null; writeSession(null); me = null; room = null; endRace(); renderEntry(); }
        break;
      case 'copy': {
        const input = $('lb-link');
        input.select();
        try { await navigator.clipboard.writeText(input.value); b.innerHTML = `${icon('check', 16)} ${t('l.copied')}`; } catch { document.execCommand?.('copy'); }
        break;
      }
      case 'time-custom': timeModal(); break;
      case 'set': {
        const { k, v } = b.dataset;
        if (v === 'toggle') sendSettings({ [k]: !room.settings[k] });
        else sendSettings({ [k]: k === 'time' ? Number(v) : v });
        break;
      }
    }
  });

  root.addEventListener('change', (e) => {
    const k = e.target.dataset?.k;
    if (!k || !isHost()) return;
    sendSettings({ [k]: k === 'minAcc' ? Number(e.target.value) : e.target.value });
    e.target.blur();
  });

  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    if (e.target.id === 'e-name1') doCreate();
    else if (e.target.id === 'e-code' || e.target.id === 'e-name2') doJoin();
  });

  // ---------- ochish / yopish ----------
  function open() {
    if (active) return;
    active = true;
    document.body.dataset.screen = 'room';
    root.hidden = false;
    hooks.onEnter();
    frame();
    loadLan();
    const prev = readSession();
    saved = prev && (!hashCode() || hashCode() === prev.code) ? prev : null;
    if (saved?.token) {
      screen = 'connecting';
      body().innerHTML = `<p class="muted center">${t('e.connecting')}</p>`;
    } else {
      renderEntry();
    }
    net.connect();
    // saqlangan seans: aloqa hali tayyor bo'lmasa so'rov navbatda turadi
    if (saved?.token) net.send({ t: 'join', code: saved.code, token: saved.token, name: saved.name, skin: mySkin() });
    // server javob bermasa (masalan, statik hostingda) foydalanuvchi sababini ko'radi
    clearTimeout(offlineTimer);
    offlineTimer = setTimeout(() => {
      const el = $('e-err');
      if (!active || net.connected || net.p2pMode || screen !== 'entry' || !el || el.textContent) return;
      if (net.remote) waiting(); // uzoqdagi server uyg'onmoqda bo'lishi mumkin: darrov xato demaymiz
      else el.textContent = t('e.err.offline');
    }, 2500);
  }

  // Chiqish birovlarga yoki o'ziga zarar qiladigan bo'lsa, avval so'raladi: bexosdan bosilgan tugma xonani yopmasin
  async function confirmLeave() {
    const risk = leaveRisk({
      inRoom: !!(room && me),
      host: !!isHost(),
      hosting: net.hosting,
      others: room ? room.players.filter((p) => p.id !== me?.id && p.connected).length : 0,
      racing: !!race && !race.spectator && race.phase !== 'done',
    });
    if (!risk) return true;
    return openConfirm({ title: t('leave.title'), text: t(risk.key, { n: risk.n }), yes: t('leave.yes'), no: t('leave.stay') });
  }

  function exit() {
    if (!active) return;
    stopParty();
    clearTimeout(offlineTimer);
    clearTimeout(waitTimer);
    net.send({ t: 'leave' });
    saved = null; writeSession(null); me = null; room = null;
    endRace();
    net.close();
    active = false;
    screen = 'none';
    root.hidden = true;
    root.innerHTML = '';
    delete document.body.dataset.screen;
    if (location.hash.startsWith('#xona=')) history.replaceState(null, '', location.pathname);
    hooks.onExit();
  }

  // Til almashganda joriy ekranni qayta chizadi (poyga ketayotgan bo'lsa, keyingi raundda yangilanadi)
  function relang() {
    if (!active) return;
    if (screen === 'race') {
      // poyga ekranining DOM'iga tegilmaydi (yozish buzilmasligi uchun); faqat yuqoridagi tugma yangilanadi
      const exitBtn = root.querySelector('[data-a=exit]');
      if (exitBtn) exitBtn.innerHTML = `${icon('back', 16)} ${t('room.back')}`;
      return;
    }
    const keep = screen === 'entry' ? entryValues() : null;
    frame();
    if (screen === 'entry') renderEntry($('e-err')?.textContent || '', keep);
    else if (screen === 'lobby' && room && me) renderLobby();
    else if (screen === 'results' && results) renderResults();
    else if (screen === 'busy') renderBusy();
    else if (screen === 'connecting') body().innerHTML = `<p class="muted center">${t('e.connecting')}</p>`;
  }

  // Sahifa yangilansa ham o'yinchi xonaga qaytadi (sessiya token bilan saqlangan)
  const hasSession = () => !!readSession()?.token;

  // profil oynasida ism yozilgach, kirish ekranidagi bo'sh ism maydonlari to'ldiriladi
  function syncName() {
    if (!active || screen !== 'entry' || !S.name) return;
    for (const id of ['e-name1', 'e-name2']) if ($(id) && !$(id).value) $(id).value = S.name;
  }

  return { open, exit, confirmLeave, hashCode, hasSession, relang, syncName, isActive: () => active };
}
