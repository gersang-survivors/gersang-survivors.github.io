// 原創招式筆觸。落點、半徑同方向由戰鬥判定傳入。
import { BINDING_SEAL_RADIUS } from './rules.js';

const TAU = Math.PI * 2;
const FONT = 'bold 15px "Noto Serif TC", serif';
const ATLAS_DIR = new URL('../assets/ink/effects/', import.meta.url);
const CELL = 256;
const FIRE_DRAGON_CELL = 160;
const FIRE_DRAGON_COLUMNS = 8;
const FIRE_DRAGON_VIEWS = 16;
const atlases = new Map();
const loopCels = [0, 1, 2, 1];

function atlasImage(name) {
  if (!atlases.has(name)) {
    const image = new Image();
    image.src = new URL(name + '.webp', ATLAS_DIR).href;
    atlases.set(name, image);
  }
  return atlases.get(name);
}

export function preloadPaintedSkillArt(ids) {
  if (ids.includes('guU30')) atlasImage('power-wave');
  if (ids.includes('guU33')) atlasImage('inferno');
  if (ids.includes('guT33')) atlasImage('spinning-spear');
  if (ids.includes('guU33') || ids.includes('guT33')) {
    atlasImage('sting');
    atlasImage('sting-contact');
  }
  if (ids.some(id => id === 'guU95')) atlasImage('needles');
  if (ids.some(id => id === 'guU102' || id === 'guT40')) {
    atlasImage('fire');
    atlasImage('fire-dragon-ink-16-views');
  }
  if (ids.some(id => id === 'guU103' || id === 'guT46')) atlasImage('thunder');
  if (ids.some(id => ['guU102', 'guT40', 'guU103', 'guT46'].includes(id))) atlasImage('impacts');
}

function cel(ctx, name, frame, x, y, w, h, anchorX = 0.5, anchorY = 0.5) {
  const image = atlasImage(name);
  if (!image.complete || image.naturalWidth !== 3 * CELL || image.naturalHeight !== 2 * CELL) return false;
  ctx.drawImage(image, frame % 3 * CELL, Math.floor(frame / 3) * CELL, CELL, CELL,
    x - w * anchorX, y - h * anchorY, w, h);
  return true;
}

const celAt = progress => Math.max(0, Math.min(2, Math.floor(progress * 3)));

function paintedFireDance(ctx, f, elapsed) {
  const frame = loopCels[Math.floor(elapsed * 7) % 4];
  const appear = Math.min(1, elapsed / 0.17);
  const linger = Math.min(1, f.life / 0.46);
  const floor = f.r * 2.28 * (0.88 + appear * 0.12);
  ctx.save();
  ctx.globalAlpha *= (0.48 + appear * 0.45) * linger;
  const drawn = cel(ctx, 'fire', frame, f.x, f.y, floor, floor, 0.5, 0.64);
  if (drawn && elapsed > 0.09) {
    ctx.globalAlpha *= Math.min(1, (elapsed - 0.09) / 0.19);
    const turn = elapsed * TAU / 1.18;
    const far = Math.sin(turn) > 0 ? turn + Math.PI : turn;
    paintOrbitingFireDragon(ctx, f, far);
    paintOrbitingFireDragon(ctx, f, far + Math.PI);
  }
  ctx.restore();
  return drawn;
}

