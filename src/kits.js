// 每隻傭兵獨有嘅戰鬥方式（按「全傭兵特色設計表」）
// A = 戰鬥 API（由 main.js 提供）；u = 單位；L = 局內等級 1–5
import { TAU } from './ink.js';
import { dirIndex } from './direction.js';
import { M } from './rules.js';

const ang = (u, t) => Math.atan2(t.y - u.y, t.x - u.x);
const lvM = L => 1 + 0.3 * (L - 1);

function faceAttack(u, a, duration, action = null) {
  if (u.reserve) return;
  u.attackDir = dirIndex(Math.cos(a), Math.sin(a));
  u.attackAction = action;
  u.lunge = duration;
  u.attackPoseTime = u.attackPoseDuration = Math.max(.32, duration);
}

function releasePose(u, angle, duration, progress, action) {
  if (u.reserve) return;
  faceAttack(u, angle, duration, action);
  u.attackPoseTime = u.attackPoseDuration * (1 - progress);
}

const SHOT_POSES = {
  guC00: { duration: .32, delay: .12, progress: .49 },
  guU02: { duration: .32, delay: .12, progress: .38 },
  guU05: { duration: .42, delay: .17, progress: .40 },
  guU30: { duration: .32, delay: .12, progress: .38 },
  guU36: { duration: .32, delay: .12, progress: .38 },
  guU95: { duration: .32, delay: .12, progress: .38 },
};

// ---------- 共用動作 ----------
export function shoot(A, u, t, o = {}) {
  const kind = o.kind || 'arrow';
  const angle = ang(u, t);
  const pose = !u.reserve && SHOT_POSES[u.lookId || u.id];
  if (pose) {
    const { duration, delay, progress } = pose;
    faceAttack(u, angle, duration);
    A.later(delay, () => {
      if (u.down) return;
      releasePose(u, ang(u, t), duration, progress);
      fireShot(A, u, t, o, kind);
    });
  } else {
    releasePose(u, angle, .32, .38);
    fireShot(A, u, t, o, kind);
  }
}
function fireShot(A, u, t, o, kind, aim = null) {
  const { x, y } = aim ?? A.release(u, ang(u, t), kind, o.h ?? 22);
  const n = o.n || 1, sp = o.spread ?? 0.14;
  const base = aim?.angle ?? Math.atan2(t.y - (t.r ?? 14) - y, t.x - x);
  if (kind === 'aimedShot') {
    A.fx({ k: 'gunshot', x, y, x2: x + Math.cos(base) * 26, y2: y + Math.sin(base) * 26, a: base, life: .25 });
  }
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * sp + (o.inacc ? (Math.random() - 0.5) * o.inacc : 0), v = o.spd || 560;
    A.proj({ x, y, launchX: x, launchY: y, bowAngle: aim && aim.bowAngle + (a - base),
      vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: o.life || 0.9, kind, col: o.col, dmg: A.dmg(u, o.m || 1), pierce: o.pierce || 1,
      splash: o.splash, knock: o.knock || 3, homing: o.homing, chain: o.chain, slowT: o.slowT, stopT: o.stopT, burn: o.burn, src: u, w: o.w });
  }
}
function mountedShot(A, u, options) {
  const target = A.near(u.x, u.y, 320);
  if (!target) return false;
  if (u.reserve) return shoot(A, u, target, options);
  const { duration, delay, progress } = SHOT_POSES.guU05;
  faceAttack(u, ang(u, target), duration);
  const aim = A.mountedBowAim(u, target);
  if (aim) u.attackDir = aim.dir;
  const pending = { target };
  u.pendingBow = pending;
  A.later(delay, () => {
    if (u.pendingBow !== pending) return;
    u.pendingBow = null;
    if (u.down || target.dead || target.charm > 0) return;
    const release = A.mountedBowAim(u, target);
    releasePose(u, ang(u, target), duration, progress);
    if (release) u.attackDir = release.dir;
    fireShot(A, u, target, { ...options, h: 66 }, 'arrow', release);
  });
}
export function strike(A, u, x, y, r, m, o = {}) {
  A.fx({ k: o.fx || 'boom', x, y, r, col: o.col || '#ff9a3c', life: o.life || 0.45 });
  for (const e of A.inR(x, y, r)) { A.hit(e, o.damage ?? A.dmg(u, m), e.x - x, e.y - y, o.knock ?? 6, u, o.magic); if (o.stopT) e.stop = Math.max(e.stop, o.stopT); if (o.slowT) e.slow = Math.max(e.slow, o.slowT); if (o.burn) e.burn = Math.max(e.burn, o.burn); }
  if (o.shake) A.shake(o.shake);
}
export function field(A, u, x, y, r, life, m, o = {}) { A.field({ x, y, r, life, duration: life, dps: A.dmg(u, m), kind: o.kind || 'fire', col: o.col, slow: o.slow, stop: o.stop, pull: o.pull, follow: o.follow, atkSlow: o.atkSlow, pulse: o.pulse, src: u, tick: o.pulse || 0 }); }
export function arc(A, u, t, r, w, m, o = {}) {
  const a = ang(u, t); faceAttack(u, a, 0.18);
  A.fx({ k: o.fx || 'slash', x: u.x, y: u.y - 16, a, r, w, col: o.col || '#ffe0a0', life: 0.25 });
  for (const e of A.inR(u.x, u.y, r + 10)) { let d = Math.atan2(e.y - u.y, e.x - u.x) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < w) A.hit(e, A.dmg(u, m), e.x - u.x, e.y - u.y, o.knock ?? 8, u); }
}
export function spin(A, u, r, m, o = {}) {
  faceAttack(u, (u.dir + 2) * Math.PI / 4, 0.22);
  A.fx({ k: 'spin', x: u.x, y: u.y - 14, r, col: o.col || '#ffe0a0', life: 0.3 });
  for (const e of A.inR(u.x, u.y, r)) A.hit(e, A.dmg(u, m), e.x - u.x, e.y - u.y, o.knock ?? 10, u);
}
export function beam(A, u, a, len, w, m, o = {}) {
  const k = o.fx || 'beam';
  const thrust = k === 'thrust';
  if (thrust) releasePose(u, a, .32, .38);
  else faceAttack(u, a, 0.18);
  const { x, y } = thrust ? A.release(u, a, k, 20) : { x: u.x, y: u.y - 20 };
  const col = o.col || '#ffe8b0';
  A.fx({ k, x, y, a, len: thrust ? 26 : len, w, col, life: thrust ? .18 : .35 });
  const cx = Math.cos(a), cy = Math.sin(a);
  for (const e of A.all()) { const dx = e.x - u.x, dy = e.y - u.y, along = dx * cx + dy * cy, perp = Math.abs(-dx * cy + dy * cx); if (along > 0 && along < len && perp < w + e.r) { A.hit(e, o.damage ?? A.dmg(u, m), cx, cy, o.knock ?? 4, u); if (o.stopT) e.stop = Math.max(e.stop, o.stopT); if (o.slowT) e.slow = Math.max(e.slow, o.slowT); } }
}
export function chain(A, u, t, hops, m, o = {}) {
  const hit = new Set(); let cur = t, px = u.x, py = u.y - 20;
  for (let i = 0; i < hops && cur; i++) { hit.add(cur); A.fx({ k: 'bolt', x: px, y: py, x2: cur.x, y2: cur.y - 14, col: o.col || '#c8d8ff', life: 0.22 }); A.hit(cur, A.dmg(u, m), 0, 0, 0, u); if (o.stopT) cur.stop = Math.max(cur.stop, o.stopT); px = cur.x; py = cur.y - 14; cur = A.near(cur.x, cur.y, 170, hit); }
}
export function bolt(A, u, x, y, r, m, o = {}) { A.fx({ k: 'strike', x, y, r, col: o.col || '#c8d8ff', life: 0.3 }); strike(A, u, x, y, r, m, { fx: 'none', knock: 2, stopT: o.stopT, shake: o.shake }); }
const dense = (A, u, R) => A.densest(u.x, u.y, R);
function lobAfterWindup(A, u, x, y, travel, onLand, kind) {
  const target = { x, y };
  faceAttack(u, ang(u, target), .32);
  const fire = () => {
    if (u.down) return;
    releasePose(u, ang(u, target), .32, .38);
    A.lob(u, x, y, travel, onLand, kind);
  };
  if (u.reserve) fire();
  else A.later(.12, fire);
}

