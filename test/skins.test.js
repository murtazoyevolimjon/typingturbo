import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKINS, SKIN_IDS, DEFAULT_SKIN, skinById, isSkin, isLook, makeLook, resolveLook, characterMarkup, characterSvg } from '../public/js/worm/skins.js';
import { HATS, HAT_IDS, isHat } from '../public/js/worm/hats.js';
import { cleanSkin } from '../public/js/host/protocol.js';

test('skins: kamida 8 ta, id va nomlar noyob', () => {
  assert.ok(SKINS.length >= 8);
  assert.equal(new Set(SKIN_IDS).size, SKINS.length);
  assert.equal(new Set(SKINS.map((s) => s.name)).size, SKINS.length);
  assert.ok(isSkin(DEFAULT_SKIN));
});

test('skins: har qahramonda 2 ta ko\'z, tana va to\'g\'ri tuzilgan SVG', () => {
  for (const s of SKINS) {
    const m = characterMarkup(s);
    assert.equal((m.match(/data-part="eye"/g) || []).length, 2, `${s.id}: ko'zlar`);
    assert.equal((m.match(/<g[\s>]/g) || []).length, (m.match(/<\/g>/g) || []).length, `${s.id}: <g> juftligi`);
    assert.ok(!m.includes('NaN') && !m.includes('undefined'), `${s.id}: noto'g'ri qiymat`);
    assert.equal(/data-part="shell"/.test(m), s.type === 'snail', `${s.id}: chig'anoq faqat salyangozda`);
    assert.ok(s.tag && s.name && /^#[0-9a-f]{6}$/i.test(s.body), `${s.id}: ma'lumot`);
  }
});

test('skins: noma\'lum id standartga qaytadi (server ham)', () => {
  assert.equal(skinById('yo\'q').id, DEFAULT_SKIN);
  assert.equal(cleanSkin('chaqmoq'), 'chaqmoq');
  assert.equal(cleanSkin('<script>'), DEFAULT_SKIN);
  assert.equal(cleanSkin(undefined), DEFAULT_SKIN);
});

test('characterSvg: o\'lcham', () => {
  assert.match(characterSvg('lola', 120), /width="120"/);
});

test('shapkalar: id noyob, har bir qahramonda har bir shapka to\'g\'ri chiziladi', () => {
  assert.ok(HATS.length >= 10);
  assert.equal(new Set(HAT_IDS).size, HAT_IDS.length);
  for (const s of SKINS) {
    for (const h of HAT_IDS) {
      const m = characterMarkup(s, h);
      assert.equal((m.match(/data-part="eye"/g) || []).length, 2, `${s.id}+${h}: ko'zlar`);
      assert.equal((m.match(/<g[\s>]/g) || []).length, (m.match(/<\/g>/g) || []).length, `${s.id}+${h}: <g> juftligi`);
      assert.ok(!m.includes('NaN') && !m.includes('undefined'), `${s.id}+${h}: noto'g'ri qiymat`);
      assert.ok(m.length > characterMarkup(s, 'none').length, `${s.id}+${h}: shapka chizilmagan`);
    }
  }
});

test('shapkalar: asl shapka, "shapkasiz" va look qiymatlari', () => {
  assert.equal(resolveLook('oltin').hatId, 'crown');           // asl shapka
  assert.equal(resolveLook('oltin:none').hatId, null);         // shapkasiz
  assert.equal(resolveLook('oltin:wizard').hatId, 'wizard');   // boshqa shapka
  assert.equal(resolveLook('lola').hatId, null);               // aslida shapkasi yo'q
  assert.equal(resolveLook('lola', 'party').hatId, 'party');
  assert.equal(resolveLook('lola:x').hatId, null);             // noma'lum shapka e'tiborsiz
  assert.equal(makeLook('tun', ''), 'tun');
  assert.equal(makeLook('tun', 'chef'), 'tun:chef');
  assert.ok(isHat('chef') && !isHat('none') && !isHat(''));
});

test('shapkalar: server faqat to\'g\'ri look qabul qiladi', () => {
  assert.ok(isLook('tun') && isLook('tun:chef') && isLook('tun:none'));
  assert.ok(!isLook('tun:x') && !isLook('x:chef') && !isLook('tun:chef:x') && !isLook('') && !isLook(5));
  assert.equal(cleanSkin('lola:wizard'), 'lola:wizard');
  assert.equal(cleanSkin('lola:<script>'), DEFAULT_SKIN);
});