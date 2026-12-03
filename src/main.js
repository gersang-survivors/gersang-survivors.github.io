import { GS, M, mercName, itemName, RUN_SECONDS, MID_BOSS_AT, combatStats, enemyStats, TAMEABLE, levelFromExp, HIRABLE } from './rules.js';
import { loadLocalPack, SCALE, detectLocalArt, localFrame, dirIndex, setPortraitData } from './render.js';
import { save, openCamp, applyRunResult, hasSave, openNewGame } from './camp.js';
import { town, enterTown, updateTown, drawTown, npcAt } from './town.js';
import { TAU, drawSprite, spriteHeight, spriteReleasePoint, mercLook, monLook, inkTheme, drawInkGround, drawInkPost, inkShadow, glow, inkPortrait } from './ink.js';
import { ORIGINAL_SKILL_CASTS, kitOf, lvM, SUMMON_LOOK } from './kits.js';
import { drawGroundThunder, drawPaintedSkillLob, drawPowerWave, drawSkillField, drawSkillFx, drawSpearSting, preloadPaintedSkillArt } from './skill-art.js';
import { enemyBounds, firstGroundProjectileContact } from './ground-thunder.js';
import { drawArenaPainting, drawMountainPass, loadPublishedMapPreview, paintPublishedTerrain, publishedPortrait } from './public-ink-art.js';
import { drawPaintedFigure } from './painted-figures.js';
import { paintedReleasePoint } from './hero-motion.js';
import { drawPaintedTanuki, paintedCartReleasePoint } from './painted-creatures.js';
import { drawGroundMist } from './world-mist.js';
import { CHAPTERS, QUEST_WIKI, goalText } from './story.js';
import { drawDirectionalSkillArt, drawOriginalBuilding, drawOriginalScenery, drawOriginalSkillArt, drawOriginalTerrain, drawOriginalTerrainPatches, drawOriginalUnit, loadOriginalHudPortrait, loadOriginalMapPreview, loadOriginalPortrait, preloadOriginalSkillArt } from './original-sprites.js';
import { createField, drawField as drawExpeditionField, EXPEDITIONS, expeditionBossReady, fieldEffect, keepInField, updateExtraction, updateField } from './expeditions.js';
const INK = { drawInkGround, drawInkPost, drawSprite, drawPaintedFigure, mercLook, inkTheme, inkShadow, drawOriginalTerrain, drawOriginalUnit, drawOriginalBuilding, spriteHeight };

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
export const overlay = document.getElementById('overlay');
let W = 0, H = 0, DPR = 1, Z = 1;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px'; Z = Math.max(0.78, Math.min(1.15, Math.min(W, H) / 560)); }
addEventListener('resize', resize); resize();
export function setOverlay(html) {
  overlay.innerHTML = html;
  overlay.style.display = html ? 'flex' : 'none';
  overlay.scrollTop = 0;
  for (const img of overlay.querySelectorAll('img[data-pid]')) {
    const painted = publishedPortrait(img.dataset.pid);
    if (painted) img.src = painted;
    loadOriginalPortrait(img.dataset.pid).then(url => { if (url && img.isConnected) img.src = url; });
  }
  for (const img of overlay.querySelectorAll('img[data-map-preview]')) {
    const mission = EXPEDITIONS.find(entry => entry.map === img.dataset.mapPreview);
    if (!mission) continue;
    loadOriginalMapPreview(mission.map).then(url =>
      url || loadPublishedMapPreview(mission, inkTheme(mission.location, mission.terrain).texture)).then(url => {
      if (url && img.isConnected) { img.src = url; img.hidden = false; }
    });
  }
}

// ---------------- input ----------------
const keys = new Set();
addEventListener('keydown', e => {
  keys.add(e.key.toLowerCase());
  if (game && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) togglePause();
  if (game && game.mode === 'levelup' && ['1', '2', '3'].includes(e.key)) pickChoice(+e.key - 1);
  if (game && game.mode === 'play' && /^[4-9]$|^0$/.test(e.key)) { const i = e.key === '0' ? 6 : +e.key - 4; if (game.reserve[i]) swapIn(i); }
  if (!game && town.on && town.near && overlay.style.display !== 'flex' && ['e', 'enter', ' '].includes(e.key.toLowerCase())) openCamp(town.near.key);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const stick = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
function hudTap(x, y) { if (!game || game.mode !== 'play') return false; for (const r of hudRects) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { r.fn(); return true; } return false; }
cv.addEventListener('touchstart', e => { const t = e.changedTouches[0]; if (hudTap(t.clientX, t.clientY)) { e.preventDefault(); return; } Object.assign(stick, { active: true, id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 }); e.preventDefault(); }, { passive: false });
cv.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === stick.id) { let dx = t.clientX - stick.ox, dy = t.clientY - stick.oy; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx = dx / l * m; dy = dy / l * m; } stick.dx = dx / m; stick.dy = dy / m; }
  e.preventDefault();
}, { passive: false });
const endTouch = e => { for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.active = false; stick.dx = stick.dy = 0; } };
cv.addEventListener('touchend', endTouch); cv.addEventListener('touchcancel', endTouch);
cv.addEventListener('mousedown', e => { if (e.button === 0) hudTap(e.clientX, e.clientY); });

// ---------------- helpers ----------------
const rand = (a, b) => a + Math.random() * (b - a);
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function pickWeighted(list) { const tot = list.reduce((s, [, w]) => s + w, 0); let r = Math.random() * tot; for (const [v, w] of list) if ((r -= w) <= 0) return v; return list[0][0]; }
export const fmtTime = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const lookOf = id => mercLook(id);

// ---------------- 原作系統：陣型・精靈・合擊技 ----------------
const FORMS = GS.forms, SPIRITS = GS.spirits, COMBOS = GS.combos;
const SPIRIT_MAX_LEVEL = 5;
const spiritScale = lv => 1 + (lv - 1) * .25;
function formMods(f, lv) {
  const m = {};
  for (const [k, v] of f.lv[lv - 1]) {
    if (k === '生命力') m.hp = (m.hp || 0) + v / 100; else if (k === '打擊抵抗' || k === '法術抵抗') m.taken = (m.taken || 0) + v * 0.03;
    else if (k === '攻擊力') m.dmg = (m.dmg || 0) + v / 400; else if (k === '智力') m.dmg = (m.dmg || 0) + v / 400;
    else if (k === '攻擊速度') m.spd = (m.spd || 0) + v / 100; else if (k === '移動速度') m.move = (m.move || 0) + v / 100; else if (k === '視野') m.magnet = (m.magnet || 0) + v * 0.1;
  }
  return m;
}
function spiritMods(sp, lv) {
  const t = sp.sk, m = {}, n = re => { const x = t.match(re); return x ? +x[1] : 0; };
  m.spd = n(/我[軍方]的?攻擊速度增加(\d+)%/) / 100; m.move = n(/我[軍方]的?(?:攻擊速度增加\d+%、)?移動速度增加(\d+)%/) / 100;
  m.dmg = (n(/攻擊力(?:增加)?\s*(\d+)/) / 2000) + n(/傷害增加(\d+)%/) / 100; m.slow = n(/敵人的攻擊速度減少\d+%、移動速度減少(\d+)%/) / 100;
  m.taken = n(/打擊抵抗(?:提升|增加)(\d+)/) / 200 + n(/魔法抵抗(?:力)?(?:提升|增加)(\d+)/) / 300; m.crit = n(/爆擊率增加(\d+)%/) / 100; m.regen = n(/體力恢復(\d+)/) / 50000;
  for (const key of Object.keys(m)) m[key] *= spiritScale(lv);
  return m;
}
function computeMods() {
  const g = game, m = { dmg: 1, spd: 1, move: 1, magnet: 1, taken: 1, magicTaken: 1, slow: 0, crit: 0.05, regen: 0, wind: [], swift: null };
  const add = x => { m.dmg += x.dmg || 0; m.spd += x.spd || 0; m.move += x.move || 0; m.magnet += x.magnet || 0; m.taken -= x.taken || 0; m.slow += x.slow || 0; m.crit += x.crit || 0; m.regen += x.regen || 0; };
  if (g.form) add(formMods(FORMS[g.form.i], g.form.lv));
  if (g.spirit != null) add(spiritMods(SPIRITS[g.spirit], g.spiritLv));
  for (const k in g.buffs) for (const b of g.buffs[k]) m[k] += (k === 'dmg' ? b.v : -b.v);
  for (const u of g.field.concat(g.reserve)) {
    const a = u.kit.aura;
    if (!a || u.down) continue;
    const f = u.reserve ? 0.3 : 1;
    if (a.spd) m.spd += a.spd * f;
    if (a.wind) m.wind.push({ unit: u, boost: a.wind * f });
  }
  if (g.field.some(u => !u.down && u.kit.swiftness)) {
    m.swift = [g.hero, ...g.field].reduce((best, unit) =>
      !unit.down && unit.dexterity > best.dexterity ? unit : best);
  }
  for (const u of g.reserve) if (!u.down && u.kit.dr) m.taken -= 0.03;
  m.taken = Math.max(0.3, m.taken);
  m.magicTaken = Math.max(0.3, m.magicTaken);
  return m;
}
const allUnits = () => [game.hero, ...game.field, ...game.reserve];
function activeCombos() { const ids = new Set(allUnits().filter(u => !u.down).map(u => u.id)); return COMBOS.filter(c => c.sets.some(set => set.every(i => ids.has(i)))); }

// ---------------- 城鎮 ----------------
export function enterTownView() {
  setOverlay(''); town.heroId = save.roster.find(r => r.uid === 0).id; town.city = save.city;
  enterTown(save.party.map(uid => save.roster.find(r => r.uid === uid)?.id).filter(Boolean)); townUI();
}
const tui = document.getElementById('townui');
function townUI() {
  tui.innerHTML = `<button id="tuExpeditions" class="primary">出征</button><button id="tuHire">招募</button><button id="tuMercs">隊伍</button><button id="tuStory">舊主線</button><button id="tuGo">商路</button><button id="tuTalk">對話</button>`;
  document.getElementById('tuStory').onclick = () => openCamp('story');
  document.getElementById('tuExpeditions').onclick = () => openCamp('expeditions');
  document.getElementById('tuHire').onclick = () => openCamp('hire');
  document.getElementById('tuTalk').onclick = () => town.near && openCamp(town.near.key);
  document.getElementById('tuMercs').onclick = () => openCamp('mercs');
  document.getElementById('tuGo').onclick = () => openCamp('go');
}
cv.addEventListener('click', e => { if (game || !town.on) return; const n = npcAt(e.clientX + town.x - W / 2, e.clientY + town.y - H / 2); if (n && town.near === n) openCamp(n.key); });

// ---------------- 單位 ----------------
export let game = null;
const FIELD_MAX = 4, RESERVE_MAX = 7;
function makeUnit(rec, role, kit = kitOf(rec.id)) {
  const st = combatStats(rec), isHero = role === 'hero';
  const hpM = (kit.hpM || 1) * (isHero ? 1 : 1.6);
  const u = { rec, id: rec.id, kit, role, lv: 1, base: st.dmg, maxHp: Math.round(st.hp * hpM), hp: 0, x: rand(-40, 40), y: rand(-40, 40), face: 1, dir: 0, anim: rand(0, 4), moving: false,
    attackPower: st.attackPower, dexterity: st.dexterity, element: M(rec.id)?.el,
    timers: kit.acts.map(() => rand(0.3, 1.2)), lunge: 0, shield: 0, down: false, reviveT: 0, reserve: role === 'reserve', mul: 1, ac: st.ac, slot: 0, ang: rand(0, TAU) };
  u.hp = u.maxHp; return u;
}
function setKit(u, id) {
  const rec = { ...u.rec, id }, st = combatStats(rec);
  u.id = id; u.rec = rec; u.kit = kitOf(id); u.base = st.dmg; const ratio = u.hp / u.maxHp; u.maxHp = Math.round(st.hp * (u.kit.hpM || 1) * (u.role === 'hero' ? 1 : 1.6)); u.hp = u.maxHp * ratio;
  u.attackPower = st.attackPower; u.dexterity = st.dexterity; u.element = M(id)?.el;
  u.timers = u.kit.acts.map(() => 0.5);
}

export function startRun(zoneIdx, dest, chapter = null, practiceParty = null) {
  town.on = false;
  const zone = chapter ? chapter.encounter : GS.zones[zoneIdx];
  const heroRec = save.roster.find(r => r.uid === 0);
  const hero = makeUnit(heroRec, 'hero'); hero.x = hero.y = 0; hero.speed = 150; hero.inv = 0;
  const recs = practiceParty
    ? practiceParty.map((id, i) => ({ id, uid: -i - 1, lv: 40, equip: {} }))
    : save.party.map(uid => save.roster.find(r => r.uid === uid)).filter(Boolean);
  const fightersFirst = recs.slice().sort((a, b) => (kitOf(a.id).porter ? 1 : 0) - (kitOf(b.id).porter ? 1 : 0));
  const field = fightersFirst.slice(0, FIELD_MAX).map(r => makeUnit(r, 'field'));
  const reserve = fightersFirst.slice(FIELD_MAX, FIELD_MAX + RESERVE_MAX).map(r => makeUnit(r, 'reserve'));
  field.forEach((u, i) => u.slot = i);
  const partyIds = [heroRec.id, ...recs.map(rec => rec.id)];
  preloadOriginalSkillArt(partyIds);
  preloadPaintedSkillArt(partyIds);
  game = {
    mode: 'play', zoneIdx, zone, chapter, practice: Boolean(practiceParty), fieldMap: createField(chapter), theme: inkTheme(zone.zh, chapter?.terrain), duration: RUN_SECONDS, t: 0, level: 1, xp: 0, xpNext: 5, pendingLevels: 0, kills: 0,
    dest, cargoHp: 1, silver: 0, exp: 0, loot: {}, tamed: [], fielded: field.map(u => u.rec.uid),
    form: null, spirit: null, spiritLv: 0, comboT: {}, chests: [], nextElite: 60, regenT: 0, mods: null, buffs: { dmg: [], taken: [], magicTaken: [] },
    hero, player: hero, field, reserve, questTally: {}, questDrops: [], temps: [], enemies: [], projs: [], eprojs: [], gems: [], coins: [], fx: [], texts: [], fields: [], hazards: [], later: [], orbiters: [], lobs: [],
    rerolls: 1 + Math.floor(levelFromExp(heroRec.exp) / 30), choices: [], spawnAcc: 0, boss: null, midDone: false, finalDone: false,
    peddler: null, nextPeddler: 150, won: false, lootMsgT: 0, shake: 0, swapCd: 0, recruited: [],
  };
  game.mods = computeMods();
  setOverlay(''); banner(practiceParty ? '技能試場 ・ 傭兵自動出招' : chapter ? chapter.location + ' ・ ' + chapter.title : zone.zh);
}

