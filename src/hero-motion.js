import { spriteView } from './direction.js';

const DIRECTORY = new URL('../assets/ink/figures/', import.meta.url);
const SCALE = .47;
const DIRECTIONS = ['south', 'southwest', 'west', 'northwest', 'north'];
const TRAVELER = {
  prefix: 'traveler', width: 192, height: 166, foot: 157,
  release: [[25, 62], [7, 65], [5, 55], [7, 42], [172, 41]],
  sheets: [DIRECTIONS[0], 'southwest-walk', ...DIRECTIONS.slice(2), 'southwest-cast'],
};
const SQUAD_ATLAS = { width: 224, height: 196, foot: 172, sheets: [...DIRECTIONS, 'idle'] };
const SQUAD = {
  guC01: { ...SQUAD_ATLAS, prefix: 'heroine' },
  guU01: { ...SQUAD_ATLAS, prefix: 'spearman', release: [[114, 143], [22, 123], [6, 83], [15, 47], [116, 13]] },
  guU02: { ...SQUAD_ATLAS, prefix: 'archer', release: [[111, 68], [55, 72], [58, 65], [65, 57], [70, 56]] },
  guU03: { ...SQUAD_ATLAS, prefix: 'monk', portrait: true },
  guU05: { ...SQUAD_ATLAS, prefix: 'horse-archer', portrait: true, scale: .62, attackTiming: [0, .20, .40, .67],
    oppositeAttacks: ['southeast', 'east', 'northeast'],
    release: [[103, 69], [67, 77], [66, 44], [74, 36], [108, 30], [153, 17], [155, 45], [160, 75]],
    bowAxis: [[5, 28], [-45, 36], [-50, 1], [-52, -21], [0, -1], [47, -34], [50, 1], [51, 31]] },
  guU30: { ...SQUAD_ATLAS, prefix: 'admiral', portrait: true,
    release: [[101, 83], [63, 66], [57, 58], [72, 53], [98, 52]] },
  guU33: { ...SQUAD_ATLAS, prefix: 'warden', portrait: true, sting: true, sheets: [...SQUAD_ATLAS.sheets, 'sting'],
    release: [[65, 72], [24, 86], [4, 78], [16, 38], [109, 57]] },
  guU36: { ...SQUAD_ATLAS, prefix: 'strategist', portrait: true,
    release: [[54, 66], [68, 58], [58, 53], [58, 50], [155, 59]] },
  guU95: { ...SQUAD_ATLAS, prefix: 'physician', portrait: true,
    release: [[78, 72], [53, 73], [52, 61], [51, 63], [153, 60]] },
  guT33: { ...SQUAD_ATLAS, prefix: 'mounted-general', portrait: true, scale: .70,
    release: [[105, 62], [25, 78], [18, 56], [22, 39], [115, 36]],
    throwGrip: [[112, 67], [112, 61], [98, 55], [101, 53], [111, 56]] },
};
const WALK_TIMING = [0, .24, .5, .76];
const DIAGONAL_WALK_TIMING = [0, .19, .33, .5, .69, .83];
const DIAGONAL_CAST_TIMING = [0, .13, .30, .48, .60, .83];
const atlases = new Map();
const projectedBowCels = new WeakMap();

function sheets(figure) {
  if (!atlases.has(figure)) {
    const names = [...figure.sheets, ...(figure.oppositeAttacks ?? [])];
    const images = names.map(name => {
      const image = new Image();
      image.src = new URL(`${figure.prefix}-${name}.webp`, DIRECTORY).href;
      return image;
    });
    atlases.set(figure, images);
  }
  const images = atlases.get(figure);
  const frames = 4 + (figure.attackTiming?.length ?? 2);
  return images.every((image, index) => image.complete && image.naturalHeight === figure.height &&
    image.naturalWidth === figure.width * (index < figure.sheets.length ? frames : figure.attackTiming.length)) ? images : null;
}

function frameAt(progress, timing) {
  for (let i = timing.length - 1; i > 0; i--) {
    if (progress >= timing[i]) return i;
  }
  return 0;
}

export function drawTravelerMotion(ctx, unit, view, mirror, gait, opacity) {
  return drawFrameMotion(ctx, TRAVELER, unit, view, mirror, gait, opacity);
}

export function hasSquadMotion(id) {
  return Object.hasOwn(SQUAD, id);
}

export function squadMotionPortrait(id) {
  const figure = SQUAD[id];
  return figure?.portrait ? new URL(`${figure.prefix}-portrait.webp`, DIRECTORY).href : null;
}

export function drawSquadMotion(ctx, id, unit, view, mirror, gait, opacity) {
  const figure = SQUAD[id];
  return figure ? drawFrameMotion(ctx, figure, unit, view, mirror, gait, opacity) : false;
}

export function paintedReleasePoint(id, dir, face, kind) {
  const figure = id === 'guC00' ? TRAVELER : SQUAD[id];
  if (!figure?.release || !sheets(figure)) return null;
  const { view, flip } = spriteView(dir, face);
  const mirror = view > 0 && view < 4 && !flip;
  const opposite = figure.oppositeAttacks && mirror;
  const releaseView = opposite ? 8 - view : view;
  const [x, y] = (kind === 'spearShot' ? figure.throwGrip ?? figure.release : figure.release)[releaseView];
  const scale = figure.scale ?? SCALE;
  return { x: (x - figure.width / 2) * scale * (mirror && !opposite ? -1 : 1), y: (y - figure.foot) * scale };
}