function paintOrbitingFireDragon(ctx, f, angle) {
  const rx = f.r * 0.64, ry = f.r * 0.29;
  const height = f.r * 0.19;
  const x = f.x + rx * Math.cos(angle);
  const y = f.y + ry * Math.sin(angle) - height;
  const heading = Math.atan2(ry * Math.cos(angle), -rx * Math.sin(angle));
  const sample = (i, side) => {
    const t = i / 16;
    const phase = angle - 0.20 - 1.47 * t;
    const normal = Math.atan2(ry * Math.cos(phase), -rx * Math.sin(phase)) + Math.PI / 2;
    const width = f.r * (1 - t) * (0.103 + 0.017 * Math.sin(i * 1.4));
    return [
      f.x + rx * Math.cos(phase) + side * width * Math.cos(normal),
      f.y + ry * Math.sin(phase) - height * (1 - t * 0.71) + side * width * Math.sin(normal),
    ];
  };
  const [headX, headY] = sample(0, 0);
  const [tailX, tailY] = sample(16, 0);
  const flame = ctx.createLinearGradient(headX, headY, tailX, tailY);
  flame.addColorStop(0, '#8c281b');
  flame.addColorStop(.24, '#d75629ed');
  flame.addColorStop(.59, '#e78d34b8');
  flame.addColorStop(1, '#a8462400');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(...sample(0, 1));
  for (let i = 1; i <= 16; i++) ctx.lineTo(...sample(i, 1));
  for (let i = 15; i >= 0; i--) ctx.lineTo(...sample(i, -1));
  ctx.fill();
  ctx.strokeStyle = '#f2b45eac';
  ctx.lineWidth = Math.max(1.2, f.r * 0.018);
  ctx.beginPath();
  ctx.moveTo(...sample(1, 0));
  for (let i = 2; i < 14; i++) ctx.lineTo(...sample(i, 0));
  ctx.stroke();

  for (let i = 6; i > 0; i--) {
    const back = angle - 0.37 - i * 0.22;
    const px = f.x + rx * Math.cos(back);
    const py = f.y + ry * Math.sin(back) - height + i * 2.4;
    const ember = f.r * (0.083 - i * 0.009);
    ctx.fillStyle = i > 3 ? '#a44123a6' : '#d46839d4';
    ctx.beginPath();
    ctx.ellipse(px, py, ember * 1.3, ember * 0.7, heading, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f6c675aa';
    ctx.beginPath();
    ctx.ellipse(px, py - 1, ember * 0.64, ember * 0.36, heading, 0, TAU);
    ctx.fill();
  }
  const head = atlasImage('fire-dragon-ink-16-views');
  if (!head.complete || head.naturalWidth !== FIRE_DRAGON_CELL * FIRE_DRAGON_COLUMNS) return;
  const view = Math.round((angle + Math.PI / 2) / TAU * FIRE_DRAGON_VIEWS) % FIRE_DRAGON_VIEWS;
  const sx = view % FIRE_DRAGON_COLUMNS * FIRE_DRAGON_CELL;
  const sy = Math.floor(view / FIRE_DRAGON_COLUMNS) * FIRE_DRAGON_CELL;
  const size = f.r * (0.89 + 0.062 * Math.sin(angle));
  ctx.drawImage(head, sx, sy, FIRE_DRAGON_CELL, FIRE_DRAGON_CELL,
    x - size * 0.5, y - size * 0.55, size, size);
}

function paintedInferno(ctx, f) {
  const elapsed = Math.max(0, f.duration - f.life);
  const pulseAt = Math.round(elapsed / f.pulse) * f.pulse;
  const phase = elapsed - pulseAt;
  const flaring = pulseAt > 0 && phase > -0.15 && phase < 0.27;
  const frame = flaring ? (phase > -0.06 && phase < 0.12 ? 1 : 0) : 2;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, 0.25 + elapsed * 5);
  const floor = f.r * 2.33;
  const drawn = cel(ctx, 'inferno', frame, f.x, f.y, floor, floor, 0.5, 0.61);
  if (drawn) {
    const flames = f.r * 1.91;
    cel(ctx, 'inferno', frame + 3, f.x, f.y - 9, flames, flames, 0.5, 0.84);
  }
  ctx.restore();
  return drawn;
}