export function startSkillPractice(group = 'attack') {
  const mission = EXPEDITIONS.find(entry => entry.key === 'training');
  const parties = {
    attack: ['guU30', 'guU95', 'guU102', 'guU103'],
    support: ['guU36', 'guU33', 'guU03', 'guT33'],
    thunder: ['guU35', 'guU87', 'guT19', 'guT46'],
  };
  const party = parties[group] || parties.attack;
  startRun(mission.zoneIdx, null, mission, party);
}

// ---------------- 戰鬥 API（俾 kits.js 用） ----------------
function unitDmg(u, m) {
  const g = game, md = g.mods;
  let v = u.base * m * lvM(u.lv) * md.dmg * u.mul;
  if (u.element === '風') {
    for (const { unit, boost } of md.wind) if (d2(u, unit) <= 285 ** 2) v *= 1 + boost;
  }
  if (Math.random() < md.crit) v *= 2;
  return v;
}
function near(x, y, r, excl) { let best = null, bd = r * r; for (const e of game.enemies) { if (e.dead || e.charm > 0 || (excl && excl.has(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } } return best; }
function farthest(x, y, r) {
  let best = null, bestDistance = -1;
  for (const e of game.enemies) {
    if (e.dead || e.charm > 0) continue;
    const distance = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (distance <= r * r && distance > bestDistance) { best = e; bestDistance = distance; }
  }
  return best;
}
function inR(x, y, r) { const out = []; for (const e of game.enemies) if (!e.dead && e.charm <= 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) out.push(e); return out; }
const A = {
  get hero() { return game.hero; },
  dmg: unitDmg, near, farthest, inR,
  all: () => game.enemies.filter(e => !e.dead && e.charm <= 0),
  release(u, angle, kind, height) {
    if (u.reserve) return { x: game.hero.x, y: game.hero.y - height };
    const id = u.lookId !== undefined ? u.lookId : u.id;
    const dir = dirIndex(Math.cos(angle), Math.sin(angle));
    const offset = paintedReleasePoint(id, dir, u.face, kind) ??
      paintedCartReleasePoint(id, u, dir) ??
      (id && spriteReleasePoint(lookOf(id), dir, u.face, frameOf(u), u.lunge > 0, 1.06));
    return { x: u.x + (offset?.x ?? 0), y: u.y + (offset?.y ?? -height) };
  },
  proj: o => { game.projs.push(Object.assign({ hit: new Set() }, o)); },
  fx: o => game.fx.push(Object.assign({ max: o.life || 0.4 }, o)),
  hit: (e, dmg, kx, ky, kb, src, magic) => hitEnemy(e, dmg, kx, ky, kb, src, magic),
  shake: v => { game.shake = Math.max(game.shake, v); },
  field: o => game.fields.push(o),
  densest(x, y, R) { let best = null, bc = 0; const es = game.enemies; for (let i = 0; i < es.length; i += Math.max(1, Math.floor(es.length / 40))) { const e = es[i]; if (e.dead || e.charm > 0 || (e.x - x) ** 2 + (e.y - y) ** 2 > R * R) continue; let c = 0; for (const o of es) if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 110 * 110) c++; if (c > bc) { bc = c; best = e; } } return best; },
  strongest(x, y, r, nonBoss) { let best = null; for (const e of game.enemies) { if (e.dead || e.charm > 0 || (nonBoss && e.boss) || (e.x - x) ** 2 + (e.y - y) ** 2 > r * r) continue; if (!best || e.hp > best.hp) best = e; } return best; },
  randomEnemy(r) { const h = game.hero, c = game.enemies.filter(e => !e.dead && e.charm <= 0 && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 < r * r); return c.length ? c[Math.floor(Math.random() * c.length)] : null; },
  flyer(x, y, r) { let best = null, bd = r * r; for (const e of game.enemies) if (!e.dead && e.mon.move === '空中') { const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } } return best; },
  heal(frac, u, party) {
    const injured = [game.hero, ...game.field]
      .filter(ally => !ally.down && ally.hp < ally.maxHp && d2(ally, u) <= 520 ** 2)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const recipients = party ? injured : injured.slice(0, 1);
    for (const ally of recipients) {
      healUnit(ally, ally.maxHp * frac * (u.reserve ? 0.3 : 1));
      A.fx({ k: 'heal', x: ally.x, y: ally.y, life: 0.76 });
    }
    return recipients.length > 0;
  },
  text(u, s) { if (u.reserve) return; game.texts.push({ x: u.x, y: u.y - spriteHeight(lookOf(u.lookId || u.id)) - 8, v: s, life: 1.1, skill: true }); },
  later(t, fn) { game.later.push({ t, fn }); },
  buff(k, v, t) { game.buffs[k].push({ v, t }); },
  douse(x, y, r) { const n = game.hazards.length; game.hazards = game.hazards.filter(h => (h.x - x) ** 2 + (h.y - y) ** 2 > r * r); const k = n - game.hazards.length; if (k) A.fx({ k: 'ring', x, y, r, col: '#9ad8f0', life: 0.5 }); return k; },
  lob(u, x, y, t, fn, kind) {
    const { x: sx, y: sy } = A.release(u, Math.atan2(y - u.y, x - u.x), kind, 40);
    game.lobs.push({ sx, sy, x, y, t: 0, T: t, fn, kind });
  },
  silenceBoss(t) { const b = game.enemies.find(e => e.boss && !e.dead) || game.enemies.find(e => e.elite && !e.dead); if (!b) return false; b.silence = t; A.fx({ k: 'seal', x: b.x, y: b.y - b.r * 2, life: 1 }); return true; },
  summon(kinds, u, life) {
    if (u.reserve) return;
    const group = Array.isArray(kinds) ? kinds : [kinds];
    let x = 0, y = 0;
    for (const kind of group) {
      const clone = kind === 'clone';
      const lookId = clone ? u.id : SUMMON_LOOK[kind] || null;
      const kit = clone ? { ...u.kit, acts: u.kit.acts.slice(0, 1) } : kitOf(kind);
      const s = makeUnit({ ...u.rec, id: lookId || u.rec.id }, 'temp', kit);
      Object.assign(s, { lookId, life, base: u.base, lv: u.lv,
        x: u.x + rand(-30, 30), y: u.y + rand(-30, 30) });
      if (clone) s.hp = s.maxHp = u.maxHp;
      game.temps.push(s);
      x += s.x;
      y += s.y;
    }
    if (group.length) A.fx({ k: 'mist', x: x / group.length, y: y / group.length, r: group.length > 1 ? 62 : 36, life: 0.58 });
  },
  orbiter(u, o) { game.orbiters.push({ u, ...o, a: rand(0, TAU), hitT: new Map() }); },
  dash(u, t, hits, m) { if (u.reserve) { hitEnemy(t, unitDmg(u, m * hits), 0, 0, 0, u); return; } u.dash = { t, n: hits, m, cd: 0 }; },
};
function healUnit(u, v) { if (u.down || u.hp >= u.maxHp) return; u.hp = Math.min(u.maxHp, u.hp + v); if (v > 3) game.texts.push({ x: u.x, y: u.y - 50, v: '+' + Math.round(v), life: 0.8, heal: true }); }

// ---------------- 命中 / 擊殺 ----------------
function hitEnemy(e, dmg, kx = 0, ky = 0, kb = 0, src, magic = false, labelLife = 0.7) {
  if (e.dead) return;
  if (magic && e.magicWeak > 0) dmg *= 1.1;
  if (e.critWindow > 0 && e.critHits > 0) { e.critHits--; dmg *= 2; }
  if (e.brittle > 0) dmg *= 1.5;
  if (e.mark > 0) dmg *= 1.25;
  e.hp -= dmg; e.flash = 0.1;
  if (kb) { const l = Math.hypot(kx, ky) || 1, f = e.boss ? 0.05 : e.elite ? 0.3 : 1; e.x += kx / l * kb * f; e.y += ky / l * kb * f; }
  if (game.texts.length < 80) game.texts.push({ x: e.x + rand(-8, 8), y: e.y - e.r * 2 - 6, v: Math.round(dmg), life: labelLife, big: dmg > game.hero.base * 3 });
  if (e.hp <= 0) killEnemy(e, src);
}
function killEnemy(e, src) {
  e.dead = true; game.kills++;
  const mon = e.mon, g = game;
  if (g.chapter) {
    g.questTally[mon.id] = (g.questTally[mon.id] || 0) + 1;
    for (const goal of g.chapter.objectives) {
      if (goal.source !== mon.id || g.questTally[mon.id] % 2 !== 0) continue;
      const onGround = g.questDrops.filter(drop => drop.id === goal.id).length;
      if ((g.questTally[goal.id] || 0) + onGround < goal.count) {
        const drop = { id: goal.id, x: e.x, y: e.y };
        g.questDrops.push(g.fieldMap ? keepInField(drop) : drop);
      }
    }
  }
  const earnedExp = g.chapter ? Math.min(mon.exp, e.boss ? 130 + g.chapter.i * 125 : 12 + g.chapter.i * 9) : mon.exp;
  g.exp += earnedExp;
  g.gems.push({ x: e.x, y: e.y, v: e.boss ? 40 : Math.max(1, Math.round(Math.sqrt(earnedExp) / 2)), big: e.boss || mon.exp > 50 });
  const porters = allUnits().filter(u => u.kit.porter && !u.down).length;
  const coin = Math.round((4 + Math.sqrt(mon.hp) / 1.5) * (1 + 0.2 * porters));
  if (e.boss) for (let i = 0; i < 16; i++) g.coins.push({ x: e.x + rand(-40, 40), y: e.y + rand(-40, 40), v: coin * 4 });
  else if (Math.random() < 0.35 || (src && src.kit && src.kit.steal && Math.random() < 0.5)) g.coins.push({ x: e.x, y: e.y, v: coin });
  for (const [it, p] of mon.drops) if (GS.items[it] && Math.random() < Math.min(0.25, p * (e.boss ? 20 : 1.5))) {
    g.loot[it] = (g.loot[it] || 0) + 1;
    if (g.lootMsgT <= 0) { g.texts.push({ x: e.x, y: e.y - 40, v: `獲得 ${itemName(it)}`, life: 1.2, loot: true }); g.lootMsgT = 0.4; }
  }
  const tame = TAMEABLE[mon.zh];
  if (tame && !e.boss && !g.tamed.includes(tame) && Math.random() < 0.003) { g.tamed.push(tame); banner(`收服咗 ${mon.zh}！`); }
  g.fx.push({ k: 'burst', x: e.x, y: e.y - e.r, life: 0.45, max: 0.45 });
  if (e.elite || (e.boss && !e.final)) g.chests.push({ x: e.x, y: e.y });
  if (e.boss) { if (g.boss === e) g.boss = g.enemies.find(x => x.boss && !x.dead) || null; if (e.final && !g.chapter) { g.won = true; endRun(true); } }
}
function spawnEnemy(mon, isBoss, final) {
  const p = game.hero, a = rand(0, TAU);
  const radius = Math.hypot(W, H) / Z / 2 + 50;
  const R = game.chapter ? Math.min(250, radius) : radius;
  const s = enemyStats(mon, isBoss, game.zone);
  let scale = isBoss ? (final ? 1 : 0.6) : 1 + game.t / 60 * 0.1;
  if (game.chapter) {
    const i = game.chapter.i;
    const hpLimit = isBoss ? 520 + i * 500 : 62 + i * 45;
    s.hp = clamp(s.hp, isBoss ? hpLimit * 0.8 : 18 + i * 18, hpLimit);
    s.dmg = Math.min(s.dmg, (isBoss ? 20 : 11) + i * 3);
    scale = 1;
  }
  const e = { mon, boss: isBoss, final, x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R * 0.8, hp: s.hp * scale, maxHp: s.hp * scale, dmg: s.dmg, speed: s.speed, r: s.r,
    flash: 0, slow: 0, stop: 0, burn: 0, fear: 0, charm: 0, brittle: 0, blind: 0, mark: 0, atkSlow: 0, silence: 0, thorn: 0, magicWeak: 0, critWindow: 0, anim: rand(0, 4), face: 1, dead: false, atkCd: 0, special: rand(3, 6) };
  e.look = monLook(mon, false); if (isBoss) e.look = { ...e.look, scale: 1.8, key: e.look.key + 'B' };
  game.enemies.push(e); return e;
}

// ---------------- 單位更新 ----------------
const ALLY_ROAM_RADIUS = 155;
const ALLY_RETURN_RADIUS = 185;
const ALLY_REGROUP_RADIUS = 100;

function allyWaypoint(u, hero, dt) {
  const move = u.kit.move;
  if (move === 'orbit') {
    u.orbitCenter ??= { x: hero.x, y: hero.y };
    u.ang += dt * (u.kit.orbitSpd || 1.6);
    const r = u.kit.orbitR || 120;
    return { x: u.orbitCenter.x + Math.cos(u.ang) * r, y: u.orbitCenter.y + Math.sin(u.ang) * r * 0.7 };
  }

  if (move === 'melee' || move === 'front') {
    const target = move === 'front' ? A.densest(hero.x, hero.y, 220) : near(u.x, u.y, 240);
    if (target && d2(hero, target) < (ALLY_ROAM_RADIUS + 65) ** 2) {
      const dx = target.x - u.x, dy = target.y - u.y;
      const distance = Math.hypot(dx, dy);
      const step = Math.max(0, distance - target.r - (move === 'front' ? 36 : 24));
      if (step === 0) return u;
      return { x: u.x + dx * step / distance, y: u.y + dy * step / distance };
    }
  }

  if (near(u.x, u.y, move === 'slow' ? 110 : 300)) {
    u.roam = null;
    return u;
  }

  if (!u.roam || u.roam.idleUntil <= game.t) {
    const angle = rand(0, TAU), stride = rand(45, 105);
    u.roam = {
      x: u.x + Math.cos(angle) * stride,
      y: u.y + Math.sin(angle) * stride,
      idleUntil: game.t + rand(1.7, 3.1),
      startAt: game.t + rand(0.3, 0.85),
    };
  }
  return game.t < u.roam.startAt ? u : u.roam;
}

