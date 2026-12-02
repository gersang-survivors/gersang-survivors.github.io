const DIRECTORY = new URL('../assets/ink/figures/', import.meta.url);
const SCALE = .47;
const DIRECTIONS = ['south', 'southwest', 'west', 'northwest', 'north'];
const TRAVELER = {
  prefix: 'traveler', width: 192, height: 166, foot: 157,
  sheets: [DIRECTIONS[0], 'southwest-walk', ...DIRECTIONS.slice(2), 'southwest-cast'],
};
const SQUAD_ATLAS = { width: 224, height: 196, foot: 172, sheets: [...DIRECTIONS, 'idle'] };
const SQUAD = {
  guC01: { ...SQUAD_ATLAS, prefix: 'heroine' },
  guU01: { ...SQUAD_ATLAS, prefix: 'spearman' },
  guU02: { ...SQUAD_ATLAS, prefix: 'archer' },
  guU03: { ...SQUAD_ATLAS, prefix: 'monk', portrait: true },
  guU05: { ...SQUAD_ATLAS, prefix: 'horse-archer', portrait: true, scale: .62, attackTiming: [0, .20, .40, .67] },
  guU30: { ...SQUAD_ATLAS, prefix: 'admiral', portrait: true },
  guU33: { ...SQUAD_ATLAS, prefix: 'warden', portrait: true, sting: true, sheets: [...SQUAD_ATLAS.sheets, 'sting'] },
  guU36: { ...SQUAD_ATLAS, prefix: 'strategist', portrait: true },
  guU95: { ...SQUAD_ATLAS, prefix: 'physician', portrait: true },
  guT33: { ...SQUAD_ATLAS, prefix: 'mounted-general', portrait: true, scale: .70 },
};
const WALK_TIMING = [0, .24, .5, .76];
const DIAGONAL_WALK_TIMING = [0, .19, .33, .5, .69, .83];
const DIAGONAL_CAST_TIMING = [0, .13, .30, .48, .60, .83];
const atlases = new Map();

function sheets(figure) {
  if (!atlases.has(figure)) {
    const images = figure.sheets.map(name => {
      const image = new Image();
      image.src = new URL(`${figure.prefix}-${name}.webp`, DIRECTORY).href;
      return image;
    });
    atlases.set(figure, images);
  }
  const images = atlases.get(figure);
  const frames = 4 + (figure.attackTiming?.length ?? 2);
  return images.every(image => image.complete &&
    image.naturalWidth === figure.width * frames && image.naturalHeight === figure.height) ? images : null;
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
      frame = 4 + frameAt(progress, figure.attackTiming);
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
