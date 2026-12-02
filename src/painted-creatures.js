import { spriteView } from './direction.js';

const DIRECTORY = new URL('../assets/ink/figures/', import.meta.url);
const CELL = 224;
const HEIGHT = 196;
const FOOT = 170;
const CART_SCALE = .66;
const DIRECTIONS = ['south', 'southwest', 'west', 'northwest', 'north'];
const CARTS = {
  guU102: { name: 'turtle-cart', muzzle: [[111, 154], [64, 136], [35, 127], [39, 93], [112, 80]], wheels: [
    [], [[14.3, -19.6, 9.8, 12.9], [62.3, -31.1, 7, 10.8]],
    [[-24.8, -18.5, 14, 14], [51.8, -18.9, 14.3, 14.3]],
    [[-53.5, -39.2, 6.3, 11.2], [-12.3, -19.3, 8.4, 12.9]], [],
  ] },
  guU103: { name: 'thunder-cart', wheels: [
    [], [[3.5, -22.4, 11.2, 14.7], [64.4, -46.5, 9.8, 13.6]],
    [[-49.7, -24.8, 16.4, 16.1], [51.8, -24.8, 16.4, 16.1]],
    [[-66.1, -56, 7.7, 11.5], [-11.2, -21.3, 9.8, 13.3]], [],
  ] },
  guT40: { name: 'royal-turtle-cart', muzzle: [[111, 151], [54, 92], [49, 97], [51, 76], [112, 73]], wheels: [
    [], [[14.7, -19.9, 9.8, 12.9], [61.9, -32.2, 7, 10.8]],
    [[-20.3, -19.6, 14, 14], [56, -19.9, 14.3, 14.3]],
    [[-54.6, -39.2, 6.3, 11.2], [-13.3, -20.6, 8.4, 12.9]], [],
  ] },
  guT46: { name: 'royal-thunder-cart', wheels: [
    [], [[3.5, -22.4, 11.2, 14.7], [64.4, -46.5, 9.8, 13.6]],
    [[-49.7, -25.2, 16.4, 16.1], [51.8, -25.2, 16.4, 16.1]],
    [[-66.1, -56.3, 7.7, 11.5], [-11.2, -21.7, 9.8, 13.3]], [],
  ] },
};
const IMAGES = new Map();
let tanukiRequested = false;
const STEP_X = [0, -.71, -1, -.71, 0];
const STEP_Y = [1, .71, 0, -.71, -1];

export function paintedCartPortrait(id) {
  return CARTS[id] ? new URL(`${CARTS[id].name}-portrait.webp`, DIRECTORY).href : null;
}

function spriteSheet(name, cells) {
  if (!IMAGES.has(name)) {
    const image = new Image();
    image.src = new URL(`${name}.webp`, DIRECTORY).href;
    IMAGES.set(name, image);
  }
  const image = IMAGES.get(name);
  return image.complete && image.naturalWidth === CELL * cells && image.naturalHeight === HEIGHT ? image : null;
}

function facing(dir, face) {
  const { view, flip } = spriteView(dir, face);
  return { view, mirror: view > 0 && view < 4 && !flip ? -1 : 1 };
}

function drawCell(ctx, image, cell) {
  ctx.drawImage(image, CELL * cell, 0, CELL, HEIGHT, -CELL / 2, -FOOT, CELL, HEIGHT);
}

function cartShift(unit, view) {
  const phase = (unit.anim || 0) * 1.22;
  const recoil = unit.attackPoseTime > 0 ? Math.sin(Math.PI * unit.attackPoseTime / unit.attackPoseDuration) ** 2 : 0;
  const lift = unit.moving || unit.dash ? Math.sin(phase * 2) * 1.15 : 0;
  return { x: -STEP_X[view] * recoil * 4, y: -STEP_Y[view] * recoil * 2 + lift };
}

export function paintedCartReleasePoint(id, unit, dir) {
  const cart = CARTS[id];
  if (!cart?.muzzle || !spriteSheet(cart.name, 5)) return null;
  const { view, mirror } = facing(dir, unit.face);
  const [x, y] = cart.muzzle[view], shift = cartShift(unit, view);
  return { x: (x - CELL / 2 + shift.x) * CART_SCALE * mirror, y: (y - FOOT + shift.y) * CART_SCALE };
}

function rotateWheel(ctx, image, view, [x, y, rx, ry], phase) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-phase);
  ctx.drawImage(image, view * CELL + CELL / 2 + x - rx, FOOT + y - ry,
    rx * 2, ry * 2, -1, -1, 2, 2);
  ctx.restore();
}

export function drawPaintedCart(ctx, id, unit, opacity = 1) {
  const model = CARTS[id];
  if (!model) return false;
  const image = spriteSheet(model.name, 5);
  if (!image) return false;
  const casting = unit.attackPoseTime > 0;
  const { view, mirror } = facing(casting ? unit.attackDir ?? unit.dir : unit.dir, unit.face);
  const phase = (unit.anim || 0) * 1.22;
  const shift = cartShift(unit, view);
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.scale(CART_SCALE * mirror, CART_SCALE);
  ctx.globalAlpha *= opacity;
  ctx.translate(shift.x, shift.y);
  drawCell(ctx, image, view);
  for (const wheel of model.wheels[view]) rotateWheel(ctx, image, view, wheel, phase);
  ctx.restore();
  return true;
}

export function drawPaintedTanuki(ctx, enemy, time, opacity) {
  if (enemy.mon.id !== 'gmM25') return false;
  if (!tanukiRequested) {
    tanukiRequested = true;
    for (const name of DIRECTIONS) spriteSheet(`tanuki-${name}`, 6);
  }
  const age = time - (enemy.attackAt ?? -Infinity);
  const pounce = age >= 0 && age < .29;
  const { view, mirror } = facing(pounce ? enemy.attackDir ?? enemy.dir : enemy.dir, enemy.face);
  const standing = !enemy.moving && !pounce;
  let image = spriteSheet(`tanuki-${standing ? 'idle' : DIRECTIONS[view]}`, standing ? 5 : 6);
  let cell = standing ? view : pounce ? (age < .085 ? 4 : 5) : Math.floor(enemy.anim * 1.6) % 4;
  if (!image && !standing) {
    image = spriteSheet('tanuki-idle', 5);
    cell = view;
  }
  if (!image) return false;
  const scale = enemy.boss ? .59 : enemy.elite ? .49 : .40;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.scale(mirror * scale, scale);
  ctx.globalAlpha *= opacity;
  drawCell(ctx, image, cell);
  ctx.restore();
  return true;
}
