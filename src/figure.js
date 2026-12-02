// 角色繪畫 v2：韓服層次、臉部、甲冑、兵器、行路動作（全部原創造型）
// 座標：腳底 y=0，向上負數；面向右邊。
const TAU = Math.PI * 2;
const OC = '#312820';

// ---------- 顏色 ----------
function hx(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
export function mixH(c, d, t) { const a = hx(c), b = hx(d); return '#' + [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0')).join(''); }
export const sh = (c, t) => t > 0 ? mixH(c, '#ffffff', t) : mixH(c, '#000000', -t);

const PIGMENTS = new Map();
function inkPigment(col) {
  if (PIGMENTS.has(col)) return PIGMENTS.get(col);
  const [r, g, b] = hx(col);
  const luma = Math.round(r * 0.24 + g * 0.64 + b * 0.12);
  const value = (v) => Math.min(255, Math.max(0, v)).toString(16).padStart(2, '0');
  const grey = '#' + value(luma + 10) + value(luma + 3) + value(luma - 6);
  const vermilion = r > 1.35 * g && r > 1.27 * b;
  const ink = mixH(grey, col, vermilion ? 0.62 : 0.26);
  PIGMENTS.set(col, ink);
  return ink;
}

// ---------- 上色：洗墨、乾筆、墨線 ----------
function paint(ctx, path, col, o = {}) {
  const ink = inkPigment(col);
  ctx.beginPath(); path();
  const bb = o.bb;
  if (bb) {
    const g = ctx.createLinearGradient(bb[0], bb[1], bb[0] + bb[2] * 0.8, bb[1] + bb[3]);
    g.addColorStop(0, mixH(ink, '#f1dfbd', 0.28));
    g.addColorStop(0.46, ink);
    g.addColorStop(0.72, mixH(ink, '#362d25', 0.14));
    g.addColorStop(1, mixH(ink, '#1b1713', 0.36));
    ctx.fillStyle = g;
  } else ctx.fillStyle = ink;
  ctx.fill();
  if (bb && !o.flat) {
    ctx.save(); ctx.clip();
    const rim = ctx.createLinearGradient(bb[0], bb[1], bb[0] + Math.max(2, bb[2] * 0.46), bb[1] + bb[3] * 0.25);
    rim.addColorStop(0, 'rgba(243,229,198,.31)'); rim.addColorStop(1, 'rgba(243,229,198,0)');
    ctx.fillStyle = rim; ctx.fillRect(bb[0] - 2, bb[1] - 2, bb[2] + 4, bb[3] + 4);
    if (bb[2] >= 9 && bb[3] >= 9) {
      const [left, top, width, height] = bb;
      ctx.strokeStyle = 'rgba(43,34,26,.16)';
      for (let i = 0; i < 6; i++) {
        const y = top + height * (i + 1) / 7;
        const x = left + width * (0.20 + 0.13 * Math.sin(i * 4.19));
        ctx.lineWidth = 0.35 + (i % 3) * 0.28;
        ctx.beginPath();
        ctx.moveTo(x, y - 2);
        ctx.quadraticCurveTo(x + width * 0.26, y + 1, x + width * 0.56, y + height * 0.20);
        ctx.stroke();
      }
      ctx.beginPath(); path();
    }
    ctx.restore();
  }
  if (o.noLine) return;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = o.lc || mixH(ink, OC, 0.48);
  ctx.lineWidth = (o.lw || 1.3) * 0.73;
  ctx.stroke();
}
function bbOf(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1 - x0 || 1, y1 - y0 || 1]; }
const poly = (ctx, pts, col, o = {}) => paint(ctx, () => { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }, col, { bb: bbOf(pts), ...o });
const ell = (ctx, x, y, rx, ry, col, o = {}, rot = 0) => paint(ctx, () => ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, TAU), col, { bb: [x - rx, y - ry, rx * 2, ry * 2], ...o });
const rr = (ctx, x, y, w, h, r, col, o = {}) => paint(ctx, () => ctx.roundRect(x, y, w, h, r), col, { bb: [x, y, w, h], ...o });
// 平滑曲線形（用 quadratic 連接中點）
function blob(ctx, pts, col, o = {}) {
  paint(ctx, () => {
    const n = pts.length; const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mid(pts[n - 1], pts[0]); ctx.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], mm = mid(p, q); ctx.quadraticCurveTo(p[0], p[1], mm[0], mm[1]); }
    ctx.closePath();
  }, col, { bb: bbOf(pts), ...o });
}
function line(ctx, pts, col, w, o = {}) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (!o.noLine) { ctx.strokeStyle = OC; ctx.lineWidth = w + 1.2; ctx.stroke(); }
  ctx.strokeStyle = inkPigment(col); ctx.lineWidth = w; ctx.stroke();
}
function stroke(ctx, pts, col, w, curve) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  if (curve && pts.length === 3) ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
  else for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
}

