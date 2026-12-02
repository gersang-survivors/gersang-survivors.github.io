// 水墨 × 厚塗光影（A+C）繪圖模組：角色、怪物、地面、特效
// 全部係原創造型，用 Canvas 即時畫，再 cache 做 sprite。
import { spriteView } from './direction.js';
import { drawMountainPass, paintPublishedTerrain, publishedPortrait } from './public-ink-art.js';

export const TAU = Math.PI * 2;
const OC = '#17110c', OW = 1.9;
const RES = 2; // sprite cache 解像度倍數

// ---------- 顏色 ----------
function hx(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
export function mixH(c, d, t) { const a = hx(c), b = hx(d); return '#' + [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0')).join(''); }
export const sh = (c, t) => t > 0 ? mixH(c, '#ffffff', t) : mixH(c, '#000000', -t);
export function hash(x, y) { let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
const strHash = s => { let h = 7; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761); return (h >>> 0) / 4294967295; };

// ---------- 基本形狀：漸層填色 + 輪廓光 + 毛筆描邊 ----------
function SHAPE(ctx, path, col, bb, o = {}) {
  ctx.beginPath(); path();
  const c2 = mixH(col, '#fff4de', 0.18);
  const g = ctx.createLinearGradient(bb[0], bb[1], bb[0] + bb[2], bb[1] + bb[3]);
  g.addColorStop(0, sh(c2, 0.22)); g.addColorStop(0.55, sh(c2, 0.06)); g.addColorStop(1, sh(c2, -0.14));
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(255,226,170,.28)'; ctx.fillRect(bb[0] - 2, bb[1], bb[2] * 0.28, bb[3]);
  ctx.fillStyle = 'rgba(20,14,10,.07)'; ctx.fillRect(bb[0] + bb[2] * 0.7, bb[1], bb[2], bb[3]);
  ctx.restore();
  if (o.noLine) return;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = OC; ctx.lineWidth = o.lw || OW; ctx.stroke();
  ctx.lineWidth = (o.lw || OW) * 0.4; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.save(); ctx.translate(0.9, 0.7); path(); ctx.restore(); ctx.stroke(); ctx.globalAlpha = 1;
}
const E = (ctx, cx, cy, rx, ry, col, rot = 0, o) => SHAPE(ctx, () => ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot, 0, TAU), col, [cx - rx, cy - ry, rx * 2, ry * 2], o);
const RR = (ctx, x, y, w, h, r, col, o) => SHAPE(ctx, () => ctx.roundRect(x, y, w, h, r), col, [x, y, w, h], o);
function P(ctx, pts, col, o) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  SHAPE(ctx, () => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }, col, [x0, y0, x1 - x0 || 1, y1 - y0 || 1], o);
}
function L(ctx, pts, col, w) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = OC; ctx.lineWidth = w + OW * 1.6; ctx.stroke();
  ctx.strokeStyle = mixH(col, '#e8dcc0', 0.2); ctx.lineWidth = w; ctx.stroke();
}

import { drawPerson, drawRider, drawBeast, drawCart as drawCart2, drawGolem as drawGolem2, drawDragon as drawDragon2, drawTurtle as drawTurtle2, drawSeahorse as drawSeahorse2, drawMoth as drawMoth2, drawSnake as drawSnake2, drawGhost as drawGhost2, drawBird as drawBird2, drawDeity as drawDeity2 } from './figure.js';
const BODY = { human: drawPerson, rider: drawRider, quad: drawBeast, deity: drawDeity2, cart: drawCart2, golem: drawGolem2, dragon: drawDragon2, turtle: drawTurtle2, seahorse: drawSeahorse2, moth: drawMoth2, snake: drawSnake2, ghost: drawGhost2, bird: drawBird2 };
const BOX = { human: [150, 190, 75, 165], rider: [200, 210, 95, 185], quad: [180, 150, 90, 128], turtle: [120, 80, 60, 66], seahorse: [100, 120, 50, 104], golem: [170, 170, 85, 148], dragon: [230, 180, 110, 150], cart: [200, 150, 100, 128], deity: [250, 290, 125, 248], moth: [130, 120, 65, 104], snake: [120, 70, 60, 58], ghost: [100, 120, 50, 106], bird: [130, 120, 65, 104] };

// ---------- sprite cache ----------
const CACHE = new Map();
const MAX_SPRITE_PIXELS = 14_000_000;
let spritePixels = 0;

