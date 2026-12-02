import { spriteView } from './direction.js';
import { drawSquadMotion, drawTravelerMotion, hasSquadMotion, squadMotionPortrait } from './hero-motion.js';
import { drawPaintedCart, paintedCartPortrait } from './painted-creatures.js';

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
const STEP_Y = [1, .65, .12, -.65, -1];
const KNEE = 122;
const ART = new WeakMap();

export function paintedPortrait(id) {
  return paintedCartPortrait(id) || squadMotionPortrait(id) ||
    (RIGS[id] ? new URL(`${id}-portrait.webp`, DIRECTORY).href : null);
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

function legSegment(ctx, image, rowX, left, right, from, to, x1, y1, x2, y2) {
  const length = to - from;
  ctx.save();
  ctx.translate(left - WIDTH / 2 + x1, from - ANCHOR + y1);
  ctx.transform(1, 0, (x2 - x1) / length, 1 + (y2 - y1) / length, 0, 0);
  const extra = Math.min(3, HEIGHT - to);
  ctx.drawImage(image, rowX + left, from, right - left, length + extra,
    0, 0, right - left, length + extra);
  ctx.restore();
}

function drawLeg(ctx, image, rowX, view, stride, lift, left, right, hip) {
  const x = STEP_X[view] * stride;
  const depth = STEP_Y[view] * stride;
  const kneeX = x * 12;
  const kneeY = depth * 3 - lift * 8;
  legSegment(ctx, image, rowX, left, right, HIPS, KNEE, hip, 0, kneeX, kneeY);
  legSegment(ctx, image, rowX, left, right, KNEE, HEIGHT, kneeX, kneeY, x * 31, depth * 11 - lift * 17);
}

function armOutline(ctx, arm) {
  const { x, y, elbowX, elbowY, width } = arm;
  ctx.beginPath();
  ctx.moveTo(elbowX - width, elbowY - 3);
  ctx.lineTo(elbowX + width, elbowY - 3);
  ctx.lineTo(x + width * .72, y + 2);
  ctx.lineTo(x + width * .6, y + 9);
  ctx.lineTo(x - width * .62, y + 9);
  ctx.lineTo(x - width * .72, y + 1);
  ctx.closePath();
}

function armAt(x, y, width) {
  return { x, y, width, elbowX: x > 8 ? x - 3 : x + 3, elbowY: y - 19 };
}

function viewArt(image, rig, view) {
  let views = ART.get(image);
  if (!views) {
    views = new Map();
    ART.set(image, views);
  }
  if (views.has(view)) return views.get(view);
  const [x, y] = rig.hands[view];
  const arm = armAt(x, y, view === 2 ? 8 : 6.2);
  const freeX = view === 1 ? 15 : view === 3 ? 18 : -x;
  const free = view === 2 ? null : armAt(freeX, view === 1 ? y + 7 : y + 1, 6.2);
  const body = document.createElement('canvas');
  body.width = WIDTH;
  body.height = HIPS + 4;
  const paint = body.getContext('2d');
  paint.drawImage(image, view * WIDTH, 0, WIDTH, body.height, 0, 0, WIDTH, body.height);
  paint.translate(WIDTH / 2, ANCHOR);
  paint.globalCompositeOperation = 'destination-out';
  for (const piece of [arm, free]) {
    if (!piece) continue;
    armOutline(paint, piece);
    paint.fill();
  }
  // Restore the coat behind the arm in the profile view, where both overlap.
  if (view === 2) {
    paint.globalCompositeOperation = 'destination-over';
    armOutline(paint, arm);
    paint.clip();
    paint.drawImage(image, view * WIDTH + 49, 67, 9, 31, -11, -75, 18, 31);
  }
  const art = { arm, free, body };
  views.set(view, art);
  return art;
}

function drawArm(ctx, image, rowX, arm, angle, weapon, cast) {
  ctx.save();
  ctx.translate(arm.elbowX, arm.elbowY);
  ctx.rotate(angle);
  ctx.translate(-arm.elbowX, -arm.elbowY);
  ctx.save();
  armOutline(ctx, arm);
  ctx.clip();
  ctx.drawImage(image, rowX, 0, WIDTH, HEIGHT, -WIDTH / 2, -ANCHOR, WIDTH, HEIGHT);
  ctx.restore();
  if (weapon) drawWeapon(ctx, weapon, arm.x, arm.y, cast, angle);
  ctx.restore();
}

function drawWeapon(ctx, weapon, x, y, cast, armAngle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#58503b';
  ctx.fillStyle = '#d4c2a0';
  if (weapon === 'spear') {
    ctx.rotate(.26 - cast * 1.4 - armAngle * .76);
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
    ctx.rotate(-.27 * (1 - cast) - armAngle * .91);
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
    ctx.rotate(cast * 2.1 - armAngle * .26);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(-19 - cast * 8, 28, 7, 40, 0, -2);
    ctx.stroke();
  } else {
    ctx.rotate(.22 - cast);
    ctx.lineWidth = 3.9;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(0, 13);
    ctx.stroke();
    ctx.translate(0, 13);
    ctx.rotate(-.8 + cast * 1.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 23);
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

function ease(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function attackPose(unit) {
  const remaining = unit.attackPoseTime ?? unit.lunge ?? 0;
  if (remaining <= 0) return { active: false, reach: 0, windup: 0 };
  const progress = 1 - Math.min(1, remaining / (unit.attackPoseDuration || .2));
  return {
    active: true,
    reach: ease((progress - .1) / .22) * (1 - ease((progress - .45) / .55)),
    windup: ease(progress / .1) * (1 - ease((progress - .1) / .2)),
  };
}

export function drawPaintedFigure(ctx, id, unit, time, opacity = 1, pace = 1) {
  if (drawPaintedCart(ctx, id, unit, opacity)) return true;
  const rig = RIGS[id];
  if (!rig && !hasSquadMotion(id)) return false;

  const { active, reach, windup } = attackPose(unit);
  const { view, flip } = spriteView(active ? unit.attackDir ?? unit.dir : unit.dir, unit.face);
  const mirror = view > 0 && view < 4 && !flip;
  const rowX = view * WIDTH;
  const gait = walkingPose(unit, time, pace);
  const drewFrames = id === 'guC00'
    ? drawTravelerMotion(ctx, unit, view, mirror, gait, opacity)
    : drawSquadMotion(ctx, id, unit, view, mirror, gait, opacity);
  if (drewFrames) return true;
  const image = rig && atlas(id);
  if (!image) return false;
  const { blend, phase } = gait;
  const stride = Math.sin(phase) * blend + reach * .37 * (1 - blend);
  const swing = Math.cos(phase) * blend;
  const bob = -2.4 * (1 - Math.cos(phase * 2)) * blend + reach * 2 + Math.sin(time * 3) * .45 * (1 - blend);
  const lean = reach * (STEP_X[view] || (view === 0 ? -.34 : .34)) * 16 + stride * 3;
  const hip = -lean * .19;
  const scale = rig.height / 134;
  const isSide = view === 2;
  const art = viewArt(image, rig, view);
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.scale(scale * (mirror ? -1 : 1), scale);
  ctx.globalAlpha *= opacity;

  if (isSide && (blend > 0 || reach > 0)) {
    ctx.save();
    ctx.filter = 'brightness(.74)';
    ctx.globalAlpha *= Math.min(1, blend + reach) * .85;
    drawLeg(ctx, image, rowX, view, -stride * .88, Math.max(0, swing), 0, WIDTH, hip);
    ctx.restore();
    drawLeg(ctx, image, rowX, view, stride, Math.max(0, -swing), 0, WIDTH, hip);
  } else if (blend > 0 || reach > 0) {
    drawLeg(ctx, image, rowX, view, -stride, Math.max(0, swing), 0, WIDTH / 2, hip);
    drawLeg(ctx, image, rowX, view, stride, Math.max(0, -swing), WIDTH / 2, WIDTH, hip);
  } else {
    drawLeg(ctx, image, rowX, view, 0, 0, 0, WIDTH, hip);
  }

  ctx.save();
  ctx.transform(1, 0, -lean / 96, 1, -lean * .41, bob);
  ctx.drawImage(art.body, -WIDTH / 2, -ANCHOR);
  const direction = view === 4 ? -1 : 1;
  const lift = rig.weapon === 'sling' ? 1.8 : rig.weapon === 'baton' ? 1.65 : 1.42;
  if (art.free) {
    const counter = rig.weapon === 'bow' ? reach * 1.12 : reach * .4;
    drawArm(ctx, image, rowX, art.free, -stride * .46 - direction * counter, null, 0);
  }
  drawArm(ctx, image, rowX, art.arm, stride * .48 + direction * (reach * lift - windup * .49), rig.weapon, reach);
  ctx.restore();
  ctx.restore();
  return true;
}
