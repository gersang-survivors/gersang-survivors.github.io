import { GS } from './rules.js';

const MAPS = {
  training: { location: '新手軍營外圍', zone: '朝鮮地圖', terrain: 'plain', place: 'gp366', landmark: '訓練旗', points: [[-164, -92], [166, 95]],
    patches: [{ x: -10, y: 28, width: 125, height: 148, type: 'rough' }] },
  village: { location: '朝鮮村外', zone: '朝鮮地圖', terrain: 'plain', place: 'gp0', landmark: '村道路標', points: [[-193, 78], [187, -105]],
    patches: [{ x: 5, y: -120, width: 154, height: 155, type: 'rough' }] },
  ridge: { location: '大觀嶺山谷', zone: '大觀嶺', terrain: 'forest', place: 'gp5', landmark: '山道路標', points: [[-205, -160], [200, 125]],
    patches: [{ x: 4, y: -115, width: 155, height: 300, type: 'rough' }, { x: -175, y: 140, width: 210, height: 75, type: 'rough' }] },
  pirate: { location: '海底洞窟・1 層', zone: '巨濟海底洞窟', terrain: 'sea', place: 'gp45', landmark: '洞口路標', points: [[-200, 112], [205, -116]],
    patches: [{ x: 12, y: 2, width: 148, height: 460, type: 'tide' }] },
  'lake-cave': { location: '千年湖土窟', zone: '千年湖', terrain: 'cave', place: 'gp43', landmark: '石燈', points: [[-205, -120], [205, 135]],
    patches: [{ x: -166, y: 27, width: 126, height: 96, type: 'cover' }, { x: 86, y: -48, width: 130, height: 150, type: 'rough' }] },
  'ghost-castle': { location: '鬼曲城', zone: '朝鮮地圖', terrain: 'cave', place: 'gp32', landmark: '城門燈', points: [[-220, -125], [214, -95]],
    patches: [{ x: 0, y: 20, width: 132, height: 330, type: 'trap' }] },
  'mountain-cave': { location: '大屯山・1 層', zone: '大觀嶺', terrain: 'cave', place: 'gp30', landmark: '洞道石柱', points: [[-186, 109], [191, -149]],
    patches: [{ x: -22, y: -53, width: 242, height: 148, type: 'rough' }] },
  underworld: { location: '幽冥界・地下 1 層', zone: '武寧王陵', terrain: 'cave', place: 'gp47', landmark: '冥界路標', points: [[-199, -117], [211, 104]],
    patches: [{ x: 32, y: 15, width: 162, height: 156, type: 'trap' }] },
  tomb: { location: '武寧王陵・1 層', zone: '武寧王陵', terrain: 'cave', place: 'gp23', landmark: '封印圈', points: [[-210, -122], [205, -118]],
    patches: [{ x: -120, y: 30, width: 170, height: 120, type: 'trap' }, { x: 120, y: 30, width: 170, height: 120, type: 'trap', offset: 2.5 }] },
  'tomb-depths': { location: '武寧王陵・2 層', zone: '武寧王陵', terrain: 'cave', place: 'gp24', landmark: '石門', points: [[-158, -153], [163, 112]],
    patches: [{ x: 0, y: -8, width: 126, height: 295, type: 'trap', offset: 1 }] },
  lake: { location: '千年湖最高峰', zone: '千年湖', terrain: 'forest', place: 'gp44', landmark: '峰頂石燈', points: [[-205, -155], [205, 145]],
    patches: [{ x: -163, y: -50, width: 155, height: 95, type: 'cover' }, { x: 162, y: 62, width: 155, height: 105, type: 'cover' }] },
  grotto: { location: '巨濟海底洞窟', zone: '巨濟海底洞窟', terrain: 'sea', place: 'gp21', landmark: '測潮點', points: [[-200, 120], [205, -125]],
    patches: [{ x: 15, y: 0, width: 160, height: 490, type: 'tide' }] },
};