export function drawPaintedSkillLob(ctx, kind, x, y, angle, progress) {
  if (kind !== 'turtleFireball' && kind !== 'bindShot' && kind !== 'spearShot') return false;
  if (kind === 'bindShot') {
    const turn = Math.min(3, Math.floor(progress * 4)) * TAU / 4;
    paintBindingSeal(ctx, x, y, BINDING_SEAL_RADIUS, turn);
    return true;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  let drawn;
  if (kind === 'spearShot') {
    const frame = celAt(progress);
    drawn = cel(ctx, 'spinning-spear', frame, 0, 0, 128, 94, 0.82, 0.50);
  }
  else drawn = cel(ctx, 'impacts', 3 + celAt(progress), 0, 0, 88, 74, 0.80, 0.5);
  ctx.restore();
  return drawn;
}

function bindingBrush(ctx, start, sweep, thickness, colors) {
  const steps = 28;
  const edge = (index, side) => {
    const t = index / steps;
    const a = start + sweep * t;
    const grain = Math.sin(index * 2.8) * 0.018 + Math.sin(index * 1.3) * 0.011;
    const width = thickness * Math.sin(Math.PI * t) ** 0.68;
    const r = 1 - t * 0.37 + grain + side * width;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const wash = ctx.createLinearGradient(-0.6, -1, 0.6, 1);
  colors.forEach((color, i) => wash.addColorStop(i / (colors.length - 1), color));
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.moveTo(...edge(0, 1));
  for (let i = 1; i <= steps; i++) ctx.lineTo(...edge(i, 1));
  for (let i = steps; i >= 0; i--) ctx.lineTo(...edge(i, -1));
  ctx.fill();
  ctx.strokeStyle = '#efd8a38c';
  ctx.lineWidth = 0.017;
  for (const [from, to, side] of [[3, 19, 0.5], [8, 24, -0.72], [1, 12, 0.85]]) {
    ctx.beginPath();
    ctx.moveTo(...edge(from, side));
    for (let i = from + 1; i <= to; i++) ctx.lineTo(...edge(i, side));
    ctx.stroke();
  }
}

function paintBindingSeal(ctx, x, y, radius, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius * 0.56);
  ctx.rotate(angle);
  bindingBrush(ctx, 0.18, 3.39, 0.12, ['#98a6a1', '#3e5e70', '#242c40']);
  bindingBrush(ctx, 2.14, 3.97, 0.23, ['#e2bd70', '#aa752e', '#583b27']);
  ctx.fillStyle = '#806130c9';
  for (const [dx, dy, size] of [[-0.80, 0.52, 0.037], [-0.96, 0.41, 0.020], [0.44, -0.72, 0.025]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function paintBindingHold(ctx, target, progress) {
  if (target.dead) return;
  const radius = target.r + 6;
  for (let i = 0; i < 3; i++) {
    const y = target.y - 2 - radius * i * 0.61;
    const width = radius * (1 - i * 0.07);
    ctx.save();
    ctx.globalAlpha *= 0.66 + Math.sin(progress * TAU - i * 0.74) * 0.25;
    ring(ctx, target.x, y, width, '#435d70a6', 6.2, 0.33);
    ring(ctx, target.x, y - 1.4, width, '#a8c3c297', 3.1, 0.33);
    ring(ctx, target.x, y - 2.7, width, '#fcf2dbc2', 1.05, 0.33);
    ctx.restore();
  }
}

function ring(ctx, x, y, r, col, width = 2, squash = 1) {
  ctx.strokeStyle = col;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * squash, 0, 0, TAU);
  ctx.stroke();
}

function energy(ctx, color, core, width) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.shadowColor = '#30251d45';
  ctx.shadowBlur = 2.1;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = core;
  ctx.lineWidth = Math.max(0.8, width * 0.24);
  ctx.stroke();
}

function paintFireDance(ctx, f, time) {
  const { x, y, r } = f;
  ctx.save(); ctx.translate(x, y);
  ctx.globalAlpha = Math.min(1, f.life / 0.35);
  ctx.fillStyle = '#61534322';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ring(ctx, 0, 0, r, '#5d473b90', 2, 0.72);
  for (let i = 0; i < 6; i++) {
    const a = time * 3.6 + i * TAU / 6;
    const stretch = i % 2 ? 0.52 : 0.79;
    const px = Math.cos(a) * r * stretch, py = Math.sin(a) * r * stretch;
    ctx.beginPath();
    ctx.ellipse(0, -8, r * stretch, r * stretch, 0, a - 0.57, a);
    energy(ctx, '#58463a', '#ece1cd', 7);
    const fire = ctx.createRadialGradient(px, py - 9, 2, px, py - 8, 17);
    fire.addColorStop(0, '#fff1dc'); fire.addColorStop(0.37, '#c7a384'); fire.addColorStop(0.72, '#684738'); fire.addColorStop(1, '#68473800');
    ctx.fillStyle = fire;
    ctx.beginPath(); ctx.arc(px, py - 8, 17, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export function drawSkillField(ctx, f, time) {
  if (f.kind === 'fireDance') {
    const elapsed = f.duration - f.life;
    if (!paintedFireDance(ctx, f, elapsed)) paintFireDance(ctx, f, elapsed);
    return true;
  }
  if (f.kind === 'spinningSpear') {
    paintSpinningSpear(ctx, f);
    return true;
  }
  if (f.kind === 'inferno') {
    if (paintedInferno(ctx, f)) return true;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.life / 0.5);
    for (let i = 0; i < 10; i++) {
      const angle = i * 2.4, spread = f.r * Math.sqrt(i / 10);
      const x = Math.cos(angle) * spread, y = Math.sin(angle) * spread * 0.78;
      const h = 28 + 28 * Math.pow(Math.sin(time * 6 + i), 2);
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 12, y - h * 0.4, x + 10, y - h * 0.5, x + 6, y - h);
      energy(ctx, '#68544a', '#eee2ca', 7);
    }
    ctx.restore();
    return true;
  }
  if (f.kind !== 'gate') return false;
  const { x, y, r } = f;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = Math.min(1, f.life / 0.45);
  const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  wash.addColorStop(0, '#bcb09750');
  wash.addColorStop(1, '#594a4030');
  ctx.fillStyle = wash;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ring(ctx, 0, 0, r, '#634f43ba');
  ring(ctx, 0, 0, r * 0.84, '#eae0c8', 1.4, 0.65);
  const doors = '休生傷杜景死驚開';
  ctx.font = FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < doors.length; i++) {
    const a = i * TAU / doors.length;
    const px = Math.cos(a) * r * 0.82, py = Math.sin(a) * r * 0.69;
    ctx.fillStyle = '#654d43';
    ctx.fillRect(px - 11, py - 14, 22, 27);
    ctx.strokeStyle = '#d7c8ae'; ctx.lineWidth = 1.4;
    ctx.strokeRect(px - 9, py - 12, 18, 23);
    ctx.fillStyle = '#f0e7d5'; ctx.fillText(doors[i], px, py);
  }
  ctx.restore();
  return true;
}

function spearOrbit(f, elapsed) {
  const progress = elapsed / f.duration;
  const angle = -Math.PI / 2 - progress * TAU * .83;
  const radius = f.r * (.17 + .50 * Math.min(1, progress * 3));
  return [f.x + Math.cos(angle) * radius, f.y + Math.sin(angle) * radius * .62];
}

const SPEAR_TRAIL_SPACING = .061;
const SPEAR_POSE_SQUASH = .59;
const spearAngle = elapsed => elapsed * TAU / .34;
let spearShadow;

function spearShadowImage() {
  if (spearShadow) return spearShadow;
  const sheet = atlasImage('spinning-spear');
  if (!sheet.complete || sheet.naturalWidth !== 3 * CELL || sheet.naturalHeight !== 2 * CELL) return null;
  const mask = document.createElement('canvas');
  mask.width = mask.height = CELL;
  const paint = mask.getContext('2d');
  paint.drawImage(sheet, 0, 0, CELL, CELL, 0, 0, CELL, CELL);
  paint.globalCompositeOperation = 'source-in';
  paint.fillStyle = '#232632';
  paint.fillRect(0, 0, CELL, CELL);

  spearShadow = document.createElement('canvas');
  spearShadow.width = spearShadow.height = CELL;
  const shadow = spearShadow.getContext('2d');
  shadow.filter = 'blur(2px)';
  shadow.drawImage(mask, 0, 0);
  shadow.filter = 'none';
  shadow.globalAlpha = .54;
  shadow.drawImage(mask, 0, 0);
  return spearShadow;
}

function paintSpearAfterimages(ctx, f, elapsed, length, opacity) {
  const image = spearShadowImage();
  const last = Math.floor((elapsed - .024) / SPEAR_TRAIL_SPACING);
  for (let mark = Math.max(0, last - 7); mark <= last; mark++) {
    const markedAt = mark * SPEAR_TRAIL_SPACING;
    const age = elapsed - markedAt;
    const fade = Math.max(0, 1 - age / .49);
    if (!fade) continue;
    const [x, y] = spearOrbit(f, markedAt);
    ctx.save();
    ctx.translate(x, y - 7);
    ctx.scale(1, SPEAR_POSE_SQUASH);
    ctx.rotate(spearAngle(markedAt));
    ctx.globalAlpha = opacity * .69 * fade ** 1.4;
    if (image) ctx.drawImage(image, -length / 2, -length / 2, length, length);
    else {
      ctx.fillStyle = '#232632';
      ctx.fillRect(-length * .41, -1.6, length * .72, 3.2);
      ctx.beginPath();
      ctx.moveTo(length * .46, 0);
      ctx.lineTo(length * .28, -4);
      ctx.lineTo(length * .24, 0);
      ctx.lineTo(length * .28, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function paintSpinningSpear(ctx, f) {
  const elapsed = Math.max(0, f.duration - f.life);
  const opacity = ctx.globalAlpha * Math.min(1, f.life / .10);
  const length = f.r * 1.16;
  paintSpearAfterimages(ctx, f, elapsed, length, opacity);
  const [x, y] = spearOrbit(f, elapsed);
  ctx.save();
  ctx.translate(x, y - 7);
  ctx.scale(1, SPEAR_POSE_SQUASH);
  const angle = spearAngle(elapsed);
  const rim = length * .30;
  const sweep = Math.min(1, elapsed / .21);
  ctx.globalAlpha = opacity * sweep;
  ctx.beginPath();
  ctx.arc(0, 0, rim, angle - 1.7, angle + 2.1);
  energy(ctx, '#465a777d', '#a5bed0', rim * .27);
  ctx.beginPath();
  ctx.arc(0, 0, rim * .81, angle - .8, angle + .97);
  energy(ctx, '#537a9da9', '#e2f0ec', rim * .22);
  ctx.rotate(angle);
  ctx.globalAlpha = opacity * .67;
  ctx.beginPath();
  ctx.arc(0, 0, length * .44, -1.10, -.06);
  energy(ctx, '#48658e', '#c8dded', 3.1);
  ctx.globalAlpha = opacity;
  if (!cel(ctx, 'spinning-spear', 0, 0, 0, length, length, .5, .5)) {
    ctx.beginPath();
    ctx.moveTo(-length * .41, 0);
    ctx.lineTo(length * .36, 0);
    energy(ctx, '#2e3b50', '#c1c7bb', 4);
    ctx.beginPath();
    ctx.moveTo(length * .46, 0);
    ctx.lineTo(length * .27, -5);
    ctx.lineTo(length * .29, 5);
    ctx.closePath();
    ctx.fillStyle = '#b9cce0';
    ctx.fill();
  }
  ctx.restore();
}

const GROUND_THUNDER_STATES = [
  [.92, .82, 0], [1.14, 1.05, .08], [.58, .55, 0], [.96, .85, .04],
  [.83, .88, 0], [.65, .63, 0], [1.08, 1.10, .10], [1.12, 1.02, .24],
  [1.20, 1.18, .20], [.66, .66, 0], [1.08, 1.05, .19],
];

export function drawGroundThunder(ctx, x, y, angle, length, progress) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';
  const width = Math.max(12, length * 1.66);
  const phase = progress * TAU;
  const state = Math.floor(progress * GROUND_THUNDER_STATES.length) % GROUND_THUNDER_STATES.length;
  const [amplitude, weight, split] = GROUND_THUNDER_STATES[state];
  const bend = Math.sin(phase * 2 + .7) * width * .14 * amplitude;
  const fork = Math.cos(phase * 3) * width * .08 * amplitude;
  ctx.beginPath();
  ctx.moveTo(-width, -width * .085 + fork);
  ctx.lineTo(-width * .92, width * .025 - bend * .50);
  ctx.lineTo(-width * .83, width * .035 - bend * .63);
  ctx.lineTo(-width * .69, width * .025 + bend * .50);
  ctx.lineTo(-width * .62, width * .075 + bend);
  ctx.lineTo(-width * .55, width * .025 + bend * .63);
  ctx.lineTo(-width * .41, -width * .07 + fork);
  ctx.lineTo(-width * .33, -width * .082 + fork * .54);
  ctx.lineTo(-width * .22, -width * .055 - bend * .25);
  ctx.lineTo(-width * .095, width * .020 + bend * .12);
  ctx.lineTo(0, 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#55777c37';
  ctx.lineWidth = Math.max(3.5, width * .23 * weight);
  ctx.stroke();
  energy(ctx, '#659fa19f', '#ccece1', Math.max(2.3, width * .11 * weight));
  ctx.beginPath();
  ctx.moveTo(-width * .41, -width * .07 + fork);
  ctx.lineTo(-width * .28, -width * .16 - bend * .28);
  ctx.lineTo(-width * .24, -width * .25 + fork);
  ctx.moveTo(-width * .62, width * .09 + bend);
  ctx.lineTo(-width * .56, width * .18 + bend * .45);
  if (split > 0) {
    ctx.moveTo(-width * .41, -width * .07 + fork);
    ctx.lineTo(-width * .26, -width * (.08 + split * .45));
    ctx.lineTo(-width * .19, -width * split);
    ctx.lineTo(-width * .03, -width * split * .83);
  }
  energy(ctx, '#577f7eb0', '#d7eee1', Math.max(1.3, width * .046));
  ctx.restore();
}

const POWER_WAVE_GROUND = 220 / CELL;

function drawPowerWaveCel(ctx, frame, x, y, size) {
  const image = atlasImage('power-wave');
  if (!image.complete || image.naturalWidth !== CELL * 4 || image.naturalHeight !== CELL * 6) return false;
  ctx.drawImage(image, frame % 4 * CELL, Math.floor(frame / 4) * CELL, CELL, CELL,
    x - size / 2, y - size * POWER_WAVE_GROUND, size, size);
  return true;
}

function powerWavePlaceholder(ctx, x, y, radius) {
  ctx.save();
  ctx.globalAlpha *= .6;
  ring(ctx, x, y - 1, radius, '#536782', 2.1, .24);
  ctx.restore();
}

export function drawPaintedPowerWave(ctx, x, y, width, progress) {
  const frame = Math.min(10, Math.max(0, Math.floor(progress * 11)));
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  if (!drawPowerWaveCel(ctx, frame, x, y, width * 5.0))
    powerWavePlaceholder(ctx, x, y, width);
  ctx.restore();
}

function paintPowerWaveImpact(ctx, f, progress) {
  const phase = Math.max(0, Math.floor(progress * 16));
  if (phase >= 12) return;
  if (!drawPowerWaveCel(ctx, 12 + phase, f.x, f.y, 105))
    powerWavePlaceholder(ctx, f.x, f.y, 16);
}
export function drawSpearSting(ctx, x, y, angle, flame, progress) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';
  const frame = celAt(progress);
  if (!cel(ctx, 'sting', frame + (flame ? 3 : 0), 0, 0, 65, 57, .88, .50)) {
    drawPowerWave(ctx, 0, 0, 0, 6);
  }
  ctx.restore();
}

export function drawPowerWave(ctx, x, y, angle, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.moveTo(-width * 2, -width * 0.7);
  ctx.quadraticCurveTo(width * 2, 0, -width * 2, width * 0.7);
  energy(ctx, '#39332a', '#f1e5ca', 8);
  ctx.restore();
}

function paintFallingThunder(ctx, f, p) {
  const tip = -270 * (1 - p);
  ctx.beginPath();
  ctx.moveTo(21, tip - 170);
  ctx.lineTo(-15, tip - 116);
  ctx.lineTo(13, tip - 95);
  ctx.lineTo(-12, tip - 52);
  ctx.lineTo(6, tip - 35);
  ctx.lineTo(0, tip);
  ctx.moveTo(13, tip - 95);
  ctx.lineTo(32, tip - 77);
  ctx.lineTo(23, tip - 52);
  energy(ctx, f.col, '#f2ffff', 9);
}

function paintThunderImpact(ctx, f, p) {
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7;
    const distance = 8 + p * 25;
    ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 3);
    ctx.lineTo(Math.cos(a) * distance * 0.62, Math.sin(a) * distance * 0.29 - 4);
    ctx.lineTo(Math.cos(a) * distance, Math.sin(a) * distance * 0.37);
  }
  energy(ctx, f.col || '#5b4f43', '#f2ead7', 6);
}

function paintAirburst(ctx, f, p) {
  const y = -24 - (1 - Math.min(1, p * 3)) * 90;
  for (let i = -1; i <= 1; i++) {
    const x = i * f.r * 0.6;
    ctx.beginPath(); ctx.moveTo(x - 12, y - 35); ctx.lineTo(x, y);
    energy(ctx, '#a14830', '#ffdf91', 5);
    if (p >= 0.28) ring(ctx, x, y, 4 + p * 19, '#d46f3d', 2);
  }
}

function paintDirectional(ctx, f, p) {
  ctx.rotate(f.a);
  if (f.k === 'nunchaku') {
    for (const [r, offset] of [[f.r, 0], [f.r * 0.73, -0.25]]) {
      ctx.beginPath(); ctx.arc(0, 0, r, -f.w + p * 0.5 + offset, f.w + offset);
      energy(ctx, '#ae5130', '#ffe9ac', 7);
    }
    return;
  }
  const end = f.len * (0.75 + Math.min(1, p * 3) * 0.25);
  const width = f.w * 0.44;
  ctx.beginPath(); ctx.moveTo(1, 0); ctx.quadraticCurveTo(end * 0.55, -width, end, 0);
  ctx.quadraticCurveTo(end * 0.55, width, 1, 0); ctx.closePath();
  ctx.fillStyle = '#ede2cc'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(end - 20, -width); ctx.lineTo(end, 0); ctx.lineTo(end - 20, width);
  energy(ctx, '#63544b', '#f3ead7', 4);
}

const CENTERED = {
  nunchaku: paintDirectional,
  thrust: paintDirectional,
  thunderFall: paintFallingThunder,
  thunderImpact: paintThunderImpact,
  lightningFall: paintFallingThunder,
  lightningHit: paintThunderImpact,
  tornadoFall(ctx, f, p) {
    const y = -170 * (1 - p);
    for (let i = 0; i < 6; i++) {
      const a = p * 8 + i * 0.42;
      const r = f.r * (0.18 + i * 0.05);
      ctx.beginPath();
      ctx.ellipse(0, y - i * 15, r, r * 0.31, 0, a, a + Math.PI * 1.55);
      energy(ctx, '#655d52', '#eae2ce', 3.5);
    }
  },
  bombFall(ctx, f, p) {
    const y = -240 * (1 - p);
    ctx.beginPath(); ctx.moveTo(6, y - 49); ctx.lineTo(0, y - 9);
    energy(ctx, '#776455', '#eee0c7', 6);
    ctx.fillStyle = '#2a2521';
    ctx.beginPath(); ctx.ellipse(0, y, 12, 14, 0.14, 0, TAU); ctx.fill();
  },
  bombImpact: paintThunderImpact,
  thousandFlash(ctx, f, p) {
    if (p < 0.35) paintFallingThunder(ctx, { col: '#504942' }, p / 0.35);
    else {
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;
        ctx.save();
        ctx.translate(Math.cos(a) * f.r * 0.66, Math.sin(a) * f.r * 0.66);
        paintThunderImpact(ctx, f, (p - 0.35) / 0.65);
        ctx.restore();
      }
    }
  },
  allBurn(ctx, f, p) {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      const x = Math.cos(a) * f.r * 0.7, y = Math.sin(a) * f.r * 0.7;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 14, y - 22, x + 5, y - 44 - 22 * Math.sin(p * Math.PI));
      energy(ctx, '#675047', '#f2e4c9', 5);
    }
  },
  needleImpact: paintThunderImpact,
  needleFall(ctx, f, p) {
    const at = -142 * (1 - p);
    ctx.beginPath();
    for (const offset of [-9, 0, 9]) {
      ctx.moveTo(offset + 7, at - 26);
      ctx.lineTo(offset, at);
    }
    energy(ctx, '#403832', '#f3ead4', 2.8);
  },
  encourage(ctx, f, p) {
    for (const [i, r] of [25, 39, 53].entries()) {
      ring(ctx, 0, -10 - i * 9 * p, r, i % 2 ? '#67584c' : '#ebe0ca', 2.5, 0.46);
    }
  },
  airburst: paintAirburst,
  airThunderArrow(ctx, f, p) {
    const height = 32 + (1 - Math.min(1, p * 2.5)) * 138;
    ctx.beginPath();
    for (const offset of [-13, 0, 13]) {
      ctx.moveTo(offset + 7, -height - 29);
      ctx.lineTo(offset, -height);
      ctx.lineTo(offset - 5, -height - 7);
    }
    energy(ctx, '#4d4a44', '#f6eedb', 4);
  },
  gunshot(ctx, f, p) {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(f.x2 - f.x, f.y2 - f.y);
    energy(ctx, '#a45b37', '#ffeabc', 5);
    ctx.rotate(f.a);
    ctx.fillStyle = '#ffda89';
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(8, -8); ctx.lineTo(5, -2);
    ctx.lineTo(28 * (1 - p), 0); ctx.lineTo(6, 3); ctx.lineTo(9, 8); ctx.closePath(); ctx.fill();
  },
};