// 紙紋固定喺角色座標。每個動作畫格沿用同一張紙，行路嗰陣墨塊唔會閃。
const PAPER_SIZE = 128;
const PAPER_GRAIN = new Float32Array(PAPER_SIZE * PAPER_SIZE);
const PAPER_WASH = new Float32Array(PAPER_SIZE * PAPER_SIZE);
function brushNoise(x, y, cell) {
  const left = Math.floor(x / cell), top = Math.floor(y / cell);
  const dx = x / cell - left, dy = y / cell - top;
  const mixX = dx * dx * (3 - 2 * dx), mixY = dy * dy * (3 - 2 * dy);
  const rowA = hash(left, top) * (1 - mixX) + hash(left + 1, top) * mixX;
  const rowB = hash(left, top + 1) * (1 - mixX) + hash(left + 1, top + 1) * mixX;
  return (rowA * (1 - mixY) + rowB * mixY) * 2 - 1;
}

for (let y = 0; y < PAPER_SIZE; y++) for (let x = 0; x < PAPER_SIZE; x++) {
  const i = x + y * PAPER_SIZE;
  PAPER_WASH[i] = brushNoise(x + y * 0.6, y * 0.54, 7) * 23 + brushNoise(x - y * 0.4, y, 3) * 14;
  PAPER_GRAIN[i] = brushNoise(x * 0.65, y * 1.35, 2) * 8 + (hash(x + 121, y - 79) - 0.5) * 12;
}

function brushSprite(ctx, canvas) {
  const { width, height } = canvas;
  const frame = ctx.getImageData(0, 0, width, height);
  const { data } = frame;
  const mask = PAPER_SIZE - 1;
  for (let y = 0; y < height; y++) {
    const paperRow = (y & mask) * PAPER_SIZE;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = data[i + 3];
      if (!alpha) continue;
      const paper = paperRow + (x & mask);
      const wash = PAPER_WASH[paper] + PAPER_GRAIN[paper];
      const dry = Math.max(0, PAPER_GRAIN[paper] - 2);
      const value = (data[i] * 54 + data[i + 1] * 183 + data[i + 2] * 19) / 256;
      const pigment = (value - 125) * 0.10 + wash;
      data[i] += pigment + 2;
      data[i + 1] += pigment;
      data[i + 2] += pigment - 2;
      if (alpha < 250) data[i + 3] = alpha * (0.83 - dry * 0.027);
    }
  }
  ctx.putImageData(frame, 0, 0);
}

export function sprite(lk, fr, lunge, view = 2) {
  const key = lk.key + '|' + view + '|' + fr + (lunge ? 'L' : '');
  let c = CACHE.get(key);
  if (c) {
    CACHE.delete(key); CACHE.set(key, c);
    return c;
  }
  const [w, h, ox, oy] = BOX[lk.body] || BOX.human, sc = lk.scale || 1;
  c = document.createElement('canvas'); c.width = Math.ceil(w * sc * RES); c.height = Math.ceil(h * sc * RES);
  const x = c.getContext('2d', { willReadFrequently: true }); x.scale(RES * sc, RES * sc); x.translate(ox, oy);
  if (!['human', 'rider', 'quad', 'deity', 'cart'].includes(lk.body) && view !== 2) {
    // 蛇、龍及飛行生物用斜向俯視投影，腳點保持原位。
    x.transform(view === 0 || view === 4 ? 0.59 : 0.82, view < 2 ? 0.19 : -0.19, 0, 1, 0, 0);
  }
  (BODY[lk.body] || drawPerson)(x, lk, fr, lunge, { view });
  brushSprite(x, c);
  c.ox = ox * sc; c.oy = oy * sc; c.dw = w * sc; c.dh = h * sc;
  CACHE.set(key, c); spritePixels += c.width * c.height;
  while (spritePixels > MAX_SPRITE_PIXELS && CACHE.size > 1) {
    const [oldKey, old] = CACHE.entries().next().value;
    spritePixels -= old.width * old.height;
    CACHE.delete(oldKey);
  }
  return c;
}
export function drawSprite(ctx, lk, x, y, face, fr, o = {}) {
  const { view, flip } = spriteView(o.dir, face);
  const c = sprite(lk, fr, o.lunge, view);
  ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
  if (o.scale) ctx.scale(o.scale, o.scale);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(c, -c.ox, -c.oy, c.dw, c.dh);
  if (o.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, o.flash * 6) * 0.7; ctx.drawImage(c, -c.ox, -c.oy, c.dw, c.dh); }
  ctx.restore();
}
const FIG_H = { human: 72, rider: 106, quad: 50, turtle: 28, seahorse: 56, golem: 66, dragon: 72, cart: 103, deity: 96, moth: 52, snake: 18, ghost: 60, bird: 56 };
export function spriteHeight(lk) {
  const plume = lk.hat === 'general' && (lk.body === 'human' || lk.body === 'rider') ? 14 : 0;
  return ((FIG_H[lk.body] || 62) + plume) * (lk.scale || 1);
}

