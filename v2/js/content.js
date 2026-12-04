// 遊戲內容：巨商資料（window.GS）同原圖（window.ATLAS）嘅對照
(function () {
  const GS = window.GS;

  // 傭兵 id → 原圖圖集
  const MERC_ART = {
    guU00: 'porterk_online', guU01: 'swordk_online', guU02: 'archerk_online', guU03: 'budak_online',
    guU05: 'horsearcherk_plus', guU08: 'justicek', guU86: 'butcher', guU94: 'medicalman',
    guU30: 'generalk2', guU95: 'heojun', guU87: 'general1k', guU32: 'generalk5', guU35: 'generalk4',
    guU36: 'generalk3', guU33: 'generalk8', guU102: 'turtle_vehicle', guU103: 'thunder_vehicle',
    guM24: 'deer_online', guM06: 'bandit', guM18: 'bandit4', guM12: 'fox', guM33: 'whitetiger',
    guM30: 'harubang', guM13: 'starfish', guM43: 'seahorse', guM34: 'tuttle',
    guE33: 'geosan', guE35: 'natjapi', guE34: 'baekryong', guD58: 'hondon2',
  };

  // 怪物 id → 原圖圖集（冇原圖對照嘅怪物唔會出場）
  const MON_ART = {
    gmM24: 'deer_online', gmM06: 'bandit', gmM18: 'bandit4', gmM35: 'butterfly', gmM07: 'bandit2',
    gmM23: 'yacha', gmM12: 'fox', gmM02: 'treeman', gmM08: 'bandit3', gmM01: 'tiger',
    gmM47: 'godofsmallpox', gmM43: 'seahorse', gmM34: 'tuttle', gmM33: 'whitetiger',
    gmM13: 'starfish', gmM30: 'harubang',
  };

  // 兵器類型 → 普攻方式
  const RANGED = { '弓箭': 'arrow', '針': 'needle', '扇': 'bolt', '木魚': 'bolt' };

  // 技能：按巨商技能說明改編成自動施放
  // kind: line 直線、area 遠距範圍、near 近身範圍、bind 定身、heal 治療、thorn 跟隨荊棘、clone 分身
  const SKILLS = {
    '氣功神砲': { kind: 'line', cd: 6, mult: 2.2, range: 420, fx: 'fx_magic4c', hit: 'fx_magic4cexp' },
    '滿天花雨': { kind: 'rain', cd: 7, mult: 1.0, range: 380, radius: 120, count: 9, fx: 'fx_needleattack' },
    '暴雷擊': { kind: 'near', cd: 6, mult: 2.0, radius: 150, count: 6, fx: 'fx_lightexp' },
    '雷電': { kind: 'area', cd: 4, mult: 2.4, range: 440, radius: 60, fx: 'fx_lightexp' },
    '捕縛術': { kind: 'bind', cd: 9, mult: 0.6, range: 380, radius: 110, stun: 3, fx: 'fx_magic6cbullet', floor: 'fx_magic6c', stick: 'fx_magic6cstick' },
    '煉獄術': { kind: 'dot', cd: 9, mult: 0.9, range: 400, radius: 140, dur: 3, tick: 1, fx: 'fx_yeonoksul', scale: 0.45 },
    '強羌水越來': { kind: 'dot', cd: 8, mult: 0.5, range: 400, radius: 120, dur: 5, tick: 0.3, fx: 'fx_fire_round_dance_floor', top: 'fx_head_of_dragon' },
    '狂雷': { kind: 'storm', cd: 7, mult: 1.6, range: 400, radius: 170, count: 7, fx: 'fx_thunder_bolt', hit: 'fx_thunder_bolt_hit' },
    '痛苦的刺': { kind: 'thorn', cd: 6, mult: 0.7, range: 400, dur: 4, tick: 0.5, fx: 'fx_thornpain', scale: 0.5 },
    '分身術': { kind: 'clone', cd: 18, dur: 10 },
  };
  // 原作冇攻擊技能、但係治療型傭兵
  const HEALERS = { guU03: { cd: 5, amount: 0.18 }, guU35: { cd: 7, amount: 0.22 } };

  // 訓練所（朝鮮）基礎傭兵
  const TRAINING = ['guU00', 'guU01', 'guU02', 'guU03', 'guU05', 'guU08', 'guU86', 'guU94'];

  // 可出征嘅地圖：只收錄有原圖怪物嘅地圖
  const ZONE_PLAN = [
    { idx: 0, tiles: ['tile_grass', 'tile_patch'], mid: 'gmM23', boss: 'gmM23', bossScale: 1.6 },
    { idx: 1, tiles: ['tile_earth', 'tile_patch'], mid: 'gmM01', boss: 'gmM47', bossScale: 1.4 },
  ];

  function merc(id) { return GS.mercs[id]; }
  function hasArt(id) { return !!(MERC_ART[id] && window.ATLAS[MERC_ART[id]]); }
  function monster(id) {
    for (const z of GS.zones) for (const m of [...z.reg, ...z.boss]) if (m.id === id) return m;
    return null;
  }

  // 永久等級 → 戰鬥數值（遊戲化換算，非原作公式）
  function mercStats(id, lv) {
    const m = merc(id);
    const base = Math.max(1, m.lv || 1);
    const L = Math.max(lv, 1);
    const atk = (m.atk[0] + m.atk[1]) / 2;
    const grow = 1 + 0.045 * (L - 1);
    const hp = Math.round(m.hp * 3 * (1 + 0.05 * (L - 1)) + m.str * 0.6);
    const ranged = RANGED[m.wt] || null;
    const heavy = m.lv === 0 && !m.hire; // 戰車、合成傭兵
    return {
      atk: atk * grow * (1 + m.str / 400 + m.int / 600),
      hp, def: m.ac,
      aspd: 1.0 + Math.min(0.8, m.dex / 150),
      range: ranged ? (ranged === 'arrow' ? 300 : 260) : 70,
      ranged,
      speed: heavy ? 95 : 120,
      skills: m.sk.filter(s => SKILLS[s.n]).map(s => s.n),
      lift: m.lift,
      baseLv: base,
    };
  }

  function expFor(level) { // 原版經驗表：升到 level 所需累積經驗
    const row = GS.exp[Math.min(GS.exp.length - 1, Math.max(0, level - 1))];
    return row ? row[1] : Infinity;
  }

  window.Content = { GS, MERC_ART, MON_ART, SKILLS, HEALERS, TRAINING, ZONE_PLAN, RANGED, merc, hasArt, monster, mercStats, expFor };
})();