// ---------- 頭部 ----------
const HAIR = '#1b1713';
function head(ctx, lk, hx0, hy) {
  const R = 10.2, skin = lk.skin || '#f1c9a0', hair = lk.hair || HAIR, fem = lk.fem, hat = lk.hat;
  // 後髮
  if (hat !== 'bald' && hat !== 'hood') {
    if (fem) { ell(ctx, hx0 - 3, hy + 1, R + 1.2, R + 1.5, hair, { lw: 1.2 }); ell(ctx, hx0 - 10, hy + 4, 5, 4.5, hair, { lw: 1.2 }); stroke(ctx, [[hx0 - 13, hy + 2], [hx0 - 6, hy + 5]], lk.pin || '#d8a73a', 2); }
    else if (lk.longHair) { poly(ctx, [[hx0 - 9, hy - 6], [hx0 + 2, hy - 9], [hx0 - 2, hy + 18], [hx0 - 12, hy + 16]], hair, { lw: 1.1 }); }
    else ell(ctx, hx0 - 2.5, hy, R + 0.4, R + 0.3, hair, { lw: 1.2 });
  }
  // 耳 + 面
  blob(ctx, [[hx0 - 8, hy - 6], [hx0 + 2, hy - 11], [hx0 + 9.5, hy - 6], [hx0 + 10, hy + 3], [hx0 + 6, hy + 9.5], [hx0 - 1, hy + 10], [hx0 - 8, hy + 4]], skin, { lw: 1.2 });
  ell(ctx, hx0 - 4.5, hy + 1, 2, 2.8, sh(skin, -0.08), { lw: 0.9 });
  // 前髮
  if (hat !== 'bald') {
    if (fem) paint(ctx, () => { ctx.moveTo(hx0 - 9, hy + 2); ctx.quadraticCurveTo(hx0 - 9, hy - 12, hx0 + 2, hy - 11.5); ctx.quadraticCurveTo(hx0 + 10, hy - 10, hx0 + 10, hy - 3); ctx.quadraticCurveTo(hx0 + 5, hy - 8, hx0 + 1, hy - 7); ctx.quadraticCurveTo(hx0 - 3, hy - 6, hx0 - 5, hy + 2); ctx.closePath(); }, hair, { bb: [hx0 - 9, hy - 12, 19, 14], lw: 1.1 });
    else if (hat !== 'hood') paint(ctx, () => { ctx.moveTo(hx0 - 9, hy); ctx.quadraticCurveTo(hx0 - 8, hy - 12, hx0 + 3, hy - 11); ctx.quadraticCurveTo(hx0 + 10, hy - 9, hx0 + 10, hy - 4); ctx.lineTo(hx0 + 4, hy - 6); ctx.lineTo(hx0 - 2, hy - 5); ctx.quadraticCurveTo(hx0 - 4, hy - 1, hx0 - 6, hy + 1); ctx.closePath(); }, hair, { bb: [hx0 - 9, hy - 12, 19, 13], lw: 1.1 });
  } else { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(hx0 - 1, hy - 7, 4, 2, -0.4, 0, TAU); ctx.fill(); }
  // 眼眉
  const ey = hy - 0.5, ex1 = hx0 + 2.6, ex2 = hx0 + 7.6, ex = lk.expr || 'calm';
  for (const [x, s] of [[ex1, 1], [ex2, 0.8]]) {
    ctx.fillStyle = '#fbf6ea'; ctx.beginPath(); ctx.ellipse(x, ey, 1.9 * s, 1.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = lk.eye || '#2a1c14'; ctx.beginPath(); ctx.ellipse(x + 0.4, ey + 0.1, 1.15 * s, 1.35, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 0.6, ey - 0.9, 0.7, 0.7);
    ctx.strokeStyle = OC; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(x - 2 * s, ey - 0.6); ctx.quadraticCurveTo(x, ey - 2, x + 2 * s, ey - 0.8); ctx.stroke();
  }
  ctx.strokeStyle = hair; ctx.lineWidth = fem ? 0.9 : 1.5; ctx.lineCap = 'round';
  const tilt = ex === 'fierce' || ex === 'stern' ? 1.4 : ex === 'kind' ? -0.6 : 0;
  stroke(ctx, [[ex1 - 2, ey - 3.6 - tilt * 0.4], [ex1 + 2, ey - 3.4 + tilt]], hair, fem ? 0.9 : 1.5);
  stroke(ctx, [[ex2 - 1.5, ey - 3.2 + tilt], [ex2 + 1.6, ey - 3.6 - tilt * 0.3]], hair, fem ? 0.9 : 1.4);
  // 鼻、口
  stroke(ctx, [[hx0 + 9.6, hy + 1.5], [hx0 + 10.4, hy + 3.2], [hx0 + 9.2, hy + 3.6]], sh(skin, -0.35), 0.8);
  if (ex === 'fierce') { ctx.fillStyle = '#5a1a14'; ctx.beginPath(); ctx.ellipse(hx0 + 6.5, hy + 6.5, 2.6, 1.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(hx0 + 4.6, hy + 5.4, 1, 1.3); ctx.fillRect(hx0 + 7.6, hy + 5.4, 1, 1.3); }
  else stroke(ctx, [[hx0 + 5, hy + 6], [hx0 + 6.8, hy + 6.6], [hx0 + 8.2, hy + 6.1]], ex === 'kind' || fem ? '#a8483a' : sh(skin, -0.45), 0.9, true);
  if (fem || lk.blush) { ctx.fillStyle = 'rgba(230,110,110,.32)'; ctx.beginPath(); ctx.ellipse(hx0 + 3, hy + 4, 2.3, 1.2, 0, 0, TAU); ctx.ellipse(hx0 + 9, hy + 4, 1.4, 1, 0, 0, TAU); ctx.fill(); }
  if (lk.third) { ctx.fillStyle = '#c8302c'; ctx.beginPath(); ctx.ellipse(hx0 + 4.5, hy - 5, 0.9, 1.6, 0, 0, TAU); ctx.fill(); }
  if (lk.braid) {
    const points = [[hx0 - 6, hy + 2], [hx0 - 10, hy + 9], [hx0 - 10, hy + 16], [hx0 - 6, hy + 20]];
    line(ctx, points, hair, 3.8);
    for (let i = 0; i < 3; i++) stroke(ctx, [[hx0 - 12 + i, hy + 8 + i * 3], [hx0 - 8 + i, hy + 7 + i * 3]], sh(hair, 0.25), 0.85);
    ell(ctx, hx0 - 7, hy + 18, 2, 1.4, lk.acc || '#b8372b', { lw: 0.6 });
  }
  // 鬚
  if (lk.beard) {
    const bc = lk.beard;
    stroke(ctx, [[hx0 + 3.5, hy + 5], [hx0 + 6.5, hy + 4.3], [hx0 + 9.8, hy + 5.4]], bc, 1.3, true);
    if (lk.fullBeard) blob(ctx, [[hx0 - 6, hy + 1], [hx0 - 1, hy + 5], [hx0 + 4, hy + 7], [hx0 + 9, hy + 6], [hx0 + 6, hy + 15], [hx0 - 2, hy + 13]], bc, { lw: 0.8 });
    if (lk.longBeard) poly(ctx, [[hx0 + 3, hy + 7], [hx0 + 9, hy + 7], [hx0 + 5, hy + 18]], bc, { lw: 0.9 });
    else poly(ctx, [[hx0 + 4.5, hy + 7.5], [hx0 + 8, hy + 7.5], [hx0 + 6, hy + 11]], bc, { lw: 0.8 });
  }
  hatDraw(ctx, lk, hx0, hy, R);
  if (lk.looseHair) {
    poly(ctx, [[hx0 - 10, hy - 7], [hx0 - 13, hy - 10], [hx0 - 6, hy - 11], [hx0 - 9, hy - 16], [hx0 - 1, hy - 13], [hx0 + 3, hy - 15], [hx0 + 9, hy - 8], [hx0 + 5, hy - 10], [hx0 + 1, hy - 6]], hair, { lw: 0.7 });
    stroke(ctx, [[hx0 - 8, hy - 10], [hx0 - 4, hy - 12], [hx0 + 4, hy - 9]], sh(hair, 0.3), 0.8, true);
  }
}
function hatDraw(ctx, lk, hx0, hy, R) {
  const c = lk.hatC || '#1b1713', acc = lk.acc || '#b8372b';
  switch (lk.hat) {
    case 'straw':
      ell(ctx, hx0 + 1, hy - 6, 15.2, 4.3, '#8a6b42', { lw: 1.1 }, 0.09);
      poly(ctx, [[hx0 - 13, hy - 8], [hx0 - 8, hy - 15], [hx0 - 2, hy - 20], [hx0 + 5, hy - 19], [hx0 + 14, hy - 8], [hx0 + 3, hy - 5]], c, { lw: 1.1 });
      for (let i = -2; i < 3; i++) stroke(ctx, [[hx0 + i * 1.7, hy - 17], [hx0 + i * 5, hy - 8]], '#f0db99', 0.8);
      if (lk.strap) stroke(ctx, [[hx0 - 6, hy - 7], [hx0 - 3, hy + 6], [hx0 + 4, hy + 9]], lk.strap, 1, true);
      break;
    case 'gat': // 笠：透明馬毛闊邊 + 帽筒 + 纓
      ctx.fillStyle = 'rgba(23,17,12,.55)'; ctx.beginPath(); ctx.ellipse(hx0, hy - 9, 17, 3.4, -0.04, 0, TAU); ctx.fill(); ctx.strokeStyle = OC; ctx.lineWidth = 1.2; ctx.stroke();
      paint(ctx, () => { ctx.moveTo(hx0 - 6.5, hy - 9); ctx.lineTo(hx0 - 5.5, hy - 20); ctx.quadraticCurveTo(hx0, hy - 22, hx0 + 5.5, hy - 20); ctx.lineTo(hx0 + 6.5, hy - 9); ctx.closePath(); }, c, { bb: [hx0 - 6.5, hy - 22, 13, 13], lw: 1.2 });
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(hx0 - 4.5, hy - 19, 2, 9);
      ctx.strokeStyle = lk.strap || '#3a2a1a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(hx0 + 6, hy - 8); ctx.quadraticCurveTo(hx0 + 10, hy + 6, hx0 + 6, hy + 12); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#d8a73a' : '#5a3a22'; ctx.beginPath(); ctx.arc(hx0 + 8.6 - i * 0.6, hy + 2 + i * 2.6, 0.9, 0, TAU); ctx.fill(); }
      break;
    case 'helmet': // 兵士兜 + 紅纓
      paint(ctx, () => { ctx.moveTo(hx0 - 10.5, hy - 3); ctx.quadraticCurveTo(hx0 - 10, hy - 16, hx0, hy - 16.5); ctx.quadraticCurveTo(hx0 + 10.5, hy - 16, hx0 + 10.5, hy - 4); ctx.closePath(); }, c, { bb: [hx0 - 10.5, hy - 16.5, 21, 14], lw: 1.2 });
      rr(ctx, hx0 - 12, hy - 5, 24, 3, 1.5, sh(c, -0.1), { lw: 1 }); line(ctx, [[hx0, hy - 16], [hx0, hy - 21]], '#c9a24a', 1.2);
      blob(ctx, [[hx0 - 1, hy - 21], [hx0 - 6, hy - 24], [hx0 - 9, hy - 19], [hx0 - 3, hy - 19]], acc, { lw: 0.9 });
      break;
    case 'general': // 將軍兜鍪：金飾 + 翎
      paint(ctx, () => { ctx.moveTo(hx0 - 11, hy - 2); ctx.quadraticCurveTo(hx0 - 11, hy - 17, hx0, hy - 18); ctx.quadraticCurveTo(hx0 + 11, hy - 17, hx0 + 11, hy - 3); ctx.closePath(); }, c, { bb: [hx0 - 11, hy - 18, 22, 16], lw: 1.2 });
      for (let i = -2; i <= 2; i++) stroke(ctx, [[hx0 + i * 4, hy - 4], [hx0 + i * 2.5, hy - 16]], '#d8b860', 0.9);
      rr(ctx, hx0 - 12.5, hy - 4.5, 25, 3.5, 1.5, '#d8b860', { lw: 0.9 });
      poly(ctx, [[hx0 - 2, hy - 18], [hx0 + 2, hy - 18], [hx0 + 1, hy - 25], [hx0 - 1, hy - 25]], '#d8b860', { lw: 0.8 });
      blob(ctx, [[hx0, hy - 25], [hx0 - 4, hy - 35], [hx0 - 12, hy - 36], [hx0 - 6, hy - 27]], acc, { lw: 0.9 });
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hx0 - 1, hy - 26); ctx.quadraticCurveTo(hx0 - 6, hy - 33, hx0 - 10, hy - 34); ctx.stroke();
      break;
    case 'band':
      rr(ctx, hx0 - 9.5, hy - 8, 20, 3.4, 1.5, c, { lw: 1 });
      blob(ctx, [[hx0 - 9, hy - 7], [hx0 - 15, hy - 3], [hx0 - 14, hy + 1], [hx0 - 9, hy - 5]], c, { lw: 0.9 });
      if (!lk.looseHair) ell(ctx, hx0 - 2, hy - 14, 3.2, 3, HAIR, { lw: 1 });
      break;
    case 'topknot': ell(ctx, hx0 - 2, hy - 13.5, 3.6, 3.6, lk.hair || HAIR, { lw: 1 }); stroke(ctx, [[hx0 - 6, hy - 14], [hx0 + 2, hy - 14]], '#d8a73a', 1); break;
    case 'scholar': // 儒巾
      poly(ctx, [[hx0 - 9, hy - 6], [hx0 + 9, hy - 6], [hx0 + 8, hy - 18], [hx0 + 2, hy - 21], [hx0 - 8, hy - 17]], c, { lw: 1.1 });
      stroke(ctx, [[hx0 + 2, hy - 21], [hx0 + 1, hy - 7]], sh(c, 0.3), 0.8); blob(ctx, [[hx0 - 8, hy - 9], [hx0 - 15, hy - 4], [hx0 - 13, hy + 2], [hx0 - 8, hy - 6]], c, { lw: 0.8 });
      break;
    case 'jeongja': // 程子冠
      for (let k = 0; k < 2; k++) poly(ctx, [[hx0 - 8 + k * 2, hy - 6 - k * 6], [hx0 + 8 - k * 2, hy - 6 - k * 6], [hx0 + 6 - k * 2, hy - 13 - k * 6], [hx0 - 6 + k * 2, hy - 13 - k * 6]], c, { lw: 1 });
      break;
    case 'hood': paint(ctx, () => { ctx.moveTo(hx0 - 12, hy + 10); ctx.quadraticCurveTo(hx0 - 14, hy - 14, hx0 + 2, hy - 14); ctx.quadraticCurveTo(hx0 + 12, hy - 13, hx0 + 11, hy - 3); ctx.lineTo(hx0 + 6, hy - 6); ctx.quadraticCurveTo(hx0 - 4, hy - 6, hx0 - 4, hy + 10); ctx.closePath(); }, c, { bb: [hx0 - 14, hy - 14, 26, 24], lw: 1.2 }); break;
    case 'mask': rr(ctx, hx0 - 1, hy + 1.5, 12, 6.5, 2.5, c, { lw: 1 }); rr(ctx, hx0 - 10, hy - 9, 21, 3.2, 1.4, c, { lw: 1 }); break;
    case 'crown': // 明王 / 傳說：火焰寶冠
      rr(ctx, hx0 - 10, hy - 11, 21, 4, 1.5, c, { lw: 1 });
      for (let i = -2; i <= 2; i++) poly(ctx, [[hx0 + i * 4.2 - 2.6, hy - 10], [hx0 + i * 4.2, hy - 18 - (2 - Math.abs(i)) * 3], [hx0 + i * 4.2 + 2.6, hy - 10]], c, { lw: 0.9 });
      ell(ctx, hx0, hy - 9, 1.8, 1.8, acc, { lw: 0.7 });
      break;
    case 'binyeo': stroke(ctx, [[hx0 - 15, hy + 3], [hx0 - 5, hy + 5]], lk.pin || '#d8a73a', 1.8); ell(ctx, hx0 - 15, hy + 3, 1.6, 1.6, acc, { lw: 0.6 }); break;
    case 'jokduri': // 簇頭里（女式禮冠）
      poly(ctx, [[hx0 - 5, hy - 10], [hx0 + 5, hy - 10], [hx0 + 3.5, hy - 17], [hx0 - 3.5, hy - 17]], c, { lw: 1 });
      ell(ctx, hx0, hy - 18, 2, 2, acc, { lw: 0.7 }); for (let i = -1; i <= 1; i++) ell(ctx, hx0 + i * 3, hy - 13.5, 0.9, 0.9, '#f4ead4', { noLine: 1 });
      break;
  }
}

