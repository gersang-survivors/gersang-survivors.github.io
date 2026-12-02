import { paintedPortrait } from './painted-figures.js';

const BASE = new URL('../assets/ink/', import.meta.url);
const PORTRAITS = new Set(['guC00', 'guC01', 'guU02', 'guU30', 'guU32', 'guU95', 'guU103']);
const IMAGES = new Map();
const PREVIEWS = new Map();

function artwork(key) {
  if (IMAGES.has(key)) return IMAGES.get(key);
  const image = new Image();
  const entry = { image: null, pattern: null };
  entry.ready = new Promise(resolve => {
    image.onload = () => { entry.image = image; resolve(image); };
    image.onerror = () => resolve(null);
    image.src = new URL(`${key}.webp`, BASE).href;
  });
  IMAGES.set(key, entry);
  return entry;
}

export function publishedPortrait(id) {
  return paintedPortrait(id) || (PORTRAITS.has(id) ? new URL(`portraits/${id}.webp`, BASE).href : null);
}

export function paintPublishedTerrain(ctx, key, x, y, w, h, cameraX, cameraY) {
  const entry = artwork(key);
  if (!entry.image) return false;
  const tile = entry.image;
  if (!entry.pattern) {
    const mirrored = document.createElement('canvas');
    mirrored.width = tile.width * 2;
    mirrored.height = tile.height * 2;
    const mc = mirrored.getContext('2d');
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        mc.setTransform(col ? -1 : 1, 0, 0, row ? -1 : 1,
          col * mirrored.width, row * mirrored.height);
        mc.drawImage(tile, 0, 0);
      }
    }
    entry.pattern = ctx.createPattern(mirrored, 'repeat');
  }
  if (!entry.pattern) return false;
  const ox = cameraX % (tile.width * 2), oy = cameraY % (tile.height * 2);
  ctx.save();
  ctx.translate(x - ox, y - oy);
  ctx.fillStyle = entry.pattern;
  ctx.fillRect(ox, oy, w, h);
  ctx.restore();
  return true;
}

export function drawMountainPass(ctx, width, height, full = false) {
  const entry = artwork('mountain-pass');
  const image = entry.image;
  if (!image) return false;
  ctx.save();
  if (full) {
    const scale = Math.max(width / image.width, height / image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  } else {
    if (!entry.horizon) {
      const horizon = document.createElement('canvas');
      horizon.width = image.width;
      horizon.height = image.height;
      const painter = horizon.getContext('2d');
      painter.drawImage(image, 0, 0);
      painter.globalCompositeOperation = 'destination-in';
      const fade = painter.createLinearGradient(0, 0, 0, horizon.height);
      fade.addColorStop(0, '#000');
      fade.addColorStop(0.32, '#000');
      fade.addColorStop(1, '#0000');
      painter.fillStyle = fade;
      painter.fillRect(0, 0, horizon.width, horizon.height);
      entry.horizon = horizon;
    }
    ctx.globalAlpha = 0.32;
    ctx.drawImage(entry.horizon, 0, 0, width, Math.min(height * 0.31, width * 0.34));
  }
  ctx.restore();
  return true;
}

function arenaArtwork(map, texture) {
  if (map === 'lake' || map === 'lake-cave' || map === 'pirate' || map === 'grotto') return 'battle-shore';
  return texture === 'cavern' || texture === 'tomb' ? 'battle-cavern' : 'battle-pass';
}

export function drawArenaPainting(ctx, map, texture, cameraX, cameraY) {
  const entry = artwork(arenaArtwork(map, texture));
  if (!entry.image) return false;
  if (!entry.arena) {
    const canvas = document.createElement('canvas');
    canvas.width = entry.image.width;
    canvas.height = entry.image.height;
    const paint = canvas.getContext('2d');
    paint.drawImage(entry.image, 0, 0);
    paint.globalCompositeOperation = 'destination-in';
    for (const [x, y] of [[canvas.width, 0], [0, canvas.height]]) {
      const fade = paint.createLinearGradient(0, 0, x, y);
      fade.addColorStop(0, '#0000');
      fade.addColorStop(0.065, '#000');
      fade.addColorStop(0.935, '#000');
      fade.addColorStop(1, '#0000');
      paint.fillStyle = fade;
      paint.fillRect(0, 0, canvas.width, canvas.height);
    }
    entry.arena = canvas;
  }
  const width = 1130, height = width * entry.arena.height / entry.arena.width;
  ctx.drawImage(entry.arena, -width / 2 - cameraX, -height / 2 - cameraY, width, height);
  return true;
}

export function loadPublishedMapPreview(mission, texture) {
  if (!PREVIEWS.has(mission.key)) PREVIEWS.set(mission.key, artwork(arenaArtwork(mission.map, texture)).ready.then(image => {
    if (!image) return null;
    const cvs = document.createElement('canvas');
    cvs.width = 196;
    cvs.height = 138;
    const ctx = cvs.getContext('2d');
    ctx.drawImage(image, 0, 0, cvs.width, cvs.height);
    ctx.translate(cvs.width / 2, cvs.height / 2);
    ctx.scale(0.24, 0.24);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#524238';
    ctx.fillStyle = '#48372e46';
    for (const p of mission.patches) ctx.fillRect(p.x - p.width / 2, p.y - p.height / 2, p.width, p.height);
    ctx.lineWidth = 6;
    ctx.setLineDash([11, 13]);
    ctx.beginPath(); ctx.moveTo(0, 0);
    for (const [x, y] of mission.points) ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = '#9c4433';
    for (const [x, y] of mission.points) {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    return cvs.toDataURL('image/webp', 0.8);
  }));
  return PREVIEWS.get(mission.key);
}