function moveAlly(u, hero, dt) {
  const distance = Math.hypot(u.x - hero.x, u.y - hero.y);
  if (distance > ALLY_RETURN_RADIUS) u.regrouping = true;
  else if (distance <= ALLY_REGROUP_RADIUS && u.regrouping) {
    u.regrouping = false;
    u.roam = null;
    u.orbitCenter = null;
  }

  const move = u.kit.move;
  let speed = move === 'slow' ? 120 : move === 'orbit' ? 320 : move === 'front' ? 220 : 260;
  let waypoint;
  if (u.regrouping) {
    waypoint = hero;
    speed = Math.max(speed, 220, hero.speed * game.mods.move + 55);
  } else {
    waypoint = allyWaypoint(u, hero, dt);
  }
  if (waypoint === u || (waypoint === u.roam && d2(hero, waypoint) > ALLY_ROAM_RADIUS ** 2)) {
    u.moving = false;
    return;
  }

  const hx = waypoint.x - hero.x, hy = waypoint.y - hero.y;
  const limit = Math.min(1, ALLY_ROAM_RADIUS / (Math.hypot(hx, hy) || 1));
  const point = { x: hero.x + hx * limit, y: hero.y + hy * limit };
  if (game.fieldMap) keepInField(point);
  const dx = point.x - u.x, dy = point.y - u.y;
  const remaining = Math.hypot(dx, dy);
  u.moving = remaining > 6;
  if (u.moving) {
    const step = Math.min(remaining, speed * dt);
    u.x += dx / remaining * step;
    u.y += dy / remaining * step;
    u.anim += dt * 6;
    u.dir = dirIndex(dx, dy);
    if (Math.abs(dx) > 2) u.face = dx < 0 ? -1 : 1;
  }
}

function updateUnit(u, dt) {
  const g = game, h = g.hero, k = u.kit;
  if (u.down) return;
  u.lunge = Math.max(0, u.lunge - dt); u.shield = Math.max(0, u.shield - dt);
  if (u.attackPoseTime > 0) u.attackPoseTime = Math.max(0, u.attackPoseTime - dt);
  const spdM = g.mods.spd * (u.reserve ? 0.4 : 1) * (g.mods.swift === u ? 1.1 : 1);
  const originalSkill = ORIGINAL_SKILL_CASTS[u.id];
  if (u.reserve) { u.x = h.x; u.y = h.y; u.mul = 0.3; }
  for (let i = 0; i < k.acts.length; i++) {
    u.timers[i] -= dt * spdM;
    if (u.timers[i] > 0) continue;
    const [cd, cast] = k.acts[i];
    if (cast(A, u, u.lv) === false) {
      u.timers[i] = 0.3;
      continue;
    }
    u.timers[i] = Math.max(0.12, cd(u.lv));
    if (originalSkill?.act === i) u.castAt = g.t;
  }
  if (u.reserve || u.role === 'hero') return;
  if (u.dash) {
    const ds = u.dash, t = ds.t;
    if (t.dead || ds.n <= 0) u.dash = null;
    else { const dx = t.x - u.x, dy = t.y - u.y, l = Math.hypot(dx, dy) || 1; u.x += dx / l * Math.min(l, 600 * dt); u.y += dy / l * Math.min(l, 600 * dt); u.face = dx < 0 ? -1 : 1; u.dir = dirIndex(dx, dy); ds.cd -= dt; if (l < t.r + 16 && ds.cd <= 0) { hitEnemy(t, unitDmg(u, ds.m), dx, dy, 14, u); ds.n--; ds.cd = 0.15; u.x -= dx / l * 24; u.y -= dy / l * 24; } u.anim += dt * 6; return; }
  }
  moveAlly(u, h, dt);
  const tgt = near(u.x, u.y, 300);
  if (tgt && !u.moving) { u.face = tgt.x < u.x ? -1 : 1; u.dir = dirIndex(tgt.x - u.x, tgt.y - u.y); }
}
function damageUnit(u, dmg, magic = false) {
  const g = game;
  if (u.shield > 0) { if (u.kit.counter) { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rand(0, 1); const x = u.x + Math.cos(a) * 60, y = u.y + Math.sin(a) * 45; g.fx.push({ k: 'strike', x, y, r: 45, col: '#c8d8ff', life: 0.3, max: 0.3 }); for (const e of inR(x, y, 45)) hitEnemy(e, unitDmg(u, 1.2), 0, 0, 0, u); } } return; }
  if (u.kit.shell && !g.hero.moving) dmg *= 0.1;
  dmg *= (1 - (u.kit.dr || 0)) * g.mods.taken * 100 / (100 + u.ac * 2);
  if (magic) dmg *= g.mods.magicTaken;
  if (u.role === 'hero' && g.fieldMap) dmg *= fieldEffect(g.fieldMap, u, g.t).taken;
  u.hp -= dmg; u.hurt = 0.15;
  if (u.role === 'hero') {
    if (!g.chapter) g.cargoHp = Math.max(0.3, g.cargoHp - dmg / u.maxHp * 0.15);
    if (u.hp <= 0) endRun(false);
    return;
  }
  if (u.hp <= 0) downUnit(u);
}
function downUnit(u) {
  const g = game; u.down = true; u.hp = 0; u.reviveT = 20; banner(`${mercName(u.id)} 倒下！`);
  g.field = g.field.filter(x => x !== u); u.role = 'reserve'; u.reserve = true; g.reserve.push(u);
  const ready = g.reserve.find(x => !x.down && !x.kit.porter);
  if (ready) promote(ready, u.slot);
}
function promote(u, slot) {
  const g = game; g.reserve = g.reserve.filter(x => x !== u); u.role = 'field'; u.reserve = false; u.mul = 1; u.slot = slot; u.x = g.hero.x + rand(-30, 30); u.y = g.hero.y + rand(-30, 30);
  u.roam = null; u.orbitCenter = null; u.regrouping = false;
  g.field.push(u); if (!g.fielded.includes(u.rec.uid)) g.fielded.push(u.rec.uid);
  g.fx.push({ k: 'ring', x: u.x, y: u.y, r: 60, col: '#ffd36a', life: 0.6, max: 0.6 });
}
function swapIn(i) {
  const g = game, r = g.reserve[i]; if (!r || r.down || g.swapCd > 0) return;
  g.swapCd = 3;
  if (g.field.length < FIELD_MAX) { const used = new Set(g.field.map(f => f.slot)); let s = 0; while (used.has(s)) s++; promote(r, s); return; }
  const out = g.field.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  g.field = g.field.filter(x => x !== out); out.role = 'reserve'; out.reserve = true;
  const idx = g.reserve.indexOf(r); g.reserve.splice(idx, 1, out);
  const slot = out.slot; r.role = 'field'; r.reserve = false; r.mul = 1; r.slot = slot; r.x = g.hero.x + rand(-30, 30); r.y = g.hero.y + rand(-30, 30); g.field.push(r);
  if (!g.fielded.includes(r.rec.uid)) g.fielded.push(r.rec.uid);
  g.fx.push({ k: 'ring', x: r.x, y: r.y, r: 60, col: '#ffd36a', life: 0.6, max: 0.6 });
  banner(`${mercName(r.id)} 上場！`);
}

// ---------------- 主循環 ----------------
const POWER_WAVE_BURST_SPACING = 32;
const POWER_WAVE_BURST_TIME = .36;

function advancePowerWave(pr, dt, enemies) {
  const { x, y, target } = pr;
  const step = Math.min(dt, pr.life);
  pr.x += pr.vx * step;
  pr.y += pr.vy * step;
  pr.life -= step;

  const locks = target && enemies.includes(target) ? [target] : [];
  const contact = firstGroundProjectileContact(pr, x, y, locks, enemyBounds(locks));
  if (contact) {
    pr.x = contact.x; pr.y = contact.y; pr.life = 0;
  }
  const dx = pr.x - x, dy = pr.y - y;
  const lengthSquared = dx * dx + dy * dy;
  const distance = Math.sqrt(lengthSquared);
  const speed = Math.hypot(pr.vx, pr.vy);
  const limit = contact ? distance - 6 : distance;
  let burstAt = pr.nextBurst ?? 0;
  // Each ink burst stays at its ground point. Age it by the fraction of this
  // step since the wave front reached that point, even on a long frame.
  for (; burstAt <= limit; burstAt += POWER_WAVE_BURST_SPACING) {
    const t = distance ? burstAt / distance : 0;
    A.fx({ k: 'powerWaveBurst', x: x + dx * t, y: y + dy * t, width: pr.w,
      max: POWER_WAVE_BURST_TIME, life: POWER_WAVE_BURST_TIME + burstAt / speed });
  }
  pr.nextBurst = burstAt - distance;
  for (const enemy of enemies) {
    if (enemy === target || enemy.dead || enemy.charm > 0 || pr.hit.has(enemy)) continue;
    const ex = enemy.x - x, ey = enemy.y - y;
    const t = clamp((ex * dx + ey * dy) / (lengthSquared || 1), 0, 1);
    if ((ex - dx * t) ** 2 + (ey - dy * t) ** 2 > (enemy.r + pr.w) ** 2) continue;
    pr.hit.add(enemy);
    A.fx({ k: 'hit', x: x + dx * t, y: y + dy * t, life: .16 });
    hitEnemy(enemy, pr.dmg, 0, 0, 0, pr.src);
    if (game.mode === 'over') return;
  }
  if (contact) {
    A.fx({ k: 'powerWaveHit', x: contact.x, y: contact.y, max: .23, life: .23 + distance / speed });
    hitEnemy(target, pr.dmg, 0, 0, 0, pr.src);
  }
}