function spearSting(A, u, flame) {
  const range = (flame ? 6 : 5) * 28;
  const target = A.near(u.x, u.y, range);
  if (!target) return false;
  const a = ang(u, target), speed = 575, duration = range / speed;
  faceAttack(u, a, 0.21, 'sting');
  A.later(0.12, () => {
    if (u.down) return;
    const angle = ang(u, target);
    const kind = flame ? 'flameSting' : 'spearSting';
    releasePose(u, angle, .32, .38, 'sting');
    const point = A.release(u, angle, kind, flame ? 82 : 44);
    A.proj({ kind, x: u.x, y: u.y, releaseDX: point.x - u.x, releaseDY: point.y - u.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: duration, duration, w: 9,
      dmg: A.dmg(u, flame ? 1.05 : 0.9), src: u });
  });
}
const skillRange = (u, skillId = ORIGINAL_SKILL_CASTS[u.id]?.skill) =>
  (M(u.id)?.sk.find(skill => skill.id === skillId)?.r || 13) * 28;
const scaledSkillDamage = (u, coefficient) => (u.attackPower + u.rec.lv) * coefficient * 0.35 * u.mul;
function fallingLightning(A, u, x, y, radius, damage) {
  const fall = 0.18;
  A.fx({ k: 'lightningFall', x, y, col: '#6b6b67', life: fall });
  A.later(fall, () => strike(A, u, x, y, radius, damage, { fx: 'lightningHit', life: 0.26, knock: 0, magic: true }));
}
function lightningZone(A, u, target, count, spread, interval, damage) {
  const { x, y } = target;
  faceAttack(u, ang(u, target), 0.24);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996, radius = spread * Math.sqrt(i / count);
    const tx = x + Math.cos(angle) * radius, ty = y + Math.sin(angle) * radius;
    A.later(i * interval, () => fallingLightning(A, u, tx, ty, 37, damage));
  }
}
function arrowBurst(A, u, range, count, speed) {
  const target = A.near(u.x, u.y, range);
  if (!target) return false;
  for (let i = 0; i < count; i++) {
    A.later(i * 0.095, () => {
      if (u.down) return;
      const current = target.dead ? A.near(u.x, u.y, range) : target;
      if (current) shoot(A, u, current, { spd: speed });
    });
  }
}

// ---------- 傭兵定義 ----------
// move: follow / melee / orbit / front / slow / hero
// hpM：血量倍數；acts：[cd(L), fn(A,u,L)]（fn 回傳 false = 冇目標，下一格再試）
const K = {};
const def = (ids, k) => { for (const id of ids.split(' ')) K[id] = k; };

