const DIRECTORY = new URL('../assets/ink/figures/', import.meta.url);
const CELL = 192;
const HEIGHT = 166;
const FOOT = 157;
const SCALE = .47;
const SHEETS = ['south', 'southwest-walk', 'west', 'northwest', 'north', 'southwest-cast'];
const WALK_TIMING = [0, .24, .5, .76];
const DIAGONAL_WALK_TIMING = [0, .19, .33, .5, .69, .83];
const DIAGONAL_CAST_TIMING = [0, .13, .30, .48, .60, .83];
let images;

function sheets() {
  if (!images) {
    images = SHEETS.map(name => {
      const image = new Image();
      image.src = new URL(`traveler-${name}.webp`, DIRECTORY).href;
      return image;
    });
  }
  return images.every(image => image.complete && image.naturalWidth === CELL * 6) ? images : null;
}

function frameAt(progress, timing) {
  for (let i = timing.length - 1; i > 0; i--) {
    if (progress >= timing[i]) return i;
  }
  return 0;
}

export function drawTravelerMotion(ctx, unit, view, mirror, gait, opacity) {
  const loaded = sheets();
  if (!loaded) return false;
  const diagonal = view === 1;
  const strike = unit.attackPoseTime > 0;
  let sheet = loaded[view];
  let frame;
  if (strike) {
    const progress = 1 - Math.min(1, unit.attackPoseTime / unit.attackPoseDuration);
    if (diagonal) {
      sheet = loaded[5];
      frame = frameAt(progress, DIAGONAL_CAST_TIMING);
    } else if (progress >= .08 && progress < .76) {
      frame = progress < .37 ? 4 : 5;
    }
  }
  if (frame === undefined && (unit.moving || unit.dash) && gait.blend > .22) {
    frame = frameAt(gait.phase / (Math.PI * 2), diagonal ? DIAGONAL_WALK_TIMING : WALK_TIMING);
  }
  if (frame === undefined && diagonal) {
    sheet = loaded[5];
    frame = 0;
  }
  if (frame === undefined) return false;
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.scale(mirror ? -SCALE : SCALE, SCALE);
  ctx.globalAlpha *= opacity;
  ctx.drawImage(sheet, frame * CELL, 0, CELL, HEIGHT, -CELL / 2, -FOOT, CELL, HEIGHT);
  ctx.restore();
  return true;
}