// ---------- 兵器 ----------
function weaponBack(ctx, lk, lunge) {
  const L = lunge ? 9 : 0;
  switch (lk.wpn) {
    case 'spear': line(ctx, [[-10 + L, -50], [26 + L, -14]], '#7a5230', 1.8); poly(ctx, [[24 + L, -16], [33 + L, -8], [27 + L, -19]], '#dfe5ea', { lw: 0.9 }); blob(ctx, [[23 + L, -15], [20 + L, -10], [22 + L, -9], [25 + L, -13]], '#c8302c', { lw: 0.6 }); break;
    case 'woldo': line(ctx, [[-10 + L, -52], [22 + L, -16]], '#5a3a22', 2); poly(ctx, [[20 + L, -18], [34 + L, -12], [30 + L, -26], [24 + L, -24]], '#e4e8ec', { lw: 0.9 }); ell(ctx, 19 + L, -19, 1.8, 1.8, '#d8a73a', { lw: 0.6 }); break;
    case 'staff': line(ctx, [[13, -56], [13, 1]], '#7a5230', 1.8); ctx.strokeStyle = '#d8b860'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(13, -58, 4, 5, 0, 0, TAU); ctx.stroke(); for (const a of [-1, 1]) { ctx.beginPath(); ctx.arc(13 + a * 4, -55, 1.6, 0, TAU); ctx.stroke(); } break;
    case 'scythe': line(ctx, [[14, -62], [14, 2]], '#3a2a22', 1.8); poly(ctx, [[14, -62], [-12, -60], [-20, -50], [-4, -55], [14, -55]], '#dfe5ea', { lw: 0.9 }); break;
    case 'quiver': break;
  }
  if (lk.quiver) { rr(ctx, -12, -40, 6, 16, 2, '#7a4a24', { lw: 1 }); for (let i = 0; i < 3; i++) stroke(ctx, [[-10 + i * 1.5, -40], [-11 + i * 1.5, -46]], '#f4ead4', 0.9); }
}
function markRelease(ctx, x, y) {
  const { a, b, c, d, e, f } = ctx.getTransform();
  ctx.canvas.weaponRelease = { x: a * x + c * y + e, y: b * x + d * y + f };
}