// ---------- 傭兵外觀（原創造型，按兵種特徵設計） ----------
// outfit: jeogori 短衣 / durumagi 長袍 / dopo 道袍 / armor 豆釘甲 / general 將軍甲 / monk 僧袍 / woman 女裝 / bandit 賊
export const MERC_LOOK = {
  guU00: { body: 'human', outfit: 'jeogori', robe: '#b68e48', pants: '#ab9d80', hat: 'straw', hatC: '#cbb677', wpn: 'none', pack: 1, goreum: '#714637' },
  guU02: { body: 'human', outfit: 'jeogori', robe: '#526f83', pants: '#d9c8a8', hat: 'straw', hatC: '#c8a755', strap: '#64523f', wpn: 'bow', quiver: 1, belt: '#543c2d', cuff: '#d4a562', expr: 'stern' },
  guU94: { body: 'human', outfit: 'durumagi', robe: '#93b5c9', pants: '#e4e6d6', hat: 'gat', hatC: '#293740', beard: '#403434', fullBeard: true, wpn: 'needle', goreum: '#286b79', cuff: '#dff1df', expr: 'kind' },
  guU86: { body: 'human', outfit: 'jeogori', robe: '#5b695f', pants: '#3e383a', wrapC: '#a48563', hat: 'topknot', longHair: 1, wpn: 'broad', belt: '#362120', scarf: '#855742', expr: 'fierce', acc: '#d8a73a' },
  guU05: { body: 'rider', outfit: 'armor', robe: '#a64b3d', hat: 'band', hatC: '#e9dfc4', acc: '#ead094', wpn: 'bow', horse: '#865445', saddle: '#8a332b', quiver: 1 },
  guU03: { body: 'human', outfit: 'monk', robe: '#506677', sash: '#92563d', hat: 'bald', wpn: 'moktak', expr: 'kind' },
  guU08: { body: 'human', outfit: 'dopo', robe: '#5b6991', belt: '#372d59', hat: 'scholar', hatC: '#302b3c', wpn: 'fan', fanC: '#f2dcab', acc: '#6e85a8', collar: '#f2e6d1', expr: 'calm' },
  guU01: { body: 'human', outfit: 'armor', robe: '#4d688c', hat: 'band', hatC: '#e8dfcc', beard: '#27302c', fullBeard: true, acc: '#b9684c', wpn: 'spear', belt: '#6e3d34', cuff: '#ce9870', expr: 'stern' },
  guU30: { body: 'human', outfit: 'general', robe: '#a2423b', armor: '#c19358', hat: 'general', hatC: '#75383b', acc: '#e3b371', wpn: 'bow', bowC: '#d1a56b', quiver: 1, beard: '#28252c', fullBeard: true, cape: '#623c3d', trim: '#dbaa66', expr: 'stern' },
  guU95: { body: 'human', outfit: 'durumagi', robe: '#c59851', hat: 'scholar', hatC: '#a57839', wpn: 'needle', beard: '#e5dfd1', longBeard: 1, goreum: '#584450', trim: '#f1c878', expr: 'kind' },
  guU87: { body: 'human', outfit: 'general', robe: '#794337', armor: '#ab8957', hat: 'helmet', hatC: '#a28045', acc: '#e0b040', wpn: 'broad', beard: '#2c2727', fullBeard: true, expr: 'fierce' },
  guU32: { body: 'rider', outfit: 'general', robe: '#415c8a', armor: '#bc974c', hat: 'general', hatC: '#354a73', acc: '#6e8fc2', wpn: 'bow', horse: '#ece6da', mane: '#c8c0b0', beard: '#e6ded6', longBeard: 1, expr: 'stern', quiver: 1 },
  guU35: { body: 'human', outfit: 'monk', robe: '#9d5343', sash: '#d0a45d', hat: 'bald', wpn: 'staff', beard: '#e8e2d8', longBeard: 1, expr: 'stern' },
  guU36: { body: 'human', outfit: 'dopo', robe: '#41406a', belt: '#d8a73a', hat: 'gat', wpn: 'fan', fanC: '#d8b860', acc: '#8f5530', beard: '#2c292a', expr: 'calm', collar: '#e8dcc0' },
  guU33: { body: 'human', outfit: 'general', robe: '#3d587e', armor: '#a48d57', hat: 'general', hatC: '#38383e', acc: '#d29a55', wpn: 'woldo', expr: 'fierce', beard: '#1b1713' },
  guU102: { body: 'cart', robe: '#9c8153', robe2: '#7d4b35', shell: 1, trim: '#bd9057', scale: 1.05 },
  guU103: { body: 'cart', robe: '#546679', robe2: '#78563d', acc: '#badaf2', scale: 1.05 },
  guT1: { body: 'human', outfit: 'general', robe: '#4a2a5a', armor: '#c9a24a', hat: 'general', hatC: '#2b2b33', acc: '#7a1e1a', wpn: 'shield', shieldC: '#7a1e1a', cape: '#2a1a3a', beard: '#1b1713', expr: 'stern' },
  guT2: { body: 'rider', outfit: 'general', robe: '#e9e2cf', armor: '#7a1e1a', hat: 'general', hatC: '#7a1e1a', acc: '#d8a73a', wpn: 'bow', horse: '#2a2420', mane: '#120e0b', saddle: '#d8a73a', quiver: 1, expr: 'stern' },
  guT19: { body: 'human', outfit: 'monk', robe: '#ddd0b7', sash: '#525e9a', hat: 'bald', wpn: 'moktak', beard: '#f4f0e8', longBeard: 1, cape: '#4e4c84', expr: 'calm' },
  guT29: { body: 'human', outfit: 'woman', fem: 1, robe: '#f2c0cc', robe2: '#7a2a5a', hat: 'binyeo', pin: '#d8a73a', acc: '#c8306a', wpn: 'fan', fanC: '#f6d6e0', skin: '#f6d6b6', goreum: '#c8306a' },
  guT33: { body: 'human', outfit: 'general', robe: '#2a4a7a', armor: '#d8b860', hat: 'general', hatC: '#d8b860', acc: '#c8392a', wpn: 'woldo', cape: '#7a1e1a', beard: '#1b1713', expr: 'stern' },
  guM30: { body: 'golem', robe: '#8f8a80', moss: 1, eye: '#ffc860' },
  guM43: { body: 'seahorse', robe: '#4a9ab0', robe2: '#cfeef0' },
  guM33: { body: 'quad', kind: 'tiger', robe: '#f2ede2', robe2: '#ffffff', stripes: 1, len: 1.15, eye: '#3a8a5a' },
  guM13: { body: 'quad', kind: 'deer', robe: '#8a6a4a', robe2: '#e8dcc0', antler: 1, horn: 1, len: 1.1 },
  guM12: { body: 'quad', kind: 'fox', robe: '#f0b860', robe2: '#fff4e0', tails: 9, len: 0.95, eye: '#c8306a' },
  guM24: { body: 'quad', kind: 'deer', robe: '#b07a4a', robe2: '#f4ead4', antler: 1, spots: 1, len: 1.05, eye: '#2a1c14' },
  guM06: { body: 'human', outfit: 'bandit', robe: '#6a5a48', vest: '#3a2e24', pants: '#5a4a3a', wrapC: '#3a2e24', hat: 'mask', hatC: '#7a2e2e', wpn: 'knife', expr: 'fierce' },
  guM34: { body: 'turtle', robe: '#5a7a5a', skin: '#8ab08a' },
  guM18: { body: 'human', outfit: 'bandit', robe: '#6a5a3a', vest: '#4a6a3a', pants: '#4a3a2a', hat: 'mask', hatC: '#4a6a3a', wpn: 'bow', quiver: 1, expr: 'fierce' },
  guM102: { body: 'ghost', robe: '#7a8a6a' },
  guE33: { body: 'golem', robe: '#a08a6a', eye: '#ff7040', scale: 1.15 },
  guE35: { body: 'human', outfit: 'dopo', robe: '#2a2a33', belt: '#5a1e1e', hat: 'hood', hatC: '#1d1a20', wpn: 'scythe', skin: '#d0c8c0', expr: 'fierce', eye: '#c8302c' },
  guE34: { body: 'dragon', robe: '#e8f0f4', robe2: '#9ad0e8', eye: '#3a8ab0', mane: '#bfe3f0' },
  guD58: { body: 'quad', kind: 'tiger', robe: '#4a3a5a', robe2: '#a06ac8', horn: 1, wings: '#3a2a4a', len: 1.25, eye: '#ff5050', scale: 1.1 },
  guT62: { body: 'quad', kind: 'tiger', robe: '#3a3a6a', robe2: '#b8c8ff', horn: 1, wings: '#5a6aa8', len: 1.3, eye: '#c8f0ff', scale: 1.2 },
  guT122: { body: 'dragon', robe: '#3a4a8a', robe2: '#c8d8ff', eye: '#ffe060', mane: '#e0e8ff', scale: 1.15 },
  guT40: { body: 'cart', robe: '#967a49', robe2: '#923e39', shell: 1, trim: '#e8b66a', scale: 1.2, eliteCart: 1 },
  guT46: { body: 'cart', robe: '#54547f', robe2: '#514257', acc: '#d4baff', scale: 1.2, eliteCart: 1 },
  guT54: { body: 'rider', outfit: 'general', robe: '#f4f0e8', armor: '#c9302c', hat: 'general', hatC: '#c9302c', acc: '#ffd36a', wpn: 'bow', horse: '#1d1a17', mane: '#0e0b09', saddle: '#c9302c', cape: '#c9302c', quiver: 1, expr: 'stern' },
  guT58: { body: 'human', outfit: 'monk', robe: '#f4e5d4', sash: '#6354a8', hat: 'bald', wpn: 'moktak', beard: '#ffffff', longBeard: 1, cape: '#515aa5', expr: 'calm' },
  guV01: { body: 'human', outfit: 'general', robe: '#2a1a3a', armor: '#e0c060', hat: 'general', hatC: '#e0c060', acc: '#c8392a', wpn: 'shield', shieldC: '#2a1a3a', cape: '#5a1e5a', beard: '#1b1713', expr: 'fierce' },
  guT80: { body: 'deity', outfit: 'general', robe: '#e9e2cf', armor: '#d8b860', hat: 'crown', hatC: '#d8b860', acc: '#ffd36a', wpn: 'bow', quiver: 1, cape: '#2a4a8a', expr: 'stern' },
  guT114: { body: 'deity', outfit: 'durumagi', robe: '#2e3a4a', hat: 'gat', hatC: '#1d1a17', acc: '#ff8a3d', wpn: 'gun', cape: '#5a3a22', beard: '#1b1713', expr: 'stern' },
  guV05: { body: 'deity', outfit: 'dopo', robe: '#e8f0e8', belt: '#3a7a6a', hat: 'gat', hatC: '#1d1a17', acc: '#62f0c8', wpn: 'fan', fanC: '#d8f0e8', cape: '#3a7a6a', expr: 'calm' },
  guT86: { body: 'deity', outfit: 'general', robe: '#3a3a7a', armor: '#d8a73a', hat: 'crown', hatC: '#d8a73a', acc: '#c8d8ff', wpn: 'staff', skin: '#7a9ac8', halo: '#c8d8ff', arms: 4, third: 1, expr: 'fierce', hair: '#2a2a5a' },
  guV29: { body: 'deity', outfit: 'general', robe: '#2a2a5a', armor: '#ffd36a', hat: 'crown', hatC: '#ffd36a', acc: '#ffffff', wpn: 'staff', skin: '#8ab0e0', halo: '#e0e8ff', arms: 6, third: 1, expr: 'fierce', hair: '#1a1a4a', scale: 1.1 },
  guC00: { body: 'human', outfit: 'durumagi', robe: '#e5dbbd', pants: '#a4a69a', hat: 'band', hatC: '#ede2c7', wpn: 'sling', goreum: '#33445a', vest: '#a97746', longHair: 1, looseHair: 1, cuff: '#436176', belt: '#684636', expr: 'calm' },
  guC01: { body: 'human', outfit: 'woman', fem: 1, robe: '#d89286', robe2: '#933a55', hat: 'binyeo', pin: '#c2a75a', acc: '#3d8472', wpn: 'nunchaku', hair: '#5a3629', braid: 1, skin: '#f6d6b6', goreum: '#8f2145', band: '#e6ad68', cuff: '#80a56c' },
  guC02: { body: 'human', outfit: 'jeogori', robe: '#567344', pants: '#463746', hat: 'gat', wpn: 'bow', quiver: 1, cape: '#a65f3c', belt: '#58392b', cuff: '#e2b775', expr: 'stern' },
  guC03: { body: 'human', outfit: 'woman', fem: 1, robe: '#68a29a', robe2: '#a52a36', hat: 'jokduri', hatC: '#453253', acc: '#e7b95c', wpn: 'abacus', skin: '#f6d6b6', goreum: '#9c4134', band: '#f3d378', trim: '#edaf4d' },
  guB10: { body: 'human', outfit: 'general', robe: '#486f64', armor: '#d4a557', hat: 'general', hatC: '#193e45', wpn: 'bow', quiver: 1, cape: '#aa4033', acc: '#f4bd56', trim: '#e2bf79', bowC: '#e2ad50', expr: 'stern' },
  guB11: { body: 'human', outfit: 'woman', fem: 1, robe: '#4d6580', robe2: '#365f6f', hat: 'band', hatC: '#bf513e', acc: '#e9aa4f', wpn: 'gun', braid: 1, hair: '#5a3629', skin: '#f6d6b6', cape: '#993e43', cuff: '#d6a558', trim: '#cfa762', expr: 'stern' },
};
export function mercLook(id) {
  const lk = MERC_LOOK[id] || { body: 'human', robe: '#8a8f98', hat: 'topknot', wpn: 'sword' };
  if (!lk.key) lk.key = 'm' + id;
  return lk;
}

