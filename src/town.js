// 主地圖：漢陽城（可以行動，搵 NPC 對話開啟各種功能）
import { dirIndex, LOCAL } from './render.js';
import { M, mercName, CITIES } from './rules.js';

export const NPCS = [
  { key: 'story', name: '主線書吏', bld: '主線公所', x: 700, y: 300, line: '睇下教官同千年湖有咩委託。' },
  { key: 'go', name: '驛站仲介人', bld: '驛站', x: 1020, y: 640, look: { robe: '#5a3a2a', hat: 'gat', weapon: 'none', beard: true }, line: '要去邊度行商？路上山賊妖獸多，記得帶齊傭兵。' },
  { key: 'mercs', name: '傭兵營房', bld: '營房', x: 380, y: 300, look: { robe: '#3a4a6a', hat: 'helmet', weapon: 'spear', armor: '#4a5a6a' }, line: '傭兵嘅裝備、技能、轉職都喺度安排。' },
  { key: 'hire', name: '訓練所教官', bld: '訓練所', x: 1020, y: 300, look: { robe: '#6a3a1a', hat: 'headband', weapon: 'sword', armor: '#7a4a2a' }, line: '朝鮮訓練所，想招募邊位傭兵？' },
  { key: 'fuse', name: '合成術士', bld: '合成所', x: 380, y: 640, look: { robe: '#4a2a6a', hat: 'taoist', weapon: 'fan', cape: '#2a1a4a' }, line: '收服咗嘅怪物傭兵，可以喺度合成更強嘅傭兵。' },
  { key: 'market', name: '市場商人', bld: '市場', x: 700, y: 640, look: { robe: '#8a6a2a', hat: 'gat', weapon: 'abacus', cape: '#c0a060' }, line: '本地特產、兵器、材料，買賣都喺度。' },
  { key: 'store', name: '倉庫管理人', bld: '倉庫', x: 1120, y: 845, look: { robe: '#5a5a4a', hat: 'jeongjagwan', weapon: 'none' }, line: '你嘅戰利品都存喺度，要賣就搵我。' },
];
const BOUNDS = { x0: 120, y0: 120, x1: 1280, y1: 860 };
const SMALL = ['story', 'go', 'market', 'mercs', 'hire'];
export const activeNpcs = () => (CITIES[town.city]?.big ? NPCS : NPCS.filter(n => SMALL.includes(n.key)));
export const town = { on: false, city: '漢陽', x: 700, y: 470, face: 1, dir: 0, moving: false, anim: 0, near: null, followers: [], t: 0 };

export function enterTown(party) {
  Object.assign(town, { on: true, x: 700, y: 470, dir: 0, near: null, t: 0 });
  town.followers = party.slice(0, 4).map((id, i) => ({ id, x: 700 - 30 * (i + 1), y: 470 + 10 * i, face: 1, dir: 0, anim: 0 }));
}

export function updateTown(dt, mx, my) {
  town.t += dt;
  const l = Math.hypot(mx, my); town.moving = l > 0.1;
  if (town.moving) {
    const s = 170 * Math.min(1, l) / l;
    town.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, town.x + mx * s * dt));
    town.y = Math.max(BOUNDS.y0, Math.min(BOUNDS.y1, town.y + my * s * dt));
    town.anim += dt * 2.5; town.dir = dirIndex(mx, my); if (Math.abs(mx) > 0.1) town.face = mx < 0 ? -1 : 1;
  }
  let lead = town;
  for (const f of town.followers) {
    const dx = lead.x - f.x, dy = lead.y - f.y, d = Math.hypot(dx, dy);
    f.moving = d > 40;
    if (d > 36) { f.x += dx / d * (d - 36) * Math.min(1, dt * 6); f.y += dy / d * (d - 36) * Math.min(1, dt * 6); f.anim += dt * 2; f.face = dx < 0 ? -1 : 1; f.dir = dirIndex(dx, dy); }
    lead = f;
  }
  town.near = activeNpcs().find(n => (n.x - town.x) ** 2 + (n.y + 30 - town.y) ** 2 < 75 * 75) || null;
}

// tap/click on an NPC from anywhere: walk target
export function npcAt(wx, wy) { return activeNpcs().find(n => Math.abs(n.x - wx) < 40 && wy > n.y - 90 && wy < n.y + 20) || null; }