function weaponFront(ctx, lk, hx, hy, lunge) {
  const acc = lk.acc || '#b8372b';
  if (lk.wpn === 'fan') markRelease(ctx, hx + 6, hy - 7);
  if (lk.wpn === 'needle') markRelease(ctx, hx + 11, hy - 3.5);
  if (lk.wpn === 'coin' || lk.wpn === 'abacus') markRelease(ctx, hx + 2, hy - 1);
  switch (lk.wpn) {
    case 'bow': { // 角弓（反曲）
      ctx.lineCap = 'round';
      const bx = hx + 1, by = hy;
      markRelease(ctx, bx + 2.5, by);
      ctx.beginPath(); ctx.moveTo(bx - 4, by - 18); ctx.quadraticCurveTo(bx + 4, by - 15, bx + 2, by - 6); ctx.quadraticCurveTo(bx + 3, by, bx + 2, by + 6); ctx.quadraticCurveTo(bx + 4, by + 15, bx - 4, by + 18);
      ctx.strokeStyle = OC; ctx.lineWidth = 3.2; ctx.stroke(); ctx.strokeStyle = lk.bowC || '#8a4a24'; ctx.lineWidth = lk.bowC ? 2.3 : 1.8; ctx.stroke();
      ctx.strokeStyle = '#f4ead4'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(bx - 4, by - 18); ctx.lineTo(bx - (lunge ? 14 : 6), by); ctx.lineTo(bx - 4, by + 18); ctx.stroke();
      break; }
    case 'sling': {
      const tip = lunge ? [hx + 21, hy - 16] : [hx + 13, hy + 8];
      markRelease(ctx, ...tip);
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + 7, hy + (lunge ? -18 : 12), ...tip);
      ctx.strokeStyle = '#4e2e20'; ctx.lineWidth = 2; ctx.stroke();
      ell(ctx, ...tip, 3.5, 2.8, '#a27d62', { lw: 0.8 });
      break;
    }
    case 'nunchaku': {
      const end = lunge ? [hx + 15, hy - 6] : [hx + 8, hy + 8];
      line(ctx, [[hx - 3, hy + 4], [hx + 7, hy - 5]], '#714333', 3);
      stroke(ctx, [[hx + 7, hy - 5], [hx + 9, hy - 2], end], '#b9ad94', 1.5, true);
      line(ctx, [end, [end[0] + 6, end[1] + (lunge ? -6 : 8)]], '#b57545', 3);
      break;
    }
    case 'moktak':
      ell(ctx, hx + 8, hy, 7.2, 5.5, '#96573c', { lw: 1.1 });
      stroke(ctx, [[hx + 2, hy + 1], [hx + 8, hy + 2.4], [hx + 13, hy + 1]], '#3c221a', 1.2, true);
      line(ctx, [[hx, hy - 1], [hx + 8, hy - 11]], '#d7b77c', 1.6);
      break;
    case 'hammer':
      line(ctx, [[hx - 5, hy + 12], [hx + 12, hy - 13]], '#73503b', 2.9);
      ctx.save(); ctx.translate(hx + 13, hy - 14); ctx.rotate(-0.46);
      rr(ctx, -8, -4, 16, 8, 1.5, '#78858d', { lw: 1.1 });
      stroke(ctx, [[-6, -2], [5, -2]], '#b6c9cb', 1.3);
      ctx.restore();
      break;
    case 'sword': line(ctx, [[hx, hy], [hx + 16, hy - 15]], '#e4e8ec', 1.6); line(ctx, [[hx - 2, hy + 2], [hx + 2, hy - 2]], '#3a2a22', 2.2); rr(ctx, hx - 1.5, hy - 3, 4, 4, 1, '#d8a73a', { lw: 0.7 }); break;
    case 'broad': poly(ctx, [[hx, hy - 2], [hx + 18, hy - 20], [hx + 22, hy - 17], [hx + 4, hy + 1]], '#e4e8ec', { lw: 1 }); line(ctx, [[hx - 3, hy + 3], [hx + 1, hy - 1]], '#5a2a1a', 2.4); rr(ctx, hx - 1, hy - 4, 5, 5, 1, '#d8a73a', { lw: 0.7 }); break;
    case 'fan': paint(ctx, () => { ctx.moveTo(hx, hy); ctx.arc(hx, hy, 12, -1.9, -0.5); ctx.closePath(); }, lk.fanC || '#f4ead4', { bb: [hx, hy - 12, 12, 12], lw: 1 }); for (let i = 0; i < 5; i++) { const a = -1.9 + i * 0.35; stroke(ctx, [[hx, hy], [hx + Math.cos(a) * 12, hy + Math.sin(a) * 12]], sh(lk.fanC || '#f4ead4', -0.3), 0.5); } ctx.fillStyle = acc; ctx.beginPath(); ctx.arc(hx + 6, hy - 7, 2, 0, TAU); ctx.fill(); break;
    case 'needle': for (let i = 0; i < 3; i++) stroke(ctx, [[hx + 1, hy - 1 + i * 1.5], [hx + 11, hy - 5 + i * 1.5]], '#d8e4ee', 0.8); rr(ctx, hx - 2, hy - 1, 5, 4, 1, '#3a6a7a', { lw: 0.7 }); break;
    case 'coin': ell(ctx, hx + 2, hy - 1, 3.6, 3.6, '#e7c04a', { lw: 0.9 }); ctx.fillStyle = '#7a4a10'; ctx.fillRect(hx + 1, hy - 2, 2, 2); break;
    case 'gun': {
      const recoil = lunge ? -4 : 0;
      markRelease(ctx, hx + 26 + recoil, hy - 6);
      poly(ctx, [[hx - 16 + recoil, hy + 1], [hx - 10 + recoil, hy - 4], [hx + 19 + recoil, hy - 4], [hx + 19 + recoil, hy], [hx - 12 + recoil, hy + 5]], '#754431', { lw: 1 });
      line(ctx, [[hx - 4 + recoil, hy - 5], [hx + 26 + recoil, hy - 6]], '#7d8b98', 2.4);
      stroke(ctx, [[hx + 11 + recoil, hy - 6], [hx + 11 + recoil, hy - 2]], '#d8b860', 1.6);
      break;
    }
    case 'knife': line(ctx, [[hx, hy], [hx + 11, hy - 6]], '#b8c0c8', 1.6); break;
    case 'shield': ell(ctx, hx + 3, hy, 8.5, 12, lk.shieldC || '#7a1e1a', { lw: 1.2 }); ell(ctx, hx + 3, hy, 5, 7.5, '#d8b860', { lw: 0.8 }); ctx.fillStyle = OC; ctx.fillRect(hx + 1, hy - 2, 1.4, 1.4); ctx.fillRect(hx + 4.5, hy - 2, 1.4, 1.4); stroke(ctx, [[hx + 1, hy + 3], [hx + 3, hy + 4.5], [hx + 5.5, hy + 3]], OC, 0.9); break;
    case 'abacus': rr(ctx, hx - 3, hy - 6, 12, 9, 1, '#6a4a2a', { lw: 0.9 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { ctx.fillStyle = '#d8a73a'; ctx.beginPath(); ctx.arc(hx - 0.5 + j * 3.6, hy - 3.5 + i * 2.5, 0.9, 0, TAU); ctx.fill(); } break;
    case 'beads': for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#5a2a1a' : '#8a5a2a'; ctx.beginPath(); ctx.arc(hx + Math.cos(i * 0.9) * 3.5, hy + 3 + Math.sin(i * 0.9) * 3.5, 1.1, 0, TAU); ctx.fill(); } break;
  }
}

// ---------- 身體 ----------
function axisHead(ctx, lk, x, y, turn, back) {
  const skin = lk.skin || '#edc69f', hair = lk.hair || '#251d20';
  const bald = lk.hat === 'bald';
  if (lk.longHair || lk.braid) {
    blob(ctx, [[x - 8, y - 8], [x + 8, y - 8], [x + 10, y + 16], [x + 4, y + 23], [x - 10, y + 18]], hair, { lw: 0.9 });
    for (let i = -1; i <= 1; i++) stroke(ctx, [[x + i * 4, y + 1], [x + i * 4 - 1, y + 13], [x + i * 4 + 2, y + 20]], sh(hair, 0.26), 0.75, true);
  }
  ell(ctx, x, y, 10 - turn * 1.2, 10.7, back && !bald ? hair : skin, { lw: 0.9 });
  if (back) {
    if (!bald) stroke(ctx, [[x - 6, y + 4], [x, y + 9], [x + 6, y + 4]], sh(hair, 0.35), 0.9, true);
    if (lk.hat === 'band') stroke(ctx, [[x - 8, y - 4], [x, y - 2], [x + 8, y - 4]], lk.hatC || '#c4ac82', 2, true);
  } else {
    if (!bald) {
      poly(ctx, [[x - 9, y + 1], [x - 9, y - 7], [x - 4, y - 11], [x + 4, y - 11], [x + 9, y - 7], [x + 8, y - 2], [x + 2, y - 6], [x - 3, y - 4]], hair, { lw: 0.65 });
      stroke(ctx, [[x - 7, y - 6], [x - 3, y - 9], [x + 3, y - 9]], sh(hair, 0.28), 0.9, true);
    }
    const gaze = turn * 3;
    for (const sign of [-1, 1]) {
      const eyeX = x + gaze + sign * (3.8 - turn * 1.05);
      stroke(ctx, [[eyeX - 1.9, y - 1.25], [eyeX, y - 1.9], [eyeX + 1.9, y - 1]], '#30201e', 1.1, true);
      ell(ctx, eyeX + 0.2 * turn, y - 0.4, 0.85, 1.3, '#392927', { noLine: true });
    }
    stroke(ctx, [[x + gaze, y + 1.2], [x + gaze + 0.8, y + 3.4], [x + gaze - 0.3, y + 3.5]], sh(skin, -0.28), 0.65);
    stroke(ctx, [[x + gaze - 1.8, y + 6], [x + gaze, y + 6.4], [x + gaze + 1.7, y + 5.9]], '#944c44', 0.75, true);
    if (lk.beard) {
      const depth = lk.longBeard ? 17 : lk.fullBeard ? 12 : 9;
      blob(ctx, [[x - 7, y + 2], [x - 2, y + 7], [x + 3, y + 7], [x + 7, y + 2], [x + 5, y + 9], [x + gaze, y + depth], [x - 5, y + 10]], lk.beard, { lw: 0.8 });
    }
  }
  if (lk.hat !== 'band' || !back) {
    // 單用帽形，背面移除帽繩同面罩。
    if (!(back && lk.hat === 'mask')) hatDraw(ctx, back ? { ...lk, strap: null } : lk, x, y, 10);
  }
  if (lk.looseHair && !back) {
    poly(ctx, [[x - 10, y - 7], [x - 13, y - 10], [x - 8, y - 11], [x - 9, y - 15], [x - 2, y - 13], [x + 1, y - 16], [x + 8, y - 10], [x + 9, y - 7], [x + 3, y - 9], [x - 2, y - 5]], hair, { lw: 0.6 });
    stroke(ctx, [[x - 9, y - 9], [x - 4, y - 12], [x + 3, y - 9]], sh(hair, 0.3), 1, true);
  }
  if (back && turn) {
    ell(ctx, x + 7.7, y + 1, 2.2, 3.1, sh(skin, -0.09), { lw: 0.65 });
    if (lk.hat === 'band') stroke(ctx, [[x + 6, y - 4], [x + 9, y - 5]], lk.hatC, 1.25);
  }
  if (lk.braid) {
    const side = back ? 1 : -1;
    const path = [[x + side * 7, y + 3], [x + side * 10, y + 13], [x + side * 7, y + 24]];
    line(ctx, path, hair, 3.2);
    stroke(ctx, [[x + side * 10, y + 12], [x + side * 7.5, y + 13]], '#be9259', 1.1);
  }
}

function axisPack(ctx, lk, x, y, back) {
  if (lk.pack) {
    rr(ctx, x - 11, y - 9, 22, 19, 2, '#986b40', { lw: 1 });
    rr(ctx, x - 10, y - 15, 20, 9, 3, '#c1a573', { lw: 0.9 });
    for (const dx of [-6, 6]) stroke(ctx, [[x + dx, y - 14], [x + dx, y + 9]], '#5f3f2d', 1.35);
  }
  if (lk.quiver) {
    line(ctx, [[x - 6, y + 10], [x + 3, y - 8]], '#906142', 6);
    for (let i = 0; i < 3; i++) stroke(ctx, [[x + i * 2, y - 6], [x + i * 2 + 4, y - 17 - i]], '#d5c6a5', 1.1);
    if (back) stroke(ctx, [[x - 10, y - 9], [x + 8, y + 8]], '#503c31', 1.6);
  }
}

function drawAxisPerson(ctx, lk, fr, lunge, opt) {
  const { view, mounted = false } = opt;
  const back = view >= 3, diagonal = view === 1 || view === 3;
  const yaw = diagonal ? 0.84 : 0;
  const stride = Math.sin(fr * Math.PI / 2);
  const bob = mounted ? 0 : Math.abs(stride) * -1.1;
  const robe = lk.robe, skin = lk.skin || '#edc69f', edge = lk.trim || lk.cuff || lk.acc || '#bd9660';
  const outfit = lk.outfit, skirt = outfit === 'woman';
  const armour = outfit === 'general' || outfit === 'armor';
  const center = yaw * (lunge ? 9 : 4), top = -42 + bob, waist = -26 + bob;
  const lower = (skirt ? -1 : ['dopo', 'monk', 'durumagi'].includes(outfit) ? -7 : -14) + bob;
  const shoulder = (armour ? 16 : 12.5) - yaw * 2;
  const pants = lk.pants || '#d6c8a9', shoe = lk.shoe || '#322a2a';

  if (!mounted) for (const side of [-1, 1]) {
    const step = stride * side * (back ? -1 : 1), x = side * 5.7 + yaw * step * 3;
    const floor = -Math.max(0, step) * 4 + step * 2 + side * yaw * 2.1;
    if (!skirt) poly(ctx, [[x - 4, lower - 2], [x + 4, lower - 2], [x + 3, floor - 2], [x - 3, floor - 2]], side < 0 && diagonal ? sh(pants, -0.19) : pants, { lw: 0.85 });
    ell(ctx, x + (diagonal ? 1.6 : 0), floor - 0.9, 4.5, 2.6, shoe, { lw: 0.8 });
  }

  if (!back) axisPack(ctx, lk, center - 10, top + 8, false);
  if (lk.cape) blob(ctx, [[center - 12, top + 3], [center + 9, top + 3], [center + 15, lower], [center - 13 + stride * 4, lower + 5]], lk.cape, { lw: 0.95 });

  const arm = side => {
    const swing = mounted ? 0 : stride * side * 3.4;
    const reach = lunge && side === 1 ? (back ? -10 : 6) : 0;
    const x = center + side * (shoulder + (side > 0 ? 1.5 + (lunge ? 4.5 : 0) : -yaw * 2));
    const y = waist + 5 + swing + reach;
    const sleeve = side < 0 && diagonal ? sh(lk.sleeve || robe, -0.19) : lk.sleeve || robe;
    blob(ctx, [[center + side * (shoulder - 5), top], [x + side * 1.5, top + 4], [x + side * 3, y - 1], [x - side * 3, y + 1], [center + side * 5, top + 11]], sleeve, { lw: 0.95 });
    stroke(ctx, [[x - side * 2.5, y - 1.2], [x + side * 2.7, y - 2]], edge, 1.25);
    ell(ctx, x, y + 1.5, 2.8, 2.8, skin, { lw: 0.7 });
    return [x, y];
  };

  arm(-1);
  const hemColor = skirt ? lk.robe2 || sh(robe, -0.3) : robe;
  const hemWidth = skirt ? 18 : armour ? 14 : 12;
  blob(ctx, [[center - shoulder, top], [center + shoulder, top], [center + 9, waist], [center + hemWidth, lower], [center, lower + 1], [center - hemWidth, lower], [center - 10, waist]], hemColor, { lw: 1 });
  if (diagonal) {
    blob(ctx, [[center - shoulder, top + 3], [center - 5, top + 6], [center - 3, lower], [center - 8, lower], [center - 12, waist]], sh(hemColor, -0.18), { noLine: true });
  }
  if (skirt) {
    blob(ctx, [[center - shoulder, top], [center + shoulder, top], [center + 10, waist], [center - 10, waist]], robe, { lw: 0.9 });
    for (let i = -2; i <= 2; i++) stroke(ctx, [[center + i * 3, waist + 1], [center + i * 5.7, lower]], sh(hemColor, i % 2 ? -0.22 : 0.22), 1.1);
  }
  if (armour) {
    const metal = lk.armor || sh(robe, 0.24);
    for (let row = 0; row < 4; row++) {
      const y = top + 5 + row * 3.8;
      poly(ctx, [[center - 12, y], [center + 10, y + yaw], [center + 9, y + 3.2], [center - 11, y + 2.8]], sh(metal, row % 2 ? -0.09 : 0.08), { lw: 0.5 });
      for (let i = -1; i <= 1; i++) ell(ctx, center + i * 6, y + 1.6, 0.65, 0.6, sh(metal, 0.48), { noLine: true });
    }
  } else if (!back) {
    stroke(ctx, [[center - 6, top + 1], [center, top + 9], [center + 7, top + 2]], lk.collar || '#f0e2c6', 2.6);
    stroke(ctx, [[center, top + 9], [center + 7, waist - 1]], lk.goreum || edge, 2);
    if (lk.vest) for (const side of [-1, 1]) poly(ctx, [[center + side * 5, top + 1], [center + side * 10, top], [center + side * 9, waist - 1], [center + side * 5, waist]], lk.vest, { lw: 0.65 });
  } else {
    stroke(ctx, [[center - 9, top + 5], [center, top + 9], [center + 9, top + 5]], sh(robe, -0.24), 1.1, true);
  }
  stroke(ctx, [[center - 10, waist], [center, waist + 1], [center + 10, waist]], lk.belt || lk.band || '#654739', 2.35, true);
  if (!skirt) stroke(ctx, [[center - 8, lower - 2], [center, lower - 1], [center + 8, lower - 2]], edge, 0.9, true);
  if (back) axisPack(ctx, lk, center, top + 13, true);
  const [hx, hy] = arm(1);
  if (['spear', 'staff', 'scythe', 'woldo'].includes(lk.wpn)) {
    ctx.save();
    ctx.translate(hx + 2, hy);
    ctx.rotate(back ? -0.16 : 0.22);
    weaponBack(ctx, lk, lunge);
    ctx.restore();
  } else weaponFront(ctx, lk, hx + 1, hy, lunge);
  ctx.save();
  ctx.translate(center + yaw * 4.7, top - 7.5 - yaw);
  ctx.scale(0.8, 0.86);
  axisHead(ctx, lk, 0, 0, yaw, back);
  ctx.restore();
}

export function drawPerson(ctx, lk, fr, lunge, opt = {}) {
  if (opt.view != null && opt.view !== 2) { drawAxisPerson(ctx, lk, fr, lunge, opt); return; }
  const ph = fr / 4 * TAU, s = Math.sin(ph), bob = opt.mounted ? 0 : -Math.abs(Math.cos(ph)) * 1.1;
  const out = lk.outfit || 'jeogori', robe = lk.robe, robe2 = lk.robe2 || sh(robe, -0.3), skin = lk.skin || '#f1c9a0';
  const pants = lk.pants || '#e8dcc0', shoe = lk.shoe || '#2a2420';
  const longHem = { durumagi: -9, armor: -9, monk: -4, robe: -2, woman: -1, general: -8, dopo: -6 }[out];
  // 披風
  if (lk.cape) { const sw = s * 2; blob(ctx, [[-8, -36], [5, -37], [6, -20], [2 + sw, -4], [-12 + sw, -2], [-14, -20]], lk.cape, { lw: 1.2 }); }
  if (lk.scarf) blob(ctx, [[-4, -39], [-10, -40], [-25, -35 + s * 2], [-20, -31 + s * 2], [-6, -35]], lk.scarf, { lw: 1 });
  weaponBack(ctx, lk, lunge);
  // 腳
  if (!opt.mounted && out !== 'woman') {
    for (const [side, k] of [[-1, s], [1, -s]]) {
      const fx = side * 4 + k * 3.2, lift = Math.max(0, -k) * 1.6;
      rr(ctx, fx - 3.3, -14 - lift, 6.6, 10, 2.5, pants, { lw: 1.1 });
      if (lk.wraps !== false) rr(ctx, fx - 3, -6 - lift, 6, 3.6, 1.2, lk.wrapC || '#f4ead4', { lw: 0.9 });
      blob(ctx, [[fx - 3.4, -2.4 - lift], [fx + 4.5, -3 - lift], [fx + 5.5, 0 - lift], [fx - 3.4, 0 - lift]], shoe, { lw: 1 });
    }
  } else if (out === 'woman') { for (const k of [s, -s]) ell(ctx, k * 3 + 2, -0.8, 3.6, 1.8, lk.shoe || '#c8306a', { lw: 0.9 }); }
  ctx.save(); ctx.translate(0, bob + (opt.mounted ? 0 : 0));
  // 後手
  const armSw = opt.mounted ? 0 : s * 3;
  const sleeve = lk.sleeve || robe;
  const wide = ['durumagi', 'robe', 'monk', 'woman', 'dopo'].includes(out);
  blob(ctx, [[-6, -36], [-2, -35], [-3 + armSw, -24], [-8 + armSw, -22], [-10, -30]], sh(sleeve, -0.12), { lw: 1.1 });
  ell(ctx, -6 + armSw, -22, 2.3, 2.3, sh(skin, -0.1), { lw: 0.9 });
  // 衣
  if (out === 'woman') {
    // 長裙 + 短上衣
    blob(ctx, [[-8, -31], [8, -31], [12, -16], [16, -2], [6, 0], [-6, 0], [-16, -2], [-12, -16]], robe2, { lw: 1.2 });
    for (let i = -2; i <= 2; i++) stroke(ctx, [[i * 3, -30], [i * 5, -2]], sh(robe2, -0.18), 0.7);
    rr(ctx, -9, -33, 18, 3.2, 1.2, lk.band || '#f4ead4', { lw: 0.8 });
    blob(ctx, [[-8, -38], [8, -38], [10, -32], [-10, -32]], robe, { lw: 1.1 });
  } else if (out === 'armor' || out === 'general') {
    // 豆釘甲：長甲衣 + 金釘 + 肩甲 + 腰帶
    const L2 = longHem;
    blob(ctx, [[-9, -37], [9, -37], [12, -24], [14, L2], [0, L2 + 1], [-14, L2], [-12, -24]], robe, { lw: 1.2 });
    ctx.fillStyle = '#e8c860'; for (let y = -33; y < L2; y += 4) for (let x = -10 + ((y / 4) & 1) * 2; x <= 10; x += 4) { if (Math.abs(x) > 12 + (y - L2) * 0.1) continue; ctx.beginPath(); ctx.arc(x, y, 0.7, 0, TAU); ctx.fill(); }
    stroke(ctx, [[0, -36], [0, L2]], sh(robe, -0.35), 1);
    if (lk.armor) {
      rr(ctx, -10, -30, 20, 9, 3, lk.armor, { lw: 1 });
      for (let i = -1; i <= 1; i++) stroke(ctx, [[-7, -25 + i * 2], [0, -24 + i * 2], [7, -25 + i * 2]], sh(lk.armor, i === -1 ? 0.27 : -0.28), 0.8, true);
    }
    rr(ctx, -11.5, -21, 23, 3.6, 1.4, lk.belt || '#5a2a1a', { lw: 0.9 }); ell(ctx, 0, -19.2, 2.2, 2, '#d8b860', { lw: 0.6 });
    ell(ctx, -9, -34, 5.5, 3.6, lk.pauld || sh(robe, 0.15), { lw: 1 }, -0.4);
    stroke(ctx, [[-12, L2 + 0.5], [12, L2 + 0.5]], '#3a2a1a', 1.6);
  } else if (out === 'monk') {
    blob(ctx, [[-9, -37], [9, -37], [12, -20], [13, -4], [-13, -4], [-12, -20]], robe, { lw: 1.2 });
    poly(ctx, [[-9, -37], [-3, -37], [12, -12], [11, -6], [4, -6]], lk.sash || '#8c2a1f', { lw: 1 });
    for (let k = 0; k < 4; k++) stroke(ctx, [[-6 + k * 4, -35 + k * 7], [-1 + k * 4, -35 + k * 7]], sh(lk.sash || '#8c2a1f', -0.3), 0.6);
    for (let i = 0; i < 9; i++) { ctx.fillStyle = '#4a2a1a'; ctx.beginPath(); ctx.arc(-6 + i * 1.6, -36 + Math.sin(i / 8 * Math.PI) * 5, 1.1, 0, TAU); ctx.fill(); }
  } else {
    const hem = longHem || -15;
    blob(ctx, [[-9, -37], [9, -37], [11, -26], [out === 'jeogori' || out === 'bandit' ? 11 : 13, hem], [0, hem + 1], [out === 'jeogori' || out === 'bandit' ? -11 : -13, hem], [-11, -26]], robe, { lw: 1.2 });
    if (longHem) {
      stroke(ctx, [[2, -30], [3, hem]], sh(robe, -0.3), 0.9);
      stroke(ctx, [[-5, -28], [-3, hem + 4], [-5, hem + 1]], sh(robe, 0.23), 1.2, true);
      stroke(ctx, [[7, -24], [5, hem + 5], [8, hem + 2]], sh(robe, -0.22), 1.1, true);
    }
    if (out === 'bandit') { poly(ctx, [[-9, -37], [-1, -37], [-3, -18], [-11, -18]], lk.vest || '#4a3a2a', { lw: 1 }); }
    if (lk.belt || out === 'dopo') rr(ctx, -10.5, -22, 21, 3, 1.2, lk.belt || '#3a5a8a', { lw: 0.8 });
  }
  if (lk.trim) {
    const hem = (longHem ?? -15) - 2;
    stroke(ctx, [[-12, hem], [0, hem + 1], [12, hem]], lk.trim, 1.7, true);
  }
  if (lk.vest && out === 'durumagi') {
    poly(ctx, [[-9, -37], [-4, -37], [-1, -30], [-3, -17], [-10, -16], [-11, -25]], lk.vest, { lw: 0.85 });
    poly(ctx, [[5, -37], [9, -36], [11, -24], [11, -17], [5, -18], [6, -29]], lk.vest, { lw: 0.85 });
  }
  // 衣領（白半領）+ 衣帶
  if (out !== 'armor' && out !== 'general' && out !== 'monk') {
    poly(ctx, [[-3, -37.5], [0, -37.5], [6, -29], [4, -28.5]], lk.collar || '#f4ead4', { lw: 0.8, flat: 1 });
    stroke(ctx, [[-4, -37], [5.5, -28]], OC, 0.6);
    if (lk.goreum !== false) { const gc = lk.goreum || lk.acc || '#b8372b'; blob(ctx, [[5, -29], [7, -22], [5.5, -21], [4, -27]], gc, { lw: 0.6 }); blob(ctx, [[5, -29], [9, -24], [8, -23], [4.5, -27]], gc, { lw: 0.6 }); }
  } else if (out === 'armor' || out === 'general') rr(ctx, -4, -39, 9, 3, 1, lk.collar || '#f4ead4', { lw: 0.7 });
  // 頭
  rr(ctx, -2.5, -41, 6, 5, 2, sh(skin, -0.06), { lw: 0.9 });
  ctx.save(); ctx.translate(1, -48.5); ctx.scale(0.79, 0.85);
  head(ctx, lk, 0, 0);
  ctx.restore();
  // 前手（拎兵器）
  let hx = 7 - armSw * 0.6, hy = -23;
  if (lk.wpn === 'bow') { hx = 14; hy = -29; } else if (['spear', 'woldo', 'staff', 'scythe'].includes(lk.wpn)) { hx = 11 + (lunge ? 6 : 0); hy = -28; }
  else if (lk.wpn === 'gun') { hx = 10; hy = -27; } else if (lk.wpn === 'shield') { hx = 10; hy = -24; } else if (lk.wpn === 'fan' || lk.wpn === 'coin' || lk.wpn === 'needle') { hx = 11; hy = -28; }
  const sx = 3.5, sy = -36;
  if (wide) blob(ctx, [[sx - 2.5, sy], [sx + 3, sy + 0.5], [hx + 2, hy - 2], [hx + 3, hy + 3.5], [hx - 4, hy + 4], [sx - 3.5, sy + 8]], sleeve, { lw: 1.1 });
  else { const mx = (sx + hx) / 2 + 1, my = (sy + hy) / 2 + 2; blob(ctx, [[sx - 2.5, sy], [sx + 3, sy + 0.5], [mx + 2.5, my], [hx + 1.6, hy - 1.5], [hx + 1.8, hy + 2.2], [mx - 2.5, my + 2], [sx - 3.5, sy + 6]], sleeve, { lw: 1.1 }); }
  if (lk.cuff) rr(ctx, hx - 3, hy - 2.6, 4, 5, 1, lk.cuff, { lw: 0.6 });
  weaponFront(ctx, lk, hx + 1.5, hy, lunge);
  ell(ctx, hx + 1.5, hy, 2.4, 2.4, skin, { lw: 0.9 });
  if (lk.pack) { rr(ctx, -16, -40, 12, 18, 3, '#9a7a4a', { lw: 1.1 }); stroke(ctx, [[-16, -34], [-4, -34]], '#5a3a22', 1); stroke(ctx, [[-14, -40], [-2, -36]], '#5a3a22', 1); }
  ctx.restore();
}

// ---------- 多臂明王 ----------
export function drawDeity(ctx, lk, fr, lunge, opt = {}) {
  ctx.save(); ctx.scale(1.38, 1.38);
  if (lk.arms) { // 背後多臂（扇形）
    const n = lk.arms, skin = lk.skin || '#f1c9a0';
    for (let i = 0; i < n; i++) {
      const a = -2.5 + i / Math.max(1, n - 1) * 2.0, r = 22, x = Math.cos(a) * r, y = -34 + Math.sin(a) * r;
      blob(ctx, [[-2, -34], [2, -33], [x + 2, y + 2], [x - 2, y - 1]], sh(lk.sleeve || lk.robe, -0.15), { lw: 1 });
      ell(ctx, x, y, 2.4, 2.4, skin, { lw: 0.8 });
      const it = ['vajra', 'bell', 'flame', 'sword'][i % 4];
      if (it === 'vajra') { line(ctx, [[x - 4, y - 4], [x + 4, y + 4]], '#d8b860', 1.2); ell(ctx, x - 4, y - 4, 1.6, 1.6, '#d8b860', { lw: 0.6 }); ell(ctx, x + 4, y + 4, 1.6, 1.6, '#d8b860', { lw: 0.6 }); }
      else if (it === 'bell') ell(ctx, x, y - 4, 2.4, 3, '#d8b860', { lw: 0.7 });
      else if (it === 'flame') blob(ctx, [[x, y - 9], [x + 3, y - 3], [x, y - 1], [x - 3, y - 3]], '#ff8a3d', { lw: 0.6 });
      else line(ctx, [[x, y], [x + 1, y - 10]], '#e4e8ec', 1.2);
    }
  }
  drawPerson(ctx, { ...lk, outfit: lk.outfit || 'general' }, fr, lunge, opt);
  ctx.restore();
}

// ---------- 坐騎 ----------
export function drawHorse(ctx, col, fr, opt = {}) {
  const ph = fr / 4 * TAU, s = Math.sin(ph), c = Math.cos(ph), mane = opt.mane || '#2a1f18';
  // 後腳（遠）
  for (const [x0, k, far] of [[-15, s, 1], [13, -s, 1], [-12, -s, 0], [16, s, 0]]) {
    const kx = k * 4, col2 = far ? sh(col, -0.2) : col;
    blob(ctx, [[x0 - 3, -22], [x0 + 3, -22], [x0 + 2 + kx * 0.5, -10], [x0 + 1.5 + kx, -2], [x0 - 1.5 + kx, -2], [x0 - 2.5 + kx * 0.5, -10]], col2, { lw: 1 });
    rr(ctx, x0 - 2 + kx, -3, 4.5, 3, 1, '#2a2420', { lw: 0.8 });
  }
  // 尾
  blob(ctx, [[-22, -30], [-30, -26 + c * 2], [-31, -14 + c * 3], [-26, -18], [-23, -24]], mane, { lw: 1 });
  // 身
  blob(ctx, [[-22, -32], [-6, -35], [12, -34], [21, -28], [18, -18], [0, -17], [-19, -19]], col, { lw: 1.2 });
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(-2, -30, 14, 3, 0, 0, TAU); ctx.fill();
  // 頸 + 頭
  blob(ctx, [[12, -33], [20, -46], [26, -50], [31, -44], [24, -34], [20, -26]], col, { lw: 1.2 });
  blob(ctx, [[24, -50], [36, -45], [38, -40], [33, -38], [27, -42]], col, { lw: 1.1 });
  ell(ctx, 36, -40.5, 1.4, 1, '#17110c', { noLine: 1 });
  ctx.fillStyle = '#17110c'; ctx.beginPath(); ctx.arc(29, -46, 1.1, 0, TAU); ctx.fill();
  poly(ctx, [[24, -50], [25, -56], [27, -50]], col, { lw: 0.9 });
  blob(ctx, [[13, -36], [19, -48], [25, -52], [22, -44], [17, -34]], mane, { lw: 1 });
  // 鞍
  if (opt.saddle) { rr(ctx, -8, -38, 16, 6, 2, opt.saddle, { lw: 1 }); poly(ctx, [[-8, -33], [8, -33], [6, -22], [-6, -22]], sh(opt.saddle, -0.15), { lw: 0.9 }); ctx.strokeStyle = '#d8b860'; ctx.lineWidth = 0.8; ctx.strokeRect(-6, -31, 12, 7); }
  // 韁
  stroke(ctx, [[32, -42], [14, -46]], '#3a2a1a', 0.9);
}
export function drawRider(ctx, lk, fr, lunge, opt = {}) {
  if (opt.view != null && opt.view !== 2) {
    const back = opt.view >= 3, yaw = (opt.view === 1 || opt.view === 3) ? 0.7 : 0;
    if (back) drawAxisBeast(ctx, { kind: 'horse', robe: lk.horse || '#8b5c3f', mane: lk.mane || '#342d29' }, fr, opt.view);
    ctx.save(); ctx.translate(-yaw * 5, back ? -29 : -27);
    drawPerson(ctx, lk, fr, lunge, { mounted: true, view: opt.view });
    ctx.restore();
    if (!back) drawAxisBeast(ctx, { kind: 'horse', robe: lk.horse || '#8b5c3f', mane: lk.mane || '#342d29' }, fr, opt.view);
    return;
  }
  drawHorse(ctx, lk.horse || '#7a5232', fr, { saddle: lk.saddle || '#7a1e1a', mane: lk.mane });
  ctx.save(); ctx.translate(-1, -26);
  // 騎乘腳（側）
  rr(ctx, -2, -14, 6, 10, 2.5, lk.pants || '#e8dcc0', { lw: 1 }); blob(ctx, [[-2, -6], [5, -6], [6, -2], [-2, -2]], lk.shoe || '#2a2420', { lw: 0.9 });
  drawPerson(ctx, lk, fr, lunge, { mounted: true });
  ctx.restore();
}

// ---------- 四足獸 v2 ----------
function drawAxisBeast(ctx, lk, fr, view) {
  const back = view >= 3, yaw = (view === 1 || view === 3) ? 0.65 : 0;
  const stride = Math.sin(fr * Math.PI / 2);
  const c = lk.robe, light = lk.robe2 || sh(c, 0.24);
  const horse = lk.kind === 'horse', long = horse || lk.kind === 'deer';
  const dx = yaw * 14, top = long ? -28 : -17;
  const size = lk.kind === 'bear' || lk.kind === 'tiger' ? 1.18 : 1;
  for (const side of [-1, 1]) {
    const x = side * 7 * size + dx * 0.45, y = -Math.max(0, stride * side) * 4;
    rr(ctx, x - 2.7, top + 6, 5.4, y - top - 7, 1.8, sh(c, -0.14), { lw: 0.75 });
    ell(ctx, x + yaw, y - 0.7, 3.4, 1.8, horse ? '#2f2426' : c, { lw: 0.65 });
  }
  ell(ctx, -dx * 0.42, top + 7, 14 * size, long ? 13 : 10, c, { lw: 1 });
  if (back) {
    line(ctx, [[-2, top + 1], [3 + yaw * 6, top + 12], [2 + stride * 4, -6]], lk.mane || sh(c, -0.4), long ? 3.4 : 2.4);
    if (!yaw) return;
  }
  const x = dx, y = top - (long ? 9 : 4), ear = horse ? 8 : 6;
  if (long) ell(ctx, x - 3, y + 7, 7.3, 13, c, { lw: 0.85 }, -yaw);
  for (const side of [-1, 1]) poly(ctx, [[x + side * 4, y - 3], [x + side * (6 + ear * 0.3), y - ear - 5], [x + side * 8, y - 3]], c, { lw: 0.7 });
  ell(ctx, x, y, long ? 7.5 : 9 * size, long ? 9 : 7.8, c, { lw: 1 });
  if (back) return;
  ell(ctx, x + yaw * 3, y + 5, 4.8, 3.6, light, { lw: 0.7 });
  for (const side of [-1, 1]) ell(ctx, x + side * 3.4 + yaw, y - 1.6, 1.05, 1, '#302126', { noLine: true });
  if (lk.antler || lk.horn) for (const side of [-1, 1]) line(ctx, [[x + side * 4, y - 5], [x + side * 9, y - 14], [x + side * 13, y - 20]], '#b79965', 1.4);
}

export function drawBeast(ctx, lk, fr, lunge, opt = {}) {
  if (opt.view != null && opt.view !== 2) { drawAxisBeast(ctx, lk, fr, opt.view); return; }
  const ph = fr / 4 * TAU, s = Math.sin(ph), c = lk.robe, c2 = lk.robe2 || sh(c, 0.45), L = lk.len || 1, kind = lk.kind || 'wolf';
  const legH = kind === 'deer' ? 16 : kind === 'bear' || kind === 'boar' ? 9 : 12;
  const bodyY = -legH - 8;
  const legs = [[-12 * L, s, 1], [10 * L, -s, 1], [-9 * L, -s, 0], [13 * L, s, 0]];
  for (const [x0, k, far] of legs) {
    const kx = k * 3, col = far ? sh(c, -0.18) : c, w = kind === 'deer' ? 2.2 : kind === 'bear' ? 4.5 : 3.2;
    blob(ctx, [[x0 - w, bodyY + 2], [x0 + w, bodyY + 2], [x0 + w * 0.7 + kx, -2], [x0 - w * 0.7 + kx, -2]], col, { lw: 1 });
    ell(ctx, x0 + kx + 0.8, -1.2, w * 0.9 + 0.6, 1.6, kind === 'deer' ? '#3a2a1a' : sh(col, -0.25), { lw: 0.8 });
  }
  // 尾
  const tw = Math.sin(ph * 2) * 2;
  if (lk.tails) for (let i = 0; i < lk.tails; i++) { const a = -0.3 - i / Math.max(1, lk.tails - 1) * 1.5; const tx = -15 * L + Math.cos(a + Math.PI) * 20, ty = bodyY - 4 + Math.sin(a) * 20 + tw; blob(ctx, [[-14 * L, bodyY - 3], [tx - 2, ty - 3], [tx - 4, ty + 2], [tx + 3, ty + 3], [-12 * L, bodyY + 2]], i % 2 ? c : c2, { lw: 0.9 }); }
  else if (kind === 'deer') ell(ctx, -16 * L, bodyY - 4, 3, 2.5, '#f4ead4', { lw: 0.8 });
  else if (kind === 'boar' || kind === 'bear') ell(ctx, -16 * L, bodyY - 2, 2.5, 2, c, { lw: 0.8 });
  else blob(ctx, [[-14 * L, bodyY - 4], [-24 * L, bodyY - 10 + tw], [-27 * L, bodyY - 4 + tw], [-22 * L, bodyY], [-14 * L, bodyY + 1]], kind === 'tiger' ? c : c, { lw: 1 });
  // 翼
  if (lk.wings) { for (const k of [1, 0]) blob(ctx, [[-4, bodyY - 6], [-14, bodyY - 26 - k * 4 + s * 3], [-24, bodyY - 28 - k * 2 + s * 3], [-18, bodyY - 16], [-8, bodyY - 4]], k ? sh(lk.wings, -0.15) : lk.wings, { lw: 1 }); }
  // 身
  const bw = (kind === 'bear' ? 19 : kind === 'boar' ? 18 : 17) * L, bh = kind === 'bear' ? 11 : kind === 'deer' ? 7 : 8.5;
  blob(ctx, [[-bw, bodyY - bh * 0.3], [-bw * 0.6, bodyY - bh], [bw * 0.4, bodyY - bh * 1.05], [bw, bodyY - bh * 0.5], [bw * 0.9, bodyY + bh * 0.6], [0, bodyY + bh * 0.7], [-bw * 0.9, bodyY + bh * 0.5]], c, { lw: 1.2 });
  blob(ctx, [[-bw * 0.6, bodyY + bh * 0.2], [bw * 0.7, bodyY + bh * 0.1], [bw * 0.5, bodyY + bh * 0.65], [-bw * 0.5, bodyY + bh * 0.6]], c2, { lw: 0, noLine: 1 });
  if (lk.stripes) { ctx.strokeStyle = OC; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; for (let i = -3; i <= 3; i++) { const x = i * bw / 4; ctx.beginPath(); ctx.moveTo(x - 1, bodyY - bh * 0.95); ctx.quadraticCurveTo(x + 2, bodyY - bh * 0.3, x - 1, bodyY + bh * 0.1); ctx.stroke(); } }
  if (lk.spots) { ctx.fillStyle = 'rgba(255,250,235,.8)'; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(i * bw / 4.5, bodyY - bh * 0.4 + (i & 1) * 2.5, 1.5, 1.1, 0, 0, TAU); ctx.fill(); } }
  if (kind === 'boar') { ctx.strokeStyle = OC; ctx.lineWidth = 1; for (let i = -4; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 4, bodyY - bh); ctx.lineTo(i * 4 - 1.5, bodyY - bh - 3); ctx.stroke(); } }
  // 頭
  const hx0 = bw * 0.95, hy = bodyY - bh * (kind === 'deer' ? 1.9 : 0.9);
  if (kind === 'deer' || kind === 'horse') blob(ctx, [[bw * 0.55, bodyY - bh * 0.6], [hx0, hy - 3], [hx0 + 4, hy + 2], [bw * 0.8, bodyY]], c, { lw: 1.1 });
  const hr = kind === 'bear' ? 8 : kind === 'tiger' ? 8 : 6.5;
  blob(ctx, [[hx0 - hr * 0.8, hy - hr * 0.6], [hx0 + hr * 0.3, hy - hr * 0.9], [hx0 + hr * 0.9, hy - hr * 0.2], [hx0 + hr * (kind === 'bear' || kind === 'tiger' ? 1.4 : 1.9), hy + hr * 0.3], [hx0 + hr * 0.9, hy + hr * 0.8], [hx0 - hr * 0.6, hy + hr * 0.7]], c, { lw: 1.2 });
  const snx = hx0 + hr * (kind === 'bear' || kind === 'tiger' ? 1.35 : 1.85);
  ell(ctx, snx, hy + hr * 0.3, 1.5, 1.2, OC, { noLine: 1 });
  if (kind === 'tiger' || kind === 'wolf' || kind === 'fox') { ell(ctx, hx0 + hr * 0.7, hy + hr * 0.55, hr * 0.6, hr * 0.35, c2, { lw: 0, noLine: 1 }); }
  if (kind === 'tiger') { ctx.strokeStyle = OC; ctx.lineWidth = 1.1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(hx0 - hr * 0.2 + i * 2.5, hy - hr * 0.85); ctx.lineTo(hx0 + i * 2.5, hy - hr * 0.4); ctx.stroke(); } }
  // 耳 / 角
  if (kind === 'bear') { ell(ctx, hx0 - hr * 0.3, hy - hr * 0.9, 2.6, 2.6, c, { lw: 1 }); }
  else if (kind !== 'boar') poly(ctx, [[hx0 - hr * 0.5, hy - hr * 0.6], [hx0 - hr * 0.3, hy - hr * 1.6], [hx0 + hr * 0.15, hy - hr * 0.75]], c, { lw: 1 });
  if (kind === 'boar') { stroke(ctx, [[snx - 2, hy + hr * 0.6], [snx + 1, hy - 1]], '#f4ead4', 1.6); }
  if (lk.antler) { ctx.lineCap = 'round'; for (const k of [0, 1]) { const ox = hx0 - 2 + k * 3; line(ctx, [[ox, hy - hr * 0.7], [ox - 3, hy - hr * 2.6], [ox - 8, hy - hr * 3.3]], '#a07a4a', 1.4); line(ctx, [[ox - 2, hy - hr * 1.8], [ox + 3, hy - hr * 2.6]], '#a07a4a', 1.2); line(ctx, [[ox - 5, hy - hr * 2.9], [ox - 4, hy - hr * 3.6]], '#a07a4a', 1.1); } }
  if (lk.horn) { poly(ctx, [[hx0, hy - hr * 0.7], [hx0 + 4, hy - hr * 2.2], [hx0 + 2, hy - hr * 0.6]], '#e8dcc0', { lw: 0.9 }); poly(ctx, [[hx0 - 3, hy - hr * 0.7], [hx0 - 2, hy - hr * 2.1], [hx0 - 0.5, hy - hr * 0.6]], '#d8ccb0', { lw: 0.9 }); }
  if (lk.mane) blob(ctx, [[hx0 - hr * 0.9, hy - hr * 0.5], [hx0 - hr * 1.6, hy + hr * 0.4], [hx0 - hr * 1.2, hy + hr * 1.5], [hx0 - hr * 0.3, hy + hr * 0.8]], lk.mane, { lw: 1 });
  // 眼
  ctx.fillStyle = lk.eye || '#c8302c'; ctx.beginPath(); ctx.ellipse(hx0 + hr * 0.35, hy - hr * 0.15, 1.3, 1.1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(hx0 + hr * 0.35, hy - hr * 0.3, 0.6, 0.6);
}