function paintedContact(ctx, f, progress) {
  const frame = celAt(progress);
  switch (f.k) {
    case 'needleFall': {
      const strikeX = [0.45, 0.36, 0.39][frame];
      return cel(ctx, 'needles', frame, f.x, f.y - 62 * (1 - progress), 112, 126, strikeX, 0.91);
    }
    case 'needleImpact':
      return cel(ctx, 'needles', frame + 3, f.x, f.y, 105, 101, 0.5, 0.69);
    case 'thunderFall':
      return cel(ctx, 'thunder', frame, f.x, f.y - 165 * (1 - progress) ** 1.55, 220, 276, 0.5, 0.96);
    case 'thunderImpact':
      return cel(ctx, 'impacts', frame, f.x, f.y - 4, 95, 81);
    case 'powerWaveBurst':
      drawPaintedPowerWave(ctx, f.x, f.y, f.width, progress);
      return true;
    case 'powerWaveHit':
      paintPowerWaveImpact(ctx, f, progress);
      return true;
    case 'spearStingHit': {
      const impact = f.flame ? progress * 3 : progress;
      const sparks = impact < 1 && cel(ctx, 'sting-contact', celAt(impact), f.x, f.y - 7, 66, 65, 0.5, 0.68);
      const embers = f.flame && cel(ctx, 'sting-contact', 3 + frame, f.x, f.y, 75, 64, 0.5, 0.61);
      return sparks || embers;
    }
    case 'binding':
      paintBindingHold(ctx, f.target, progress);
      return true;
    case 'bindSeal':
      paintBindingSeal(ctx, f.x, f.y, f.r, f.angle + (f.max - f.life) * 15.25);
      return true;
    default:
      return false;
  }
}