export function mountedBowAim(unit, target) {
  const figure = SQUAD.guU05;
  if (!sheets(figure)) return null;
  const targetY = target.y - (target.r ?? 14);
  const scale = figure.scale;
  let best, bestError = Infinity;
  for (const [dir, [px, py]] of figure.release.entries()) {
    const x = unit.x + (px - figure.width / 2) * scale;
    const y = unit.y + (py - figure.foot) * scale;
    const dx = target.x - x, dy = targetY - y;
    const angle = Math.atan2(dy, dx);
    const [ax, ay] = figure.bowAxis[dir];
    // Compare each painted shaft with the line from its own grip to the hit center.
    const error = Math.abs(Math.atan2(ax * dy - ay * dx, ax * dx + ay * dy));
    if (error < bestError) {
      bestError = error;
      best = { dir, x, y, angle, bowAngle: Math.atan2(ay, ax) };
    }
  }
  return best;
}

function projectBowCel(sheet, frame, dir, width, height) {
  let cels = projectedBowCels.get(sheet);
  if (!cels) {
    cels = new Map();
    projectedBowCels.set(sheet, cels);
  }
  if (cels.has(frame)) return cels.get(frame);
  const cel = document.createElement('canvas');
  cel.width = width;
  cel.height = height;
  const paint = cel.getContext('2d');
  const sourceX = frame * width;
  // Foreshorten the bow arm in the two views that need it. The lower half
  // keeps the original registration so the horse's feet stay planted.
  if (dir === 0) {
    for (let y = 0; y < height; y++) {
      const bend = -0.78 * Math.max(0, Math.min(y - 42, 29)) * Math.min(1, Math.max(0, (117 - y) / 45));
      paint.drawImage(sheet, sourceX, y, width, 1, bend, y, width, 1);
    }
  } else {
    for (let x = 0; x < width; x++) {
      const bend = Math.max(-30, Math.min(27, -.66 * (x - 112)));
      paint.drawImage(sheet, sourceX + x, 0, 1, 36, x, 0, 1, 36 + bend);
      paint.drawImage(sheet, sourceX + x, 36, 1, 34, x, 36 + bend, 1, 34);
      paint.drawImage(sheet, sourceX + x, 70, 1, 50, x, 70 + bend, 1, 50 - bend);
      paint.drawImage(sheet, sourceX + x, 120, 1, height - 120, x, 120, 1, height - 120);
    }
  }
  cels.set(frame, cel);
  return cel;
}

function drawFrameMotion(ctx, figure, unit, view, mirror, gait, opacity) {
  const loaded = sheets(figure);
  if (!loaded) return false;
  const diagonal = figure === TRAVELER && view === 1;
  const strike = unit.attackPoseTime > 0;
  let sheet = loaded[view];
  let frame;
  let bowProjection;
  if (strike) {
    const progress = 1 - Math.min(1, unit.attackPoseTime / unit.attackPoseDuration);
    if (diagonal) {
      sheet = loaded[5];
      frame = frameAt(progress, DIAGONAL_CAST_TIMING);
    } else if (figure.attackTiming) {
      const attackFrame = frameAt(progress, figure.attackTiming);
      const attackDir = mirror ? 8 - view : view;
      if (figure.bowAxis && (attackDir === 0 || attackDir === 5)) bowProjection = attackDir;
      if (mirror && figure.oppositeAttacks) {
        // Use a separately drawn pose to keep the bow in the left hand.
        sheet = loaded[figure.sheets.length + view - 1];
        frame = attackFrame;
        mirror = false;
      } else frame = 4 + attackFrame;
    } else if (progress >= .08 && progress < .76) {
      frame = progress < .37 ? 4 : 5;
      if (frame === 5 && figure.sting && unit.attackAction === 'sting') {
        sheet = loaded.at(-1);
        frame = view;
      }
    }
  }
  if (frame === undefined && (unit.moving || unit.dash) && gait.blend > .22) {
    frame = frameAt(gait.phase / (Math.PI * 2), diagonal ? DIAGONAL_WALK_TIMING : WALK_TIMING);
  }
  if (frame === undefined && diagonal) {
    sheet = loaded[5];
    frame = 0;
  }
  if (frame === undefined && figure !== TRAVELER) {
    sheet = loaded[5];
    frame = view;
  }
  if (frame === undefined) return false;
  const { width, height, foot } = figure;
  const scale = figure.scale ?? SCALE;
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.scale(mirror ? -scale : scale, scale);
  ctx.globalAlpha *= opacity;
  if (bowProjection === undefined) {
    ctx.drawImage(sheet, frame * width, 0, width, height, -width / 2, -foot, width, height);
  } else {
    const cel = projectBowCel(sheet, frame, bowProjection, width, height);
    ctx.drawImage(cel, -width / 2, -foot);
  }
  ctx.restore();
  return true;
}