// ===== 主角 =====
def('guC00', { move: 'hero', name: '投石索', acts: [[L => 0.75 - L * 0.05, (A, u, L) => {
  const t = A.near(u.x, u.y, 300); if (!t) return false;
  shoot(A, u, t, { kind: 'sling', n: L >= 3 ? 2 : 1, spread: 0.13, spd: 540, pierce: L >= 5 ? 2 : 1 });
}]] });
def('guC01', { move: 'hero', name: '雙截棍', magnet: 0.6, acts: [[L => 0.64 - L * 0.04, (A, u, L) => {
  const r = 74 + L * 6, t = A.near(u.x, u.y, r); if (!t) return false;
  arc(A, u, t, r, 1.15, 1.35, { fx: 'nunchaku', col: '#ffd48a', knock: 12 });
}]] });
def('guC02', { move: 'hero', name: '陷阱・連射', acts: [
  [() => 0.5, (A, u, L) => arrowBurst(A, u, skillRange(u, 'gshtriplearrow'), L >= 4 ? 3 : 2, 570)],
  [L => 4.5 - L * 0.4, (A, u, L) => {
    const t = dense(A, u, skillRange(u, 'gshtrap')); if (!t) return false;
    field(A, u, t.x, t.y, 50 + L * 6, 6, 0.8, { kind: 'trap', col: '#d8b060', stop: 1.2 });
  }]] });
def('guC03', { move: 'hero', name: '八門金鎖', acts: [
  [L => 0.8, (A, u, L) => { const t = A.near(u.x, u.y, 300); if (!t) return false; shoot(A, u, t, { kind: 'coin', n: 2, spread: 0.2 }); }],
  [L => 9 - L * 0.8, (A, u, L) => {
    const t = dense(A, u, skillRange(u, 'gshconfusionfog')); if (!t) return false;
    field(A, u, t.x, t.y, 115 + L * 12, 5, 0.7, { kind: 'gate', col: '#ffd36a', slow: 1, atkSlow: 1.4 });
    A.text(u, '八門金鎖');
  }]] });
def('guB10', { move: 'hero', name: '設伏・連射', acts: [
  [() => 0.35, (A, u, L) => arrowBurst(A, u, skillRange(u, 'gsharcher_consecutive_shoot'), 2 + (L >= 3), 650)],
  [L => 4, (A, u, L) => {
    const t = dense(A, u, skillRange(u, 'gsharcher_trap_installation')); if (!t) return false;
    field(A, u, t.x, t.y, 74 + L * 8, 6, 1, { kind: 'trap', slow: 1 });
    A.text(u, '設伏');
  }]] });
def('guB11', { move: 'hero', name: '瞄準射擊・勝利的信物・失明', acts: [
  [L => 1.6 - L * 0.1, (A, u, L) => {
    const range = skillRange(u, 'gshgunner_aimingshot');
    const t = A.strongest(u.x, u.y, range); if (!t) return false;
    const delay = 0.22;
    faceAttack(u, ang(u, t), delay);
    A.fx({ k: 'aim', u, target: t, origin: () => A.release(u, ang(u, t), 'aimedShot', 27), life: delay });
    A.later(delay, () => {
      if (u.down || u.id !== 'guB11' || t.dead || t.charm > 0 || Math.hypot(t.x - u.x, t.y - u.y) > range) return;
      shoot(A, u, t, { kind: 'aimedShot', h: 27, spd: 790, m: 4, life: range / 790, knock: 14 });
    });
  }],
  [L => 7, (A, u, L) => {
    const t = A.strongest(u.x, u.y, skillRange(u, 'gshgunner_losesight')); if (!t) return false;
    t.blind = 2 + L * 0.25;
    A.fx({ k: 'smoke', x: t.x, y: t.y, r: 45, life: 0.65 });
    A.text(u, '失明');
  }],
  [L => 8, (A, u, L) => {
    const t = A.strongest(u.x, u.y, skillRange(u, 'gshgunner_victorysign')); if (!t) return false;
    t.mark = 3 + L * 0.3;
    A.text(u, '勝利的信物');
  }]] });

// ===== 朝鮮傭兵 =====
def('guU00', { move: 'follow', name: '挑夫', porter: 1, hpM: 1.5, acts: [] });
def('guU02', { move: 'follow', name: '射箭', acts: [[L => 0.9 - L * 0.08, (A, u, L) => { const t = A.near(u.x, u.y, 330); if (!t) return false; shoot(A, u, t, { n: L, spread: 0.1, pierce: L >= 5 ? 2 : 1 }); }]] });
def('guU94', { move: 'follow', name: '飛針散射', acts: [[L => 0.9, (A, u, L) => { const t = A.near(u.x, u.y, 260); if (!t) return false; const close = Math.hypot(t.x - u.x, t.y - u.y) < 120; shoot(A, u, t, { kind: 'needle', n: (close ? 5 : 3) + L - 1, spread: 0.16, spd: 520, m: 0.45, life: 0.55 }); }]] });
def('guU86', { move: 'melee', name: '迴身斬', hpM: 1.4, acts: [[L => 1.0 - L * 0.06, (A, u, L) => { if (!A.near(u.x, u.y, 80)) return false; spin(A, u, 58 + L * 6, 0.9); }]] });
def('guU05', { move: 'orbit', orbitR: 120, orbitSpd: 1.6, name: '騎射繞圈', acts: [[L => 0.7 - L * 0.05, (A, u, L) => mountedShot(A, u, { n: 1 + (L >= 3) + (L >= 5), spread: 0.12 })]] });
def('guU03', { move: 'follow', name: '治療', acts: [[L => 4.2 - L * 0.4, (A, u, L) => {
  if (!A.heal(0.05 + L * 0.015, u)) return false;
  if (!u.reserve) {
    u.attackDir = u.dir;
    u.attackPoseTime = u.attackPoseDuration = .56;
  }
  return true;
}]] });
def('guU08', { move: 'follow', name: '麻痺術', acts: [[L => 3.6 - L * 0.3, (A, u, L) => { const t = dense(A, u, 300); if (!t) return false; strike(A, u, t.x, t.y, 60 + L * 8, 0.4, { fx: 'para', col: '#c8d8ff', stopT: 1, knock: 0 }); }]] });
def('guU01', { move: 'front', name: '擋怪', taunt: 150, hpM: 3, dr: 0.3, acts: [[L => 1.1, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; beam(A, u, ang(u, t), 82, 10, 0.8, { fx: 'thrust', knock: 14 }); }]] });
def('guU30', { move: 'follow', name: '射箭・氣功神砲', acts: [
  [L => 0.7, (A, u, L) => { const t = A.near(u.x, u.y, 340); if (!t) return false; shoot(A, u, t, { n: 2, spread: 0.08 }); }],
  [L => 7 - L * 0.6, (A, u, L) => {
    const range = skillRange(u);
    const t = A.near(u.x, u.y, range); if (!t) return false;
    const speed = 520, duration = range / speed;
    faceAttack(u, ang(u, t), .32);
    A.later(u.reserve ? 0 : .12, () => {
      if (u.down) return;
      const angle = ang(u, t);
      releasePose(u, angle, .32, .38);
      const point = A.release(u, angle, 'powerWave', 36);
      A.proj({ kind: 'powerWave', x: u.x, y: u.y, releaseDX: point.x - u.x, releaseDY: point.y - u.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: duration, duration, w: 16 + L * 3, pierce: Infinity, dmg: scaledSkillDamage(u, 15), src: u });
    });
    A.text(u, '氣功神砲');
  }]] });
