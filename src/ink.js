// 水墨 × 厚塗光影（A+C）繪圖模組：角色、怪物、地面、特效
// 全部係原創造型，用 Canvas 即時畫，再 cache 做 sprite。
export const TAU = Math.PI * 2;
const OC = '#17110c', OW = 1.9;
const RES = 1.5; // sprite cache 解像度倍數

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

// ---------- 人形 ----------
function headwear(ctx, k, hr, hy, c, acc) {
  switch (k) {
    case 'gat': E(ctx, 0, hy - hr * 0.55, hr * 1.9, hr * 0.32, c); RR(ctx, -hr * 0.55, hy - hr * 1.45, hr * 1.1, hr * 0.95, 2, c); L(ctx, [[hr * 0.7, hy], [hr * 0.4, hy + hr * 1.2]], '#3a2a1a', 1); break;
    case 'helmet': P(ctx, [[-hr * 1.05, hy - hr * 0.15], [hr * 1.05, hy - hr * 0.15], [0, hy - hr * 1.75]], c); E(ctx, 0, hy - hr * 1.75, 2.2, 2.2, acc); break;
    case 'general': P(ctx, [[-hr * 1.1, hy - hr * 0.1], [hr * 1.1, hy - hr * 0.1], [hr * 0.7, hy - hr * 1.2], [-hr * 0.7, hy - hr * 1.2]], c); L(ctx, [[0, hy - hr * 1.2], [0, hy - hr * 2.1]], acc, 2); E(ctx, 0, hy - hr * 2.2, 3, 4, acc); break;
    case 'band': RR(ctx, -hr, hy - hr * 0.55, hr * 2, hr * 0.35, 1, c); L(ctx, [[-hr * 0.9, hy - hr * 0.4], [-hr * 1.6, hy + hr * 0.2]], c, 2); break;
    case 'scholar': RR(ctx, -hr * 0.85, hy - hr * 1.5, hr * 1.7, hr * 0.9, 2, c); RR(ctx, -hr * 1.05, hy - hr * 0.72, hr * 2.1, hr * 0.25, 1, c); break;
    case 'topknot': E(ctx, 0, hy - hr * 0.6, hr * 0.9, hr * 0.45, c); E(ctx, 0, hy - hr * 1.15, hr * 0.32, hr * 0.32, c); break;
    case 'hood': P(ctx, [[-hr * 1.1, hy + hr * 0.4], [-hr * 0.9, hy - hr * 1.1], [hr * 0.6, hy - hr * 1.2], [hr * 1.1, hy + hr * 0.3]], c); break;
    case 'crown': E(ctx, 0, hy - hr * 0.85, hr * 0.75, hr * 0.4, c); P(ctx, [[-hr * 0.7, hy - hr * 0.9], [-hr * 0.35, hy - hr * 1.6], [0, hy - hr * 1.0], [hr * 0.35, hy - hr * 1.6], [hr * 0.7, hy - hr * 0.9]], c); break;
    case 'jokduri': E(ctx, 0, hy - hr * 0.6, hr * 0.95, hr * 0.45, '#1d1a17'); P(ctx, [[-hr * 0.6, hy - hr * 0.9], [0, hy - hr * 1.7], [hr * 0.6, hy - hr * 0.9]], c); E(ctx, 0, hy - hr * 1.7, 2.4, 2.4, acc); break;
    case 'bald': break;
    case 'mask': RR(ctx, -hr * 0.95, hy + hr * 0.05, hr * 1.9, hr * 0.55, 2, c); E(ctx, 0, hy - hr * 0.7, hr, hr * 0.42, '#2a241f'); break;
    case 'long': P(ctx, [[-hr * 1.0, hy - hr * 0.5], [hr * 1.0, hy - hr * 0.5], [hr * 1.15, hy + hr * 1.6], [-hr * 1.15, hy + hr * 1.6]], c); E(ctx, 0, hy - hr * 0.55, hr * 1.02, hr * 0.6, c); break;
  }
}
function weapon(ctx, k, lunge, acc, front) {
  if (!front) {
    if (k === 'spear') { const l = lunge ? 14 : 0; L(ctx, [[-4 + l, -40], [30 + l, -14]], '#7a5230', 2.6); P(ctx, [[30 + l, -14], [40 + l, -8], [33 + l, -19]], '#cfd6de'); }
    if (k === 'halberd') { const l = lunge ? 14 : 0; L(ctx, [[-4 + l, -44], [30 + l, -14]], '#7a5230', 2.8); P(ctx, [[28 + l, -16], [42 + l, -6], [36 + l, -22], [44 + l, -24]], '#cfd6de'); }
    if (k === 'staff') { L(ctx, [[11, -48], [11, 0]], '#8a5a2b', 2.6); E(ctx, 11, -50, 4, 4, acc); }
    if (k === 'scythe') { L(ctx, [[12, -52], [12, 2]], '#4a3a2a', 2.6); P(ctx, [[12, -52], [-14, -48], [-20, -40], [6, -46]], '#cfd6de'); }
    if (k === 'flag') { L(ctx, [[-12, -60], [-12, 0]], '#7a5230', 2); P(ctx, [[-12, -60], [6, -56], [-12, -46]], acc); }
    return;
  }
  switch (k) {
    case 'bow': ctx.beginPath(); ctx.arc(12, -22, 13, -1.25, 1.25); ctx.lineWidth = 2.6; ctx.strokeStyle = OC; ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#8a5a2b'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12 + 13 * Math.cos(-1.25), -22 + 13 * Math.sin(-1.25)); ctx.lineTo(12 + 13 * Math.cos(1.25), -22 + 13 * Math.sin(1.25)); ctx.lineWidth = 0.8; ctx.strokeStyle = '#f4ead4'; ctx.stroke(); break;
    case 'sword': L(ctx, [[8, -22], [26, -38]], '#dfe5ea', 2.4); L(ctx, [[5, -19], [11, -25]], acc, 3); break;
    case 'broad': P(ctx, [[8, -22], [26, -44], [32, -40], [12, -18]], '#dfe5ea'); L(ctx, [[5, -19], [11, -25]], acc, 3); break;
    case 'fan': P(ctx, [[10, -24], [22, -36], [27, -26], [14, -20]], acc); break;
    case 'needle': for (let i = 0; i < 3; i++) L(ctx, [[10, -24 + i * 3], [20, -28 + i * 3]], '#e6ecf2', 1); break;
    case 'coin': E(ctx, 14, -22, 5, 5, '#e7c04a'); break;
    case 'gun': L(ctx, [[2, -22], [30, -26]], '#3a3330', 3.2); break;
    case 'knife': L(ctx, [[10, -20], [22, -26]], '#9aa3ad', 2.4); break;
    case 'shield': E(ctx, 12, -22, 7, 11, acc); E(ctx, 12, -22, 2.5, 2.5, '#d8b860'); break;
    case 'bell': E(ctx, 13, -20, 5, 6, acc); break;
  }
}
function drawHuman(ctx, lk, fr, lunge) {
  const hs = lk.head || 1.12, ph = fr / 4 * TAU, bob = Math.sin(ph) * 1.4, legA = Math.sin(ph) * 3;
  const robe = lk.robe, robe2 = lk.robe2 || sh(lk.robe, -0.35), skin = lk.skin || '#efc39a';
  if (lk.cape) P(ctx, [[-10, -30], [10, -30], [16, -2], [-16, -2]], lk.cape);
  RR(ctx, -7, -8 + Math.max(0, legA) * 0.3, 5, 9, 2, robe2); RR(ctx, 2, -8 + Math.max(0, -legA) * 0.3, 5, 9, 2, robe2);
  ctx.save(); ctx.translate(0, bob * 0.5);
  weapon(ctx, lk.wpn, lunge, lk.acc || '#b8372b', false);
  if (lk.armor) { P(ctx, [[-11, -31], [11, -31], [14, -6], [-14, -6]], robe); RR(ctx, -11, -28, 22, 10, 3, lk.armor); }
  else P(ctx, [[-9, -30], [9, -30], [13, -6], [-13, -6]], robe);
  RR(ctx, -10, -17, 20, 4, 1.5, robe2);
  if (lk.sash) P(ctx, [[-9, -30], [-2, -30], [10, -8], [4, -6]], lk.sash);
  E(ctx, -10, -22, 3.4, 6, lk.sleeve || robe, 0.3); E(ctx, 10, -22, 3.4, 6, lk.sleeve || robe, -0.3);
  const hr = 8.5 * hs, hy = -30 - hr * 0.86;
  if (lk.hat === 'long') headwear(ctx, 'long', hr, hy, lk.hair || '#1d1a17');
  E(ctx, 0, hy, hr, hr * 0.98, skin);
  if (lk.beard) P(ctx, [[-hr * 0.5, hy + hr * 0.5], [hr * 0.6, hy + hr * 0.5], [hr * 0.1, hy + hr * 1.5]], lk.beard);
  ctx.fillStyle = '#241a14'; const ey = hy + hr * 0.15, ex = hr * 0.36;
  ctx.fillRect(ex * 0.6, ey - 1, 1.6, 2.2); ctx.fillRect(ex * 1.5, ey - 1, 1.6, 2.2);
  if (lk.hat && lk.hat !== 'long') headwear(ctx, lk.hat, hr, hy, lk.hatC || '#1d1a17', lk.acc || '#b8372b');
  if (lk.hat === 'long' && lk.pin) E(ctx, -hr * 0.6, hy - hr * 0.7, 2.5, 2.5, lk.pin);
  weapon(ctx, lk.wpn, lunge, lk.acc || '#b8372b', true);
  ctx.restore();
}