export function update(dt) {
  const g = game, p = g.hero;
  g.t += dt; g.lootMsgT -= dt; g.shake = Math.max(0, g.shake - dt); g.swapCd = Math.max(0, g.swapCd - dt);
  for (const k in g.buffs) { for (const b of g.buffs[k]) b.t -= dt; g.buffs[k] = g.buffs[k].filter(b => b.t > 0); }
  let mx = 0, my = 0;
  if (keys.has('w') || keys.has('arrowup')) my -= 1; if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1; if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (stick.active) { mx = stick.dx; my = stick.dy; }
  if (g.autoMove) { mx = Math.cos(g.t * 0.4); my = Math.sin(g.t * 0.55) * 0.6; }
  const ml = Math.hypot(mx, my); p.moving = ml > 0.1;
  const terrainSpeed = g.fieldMap ? fieldEffect(g.fieldMap, p, g.t).speed : 1;
  if (p.moving) { p.dir = dirIndex(mx, my); const s = p.speed * g.mods.move * terrainSpeed * Math.min(1, ml) / ml; p.x += mx * s * dt; p.y += my * s * dt; p.anim += dt * 6; if (Math.abs(mx) > 0.1) p.face = mx < 0 ? -1 : 1; }
  if (g.fieldMap) {
    g.questTally[g.fieldMap.surveyId] = updateField(g.fieldMap, p, dt);
    const { damage } = fieldEffect(g.fieldMap, p, g.t);
    if (damage) damageUnit(p, damage * dt);
    if (g.mode === 'over') return;
  }
  p.inv = Math.max(0, p.inv - dt);

  const prog = Math.min(1, g.t / g.duration), chapter = g.chapter, reg = g.zone.reg;
  const extracting = g.fieldMap?.exit.active;
  if (!g.finalDone || extracting) {
    g.spawnAcc += dt * (extracting ? 2.2 : chapter ? 1.15 + chapter.i * 0.18 + Math.min(g.t / 100, 1.3) : 2.2 + g.t / 60 * 0.8);
    const c = prog * (reg.length - 1);
    const pool = reg.map((m, i) => [m, chapter ? (i === 0 ? 1.45 : 1) : Math.exp(-((i - c) ** 2) / 2) + 0.05]);
    while (g.spawnAcc >= 1 && g.enemies.length < (extracting ? 36 : chapter ? 65 : 220)) {
      g.spawnAcc -= 1;
      spawnEnemy(pickWeighted(pool), false, false);
    }
  }
  const bosses = g.zone.boss;
  if (!chapter && !g.midDone && g.t >= MID_BOSS_AT) { g.midDone = true; g.boss = spawnEnemy(bosses[0], true, false); banner(bosses[0].zh + ' 出現！'); }
  const bossReady = g.fieldMap ? expeditionBossReady(chapter, g.questTally) : g.t >= (chapter ? 12 : g.duration);
  if (!g.finalDone && bosses.length && bossReady) {
    g.finalDone = true;
    const fb = bosses[bosses.length - 1];
    g.boss = spawnEnemy(fb, true, true);
    banner('首領 ' + fb.zh + ' 出現！');
  }
  if (!chapter && !g.peddler && g.t >= g.nextPeddler) { const a = rand(0, TAU); g.peddler = { x: p.x + Math.cos(a) * 320, y: p.y + Math.sin(a) * 320, life: 40, anim: 0 }; g.nextPeddler += 150; banner('行商人嚟咗！'); }
  if (g.peddler) { g.peddler.life -= dt; g.peddler.anim += dt; if (g.peddler.life <= 0) g.peddler = null; else if (d2(g.peddler, p) < 34 * 34) openPeddler(); }

  g.mods = computeMods();
  periodic(dt);
  for (const l of g.later) l.t -= dt; const due = g.later.filter(l => l.t <= 0); g.later = g.later.filter(l => l.t > 0); for (const l of due) l.fn();
  updateUnit(p, dt);
  for (const u of g.field.slice()) updateUnit(u, dt);
  for (const u of g.reserve) { if (u.down) { u.reviveT -= dt; if (u.reviveT <= 0) { u.down = false; u.hp = u.maxHp * 0.6; } } else updateUnit(u, dt); }
  for (const u of g.temps) { updateUnit(u, dt); u.life -= dt; }
  g.temps = g.temps.filter(t => t.life > 0);
  if (g.field.length < FIELD_MAX) { const r = g.reserve.find(x => !x.down && !x.kit.porter); if (r) { const used = new Set(g.field.map(f => f.slot)); let s = 0; while (used.has(s)) s++; promote(r, s); } }
  const regen = g.mods.regen; if (regen && (g.regenT -= dt) <= 0) { g.regenT = 2; healUnit(p, p.maxHp * regen * 100); }

  for (const o of g.orbiters) { o.life -= dt; o.a += dt * o.spd; const cx = o.u.reserve ? p.x : o.u.x, cy = o.u.reserve ? p.y : o.u.y; o.x = cx + Math.cos(o.a) * o.r; o.y = cy + Math.sin(o.a) * o.r * 0.7;
    for (const e of inR(o.x, o.y, 18)) { const last = o.hitT.get(e) || 0; if (g.t - last > 0.4) { o.hitT.set(e, g.t); hitEnemy(e, unitDmg(o.u, o.dmgM), e.x - o.x, e.y - o.y, 6, o.u); } } }
  g.orbiters = g.orbiters.filter(o => o.life > 0);
  for (const lb of g.lobs) { lb.t += dt; if (lb.t >= lb.T) { lb.done = true; lb.fn(); } } g.lobs = g.lobs.filter(l => !l.done);

  const tanks = g.field.filter(u => u.kit.taunt && !u.down);
  for (const e of g.enemies) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt); e.slow = Math.max(0, e.slow - dt); e.stop = Math.max(0, e.stop - dt); e.fear = Math.max(0, e.fear - dt); e.brittle = Math.max(0, e.brittle - dt); e.silence = Math.max(0, e.silence - dt); e.atkCd -= dt / (e.atkSlow || 1);
    e.blind = Math.max(0, e.blind - dt); e.mark = Math.max(0, e.mark - dt);
    e.magicWeak = Math.max(0, e.magicWeak - dt); e.critWindow = Math.max(0, e.critWindow - dt);
    if (e.burn > 0) { e.burn -= dt; e.burnT = (e.burnT || 0) - dt; if (e.burnT <= 0) { e.burnT = 0.5; hitEnemy(e, p.base * 0.25 * g.mods.dmg); } }
    if (e.thorn > 0) { e.thorn -= dt; e.thornT = (e.thornT || 0) - dt; if (e.thornT <= 0) { e.thornT = 0.5; hitEnemy(e, e.thornDps * 0.5, 0, 0, 0, e.thornSrc); } }
    if (e.dead) continue;
    if (e.charm > 0) { e.charm -= dt; const t = near(e.x, e.y, 400); if (t) { const dx = t.x - e.x, dy = t.y - e.y, l = Math.hypot(dx, dy) || 1; e.x += dx / l * e.speed * 1.3 * dt; e.y += dy / l * e.speed * 1.3 * dt; e.face = dx < 0 ? -1 : 1; if (l < e.r + t.r + 4 && e.atkCd <= 0) { e.atkCd = 0.6; hitEnemy(t, e.maxHp * 0.15 + p.base, dx, dy, 6); } } e.anim += dt * 5; continue; }
    let tgt = p; for (const tk of tanks) if (d2(e, tk) < tk.kit.taunt ** 2) { tgt = tk; break; }
    const pulled = g.fields.some(f => f.kind === 'tornado' && d2(f, e) < f.r * f.r);
    let dx = tgt.x - e.x, dy = tgt.y - e.y; const l = Math.hypot(dx, dy) || 1;
    if (e.fear > 0) { dx = -dx; dy = -dy; }
    const sp = e.stop > 0 ? 0 : e.speed * (e.slow > 0 ? 0.45 : 1) * (1 - g.mods.slow) * (pulled ? 0.4 : 1);
    e.moving = sp > 0 && (l > e.r + 14 || e.fear > 0);
    if (e.moving) { e.x += dx / l * sp * dt; e.y += dy / l * sp * dt; e.anim += dt * 5; }
    e.face = dx < 0 ? -1 : 1; e.dir = dirIndex(dx, dy);
    if (l < e.r + 16 && e.stop <= 0 && e.fear <= 0 && e.atkCd <= 0) { e.atkCd = 0.7; e.attackAt = g.t; e.attackDir = e.dir; if (tgt === p) { if (p.inv <= 0 && attackLands(e)) { damageUnit(p, e.dmg); p.inv = 0.45; g.fx.push({ k: 'hurt', life: 0.2, max: 0.2 }); if (g.mode !== 'play') return; } } else if (attackLands(e)) damageUnit(tgt, e.dmg); }
    if ((e.boss || e.elite) && e.stop <= 0) { e.special -= dt / (e.atkSlow || 1); if (e.special <= 0) { e.special = e.boss ? 5 : 7; if (e.silence > 0) g.texts.push({ x: e.x, y: e.y - e.r * 3, v: '被沉默', life: 0.8, skill: true }); else bossSpecial(e); } }
    if (l > 1500 && !e.boss) { const a = rand(0, TAU), R = Math.hypot(W, H) / Z / 2 + 50; e.x = p.x + Math.cos(a) * R; e.y = p.y + Math.sin(a) * R; }
  }
  separate();
  for (const u of g.field.slice()) { if (u.down) continue; for (const e of g.enemies) if (!e.dead && e.charm <= 0 && e.stop <= 0 && d2(e, u) < (e.r + 14) ** 2 && e.atkCd <= 0) { e.atkCd = 0.8; if (attackLands(e)) damageUnit(u, e.dmg * 0.8); if (u.down) break; } }

  for (const e of g.enemies) e.atkSlow = 0;
  for (const f of g.fields) {
    f.life -= dt;
    if (f.visualOnly) continue;
    f.tick -= dt; if (f.follow === 'hero') { f.x = p.x; f.y = p.y; }
    const es = inR(f.x, f.y, f.r);
    for (const e of es) {
      if (f.slow) e.slow = Math.max(e.slow, 0.3);
      if (f.atkSlow) e.atkSlow = Math.max(e.atkSlow, f.atkSlow);
      if (f.kind === 'tornado') { const dx = f.x - e.x, dy = f.y - e.y; e.x += (-dy) * dt * 1.2 + dx * dt * 0.3; e.y += dx * dt * 1.2 + dy * dt * 0.3; }
    }
    if (f.kind === 'trap' && es.length && !f.sprung) {
      f.sprung = true; f.life = Math.min(f.life, 0.5);
      for (const e of es) {
        if (f.stop) e.stop = Math.max(e.stop, f.stop);
        if (f.slow) e.slow = Math.max(e.slow, 1.75);
        hitEnemy(e, f.dps * 2, 0, 0, 0, f.src);
      }
    }
    if (f.tick <= 1e-6 && f.kind !== 'trap') {
      const pulse = f.pulse || 0.4;
      f.tick += pulse;
      for (const e of es) hitEnemy(e, f.dps * pulse, 0, 0, 0, f.src, f.kind === 'inferno' || f.kind === 'tornado');
    }
  }
  g.fields = g.fields.filter(f => f.life > 0);
  for (const hz of g.hazards) { hz.life -= dt; if (d2(hz, p) < hz.r * hz.r && p.inv <= 0) { damageUnit(p, hz.dmg, true); p.inv = 0.5; if (g.mode !== 'play') return; } }
  g.hazards = g.hazards.filter(h => h.life > 0);

  let targetBounds;
  for (const pr of g.projs) {
    if (pr.kind === 'powerWave') {
      advancePowerWave(pr, dt, g.enemies);
      if (g.mode === 'over') {
        g.projs = g.projs.filter(projectile => projectile.life > 0);
        return;
      }
      continue;
    }
    const flameSting = pr.kind === 'flameSting';
    const sting = flameSting || pr.kind === 'spearSting';
    if (sting || pr.kind === 'groundThunder') {
      const { x, y } = pr;
      const step = sting ? Math.min(dt, pr.life) : dt;
      pr.x += pr.vx * step; pr.y += pr.vy * step;
      if (sting) pr.life -= step;
      else pr.age += dt;
      targetBounds ||= enemyBounds(g.enemies);
      const contact = firstGroundProjectileContact(pr, x, y, g.enemies, targetBounds);
      if (contact) {
        const target = contact.enemy;
        pr.life = 0;
        if (sting) {
          A.fx({ k: 'spearStingHit', x: target.x, y: target.y, flame: flameSting, life: flameSting ? 0.62 : 0.20 });
        } else if (target.thunderImpactAt !== g.t) {
          target.thunderImpactAt = g.t;
          A.fx({ k: 'thunderImpact', x: target.x, y: target.y, col: pr.col, life: 0.15 });
        }
        hitEnemy(target, pr.dmg, 0, 0, 0, pr.src, true);
        if (g.mode === 'over') {
          g.projs = g.projs.filter(projectile => projectile.life > 0);
          return;
        }
      }
      continue;
    }
    if (pr.homing) { const t = near(pr.x, pr.y, 220); if (t) { const a = Math.atan2(t.y - pr.y, t.x - pr.x), v = Math.hypot(pr.vx, pr.vy), c = Math.atan2(pr.vy, pr.vx); const da = Math.atan2(Math.sin(a - c), Math.cos(a - c)); const na = c + clamp(da, -pr.homing * dt, pr.homing * dt); pr.vx = Math.cos(na) * v; pr.vy = Math.sin(na) * v; } }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    for (const e of g.enemies) {
      if (e.dead || e.charm > 0 || pr.hit.has(e)) continue;
      const x = e.x - pr.x, y = e.y - pr.y - e.r;
      if (x * x + y * y < (e.r + (pr.w || 6)) ** 2) {
        pr.hit.add(e);
        if (pr.splash) {
          A.fx({ k: 'boom', x: e.x, y: e.y, r: pr.splash, col: pr.col || '#c8d8ff', life: 0.25 });
          for (const target of inR(e.x, e.y, pr.splash)) {
            hitEnemy(target, pr.dmg, 0, 0, 0, pr.src);
            if (pr.stopT) target.stop = Math.max(target.stop, pr.stopT);
          }
        }
        else {
          hitEnemy(e, pr.dmg, pr.vx, pr.vy, pr.knock, pr.src);
          if (pr.knock) targetBounds = null;
        }
        if (pr.stopT) e.stop = Math.max(e.stop, pr.stopT); if (pr.slowT) e.slow = Math.max(e.slow, pr.slowT); if (pr.burn) e.burn = Math.max(e.burn, pr.burn);
        g.fx.push({ k: 'hit', x: pr.x, y: pr.y, col: pr.col, life: 0.18, max: 0.18 });
        if (--pr.pierce <= 0) { pr.life = 0; break; }
      }
    }
  }
  g.projs = g.projs.filter(pr => pr.life > 0);
  for (const b of g.eprojs) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (d2(b, p) < 14 * 14 && p.inv <= 0) { damageUnit(p, b.dmg, true); p.inv = 0.4; b.life = 0; if (g.mode !== 'play') return; } for (const u of g.field.slice()) if (!u.down && b.life > 0 && d2(b, u) < 14 * 14) { damageUnit(u, b.dmg, true); b.life = 0; } }
  g.eprojs = g.eprojs.filter(b => b.life > 0);
  g.enemies = g.enemies.filter(e => !e.dead);

  const porters = allUnits().filter(u => u.kit.porter && !u.down).length;
  const magnet = 75 * (1 + 0.3 * porters + (p.kit.magnet || 0)) * g.mods.magnet;
  for (const list of [g.gems, g.coins, g.questDrops]) for (const o of list) {
    const dd = d2(o, p);
    if (dd < magnet * magnet || o.pull) { o.pull = true; const dx = p.x - o.x, dy = p.y - o.y, l = Math.hypot(dx, dy) || 1; o.x += dx / l * 520 * dt; o.y += dy / l * 520 * dt; }
    if (dd < 18 * 18) { o.got = true; if (list === g.gems) gainXp(o.v);
      else if (list === g.coins) g.silver += o.v;
      else g.questTally[o.id] = (g.questTally[o.id] || 0) + 1; }
  }
  g.gems = g.gems.filter(o => !o.got); g.coins = g.coins.filter(o => !o.got);
  g.questDrops = g.questDrops.filter(o => !o.got);
  if (chapter && !g.practice && g.mode === 'play') {
    const status = g.fieldMap
      ? updateExtraction(g.fieldMap, chapter, g.questTally, p, dt)
      : chapter.objectives.every(goal => (g.questTally[goal.id] || 0) >= goal.count) ? 'complete' : 'objectives';
    if (status === 'opened') banner('任務完成！返撤離點帶走戰利品');
    if (status === 'complete') { g.won = true; endRun(true); return; }
  }
  if (g.gems.length > 400) { const extra = g.gems.splice(0, g.gems.length - 300); g.gems.push({ x: extra[0].x, y: extra[0].y, v: extra.reduce((s, x) => s + x.v, 0), big: true }); }
  for (const f of g.fx) f.life -= dt; g.fx = g.fx.filter(f => f.life > 0);
  for (const t of g.texts) { t.life -= dt; t.y -= 34 * dt; } g.texts = g.texts.filter(t => t.life > 0);
  for (const u of allUnits()) if (u.hurt) u.hurt = Math.max(0, u.hurt - dt);
  if (g.pendingLevels > 0 && g.mode === 'play') openLevelUp();
}
const attackLands = e => e.blind <= 0 || Math.random() < 0.55;
function bossSpecial(e) {
  const g = game, n = e.boss ? 14 : 8, base = rand(0, TAU);
  e.castAt = g.t;
  g.fx.push({ k: 'ring', x: e.x, y: e.y, r: e.r * 2.5, col: '#e65a3a', life: 0.5, max: 0.5 });
  for (let i = 0; i < n; i++) { if (!attackLands(e)) continue; const a = base + i / n * TAU; g.eprojs.push({ x: e.x, y: e.y - e.r, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, life: 3, dmg: e.dmg * 0.8 }); }
  g.hazards.push({ x: e.x, y: e.y, r: e.boss ? 90 : 60, life: 8, dmg: e.dmg * 0.5 });
}
function separate() {
  const cell = 32, grid = new Map(), E = game.enemies;
  for (const e of E) { const k = ((e.x / cell) | 0) * 100003 + ((e.y / cell) | 0); let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(e); }
  for (const e of E) {
    const cx = (e.x / cell) | 0, cy = (e.y / cell) | 0;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { const b = grid.get((cx + ox) * 100003 + cy + oy); if (!b) continue;
      for (const o of b) { if (o === e) continue; const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), m = (e.r + o.r) * 0.85; if (d > 0 && d < m) { const w = o.boss ? 1 : e.boss ? 0 : 0.5, push = (m - d) * 0.5 * w; e.x += dx / d * push; e.y += dy / d * push; } } }
  }
}
function periodic(dt) {
  const g = game, p = g.hero;
  if (!g.chapter && !g.finalDone && g.t >= g.nextElite) {
    g.nextElite += 75; const reg = g.zone.reg, mon = reg[Math.min(reg.length - 1, Math.floor(Math.min(1, g.t / RUN_SECONDS) * reg.length))];
    const e = spawnEnemy(mon, false, false); e.elite = true; e.hp *= 12; e.maxHp *= 12; e.r *= 1.4; e.dmg *= 1.5; e.look = monLook(mon, true);
    banner(`精英 ${mon.zh} 出現！打低有寶箱`);
  }
  for (const c of g.chests) if (!c.got && d2(c, p) < 34 * 34) { c.got = true; openChest(); }
  g.chests = g.chests.filter(c => !c.got);
  for (const c of activeCombos()) {
    g.comboT[c.n] = (g.comboT[c.n] ?? 3) - dt; if (g.comboT[c.n] > 0) continue; g.comboT[c.n] = c.cd;
    const t = near(p.x, p.y, 420); if (!t && c.n !== '堅固之盾') continue;
    banner(`合擊技：${c.n}`);
    if (c.n === '召喚不死鳥') { const dx = t.x - p.x, dy = t.y - p.y, l = Math.hypot(dx, dy) || 1, dmg = g.field.reduce((s, u) => s + unitDmg(u, 1), 0) * 2;
      g.projs.push({ x: p.x, y: p.y - 30, vx: dx / l * 520, vy: dy / l * 520, life: 2, kind: 'phoenix', dmg, pierce: 999, hit: new Set(), w: 30, knock: 10 }); }
    else if (c.n === '堅固之盾') A.buff('taken', 0.3, 8);
  }
}
function gainXp(v) { const g = game; if (g.practice) return; g.xp += v; while (g.xp >= g.xpNext) { g.xp -= g.xpNext; g.level++; g.pendingLevels++; g.xpNext = Math.floor(5 + g.level * 3 + Math.pow(g.level, 1.35)); } }