export function drawSkillFx(ctx, f, p) {
  const opacity = ctx.globalAlpha;
  const fade = f.k === 'bindSeal' ? f.life / Math.min(0.18, f.max * 0.42) : (1 - p) * 2.4;
  ctx.globalAlpha *= f.k === 'thunderFall' ? 1 - p * 0.15 : Math.min(1, fade);
  const painted = paintedContact(ctx, f, p);
  ctx.globalAlpha = opacity;
  if (painted) return true;
  const paint = CENTERED[f.k];
  if (!paint && f.k !== 'aim') return false;
  ctx.save();
  if (f.k === 'aim') {
    const { u, target } = f;
    if (!u.down && !target.dead) {
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = '#a24c37'; ctx.lineWidth = 1.3; ctx.setLineDash([5, 5]);
      const origin = f.origin();
      ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(target.x, target.y - target.r); ctx.stroke();
      ctx.setLineDash([]);
      ring(ctx, target.x, target.y - target.r, 9 + (1 - p) * 9, '#fff3c4', 2);
    }
  } else {
    ctx.globalAlpha = f.k === 'thunderFall' ? 1 - p * 0.18 : 1 - p * 0.9;
    ctx.translate(f.x, f.y);
    paint(ctx, f, p);
  }
  ctx.restore();
  return true;
}