// ---------- 四足獸 ----------
function drawQuad(ctx, lk, fr) {
  const ph = fr / 4 * TAU, b = Math.sin(ph) * 2, c = lk.robe, c2 = lk.robe2 || sh(c, 0.4), s = lk.len || 1;
  RR(ctx, -12 * s, -8 + b * 0.4, 4, 9, 2, sh(c, -0.1)); RR(ctx, 6 * s, -8 - b * 0.4, 4, 9, 2, sh(c, -0.1));
  if (lk.tails) for (let i = 0; i < lk.tails; i++) { const a = -0.9 + i / Math.max(1, lk.tails - 1) * 1.2; P(ctx, [[-14 * s, -16], [-14 * s - Math.cos(a) * 18, -16 - Math.sin(-a - 0.6) * 18 - 6], [-12 * s, -12]], i % 2 ? c2 : c); }
  else P(ctx, [[-16 * s, -16], [-24 * s, -26], [-18 * s, -14]], c);
  E(ctx, 0, -14, 16 * s, 8, c); E(ctx, 2, -10, 10 * s, 4, c2);
  if (lk.stripes) { ctx.strokeStyle = OC; ctx.lineWidth = 1.6; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 5 * s, -21); ctx.lineTo(i * 5 * s + 2, -15); ctx.stroke(); } }
  if (lk.spots) { ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 5 * s, -16 + (i % 2) * 3, 1.6, 0, TAU); ctx.fill(); } }
  const hx0 = 15 * s;
  E(ctx, hx0, -21, 7, 6, c); P(ctx, [[hx0 + 4, -21], [hx0 + 13, -18], [hx0 + 5, -16]], c);
  P(ctx, [[hx0 - 4, -25], [hx0 - 2, -33], [hx0 + 1, -26]], c);
  if (lk.antler) { L(ctx, [[hx0 - 2, -26], [hx0 - 6, -40], [hx0 - 12, -44]], '#8a6a3a', 1.8); L(ctx, [[hx0 - 5, -36], [hx0 + 2, -42]], '#8a6a3a', 1.6); }
  if (lk.horn) P(ctx, [[hx0 + 2, -26], [hx0 + 6, -36], [hx0 + 5, -25]], '#e8dcc0');
  if (lk.mane) E(ctx, hx0 - 6, -22, 6, 9, lk.mane);
  ctx.fillStyle = lk.eye || '#c8302c'; ctx.fillRect(hx0 + 2, -23, 2, 2);
}
function drawHorseRider(ctx, lk, fr, lunge) {
  drawQuad(ctx, { robe: lk.horse || '#7a5232', robe2: '#e8dcc0', len: 1.25, mane: '#2a1f18', eye: '#241a14' }, fr);
  ctx.save(); ctx.translate(-2, -14); ctx.scale(0.92, 0.92); drawHuman(ctx, { ...lk, noLegs: true }, 0, lunge); ctx.restore();
}