// ---------------- 升級選擇 ----------------
const jobOf = id => (M(id)?.to || []).find(t => t.k === '轉職' && M(t.id));
const kitName = id => kitOf(id).name;
const LV_HINT = { 2: '攻擊力 +30%', 3: '更多投射物／範圍', 4: '冷卻縮短', 5: '滿級：之後可以轉職' };
function upCard(u) {
  return { t: 'up', u, title: mercName(u.id), sub: `${u.role === 'hero' ? '主角' : u.reserve ? '後援' : '上場'} ・ Lv ${u.lv} → ${u.lv + 1}`, desc: `${kitName(u.id)}<br>${LV_HINT[u.lv + 1] || ''}`, look: u.id };
}
function jobCard(u) {
  const j = jobOf(u.id); if (!j) return null;
  return { t: 'job', u, to: j.id, title: `轉職：${mercName(j.id)}`, sub: `${mercName(u.id)} → ${mercName(j.id)}（今場有效）`, desc: kitName(j.id), tag: 'job', look: j.id };
}
function recruitPool() { const have = new Set(allUnits().map(u => u.id).concat(game.recruited)); return HIRABLE.filter(id => GS.mercs[id] && !have.has(id)); }
function recruitCard(id) { return { t: 'recruit', id, title: `招募：${mercName(id)}`, sub: '加入後援（今場有效）', desc: kitName(id), tag: 'recruit', look: id }; }
function hasRecruitSlot(g) {
  return !g.fieldMap && g.reserve.length < RESERVE_MAX && g.field.length + g.reserve.length < FIELD_MAX + RESERVE_MAX;
}
function spiritCards() {
  const g = game;
  if (g.spirit != null) {
    if (g.spiritLv >= SPIRIT_MAX_LEVEL) return [];
    const sp = SPIRITS[g.spirit], lv = g.spiritLv + 1;
    return [{ t: 'spirit', i: g.spirit, lv, title: `${sp.zh} 強化`, sub: `精靈 Lv ${g.spiritLv} → ${lv}`,
      desc: `效果強度 ${Math.round(spiritScale(g.spiritLv) * 100)}% → ${Math.round(spiritScale(lv) * 100)}%<br>${sp.sk}`, tag: 'fuse' }];
  }
  const maxGr = Math.min(5, 1 + Math.floor(g.t / 150));
  return SPIRITS.map((sp, i) => ({ sp, i })).filter(({ sp }) => sp.gr <= maxGr)
    .map(({ sp, i }) => ({ t: 'spirit', i, lv: 1, title: `精靈：${sp.zh}`, sub: `${sp.el} ・ ${sp.gr} 階 ・ Lv 1`, desc: sp.sk, tag: 'fuse' }));
}
function formCards() {
  const g = game, out = [];
  if (g.form) { if (g.form.lv < 5) { const f = FORMS[g.form.i]; out.push({ t: 'form', i: g.form.i, lv: g.form.lv + 1, title: `${f.n} 強化`, sub: `陣型 Lv ${g.form.lv} → ${g.form.lv + 1}`, desc: f.lv[g.form.lv].map(([k, v]) => `${k} +${v}`).join('、'), tag: 'job' }); } }
  else FORMS.forEach((f, i) => out.push({ t: 'form', i, lv: 1, title: `佈陣：${f.n}`, sub: '陣型 Lv 1', desc: f.desc, tag: 'job' }));
  return out;
}
function buildChoices(chest) {
  const g = game, c = [];
  for (const u of [g.hero, ...g.field, ...g.reserve]) {
    if (u.kit.porter) continue;
    if (u.lv < 5) c.push([upCard(u), u.role === 'hero' ? 4 : u.reserve ? 1.5 : 4]);
    else { const jc = jobCard(u); if (jc) c.push([jc, chest ? 10 : 6]); }
  }
  if (hasRecruitSlot(g)) for (const id of recruitPool()) c.push([recruitCard(id), 0.6]);
  for (const fc of formCards()) c.push([fc, g.form ? 1.5 : 0.25]);
  for (const sc of spiritCards()) c.push([sc, g.spirit == null ? 0.25 : 1.5]);
  const out = []; let guard = 0;
  while (out.length < 3 && c.length && guard++ < 80) { const x = pickWeighted(c); if (!out.includes(x)) out.push(x); }
  if (!out.length) out.push({ t: 'silver', title: '銀兩 +150', sub: '', desc: '全部滿晒' });
  return out;
}
function openLevelUp() { game.mode = 'levelup'; game.chest = false; game.choices = buildChoices(false); renderLevelUp(); }
function openChest() { game.mode = 'levelup'; game.chest = true; game.choices = buildChoices(true); renderLevelUp(); }
function cardImg(id) { return id && GS.mercs[id] ? `<img class="cimg" data-pid="${id}" src="${inkPortrait(id, 48)}">` : ''; }
function renderLevelUp() {
  setOverlay(`<div class="panel ink"><h2>${game.chest ? '寶箱！' : '升級！'}</h2><div class="cards">${game.choices.map((v, i) => `<button class="card ${v.tag || ''}" data-i="${i}"><div class="key">${i + 1}</div>${cardImg(v.look)}<div class="ct">${v.title}</div><div class="cs">${v.sub}</div><div class="cd">${v.desc}</div></button>`).join('')}</div>
    ${game.rerolls > 0 && !game.chest ? `<button class="btn small" id="reroll">重抽（剩 ${game.rerolls}）</button>` : ''}</div>`);
  overlay.querySelectorAll('.card').forEach(b => b.onclick = () => pickChoice(+b.dataset.i));
  const rr = document.getElementById('reroll'); if (rr) rr.onclick = () => { game.rerolls--; game.choices = buildChoices(false); renderLevelUp(); };
}
export function pickChoice(i) {
  const g = game, c = g?.choices[i]; if (!c || g.mode !== 'levelup') return;
  if ((c.t === 'recruit' && (!hasRecruitSlot(g) || !recruitPool().includes(c.id))) ||
      (c.t === 'spirit' && !spiritCards().some(card => card.i === c.i && card.lv === c.lv))) {
    g.choices = buildChoices(g.chest);
    renderLevelUp();
    return;
  }
  if (c.t === 'up') { c.u.lv++; if (c.u.lv === 5 && jobOf(c.u.id)) banner(`${mercName(c.u.id)} 滿級！之後可以轉職`); }
  else if (c.t === 'job') { const from = mercName(c.u.id); setKit(c.u, c.to); c.u.lv = 3; g.fx.push({ k: 'ring', x: c.u.x, y: c.u.y, r: 90, col: '#ffd36a', life: 0.8, max: 0.8 }); banner(`${from} 轉職做 ${mercName(c.to)}！`); }
  else if (c.t === 'recruit') { const rec = { uid: -1 - g.recruited.length, id: c.id, lv: Math.max(M(c.id).lv || 1, g.hero.rec.lv), exp: 0, equip: {} }; g.recruited.push(c.id); const u = makeUnit(rec, 'reserve'); g.reserve.push(u); banner(`${mercName(c.id)} 加入後援！`); }
  else if (c.t === 'form') { g.form = { i: c.i, lv: c.lv }; const hpM = 1 + (formMods(FORMS[c.i], c.lv).hp || 0); const mh = Math.round(combatStats(g.hero.rec).hp * hpM); g.hero.hp += Math.max(0, mh - g.hero.maxHp); g.hero.maxHp = mh; }
  else if (c.t === 'spirit') { g.spirit = c.i; g.spiritLv = c.lv; }
  else g.silver += 150;
  if (g.chest) { g.chest = false; g.mode = 'play'; setOverlay(''); if (g.pendingLevels > 0) openLevelUp(); return; }
  g.pendingLevels--;
  if (g.pendingLevels > 0) { g.choices = buildChoices(false); renderLevelUp(); } else { g.mode = 'play'; setOverlay(''); }
}

function openPeddler() {
  game.mode = 'peddler';
  const HEAL = { 人蔘: 0.3, 人蔘酒: 0.2, 崔家藥丸: 0.6 };
  const items = Object.values(GS.cons).map(it => ({ ...it, heal: HEAL[it.zh] || 0.3, cost: Math.max(10, Math.round(it.p / 5)) }));
  const render = () => {
    setOverlay(`<div class="panel ink"><h2>行商人</h2><p class="muted">本局銀兩：<b class="gold">${game.silver}</b></p><div class="cards">
      ${items.map((it, i) => `<button class="card shop" data-i="${i}" ${game.silver < it.cost ? 'disabled' : ''}><div class="ct">${it.zh}</div><div class="cs gold">${it.cost} 兩</div><div class="cd">${it.desc}<br>全隊回復 ${Math.round(it.heal * 100)}% 血量</div></button>`).join('')}
      </div><button class="btn" id="leave">告辭</button></div>`);
    overlay.querySelectorAll('.card').forEach(b => b.onclick = () => { const it = items[+b.dataset.i]; if (game.silver < it.cost) return; game.silver -= it.cost; for (const u of [game.hero, ...game.field]) healUnit(u, u.maxHp * it.heal); render(); });
    document.getElementById('leave').onclick = () => { game.peddler = null; game.mode = 'play'; setOverlay(''); };
  };
  render();
}

