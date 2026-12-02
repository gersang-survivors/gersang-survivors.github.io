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
    release: [[146, 51], [75, 46], [66, 44], [64, 37], [79, 37], [153, 44], [155, 45], [151, 46]] },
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

function drawFrameMotion(ctx, figure, unit, view, mirror, gait, opacity) {
  const loaded = sheets(figure);
  if (!loaded) return false;
  const diagonal = figure === TRAVELER && view === 1;
  const strike = unit.attackPoseTime > 0;
  let sheet = loaded[view];
  let frame;
  if (strike) {
    const progress = 1 - Math.min(1, unit.attackPoseTime / unit.attackPoseDuration);
    if (diagonal) {
      sheet = loaded[5];
      frame = frameAt(progress, DIAGONAL_CAST_TIMING);
    } else if (figure.attackTiming) {
      const attackFrame = frameAt(progress, figure.attackTiming);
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
  ctx.drawImage(sheet, frame * width, 0, width, height, -width / 2, -foot, width, height);
  ctx.restore();
  return true;
}