const campaign = [
  { key: 'orientation', map: 'training', lv: 1, refs: ['gq50000', 'gq50001'], title: '軍營報到', reward: 300,
    briefing: '向韓逸報到，巡查兩支訓練旗。', reg: ['gmM25'] },
  { key: 'training', map: 'training', lv: 3, refs: ['gq50002', 'gq50003', 'gq50004', 'gq50005', 'gq50006'], title: '軍營試戰', reward: 650,
    briefing: '呢次由你帶埋傭兵出場，幫軍營清理狸貓。', reg: ['gmM25'], kills: [12] },
  { key: 'bandits', map: 'village', lv: 8, refs: ['gq50007', 'gq50008'], title: '村外討賊', reward: 900,
    briefing: '巡查村路，清除截住商隊嘅山賊。', reg: ['gmM07', 'gmM06'], kills: [14] },
  { key: 'raiders', map: 'village', lv: 10, refs: ['gq50009', 'gq50010'], title: '倭寇截擊', reward: 1050,
    briefing: '盧恩派你追擊倭寇同鐵炮倭寇。', reg: ['gmM26', 'gmM27'], kills: [10, 10] },
  { key: 'ridge', map: 'ridge', lv: 12, refs: ['gq50011'], title: '追查共犯', reward: 1250,
    briefing: '追上弓手同鐵鎚山賊。碎石路會減低移速。', reg: ['gmM18', 'gmM08'], kills: [12, 12] },
  { key: 'pirates', map: 'pirate', lv: 13, refs: ['gq50012', 'gq50013', 'gq50014'], title: '清剿海賊', reward: 1400,
    briefing: '清理海賊同鐵鉤海賊，再睇實退路，等海賊船長現身。', reg: ['gmM57', 'gmM63'], kills: [10, 10], boss: 'gmM92' },
  { key: 'lake-reds', map: 'lake-cave', lv: 16, refs: ['gq50015', 'gq53000', 'gq53001'], title: '初探千年湖', reward: 1550,
    briefing: '從軍營去千年湖探路。妙賢請你清理守住土窟入口嘅赤賊。', reg: ['gmM95'], kills: [14] },
  { key: 'lake-shamans', map: 'lake-cave', lv: 16, refs: ['gq53002'], title: '土窟試煉', reward: 1650,
    briefing: '沿土窟入面嘅石燈走，擊退巫女。', reg: ['gmM96'], kills: [14] },
  { key: 'lake-seal', map: 'lake-cave', lv: 20, refs: ['gq53003', 'gq53004'], title: '修補封印', reward: 1950,
    briefing: '幫紫雲妃擊退司令武女，再收集兩種封印石。', reg: ['gmM97', 'gmM96'], kills: [12],
    collect: [['gi889', '千年石', 5, 'gmM96'], ['gi2206', '赤色精氣石', 2, 'gmM97']] },
  { key: 'castle-spirits', map: 'ghost-castle', lv: 30, refs: ['gq53005', 'gq53006'], title: '鬼曲城試煉', reward: 2150,
    briefing: '按妃下郎指示去鬼曲城清理惡鬼、天狗同妖術師。', reg: ['gmM00', 'gmM68', 'gmM69'], kills: [9, 9, 9] },
  { key: 'mountain-beasts', map: 'mountain-cave', lv: 30, refs: ['gq53007'], title: '大屯山試煉', reward: 2300,
    briefing: '入大屯山洞道，對付馬面人、狂牛同毒蠍。', reg: ['gmM64', 'gmM72', 'gmM66'], kills: [9, 9, 9] },
  { key: 'underworld-spirits', map: 'underworld', lv: 30, refs: ['gq53008'], title: '幽冥界試煉', reward: 2450,
    briefing: '避開會發紅嘅地面，清理殭屍同幽靈兵。', reg: ['gmM29', 'gmM134', 'gmM135'], kills: [9, 9, 9] },
  { key: 'tomb', map: 'tomb', lv: 30, refs: ['gq53009'], title: '重鑄神劍', reward: 2650,
    briefing: '為重鑄神劍，入王陵對付武官之魂同神劍之魂。', reg: ['gmM39', 'gmM40'], kills: [14, 14] },
  { key: 'lake', map: 'lake', lv: 50, refs: ['gq53010', 'gq53011'], title: '峰頂決戰', reward: 3600,
    briefing: '返上千年湖最高峰挑戰阿魯塔，再帶消息返去畀妙賢。', reg: ['gmM96', 'gmM97'], boss: 'gmM98' },
];