// ---------- 其他體型 ----------
function drawTurtle(ctx, lk, fr) {
  const b = Math.sin(fr / 4 * TAU) * 1.2;
  E(ctx, 15, -10 + b * 0.3, 6, 5, lk.skin || '#7aa07a'); RR(ctx, -14, -6, 6, 6, 2, lk.skin || '#7aa07a'); RR(ctx, 8, -6, 6, 6, 2, lk.skin || '#7aa07a');
  E(ctx, 0, -12, 17, 11, lk.robe); ctx.strokeStyle = OC; ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 8, -21); ctx.lineTo(i * 9, -4); ctx.stroke(); }
}
function drawSeahorse(ctx, lk, fr) {
  const b = Math.sin(fr / 4 * TAU) * 2;
  ctx.save(); ctx.translate(0, b);
  P(ctx, [[-4, -4], [-10, -14], [-6, -30], [2, -40], [8, -32], [4, -22], [6, -10]], lk.robe);
  E(ctx, 6, -40, 7, 5, lk.robe); P(ctx, [[10, -40], [20, -38], [11, -36]], lk.robe);
  P(ctx, [[-6, -28], [-14, -24], [-8, -20]], lk.robe2 || '#bfe3e8');
  ctx.fillStyle = '#241a14'; ctx.fillRect(7, -42, 2, 2); ctx.restore();
}
function drawGolem(ctx, lk, fr) {
  const b = Math.sin(fr / 4 * TAU) * 1.5, c = lk.robe;
  RR(ctx, -14, -12 + Math.max(0, b), 10, 12, 3, sh(c, -0.1)); RR(ctx, 4, -12 + Math.max(0, -b), 10, 12, 3, sh(c, -0.1));
  P(ctx, [[-20, -48], [20, -50], [24, -12], [-22, -10]], c);
  E(ctx, -24, -32, 7, 12, c); E(ctx, 24, -32, 7, 12, c);
  E(ctx, 0, -56, 11, 9, sh(c, 0.08));
  ctx.fillStyle = lk.eye || '#ffb050'; ctx.fillRect(-5, -58, 3, 2.4); ctx.fillRect(3, -58, 3, 2.4);
  if (lk.moss) { ctx.fillStyle = 'rgba(80,120,60,.6)'; ctx.beginPath(); ctx.ellipse(-8, -46, 8, 3, 0, 0, TAU); ctx.fill(); }
}
function drawDragon(ctx, lk, fr) {
  const t = fr / 4 * TAU, c = lk.robe, c2 = lk.robe2 || sh(c, 0.35);
  const pts = []; for (let i = 0; i <= 10; i++) pts.push([-30 + i * 6, -26 - Math.sin(t + i * 0.7) * 7 - i * 1.5]);
  ctx.lineCap = 'round';
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.strokeStyle = OC; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = c2; ctx.lineWidth = 4; ctx.stroke();
  const [hx0, hy0] = pts[10];
  E(ctx, hx0 + 4, hy0, 10, 7, c); P(ctx, [[hx0 + 10, hy0 - 2], [hx0 + 22, hy0 + 1], [hx0 + 11, hy0 + 4]], c);
  L(ctx, [[hx0, hy0 - 5], [hx0 - 8, hy0 - 16]], '#e8dcc0', 1.8); L(ctx, [[hx0 + 3, hy0 - 6], [hx0 + 1, hy0 - 18]], '#e8dcc0', 1.8);
  L(ctx, [[hx0 + 12, hy0 + 2], [hx0 + 22, hy0 + 10]], c2, 1);
  ctx.fillStyle = lk.eye || '#ffd36a'; ctx.fillRect(hx0 + 5, hy0 - 3, 2.4, 2.4);
}
function drawCart(ctx, lk, fr) {
  const t = fr / 4 * TAU;
  for (const wx of [-16, 16]) { E(ctx, wx, -8, 9, 9, '#5a3a22'); ctx.save(); ctx.translate(wx, -8); ctx.rotate(t); ctx.strokeStyle = OC; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.moveTo(0, -7); ctx.lineTo(0, 7); ctx.stroke(); ctx.restore(); }
  RR(ctx, -28, -26, 56, 14, 3, lk.robe2 || '#8a5a32');
  if (lk.shell) { E(ctx, 0, -32, 28, 14, lk.robe); ctx.strokeStyle = OC; ctx.lineWidth = 1.2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 10, -45); ctx.lineTo(i * 11, -20); ctx.stroke(); } E(ctx, 30, -30, 7, 6, '#8a7a5a'); P(ctx, [[34, -32], [42, -30], [35, -27]], '#c8392a'); }
  else { RR(ctx, -24, -46, 48, 22, 4, lk.robe); for (let i = 0; i < 5; i++) L(ctx, [[-18 + i * 9, -46], [-18 + i * 9, -52]], '#c9c2b8', 2); E(ctx, 0, -54, 6, 6, lk.acc || '#9bb8ff'); }
}
function drawDeity(ctx, lk, fr, lunge) {
  ctx.save(); ctx.scale(1.35, 1.35); drawHuman(ctx, { ...lk, armor: lk.armor || sh(lk.robe, 0.2), head: 1.05 }, fr, lunge); ctx.restore();
}
function drawMoth(ctx, lk, fr) {
  const f = Math.sin(fr / 4 * TAU), c = lk.robe;
  ctx.save(); ctx.translate(0, -30 + f * 3);
  P(ctx, [[0, 0], [-22, -14 - f * 6], [-18, 6]], c); P(ctx, [[0, 0], [22, -14 - f * 6], [18, 6]], c);
  E(ctx, 0, 0, 4, 9, sh(c, -0.2)); ctx.fillStyle = 'rgba(255,240,200,.6)'; ctx.beginPath(); ctx.arc(-12, -4, 3, 0, TAU); ctx.arc(12, -4, 3, 0, TAU); ctx.fill(); ctx.restore();
}
function drawSnake(ctx, lk, fr) {
  const t = fr / 4 * TAU, c = lk.robe, pts = [];
  for (let i = 0; i <= 8; i++) pts.push([-22 + i * 5, -6 - Math.sin(t + i * 0.9) * 4]);
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.lineCap = 'round'; ctx.strokeStyle = OC; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 6.5; ctx.stroke();
  const [x, y] = pts[8]; E(ctx, x + 3, y - 4, 6, 5, c); ctx.fillStyle = '#ffd36a'; ctx.fillRect(x + 4, y - 6, 2, 2);
}
function drawGhost(ctx, lk, fr) {
  const f = Math.sin(fr / 4 * TAU) * 3;
  ctx.save(); ctx.translate(0, f - 6); ctx.globalAlpha = 0.9;
  P(ctx, [[-12, -10], [-14, -36], [0, -48], [14, -36], [12, -10], [6, -4], [0, -10], [-6, -4]], lk.robe);
  ctx.fillStyle = '#17110c'; ctx.fillRect(-6, -34, 3, 4); ctx.fillRect(3, -34, 3, 4); ctx.restore();
}
function drawBird(ctx, lk, fr) {
  const f = Math.sin(fr / 4 * TAU), c = lk.robe;
  ctx.save(); ctx.translate(0, -34 + f * 2);
  E(ctx, 0, 0, 11, 7, c); P(ctx, [[-2, -2], [-20, -14 - f * 8], [-8, 4]], sh(c, -0.1)); P(ctx, [[2, -2], [16, -16 - f * 8], [8, 4]], sh(c, -0.05));
  E(ctx, 11, -5, 5, 5, c); P(ctx, [[15, -6], [22, -4], [15, -2]], '#e7b24a'); P(ctx, [[-10, 0], [-20, 4], [-10, 4]], c);
  ctx.restore();
}
const BODY = { human: drawHuman, quad: drawQuad, rider: drawHorseRider, turtle: drawTurtle, seahorse: drawSeahorse, golem: drawGolem, dragon: drawDragon, cart: drawCart, deity: drawDeity, moth: drawMoth, snake: drawSnake, ghost: drawGhost, bird: drawBird };
const BOX = { human: [130, 150, 65, 138], rider: [170, 170, 85, 150], quad: [150, 120, 75, 104], turtle: [110, 80, 55, 66], seahorse: [100, 110, 50, 92], golem: [150, 150, 75, 132], dragon: [180, 150, 90, 120], cart: [170, 140, 85, 122], deity: [190, 210, 95, 190], moth: [110, 110, 55, 96], snake: [110, 70, 55, 58], ghost: [100, 110, 50, 96], bird: [110, 110, 55, 96] };