def('guU95', { move: 'follow', name: '飛針・滿天花雨', acts: [
  [L => 0.8, (A, u, L) => { const t = A.near(u.x, u.y, 280); if (!t) return false; shoot(A, u, t, { kind: 'needle', n: 4, spread: 0.14, spd: 540, m: 0.5, life: 0.6 }); }],
  [L => 6 - L * 0.5, (A, u, L) => {
    const t = dense(A, u, skillRange(u)); if (!t) return false;
    const { x, y } = t, radius = 96 + L * 8;
    const damage = scaledSkillDamage(u, 10) / 3;
    faceAttack(u, ang(u, t), 0.2);
    for (let i = 0; i < 6 + 2 * L; i++) {
      const angle = Math.random() * TAU, distance = Math.sqrt(Math.random()) * radius * 0.75;
      const dropX = x + Math.cos(angle) * distance, dropY = y + Math.sin(angle) * distance;
      A.later(i * 0.06, () => {
        const fall = 0.24;
        A.fx({ k: 'needleFall', x: dropX, y: dropY, life: fall });
        A.later(fall, () => strike(A, u, dropX, dropY, radius * 0.42, 0, { damage, fx: 'needleImpact', life: 0.22, knock: 0 }));
      });
    }
    A.text(u, '滿天花雨');
  }]] });
def('guU87', { move: 'melee', name: '大刀・暴雷擊', hpM: 1.6, acts: [
  [L => 0.9, (A, u, L) => { const t = A.near(u.x, u.y, 80); if (!t) return false; arc(A, u, t, 70, 0.9, 1.0); }],
  [L => 6 - L * 0.5, (A, u) => {
    if (!A.near(u.x, u.y, 160)) return false;
    for (let i = 0; i < 6; i++) {
      const angle = i * TAU / 6;
      fallingLightning(A, u, u.x + Math.cos(angle) * 65, u.y + Math.sin(angle) * 50, 55, 1.6);
    }
    A.text(u, '暴雷擊');
  }]] });
def('guU32', { move: 'orbit', orbitR: 150, orbitSpd: 2.6, name: '快騎射・熄火', acts: [
  [L => 0.45 - L * 0.03, (A, u, L) => { const t = A.near(u.x, u.y, 330); if (!t) return false; shoot(A, u, t, { n: 1 + (L >= 3), spread: 0.08, spd: 640 }); }],
  [L => 5, (A, u, L) => { const n = A.douse(u.x, u.y, 260); if (!n) return false; A.text(u, '熄火'); }]] });
def('guU35', { move: 'follow', name: '雷電', acts: [[L => 2.6 - L * 0.25, (A, u, L) => {
  const t = dense(A, u, skillRange(u)); if (!t) return false;
  faceAttack(u, ang(u, t), 0.24);
  fallingLightning(A, u, t.x, t.y, 34 + L * 4, 2.2);
  A.text(u, '雷電');
}]] });
def('guU36', { move: 'follow', name: '捕縛術', acts: [
  [L => 1.2, (A, u, L) => { const t = A.near(u.x, u.y, 260); if (!t) return false; shoot(A, u, t, { kind: 'orb', col: '#9bb8ff', m: 0.7, spd: 360 }); }],
  [L => 8 - L * 0.6, (A, u, L) => {
    const t = dense(A, u, skillRange(u)); if (!t) return false;
    const { x, y } = t, radius = 100 + L * 10;
    lobAfterWindup(A, u, x, y, 0.28, () => {
      for (const enemy of A.inR(x, y, radius)) {
        if (enemy.mon.move === '空中' || enemy.boss) continue;
        enemy.stop = Math.max(enemy.stop, 2.7 + L * 0.3);
        A.fx({ k: 'binding', x: enemy.x, y: enemy.y, life: 0.75 });
      }
      A.fx({ k: 'bind', x, y, r: radius, col: '#d8caac', life: 0.42 });
    }, 'bindShot');
    A.text(u, '捕縛術');
  }]] });
