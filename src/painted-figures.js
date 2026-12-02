import { spriteView } from './direction.js';

const DIRECTORY = new URL('../assets/ink/figures/', import.meta.url);
const WIDTH = 120;
const ANCHOR = 142;
const HIPS = 103;
const HEIGHT = 156;
const RIGS = {
  guC00: { height: 69, weapon: 'sling', hands: [[-21, -58], [-20, -63], [-1, -54], [-18, -55], [21, -60]] },
  guC01: { height: 67, weapon: 'baton', hands: [[-21, -59], [-19, -61], [-1, -60], [-16, -61], [21, -61]] },
  guU01: { height: 71, weapon: 'spear', hands: [[-25, -57], [-22, -62], [-1, -52], [-20, -57], [24, -59]] },
  guU02: { height: 70, weapon: 'bow', hands: [[-23, -58], [-23, -61], [-1, -56], [-19, -59], [22, -60]] },
};
const IMAGES = new Map();
const MOTION = new WeakMap();
const STEP_X = [0, -.72, -1, -.72, 0];
const STEP_Y = [1, .65, .1, -.65, -1];

export function paintedPortrait(id) {
  return RIGS[id] ? new URL(`${id}-portrait.webp`, DIRECTORY).href : null;
}

function atlas(id) {
  if (!IMAGES.has(id)) {
    const image = new Image();
    image.src = new URL(`${id}.webp`, DIRECTORY).href;
    IMAGES.set(id, image);
  }
  const image = IMAGES.get(id);
  return image.complete && image.naturalWidth === WIDTH * 5 ? image : null;
}

function drawLeg(ctx, image, rowX, view, stride, lift, left, right) {
  const dx = STEP_X[view] * stride * 18;
  const dy = STEP_Y[view] * stride * 5 - lift * 7;
  const length = ANCHOR - HIPS;
  ctx.save();
  ctx.translate(left - WIDTH / 2, HIPS - ANCHOR);
  ctx.transform(1, 0, dx / length, 1 + dy / length, 0, 0);
  ctx.drawImage(image, rowX + left, HIPS, right - left, HEIGHT - HIPS,
    0, 0, right - left, HEIGHT - HIPS);
  ctx.restore();
}

function drawWeapon(ctx, weapon, x, y, cast) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#58503b';
  ctx.fillStyle = '#d4c2a0';
  if (weapon === 'spear') {
    ctx.rotate(.26 - cast * .95);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 43);
    ctx.lineTo(0, -66);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(4.3, -68);
    ctx.lineTo(0, -62);
    ctx.lineTo(-4.3, -68);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.stroke();
  } else if (weapon === 'bow') {
    ctx.rotate(-.27 * (1 - cast));
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-3, -36);
    ctx.bezierCurveTo(-28, -18, -28, 18, -3, 36);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#9f8c67';
    ctx.beginPath();
    ctx.moveTo(-3, -36);
    ctx.lineTo(cast * 9, 0);
    ctx.lineTo(-3, 36);
    ctx.stroke();
  } else if (weapon === 'sling') {
    ctx.rotate(cast * .8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(-19 - cast * 8, 28, 7, 40, 0, -2);
    ctx.stroke();
  } else {
    ctx.rotate(.22 - cast);
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 21);
    ctx.stroke();
  }
  ctx.restore();
}

function walkingPose(unit, time, pace) {
  const walking = unit.moving || unit.dash;
  const phase = ((unit.anim || 0) * pace % 4) * Math.PI / 2;
  let state = MOTION.get(unit);
  if (!state || time < state.time) {
    state = { blend: walking ? 1 : 0, time, phase };
    MOTION.set(unit, state);
  }
  const dt = Math.min(.1, time - state.time);
  state.time = time;
  state.blend = walking ? Math.min(1, state.blend + dt * 12) : Math.max(0, state.blend - dt * 10);
  if (walking) state.phase = phase;
  return state;
}

export function drawPaintedFigure(ctx, id, unit, time, opacity = 1, pace = 1) {
  const rig = RIGS[id];
  if (!rig) return false;
  const image = atlas(id);
  if (!image) return false;

  const { view, flip } = spriteView(unit.lunge > 0 ? unit.attackDir ?? unit.dir : unit.dir, unit.face);
  const mirror = view > 0 && view < 4 && !flip;
  const rowX = view * WIDTH;
  const { blend, phase } = walkingPose(unit, time, pace);
  const stride = Math.sin(phase) * blend;
  const swing = Math.cos(phase) * blend;
  const bob = -1.2 * (1 - Math.cos(phase * 2)) * blend + Math.sin(time * 3) * .45 * (1 - blend);
  const castTime = unit.lunge > 0 ? Math.min(1, unit.lunge / (unit.attackPoseDuration || .2)) : 0;
  const cast = Math.sin(castTime * Math.PI);
  const lean = cast * (STEP_X[view] || (view === 0 ? -.34 : .34)) * 8 + stride * 1.8;
  const scale = rig.height / 134;
  const isSide = view === 2;
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.scale(scale * (mirror ? -1 : 1), scale);
  ctx.globalAlpha *= opacity;

  if (isSide && blend > 0) {
    ctx.save();
    ctx.filter = 'brightness(.74)';
    ctx.globalAlpha *= blend * .85;
    drawLeg(ctx, image, rowX, view, -stride * .88, Math.max(0, swing), 0, WIDTH);
    ctx.restore();
    drawLeg(ctx, image, rowX, view, stride, Math.max(0, -swing), 0, WIDTH);
  } else if (blend > 0) {
    drawLeg(ctx, image, rowX, view, -stride, Math.max(0, swing), 0, WIDTH / 2);
    drawLeg(ctx, image, rowX, view, stride, Math.max(0, -swing), WIDTH / 2, WIDTH);
  } else {
    drawLeg(ctx, image, rowX, view, 0, 0, 0, WIDTH);
  }

  ctx.save();
  ctx.transform(1, 0, -lean / 96, 1, -lean * .41, bob);
  ctx.drawImage(image, rowX, 0, WIDTH, HIPS + 3, -WIDTH / 2, -ANCHOR, WIDTH, HIPS + 3);
  const [handX, handY] = rig.hands[view];
  drawWeapon(ctx, rig.weapon, handX, handY, cast);
  ctx.restore();
  ctx.restore();
  return true;
}