// ---------- sprite cache ----------
const CACHE = new Map();
export function sprite(lk, fr, lunge) {
  const key = lk.key + '|' + fr + (lunge ? 'L' : '');
  let c = CACHE.get(key); if (c) return c;
  const [w, h, ox, oy] = BOX[lk.body] || BOX.human, sc = (lk.scale || 1);
  c = document.createElement('canvas'); c.width = Math.ceil(w * sc * RES); c.height = Math.ceil(h * sc * RES);
  const x = c.getContext('2d'); x.scale(RES * sc, RES * sc); x.translate(ox, oy);
  (BODY[lk.body] || drawHuman)(x, lk, fr, lunge);
  c.ox = ox * sc; c.oy = oy * sc; c.dw = w * sc; c.dh = h * sc;
  CACHE.set(key, c); if (CACHE.size > 900) CACHE.delete(CACHE.keys().next().value);
  return c;
}
export function drawSprite(ctx, lk, x, y, face, fr, o = {}) {
  const c = sprite(lk, fr, o.lunge);
  ctx.save(); ctx.translate(x, y); if (face < 0) ctx.scale(-1, 1);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(c, -c.ox, -c.oy, c.dw, c.dh);
  if (o.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, o.flash * 6) * 0.7; ctx.drawImage(c, -c.ox, -c.oy, c.dw, c.dh); }
  ctx.restore();
}
const FIG_H = { human: 62, rider: 84, quad: 46, turtle: 26, seahorse: 50, golem: 66, dragon: 64, cart: 58, deity: 86, moth: 50, snake: 18, ghost: 54, bird: 48 };
export function spriteHeight(lk) { return (FIG_H[lk.body] || 62) * (lk.scale || 1); }