let bannerText = '', bannerT = 0;
function banner(t) { bannerText = t; bannerT = 2.5; }
function togglePause() {
  if (game.mode === 'play') {
    game.mode = 'pause';
    setOverlay(`<div class="panel ink"><h2>暫停</h2><p>${game.zone.zh} ・ ${fmtTime(game.t)}</p><button class="btn" id="resume">繼續</button><button class="btn small" id="quit">${game.fieldMap ? '放棄出征（只保留經驗）' : '撤退（保留經驗同戰利品）'}</button></div>`);
    document.getElementById('resume').onclick = togglePause; document.getElementById('quit').onclick = () => endRun(false);
  } else if (game.mode === 'pause') { game.mode = 'play'; setOverlay(''); }
}
export function endRun(win) {
  if (game.mode === 'over') return;
  game.mode = 'over';
  if (game.practice) {
    game = null;
    enterTownView();
    openCamp('expeditions');
    return;
  }
  game.fielded = game.fielded.filter(uid => uid >= 0);
  const chapter = game.chapter;
  const res = applyRunResult(game, win);
  const next = res.expeditionCleared
    ? EXPEDITIONS.find(entry => !entry.side && entry.prerequisite === chapter.key)
    : res.storyAdvanced && CHAPTERS[save.storyCleared];
  const lootList = Object.entries(game.loot).map(([i, n]) => `${itemName(i)} ×${n}`).join('、') || '（冇）';
  setOverlay(`<div class="panel ink"><h2>${win ? (chapter ? `${chapter.title}・完成` : `${game.zone.zh} 平定！`) : '撤退'}</h2>
    <p>存活 ${fmtTime(game.t)} ・ 擊殺 ${game.kills}</p>
    <p>主角經驗 <b>${Math.round(res.heroExp).toLocaleString()}</b> ・ 銀兩 <b class="gold">${res.silver.toLocaleString()} 兩</b>${res.storyAdvanced || res.expeditionCleared ? '（含首通獎勵）' : win && !chapter ? '（含平定獎勵）' : ''}</p>
    ${res.levelUps.length ? `<p>${res.levelUps.map(x => `${x.name} Lv ${x.from} → <b>${x.to}</b>`).join('<br>')}</p>` : ''}
    ${game.tamed.length ? `<p class="gold">收服：${game.tamed.map(mercName).join('、')}</p>` : ''}
    ${res.unlocked ? `<p class="gold">${res.unlocked}</p>` : ''}${res.lost.length ? `<p class="bad">貨物損失：${res.lost.join('、')}</p>` : ''}
    ${win && chapter?.result ? `<p>${chapter.result}</p>` : ''}
    ${next ? `<p class="gold">下一站 ・ ${next.location} ・ ${next.title}</p>` : ''}
    <p class="muted">${res.lostExpeditionLoot ? '未完成撤離，戰利品同本場銀兩留喺場內。' : `戰利品：${lootList}`}</p>
    ${win && chapter?.expedition ? `<p class="muted">${chapter.refs?.map((id, index) =>
      `<a href="${QUEST_WIKI}#${id}" target="_blank" rel="noopener">原作任務${chapter.refs.length > 1 ? ' ' + (index + 1) : ''}</a> ・ `).join('') || ''}<a href="${QUEST_WIKI}#${chapter.place}" target="_blank" rel="noopener">原作地圖</a></p>` : ''}
    ${chapter ? `<button class="btn" id="storyResult">${win ? (chapter.expedition ? '返回出征名單' : '查看主線任務') : '再試一次'}</button>` : ''}
    <button class="btn ${chapter ? 'small' : ''}" id="tocamp">入城</button></div>`);
  const storyResult = document.getElementById('storyResult');
  if (storyResult) storyResult.onclick = () => {
    if (!win) { startRun(chapter.zoneIdx, null, chapter); return; }
    game = null; enterTownView(); openCamp(chapter.expedition ? 'expeditions' : 'story');
    if (chapter.expedition) overlay.querySelector(`[data-expedition="${next?.key || chapter.key}"]`)?.focus();
  };
  document.getElementById('tocamp').onclick = () => { game = null; enterTownView(); };
}