def('guU33', { move: 'front', name: '刺擊術・煉獄術・激勵', taunt: 150, hpM: 2.6, dr: 0.25, acts: [
  [() => 1, (A, u) => spearSting(A, u, false)],
  [L => 7 - L * 0.5, (A, u, L) => {
    const t = dense(A, u, skillRange(u)); if (!t) return false;
    const { x, y } = t;
    faceAttack(u, ang(u, t), 0.24);
    // Keep the cast's total damage while using the original three one-second pulses.
    A.later(0.22, () => field(A, u, x, y, 90 + L * 10, 3, 1.1 * 4 / 3, { kind: 'inferno', pulse: 1 }));
    A.text(u, '煉獄術');
  }],
  [() => 12, (A, u) => { A.buff('magicTaken', 0.15, 6); A.fx({ k: 'encourage', x: A.hero.x, y: A.hero.y, r: 120, col: '#d7c8a7', life: 0.6 }); A.text(u, '激勵'); }]] });
function fireDance(A, u, L, upgraded) {
  const t = dense(A, u, skillRange(u, 'gs77')); if (!t) return false;
  const { x, y } = t;
  const r = upgraded ? 140 + L * 12 : 100 + L * 10;
  const duration = 5, interval = 0.3, hits = Math.ceil(duration / interval);
  // Preserve the total damage per cast while matching the original field timing.
  const damage = A.dmg(u, (upgraded ? 1.75 : 1.28) * 2.6 / hits);
  faceAttack(u, ang(u, t), 0.24);
  A.lob(u, x, y, 0.3, () => {
    A.field({ kind: 'fireDance', x, y, r, duration, life: duration, visualOnly: true });
    for (let i = 0; i < hits; i++) {
      A.later(i * interval, () => {
        for (const enemy of A.inR(x, y, r)) A.hit(enemy, damage, 0, 0, 0, u, false, interval);
      });
    }
  }, 'turtleFireball');
  A.text(u, '強羌水越來');
}
function airVolley(A, u, skillId = 'gs313', name = '空中彈', effect = 'airburst') {
  const t = A.flyer(u.x, u.y, skillRange(u, skillId)); if (!t) return false;
  const { x, y } = t, r = 65;
  const damage = A.dmg(u, 0.55);
  faceAttack(u, ang(u, t), 0.24);
  for (let i = 0; i < 4; i++) {
    A.later(i * 0.18, () => {
      A.fx({ k: effect, x, y, r, life: 0.32 });
      A.later(0.16, () => {
        for (const e of A.inR(x, y, r)) if (e.mon.move === '空中') A.hit(e, damage, 0, 0, 0, u);
      });
    });
  }
  A.text(u, name);
}
function radialThunder(A, u, upgraded) {
  const t = dense(A, u, upgraded ? 460 : skillRange(u)); if (!t) return false;
  const { x, y } = t;
  const col = upgraded ? '#afa7ff' : '#91e3ff';
  const fallTime = 0.24;
  const speed = 310;
  const count = upgraded ? 16 : 12;
  const waves = upgraded ? 3 : 1;
  const start = Math.random() * TAU;
  faceAttack(u, ang(u, t), 0.25);
  A.text(u, upgraded ? '強化狂雷' : '狂雷');

  function fall(wave) {
    A.fx({ k: 'thunderFall', x, y, col, life: fallTime });
    A.later(fallTime, () => {
      A.fx({ k: 'thunderImpact', x, y, col, life: 0.24 });
      const damage = A.dmg(u, upgraded ? 2 : 1.65);
      for (let i = wave; i < count; i += waves) {
        const angle = start + i * TAU / count;
        A.proj({ kind: 'groundThunder', x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          life: Infinity, age: 0, w: 8, dmg: damage, col, src: u });
      }
    });
  }
  fall(0);
  for (let wave = 1; wave < waves; wave++) A.later(wave * 0.5, () => fall(wave));
}
def('guU102', { move: 'slow', name: '龜甲車・強羌水越來', hpM: 2.4, dr: 0.4, acts: [[L => 3.2 - L * 0.25, (A, u, L) => fireDance(A, u, L, false)]] });
def('guU103', { move: 'slow', name: '雷戰車・狂雷', hpM: 1.8, dr: 0.2, acts: [[L => 1.8 - L * 0.12, (A, u) => radialThunder(A, u, false)]] });
def('guT1', { move: 'front', name: '鐵壁・沉默', taunt: 170, hpM: 3.5, dr: 0.35, counter: 1, acts: [
  [L => 1.0, (A, u, L) => { const t = A.near(u.x, u.y, 80); if (!t) return false; arc(A, u, t, 72, 0.9, 1.1); }],
  [L => 9 - L * 0.6, (A, u, L) => { u.shield = 2.5 + L * 0.3; A.text(u, '鐵壁'); }],
  [L => 10, (A, u, L) => { if (!A.silenceBoss(4 + L)) return false; A.text(u, '沉默'); }]] });
def('guT2', { move: 'orbit', orbitR: 140, orbitSpd: 1.9, name: '鎧馬騎射・忠臣的魂', acts: [
  [L => 0.5, (A, u, L) => { const t = A.near(u.x, u.y, 340); if (!t) return false; shoot(A, u, t, { n: 2, spread: 0.1, pierce: 2 }); }],
  [L => 11 - L, (A, u, L) => { A.summon(Array(1 + Math.floor(L / 2)).fill('soul'), u, 9); A.text(u, '忠臣的魂'); }]] });