// ---------- 傭兵外觀（原創造型，按兵種特徵設計） ----------
const J = { robe: '#e9e2cf' };
export const MERC_LOOK = {
  guU00: { body: 'human', robe: '#b99b6b', robe2: '#6e4b2e', hat: 'band', hatC: '#d8cbb0', wpn: 'none', pack: 1 },
  guU02: { body: 'human', robe: '#4c8a4a', robe2: '#e1d2a8', hat: 'band', hatC: '#b8372b', wpn: 'bow' },
  guU94: { body: 'human', robe: '#dfe8e6', robe2: '#5a7a8a', hat: 'scholar', hatC: '#2c3a44', wpn: 'needle' },
  guU86: { body: 'human', robe: '#9a3b2e', robe2: '#3a2a22', hat: 'topknot', wpn: 'broad', acc: '#d8a73a' },
  guU05: { body: 'rider', robe: '#3d63a8', robe2: '#c9a24a', hat: 'helmet', hatC: '#2b2b33', wpn: 'bow', horse: '#7a5232' },
  guU03: { body: 'human', robe: '#9a8f7e', sash: '#7a2a1f', hat: 'bald', wpn: 'staff', acc: '#e8c060' },
  guU08: { body: 'human', robe: '#eef0f0', robe2: '#3a4a5a', hat: 'gat', wpn: 'fan', acc: '#3d7aa8' },
  guU01: { body: 'human', robe: '#3d63a8', armor: '#6a6f78', robe2: '#2b2b33', hat: 'helmet', hatC: '#2b2b33', wpn: 'spear' },
  guU30: { body: 'human', robe: '#a8302a', armor: '#c9a24a', robe2: '#2b2b33', hat: 'general', hatC: '#2b2b33', acc: '#b8372b', wpn: 'bow', beard: '#1d1a17', cape: '#7a1e1a' },
  guU95: { body: 'human', robe: '#e8eef0', robe2: '#2e6f8e', hat: 'scholar', hatC: '#2e6f8e', wpn: 'needle', beard: '#3a3330', sash: '#2e6f8e' },
  guU87: { body: 'human', robe: '#7a1e1a', armor: '#8a8f98', hat: 'general', hatC: '#3a3a44', wpn: 'broad', acc: '#e0b040', beard: '#1d1a17' },
  guU32: { body: 'rider', robe: '#1f3f78', armor: '#c9a24a', hat: 'general', hatC: '#2b2b33', wpn: 'bow', horse: '#e9e2cf', acc: '#3d7aa8' },
  guU35: { body: 'human', robe: '#6a5a4a', sash: '#c9302c', hat: 'bald', wpn: 'staff', acc: '#9bb8ff', beard: '#e8e2d8' },
  guU36: { body: 'human', robe: '#1d2a3a', robe2: '#e8dcc0', hat: 'gat', wpn: 'fan', acc: '#d8a73a', beard: '#1d1a17' },
  guU33: { body: 'human', robe: '#2e5f3e', armor: '#9a9fa8', hat: 'general', hatC: '#2b2b33', wpn: 'halberd', acc: '#ff8a3d' },
  guU102: { body: 'cart', robe: '#5f7f5a', robe2: '#7a5232', shell: 1, scale: 1.05 },
  guU103: { body: 'cart', robe: '#5a5f78', robe2: '#5a3a22', acc: '#b8c8ff', scale: 1.05 },
  guT1: { body: 'human', robe: '#4a2a5a', armor: '#c9a24a', hat: 'general', hatC: '#2b2b33', wpn: 'shield', acc: '#7a1e1a', cape: '#2a1a3a', beard: '#1d1a17' },
  guT2: { body: 'rider', robe: '#e9e2cf', armor: '#7a1e1a', hat: 'general', hatC: '#7a1e1a', wpn: 'bow', horse: '#2a2420', acc: '#d8a73a' },
  guT19: { body: 'human', robe: '#e6dccb', sash: '#2e4f7e', hat: 'bald', wpn: 'staff', acc: '#c8d8ff', beard: '#f4f0e8' },
  guT29: { body: 'human', robe: '#e7b6c8', robe2: '#7a2a5a', hat: 'long', hair: '#1d1a17', pin: '#d8a73a', wpn: 'fan', acc: '#c8306a', skin: '#f6d6b6' },
  guT33: { body: 'human', robe: '#2a4a7a', armor: '#d8b860', hat: 'general', hatC: '#d8b860', wpn: 'halberd', acc: '#c8392a', cape: '#7a1e1a', beard: '#1d1a17' },
  guM30: { body: 'golem', robe: '#8f8a80', moss: 1, eye: '#ffc860' },
  guM43: { body: 'seahorse', robe: '#4a9ab0', robe2: '#cfeef0' },
  guM33: { body: 'quad', robe: '#f2ede2', robe2: '#ffffff', stripes: 1, len: 1.15, eye: '#3a8a5a' },
  guM13: { body: 'quad', robe: '#8a6a4a', robe2: '#e8dcc0', antler: 1, horn: 1, len: 1.1 },
  guM12: { body: 'quad', robe: '#f0c070', robe2: '#ffffff', tails: 9, len: 0.95, eye: '#c8306a' },
  guM24: { body: 'quad', robe: '#b07a4a', robe2: '#f4ead4', antler: 1, spots: 1, len: 1.05 },
  guM06: { body: 'human', robe: '#5a5048', robe2: '#7a2e2e', hat: 'mask', hatC: '#7a2e2e', wpn: 'knife', acc: '#9aa3ad' },
  guM34: { body: 'turtle', robe: '#5a7a5a', skin: '#8ab08a' },
  guM18: { body: 'human', robe: '#6a5a3a', robe2: '#3a2a22', hat: 'mask', hatC: '#4a6a3a', wpn: 'bow' },
  guM102: { body: 'ghost', robe: '#6a7a5a' },
  guE33: { body: 'golem', robe: '#a08a6a', eye: '#ff7040', scale: 1.15 },
  guE35: { body: 'human', robe: '#2a2a33', robe2: '#5a1e1e', hat: 'hood', hatC: '#1d1a20', wpn: 'scythe', skin: '#c8c0b8' },
  guE34: { body: 'dragon', robe: '#e8f0f4', robe2: '#9ad0e8', eye: '#3a8ab0' },
  guD58: { body: 'quad', robe: '#4a3a5a', robe2: '#a06ac8', horn: 1, len: 1.25, eye: '#ff5050', scale: 1.1 },
  guT62: { body: 'quad', robe: '#3a3a6a', robe2: '#b8c8ff', horn: 1, len: 1.3, eye: '#c8f0ff', scale: 1.2 },
  guT122: { body: 'dragon', robe: '#3a4a8a', robe2: '#c8d8ff', eye: '#ffe060', scale: 1.15 },
  guT40: { body: 'cart', robe: '#3f6f4a', robe2: '#6a4222', shell: 1, scale: 1.2 },
  guT46: { body: 'cart', robe: '#3a3f6a', robe2: '#4a2a1a', acc: '#e0e8ff', scale: 1.2 },
  guT54: { body: 'rider', robe: '#f4f0e8', armor: '#c9302c', hat: 'general', hatC: '#c9302c', wpn: 'bow', horse: '#1d1a17', acc: '#ffd36a', cape: '#c9302c' },
  guT58: { body: 'human', robe: '#f4f0e8', sash: '#3a5aa8', hat: 'bald', wpn: 'staff', acc: '#e0e8ff', beard: '#ffffff', cape: '#3a5aa8' },
  guV01: { body: 'human', robe: '#2a1a3a', armor: '#e0c060', hat: 'general', hatC: '#e0c060', wpn: 'shield', acc: '#c8392a', cape: '#5a1e5a', beard: '#1d1a17' },
  guT80: { body: 'deity', robe: '#e9e2cf', armor: '#d8b860', hat: 'crown', hatC: '#d8b860', wpn: 'bow', acc: '#ffd36a', cape: '#2a4a8a' },
  guT114: { body: 'deity', robe: '#2e3a4a', armor: '#9a9fa8', hat: 'gat', hatC: '#1d1a17', wpn: 'gun', acc: '#ff8a3d', cape: '#5a3a22' },
  guV05: { body: 'deity', robe: '#e8f0e8', robe2: '#3a7a6a', hat: 'gat', hatC: '#1d1a17', wpn: 'fan', acc: '#62f0c8', cape: '#3a7a6a' },
  guT86: { body: 'deity', robe: '#3a3a7a', armor: '#d8a73a', hat: 'crown', hatC: '#d8a73a', wpn: 'staff', acc: '#c8d8ff', skin: '#7a9ac8', halo: '#c8d8ff' },
  guV29: { body: 'deity', robe: '#2a2a5a', armor: '#ffd36a', hat: 'crown', hatC: '#ffd36a', wpn: 'staff', acc: '#ffffff', skin: '#8ab0e0', halo: '#e0e8ff', scale: 1.1 },
  guC00: { body: 'human', robe: '#e9e2cf', robe2: '#6e4b2e', hat: 'gat', wpn: 'coin', acc: '#b8372b' },
  guC01: { body: 'human', robe: '#f2c8d0', robe2: '#7a2a3a', hat: 'jokduri', hatC: '#c8306a', acc: '#d8a73a', wpn: 'coin', skin: '#f6d6b6' },
  guC02: { body: 'human', robe: '#6a7a4a', robe2: '#4a3a22', hat: 'gat', hatC: '#3a2a1a', wpn: 'bow', cape: '#5a4a2a' },
  guC03: { body: 'human', robe: '#c8306a', robe2: '#f2d8a0', hat: 'jokduri', hatC: '#d8a73a', acc: '#ffd36a', wpn: 'fan', skin: '#f6d6b6' },
  guB10: { body: 'human', robe: '#3a5a3a', armor: '#c9a24a', hat: 'gat', hatC: '#1d1a17', wpn: 'bow', cape: '#2a3a2a', acc: '#d8a73a' },
  guB11: { body: 'human', robe: '#2a2a3a', robe2: '#c8306a', hat: 'jokduri', hatC: '#1d1a17', acc: '#ff8a3d', wpn: 'gun', skin: '#f6d6b6', cape: '#7a1e3a' },
};
export function mercLook(id) {
  const lk = MERC_LOOK[id] || { body: 'human', robe: '#8a8f98', hat: 'topknot', wpn: 'sword' };
  if (!lk.key) lk.key = 'm' + id;
  return lk;
}