const sideMissions = [
  { key: 'grotto', map: 'grotto', lv: 13, prerequisite: 'ridge', title: '潮窟測線', reward: 1100,
    briefing: '量度潮位，清理海馬，再迎戰海底王。漲潮時水道會減速。', reg: ['gmM12'], kills: [8], boss: 'gmD54' },
  { key: 'tomb-depths', map: 'tomb-depths', lv: 30, prerequisite: 'tomb', title: '王陵深處', reward: 1500,
    briefing: '深入下一層巡查石門，清理陵道入面嘅幽魂。', reg: ['gmM39', 'gmM40'], kills: [10, 10] },
];

const monsters = new Map(GS.zones.flatMap(zone => [...zone.reg, ...zone.boss].map(mon => [mon.id, mon])));
for (const [id, zh] of [
  ['gmM25', '狸貓'], ['gmM26', '倭寇'], ['gmM27', '鐵炮倭寇'], ['gmM57', '海賊'], ['gmM63', '鐵鉤海賊'], ['gmM92', '海賊船長'],
  ['gmM00', '惡鬼'], ['gmM68', '天狗'], ['gmM69', '妖術師'], ['gmM64', '馬面人'], ['gmM72', '狂牛'], ['gmM66', '毒蠍'],
  ['gmM29', '殭屍'], ['gmM134', '幽靈骷髏兵'], ['gmM135', '幽靈戰士'],
]) {
  if (!monsters.has(id)) monsters.set(id, { id, zh, hp: 120, atk: 8, exp: 100, move: '地面', drops: [] });
}
monsters.set('gmM25', { id: 'gmM25', zh: '狸貓', hp: 16, atk: 1.5, exp: 7, move: '地面', drops: [] });

const SURVEY_TIME = 2.5;
const EXTRACT_TIME = 1.8;
const MAX_X = 335;
const MAX_Y = 245;

export const EXPEDITIONS = [...campaign, ...sideMissions].map((site, index) => {
  const map = MAPS[site.map];
  const zoneIdx = GS.zones.findIndex(zone => zone.zh === map.zone);
  const reg = site.reg.map(id => monsters.get(id));
  const boss = site.boss && monsters.get(site.boss);
  const side = index >= campaign.length;
  const surveyId = `survey-${site.key}`;
  return {
    ...map, ...site, i: side ? campaign.findIndex(mission => mission.key === site.prerequisite) + 1 : index,
    zoneIdx, surveyId, side, expedition: true,
    prerequisite: side ? site.prerequisite : campaign[index - 1]?.key,
    nextLevel: side ? null : campaign[index + 1]?.lv,
    encounter: { ...GS.zones[zoneIdx], zh: map.location, boss: boss ? [boss] : [], reg },
    objectives: [
      { type: 'survey', id: surveyId, name: map.landmark, count: map.points.length },
      ...(site.kills || []).map((count, idx) => ({ type: 'kill', id: reg[idx].id, name: reg[idx].zh, count })),
      ...(site.collect || []).map(([id, name, count, source]) => ({ type: 'collect', id, name, count, source })),
      ...(boss ? [{ type: 'boss', id: boss.id, name: boss.zh, count: 1 }] : []),
    ],
  };
});

export function expeditionBossReady(expedition, tally) {
  return expedition.objectives.every(goal => goal.type === 'boss' || (tally[goal.id] || 0) >= goal.count);
}

export function expeditionLock(expedition, completed, heroLevel) {
  if (completed[expedition.key]) return '';
  const previous = EXPEDITIONS.find(entry => entry.key === expedition.prerequisite);
  if (previous && !completed[previous.key]) return `先完成「${previous.title}」`;
  return heroLevel < expedition.lv ? `主角需達 Lv ${expedition.lv}` : '';
}

export function migrateExpeditions(completed, version) {
  if (version === 2) return completed;
  const progress = { ...completed };
  for (const key of ['lake', 'tomb', 'ridge']) {
    if (!Object.hasOwn(progress, key)) continue;
    progress['legacy-' + key] = progress[key];
    delete progress[key];
  }
  return progress;
}
export function createField(expedition) {
  if (!expedition?.expedition) return null;
  return {
    surveyId: expedition.surveyId,
    patches: expedition.patches,
    markers: expedition.points.map(([x, y]) => ({ x, y, progress: 0 })),
    exit: { x: 0, y: 190, active: false, progress: 0 },
  };
}

