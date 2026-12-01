const LOCAL = new URL('../assets-local/', import.meta.url);
const FRAME_OFFSETS = 1216;
const FRAME_BOUNDS = 2416;
// Packed order measured from SwordK_online; mirrored assets use the same layout here.
const PACKED_DIRECTION = [4, 0, 1, 2, 3, 2, 1, 0];
const HERO_DIRECTION = [0, 1, 2, 3, 4, 3, 2, 1];
const VISUAL_STATES = new WeakMap();
const ASSETS = new Map();
const PORTRAITS = new Map();
const HUD_PORTRAITS = new Map();
const MAP_PREVIEWS = new Map();
const HERO_FRAMES = new WeakMap();
const INK_FRAMES = new WeakMap();
const WASH_FRAMES = new WeakMap();
const MAX_ASSETS = 44;
const MAX_FRAMES = 96;
const MAX_AGF_BYTES = 32 * 1024 * 1024;
const HERO_ACTIONS = {
  idle: { animationDelayMs: 1600 },
  move: { animationDelayMs: 900 },
  attack: { animationDelayMs: 720 },
  death: { animationDelayMs: 1370 },
};
const CHARIOT_THUNDER = ['thunderTravel', 'lightning'];
const CHARIOT_FIRE = ['turtleFireball', 'fireFloor', 'fireDragon'];
const SKILL_ART = {
  guU03: ['heal'],
  guU30: ['powerWave', 'powerWaveHit'],
  guU33: ['inferno'],
  guU35: ['lightningHit'],
  guU36: ['bindShot', 'bindFloor', 'binding'],
  guU87: ['lightningHit'],
  guU95: ['needle', 'needleImpact'],
  guU102: CHARIOT_FIRE,
  guU103: CHARIOT_THUNDER,
  guT19: ['lightningHit'],
  guT29: ['heal'],
  guT33: ['spinningSpear'],
  guT40: CHARIOT_FIRE,
  guT46: CHARIOT_THUNDER,
  guT58: ['lightningHit'],
  guT86: ['lightningHit'],
  guT114: ['bombFall', 'bombImpact'],
  guD58: ['thorn'],
  guV05: ['cyclone'],
  guV29: ['thousandFlashFloor', 'thousandFlashMain', 'allBurnFloor', 'allBurnMain', 'lightningHit'],
};
const SPEARMAN_FILE = 'Assets/Textures/Characters/SwordK_online.agf';
const SPEARMAN_FALLBACK = {
  files: { sword: { path: SPEARMAN_FILE } },
  actions: Object.fromEntries([
    ['idle', 91, 8, 1600, true], ['move', 171, 8, 1120, true],
    ['attack', 0, 8, 720, true], ['death', 40, 10, 1370, false],
  ].map(([name, firstFrame, framesPerDirection, animationDelayMs, mirroringEnabled]) =>
    [name, { file: 'sword', firstFrame, framesPerDirection, animationDelayMs, mirroringEnabled }])),
};
let catalog;
let expeditionArt;
let catalogLoad;