// ---------- 怪物外觀：由名推斷體型（原創畫法） ----------
const MON_RULES = [
  [/海馬/, { body: 'seahorse' }],
  [/狸貓/, { body: 'quad', kind: 'fox', len: 0.85 }], [/鹿/, { body: 'quad', kind: 'deer', antler: 1, spots: 1 }], [/虎|豹|貓/, { body: 'quad', kind: 'tiger', stripes: 1, len: 1.15 }], [/狐/, { body: 'quad', kind: 'fox' }], [/狼|犬|狗/, { body: 'quad', kind: 'wolf' }],
  [/熊/, { body: 'quad', kind: 'bear', len: 1.2, scale: 1.2 }], [/豬/, { body: 'quad', kind: 'boar', len: 1.1 }], [/牛|犀|象/, { body: 'quad', kind: 'bear', horn: 1, len: 1.2, scale: 1.15 }], [/馬/, { body: 'quad', kind: 'deer', mane: '#2a1f18', len: 1.25 }],
  [/蛾|蝶|蜂|蚊|蟲|蟬|螳/, { body: 'moth' }], [/鳥|鷹|鴉|雀|鶴|鷲/, { body: 'bird' }], [/蛇|蟒|蛟/, { body: 'snake' }], [/龍/, { body: 'dragon' }],
  [/龜|鱉/, { body: 'turtle' }], [/鬼|魂|靈|怨|妖|屍/, { body: 'ghost' }], [/石|岩|巨人|山神/, { body: 'golem' }], [/魚|蟹|海/, { body: 'seahorse' }],
  [/山賊|盜|賊|兵|士|武|浪人|忍|僧|將|巫|術|手|人|者/, { body: 'human' }],
];
const MON_PAL = ['#6a6258', '#7a5a42', '#5a6a5a', '#6a5a6a', '#8a7a5a', '#5a5a6a', '#7a4a3a', '#4a5a4a', '#8a6a4a'];
const MON_CACHE = new Map();
export function monLook(mon, elite) {
  const k = mon.id + (elite ? 'E' : ''); let lk = MON_CACHE.get(k); if (lk) return lk;
  let base = { body: 'human' };
  for (const [re, o] of MON_RULES) if (re.test(mon.zh)) { base = o; break; }
  const h = strHash(mon.zh), col = MON_PAL[Math.floor(h * MON_PAL.length)];
  lk = { ...base, robe: col, robe2: sh(col, 0.35), key: 'e' + k };
  if (lk.body === 'human') Object.assign(lk, { outfit: /兵|士|將|武/.test(mon.zh) ? 'armor' : /僧|巫|術/.test(mon.zh) ? 'dopo' : 'bandit', vest: sh(col, -0.35), pants: sh(col, -0.25), wrapC: sh(col, -0.4), hat: ['mask', 'topknot', 'hood', 'band'][Math.floor(h * 97) % 4], hatC: sh(col, -0.3), wpn: ['knife', 'sword', 'spear', 'bow'][Math.floor(h * 31) % 4], acc: '#9aa3ad', robe: col, expr: 'fierce' });
  if (mon.id === 'gmM18') Object.assign(lk, { wpn: 'bow', quiver: 1, robe: '#626c49', hat: 'band', hatC: '#a27a47' });
  if (mon.id === 'gmM08') Object.assign(lk, { wpn: 'hammer', outfit: 'armor', hat: 'band', hatC: '#aa5a51', robe: '#695147', armor: '#8b7d69' });
  if (mon.id === 'gmM96' || mon.id === 'gmM97') Object.assign(lk, { outfit: 'woman', fem: 1, hat: 'jokduri', wpn: 'fan', robe: '#a08b9f', robe2: '#794757', acc: '#c68c76' });
  if (/白/.test(mon.zh)) lk.robe = '#ece6da'; if (/黑/.test(mon.zh)) lk.robe = '#3a3530'; if (/火|炎|赤|紅/.test(mon.zh)) lk.robe = '#b8452e'; if (/冰|雪|寒/.test(mon.zh)) lk.robe = '#bcd8e8'; if (/毒|綠/.test(mon.zh)) lk.robe = '#6a8a4a'; if (/金|黃/.test(mon.zh)) lk.robe = '#d8b050';
  lk.scale = (lk.scale || 1) * (elite ? 1.3 : 1);
  MON_CACHE.set(k, lk); return lk;
}

