// 原圖載入同繪製：圖集 PNG + 逐格座標（window.ATLAS）
(function () {
  const IMAGES = new Map();
  const PENDING = new Map();
  // 8 方向（0 南、1 西南、2 西、3 西北、4 北、5 東北、6 東、7 東南）→ 原圖 5 組方向 + 左右鏡像
  const DIR_GROUP = [4, 0, 1, 2, 3, 2, 1, 0];
  const DIR_FLIP = [false, false, false, false, false, true, true, true];
  const ANIM_KEY = 'gsv2-anim';
  let overrides = {};
  try { overrides = JSON.parse(localStorage.getItem(ANIM_KEY) || '{}'); } catch (e) { overrides = {}; }

  function atlas(key) { return window.ATLAS[key]; }
  function action(key, name) {
    const o = overrides[key];
    if (o && o[name]) return o[name];
    const a = atlas(key)?.act;
    if (!a) return null;
    return a[name] || a.move || a.idle;
  }
  function setOverride(key, name, value) {
    overrides[key] = overrides[key] || {};
    overrides[key][name] = value;
    try { localStorage.setItem(ANIM_KEY, JSON.stringify(overrides)); } catch (e) { /* 唔儲存都照用 */ }
  }
  function clearOverride(key) {
    delete overrides[key];
    try { localStorage.setItem(ANIM_KEY, JSON.stringify(overrides)); } catch (e) { /* ignore */ }
  }
  function loadImage(src) {
    if (IMAGES.has(src)) return Promise.resolve(IMAGES.get(src));
    if (PENDING.has(src)) return PENDING.get(src);
    const p = new Promise(resolve => {
      const img = new Image();
      img.onload = () => { IMAGES.set(src, img); resolve(img); };
      img.onerror = () => { IMAGES.set(src, null); resolve(null); };
      img.src = (window.Pack && Pack.url(src)) || encodeURI(src);
    });
    PENDING.set(src, p);
    return p;
  }
  function preload(keys, onProgress) {
    const srcs = [...new Set(keys.flatMap(k => atlas(k)?.pages || []))];
    let done = 0;
    return Promise.all(srcs.map(s => loadImage(s).then(img => { done++; onProgress && onProgress(done, srcs.length); return img; })))
      .then(list => list.filter(x => !x).length);
  }
  function ready(key) {
    const a = atlas(key);
    return !!a && a.pages.every(p => IMAGES.get(p));
  }
  // 喺 (x, y) 畫一格；anchor 用圖集嘅腳底定位，冇就用畫布中心
  function drawFrame(ctx, key, idx, x, y, opt = {}) {
    const a = atlas(key);
    if (!a) return false;
    const f = a.f[idx];
    if (!f) return false;
    const img = IMAGES.get(a.pages[f[4]]);
    if (!img) return false;
    const s = opt.scale || 1;
    const ax = opt.center ? a.w / 2 : (a.ax ?? a.w / 2);
    const ay = opt.center ? a.h / 2 : (a.ay ?? a.h / 2);
    ctx.save();
    if (opt.alpha != null) ctx.globalAlpha *= opt.alpha;
    if (opt.blend) ctx.globalCompositeOperation = opt.blend;
    ctx.translate(Math.round(x), Math.round(y));
    if (opt.rotate) ctx.rotate(opt.rotate);
    ctx.scale(opt.flip ? -s : s, s);
    ctx.drawImage(img, f[5], f[6], f[2], f[3], f[0] - ax, f[1] - ay, f[2], f[3]);
    ctx.restore();
    return true;
  }
  // 角色動作：t 係秒；loop false 時 t 由 0 到 dur
  function unitFrame(key, name, dir, t, dur, loop = true) {
    const act = action(key, name);
    if (!act) return null;
    const [start, per] = act;
    const order = overrides[key]?.dirs || atlas(key)?.dirs;
    const g = order ? order[[0, 1, 2, 3, 4, 3, 2, 1][dir & 7]] : DIR_GROUP[dir & 7];
    let i;
    if (loop) i = Math.floor((t / dur) * per) % per;
    else i = Math.min(per - 1, Math.floor(Math.max(0, t) / dur * per));
    return { idx: start + g * per + i, flip: DIR_FLIP[dir & 7] };
  }
  function dirFromVector(dx, dy) {
    const a = Math.atan2(dy, dx) * 180 / Math.PI; // 東 0、南 90
    return ((Math.round((a - 90) / 45) % 8) + 8) % 8;
  }
  // 由角色待機格切一個頭像（canvas）
  const PORTRAITS = new Map();
  function portrait(key, size = 56) {
    const id = key + ':' + size;
    if (PORTRAITS.has(id)) return PORTRAITS.get(id);
    const a = atlas(key);
    if (!a || !ready(key)) return null;
    const act = action(key, 'idle') || action(key, 'move');
    const f = a.f[act[0] + DIR_GROUP[0] * act[1]] || a.f.find(Boolean);
    const img = IMAGES.get(a.pages[f[4]]);
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    const head = Math.min(f[3], Math.max(f[2], f[3] * 0.62));
    const sc = size / Math.max(f[2], head);
    g.drawImage(img, f[5], f[6], f[2], head, (size - f[2] * sc) / 2, 2, f[2] * sc, head * sc);
    PORTRAITS.set(id, c);
    return c;
  }
  window.Assets = { atlas, action, setOverride, clearOverride, preload, ready, drawFrame, unitFrame, dirFromVector, portrait, DIR_GROUP, DIR_FLIP, IMAGES };
})();