// ---------- 怪物外觀：由名推斷體型（原創畫法） ----------
const MON_RULES = [
  [/鹿/, { body: 'quad', antler: 1, spots: 1 }], [/虎|豹|貓/, { body: 'quad', stripes: 1, len: 1.15 }], [/狼|犬|狗|狐/, { body: 'quad' }],
  [/熊/, { body: 'quad', len: 1.2, scale: 1.2 }], [/豬|牛|犀|象/, { body: 'quad', horn: 1, len: 1.2, scale: 1.15 }], [/馬/, { body: 'quad', mane: '#2a1f18', len: 1.25 }],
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
  if (lk.body === 'human') Object.assign(lk, { hat: ['mask', 'topknot', 'hood', 'band'][Math.floor(h * 97) % 4], hatC: sh(col, -0.3), wpn: ['knife', 'sword', 'spear', 'bow'][Math.floor(h * 31) % 4], acc: '#9aa3ad', robe: col, robe2: '#7a2e2e' });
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
  plain: { paper: '#dccfb2', ink: '23,17,12', flower: '176,40,28', mount: [0.07, 0.11, 0.16] },
  forest: { paper: '#cfd2b0', ink: '20,30,18', flower: '200,120,40', mount: [0.09, 0.14, 0.2], tree: 1 },
  snow: { paper: '#ebe9e4', ink: '40,50,60', flower: '90,120,160', mount: [0.05, 0.08, 0.12] },
  desert: { paper: '#e4c99a', ink: '70,40,20', flower: '180,80,30', mount: [0.06, 0.1, 0.14] },
  cave: { paper: '#a89a86', ink: '15,10,8', flower: '120,80,160', mount: [0.15, 0.2, 0.26] },
  sea: { paper: '#cfdcd6', ink: '20,40,50', flower: '60,120,140', mount: [0.06, 0.09, 0.13] },
};
export function inkTheme(name) {
  const n = name || '';
  let t = 'plain';
  if (/雪|冰|寒|白頭/.test(n)) t = 'snow'; else if (/沙|漠|荒/.test(n)) t = 'desert'; else if (/洞|窟|墓|陵|地下|塔/.test(n)) t = 'cave'; else if (/海|島|港|湖|江/.test(n)) t = 'sea'; else if (/林|森|山|谷/.test(n)) t = 'forest';
  const th = THEMES[t]; if (!th.tex) th.tex = paperTex(th.paper, 7 + t.length);
  return th;
}
export function drawInkGround(ctx, th, cx, cy, W, H, t) {
  ctx.fillStyle = ctx.createPattern(th.tex, 'repeat'); ctx.save(); ctx.translate(-((cx % 256) + 256) % 256, -((cy % 256) + 256) % 256); ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
  for (let Lr = 0; Lr < 3; Lr++) {
    ctx.fillStyle = `rgba(${th.ink},${th.mount[Lr]})`; ctx.beginPath(); ctx.moveTo(0, 0); const o = -cx * (0.05 + Lr * 0.05);
    for (let x = -40; x <= W + 40; x += 16) { const y = 50 + Lr * 38 + Math.sin((x + o) * 0.011 + Lr * 2) * 34 + Math.sin((x + o) * 0.033 + Lr) * 12; ctx.lineTo(x, y); }
    ctx.lineTo(W, 0); ctx.fill();
  }
  const g = 70;
  for (let gy = Math.floor(cy / g) - 1; gy <= Math.floor((cy + H) / g) + 1; gy++) for (let gx = Math.floor(cx / g) - 1; gx <= Math.floor((cx + W) / g) + 1; gx++) {
    const h = hash(gx, gy); if (h > 0.42) continue;
    const r = hash(gy * 3, gx * 7), x = gx * g + hash(gx, gy * 5) * g - cx, y = gy * g + hash(gx * 5, gy) * g - cy;
    decor(ctx, th, x, y, r);
  }
  const lg = ctx.createRadialGradient(W / 2, H / 2 + 20, 30, W / 2, H / 2 + 20, Math.max(W, H) * 0.55);
  lg.addColorStop(0, 'rgba(255,190,110,.18)'); lg.addColorStop(1, 'rgba(255,190,110,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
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
export function inkPortrait(id, size = 64) {
  const k = id + size; if (PORT.has(k)) return PORT.get(k);
  const lk = mercLook(id), c = document.createElement('canvas'); c.width = c.height = size * 2;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size, size * 0.8, 4, size, size, size * 1.4); g.addColorStop(0, '#f4ead4'); g.addColorStop(1, '#cdbf9e'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  const s = sprite(lk, 0, false), fh = spriteHeight(lk);
  // 取上半身：由頭頂到身高 62%
  const top = s.oy - fh - 6, crop = fh * 0.62 + 6, sc = c.height / crop;
  const sx = s.ox - crop / 2;
  x.drawImage(s, sx * (s.width / s.dw), top * (s.height / s.dh), crop * (s.width / s.dw), crop * (s.height / s.dh), 0, 0, c.width, c.height);
  const url = c.toDataURL(); PORT.set(k, url); return url;
}
