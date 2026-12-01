// 主線劇情為 Survivors 原創，地點及敵人取自遊戲現有資料。
import { GS } from './rules.js';

const scripts = [
  {
    title: '失蹤嘅藥車', location: '漢陽城外', zone: '朝鮮地圖', terrain: 'plain', seconds: 105, reward: 650,
    briefing: '漢陽訓練所等緊一車藥材。車隊喺出城後失蹤，地上只剩散落嘅藥包同山賊箭矢。沿住痕跡搵車。',
    waves: [['小山賊', '弓手山賊'], ['山賊', '弓手山賊', '毒蛾']],
    turn: '毒蛾飛出草叢，山賊由兩邊包抄。',
    boss: '夜叉', objective: '擊退夜叉，搵返藥車。',
    result: '車夫獲救。佢認得劫匪留下嘅黑印，亦見到一隊人將貨拖上大觀嶺。',
  },
  {
    title: '山道黑印', location: '大觀嶺', zone: '大觀嶺', terrain: 'forest', seconds: 135, reward: 900,
    briefing: '沿住車轍上山。鐵鎚山賊把守山道，林中妖物行進嘅方向同佢哋手上嘅煙火一致。',
    waves: [['鐵鎚山賊', '老虎'], ['樹妖', '鐵鎚山賊', '九尾狐']],
    turn: '山賊點着煙火，山林入面嘅妖物湧上山道。',
    boss: '瘟神', objective: '擊倒瘟神，搜查山賊哨站。',
    result: '哨站藏住一張有黑印嘅交收單。下一批貨準備喺黑色商團野營地點收。',
  },
  {
    title: '商團密帳', location: '黑色商團野營地', zone: '黑色商團野營地', terrain: 'forest', seconds: 155, reward: 1250,
    briefing: '你循住交收單追到野營地。追蹤者巡視外圍，商團幹部正忙住將名冊同貨單一併燒毀。',
    waves: [['追蹤者', '姑獲鳥'], ['三門', '親衛隊(釀)', '追蹤者']],
    turn: '營地鐘聲響起，親衛隊封住通往帳房嘅路。',
    boss: '五門', objective: '擊敗五門，奪取密帳。',
    result: '帳冊記低武寧王陵嘅搬運日期，貨物寫住「祭器」。隊伍趕喺搬運之前入陵調查。',
  },
  {
    title: '陵下貨單', location: '武寧王陵', zone: '武寧王陵', terrain: 'cave', seconds: 170, reward: 1700,
    briefing: '盜墓者撬開墓門後匆忙撤走。地上有同野營地一樣嘅繩結，石門後傳嚟兵刃聲。',
    waves: [['盜墓者', '武官之魂'], ['武官之魂', '盜墓者', '神劍之魂']],
    turn: '墓道石門沉下，持劍嘅亡魂守住內室。',
    boss: '混沌', objective: '擊退混沌，查清祭器去向。',
    result: '殘破嘅運輸標籤指向介馬莊園。有人正喺嗰度試用從王陵偷走嘅祭器。',
  },
  {
    title: '莊園嘅祭器', location: '介馬莊園', zone: '介馬莊園', terrain: 'plain', seconds: 185, reward: 2200,
    briefing: '刀斧手守住莊園，青銅雷鳥喺屋頂盤旋。祭器每響一次，院內妖靈就向同一處聚集。',
    waves: [['黑色商團刀斧手', '青銅雷鳥'], ['妖靈樹', '青銅雷鳥', '黑色商團刀斧手']],
    turn: '祭器開始震動，院內古樹向隊伍伸出枝條。',
    boss: '黑魂魔', objective: '消滅黑魂魔，截斷祭器嘅力量。',
    result: '莊園貨單揭露最後一次交接嘅位置。剩低嘅祭器已搬到黑色商團營地。',
  },
  {
    title: '黑旗落幕', location: '黑色商團營地', zone: '黑色商團營地', terrain: 'snow', seconds: 210, reward: 3200,
    briefing: '營地四周結霜，商團用祭器引動冰雪神。外圍練獸場同內營術士擋住通往祭壇嘅路。',
    waves: [['黑暗獵犬', '野獸操練師', '人面石鳥'], ['幽靈術士', '中毒的三門', '冰雪神']],
    turn: '內營術士行出營帳，向祭壇注入寒氣。',
    boss: '冰雪神真', objective: '擊敗冰雪神真，奪回最後一件祭器。',
    result: '祭器送返王陵，失蹤貨隊嘅案亦正式結束。漢陽重新開放城門，商隊可以安全出發。',
  },
];

export const CHAPTERS = scripts.map((script, i) => {
  const zoneIdx = GS.zones.findIndex(z => z.zh === script.zone);
  const base = GS.zones[zoneIdx];
  const waves = script.waves.map(names => names.map(name => base.reg.find(m => m.zh === name)));
  const boss = base.boss.find(m => m.zh === script.boss);
  const reg = [...new Set(waves.flat())];
  return { ...script, i, zoneIdx, waves, encounter: { ...base, zh: script.location, reg, boss: [boss] } };
});