def('guT19', { move: 'follow', name: '雷激震', acts: [[L => 4.5 - L * 0.4, (A, u, L) => {
  const t = dense(A, u, skillRange(u)); if (!t) return false;
  lightningZone(A, u, t, 6 + L * 2, 94, 0.095, 1.6);
  A.text(u, '雷激震');
}]] });
def('guT29', { move: 'follow', name: '淨化・魅惑', acts: [
  [L => 5 - L * 0.4, (A, u, L) => { if (!A.heal(0.06 + L * 0.015, u, true)) return false; A.text(u, '淨化'); return true; }],
  [L => 8 - L * 0.5, (A, u, L) => { const t = A.strongest(u.x, u.y, 300, true); if (!t) return false; t.charm = 6 + L; A.fx({ k: 'heart', x: t.x, y: t.y - 30, life: 0.8 }); A.text(u, '魅惑'); }]] });
def('guT33', { move: 'front', name: '火焰刺擊術・迴旋矛・激勵', taunt: 140, hpM: 2.8, dr: 0.25, acts: [
  [L => 3.7 - L * 0.15, (A, u, L) => {
    const t = dense(A, u, skillRange(u)); if (!t) return false;
    const { x, y } = t;
    lobAfterWindup(A, u, x, y, 0.3, () => field(A, u, x, y, 95 + L * 8, 1.6, 1.85, { kind: 'spinningSpear', pulse: 0.2 }), 'spearShot');
    A.text(u, '迴旋矛');
  }],
  [() => 12, (A, u) => { A.buff('magicTaken', 0.15, 6); A.fx({ k: 'encourage', x: A.hero.x, y: A.hero.y, r: 120, life: 0.6 }); A.text(u, '激勵'); }],
  [() => 0.95, (A, u) => spearSting(A, u, true)]] });
def('guM30', { move: 'slow', name: '石身', hpM: 3.5, dr: 0.5, acts: [[L => 1.4, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; strike(A, u, u.x, u.y, 60 + L * 5, 1.1, { fx: 'dust', col: '#a89a86', knock: 22 }); }]] });
def('guM43', { move: 'follow', name: '水柱', acts: [[L => 1.3 - L * 0.08, (A, u, L) => { const t = A.near(u.x, u.y, 300); if (!t) return false; beam(A, u, ang(u, t), 260 + L * 20, 12, 1.0, { col: '#9ad8f0', knock: 22 }); }]] });
def('guM33', { move: 'melee', name: '虎嘯', hpM: 1.5, acts: [
  [L => 0.8, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; arc(A, u, t, 56, 0.9, 1.0); }],
  [L => 7 - L * 0.5, (A, u, L) => { const es = A.inR(u.x, u.y, 150 + L * 15); if (!es.length) return false; for (const e of es) if (!e.boss) e.fear = 2 + L * 0.3; A.fx({ k: 'roar', x: u.x, y: u.y - 20, r: 150 + L * 15, life: 0.5 }); A.text(u, '虎嘯'); }]] });
def('guM13', { move: 'follow', name: '口吐火焰', acts: [[L => 0.25, (A, u, L) => { const t = A.near(u.x, u.y, 160); if (!t) return false; const a = ang(u, t); A.fx({ k: 'flame', x: u.x + Math.cos(a) * 16, y: u.y - 16, a, life: 0.3 }); for (const e of A.inR(u.x, u.y, 140 + L * 10)) { let d = Math.atan2(e.y - u.y, e.x - u.x) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.5) { A.hit(e, A.dmg(u, 0.3), 0, 0, 0, u); e.burn = Math.max(e.burn, 1.5); } } }]] });
def('guM12', { move: 'follow', name: '分身術', acts: [
  [L => 1.0, (A, u, L) => { const t = A.near(u.x, u.y, 260); if (!t) return false; shoot(A, u, t, { kind: 'orb', col: '#ff9ad0', m: 0.9, spd: 380, homing: 3 }); }],
  [L => 10 - L * 0.8, (A, u) => { A.summon('clone', u, 7); A.text(u, '分身術'); }]] });
def('guM24', { move: 'melee', name: '連撞', hpM: 1.3, acts: [[L => 2.2 - L * 0.15, (A, u, L) => { const t = A.near(u.x, u.y, 220); if (!t) return false; A.dash(u, t, 3 + Math.floor(L / 2), 0.9); }]] });
def('guM06', { move: 'melee', name: '偷銀兩', hpM: 1.2, steal: 1, acts: [[L => 0.6, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; arc(A, u, t, 52, 0.8, 0.9); }]] });
def('guM34', { move: 'front', name: '縮殼', taunt: 120, hpM: 2.5, shell: 1, acts: [[L => 1.2, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; strike(A, u, u.x, u.y, 55, 1.0, { fx: 'dust', col: '#8ab08a', knock: 18 }); }]] });
def('guM18', { move: 'follow', name: '亂箭', acts: [[L => 0.22, (A, u, L) => { const t = A.near(u.x, u.y, 330); if (!t) return false; shoot(A, u, t, { inacc: 0.5, m: 0.55, n: L >= 4 ? 2 : 1, spread: 0.2 }); }]] });
def('guM102', { move: 'follow', name: '毒霧・天狗召喚', acts: [
  [L => 5 - L * 0.4, (A, u, L) => { const t = dense(A, u, 320); if (!t) return false; field(A, u, t.x, t.y, 110 + L * 12, 5, 0.8, { kind: 'poison', slow: 1 }); A.text(u, '毒霧'); }],
  [L => 12 - L, (A, u, L) => { A.summon('tengu', u, 10); A.text(u, '天狗召喚'); }]] });