function requestCatalog() {
  if (catalogLoad) return catalogLoad;
  const units = fetch(new URL('original-animation-index.json', LOCAL), { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : null)
    .then(index => { if (index?.schemaVersion === 2) catalog = index.units; })
    .catch(() => {});
  const expedition = fetch(new URL('expedition-originals.json', LOCAL), { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : null)
    .then(index => { if (index?.schemaVersion === 1) expeditionArt = index; })
    .catch(() => {});
  catalogLoad = Promise.all([units, expedition]);
  return catalogLoad;
}

function assetEntry(path) {
  if (!/^(?:assets\/textures\/(?:(?:characters|herocharacter|objects|skills)\/[^/\\]+|tiles\/modern\/[^/\\]+\/[^/\\]+|ui\/(?:village\/struct\/korea|portraits)\/[^/\\]+)|online\/map\/[^/\\]+)\.agf$/i.test(path)) return null;
  if (ASSETS.has(path)) {
    const entry = ASSETS.get(path);
    ASSETS.delete(path);
    ASSETS.set(path, entry);
    return entry;
  }
  const entry = { asset: null };
  ASSETS.set(path, entry);
  while (ASSETS.size > MAX_ASSETS) ASSETS.delete(ASSETS.keys().next().value);
  entry.ready = readAgf(new URL('client-originals/' + path.split('/').map(encodeURIComponent).join('/'), LOCAL))
    .then(asset => { entry.asset = asset; }).catch(() => {});
  return entry;
}
const originalAsset = path => assetEntry(path)?.asset;
const originalEntry = id => expeditionArt?.units?.[id] || catalog?.[id] || (id === 'guU01' ? SPEARMAN_FALLBACK : null);

function terrainPattern(ctx, asset) {
  if (!asset) return null;
  if (!asset.pattern) {
    const tile = agfFrame(asset, 0);
    if (!tile) return null;
    const canvas = document.createElement('canvas');
    canvas.width = asset.width;
    canvas.height = asset.height;
    const tileCtx = canvas.getContext('2d');
    // Original ground tiles are diamonds. Offset half rows to form a repeatable block.
    for (const startY of [-asset.height / 2, 0, asset.height / 2]) {
      const offsetX = startY === 0 ? 0 : asset.width / 2;
      for (const startX of [offsetX - asset.width, offsetX]) {
        tileCtx.drawImage(washFrame(tile, 'ground'), startX + tile.x, startY + tile.y);
      }
    }
    asset.pattern = ctx.createPattern(canvas, 'repeat');
  }
  return asset.pattern;
}

export function drawOriginalTerrain(ctx, key, cameraX, cameraY, width, height) {
  requestCatalog();
  const asset = originalAsset(expeditionArt?.terrains?.[key]);
  const pattern = terrainPattern(ctx, asset);
  if (!pattern) return false;
  ctx.save();
  const x = ((cameraX % asset.width) + asset.width) % asset.width;
  const y = ((cameraY % asset.height) + asset.height) % asset.height;
  ctx.translate(-x, -y);
  ctx.fillStyle = '#a29c90';
  ctx.fillRect(0, 0, width + x, height + y);
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width + x, height + y);
  ctx.restore();
  return true;
}

export function drawOriginalTerrainPatches(ctx, key, patches) {
  const materials = expeditionArt?.terrainDetails?.[key];
  for (const patch of patches) {
    const pattern = terrainPattern(ctx, originalAsset(materials?.[patch.type]));
    if (!pattern) continue;
    ctx.fillStyle = pattern;
    ctx.fillRect(patch.x - patch.width / 2, patch.y - patch.height / 2, patch.width, patch.height);
  }
}

export function drawOriginalScenery(ctx, key) {
  for (const { path, index = 0, x, y, scale = 1 } of expeditionArt?.scenery?.[key] || []) {
    const asset = originalAsset(path);
    const frame = asset && agfFrame(asset, index);
    if (!frame) continue;
    const width = frame.canvas.width * scale;
    const height = frame.canvas.height * scale;
    ctx.drawImage(washFrame(frame), x - width / 2, y - height, width, height);
  }
}

export function preloadOriginalSkillArt(units) {
  requestCatalog().then(() => {
    const effects = new Set(units.flatMap(id => SKILL_ART[id] || []));
    for (const key of effects) assetEntry(expeditionArt?.skillEffects?.[key]);
  });
}

function tonedCanvas(frame, target, paint) {
  const { canvas: source, x, y } = frame;
  target.width = source.width;
  target.height = source.height;
  const ctx = target.getContext('2d');
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, target.width, target.height);
  paint(image.data, target.width, x, y);
  ctx.putImageData(image, 0, 0);
  return target;
}