// ---------- 地面主題 ----------
function paperTex(base, seed) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${r() < 0.5 ? '90,70,40' : '255,255,255'},${r() * 0.06})`; x.fillRect(r() * 256, r() * 256, r() * 18 + 2, r() * 1.6 + 0.4); }
  return c;
}
const THEMES = {
  plain: { texture: 'earth', paper: '#dccfb2', ink: '23,17,12', flower: '128,56,39', horizon: true },
  forest: { texture: 'gravel', paper: '#cfd2b0', ink: '20,30,18', flower: '132,83,51', tree: 1, horizon: true },
  snow: { texture: 'tomb', paper: '#ebe9e4', ink: '40,50,60', flower: '90,104,118', horizon: true },
  desert: { texture: 'earth', paper: '#e4c99a', ink: '70,40,20', flower: '135,70,42', horizon: true },
  cave: { texture: 'cavern', paper: '#a89a86', ink: '15,10,8', flower: '85,67,56' },
  tomb: { texture: 'tomb', paper: '#d0c8b7', ink: '24,20,17', flower: '104,68,52' },
  sea: { texture: 'gravel', paper: '#cfdcd6', ink: '20,40,50', flower: '68,96,104' },
};
export function inkTheme(name, terrain) {
  const n = name || '';
  let t = 'plain';
  if (/雪|冰|寒|白頭/.test(n)) t = 'snow'; else if (/沙|漠|荒/.test(n)) t = 'desert'; else if (/洞|窟|墓|陵|地下|塔/.test(n)) t = 'cave'; else if (/海|島|港|湖|江/.test(n)) t = 'sea'; else if (/林|森|山|谷/.test(n)) t = 'forest';
  t = /王陵|陵墓/.test(n) ? 'tomb' : terrain || t;
  const th = THEMES[t] || THEMES.plain;
  if (!th.tex) th.tex = paperTex(th.paper, 7 + t.length);
  return th;
}
export function drawInkGround(ctx, th, cx, cy, W, H, t) {
  const painted = paintPublishedTerrain(ctx, th.texture, 0, 0, W, H, cx, cy);
  if (!painted) {
    ctx.fillStyle = ctx.createPattern(th.tex, 'repeat');
    ctx.save(); ctx.translate(-((cx % 256) + 256) % 256, -((cy % 256) + 256) % 256);
    ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
  }
  if (th.horizon) drawMountainPass(ctx, W, H);
  const g = 70;
  for (let gy = Math.floor(cy / g) - 1; gy <= Math.floor((cy + H) / g) + 1; gy++) for (let gx = Math.floor(cx / g) - 1; gx <= Math.floor((cx + W) / g) + 1; gx++) {
    const h = hash(gx, gy); if (h > (painted ? 0.16 : 0.32)) continue;
    const r = hash(gy * 3, gx * 7), x = gx * g + hash(gx, gy * 5) * g - cx, y = gy * g + hash(gx * 5, gy) * g - cy;
    decor(ctx, th, x, y, r);
  }
  const lg = ctx.createRadialGradient(W / 2, H / 2 + 20, 30, W / 2, H / 2 + 20, Math.max(W, H) * 0.55);
  lg.addColorStop(0, 'rgba(244,224,190,.15)'); lg.addColorStop(1, 'rgba(244,224,190,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
}
function decor(ctx, th, x, y, r) {
  ctx.strokeStyle = `rgba(${th.ink},.6)`; ctx.lineCap = 'round';
  if (r < 0.5) { for (let i = 0; i < 4; i++) { ctx.lineWidth = 1.2 + i % 2; ctx.beginPath(); ctx.moveTo(x + i * 4, y); ctx.quadraticCurveTo(x + i * 4 + 2, y - 8, x + i * 4 + (i - 1.5) * 3, y - 14 - r * 8); ctx.stroke(); } }
  else if (r < 0.72) { ctx.fillStyle = `rgba(${th.ink},.22)`; ctx.beginPath(); ctx.ellipse(x + 3, y + 2, 20, 6, 0, 0, TAU); ctx.fill(); const g = ctx.createLinearGradient(x - 14, y - 14, x + 14, y); g.addColorStop(0, 'rgba(130,118,100,.55)'); g.addColorStop(1, `rgba(${th.ink},.55)`); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - 5, 15, 8, -0.1, 0, TAU); ctx.fill(); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(x, y - 5, 15, 8, -0.1, Math.PI * 1.05, Math.PI * 1.9); ctx.stroke(); }
  else if (r < 0.86) { ctx.fillStyle = `rgba(${th.flower},.7)`; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + Math.cos(i * 1.256) * 4, y - 10 + Math.sin(i * 1.256) * 4, 2.6, 0, TAU); ctx.fill(); } ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 8); ctx.stroke(); }
  else if (th.tree && r < 0.97) { ctx.fillStyle = `rgba(${th.ink},.2)`; ctx.beginPath(); ctx.ellipse(x, y, 22, 7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = `rgba(${th.ink},.75)`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 4, y - 30, x + 2, y - 52); ctx.stroke(); ctx.fillStyle = `rgba(${th.ink},.35)`; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(x + Math.cos(i * 1.3) * 16, y - 56 + Math.sin(i * 1.7) * 10, 16, 9, 0, 0, TAU); ctx.fill(); } }
  else if (r >= 0.965) {
    ctx.fillStyle = '#2b241e'; ctx.fillRect(x - 4, y - 24, 8, 24); ctx.fillRect(x - 10, y - 32, 20, 8); ctx.beginPath(); ctx.moveTo(x - 12, y - 32); ctx.lineTo(x, y - 42); ctx.lineTo(x + 12, y - 32); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y - 28, 0, x, y - 28, 80); g.addColorStop(0, 'rgba(255,160,70,.42)'); g.addColorStop(1, 'rgba(255,110,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - 80, y - 110, 160, 160); ctx.restore();
  }
}
export function drawInkPost(ctx, W, H, t) {
  ctx.save(); ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 2; i++) { const x = (t * 16 * (i + 1) + i * 420) % (W + 400) - 200, y = H * 0.75 - i * H * 0.3; const g = ctx.createRadialGradient(x, y, 0, x, y, 280); g.addColorStop(0, 'rgba(170,160,145,.22)'); g.addColorStop(1, 'rgba(170,160,145,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(20,12,6,0)'); g.addColorStop(1, 'rgba(20,12,6,.5)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
export function inkShadow(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.2); g.addColorStop(0, 'rgba(23,17,12,.42)'); g.addColorStop(1, 'rgba(23,17,12,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.2, r * 0.42, 0, 0, TAU); ctx.fill();
}
// 神佛光環（明王 / 傳說）
export function drawHalo(ctx, x, y, r, col, t, cast) {
  ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.6 + (cast || 0) * 40); g.addColorStop(0, 'rgba(255,140,40,0)'); g.addColorStop(0.6, 'rgba(255,150,60,.35)'); g.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.6 + (cast || 0) * 40, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * 0.6, r2 = r * 1.27 + Math.sin(t * 6 + i) * 4; ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); ctx.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r); ctx.fill(); }
  ctx.restore();
}
export const FX_COL = { fire: '#ff8a3d', gold: '#ffd36a', wind: '#62f0c8', heal: '#8fffc8', thunder: '#c8d8ff', ice: '#bfe8ff', poison: '#a8e060', dark: '#b080ff', ink: '#17110c', red: '#e65a3a' };
export function glow(ctx, x, y, r, col, a = 0.9) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
}
export function star(ctx, x, y, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
// 頭像（介面用）：畫上半身
const PORT = new Map();
export function inkPortrait(id, size = 64, full = false) {
  const painted = publishedPortrait(id);
  if (painted) return painted;
  const k = id + size + (full ? 'full' : ''); if (PORT.has(k)) return PORT.get(k);
  const lk = mercLook(id), c = document.createElement('canvas'); c.width = c.height = size * 2;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size, size * 0.8, 4, size, size, size * 1.4); g.addColorStop(0, '#f4ead4'); g.addColorStop(1, '#cdbf9e'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  const s = sprite(lk, 0, false, 1), fh = spriteHeight(lk);
  // 取上半身：由頭頂到身高 62%
  const top = s.oy - fh - 6;
  const crop = full ? fh + 12 : fh * (lk.body === 'cart' ? 1.04 : 0.62) + 6;
  const sx = s.ox - crop / 2 + (lk.body === 'human' ? 5 : 0);
  x.drawImage(s, sx * (s.width / s.dw), top * (s.height / s.dh), crop * (s.width / s.dw), crop * (s.height / s.dh), 0, 0, c.width, c.height);
  const url = c.toDataURL(); PORT.set(k, url); return url;
}