// ---------------- 繪圖 ----------------
const FONT_NUM = '"Noto Serif TC","Songti TC","PMingLiU",serif';
const frameOf = u => u.moving || u.dash ? Math.floor((u.anim || 0) * 2) % 8 / 2 : 0;
function drawLocal(rot, idl, moving, dir, face, x, y, scale = 0.8) {
  const f = localFrame(rot, idl, moving, dir || 0, game ? game.t : attractT, face);
  if (!f) return false;
  const w = f.img.width * scale, h = f.img.height * scale;
  ctx.save(); ctx.translate(x, y + 6); if (f.flip) ctx.scale(-1, 1); ctx.drawImage(f.img, -w / 2, -h, w, h); ctx.restore();
  return true;
}
function drawUnitSprite(u) {
  const dir = u.lunge > 0 ? u.attackDir ?? u.dir : u.dir;
  const id = u.lookId !== undefined ? u.lookId : u.id;
  if (!id) { inkShadow(ctx, u.x, u.y, 12); drawSprite(ctx, { body: 'bird', robe: '#c8302c', key: 'tengu' }, u.x, u.y, u.face, frameOf(u), { dir }); return; }
  const m = M(id), lk = lookOf(id);
  if (drawOriginalUnit(ctx, id, u, game.t, ctx.globalAlpha, spriteHeight(lk))) return;
  inkShadow(ctx, u.x, u.y, lk.body === 'rider' || lk.body === 'cart' || lk.body === 'golem' || lk.body === 'deity' ? 26 : 15);
  if (m && drawLocal(m.rot, m.idl, u.moving || u.lunge > 0, dir, u.face, u.x, u.y)) return;
  if (!drawPaintedFigure(ctx, id, u, game.t)) {
    drawSprite(ctx, lk, u.x, u.y, u.face, frameOf(u), { dir, lunge: u.lunge > 0, flash: u.hurt, scale: 1.06 });
  }
}
function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#1a1612'; ctx.fillRect(0, 0, W, H);
  if (!game && town.on) { drawTown(ctx, W, H, blit, label, shadow, drawLocal, INK); drawStick(); return; }
  if (!game) { drawAttract(); return; }
  const g = game, p = g.hero, vw = W / Z, vh = H / Z;
  const sk = g.shake > 0 ? g.shake * 14 : 0;
  const camX = p.x - vw / 2 + rand(-sk, sk), camY = p.y - vh / 2 - 10 + rand(-sk, sk);
  ctx.setTransform(DPR * Z, 0, 0, DPR * Z, 0, 0);
  const originalGround = g.fieldMap && drawOriginalTerrain(ctx, g.chapter.map, camX, camY, vw, vh);
  let paintedGround = false;
  if (!originalGround) {
    drawInkGround(ctx, g.theme, camX, camY, vw, vh, g.t);
    if (g.fieldMap) paintedGround = drawArenaPainting(ctx, g.chapter.map, g.theme.texture, camX, camY);
  }
  ctx.translate(-camX, -camY);
  if (originalGround) {
    drawOriginalScenery(ctx, g.chapter.map);
    drawOriginalTerrainPatches(ctx, g.chapter.map, g.fieldMap.patches);
  }
  else if (g.fieldMap && !paintedGround) {
    const materials = { rough: 'gravel', tide: 'gravel', trap: 'cavern', cover: 'earth' };
    for (const p of g.fieldMap.patches) {
      const x = p.x - p.width / 2, y = p.y - p.height / 2;
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.beginPath(); ctx.roundRect(x, y, p.width, p.height, 13); ctx.clip();
      paintPublishedTerrain(ctx, materials[p.type], x, y, p.width, p.height, x, y);
      ctx.restore();
    }
  }
  if (g.fieldMap) drawExpeditionField(ctx, g.fieldMap, g.t);
  const inView = (x, y, m = 120) => x > camX - m && x < camX + vw + m && y > camY - m && y < camY + vh + m * 1.6;
  for (const hz of g.hazards) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, hz.x, hz.y, hz.r * 1.2, 'rgba(230,80,30,.55)', Math.min(1, hz.life / 2)); ctx.restore(); ctx.strokeStyle = 'rgba(160,30,20,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hz.x, hz.y, hz.r, hz.r * 0.45, 0, 0, TAU); ctx.stroke(); }
  for (const f of g.fields) drawField(f);
  for (const gm of g.gems) if (inView(gm.x, gm.y)) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, gm.x, gm.y - 4, gm.big ? 14 : 9, 'rgba(98,240,200,.9)'); ctx.restore(); ctx.fillStyle = '#2e8f78'; ctx.beginPath(); ctx.moveTo(gm.x, gm.y - 10); ctx.lineTo(gm.x + 4, gm.y - 4); ctx.lineTo(gm.x, gm.y + 2); ctx.lineTo(gm.x - 4, gm.y - 4); ctx.fill(); }
  for (const c of g.chests) { const y = c.y + Math.sin(g.t * 4) * 2; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, c.x, y - 10, 40, 'rgba(255,200,90,.6)'); ctx.restore(); ctx.fillStyle = '#7a3a1a'; ctx.strokeStyle = '#17110c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(c.x - 14, y - 18, 28, 18, 3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#d8a73a'; ctx.fillRect(c.x - 14, y - 12, 28, 3); }
  for (const drop of g.questDrops) if (inView(drop.x, drop.y)) {
    const x = drop.x, y = drop.y - 8, color = drop.id === 'gi2206' ? '#a24742' : '#417a83';
    ctx.fillStyle = color; ctx.strokeStyle = '#fff0be'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  for (const c of g.coins) if (inView(c.x, c.y)) { ctx.fillStyle = '#e7c04a'; ctx.strokeStyle = '#7a4a10'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(c.x, c.y - 6, 5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#7a4a10'; ctx.fillRect(c.x - 1.5, c.y - 7.5, 3, 3); }
  const ents = [];
  for (const e of g.enemies) if (inView(e.x, e.y)) ents.push(e);
  for (const u of g.field) ents.push(u); for (const t of g.temps) ents.push(t); ents.push(p);
  if (g.peddler) ents.push({ peddler: 1, x: g.peddler.x, y: g.peddler.y });
  ents.sort((a, b) => a.y - b.y);
  for (const f of g.fx) {
    if (f.k === 'mist' && inView(f.x, f.y, f.r)) drawGroundMist(ctx, f);
  }
  for (const unit of ents) {
    if (unit.shield > 0) {
      ctx.strokeStyle = '#b78e4d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(unit.x, unit.y + 1, 31, 10, 0, 0, TAU);
      ctx.stroke();
    }
  }
  for (const e of ents) {
    if (e.peddler) { drawSprite(ctx, { body: 'human', robe: '#3a7a5a', hat: 'gat', wpn: 'none', key: 'peddler' }, e.x, e.y, 1, Math.floor(g.t * 3) % 4); label('行商人', e.x, e.y + 16, '#2e6f4e'); continue; }
    if (e.mon) { drawEnemy(e); continue; }
    if (e === p && p.inv > 0 && Math.floor(p.inv * 20) % 2) ctx.globalAlpha = 0.6;
    drawUnitSprite(e); ctx.globalAlpha = 1;
    if (e.role !== 'temp') bar(e.x, e.y + 8, e === p ? 40 : 28, e.hp / e.maxHp, e === p ? '#a8261c' : '#3a8a5a');
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const o of g.orbiters) { glow(ctx, o.x, o.y - 16, 22, 'rgba(255,210,120,.7)'); ctx.save(); ctx.translate(o.x, o.y - 16); ctx.rotate(g.t * 12); ctx.strokeStyle = o.col || '#d8b860'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke(); ctx.restore(); }
  for (const pr of g.projs) {
    if (pr.kind === 'powerWave') continue;
    if (pr.kind !== 'groundThunder' || inView(pr.x, pr.y, 100)) drawProj(pr);
  }
  for (const b of g.eprojs) glow(ctx, b.x, b.y, 12, 'rgba(230,70,40,.9)');
  ctx.restore();
  for (const lb of g.lobs) {
    const k = lb.t / lb.T, x = lb.sx + (lb.x - lb.sx) * k;
    const y = lb.sy + (lb.y - lb.sy) * k - Math.sin(k * Math.PI) * 32;
    const angle = Math.atan2(lb.y - lb.sy, lb.x - lb.sx);
    const drawn = lb.kind === 'turtleFireball'
      ? drawDirectionalSkillArt(ctx, lb.kind, k, x, y, angle, 0.54)
      : lb.kind === 'bindShot'
        ? drawPaintedSkillLob(ctx, lb.kind, x, y, angle, k)
        : drawOriginalSkillArt(ctx, lb.kind, k, x, y, 0.48);
    if (!drawn && !drawPaintedSkillLob(ctx, lb.kind, x, y, angle, k)) {
      drawPowerWave(ctx, x, y, angle, lb.kind === 'bindShot' ? 11 : 18);
    }
  }
  for (const f of g.fx) {
    if (f.k !== 'mist' && (!Number.isFinite(f.x) || inView(f.x, f.y, f.len || (f.r || 0) + 180))) drawFx(f, camX, camY, vw, vh);
  }
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  for (const t of g.texts) {
    if (!inView(t.x, t.y)) continue;
    ctx.globalAlpha = clamp(t.life / 0.3, 0, 1);
    const size = t.skill ? 15 : t.big ? 22 : t.loot ? 14 : 16;
    ctx.font = `bold ${size}px ${FONT_NUM}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f3e4cbd9';
    ctx.strokeText(t.v, t.x, t.y);
    ctx.fillStyle = t.heal ? '#2f674f' : t.big ? '#8a3226' : t.loot ? '#734917' : '#372d25';
    ctx.fillText(t.v, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawInkPost(ctx, W, H, g.t);
  if (g.fx.some(f => f.k === 'hurt')) { ctx.fillStyle = 'rgba(168,38,28,.18)'; ctx.fillRect(0, 0, W, H); }
  const toScr = (x, y) => [(x - camX) * Z, (y - camY) * Z];
  if (g.peddler) edgeArrow(...toScr(g.peddler.x, g.peddler.y), '#2e6f4e');
  if (g.boss && !g.boss.dead) edgeArrow(...toScr(g.boss.x, g.boss.y), '#a8261c');
  if (g.fieldMap?.exit.active) edgeArrow(...toScr(g.fieldMap.exit.x, g.fieldMap.exit.y), '#40865c');
  drawHud();
  drawStick();
}
function bar(x, y, w, v, col) { ctx.fillStyle = 'rgba(23,17,12,.55)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 5); ctx.fillStyle = col; ctx.fillRect(x - w / 2, y, w * clamp(v, 0, 1), 3); }
function drawEnemy(e) {
  const m = e.mon, fr = Math.floor(e.anim) % 4;
  const alpha = e.charm > 0 ? 0.85 : 1;
  if (!drawOriginalUnit(ctx, m.id, e, game.t, alpha, spriteHeight(e.look))) {
    inkShadow(ctx, e.x, e.y, e.r * (e.boss ? 1.5 : 1.1));
    if (!drawLocal(m.rot, m.idl, true, e.dir, e.face, e.x, e.y, e.boss ? 1.4 : e.elite ? 1.1 : 0.8) &&
        !drawPaintedTanuki(ctx, e, game.t, alpha)) {
      drawSprite(ctx, e.look, e.x, e.y, e.face, fr, { dir: e.dir, flash: e.flash, alpha });
    }
  }
  if (e.charm > 0) { ctx.fillStyle = '#e65a8a'; ctx.font = `bold 16px ${FONT_NUM}`; ctx.textAlign = 'center'; ctx.fillText('♥', e.x, e.y - e.r * 3); }
  if (e.stop > 0) { ctx.strokeStyle = 'rgba(255,211,106,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(e.x, e.y - 4, e.r + 6, (e.r + 6) * 0.4, 0, 0, TAU); ctx.stroke(); }
  if (e.thorn > 0) {
    const phase = ((5 - e.thorn) * 1.2) % 1;
    if (!drawOriginalSkillArt(ctx, 'thorn', phase, e.x, e.y - 26, 0.4)) {
      drawFx({ k: 'thorn', x: e.x, y: e.y, life: 1 - phase * 0.35, max: 1 });
    }
  }
  if (e.burn > 0) {
    ctx.strokeStyle = '#b85d37';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 4, e.r + 3, (e.r + 3) * .38, 0, .1, 2.25);
    ctx.stroke();
  }
  if (e.mark > 0) {
    ctx.fillStyle = '#9d4736'; ctx.strokeStyle = '#ffe3a0'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(e.x, e.y - e.r * 2 - 17); ctx.lineTo(e.x + 6, e.y - e.r * 2 - 10);
    ctx.lineTo(e.x, e.y - e.r * 2 - 3); ctx.lineTo(e.x - 6, e.y - e.r * 2 - 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (e.boss || e.elite) label((e.elite ? '精英 ' : '') + m.zh, e.x, e.y + 20, e.elite ? '#7a4a10' : '#a8261c', 13);
  else if (e.hp < e.maxHp) bar(e.x, e.y + 6, 24, e.hp / e.maxHp, '#a8261c');
}
function drawField(f) {
  const t = game.t;
  const elapsed = f.duration - f.life;
  if (f.kind === 'fireDance' && drawOriginalSkillArt(ctx, 'fireFloor', (elapsed * 1.7) % 1, f.x, f.y, f.r / 120)) {
    drawOriginalSkillArt(ctx, 'fireDragon', (elapsed * 1.7) % 1, f.x, f.y - 42, f.r / 135);
    return;
  }
  if (f.kind === 'inferno' && drawOriginalSkillArt(ctx, 'inferno', (elapsed * 1.4) % 1, f.x, f.y - 55, f.r / 190)) return;
  if (f.kind === 'spinningSpear' && drawOriginalSkillArt(ctx, f.kind, elapsed / f.duration, f.x, f.y - 25, f.r / 170)) return;
  if (f.kind === 'tornado' && drawOriginalSkillArt(ctx, 'cyclone', (elapsed * 1.25) % 1, f.x, f.y - 125, f.r / 215)) return;
  if (drawSkillField(ctx, f, t)) return;
  const a = Math.min(1, f.life / 0.4);
  ctx.save(); ctx.globalAlpha = a;
  if (f.kind === 'fire') { ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, f.r * 1.1, 'rgba(255,110,40,.55)'); for (let i = 0; i < 6; i++) { const aa = i + t * 2; glow(ctx, f.x + Math.cos(aa) * f.r * 0.5, f.y + Math.sin(aa * 1.3) * f.r * 0.3 - 6, 22, 'rgba(255,190,90,.7)'); } }
  else if (f.kind === 'poison') { ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, f.r * 1.1, 'rgba(150,220,80,.4)'); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(60,90,30,.5)'; ctx.lineWidth = 2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.4 + i * 0.25), f.r * (0.4 + i * 0.25) * 0.45, t + i, 0, TAU); ctx.stroke(); } }
  else if (f.kind === 'tornado') {
    ctx.strokeStyle = 'rgba(70,220,180,.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.42, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'lighter'; const h = 160;
    for (let k = 0; k < 20; k++) { const yy = -k / 20 * h, w = 10 + k / 20 * 56, a0 = t * 9 + k * 0.55; ctx.beginPath(); ctx.ellipse(f.x, f.y + yy, w, w * 0.28, 0, a0, a0 + 3.4); ctx.strokeStyle = k % 3 === 0 ? '#fff2d0' : '#62f0c8'; ctx.lineWidth = 2.2; ctx.globalAlpha = a * 0.8; ctx.stroke(); }
  }
  else if (f.kind === 'trap') { ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f.x, f.y, 16, 7, 0, 0, TAU); ctx.stroke(); for (let i = 0; i < 6; i++) { const aa = i / 6 * TAU; ctx.beginPath(); ctx.moveTo(f.x + Math.cos(aa) * 8, f.y + Math.sin(aa) * 3.5); ctx.lineTo(f.x + Math.cos(aa) * 16, f.y + Math.sin(aa) * 7 - 4); ctx.stroke(); } }
  ctx.restore();
}
function drawProj(pr) {
  const a = Math.atan2(pr.vy, pr.vx), x = pr.x, y = pr.y;
  switch (pr.kind) {
    case 'spearSting':
    case 'flameSting': {
      const flame = pr.kind === 'flameSting';
      const progress = 1 - pr.life / pr.duration;
      drawSpearSting(ctx, x + pr.releaseDX * (1 - progress),
        y + pr.releaseDY * (1 - progress) - 17 * progress, a, flame, progress);
      break;
    }
    case 'groundThunder': {
      const age = pr.age;
      const progress = (age * 2.4) % 1;
      if (!drawDirectionalSkillArt(ctx, 'thunderTravel', progress, x, y - 7, a, Math.min(0.53, 0.27 + age))) {
        drawGroundThunder(ctx, x, y - 5, a, Math.min(44, age * 245 + 5), progress);
      }
      break;
    }
    case 'arrow': case 'needle': case 'thunderarrow': {
      const arrow = pr.kind === 'arrow', thunder = pr.kind === 'thunderarrow';
      const maxLength = thunder ? 22 : arrow ? 18 : 9;
      const length = Math.min(maxLength, Math.hypot(x - pr.launchX, y - pr.launchY));
      ctx.strokeStyle = pr.col || (arrow ? '#ffe8b0' : '#e6f4ff');
      ctx.lineWidth = thunder ? 3 : arrow ? 2.2 : 1.5;
      ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * length, y - Math.sin(a) * length); ctx.lineTo(x, y); ctx.stroke();
      if (arrow) { ctx.strokeStyle = 'rgba(255,200,120,.3)'; ctx.lineWidth = 6; ctx.stroke(); }
      if (thunder) glow(ctx, x, y, 14, 'rgba(160,190,255,.9)');
      break;
    }
    case 'sling':
      ctx.strokeStyle = '#c88746'; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * 15, y - Math.sin(a) * 15); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#644337'; ctx.beginPath(); ctx.ellipse(x, y, 6, 4, a, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e4c092'; ctx.beginPath(); ctx.ellipse(x - 1, y - 1, 2.8, 1.5, a, 0, TAU); ctx.fill();
      break;
    case 'coin': glow(ctx, x, y, 11, 'rgba(255,210,100,.8)'); ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); break;
    case 'aimedShot': drawPowerWave(ctx, x, y, a, 8); break;
    case 'bullet': glow(ctx, x, y, 14, 'rgba(255,170,80,.95)'); break;
    case 'orb': glow(ctx, x, y, 16, pr.col ? pr.col + 'dd' : 'rgba(176,128,255,.9)'); break;
    case 'phoenix': glow(ctx, x, y, 50, 'rgba(255,120,40,.9)'); glow(ctx, x, y, 22, 'rgba(255,230,160,.95)'); for (let i = 1; i < 6; i++) glow(ctx, x - Math.cos(a) * i * 14, y - Math.sin(a) * i * 14, 30 - i * 4, 'rgba(255,100,30,.5)'); break;
    default: glow(ctx, x, y, 12, 'rgba(255,220,150,.9)');
  }
}
function drawFx(f, camX, camY, vw, vh) {
  const k = clamp(1 - f.life / f.max, 0, 1);
  if (f.k === 'powerWaveBurst' && drawOriginalSkillArt(ctx, 'powerWave', k, f.x, f.y, .61, .8)) return;
  if (f.k === 'powerWaveHit' && drawOriginalSkillArt(ctx, f.k, k, f.x, f.y, .55, .75)) return;
  if (f.k === 'heal' && drawOriginalSkillArt(ctx, f.k, k, f.x, f.y - 20, 0.85)) return;
  if (f.k === 'lightningHit' && drawOriginalSkillArt(ctx, f.k, k, f.x, f.y - 30, 0.7)) return;
  if (f.k === 'bombFall' && drawOriginalSkillArt(ctx, f.k, k, f.x, f.y - 188, 0.63)) return;
  if (f.k === 'bombImpact' && drawOriginalSkillArt(ctx, f.k, k, f.x, f.y - 35, f.r / 160)) return;
  if (f.k === 'thousandFlash' || f.k === 'allBurn') {
    const scale = f.r / 280;
    const floor = drawOriginalSkillArt(ctx, `${f.k}Floor`, k, f.x, f.y, scale);
    const sky = drawOriginalSkillArt(ctx, `${f.k}Main`, k, f.x, f.y - 155 * scale, scale);
    if (floor || sky) return;
  }
  if (f.k === 'thunderFall' && drawDirectionalSkillArt(ctx, 'thunderTravel', k, f.x, f.y - 270 * (1 - k) - 64, Math.PI / 2, 1.45)) return;
  if (f.k === 'thunderImpact' && drawOriginalSkillArt(ctx, 'lightning', k, f.x, f.y - 21, 0.62)) return;
  if (drawSkillFx(ctx, f, k)) return;
  ctx.save();
  switch (f.k) {
    case 'slash': ctx.globalCompositeOperation = 'lighter'; ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.globalAlpha = 1 - k; ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(230,90,40,.55)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(0, 0, f.r, -f.w + k * 0.4, f.w + k * 0.4); ctx.stroke(); ctx.strokeStyle = f.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, f.r + 2, -f.w * 0.9 + k * 0.4, f.w * 0.9 + k * 0.4); ctx.stroke(); break;
    case 'spin': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.5, 0, k * 6, k * 6 + 4.5); ctx.stroke(); ctx.strokeStyle = 'rgba(230,90,40,.5)'; ctx.lineWidth = 12; ctx.stroke(); break;
    case 'beam': { ctx.globalCompositeOperation = 'lighter'; ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.globalAlpha = 1 - k; const g2 = ctx.createLinearGradient(0, -f.w, 0, f.w); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, f.col); g2.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g2; ctx.fillRect(0, -f.w * 1.6, f.len, f.w * 3.2); ctx.fillStyle = '#fff8e8'; ctx.fillRect(0, -f.w * 0.2, f.len, f.w * 0.4); break; }
    case 'bolt': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x, f.y); const n = 6; for (let i = 1; i <= n; i++) { const t2 = i / n; const shift = i === n ? 0 : Math.sin(f.x + i * 4.8 + k * 3) * 9; ctx.lineTo(f.x + (f.x2 - f.x) * t2 + shift, f.y + (f.y2 - f.y) * t2 - shift * 0.6); } ctx.stroke(); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(160,190,255,.3)'; ctx.stroke(); break; }
    case 'strike': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.fillStyle = 'rgba(220,230,255,.9)'; ctx.fillRect(f.x - 3, f.y - 420, 6, 420); glow(ctx, f.x, f.y - 4, f.r * (1 + k), 'rgba(170,190,255,.8)'); break;
    case 'boom': case 'bigboom': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; glow(ctx, f.x, f.y - 6, f.r * (0.6 + k * 0.6), f.col === '#ffffff' ? 'rgba(255,255,240,.9)' : 'rgba(255,150,60,.9)'); glow(ctx, f.x, f.y - 6, f.r * 0.4, 'rgba(255,240,200,.9)');
      ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = 'rgba(23,17,12,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.5 + k * 0.6), f.r * (0.5 + k * 0.6) * 0.42, 0, 0, TAU); ctx.stroke(); break;
    case 'dust': ctx.globalAlpha = (1 - k) * 0.7; ctx.fillStyle = 'rgba(120,100,80,.5)'; for (let i = 0; i < 8; i++) { const aa = i / 8 * TAU; ctx.beginPath(); ctx.arc(f.x + Math.cos(aa) * f.r * k, f.y + Math.sin(aa) * f.r * k * 0.45, 10 * (1 - k) + 4, 0, TAU); ctx.fill(); } ctx.strokeStyle = 'rgba(23,17,12,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * k, f.r * k * 0.42, 0, 0, TAU); ctx.stroke(); break;
    case 'para': ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 3; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.5 + i * 0.25), f.r * (0.5 + i * 0.25) * 0.42, k * 3 + i, 0, TAU * 0.8); ctx.stroke(); } break;
    case 'smoke': ctx.globalAlpha = (1 - k) * 0.8; ctx.fillStyle = 'rgba(40,34,30,.6)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(f.x + Math.cos(i) * f.r * 0.5, f.y - 10 + Math.sin(i * 2) * 20, f.r * 0.4, 0, TAU); ctx.fill(); } break;
    case 'ring': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = f.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.6 + k * 0.5), f.r * (0.6 + k * 0.5) * 0.45, 0, 0, TAU); ctx.stroke(); break;
    case 'roar': ctx.globalAlpha = 1 - k; ctx.strokeStyle = 'rgba(23,17,12,.7)'; ctx.lineWidth = 4; for (let i = 0; i < 3; i++) { const r = f.r * (k + i * 0.2); ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.5, 0, 0, TAU); ctx.stroke(); } break;
    case 'flame': ctx.globalCompositeOperation = 'lighter'; ctx.translate(f.x, f.y); ctx.rotate(f.a); for (let i = 0; i < 6; i++) glow(ctx, 20 + i * 22, Math.sin(i * 1.9 + k * 3) * 8, 18 + i * 4, 'rgba(255,140,50,.55)', 1 - k); break;
    case 'heal': ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#8fffc8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y, 40 + k * 90, (40 + k * 90) * 0.4, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = '#8fffc8'; ctx.font = 'bold 16px sans-serif'; for (let i = 0; i < 4; i++) ctx.fillText('+', f.x + Math.cos(i * 1.6 + k * 3) * 20, f.y - 30 - k * 40); break;
    case 'hit': ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, 14 * (1 + k), 'rgba(255,220,150,.8)', 1 - k); break;
    case 'burst': ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, 10 + k * 30, 'rgba(255,170,90,.7)', 1 - k); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1 - k; ctx.fillStyle = 'rgba(23,17,12,.55)'; for (let i = 0; i < 6; i++) { const aa = i * 1.1 + f.x; ctx.beginPath(); ctx.arc(f.x + Math.cos(aa) * k * 28, f.y + Math.sin(aa) * k * 20, 4 * (1 - k) + 1, 0, TAU); ctx.fill(); } break;
    case 'thorn': ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#4a7a3a'; ctx.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const aa = i / 5 * TAU; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.quadraticCurveTo(f.x + Math.cos(aa) * 20, f.y - 20, f.x + Math.cos(aa) * 14, f.y - 34); ctx.stroke(); } break;
    case 'heart': ctx.globalAlpha = 1 - k; ctx.fillStyle = '#e65a8a'; ctx.font = `bold 22px ${FONT_NUM}`; ctx.textAlign = 'center'; ctx.fillText('♥', f.x, f.y - k * 20); break;
    case 'seal': ctx.globalAlpha = 1 - k; ctx.fillStyle = '#a8261c'; ctx.fillRect(f.x - 14, f.y - 14, 28, 28); ctx.fillStyle = '#f4ead4'; ctx.font = `bold 20px ${FONT_NUM}`; ctx.textAlign = 'center'; ctx.fillText('封', f.x, f.y + 7); break;
    case 'muzzle': ctx.globalCompositeOperation = 'lighter'; glow(ctx, f.x, f.y, 24, 'rgba(255,220,150,.95)', 1 - k); break;
    case 'dragonsky': { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.sin(k * Math.PI) * 0.8; const yy = camY + 80; ctx.strokeStyle = '#c8d8ff'; ctx.lineWidth = 16; ctx.beginPath(); for (let i = 0; i <= 30; i++) { const x = camX + (i / 30) * vw, y = yy + Math.sin(i * 0.5 + k * 8) * 30; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); break; }
  }
  ctx.restore();
}
function edgeArrow(x, y, col) {
  if (x > 0 && x < W && y > 0 && y < H) return;
  const cx = W / 2, cy = H / 2, a = Math.atan2(y - cy, x - cx), ex = clamp(cx + Math.cos(a) * W, 30, W - 30), ey = clamp(cy + Math.sin(a) * H, 70, H - 110);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = col; ctx.strokeStyle = '#f4ead4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

// ---------------- HUD ----------------
const hudRects = [];
const PORT_IMG = new Map();
function portImg(id) {
  let im = PORT_IMG.get(id);
  if (!im) {
    im = new Image();
    im.src = inkPortrait(id, 40);
    PORT_IMG.set(id, im);
    loadOriginalHudPortrait(id).then(url => { if (url) im.src = url; });
  }
  return im;
}
const HUD_INK = 'rgba(32,27,24,.91)';
const HUD_PAPER = '#f5ead3';
const HUD_MUTED = '#d5c5a9';
const HUD_HP = '#dd8267';
const HUD_JADE = '#88b59b';

function hudPanel(x, y, w, h, radius = 9) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = HUD_INK;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,204,156,.27)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function hudMeter(x, y, w, h, fraction, color) {
  ctx.fillStyle = 'rgba(245,234,211,.16)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(fraction, 0, 1), h);
}

function drawHudPortrait(unit, x, y, size, color) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 7);
  ctx.clip();
  ctx.fillStyle = '#514336';
  ctx.fillRect(x, y, size, size);
  const image = portImg(unit.id);
  if (image.complete && image.naturalWidth) {
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    ctx.globalAlpha = unit.down ? .36 : 1;
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, x, y, size, size);
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center';
  ctx.font = `bold 10px ${FONT_NUM}`;
  if (unit.down) {
    ctx.fillStyle = '#28201bd1';
    ctx.fillRect(x, y, size, size * clamp(unit.reviveT / 20, 0, 1));
    ctx.fillStyle = HUD_PAPER;
    ctx.fillText(Math.ceil(unit.reviveT), x + size / 2, y + size / 2 + 4);
  } else {
    ctx.fillStyle = '#28201bd9';
    ctx.fillRect(x + size - 19, y + 2, 17, 13);
    ctx.fillStyle = HUD_PAPER;
    ctx.fillText(unit.lv, x + size - 10, y + 12);
    hudMeter(x + 3, y + size - 5, size - 6, 3, unit.hp / unit.maxHp, color);
  }
  ctx.restore();
}

function drawHud() {
  const g = game, p = g.hero;
  hudRects.length = 0;
  ctx.save();

  const narrow = W < 560;
  const margin = narrow ? 12 : 20;
  const width = Math.min(narrow ? 260 : 272, W - margin * 2 - 54);
  const zone = `${g.zone.zh}${g.dest ? ` → ${g.dest}` : ''}`;
  const mission = g.fieldMap?.exit.active ? '前往撤離' : g.finalDone ? '討伐首領' : g.chapter?.title || zone;
  const status = [];
  if (g.chapter && !g.boss) {
    for (const goal of g.chapter.objectives) {
      const count = Math.min(goal.count, g.questTally[goal.id] || 0);
      status.push(`${goalText(goal)}　${count}/${goal.count}`);
    }
  }
  if (!g.chapter && Object.keys(save.cargo).length) status.push(`貨物 ${Math.round(g.cargoHp * 100)}%`);
  if (g.form) status.push(`陣型 ${FORMS[g.form.i].n} Lv${g.form.lv}`);
  if (g.spirit != null) status.push(`精靈 ${SPIRITS[g.spirit].zh} Lv ${g.spiritLv}`);
  for (const combo of activeCombos()) status.push(`合擊技 ${combo.n}`);

  const showZone = mission !== zone;
  const panelHeight = 88 + (showZone ? 17 : 0) + status.length * 17;
  const firstLine = margin + (showZone ? 45 : 28);
  hudPanel(margin, margin, width, panelHeight);
  ctx.fillStyle = '#cc8062';
  ctx.fillRect(margin + 12, margin + 14, 3, 17);
  ctx.textAlign = 'left';
  ctx.font = `bold ${narrow ? 17 : 19}px ${FONT_NUM}`;
  ctx.fillStyle = HUD_PAPER;
  ctx.fillText(mission, margin + 23, margin + 28, width - 35);
  ctx.font = `12px ${FONT_NUM}`;
  ctx.fillStyle = HUD_MUTED;
  if (showZone) ctx.fillText(zone, margin + 13, firstLine, width - 26);
  status.forEach((line, i) => ctx.fillText(line, margin + 13, firstLine + (i + 1) * 17, width - 26));

  const infoY = margin + panelHeight - 27;
  ctx.font = `bold 11px ${FONT_NUM}`;
  ctx.fillStyle = HUD_PAPER;
  ctx.fillText(`Lv ${g.level}${g.fieldMap ? `  ·  主角 Lv ${p.rec.lv}` : ''}`, margin + 13, infoY);
  ctx.textAlign = 'right';
  ctx.fillText(`銀兩 ${g.silver}`, margin + width - 13, infoY);
  hudMeter(margin + 13, infoY + 7, width - 26, 4, p.hp / p.maxHp, HUD_HP);
  hudMeter(margin + 13, infoY + 15, width - 26, 2, g.xp / g.xpNext, HUD_JADE);

  const pauseX = W - margin - 40;
  hudPanel(pauseX, margin, 40, 40);
  ctx.fillStyle = HUD_PAPER;
  ctx.fillRect(pauseX + 14, margin + 13, 4, 14);
  ctx.fillRect(pauseX + 22, margin + 13, 4, 14);
  hudRects.push({ x: pauseX, y: margin, w: 40, h: 40, fn: togglePause });

  if (g.boss && !g.boss.dead) {
    const stacked = W < 810;
    const bw = Math.min(330, stacked ? W - margin * 2 : W - 2 * (width + margin + 15));
    const bx = (W - bw) / 2;
    const by = stacked ? margin + panelHeight + 9 : margin;
    hudPanel(bx, by, bw, 42);
    ctx.font = `bold 13px ${FONT_NUM}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = HUD_PAPER;
    ctx.fillText(g.boss.mon.zh, W / 2, by + 19, bw - 24);
    hudMeter(bx + 12, by + 27, bw - 24, 4, g.boss.hp / g.boss.maxHp, HUD_HP);
  } else if (!g.fieldMap && !g.chapter && !g.finalDone) {
    const timerWidth = W < 400 ? 40 : 58;
    const timerX = W < 400 ? pauseX : pauseX - 66;
    const timerY = W < 400 ? margin + 48 : margin;
    ctx.textAlign = 'center';
    ctx.font = `bold 14px ${FONT_NUM}`;
    hudPanel(timerX, timerY, timerWidth, 40);
    ctx.fillStyle = HUD_PAPER;
    ctx.fillText(fmtTime(Math.max(0, g.duration - g.t)), timerX + timerWidth / 2, timerY + 25, timerWidth - 8);
  }

  const deployed = [p, ...g.field.slice().sort((a, b) => a.slot - b.slot)];
  const reserves = g.reserve.slice(0, 7);
  const size = narrow ? 40 : 52;
  const reserveSize = narrow ? 34 : 40;
  const gap = 5;
  const fieldWidth = deployed.length * (size + gap) - gap;
  const reserveWidth = reserves.length ? reserves.length * (reserveSize + gap) - gap : 0;
  const stackedRows = narrow || fieldWidth + reserveWidth + 44 > W;
  const teamWidth = fieldWidth + (reserveWidth ? reserveWidth + 20 : 0);
  const fx = (W - (stackedRows ? fieldWidth : teamWidth)) / 2;
  const rx = stackedRows ? (W - reserveWidth) / 2 : fx + fieldWidth + 20;
  const bottom = H - margin - 5;
  const ry = bottom - reserveSize;
  const fy = bottom - size - (stackedRows && reserves.length ? reserveSize + 15 : 0);
  hudPanel(fx - 5, fy - 5, fieldWidth + 10, size + 10);
  for (const [i, unit] of deployed.entries()) {
    drawHudPortrait(unit, fx + i * (size + gap), fy, size, unit === p ? HUD_HP : HUD_JADE);
  }
  if (reserves.length) {
    hudPanel(rx - 5, ry - 5, reserveWidth + 10, reserveSize + 10);
    for (const [i, unit] of reserves.entries()) {
      const x = rx + i * (reserveSize + gap);
      drawHudPortrait(unit, x, ry, reserveSize, HUD_JADE);
      hudRects.push({ x, y: ry, w: reserveSize, h: reserveSize, fn: () => swapIn(i) });
    }
  }
  const notice = bannerT > 0 ? bannerText : g.swapCd > 0 ? `換人冷卻 ${g.swapCd.toFixed(1)}s` : '';
  if (notice) {
    ctx.font = `bold 13px ${FONT_NUM}`;
    const noticeWidth = Math.min(W - 2 * margin, Math.ceil(ctx.measureText(notice).width) + 30);
    const noticeY = fy - 42;
    ctx.globalAlpha = bannerT > 0 ? clamp(bannerT, 0, 1) : 1;
    hudPanel((W - noticeWidth) / 2, noticeY, noticeWidth, 28);
    ctx.textAlign = 'center';
    ctx.fillStyle = HUD_PAPER;
    ctx.fillText(notice, W / 2, noticeY + 18, noticeWidth - 24);
  }
  ctx.restore();
}

function drawStick() {
  if (stick.active) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 0.3; ctx.fillStyle = '#17110c'; ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 50, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(stick.ox + stick.dx * 50, stick.oy + stick.dy * 50, 20, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
}
// 城鎮用（舊像素畫，第二階段改）
function blit(img, x, y, face, scale = SCALE) {
  scale *= img.pxScale || 1;
  const w = img.width * scale, h = img.height * scale;
  ctx.save(); ctx.translate(x, y); if (face < 0) ctx.scale(-1, 1); ctx.drawImage(img, -w / 2, -h + 6, w, h); ctx.restore();
}
function shadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(x, y + 4, r, r * 0.4, 0, 0, 7); ctx.fill(); }
function label(t, x, y, col, size = 12) { ctx.font = `bold ${size}px ${FONT_NUM}`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(236,226,203,.9)'; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); }
let attractT = 0;
const ATTRACT = ['guC00', 'guC01', 'guU02', 'guU30', 'guU95', 'guU102', 'guT2', 'guT29', 'guM30', 'guE34', 'guT80'];
function drawAttract() {
  attractT += 1 / 60;
  if (!drawMountainPass(ctx, W, H, true)) {
    drawInkGround(ctx, inkTheme('朝鮮地圖'), attractT * 20, 0, W, H, attractT);
  }
  const n = ATTRACT.length, sp = Math.min(86, (W - 40) / n);
  ATTRACT.forEach((id, i) => {
    const x = W / 2 + (i - (n - 1) / 2) * sp, y = H - 50;
    const anim = attractT * 4 + i;
    if (!drawPaintedFigure(ctx, id, { x, y, dir: 1, anim, moving: true }, attractT)) {
      drawSprite(ctx, mercLook(id), x, y, -1, Math.floor(anim) % 4);
    }
  });
  drawInkPost(ctx, W, H, attractT);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (game && game.mode === 'play') update(dt);
  else if (!game && town.on && overlay.style.display !== 'flex') {
    let mx = 0, my = 0;
    if (keys.has('w') || keys.has('arrowup')) my -= 1; if (keys.has('s') || keys.has('arrowdown')) my += 1;
    if (keys.has('a') || keys.has('arrowleft')) mx -= 1; if (keys.has('d') || keys.has('arrowright')) mx += 1;
    if (stick.active) { mx = stick.dx; my = stick.dy; }
    updateTown(dt, mx, my);
  }
  tui.style.display = !game && town.on && overlay.style.display !== 'flex' ? 'flex' : 'none';
  const tb = document.getElementById('tuTalk'); if (tb) { tb.disabled = !town.near; tb.textContent = '對話'; tb.title = town.near ? town.near.name : '行近 NPC 對話'; }
  if (bannerT > 0) bannerT -= dt;
  draw(); requestAnimationFrame(frame);
}
window.__gs = { get game() { return game; }, startRun, update, pickChoice, endRun, swapIn, get save() { return save; } };
loadLocalPack().then(n => { if (n) console.log(`本機素材包已載入：${n} 個 sprite`); });
detectLocalArt().then(on => { if (on) console.log('本機原作素材模式：開'); });
setPortraitData(id => M(id));
if (hasSave()) enterTownView(); else openNewGame();
requestAnimationFrame(frame);