function washFrame(frame, role = 'figure') {
  if (WASH_FRAMES.has(frame)) return WASH_FRAMES.get(frame);
  const canvas = tonedCanvas(frame, document.createElement('canvas'), (pixels, width, left, top) => {
    const ground = role === 'ground';
    const low = ground ? 72 : 13, high = ground ? 244 : 246;
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue;
      const light = (54 * pixels[i] + 183 * pixels[i + 1] + 19 * pixels[i + 2]) / (256 * 255);
      const x = (i / 4) % width + left, y = Math.floor(i / (4 * width)) + top;
      const grain = ((Math.imul(x, 37) ^ Math.imul(y, 61)) & 7) - 3;
      const wash = low + (high - low) * Math.pow(light, ground ? 0.74 : 0.91) + grain;
      pixels[i] = wash + 5;
      pixels[i + 1] = wash + 2;
      pixels[i + 2] = wash - 5;
    }
  });
  WASH_FRAMES.set(frame, canvas);
  return canvas;
}

function inkSkillFrame(frame) {
  if (INK_FRAMES.has(frame)) return INK_FRAMES.get(frame);
  const { width, height } = frame.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(frame.canvas, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const rgba = pixels.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = rgba[i + 3];
      if (!alpha) continue;
      const pigment = Math.max(0, Math.min(1, (alpha - 43) / 100));
      const core = Math.max(0, (alpha - 168) / 87);
      const paper = 1 - pigment * (1 - core * 0.72);
      // Sample against the full sprite so its moving crop does not shift the grain.
      const grain = ((Math.imul(x + frame.x, 37) ^ Math.imul(y + frame.y, 61)) & 15) - 7;
      rgba[i] = 27 + 213 * paper + grain;
      rgba[i + 1] = 24 + 200 * paper + grain;
      rgba[i + 2] = 21 + 173 * paper + grain;
      rgba[i + 3] = Math.min(230, alpha * 1.85 + grain * 2);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  INK_FRAMES.set(frame, canvas);
  return canvas;
}

export function drawOriginalSkillArt(ctx, key, progress, x, y, scale = 1) {
  const asset = originalAsset(expeditionArt?.skillEffects?.[key]);
  if (!asset) return false;
  const frame = agfFrame(asset, Math.min(asset.count - 1, Math.floor(progress * asset.count)));
  if (!frame) return false;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(inkSkillFrame(frame), x + (frame.x - asset.width / 2) * scale,
    y + (frame.y - asset.height / 2) * scale, frame.canvas.width * scale, frame.canvas.height * scale);
  ctx.restore();
  return true;
}

export function drawDirectionalSkillArt(ctx, key, progress, x, y, angle, scale) {
  const asset = originalAsset(expeditionArt?.skillEffects?.[key]);
  if (!asset || asset.count % 9) return false;
  // These projectile atlases pack nine right-facing angles and mirror on the left.
  const frames = asset.count / 9;
  const mirror = Math.cos(angle) < -0.001;
  const facing = Math.atan2(Math.sin(angle), Math.abs(Math.cos(angle)));
  const direction = Math.round((facing + Math.PI / 2) / (Math.PI / 8));
  const frame = direction * frames + Math.min(frames - 1, Math.floor(progress * frames));
  ctx.save();
  ctx.translate(x, y);
  if (mirror) ctx.scale(-1, 1);
  const drawn = drawOriginalSkillArt(ctx, key, (frame + 0.5) / asset.count, 0, 0, scale);
  ctx.restore();
  return drawn;
}

async function readAgf(url) {
  const response = await fetch(url);
  if (!response.ok) return null;
  const view = new DataView(await response.arrayBuffer());
  if (view.byteLength < FRAME_BOUNDS || view.getUint32(0, true) !== 35) return null;
  const width = view.getUint32(4, true);
  const height = view.getUint32(8, true);
  const count = view.getUint32(12, true);
  if (!width || !height || !count || FRAME_OFFSETS + 4 * count > FRAME_BOUNDS) return null;
  const trailer = FRAME_BOUNDS + count * 8;
  const start = trailer + 48;
  if (start > view.byteLength) return null;
  const end = start + view.getUint32(trailer + 44, true);
  const size = view.getUint32(trailer, true);
  if (end > view.byteLength || size > MAX_AGF_BYTES) return null;
  const compressed = new Blob([view.buffer.slice(start, end)]);
  const stream = compressed.stream().pipeThrough(new DecompressionStream('deflate'));
  const rgba = new Uint8Array(await new Response(stream).arrayBuffer());
  if (rgba.length !== size) return null;
  return { view, width, height, count, rgba, frames: new Map(), anchors: new Map() };
}

function boundsFor(agf, number) {
  if (!Number.isInteger(number) || number < 0 || number >= agf.count) return null;
  const { view } = agf;
  const offset = FRAME_BOUNDS + 8 * number;
  const x = view.getUint16(offset, true);
  const y = view.getUint16(offset + 2, true);
  const width = view.getUint16(offset + 4, true);
  const height = view.getUint16(offset + 6, true);
  return width && height && x + width <= agf.width && y + height <= agf.height
    ? { x, y, width, height } : null;
}

function agfFrame(agf, number) {
  if (agf.frames.has(number)) return agf.frames.get(number);
  const bounds = boundsFor(agf, number);
  if (!bounds) return null;
  const { x, y, width, height } = bounds;
  const { view, count, rgba } = agf;
  const first = view.getUint32(FRAME_OFFSETS + 4 * number, true);
  const end = number === count - 1 ? rgba.length : view.getUint32(FRAME_OFFSETS + 4 * (number + 1), true);
  if (first > end || end > rgba.length || (end - first) % 4) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  const pixels = image.data;
  let pixel = 0;
  for (let i = first; i < end; i += 4) {
    const a = rgba[i], r = rgba[i + 1], g = rgba[i + 2], b = rgba[i + 3];
    if (!a && !g && !b) {
      pixel += r;
    } else {
      if (pixel >= width * height) return null;
      const offset = pixel++ * 4;
      pixels[offset] = r;
      pixels[offset + 1] = g;
      pixels[offset + 2] = b;
      pixels[offset + 3] = a;
    }
  }
  if (pixel !== width * height) return null;
  ctx.putImageData(image, 0, 0);
  const frame = { canvas, x, y };
  agf.frames.set(number, frame);
  if (agf.frames.size > MAX_FRAMES) agf.frames.delete(agf.frames.keys().next().value);
  return frame;
}

function layeredHeroFrame(pose, direction, time) {
  const group = pose.order.length === 1 ? 0 : HERO_DIRECTION[direction];
  const frameNumber = group * pose.frames + pose.playback[time];
  let cache = HERO_FRAMES.get(pose);
  if (cache?.has(frameNumber)) return cache.get(frameNumber);
  const layers = pose.order[group].map(part => originalAsset(pose.parts[part]));
  if (layers.some(asset => !asset)) return null;
  const pieces = layers.map(asset => agfFrame(asset, frameNumber)).filter(Boolean);
  if (!pieces.length) return null;
  const left = Math.min(...pieces.map(piece => piece.x));
  const top = Math.min(...pieces.map(piece => piece.y));
  const right = Math.max(...pieces.map(piece => piece.x + piece.canvas.width));
  const bottom = Math.max(...pieces.map(piece => piece.y + piece.canvas.height));
  const canvas = document.createElement('canvas');
  canvas.width = right - left;
  canvas.height = bottom - top;
  const ctx = canvas.getContext('2d');
  for (const piece of pieces) ctx.drawImage(piece.canvas, piece.x - left, piece.y - top);
  const frame = { canvas, x: left, y: top };
  if (!cache) { cache = new Map(); HERO_FRAMES.set(pose, cache); }
  cache.set(frameNumber, frame);
  return frame;
}

function thumbnail(frame, size, padding) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const { width, height } = frame.canvas;
  const scale = (size - 2 * padding) / Math.max(width, height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(frame.canvas, (size - width * scale) / 2, (size - height * scale) / 2, width * scale, height * scale);
  const toned = washFrame({ canvas, x: 0, y: 0 });
  return toned.toDataURL();
}

export function loadOriginalPortrait(id) {
  if (!PORTRAITS.has(id)) PORTRAITS.set(id, requestCatalog().then(async () => {
    const hero = expeditionArt?.heroLayers?.[id];
    if (hero) {
      const idle = hero.poses['hth/idle'];
      await Promise.all(Object.values(idle.parts).map(path => assetEntry(path)?.ready));
      const frame = layeredHeroFrame(idle, 0, 0);
      return frame ? thumbnail(frame, 80, 4) : null;
    }
    const entry = originalEntry(id);
    const idle = entry?.actions?.idle;
    const source = idle && assetEntry(entry.files[idle.file]?.path);
    if (!source) return null;
    await source.ready;
    if (!source.asset) return null;
    const frame = agfFrame(source.asset, idle.firstFrame + (idle.mirroringEnabled ? 4 * idle.framesPerDirection : 0));
    return frame ? thumbnail(frame, 80, 4) : null;
  }).catch(() => null));
  return PORTRAITS.get(id);
}

export function loadOriginalHudPortrait(id) {
  if (!HUD_PORTRAITS.has(id)) HUD_PORTRAITS.set(id, requestCatalog().then(async () => {
    const portrait = expeditionArt?.hudPortraits?.[id];
    const source = assetEntry(portrait?.path);
    if (source) {
      await source.ready;
      const frame = source.asset && agfFrame(source.asset, portrait.frame);
      if (frame) return thumbnail(frame, 80, 0);
    }
    return loadOriginalPortrait(id);
  }).catch(() => null));
  return HUD_PORTRAITS.get(id);
}

export function loadOriginalMapPreview(key) {
  if (!MAP_PREVIEWS.has(key)) MAP_PREVIEWS.set(key, requestCatalog().then(async () => {
    const source = assetEntry(expeditionArt?.maps?.[key]);
    if (!source) return null;
    await source.ready;
    const frame = source.asset && agfFrame(source.asset, 0);
    return frame ? thumbnail(frame, 112, 0) : null;
  }).catch(() => null));
  return MAP_PREVIEWS.get(key);
}

export function drawOriginalBuilding(ctx, key, x, y) {
  requestCatalog();
  const asset = originalAsset(expeditionArt?.buildings?.[key]);
  const frame = asset && agfFrame(asset, 0);
  if (!frame) return false;
  const scale = Math.min(1, 180 / frame.canvas.width);
  const width = frame.canvas.width * scale;
  const height = frame.canvas.height * scale;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(washFrame(frame), x - width / 2, y - height, width, height);
  ctx.restore();
  return true;
}

function idleAnchor(asset, idle) {
  if (asset.anchors.has(idle.firstFrame)) return asset.anchors.get(idle.firstFrame);
  const bounds = Array.from({ length: 5 }, (_, group) =>
    boundsFor(asset, idle.firstFrame + group * idle.framesPerDirection)).filter(Boolean);
  if (!bounds.length) return null;
  const median = values => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const anchor = {
    y: median(bounds.map(box => box.y + box.height)),
    height: median(bounds.map(box => box.height)),
  };
  asset.anchors.set(idle.firstFrame, anchor);
  return anchor;
}

function visualAction(actions, unit, time) {
  let state = VISUAL_STATES.get(unit);
  if (!state) {
    state = { lastLunge: 0, attackAt: -Infinity, downAt: null };
    VISUAL_STATES.set(unit, state);
  }
  const lunge = unit.lunge || 0;
  if (lunge > state.lastLunge) state.attackAt = time;
  if (typeof unit.attackAt === 'number') state.attackAt = Math.max(state.attackAt, unit.attackAt);
  state.lastLunge = lunge;
  state.downAt = unit.down ? state.downAt ?? time : null;
  if (state.downAt != null && actions.death) return { name: 'death', elapsed: time - state.downAt };
  if (state.downAt == null && actions.cast && unit.castAt != null && time - unit.castAt < actions.cast.animationDelayMs / 1000) {
    return { name: 'cast', elapsed: time - unit.castAt };
  }
  if (state.downAt == null && actions.attack && time - state.attackAt < actions.attack.animationDelayMs / 1000) {
    return { name: 'attack', elapsed: time - state.attackAt };
  }
  return { name: unit.moving ? 'move' : 'idle', elapsed: time };
}

export function drawOriginalUnit(ctx, id, unit, time, alpha, targetHeight) {
  requestCatalog();
  const hero = expeditionArt?.heroLayers?.[id];
  if (hero) {
    const { name, elapsed } = visualAction(HERO_ACTIONS, unit, time);
    const weapon = unit.role === 'hero' ? hero.armed : 'hth';
    const pose = hero.poses[weapon + '/' + name];
    const dir = (name === 'attack' ? unit.attackDir : null) ?? unit.dir ?? 0;
    const phase = elapsed * 1000 / HERO_ACTIONS[name].animationDelayMs;
    const fraction = name === 'attack' || name === 'death' ? Math.min(1, phase) : phase % 1;
    const index = Math.min(pose.playback.length - 1, Math.floor(fraction * pose.playback.length));
    const frame = layeredHeroFrame(pose, dir, index);
    if (!frame) return false;
    ctx.save();
    ctx.translate(unit.x, unit.y);
    if (pose.order.length > 1 && dir > 0 && dir < 4) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.drawImage(washFrame(frame), frame.x - pose.center[0], frame.y - pose.center[1]);
    ctx.restore();
    return true;
  }
  const entry = originalEntry(id);
  if (!entry?.actions?.idle) return false;
  const { actions, files } = entry;
  const { name, elapsed } = visualAction(actions, unit, time);
  const idle = actions.idle;
  const idleAsset = originalAsset(files[idle.file]?.path);
  let action = actions[name] || idle;
  let asset = originalAsset(files[action.file]?.path);
  if (!asset) { action = idle; asset = idleAsset; }
  if (!asset || !idleAsset || !action.animationDelayMs) return false;

  const dir = (name === 'attack' || name === 'cast' ? unit.attackDir : null) ?? unit.dir ?? (unit.face < 0 ? 2 : 6);
  const finish = name === 'attack' || name === 'cast' || name === 'death';
  const fraction = elapsed * 1000 / action.animationDelayMs;
  const phase = finish ? Math.min(1, fraction) : fraction % 1;
  const index = Math.min(action.framesPerDirection - 1, Math.floor(phase * action.framesPerDirection));
  const group = action.mirroringEnabled ? PACKED_DIRECTION[dir] : 0;
  const frame = agfFrame(asset, action.firstFrame + group * action.framesPerDirection + index);
  if (!frame) return false;

  const anchor = idleAnchor(idleAsset, idle);
  if (!anchor) return false;
  const scale = id === 'guU01' ? 1 : Math.max(0.32, Math.min(1.2, targetHeight / anchor.height));
  const anchorY = id === 'guU01' ? 74 : anchor.y + (asset.height - idleAsset.height) / 2;
  ctx.save();
  ctx.translate(unit.x, unit.y);
  ctx.scale(action.mirroringEnabled && dir > 4 ? -scale : scale, scale);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.drawImage(washFrame(frame), frame.x - asset.width / 2, frame.y - anchorY);
  ctx.restore();
  return true;
}