def('guE33', { move: 'slow', name: '震地', hpM: 3.2, dr: 0.4, acts: [[L => 0.9 - L * 0.06, (A, u, L) => { if (!u.moving && !A.near(u.x, u.y, 90)) return false; strike(A, u, u.x, u.y, 75 + L * 8, 0.8, { fx: 'dust', col: '#a08a6a', knock: 10 }); }]] });
def('guE35', { move: 'melee', name: '鐮刀迴旋・分身', hpM: 1.5, acts: [
  [L => 0.9, (A, u, L) => { if (!A.near(u.x, u.y, 90)) return false; spin(A, u, 72 + L * 6, 1.0, { col: '#dfe5ea' }); }],
  [L => 11 - L, (A, u) => { A.summon('clone', u, 8); A.text(u, '分身術'); }]] });
def('guE34', { move: 'follow', name: '白龍吐息', acts: [[L => 2.4 - L * 0.2, (A, u, L) => { const t = A.near(u.x, u.y, 360); if (!t) return false; beam(A, u, ang(u, t), 380, 18 + L * 2, 1.8, { col: '#bfe8ff', stopT: 1.2 + L * 0.2, knock: 0 }); }]] });
def('guD58', { move: 'melee', name: '痛苦的刺・混沌的狂氣', hpM: 1.8, aura: { spd: 0.12 }, acts: [
  [L => 1.6 - L * 0.1, (A, u) => { const t = A.strongest(u.x, u.y, skillRange(u)); if (!t) return false; t.thorn = 5; t.thornDps = A.dmg(u, 0.9); t.thornSrc = u; }],
  [L => 1, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; arc(A, u, t, 60, 0.8, 0.9); }]] });
def('guT62', { move: 'melee', name: '電擊之刺・狂氣', hpM: 2, aura: { spd: 0.2 }, acts: [[L => 0.9 - L * 0.06, (A, u, L) => { const t = A.near(u.x, u.y, 240); if (!t) return false; beam(A, u, ang(u, t), 220, 12, 1.4, { col: '#c8d8ff', stopT: 0.3 }); }]] });
def('guT122', { move: 'follow', name: '召喚雷龍', acts: [
  [L => 1.2, (A, u, L) => { const t = A.near(u.x, u.y, 380); if (!t) return false; chain(A, u, t, 2, 1.2); }],
  [L => 14 - L, (A, u, L) => { if (!A.near(u.x, u.y, 500)) return false; A.fx({ k: 'dragonsky', x: A.hero.x, y: A.hero.y, life: 1.4 }); for (let i = 0; i < 14 + L * 3; i++) A.later(0.3 + i * 0.06, () => { const t = A.randomEnemy(520); if (t) bolt(A, u, t.x, t.y, 60, 2.4); }); A.text(u, '召喚雷龍'); A.shake(0.3); }]] });
def('guT40', { move: 'slow', name: '真強羌水越來・空中彈', hpM: 3, dr: 0.45, acts: [
  [L => 2.6 - L * 0.2, (A, u, L) => fireDance(A, u, L, true)],
  [() => 2, (A, u) => airVolley(A, u)]] });
def('guT46', { move: 'slow', name: '強化狂雷', hpM: 2.2, dr: 0.25, acts: [[L => 1.4 - L * 0.1, (A, u) => radialThunder(A, u, true)]] });
def('guT54', { move: 'orbit', orbitR: 150, orbitSpd: 2, name: '雷電矢・召喚弓手', acts: [
  [L => 2.2 - L * 0.12, (A, u) => airVolley(A, u, 'gs353', '雷電矢', 'airThunderArrow')],
  [L => 13 - L, (A, u) => { A.summon(['archer', 'horsearcher'], u, 10); A.text(u, '召喚弓手'); }]] });
def('guT58', { move: 'follow', name: '連雷擊', acts: [[L => 3.2 - L * 0.25, (A, u, L) => {
  const t = dense(A, u, skillRange(u)); if (!t) return false;
  lightningZone(A, u, t, 7 + L, 119, 0.08, 1.8);
  A.text(u, '連雷擊');
}]] });
def('guV01', { move: 'front', name: '暴流鐵壁', taunt: 190, hpM: 4, dr: 0.45, counter: 2, acts: [
  [L => 1.0, (A, u, L) => { const t = A.near(u.x, u.y, 85); if (!t) return false; arc(A, u, t, 80, 1.0, 1.3); }],
  [L => 8 - L * 0.5, (A, u, L) => { u.shield = 3; for (const e of A.inR(u.x, u.y, 200)) e.stop = Math.max(e.stop, 1.5); A.silenceBoss(3); A.fx({ k: 'ring', x: u.x, y: u.y, r: 200, col: '#e0c060', life: 0.6 }); A.text(u, '暴流鐵壁'); }]] });
def('guT80', { move: 'follow', name: '雷電彈・激勵', legend: 1, enter: 'thunderrain', acts: [
  [() => 0.28, (A, u) => { const t = A.near(u.x, u.y, skillRange(u, 'gs455')); if (!t) return false; shoot(A, u, t, { kind: 'thunderarrow', col: '#c8d8ff', spd: 800, m: 1.2, splash: 40, stopT: 0.5 }); }],
  [() => 10, (A, u) => { A.buff('magicTaken', 0.15, 6); A.fx({ k: 'encourage', x: A.hero.x, y: A.hero.y, r: 120, life: 0.6 }); A.text(u, '激勵'); }]] });