// ---------- 車輛 ----------
export function drawCart(ctx, lk, fr, lunge, opt = {}) {
  if (opt.view === 0 || opt.view === 4) {
    const back = opt.view === 4, metal = lk.trim || '#b8955f';
    for (const dx of [-23, 23]) rr(ctx, dx - 5, -19, 10, 18, 3, '#4c352c', { lw: 1 });
    ctx.save(); ctx.translate(0, -16); ctx.scale(0.73, 0.73);
    drawPerson(ctx, { outfit: 'general', robe: lk.shell ? '#93493b' : '#9f6844', armor: metal, hat: 'helmet', hatC: metal, beard: lk.shell ? '#292425' : '#e9ded0', fullBeard: true, wpn: 'none' }, fr, lunge, { mounted: true, view: opt.view });
    ctx.restore();
    rr(ctx, -23, -31, 46, 22, 6, lk.robe, { lw: 1.4 });
    rr(ctx, -23, -17, 46, 7, 2, lk.robe2, { lw: 1 });
    for (let i = -2; i <= 2; i++) ell(ctx, i * 7, -26, 2.5, 2.5, lk.shell ? metal : '#372e36', { lw: 0.75 });
    if (!back) ell(ctx, 0, -18, 7, 5, lk.shell ? '#c9a365' : lk.acc, { lw: 1 });
    return;
  }
  if (opt.view === 1 || opt.view === 3) {
    ctx.scale(0.77, 1);
    ctx.transform(1, opt.view === 3 ? -0.23 : 0.23, 0, 1, 0, 0);
    if (opt.view === 3) ctx.translate(0, -9);
  }
  const t = fr / 4 * TAU;
  const wheel = (x, y, r) => { ell(ctx, x, y, r, r, '#5a3a22', { lw: 1.3 }); ell(ctx, x, y, r * 0.35, r * 0.35, '#3a2418', { lw: 0.9 }); ctx.save(); ctx.translate(x, y); ctx.rotate(t); ctx.strokeStyle = OC; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke(); } ctx.restore(); };
  if (lk.shell) { // 龜甲車：龜船式甲板 + 龍頭
    wheel(-18, -9, 9);
    ctx.save(); ctx.translate(-3, -32); ctx.scale(0.77, 0.77);
    drawPerson(ctx, { outfit: 'general', robe: '#883d32', armor: '#b78b54', hat: 'general', hatC: '#6e3136', acc: '#d7a751', beard: '#292425', fullBeard: true, wpn: 'bow', bowC: '#b89560', expr: 'stern' }, fr, lunge, { mounted: true });
    ctx.restore();
    blob(ctx, [[-34, -16], [-30, -36], [-10, -48], [14, -48], [32, -36], [34, -16]], lk.robe, { lw: 1.4 });
    ctx.strokeStyle = sh(lk.robe, -0.4); ctx.lineWidth = 1;
    for (const [x, y] of [[-18, -36], [-2, -42], [14, -38], [-8, -26], [8, -26], [24, -26], [-24, -24]]) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 4.5); } ctx.closePath(); ctx.stroke(); }
    ctx.fillStyle = '#e8dcc0'; for (let i = 0; i < 9; i++) { const x = -26 + i * 6.5, y = -40 - Math.sin(i / 8 * Math.PI) * 8; ctx.beginPath(); ctx.moveTo(x - 1.5, y + 2); ctx.lineTo(x, y - 3); ctx.lineTo(x + 1.5, y + 2); ctx.fill(); }
    rr(ctx, -34, -20, 68, 6, 2, lk.robe2 || '#7a5232', { lw: 1.2 });
    for (let i = 0; i < 5; i++) ell(ctx, -24 + i * 12, -17, 2, 2, '#2a1a12', { lw: 0.6 });
    if (lk.trim) {
      stroke(ctx, [[-30, -23], [-10, -28], [26, -23]], lk.trim, 2.4, true);
      for (const x of [-22, -10, 2, 14, 25]) ell(ctx, x, -20, 1.5, 1.5, lk.trim, { noLine: 1 });
    }
    if (lk.eliteCart) poly(ctx, [[-26, -42], [-22, -61], [-15, -46], [10, -48], [18, -57], [22, -42]], lk.trim, { lw: 1 });
    // 龍頭
    blob(ctx, [[30, -30], [40, -40], [48, -38], [50, -31], [44, -26], [34, -24]], '#c9a24a', { lw: 1.2 });
    ctx.fillStyle = '#c8302c'; ctx.beginPath(); ctx.ellipse(47, -29, 3, 1.6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = OC; ctx.beginPath(); ctx.arc(43, -36, 1.2, 0, TAU); ctx.fill();
    line(ctx, [[40, -40], [38, -47]], '#e8dcc0', 1.2);
    wheel(18, -9, 9);
  } else { // 雷戰車：火車式箭筒 + 雷珠
    wheel(-18, -9, 9);
    rr(ctx, -30, -24, 60, 10, 2, lk.robe2 || '#5a3a22', { lw: 1.3 });
    ctx.save(); ctx.translate(-14, -25); ctx.scale(0.75, 0.75);
    drawPerson(ctx, { outfit: 'monk', robe: '#a55e35', sash: '#574c57', hat: 'helmet', hatC: '#b68844', acc: lk.acc, beard: '#e9ded0', longBeard: true, wpn: 'none', expr: 'stern' }, fr, lunge, { mounted: true });
    ctx.restore();
    ctx.save(); ctx.translate(9, -26); ctx.rotate(-0.42);
    rr(ctx, -22, -24, 40, 26, 2, lk.robe, { lw: 1.3 });
    ctx.fillStyle = OC; for (let r = 0; r < 4; r++) for (let q = 0; q < 7; q++) { ctx.beginPath(); ctx.arc(-17 + q * 5.6, -19 + r * 6, 1.8, 0, TAU); ctx.fill(); }
    ctx.fillStyle = lk.acc || '#b8c8ff'; for (let r = 0; r < 4; r++) for (let q = 0; q < 7; q++) if ((r + q) % 3 === 0) { ctx.beginPath(); ctx.arc(-17 + q * 5.6, -19 + r * 6, 0.9, 0, TAU); ctx.fill(); }
    ctx.restore();
    line(ctx, [[-28, -24], [-40, -18]], '#5a3a22', 2);
    for (let i = 0; i < (lk.eliteCart ? 3 : 2); i++) {
      const x = 6 + i * 10, top = -72 + i * 3;
      line(ctx, [[x + 8, -34], [x - 3, top + 7]], '#9c775d', 2.2);
      poly(ctx, [[x - 8, top - 3], [x - 1, top - 5], [x + 6, top + 5], [x, top + 10]], lk.acc || '#b8c8ff', { lw: 1 });
      stroke(ctx, [[x - 6, top], [x - 2, top - 2], [x + 3, top + 5]], '#f5f1e7', 1.1);
    }

    wheel(18, -9, 9);
  }
}