export function updateExtraction(field, expedition, tally, hero, dt) {
  const exit = field.exit;
  if (!exit.active && !expedition.objectives.every(goal => (tally[goal.id] || 0) >= goal.count)) return 'objectives';
  const justOpened = !exit.active;
  exit.active = true;
  const nearby = (hero.x - exit.x) ** 2 + (hero.y - exit.y) ** 2 <= 48 ** 2;
  exit.progress = nearby ? Math.min(1, exit.progress + dt / EXTRACT_TIME) : 0;
  if (exit.progress === 1) return 'complete';
  return justOpened ? 'opened' : 'extract';
}

export function terrainActive(patch, time) {
  const phase = (time + (patch.offset || 0)) % 5;
  if (patch.type === 'tide') return phase >= 2;
  if (patch.type === 'trap') return phase >= 3.5;
  return true;
}

export function fieldEffect(field, point, time) {
  const effect = { speed: 1, damage: 0, taken: 1 };
  for (const patch of field?.patches || []) {
    if (Math.abs(point.x - patch.x) > patch.width / 2 || Math.abs(point.y - patch.y) > patch.height / 2 ||
        !terrainActive(patch, time)) continue;
    if (patch.type === 'rough') effect.speed = Math.min(effect.speed, 0.68);
    if (patch.type === 'tide') effect.speed = Math.min(effect.speed, 0.54);
    if (patch.type === 'trap') effect.damage = 14;
    if (patch.type === 'cover') effect.taken = 0.65;
  }
  return effect;
}

export function keepInField(point) {
  point.x = Math.max(-MAX_X, Math.min(MAX_X, point.x));
  point.y = Math.max(-MAX_Y, Math.min(MAX_Y, point.y));
  return point;
}

export function updateField(field, hero, dt) {
  keepInField(hero);
  let surveyed = 0;
  for (const marker of field.markers) {
    if (marker.progress < 1) {
      const nearby = (hero.x - marker.x) ** 2 + (hero.y - marker.y) ** 2 <= 48 ** 2;
      marker.progress = nearby ? Math.min(1, marker.progress + dt / SURVEY_TIME) : 0;
    }
    if (marker.progress === 1) surveyed++;
  }
  return surveyed;
}

const COLORS = {
  rough: ['#9176572b', '#75593ca6'],
  tide: ['#41859636', '#326779b3'],
  trap: ['#bc492d3b', '#a9362bbf'],
  cover: ['#53765e2b', '#41634ea6'],
};

export function drawField(ctx, field, time) {
  ctx.save();
  ctx.strokeStyle = '#564d3bab';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const x of [-MAX_X, MAX_X]) for (const y of [-MAX_Y, MAX_Y]) {
    ctx.moveTo(x, y - Math.sign(y) * 22);
    ctx.lineTo(x, y);
    ctx.lineTo(x - Math.sign(x) * 22, y);
  }
  ctx.stroke();

  ctx.setLineDash([4, 6]);
  for (const patch of field.patches) {
    const [fill, edge] = COLORS[patch.type];
    const x = patch.x - patch.width / 2;
    const y = patch.y - patch.height / 2;
    const active = terrainActive(patch, time);
    ctx.fillStyle = active ? fill : '#dcd4c219';
    ctx.strokeStyle = active ? edge : '#766e5559';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, patch.width, patch.height, 16);
    ctx.fill();
    ctx.stroke();
  }
  ctx.setLineDash([]);

  for (const marker of field.markers) {
    if (marker.progress < 1) drawFieldRing(ctx, marker, '#9e5236');
    ctx.save();
    ctx.translate(marker.x, marker.y - 14);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = marker.progress === 1 ? '#506f61c9' : '#9b4935';
    ctx.strokeStyle = '#f1dfb8';
    ctx.lineWidth = 1.25;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
  }
  if (field.exit.active) {
    const { x, y } = field.exit;
    drawFieldRing(ctx, field.exit, '#426c59');
    ctx.fillStyle = '#304d40';
    ctx.fillRect(x - 25, y - 17, 50, 24);
    ctx.fillStyle = '#f3e8cf';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('撤離', x, y);
  }
  ctx.restore();
}

function drawFieldRing(ctx, { x, y, progress }, color) {
  ctx.beginPath();
  ctx.arc(x, y, 48, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([2, 7]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (progress > 0) {
    ctx.beginPath();
    ctx.arc(x, y, 48, -Math.PI / 2, (2 * progress - 0.5) * Math.PI);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}