// ---------------- 水墨畫風城鎮 ----------------
const TAU = Math.PI * 2;
const NPC_LOOK = {
  story: { body: 'human', outfit: 'dopo', robe: '#8a392e', hat: 'scholar', hatC: '#302734', wpn: 'abacus', goreum: '#d7ab60' },
  go: { body: 'human', outfit: 'durumagi', robe: '#6a4a32', hat: 'gat', wpn: 'abacus', beard: '#1b1713', expr: 'calm', goreum: '#3a2a1a' },
  mercs: { body: 'human', outfit: 'armor', robe: '#3d5a98', hat: 'helmet', hatC: '#2b2b33', acc: '#c8302c', wpn: 'spear', expr: 'stern' },
  hire: { body: 'human', outfit: 'general', robe: '#7a3a1a', armor: '#9a9fa8', hat: 'general', hatC: '#3a3a44', acc: '#c8302c', wpn: 'sword', beard: '#1b1713', expr: 'stern' },
  fuse: { body: 'human', outfit: 'dopo', robe: '#4a2a6a', belt: '#d8a73a', hat: 'jeongja', hatC: '#1b1713', wpn: 'fan', fanC: '#c8b8e8', cape: '#2a1a4a', beard: '#e8e2d8', longBeard: 1, expr: 'calm' },
  market: { body: 'human', outfit: 'jeogori', robe: '#b8903a', pants: '#e8dcc0', hat: 'band', hatC: '#e8dcc0', wpn: 'abacus', pack: 1, expr: 'kind' },
  store: { body: 'human', outfit: 'durumagi', robe: '#6a6a58', hat: 'jeongja', hatC: '#1b1713', wpn: 'none', beard: '#3a3330', expr: 'calm' },
};
for (const k in NPC_LOOK) NPC_LOOK[k].key = 'npc' + k;
const PEDDLER = null;
const NPC_ORIGINAL = { story: 'guU08', go: 'guU00', mercs: 'guU01', hire: 'guU87', fuse: 'guU36', market: 'guU94', store: 'guU00' };
function inkLine(ctx, pts, w, col = 'rgba(23,17,12,.85)') { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
function grad(ctx, x0, y0, x1, y1, a, b) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
// 韓屋：石基、柱、白牆、窗櫺、丹青、曲線瓦頂、招牌
function hanok(ctx, x, y, w, sign, roofC = '#3a3e48') {
  const h = 74;
  ctx.fillStyle = 'rgba(23,17,12,.22)'; ctx.beginPath(); ctx.ellipse(x + 6, y + 6, w * 0.62, 16, 0, 0, TAU); ctx.fill();
  // 石基
  ctx.fillStyle = grad(ctx, 0, y - 12, 0, y + 6, '#b6ab98', '#8a8070'); ctx.beginPath(); ctx.roundRect(x - w / 2 - 10, y - 12, w + 20, 16, 2); ctx.fill(); inkLine(ctx, [[x - w / 2 - 10, y - 12], [x + w / 2 + 10, y - 12]], 1.4);
  ctx.strokeStyle = 'rgba(23,17,12,.35)'; ctx.lineWidth = 1; for (let i = 0; i < 8; i++) { const sx = x - w / 2 - 6 + i * (w + 12) / 8; ctx.beginPath(); ctx.moveTo(sx, y - 12); ctx.lineTo(sx + 3, y + 4); ctx.stroke(); }
  // 牆
  ctx.fillStyle = grad(ctx, x - w / 2, 0, x + w / 2, 0, '#f6efe0', '#ddd2bc'); ctx.fillRect(x - w / 2, y - 12 - h, w, h);
  const bays = 4, bw = w / bays;
  for (let i = 0; i < bays; i++) {
    const bx = x - w / 2 + i * bw;
    if (i === 1 || i === 2) { // 門
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(bx + 6, y - 12 - h + 18, bw - 12, h - 18);
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 1; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(bx + 6 + k * (bw - 12) / 4, y - 12 - h + 18); ctx.lineTo(bx + 6 + k * (bw - 12) / 4, y - 12); ctx.stroke(); }
      for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.moveTo(bx + 6, y - 12 - h + 18 + k * (h - 18) / 5); ctx.lineTo(bx + bw - 6, y - 12 - h + 18 + k * (h - 18) / 5); ctx.stroke(); }
    } else { // 窗（韓紙）
      ctx.fillStyle = '#fbf6ea'; ctx.fillRect(bx + 8, y - 12 - h + 22, bw - 16, 26); ctx.strokeStyle = '#7a5232'; ctx.lineWidth = 1;
      for (let k = 0; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(bx + 8 + k * (bw - 16) / 4, y - 12 - h + 22); ctx.lineTo(bx + 8 + k * (bw - 16) / 4, y - 12 - h + 48); ctx.stroke(); }
      for (let k = 0; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(bx + 8, y - 12 - h + 22 + k * 26 / 3); ctx.lineTo(bx + bw - 8, y - 12 - h + 22 + k * 26 / 3); ctx.stroke(); }
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,190,100,.18)'; ctx.fillRect(bx + 8, y - 12 - h + 22, bw - 16, 26); ctx.restore();
    }
  }
  // 柱 + 樑 + 丹青
  for (let i = 0; i <= bays; i++) { const px = x - w / 2 + i * bw; ctx.fillStyle = grad(ctx, px - 4, 0, px + 4, 0, '#8a5a32', '#5a3a22'); ctx.fillRect(px - 4, y - 14 - h, 8, h + 2); inkLine(ctx, [[px - 4, y - 14 - h], [px - 4, y - 12]], 1); inkLine(ctx, [[px + 4, y - 14 - h], [px + 4, y - 12]], 1); }
  ctx.fillStyle = '#2e6f5a'; ctx.fillRect(x - w / 2 - 4, y - 14 - h - 8, w + 8, 8); ctx.fillStyle = '#b8372b'; ctx.fillRect(x - w / 2 - 4, y - 14 - h - 3, w + 8, 3);
  ctx.fillStyle = '#e8c860'; for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.arc(x - w / 2 + 4 + i * (w - 8) / 11, y - 14 - h - 5, 1.6, 0, TAU); ctx.fill(); }
  // 屋頂
  const ry = y - 14 - h - 8, ov = 40;
  const roof = () => { ctx.beginPath(); ctx.moveTo(x - w / 2 - ov, ry + 4); ctx.quadraticCurveTo(x - w / 2 - ov + 10, ry - 4, x - w / 2 - 6, ry - 26); ctx.lineTo(x + w / 2 + 6, ry - 26); ctx.quadraticCurveTo(x + w / 2 + ov - 10, ry - 4, x + w / 2 + ov, ry + 4); ctx.quadraticCurveTo(x, ry - 8, x - w / 2 - ov, ry + 4); ctx.closePath(); };
  roof(); ctx.fillStyle = grad(ctx, 0, ry - 26, 0, ry + 4, roofC, '#1f2228'); ctx.fill();
  ctx.save(); roof(); ctx.clip(); ctx.strokeStyle = 'rgba(200,210,220,.25)'; ctx.lineWidth = 1.4;
  for (let i = -16; i <= 16; i++) { const tx = x + i * (w + ov * 2) / 32; ctx.beginPath(); ctx.moveTo(tx * 0.98 + x * 0.02, ry - 26); ctx.lineTo(tx + i * 1.2, ry + 6); ctx.stroke(); }
  ctx.restore(); roof(); ctx.strokeStyle = 'rgba(23,17,12,.9)'; ctx.lineWidth = 1.8; ctx.stroke();
  // 屋脊
  ctx.fillStyle = '#2a2c32'; ctx.beginPath(); ctx.roundRect(x - w / 2 - 6, ry - 32, w + 12, 8, 3); ctx.fill(); inkLine(ctx, [[x - w / 2 - 6, ry - 32], [x + w / 2 + 6, ry - 32]], 1.4);
  for (const s of [-1, 1]) { ctx.fillStyle = '#2a2c32'; ctx.beginPath(); ctx.moveTo(x + s * (w / 2 + 6), ry - 32); ctx.quadraticCurveTo(x + s * (w / 2 + 14), ry - 34, x + s * (w / 2 + 18), ry - 42); ctx.lineTo(x + s * (w / 2 + 10), ry - 24); ctx.closePath(); ctx.fill(); }
  // 招牌
  const sw = Math.max(64, sign.length * 18 + 22);
  ctx.fillStyle = '#4a2214'; ctx.beginPath(); ctx.roundRect(x - sw / 2, y - 14 - h + 2, sw, 20, 2); ctx.fill(); ctx.strokeStyle = '#d8a73a'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#f4d27a'; ctx.font = 'bold 14px "Noto Serif TC","Songti TC",serif'; ctx.textAlign = 'center'; ctx.fillText(sign, x, y - 14 - h + 17);
}
function pine(ctx, x, y, s = 1) {
  ctx.fillStyle = 'rgba(23,17,12,.18)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 2, 30 * s, 8 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 8 * s, y - 30 * s, x + 10 * s, y - 50 * s, x - 2 * s, y - 80 * s); ctx.stroke();
  ctx.lineWidth = 2.5 * s; ctx.beginPath(); ctx.moveTo(x + 2 * s, y - 40 * s); ctx.lineTo(x + 22 * s, y - 52 * s); ctx.moveTo(x - 2 * s, y - 56 * s); ctx.lineTo(x - 24 * s, y - 64 * s); ctx.stroke();
  for (const [ox, oy, r] of [[22, -54, 16], [-24, -66, 15], [-2, -84, 18], [10, -72, 13]]) { const g = ctx.createRadialGradient(x + ox * s, y + oy * s - 3, 2, x + ox * s, y + oy * s, r * s * 1.2); g.addColorStop(0, 'rgba(70,100,70,.85)'); g.addColorStop(1, 'rgba(30,45,30,.9)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + ox * s, y + oy * s, r * s * 1.3, r * s * 0.55, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(23,17,12,.6)'; ctx.lineWidth = 1; ctx.stroke(); }
}
function lantern(ctx, x, y, t) {
  ctx.fillStyle = '#5a554c'; ctx.fillRect(x - 4, y - 28, 8, 28); ctx.fillRect(x - 11, y - 36, 22, 8); ctx.beginPath(); ctx.moveTo(x - 13, y - 36); ctx.lineTo(x, y - 47); ctx.lineTo(x + 13, y - 36); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const f = 1 + Math.sin(t * 7 + x) * 0.05; const g = ctx.createRadialGradient(x, y - 32, 0, x, y - 32, 80 * f); g.addColorStop(0, 'rgba(255,170,80,.28)'); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - 80, y - 112, 160, 160); ctx.restore();
  ctx.fillStyle = '#ffcf7a'; ctx.fillRect(x - 6, y - 34, 12, 4);
}
function jars(ctx, x, y) { for (const [ox, r] of [[0, 9], [14, 7], [-12, 6]]) { ctx.fillStyle = 'rgba(23,17,12,.2)'; ctx.beginPath(); ctx.ellipse(x + ox + 3, y + 2, r, r * 0.35, 0, 0, TAU); ctx.fill(); const g = ctx.createLinearGradient(x + ox - r, 0, x + ox + r, 0); g.addColorStop(0, '#8a5a3a'); g.addColorStop(1, '#4a2e1e'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x + ox, y - r, r, r * 1.05, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(23,17,12,.8)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = '#3a2418'; ctx.fillRect(x + ox - r * 0.5, y - r * 2.1, r, 3); } }
function gate(ctx, x, y, name) {
  ctx.fillStyle = grad(ctx, 0, y - 60, 0, y, '#a89e8c', '#7a7266'); ctx.fillRect(x - 90, y - 60, 180, 60);
  ctx.strokeStyle = 'rgba(23,17,12,.4)'; ctx.lineWidth = 1; for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) ctx.strokeRect(x - 90 + c * 20 + (r % 2) * 10, y - 60 + r * 15, 20, 15);
  ctx.fillStyle = '#17110c'; ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x - 26, y - 34); ctx.quadraticCurveTo(x, y - 54, x + 26, y - 34); ctx.lineTo(x + 26, y); ctx.fill();
  hanok(ctx, x, y - 60, 130, name, '#3a3e48');
}
export function drawTown(ctx, W, H, blit, label, shadow, drawLocal, ink) {
  const { drawInkGround, drawInkPost, drawSprite, drawPaintedFigure, mercLook, inkTheme, inkShadow, drawOriginalTerrain, drawOriginalUnit, drawOriginalBuilding, spriteHeight } = ink;
  const camX = town.x - W / 2, camY = town.y - H / 2;
  if (!drawOriginalTerrain(ctx, 'town', camX, camY, W, H)) drawInkGround(ctx, inkTheme('漢陽'), camX, camY, W, H, town.t);
  ctx.save(); ctx.translate(-camX, -camY);
  // 石板路
  const road = (x, y, w, h) => { ctx.fillStyle = 'rgba(160,146,120,.55)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(23,17,12,.25)'; ctx.lineWidth = 1; const vert = h > w; for (let i = 0; i < (vert ? h : w) / 36; i++) { for (let j = 0; j < (vert ? w : h) / 30; j++) { const bx = vert ? x + j * 30 + (i % 2) * 15 : x + i * 36, by = vert ? y + i * 36 : y + j * 30 + (i % 2) * 15; ctx.strokeRect(bx, by, vert ? 30 : 36, vert ? 36 : 30); } } ctx.strokeStyle = 'rgba(23,17,12,.6)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); };
  road(140, 420, 1120, 100); road(650, 130, 100, 720);
  // 城牆
  ctx.fillStyle = grad(ctx, 0, 80, 0, 110, '#9a9080', '#7a7266');
  for (const [x, y, w, h] of [[80, 84, 1240, 22], [80, 874, 1240, 22], [80, 84, 22, 812], [1298, 84, 22, 812]]) { ctx.fillRect(x, y, w, h); ctx.strokeStyle = 'rgba(23,17,12,.7)'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, h); }
  ctx.fillStyle = '#4a463e'; for (let x = 80; x < 1320; x += 26) { ctx.fillRect(x, 74, 16, 10); ctx.fillRect(x, 864, 16, 10); }
  const ents = [];
  // 裝飾
  for (const [x, y, s] of [[200, 200, 1], [1200, 200, 1.1], [220, 790, 0.9], [1180, 800, 1], [560, 780, 0.8], [860, 190, 0.85]]) ents.push([y, () => pine(ctx, x, y, s)]);
  for (const [x, y] of [[620, 410], [780, 410], [620, 540], [780, 540]]) ents.push([y, () => lantern(ctx, x, y, town.t)]);
  for (const [x, y] of [[300, 520], [1100, 520], [520, 300]]) ents.push([y, () => jars(ctx, x, y)]);
  ents.push([880, () => gate(ctx, 700, 892, town.city === '漢陽' ? '崇禮門' : '城門')]);
  for (const n of activeNpcs()) {
    ents.push([n.y - 60, () => {
      if (drawOriginalBuilding(ctx, n.key, n.x, n.y - 40)) label(n.bld, n.x, n.y - 55, '#382b20', 13);
      else hanok(ctx, n.x, n.y - 40, 160, n.bld);
    }]);
    ents.push([n.y, () => {
      if (!drawOriginalUnit(ctx, NPC_ORIGINAL[n.key], n, town.t, 1, 60)) {
        inkShadow(ctx, n.x, n.y, 14);
        drawSprite(ctx, NPC_LOOK[n.key], n.x, n.y, 1, Math.floor(town.t * 1.5 + n.x) % 2 ? 0 : 2, { dir: 0 });
      }
      label(n.name, n.x, n.y + 20, town.near === n ? '#a8261c' : '#17110c', 13);
      if (town.near === n) { ctx.fillStyle = '#a8261c'; ctx.beginPath(); ctx.moveTo(n.x - 8, n.y - 92); ctx.lineTo(n.x + 8, n.y - 92); ctx.lineTo(n.x, n.y - 80); ctx.fill(); }
    }]);
  }
  function drawPartyMember(id, member) {
    const look = mercLook(id);
    if (drawOriginalUnit(ctx, id, member, town.t, 1, spriteHeight(look))) return;
    const m = M(id);
    inkShadow(ctx, member.x, member.y, 14);
    if (!drawLocal(m.rot, m.idl, member.moving, member.dir, member.face, member.x, member.y)) {
      if (!drawPaintedFigure(ctx, id, member, town.t, 1, 3)) {
        drawSprite(ctx, look, member.x, member.y, member.face, member.moving ? Math.floor(member.anim * 6) % 8 / 2 : 0, { dir: member.dir });
      }
    }
  }
  for (const f of town.followers) if (M(f.id)) ents.push([f.y, () => drawPartyMember(f.id, f)]);
  ents.push([town.y, () => {
    if (!town.heroId) return;
    drawPartyMember(town.heroId, town);
    label(mercName(town.heroId), town.x, town.y + 20, '#2e5f8e', 13);
  }]);
  ents.sort((a, b) => a[0] - b[0]).forEach(e => e[1]());
  ctx.restore();
  drawInkPost(ctx, W, H, town.t);
  ctx.font = 'bold 26px "Noto Serif TC","Songti TC",serif'; ctx.textAlign = 'left'; ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(236,226,203,.9)'; ctx.strokeText(town.city, 20, 44); ctx.fillStyle = '#a8261c'; ctx.fillText(town.city, 20, 44);
  if (LOCAL.on) label(`原作素材模式：開（已載入 ${LOCAL.ok}${LOCAL.fail ? `，失敗 ${LOCAL.fail}` : ''}）`, W - 150, 34, LOCAL.fail && !LOCAL.ok ? '#a8261c' : '#2e6f4e', 12);
  return { camX, camY };
}