// ---------- 石人 / 龍 / 其他 ----------
export function drawGolem(ctx, lk, fr) {
  const s = Math.sin(fr / 4 * TAU), c = lk.robe;
  for (const k of [s, -s]) blob(ctx, [[k * 4 - 8, -18], [k * 4 + 2, -18], [k * 5 + 3, -1], [k * 5 - 9, -1]], sh(c, -0.12), { lw: 1.2 });
  blob(ctx, [[-20, -50], [-4, -58], [18, -54], [24, -36], [18, -16], [-16, -14], [-24, -32]], c, { lw: 1.4 });
  ctx.strokeStyle = sh(c, -0.4); ctx.lineWidth = 1; for (const [a, b, d, e] of [[-10, -50, -4, -38], [6, -48, 12, -30], [-16, -30, -6, -22]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo((a + d) / 2 + 3, (b + e) / 2); ctx.lineTo(d, e); ctx.stroke(); }
  blob(ctx, [[-30, -48], [-20, -50], [-18, -30], [-26, -24], [-32, -32]], sh(c, 0.08), { lw: 1.2 });
  blob(ctx, [[18, -50], [30, -46], [32, -30], [24, -26], [20, -36]], sh(c, 0.02), { lw: 1.2 });
  blob(ctx, [[-9, -58], [7, -62], [12, -54], [6, -48], [-8, -49]], sh(c, 0.12), { lw: 1.2 });
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = lk.eye || '#ffb050'; ctx.beginPath(); ctx.ellipse(0, -55, 2, 1.3, 0, 0, TAU); ctx.ellipse(7, -55, 1.7, 1.2, 0, 0, TAU); ctx.fill(); ctx.restore();
  if (lk.moss) { ctx.fillStyle = 'rgba(90,130,60,.75)'; for (const [x, y, r] of [[-12, -52, 5], [10, -55, 4], [-22, -46, 4], [22, -44, 3]]) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, TAU); ctx.fill(); } }
}
export function drawDragon(ctx, lk, fr) {
  const t = fr / 4 * TAU, c = lk.robe, c2 = lk.robe2 || sh(c, 0.35);
  const pts = []; for (let i = 0; i <= 14; i++) pts.push([-40 + i * 6, -22 - Math.sin(t + i * 0.6) * 8 - i * 1.6]);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); };
  path(); ctx.strokeStyle = OC; ctx.lineWidth = 17; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 14; ctx.stroke(); ctx.strokeStyle = c2; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = sh(c, -0.3); ctx.lineWidth = 0.8; for (let i = 1; i < 14; i++) { const [x, y] = pts[i]; ctx.beginPath(); ctx.arc(x, y - 3, 3, 0.3, Math.PI - 0.3); ctx.stroke(); }
  for (let i = 2; i < 14; i += 2) { const [x, y] = pts[i]; poly(ctx, [[x - 2, y - 6], [x, y - 11], [x + 2, y - 6]], c2, { lw: 0.7 }); }
  for (const i of [4, 10]) { const [x, y] = pts[i]; line(ctx, [[x, y + 5], [x + 2, y + 12]], c, 2); for (let k = -1; k <= 1; k++) stroke(ctx, [[x + 2, y + 12], [x + 2 + k * 2, y + 15]], '#e8dcc0', 1); }
  const [hx0, hy] = pts[14];
  blob(ctx, [[hx0 - 6, hy - 6], [hx0 + 6, hy - 8], [hx0 + 16, hy - 4], [hx0 + 20, hy + 2], [hx0 + 10, hy + 6], [hx0 - 4, hy + 6]], c, { lw: 1.2 });
  blob(ctx, [[hx0 + 4, hy + 4], [hx0 + 18, hy + 3], [hx0 + 14, hy + 9], [hx0 + 4, hy + 8]], c2, { lw: 1 });
  line(ctx, [[hx0 - 1, hy - 6], [hx0 - 8, hy - 18], [hx0 - 12, hy - 20]], '#e8dcc0', 1.4); line(ctx, [[hx0 + 3, hy - 7], [hx0 + 1, hy - 20]], '#e8dcc0', 1.4);
  stroke(ctx, [[hx0 + 18, hy + 1], [hx0 + 30, hy - 4], [hx0 + 34, hy + 4]], c2, 1, true); stroke(ctx, [[hx0 + 16, hy + 6], [hx0 + 26, hy + 14], [hx0 + 32, hy + 12]], c2, 1, true);
  blob(ctx, [[hx0 - 6, hy - 4], [hx0 - 16, hy + 2], [hx0 - 10, hy + 8], [hx0 - 2, hy + 4]], lk.mane || c2, { lw: 1 });
  ctx.fillStyle = lk.eye || '#ffd36a'; ctx.beginPath(); ctx.ellipse(hx0 + 8, hy - 3, 2, 1.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = OC; ctx.fillRect(hx0 + 8, hy - 4, 1, 2.4);
}
export function drawTurtle(ctx, lk, fr) {
  const s = Math.sin(fr / 4 * TAU);
  for (const k of [s, -s]) blob(ctx, [[k * 6 - 12, -10], [k * 6 - 4, -10], [k * 7 - 3, -1], [k * 7 - 13, -1]], lk.skin || '#7aa07a', { lw: 1 });
  blob(ctx, [[14, -14], [22, -20], [28, -16], [26, -10], [16, -8]], lk.skin || '#7aa07a', { lw: 1.1 });
  ctx.fillStyle = OC; ctx.beginPath(); ctx.arc(24, -16, 1, 0, TAU); ctx.fill();
  blob(ctx, [[-20, -10], [-16, -24], [0, -30], [16, -24], [20, -10]], lk.robe, { lw: 1.3 });
  ctx.strokeStyle = sh(lk.robe, -0.4); ctx.lineWidth = 1; for (const [x, y] of [[-8, -20], [6, -21], [-1, -13], [-13, -13], [12, -13]]) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ctx.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 3.5); } ctx.closePath(); ctx.stroke(); }
  rr(ctx, -21, -12, 42, 4, 2, sh(lk.robe, 0.2), { lw: 1 });
}
export function drawSeahorse(ctx, lk, fr) {
  const b = Math.sin(fr / 4 * TAU) * 2;
  ctx.save(); ctx.translate(0, b - 4);
  blob(ctx, [[-2, -2], [-10, -10], [-8, -26], [0, -40], [8, -44], [12, -38], [6, -30], [4, -18], [8, -8], [2, 0]], lk.robe, { lw: 1.3 });
  for (let i = 0; i < 6; i++) stroke(ctx, [[-6 + i * 0.5, -10 - i * 5], [-1 + i * 0.6, -10 - i * 5]], sh(lk.robe, -0.3), 0.8);
  blob(ctx, [[8, -44], [20, -42], [22, -38], [10, -38]], lk.robe, { lw: 1.1 });
  blob(ctx, [[-8, -30], [-18, -28], [-16, -20], [-8, -22]], lk.robe2 || '#bfe3e8', { lw: 1 });
  blob(ctx, [[4, -44], [0, -52], [6, -48]], lk.robe2 || '#bfe3e8', { lw: 0.9 });
  ctx.fillStyle = OC; ctx.beginPath(); ctx.arc(10, -42, 1.3, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(10, -43, 0.6, 0.6);
  ctx.restore();
}
export function drawMoth(ctx, lk, fr) {
  const f = Math.sin(fr / 4 * TAU), c = lk.robe;
  ctx.save(); ctx.translate(0, -34 + f * 3);
  for (const k of [-1, 1]) { blob(ctx, [[0, -2], [k * 12, -16 - f * 6], [k * 26, -14 - f * 6], [k * 22, 0], [k * 6, 2]], c, { lw: 1.1 }); blob(ctx, [[0, 2], [k * 16, 6], [k * 14, 14], [k * 4, 8]], sh(c, -0.15), { lw: 1 }); ell(ctx, k * 15, -8 - f * 4, 3.5, 3, lk.robe2 || '#f4e4c0', { lw: 0.7 }); }
  ell(ctx, 0, 2, 3.6, 10, sh(c, -0.3), { lw: 1 });
  stroke(ctx, [[1, -8], [5, -16]], OC, 0.8); stroke(ctx, [[-1, -8], [-5, -16]], OC, 0.8);
  ctx.restore();
}
export function drawSnake(ctx, lk, fr) {
  const t = fr / 4 * TAU, c = lk.robe, pts = [];
  for (let i = 0; i <= 10; i++) pts.push([-26 + i * 5, -6 - Math.sin(t + i * 0.9) * 4]);
  ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.lineCap = 'round'; ctx.strokeStyle = OC; ctx.lineWidth = 9.5; ctx.stroke(); ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = sh(c, 0.35); ctx.lineWidth = 2.5; ctx.stroke();
  const [x, y] = pts[10]; blob(ctx, [[x - 3, y - 4], [x + 6, y - 8], [x + 11, y - 5], [x + 9, y], [x - 2, y + 1]], c, { lw: 1 });
  ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.arc(x + 5, y - 5, 1.2, 0, TAU); ctx.fill();
  stroke(ctx, [[x + 11, y - 3], [x + 15, y - 2], [x + 16, y - 4]], '#c8302c', 0.8);
}
export function drawGhost(ctx, lk, fr) {
  const f = Math.sin(fr / 4 * TAU) * 3;
  ctx.save(); ctx.translate(0, f - 8); ctx.globalAlpha = 0.92;
  blob(ctx, [[-13, -8], [-15, -34], [-4, -50], [10, -48], [15, -34], [13, -8], [7, -2], [2, -8], [-3, -1], [-8, -7]], lk.robe, { lw: 1.2 });
  ctx.fillStyle = OC; ctx.beginPath(); ctx.ellipse(-2, -34, 2.4, 3.4, 0, 0, TAU); ctx.ellipse(7, -34, 2, 3, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(3, -25, 3, 2, 0, 0, TAU); ctx.fill();
  ctx.restore();
}
export function drawBird(ctx, lk, fr) {
  const f = Math.sin(fr / 4 * TAU), c = lk.robe;
  ctx.save(); ctx.translate(0, -36 + f * 2);
  blob(ctx, [[-2, -2], [-14, -16 - f * 10], [-28, -18 - f * 10], [-16, -2], [-6, 4]], sh(c, -0.15), { lw: 1 });
  blob(ctx, [[-12, 0], [0, -6], [12, -4], [14, 2], [2, 7], [-10, 5]], c, { lw: 1.2 });
  blob(ctx, [[-12, 2], [-24, 2], [-26, 8], [-12, 6]], sh(c, -0.25), { lw: 1 });
  blob(ctx, [[10, -6], [18, -10], [22, -5], [18, 0], [12, 0]], c, { lw: 1.1 });
  poly(ctx, [[21, -6], [28, -4], [21, -2]], '#e7b24a', { lw: 0.8 });
  blob(ctx, [[2, -2], [10, -18 - f * 10], [22, -20 - f * 10], [12, -4]], c, { lw: 1 });
  ctx.fillStyle = OC; ctx.beginPath(); ctx.arc(18, -6, 1.1, 0, TAU); ctx.fill();
  ctx.restore();
}