def('guT114', { move: 'slow', name: '飛擊震天雷', legend: 1, hpM: 2, acts: [[L => 3.4 - L * 0.2, (A, u, L) => {
  const t = dense(A, u, skillRange(u)); if (!t) return false;
  const { x, y } = t, fall = 0.54;
  faceAttack(u, ang(u, t), 0.24);
  A.fx({ k: 'bombFall', x, y, life: fall });
  A.later(fall, () => strike(A, u, x, y, 150 + L * 13, 5,
    { fx: 'bombImpact', col: '#816146', life: 0.6, shake: 0.4 }));
  A.text(u, '飛擊震天雷');
}]] });
def('guV05', { move: 'follow', name: '召喚龍捲風・風之領域', legend: 1, aura: { wind: 0.25 }, acts: [[L => 5 - L * 0.3, (A, u, L) => {
  const t = dense(A, u, skillRange(u)); if (!t) return false;
  const { x, y } = t, r = 120 + L * 10;
  A.fx({ k: 'tornadoFall', x, y, r, life: 0.36 });
  A.later(0.36, () => field(A, u, x, y, r, 3.5, 1.6, { kind: 'tornado', col: '#8d8373' }));
  A.text(u, '召喚龍捲風');
}]] });
def('guT86', { move: 'follow', name: '雨雷', myeongwang: 1, acts: [[L => 2.4 - L * 0.12, (A, u, L) => {
  const t = dense(A, u, skillRange(u)); if (!t) return false;
  lightningZone(A, u, t, 8 + L, 126, 0.09, 1.2 + L * 0.1);
  A.text(u, '雨雷');
}]] });
def('guV29', { move: 'follow', name: '落天閃光・燃盡・疾速', myeongwang: 1, swiftness: true, acts: [
  [L => 9 - L * 0.6, (A, u, L) => {
    const t = dense(A, u, skillRange(u)); if (!t) return false;
    const { x, y } = t, r = 143 + L * 10, fall = 0.32;
    faceAttack(u, ang(u, t), 0.24);
    A.fx({ k: 'thousandFlash', x, y, r, life: 1.03 });
    A.text(u, '落天閃光');
    const weapon = u.rec.equip?.W;
    const burns = ['gi12568', 'gi13272'].includes(weapon);
    u.thousandFlashCount = burns ? (u.thousandFlashCount || 0) + 1 : 0;
    A.later(fall, () => {
      for (const e of A.inR(x, y, r)) {
        A.hit(e, A.dmg(u, 3), 0, 0, 0, u, true);
        if (e.mon.move === '空中') e.magicWeak = 10;
        if (Math.random() < 0.15) e.stop = Math.max(e.stop, 1);
      }
    });
    if (u.thousandFlashCount % 4 === 0 && burns) {
      A.fx({ k: 'allBurn', x, y, r, life: 0.9 });
      A.text(u, '燃盡');
      for (const delay of [0.38, 0.7]) A.later(delay, () => {
        for (const e of A.inR(x, y, r)) {
          A.hit(e, A.dmg(u, 1.2), 0, 0, 0, u, true);
          if (delay === 0.7) { e.critWindow = 2; e.critHits = 3; }
        }
      });
    }
  }],
  [() => 0.4, (A, u) => { const t = A.near(u.x, u.y, skillRange(u)); if (!t) return false; fallingLightning(A, u, t.x, t.y, 45, 1); }]] });

// 召喚物（局內臨時單位）
def('soul', { move: 'melee', name: '魂兵', summon: 1, acts: [[L => 0.8, (A, u, L) => { const t = A.near(u.x, u.y, 70); if (!t) return false; arc(A, u, t, 55, 0.8, 0.8, { col: '#c8d8ff' }); }]] });
def('tengu', { move: 'orbit', orbitR: 110, orbitSpd: 3, name: '天狗', summon: 1, acts: [[L => 1.2, (A, u, L) => { const t = A.near(u.x, u.y, 260); if (!t) return false; A.dash(u, t, 1, 1.4); }]] });
def('archer', { move: 'follow', name: '弓手', summon: 1, acts: [[L => 0.8, (A, u, L) => { const t = A.near(u.x, u.y, 330); if (!t) return false; shoot(A, u, t, { n: 2, spread: 0.1, m: 0.7 }); }]] });
def('horsearcher', { move: 'orbit', orbitR: 130, orbitSpd: 1.8, name: '弓騎兵', summon: 1, acts: [[() => 0.7, (A, u) => mountedShot(A, u, { m: 0.7 })]] });
export const SUMMON_LOOK = { soul: 'guU01', tengu: null, archer: 'guU02', horsearcher: 'guU05' };

export const ORIGINAL_SKILL_CASTS = {
  guU30: { skill: 'gs52', act: 1 },
  guU95: { skill: 'gs73', act: 1 },
  guU102: { skill: 'gs77', act: 0 },
  guU103: { skill: 'gs78', act: 0 },
  guU33: { skill: 'gs51', act: 1 },
  guU36: { skill: 'gs53', act: 1 },
  guU35: { skill: 'gs45', act: 0 },
  guU87: { skill: 'gs34', act: 1 },
  guT19: { skill: 'gs191', act: 0 },
  guT33: { skill: 'gs279', act: 0 },
  guT54: { skill: 'gs353', act: 0 },
  guT58: { skill: 'gs358', act: 0 },
  guT86: { skill: 'gs494', act: 0 },
  guT114: { skill: 'gs688', act: 0 },
  guV05: { skill: 'gs784', act: 0 },
  guV29: { skill: 'gs852', act: 0 },
  guD58: { skill: 'gs224', act: 0 },
  guT40: { skill: 'gs77', act: 0 },
  guT46: { skill: 'gs343', act: 0 },
};

const GENERIC = { move: 'follow', name: '攻擊', acts: [[L => 1.0, (A, u, L) => { const t = A.near(u.x, u.y, 280); if (!t) return false; shoot(A, u, t, {}); }]] };
export function kitOf(id) { return K[id] || GENERIC; }
export { lvM };
