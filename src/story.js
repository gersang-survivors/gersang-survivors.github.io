// 巨商全能百科原作任務嘅 NPC、敵人同先後關係，配合 Survivors 場景改編。
import { GS } from './rules.js';

export const STORY_VERSION = 2;
export const QUEST_WIKI = 'https://gersang-wiki.github.io/';

const scripts = [
  {
    title: '戰鬥的基本', npc: '教官・韓逸', refs: ['gq50002'], location: '新手軍營外圍', zone: '朝鮮地圖', terrain: 'forest',
    briefing: '第一次帶隊，韓逸叫你到軍營外圍練習。移動避開怪群，傭兵會自動出招。',
    reg: ['gmM25'], goals: [['kill', 'gmM25', 12]], reward: 650,
    result: '韓逸收到練兵報告，派你到村外接手山賊嘅討伐。',
  },
  {
    title: '消滅山賊', npc: '教官・韓逸', refs: ['gq50007'], location: '朝鮮村外', zone: '朝鮮地圖', terrain: 'plain',
    briefing: '小山賊喺村外放哨，負責堵截村民嘅係後面嗰班山賊。直接搵佢哋交手。',
    reg: ['gmM07', 'gmM06'], goals: [['kill', 'gmM07', 15]], reward: 900,
    result: '村外嘅山賊散去，盧恩追查到大觀嶺仲有兩隊共犯。',
  },
  {
    title: '共犯', npc: '教官・盧恩', refs: ['gq50011'], location: '大觀嶺山道', zone: '大觀嶺', terrain: 'forest',
    briefing: '弓手山賊同鐵鎚山賊互相掩護。沿兩邊山路巡查，兩隊都要清理。',
    reg: ['gmM18', 'gmM08'], goals: [['kill', 'gmM18', 12], ['kill', 'gmM08', 12]], reward: 1250,
    result: '大觀嶺嘅共犯已散。離開軍營後，隊伍去千年湖向妙賢打聽當地傳聞。',
  },
  {
    title: '千年湖的試驗', npc: '妙賢', refs: ['gq53001', 'gq53002'], location: '千年湖入口', zone: '千年湖', terrain: 'sea',
    briefing: '妙賢想你先證明能夠穿過湖邊。赤賊守住岸邊，巫女出沒喺去土窟嘅路上。',
    reg: ['gmM95', 'gmM96'], goals: [['kill', 'gmM95', 10], ['kill', 'gmM96', 10]], reward: 1550,
    result: '妙賢准你入土窟。紫雲妃正等人去查阿魯塔嘅封印。',
  },
  {
    title: '阿魯塔的封印', npc: '紫雲妃', refs: ['gq53003', 'gq53004'], location: '千年湖土窟', zone: '千年湖', terrain: 'cave',
    briefing: '先對付守喺土窟嘅司令武女，再執返封印用嘅石。千年石由巫女掉落，赤色精氣石由司令武女掉落。',
    reg: ['gmM96', 'gmM97'], goals: [['kill', 'gmM97', 10], ['collect', 'gi889', 5, 'gmM96'], ['collect', 'gi2206', 2, 'gmM97']], reward: 1950,
    result: '紫雲妃收齊兩種石，請你搵妃下郎查問可以對付阿魯塔嘅兵器。',
  },
  {
    title: '重鑄的神劍', npc: '妃下郎', refs: ['gq53009'], location: '武寧王陵', zone: '武寧王陵', terrain: 'cave',
    briefing: '妃下郎要你到王陵對付武官之魂同神劍之魂。先過呢關，先有資格向阿魯塔挑戰。',
    reg: ['gmM39', 'gmM40'], goals: [['kill', 'gmM39', 14], ['kill', 'gmM40', 14]], reward: 2350,
    result: '妃下郎收到消息，派你返千年湖最高峰迎戰阿魯塔。',
  },
  {
    title: '決戰・阿魯塔', npc: '妃下郎', refs: ['gq53010'], location: '千年湖最高峰', zone: '千年湖', terrain: 'forest',
    briefing: '登上最高峰後，阿魯塔會親自迎戰。留意佢開招嘅方向，沿外圍移動反擊。',
    reg: ['gmM96', 'gmM97'], goals: [['boss', 'gmM98', 1]], reward: 3200,
    result: '阿魯塔已被擊敗。妃下郎請你將結果帶返湖邊，向妙賢交代。',
  },
];

const monsters = new Map(GS.zones.flatMap(zone => [...zone.reg, ...zone.boss].map(mon => [mon.id, mon])));
monsters.set('gmM25', { id: 'gmM25', zh: '狸貓', hp: 16, atk: 1.5, exp: 7, move: '地面', drops: [] });

export const CHAPTERS = scripts.map((script, i) => {
  const zoneIdx = GS.zones.findIndex(z => z.zh === script.zone);
  const objectives = script.goals.map(([type, id, count, source]) => ({
    type, id, count, source, name: type === 'collect' ? GS.items[id]?.zh || { gi889: '千年石', gi2206: '赤色精氣石' }[id] : monsters.get(id).zh,
  }));
  const bosses = objectives.filter(g => g.type === 'boss').map(g => monsters.get(g.id));
  const encounter = { ...GS.zones[zoneIdx], zh: script.location, reg: script.reg.map(id => monsters.get(id)), boss: bosses };
  return { ...script, i, zoneIdx, objectives, encounter };
});

export const goalText = goal => `${{ collect: '拾取', survey: '巡查' }[goal.type] || '擊退'}${goal.name}`;
