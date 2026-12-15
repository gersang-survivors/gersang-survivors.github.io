'use strict'

const get = id => document.getElementById(id)
const canvas = get('field')
const ctx = canvas.getContext('2d')
const art = window.LOCAL_ART
// Local originals are separate from asset manifests used by phone/cloud exports.
if (!document.documentElement.dataset.artSource && !window.CloudArt?.enabled) {
  Object.assign(art, window.OPENROAD_LOCAL_ONLY_ART || {})
}
// 減 lag：技能圖（skill-art）唔再開機全部載入（全部解碼要 700MB），用到先載，戰鬥開始預載最近用過嘅
const coreAttackArt = new Set(['arrow', 'stone', 'hit', 'stabFlight', 'stabImpact', 'flameSting', 'flameHit', 'paralysisShot',
  'caveFloor', 'caveRough'])  // 洞窟地板係地圖，唔可以遲載
const skillArtKeys = Object.keys(art).filter(key => !art[key].lazy && !coreAttackArt.has(key) &&
  (art[key].optional || art[key].pages?.some(page => page.startsWith('skill-art/') || page.includes('/Textures/Skills/'))))
for (const key of skillArtKeys) {
  art[key].skillLazy = true
  art[key].frameCount = Object.keys(art[key].frames).length
}
const skillArtUsageKey = 'openroad-skill-art-usage'
const chaosThornKeys = ['chaosAwakenedThorn0','chaosAwakenedThorn1','chaosAwakenedThorn2']
let skillArtUsed = new Set()

// Cap overlapping lazy atlas loads/decodes; each atlas may contain several PNG pages.
const skillArtConcurrent = 3
const skillArtQueue = []
let skillArtActive = 0

function drainSkillArtQueue() {
  while (skillArtActive < skillArtConcurrent && skillArtQueue.length) {
    const {atlas, done} = skillArtQueue.shift()
    skillArtActive++
    const temp = {pages: atlas.pages, frames: atlas.frames}
    Promise.resolve().then(() => loadAtlas(temp, new Map()))
      .then(() => Promise.all(temp.bitmaps.map(img => img.decode?.().catch(() => {}))))
      .then(() => { atlas.bitmaps = temp.bitmaps })
      .catch(() => { if (atlas.optional) atlas.unavailable = true })
      .finally(() => {
        atlas.pending = null
        skillArtActive--
        done()
        drainSkillArtQueue()
      })
  }
}

function requestSkillArt(key) {
  const atlas = art[key]
  if (!atlas?.skillLazy || atlas.bitmaps || atlas.pending || atlas.unavailable) return atlas?.pending
  atlas.pending = new Promise(done => skillArtQueue.push({atlas,done}))
  drainSkillArtQueue()
  return atlas.pending
}

// 戰鬥開始：放走上一局用過但今局唔太可能用嘅技能圖，再預載最近三局用過嘅
function prepareSkillArt() {
  rememberSkillArt()
  let recent = []
  try { recent = JSON.parse(localStorage.getItem(skillArtUsageKey)) ?? [] } catch {}
  const wanted = new Set(recent.flat())
  // These returning original King atlases are optional but should be ready before a first attack or walk.
  for (const id of ['T49','T50','T51','T52']) if (profile.squad.includes(id)) {
    const key = 'kingBody' + id
    if (art[key]) wanted.add(key)
    else for (const pose of ['idle','move','attack','cast','down']) wanted.add(key + '-' + pose)
  }
  if (profile.squad.includes('T62')) for (const key of ['kingBodyT62',...chaosThornKeys]) wanted.add(key)
  if (profile.squad.includes('T86')) for (const key of ['kundariSpearRain','kundariShred',...baseKundariBodies]) wanted.add(key)
  if (profile.squad.includes('V29')) for (const key of [...awakenedKundariBodies,'kundariAwakenedFlash','kundariAwakenedSpark']) wanted.add(key)
  if (profile.squad.includes('V27')) for (const key of [...awakenedYamantakaBodies,'yamantakaAwakeWind','yamantakaAwakeExplode']) wanted.add(key)
  if (profile.squad.includes('T88')) for (const key of [...yamantakaBodies,'yamantakaTornado']) wanted.add(key)
  if (profile.squad.includes('T66')) for (const key of ['kingBodyT66',...dollWindArt]) wanted.add(key)
  if (profile.squad.includes('D55')) for (const key of ['kingBodyD55',...dollBreathArt]) wanted.add(key)
  if (profile.squad.includes('E43')) for (const key of ['kingBodyE43','iceGolemOriginalBasic']) wanted.add(key)
  if (profile.squad.includes('E44')) for (const key of ['kingBodyE44','nahanOriginalFirewall']) wanted.add(key)
  if (profile.squad.includes('T64')) for (const key of ['kingBodyT64','kingBodyG193','dochulAvatarVortex']) wanted.add(key)
  if (profile.squad.includes('T89')) for (const key of [...hangsammBodies,'kingBodyI12',...hangsammSkillArt]) wanted.add(key)
  if (profile.squad.includes('V28')) for (const key of [...awakenedYachaBodies]) wanted.add(key)
  if (profile.squad.includes('T99')) wanted.add('lasyaMembraneOriginal')
  if (profile.squad.includes('V1')) for (const key of ['ironwallReady','ironwallBottom','ironwallUpper']) wanted.add(key)
  if (profile.squad.includes('T30')) wanted.add('frozenOrb')
  if (profile.squad.includes('T115')) wanted.add('thunderExplosion')
  if (profile.squad.includes('T67')) for (const key of ['windBreakMain','windBreakSide']) wanted.add(key)
  if (profile.squad.includes('T21')) for (const key of ['blueDragonCut','blueDragonGround']) wanted.add(key)
  if (profile.squad.includes('T59')) for (const key of ['fierceDragon0','fierceDragon1','fierceDragon2','fierceDragon3','fierceLand']) wanted.add(key)
  if (profile.squad.some(id=>id==='T3'||id==='T57')) wanted.add('bontenTeleportOriginal')
  if (profile.squad.includes('T87')) for (const key of [...baseYachaBodies,'baseYachaShield','baseYachaBlizzard']) wanted.add(key)
  if (profile.squad.includes('T65')) for (const key of ['kingBodyT65','iceGunggiBasicOriginal',...iceGunggiRainArt]) wanted.add(key)
  if (profile.squad.includes('D57')) for (const key of ['kingBodyD57','gunggiBasicOriginal','gunggiNativeFeathers']) wanted.add(key)
  if (profile.squad.includes('D56')) for (const key of ['kingBodyD56','dochulBasicOriginal','dochulGhostSpear']) wanted.add(key)
  if (profile.squad.includes('T121')) for (const key of [...fireDragonNativeBodies,'fireDragonNativeRecall']) wanted.add(key)
  if (profile.squad.includes('E37')) wanted.add('kingBodyE37')
  if (profile.squad.includes('E38')) for (const key of ['kingBodyE38','snowSpiritOriginalIce']) wanted.add(key)
  if (profile.squad.includes('E36')) for (const key of ['kingBodyE36','dokjoOriginalPoison']) wanted.add(key)
  if (profile.squad.includes('E40')) for (const key of ['kingBodyE40','tauNativeShock']) wanted.add(key)
  if (profile.squad.includes('E39')) for (const key of ['kingBodyE39','tribalElderCactus']) wanted.add(key)
  if (profile.squad.includes('E41')) for (const key of ['kingBodyE41','gapmaGodSpear']) wanted.add(key)
  if (profile.squad.includes('E42')) for (const key of ['kingBodyE42','haetaeOriginalSplash']) wanted.add(key)
  if (profile.squad.includes('H46')) for (const key of ['kingBodyH46','waterHunterIceArrow','waterHunterIceTail','iceSpearFall','longSpear']) wanted.add(key)
  if (profile.squad.includes('H45')) for (const key of ['kingBodyH45','phoenixFireRain']) wanted.add(key)
  if (profile.squad.includes('H44')) wanted.add('kingBodyH44')
  if (profile.squad.includes('H47')) wanted.add('kingBodyH47')
  for (const key of skillArtKeys) {
    if (!wanted.has(key) && art[key].bitmaps && !art[key].pending && !art[key].resident) art[key].bitmaps = null
  }
  for (const key of wanted) requestSkillArt(key)
  skillArtUsed = new Set()
}

function rememberSkillArt() {
  if (!skillArtUsed.size) return
  let recent = []
  try { recent = JSON.parse(localStorage.getItem(skillArtUsageKey)) ?? [] } catch {}
  recent = [[...skillArtUsed], ...recent].slice(0, 3)
  try { localStorage.setItem(skillArtUsageKey, JSON.stringify(recent)) } catch {}
  skillArtUsed = new Set()
}
const heroArt = window.HERO_ART
const keys = new Set()
const controlKeys = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright'])
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const profileKey = 'gersang-openroad-v1'
const bounds = {x: 900, y: 540}
const bridges = [-176, 176]
const hero = '曹鐵西'
const townStops = [
  ['MAPNPC1197', -79, -77, 'chief', () => journeyDesk(0)],
  ['MAPNPC1200', -344, 101, 'archer', () => marketQuestActive() && !marketQuestDone() ? marketTravelDesk() : bambooMarketTravel() || levelLessonTravel() || recruitLessonTravel() || expeditionDesk()],
  ['MAPNPC1202', 166, 44, 'sword', gearShop],
  ['MAPNPC1198', 77, -138, 'archer', () => journeyDesk(3)],
  ['MAPNPC1199', -142, 150, 'sword', () => boardDesk()],
  ['MAPNPC1201', 258, 129, 'chief', exchangeDesk],
  ['MAPNPC1206', 90, 242, 'archer', divineDesk]
].map(([id, x, y, sprite, open]) => {
  const npc = growth.beginnerNpcs[id]
  return {id, label: npc.name, portrait: npc.portrait, worldSprite: 'world-' + id, x, y, sprite,
    open: open ?? (() => npcAssignments(npc))}
})
const townBoundary = {left: -430, right: 400, top: -332, bottom: 343}
const townSpawn = {x: -24, y: 45}
const townProps = [
  {sprite: 'townPavilion', x: -82, y: -151, scale: .73, footprint: [78, 33]},
  {sprite: 'townTavern', x: 234, y: -27, scale: .84, footprint: [107, 44]},
  {sprite: 'townBoat', x: -381, y: 28, scale: .67},
  {sprite: 'townBoat', x: -397, y: 215, scale: .54},
  {sprite: 'townBarrel', x: 218, y: 93, scale: .45, footprint: [21, 14]},
  {sprite: 'townBarrel', x: -287, y: 91, scale: .35, footprint: [15, 8]},
  {sprite: 'rock', x: 3, y: -257, scale: .65, footprint: [31, 16]},
  {sprite: 'rock', x: -207, y: -168, scale: .53, footprint: [28, 20]},
  {sprite: 'rock', x: 173, y: 265, scale: .46, footprint: [24, 12]},
  ...[[-252, -230], [-173, -220], [100, -247], [317, -144], [339, 43], [-244, 218],
    [-130, 253], [-39, 281], [186, 226], [305, 227]]
    .map(([x, y], index) => ({sprite: 'tree', x, y, frame: index % 8, scale: .84, footprint: [17, 12]}))
]
const townGround = {town: true, rocks: []}
const expeditionMonsters = {
  M47:'ghostShaman', // fallback only without the original plague deity atlas
  I35:'boar', I36:'hellPython', // fallback only without original art
  D09:'boar',D10:'chief', // fallback only without original art
  D14:'chief', D15:'boar', // fallback only without original art
  I99:'hellPython', I100:'boar', // fallback only without original art
  P99:'whiteTiger', // public fallback only
  P97:'bandit', // public fallback only
  P100:'sorcerer', // public fallback only
  P98:'hellPython', // public fallback only
  P101:'boar', P102:'hellPython', P103:'boar', P104:'chief', // public fallback only
  I45:'boar', I38:'hellPython', // fallback only without original art
  I09:'chief', I10:'hellPython', // fallback only without original art
  J129:'chief', J134:'hellPython', // fallback only without original art
  J138:'ghostShaman', J139:'chief', // fallback only without original art
  G42:'chief', G77:'valleyTiger', // substitutes only without exact private art
  D61:'valleyTiger', G194:'ghostShaman', // fallback only without original art
  D18:'chief', D19:'ghostShaman', // substitutes only without exact private images
  D176:'chief', D178:'ghostShaman', // substitutes only without exact private images
  M81:'valleyTiger', // fallback only without the original Nue atlas
  M131:'boar', M132:'ghostShaman', // substitutes only when originals aren't present
  D65:'chief', D52:'hellPython', // fallback silhouettes, not the original designs
  E56: 'hellPython', // silhouette is only the no-original fallback
  M89: 'ghostShaman', // fallback silhouette; original M89 replaces this visually, never changes attack timing
  M25: 'raccoon', M07: 'questBandit', M18: 'chief', M08: 'hammerBandit', M26: 'swordPirate', M27: 'gunPirate',
  M57: 'seaPirate', M63: 'hookPirate', N42: 'pirateCaptain', N43: 'seaCaptain', M01: 'valleyTiger', M02: 'valleyTree',
  D62: 'youngChaos', M40: 'swordSpirit', D63: 'corruptSwordSpirit', D54: 'wildChaos', M20: 'caveBat', M13: 'starfish',
  M43: 'seaHorse', M30: 'stoneGuard', M33: 'whiteTiger', M41: 'boar', E33: 'geosan', E34: 'whiteDragon',
  E86: 'soulBeast', E88: 'blackTamer', E87: 'faceSpider', E49: 'madTiger', E92: 'iceHydra', E94: 'blackThrower',
  E82: 'madHyunmu', E96: 'nagaHunter', E97: 'blackLancer', E83: 'madDragon', E89: 'fireLizard', E91: 'fireWoman',
  E81: 'madRedBird', E99: 'treeMan', E100: 'blackAxer', E84: 'honma',
  M90: 'ghostSkeleton', // generic skeleton only when the exact M90 pose bank is unavailable
  M29: 'jiangshi', M134: 'ghostSkeleton', M135: 'ghostWarrior', M136: 'ghostShaman',
  M130: 'hellPython', M127: 'hellKing', M128: 'hellMessenger',
  M66: 'scorpion', M85: 'willOWisp', M79: 'lavaMonster', M69: 'sorcerer', M68: 'tengu', M87: 'curseMage', M78: 'amakusa',
  D191: 'stoneLion', D192: 'nangjangSoul', D193: 'chilsukSoul', D194: 'isabuSoul'
}
const riverTerrain = {rocks: [[-305, -24, 58], [193, -58, 63], [-237, -233, 51], [245, 236, 63]], river: true}
const valleyTerrain = {rocks: [[-107, 78, 49], [130, 58, 52], [-142, -67, 65], [159, -141, 60], [-76, -227, 48]],
  mud: [[-88, -100, 85, -23]]}
// MapIndex 6, MapPortal 10/11 from 大觀嶺山谷, and MonsterBook M33/M89.
growth.expeditionRegions[6] = '大觀嶺稜線'
growth.expeditionMonsterNames.M89 = '女鬼'
// This expedition initially supports the already-art-backed drop of the original pool.
// 原作女鬼四種掉落；收購價係萬里商途銀兩經濟，非原作售價。
const ridgeDropSale = Object.freeze({33: 12, 1109: 75, 2541: 40})
Object.assign(growth.dropNames, {33: '松茸菇', 1109: '花紋錦', 2541: '舊石咒棒'})
growth.monsterDrops.M89 = [2541, 33, 1109, 4109]
growth.dropRates.M89 = {2541: 880, 33: 2200, 1109: 5500, 4109: 50}
const ridgeMapArt = 'ridgeMapOriginal'
const creekMapArt = 'creekMapOriginal'
growth.expeditionRegions[7] = '大觀嶺溪谷'
const ridgeMonsterArt = 'ridgeGhostOriginal'
const creekSnakeBody = 'creekSnakeBodyOriginal'
const creekSnakePortrait = 'creekSnakeFaceOriginal'
const daidunHideoutCover='daidunHideoutOriginal'
const daidunHideoutFaces='daidunHideoutFacesOriginal'
const underworldSecondFaces='underworldSecondFacesOriginal'
const expeditionOriginalBodies = {M90:'pirateCaveSkeletonM90Original',M89:ridgeMonsterArt,E56:creekSnakeBody,D65:'daidunBodyD65Original',D52:'daidunBodyD52Original',M131:'underworldBodyM131Original',M132:'underworldBodyM132Original',M47:'daeguanVillageBodyM47Original',M81:'ghostCastleThirdBodyM81Original',D176:'guilinInnerBodyD176Original',D178:'guilinInnerBodyD178Original',D18:'ryungsanThirdBodyD18Original',D19:'ryungsanThirdBodyD19Original',D61:'ghostHideoutBodyD61Original',G194:'ghostHideoutBodyG194Original',G42:'sumiMountainBodyG42Original',G77:'sumiMountainBodyG77Original',J138:'nightmareFirstBodyJ138Original',J139:'nightmareFirstBodyJ139Original',J129:'nightmareSecondBodyJ129Original',J134:'nightmareSecondBodyJ134Original',I09:'nightmareRoomBodyI09Original',I10:'nightmareRoomBodyI10Original',I45:'nightmareRootFirstBodyI45Original',I38:'nightmareRootFirstBodyI38Original',I35:'nightmareRootSecondBodyI35Original',I36:'nightmareRootSecondBodyI36Original',D14:'ryungsanSecondBodyD14Original',D15:'ryungsanSecondBodyD15Original',D09:'ryungsanFirstBodyD09Original',D10:'ryungsanFirstBodyD10Original',I99:'nightmareAltarBodyI99Original',I100:'nightmareAltarBodyI100Original',P97:'abyssOrochiBodyP97Original',P100:'abyssSavageforestBodyP100Original',P98:'abyssIceBodyP98Original',P99:'abyssGuilinBodyP99Original',P101:'abyssNightmareBodyP101Original',P102:'abyssNightmareBodyP102Original',P103:'abyssNightmareBodyP103Original',P104:'abyssNightmareBodyP104Original'}
const expeditionOriginalFaces={E56:creekSnakePortrait,D65:daidunHideoutFaces,D52:daidunHideoutFaces,M131:underworldSecondFaces,M132:underworldSecondFaces,M47:'daeguanVillageFaceOriginal',M81:'ghostCastleThirdFaceOriginal',D176:'guilinInnerFacesOriginal',D178:'guilinInnerFacesOriginal',D18:'ryungsanThirdFacesOriginal',D19:'ryungsanThirdFacesOriginal',D61:'ghostHideoutFacesOriginal',G194:'ghostHideoutFacesOriginal',G42:'sumiMountainFacesOriginal',G77:'sumiMountainFacesOriginal',J138:'nightmareFirstFacesOriginal',J139:'nightmareFirstFacesOriginal',J129:'nightmareSecondFacesOriginal',J134:'nightmareSecondFacesOriginal',I09:'nightmareRoomFacesOriginal',I10:'nightmareRoomFacesOriginal',I45:'nightmareRootFirstFacesOriginal',I38:'nightmareRootFirstFacesOriginal',I35:'nightmareRootSecondFacesOriginal',I36:'nightmareRootSecondFacesOriginal',D14:'ryungsanSecondFacesOriginal',D15:'ryungsanSecondFacesOriginal',D09:'ryungsanFirstFacesOriginal',D10:'ryungsanFirstFacesOriginal',I99:'nightmareAltarFacesOriginal',I100:'nightmareAltarFacesOriginal',P97:'abyssOrochiFacesOriginal',P100:'abyssSavageforestFacesOriginal',P98:'abyssIceFacesOriginal',P99:'abyssGuilinFacesOriginal',P101:'abyssNightmareFacesOriginal',P102:'abyssNightmareFacesOriginal',P103:'abyssNightmareFacesOriginal',P104:'abyssNightmareFacesOriginal'}
growth.expeditionRegions[399]='被蠶食的噩夢'
growth.expeditionRegions[396]="被蠶食的冰宮內城"
growth.expeditionMonsterNames.P98="被蠶食的劉邦(水)"
const abyssIceGoods=Object.freeze({"13232": "被侵蝕的印章", "13231": "黑龍之爪", "8835": "玄武戒環", "13247": "深淵暗黑精髓碎片"})
for(const [id,name] of Object.entries(abyssIceGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.P98=[13232, 13231, 13247, 8835]
growth.dropRates.P98={"13232": 3000, "13231": 500, "13247": 700, "8835": 1}
growth.expeditionRegions[398]="被蠶食的野獸林幕舍"
growth.expeditionMonsterNames.P100="被蠶食的美室(雷)"
const abyssSavageforestGoods=Object.freeze({"13236": "被侵蝕的巫女畫扇", "13235": "毀壞的髮簪", "8836": "青龍戒指", "13247": "深淵暗黑精髓碎片"})
for(const [id,name] of Object.entries(abyssSavageforestGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.P100=[13236, 13235, 13247, 8836]
growth.dropRates.P100={"13236": 3000, "13235": 500, "13247": 700, "8836": 1}
growth.expeditionRegions[395]="被蠶食的毒蛇之巢"
growth.expeditionMonsterNames.P97="被蠶食的本願寺(火)"
const abyssOrochiGoods=Object.freeze({"13230": "被侵蝕的項鍊碎片", "13229": "龜裂的木珠", "8833": "朱雀戒指", "13247": "深淵暗黑精髓碎片"})
for(const [id,name] of Object.entries(abyssOrochiGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.P97=[13230, 13229, 13247, 8833]
growth.dropRates.P97={"13230": 3000, "13229": 500, "13247": 700, "8833": 1}
Object.assign(growth.expeditionMonsterNames,{P101:'被蠶食的饕餮(火)',P102:'被蠶食的窮奇(水)',P103:'被蠶食的檮杌(風)',P104:'被蠶食的混沌(雷)'})
// Map399 decoded Character List/MonsterBook; odds per 100,000 kills.
const abyssNightmareGoods=Object.freeze({"5798":"力量的根源","6943":"小型地之屬性石","9464":"降三世明王的戒指","9465":"金剛夜叉明王的戒指","9466":"大威德明王的戒指","9467":"軍茶利明王的戒指","12527":"地之原石","12710":"激戰的死神手環製造書","12711":"激戰的死神綁腿製造書","13237":"被侵蝕的饕餮肩角","13238":"饕餮的腳鐐","13239":"被侵蝕的窮奇羽毛碎片","13240":"窮奇的細刺","13241":"被侵蝕的檮杌尖牙","13242":"檮杌的尾毛","13243":"被侵蝕的混沌刺角","13244":"混沌的鬃毛","13247":"深淵暗黑精髓碎片"})
for(const [id,name] of Object.entries(abyssNightmareGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.P101=[13237,13238,6943,12527,12710,12711,13247,9464,5798]
growth.dropRates.P101={"13237":3000,"13238":500,"6943":800,"12527":1500,"12710":5,"12711":5,"13247":2000,"9464":1,"5798":200}
growth.monsterDrops.P102=[13239,13240,6943,12527,12710,12711,13247,9465,5798]
growth.dropRates.P102={"13239":3000,"13240":500,"6943":800,"12527":1500,"12710":5,"12711":5,"13247":2000,"9465":1,"5798":200}
growth.monsterDrops.P103=[13241,13242,6943,12527,12710,12711,13247,9466,5798]
growth.dropRates.P103={"13241":3000,"13242":500,"6943":800,"12527":1500,"12710":5,"12711":5,"13247":2000,"9466":1,"5798":200}
growth.monsterDrops.P104=[13243,13244,6943,12527,12710,12711,13247,9467,5798]
growth.dropRates.P104={"13243":3000,"13244":500,"6943":800,"12527":1500,"12710":5,"12711":5,"13247":2000,"9467":1,"5798":200}
growth.expeditionRegions[397]='被蠶食的桂林內城'
growth.expeditionMonsterNames.P99='被蠶食的猛虎(風)'
// Map397 decoded Character List/MonsterBook; odds per 100,000 kills.
const abyssGuilinGoods=Object.freeze({"13234":"被侵蝕的猛虎符","13233":"猛虎斷刃","13247":"深淵暗黑精髓碎片","8834":"白虎戒環"})
for(const [id,name] of Object.entries(abyssGuilinGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.P99=[13234,13233,13247,8834]
growth.dropRates.P99={"13234":3000,"13233":500,"13247":700,"8834":1}
growth.expeditionRegions[316]='噩夢祭壇'
growth.expeditionMonsterNames.I99='太初窮奇'
// Map316 decoded Character List/MonsterBook; odds per 100,000 kills.
const nightmareAltarGoods=Object.freeze({"7683":"窮奇的寒霜羽毛","7684":"裝有酷寒之血的瓶子","7685":"永劫的翅角","7686":"檮杌碎裂的下顎","7687":"揚起一陣風的尾巴","7688":"掛著腳鐐的尖牙","464":"雙發鐵炮","406":"旗槍","7800":"多聞天王的戒環製造書","7801":"廣目天王的指環製造書","6919":"<韌性的> 強化的高級白水晶","6921":"<神秘的> 強化的高級月長石"})
for(const [id,name] of Object.entries(nightmareAltarGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.I100=[7686,7687,406,7688,7270,6919,7801,6261]
growth.dropRates.I100={"7686":4000,"7687":4000,"406":5000,"7688":10000,"7270":500,"6919":3,"7801":100,"6261":100}
growth.monsterDrops.I99=[7683,7684,464,7685,7270,6921,7800,6261]
growth.dropRates.I99={"7683":4000,"7684":4000,"464":5000,"7685":10000,"7270":500,"6921":3,"7800":100,"6261":100}
growth.expeditionMonsterNames.I100='太初檮杌'
growth.expeditionRegions[58]='隆山 1層'
growth.expeditionMonsterNames.D09='不良兔子'
growth.expeditionMonsterNames.D10='飛行刺蝟'
// Map58 decoded Character List/MonsterBook; odds per 100,000 kills.
const ryungsanFirstGoods=Object.freeze({"26":"馬鈴薯"})
for(const [id,name] of Object.entries(ryungsanFirstGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.D09=[2203,26,145,4109,6261]
growth.dropRates.D09={"2203":5500,"26":2200,"145":2200,"4109":50,"6261":50}
growth.monsterDrops.D10=[2203,26,4109,6261]
growth.dropRates.D10={"2203":5500,"26":2200,"4109":50,"6261":50}
growth.expeditionRegions[59]='隆山 2層'
growth.expeditionMonsterNames.D14='惡狼'
growth.expeditionMonsterNames.D15='猿人'
// Map59 decoded Character List/MonsterBook; odds per 100,000 kills.
const ryungsanSecondGoods=Object.freeze({"145":"薄荷","985":"肉類"})
for(const [id,name] of Object.entries(ryungsanSecondGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.D14=[2203,985,145,4109,6261]
growth.dropRates.D14={"2203":5500,"985":2200,"145":2200,"4109":50,"6261":50}
growth.monsterDrops.D15=[2203,985,145,4109,6261]
growth.dropRates.D15={"2203":5500,"985":2200,"145":2200,"4109":50,"6261":50}
growth.expeditionRegions[312]='噩夢的根源2層'
growth.expeditionMonsterNames.I35='龜首山'
growth.expeditionMonsterNames.I36='海馬人'
// Map312 decoded Character List/MonsterBook; odds per 100,000 kills.
const nightmareRootSecondGoods=Object.freeze({"6402":"水之精靈石","7538":"老舊的背殼","7539":"海馬人的頭髮","7540":"海馬人的盔甲"})
for(const [id,name] of Object.entries(nightmareRootSecondGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.I35=[6214,7270,6850,7538,6402,6261]
growth.dropRates.I35={"6214":140,"7270":80,"6850":80,"7538":2100,"6402":100,"6261":100}
growth.monsterDrops.I36=[6214,7270,6850,7540,7539,6457,6261]
growth.dropRates.I36={"6214":110,"7270":30,"6850":30,"7540":900,"7539":1500,"6457":100,"6261":100}
growth.expeditionRegions[311]='噩夢的根源1層'
growth.expeditionMonsterNames.I45='熔岩蟹'
growth.expeditionMonsterNames.I38='溺死鬼'
// Map311 decoded Character List/MonsterBook; odds per 100,000 kills.
const nightmareRootFirstGoods=Object.freeze({"6334":"精氣之珠碎片(火)","6847":"收集的靈魂","7543":"噁心的皮革","7553":"滾燙的蟹螯"})
for(const [id,name] of Object.entries(nightmareRootFirstGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.I45=[6213,7270,6334,6848,7553,6456,6261]
growth.dropRates.I45={"6213":120,"7270":40,"6334":40,"6848":60,"7553":1000,"6456":100,"6261":100}
growth.monsterDrops.I38=[6214,7270,6850,6457,7543,6847,6261]
growth.dropRates.I38={"6214":110,"7270":15,"6850":15,"6457":50,"7543":1500,"6847":1450,"6261":100}
growth.expeditionRegions[306]='噩夢之房'
growth.expeditionMonsterNames.I09='太初之饕餮'
growth.expeditionMonsterNames.I10='太初之混沌'
// Map306 decoded Character List/MonsterBook; odds per 100,000 kills.
const nightmareRoomGoods=Object.freeze({"7337":"太初之扭曲的黑角","7338":"太初之漆黑皮","7339":"三眼頭骨","7340":"忍受永劫的皮","7341":"永劫的鬍鬚","7342":"永劫的角","7343":"被詛咒的腳鐐碎片","7799":"持國天王的戒指製造書","7802":"增長天王的戒指製造書","957":"飛雪棒","6920":"<迅速的> 강화된 고급 사금석","6922":"<強韌的> 강화된 고급 흑요석"})
for(const [id,name] of Object.entries(nightmareRoomGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.I09=[7340,7341,7342,7343,7270,6922,7799,6261]
growth.dropRates.I09={"7340":4000,"7341":4000,"7342":5000,"7343":10000,"7270":500,"6922":3,"7799":100,"6261":100}
growth.monsterDrops.I10=[957,7337,7338,7339,7270,6920,7802,6261]
growth.dropRates.I10={"957":3800,"7337":4000,"7338":5000,"7339":10000,"7270":500,"6920":3,"7802":100,"6261":100}
growth.expeditionRegions[305]='噩夢之痕2樓'
growth.expeditionMonsterNames.J129='炎鬼'
growth.expeditionMonsterNames.J134='汙染的守護龍'
// MapIndex305 source Character List and MonsterBook; rates per 100,000 kills.
const nightmareSecondGoods=Object.freeze({"6213":"小型火之屬性石","6216":"小型雷之屬性石","7270":"噩夢的印章","6848":"火之印章","6849":"雷之印章","7250":"發黑的釘子","7267":"被汙染的龍鱗","6405":"雷之精靈石","6456":"火之結晶體","424":"巨月斧","5304":"天照的手套","6261":"小型憤怒精髓(不可交易)"})
for(const [id,name] of Object.entries(nightmareSecondGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.J129=[6213,7270,6848,424,7250,6456,6261]
growth.dropRates.J129={6213:110,7270:30,6848:40,424:900,7250:1500,6456:100,6261:100}
growth.monsterDrops.J134=[6216,7270,6849,7267,6405,5304]
growth.dropRates.J134={6216:190,7270:80,6849:80,7267:2100,6405:100,5304:1}
growth.expeditionRegions[304]='噩夢之痕1樓'
growth.expeditionMonsterNames.J138='黒死蝶'
growth.expeditionMonsterNames.J139='噩夢武士'
// MapIndex304 source Character List and MonsterBook; rates per 100,000 kills.
const nightmareFirstGoods=Object.freeze({"6214":"小型水之屬性石","6215":"小型風之屬性石","7270":"噩夢的印章","6333":"精氣之珠碎片(水)","6331":"精氣之珠碎片(風)","6850":"水之印章","6851":"風之印章","7256":"噩夢之粉","7264":"不淨的面具","6457":"水之結晶體","6458":"風之結晶體","6261":"小型憤怒精髓(不可交易)"})
for(const [id,name] of Object.entries(nightmareFirstGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.J138=[6214,7270,6333,6850,7256,6457,6261]
growth.dropRates.J138={6214:120,7270:40,6333:120,6850:60,7256:1000,6457:100,6261:100}
growth.monsterDrops.J139=[6215,7270,6331,6851,7264,6458,6261]
growth.dropRates.J139={6215:120,7270:40,6331:120,6851:60,7264:1000,6458:100,6261:100}
growth.expeditionRegions[202]='須彌山'
growth.expeditionMonsterNames.G42='大神金剛'
growth.expeditionMonsterNames.G77='冷酷的窮奇'
// MapIndex202 source Character List and MonsterBook; rates per 100,000 kills.
const sumiMountainGoods=Object.freeze({"5789":"火焰石","247":"大力弓","1167":"[朱雀紋樣的] 咒術秘訣","6261":"小型憤怒精髓(不可交易)","5788":"結冰石","759":"黃金投石索","4533":"兇獸之魂","1168":"[玄武紋樣的] 咒術秘訣"})
for(const [id,name] of Object.entries(sumiMountainGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.G42=[5789,247,1167,6261]
growth.dropRates.G42={5789:230,247:350,1167:110,6261:100}
growth.monsterDrops.G77=[5788,759,4533,1168,6261]
growth.dropRates.G77={5788:300,759:440,4533:770,1168:200,6261:100}
growth.expeditionRegions[122]='鬼曲城藏身處'
growth.expeditionMonsterNames.D61='小窮奇'
growth.expeditionMonsterNames.G194='狂雷的天草四郎'
// MapIndex122 source Character List and MonsterBook; rates per 100,000 kills.
const ghostHideoutGoods=Object.freeze({"4543":"小小(小窮奇)","4533":"兇獸之魂","4557":"窮奇的羽毛缺角","4561":"被活捉的小窮奇","4107":"上級精髓","6261":"小型憤怒精髓(不可交易)","5298":"黃帝的手套","6114":"附有閃電的珠子","5855":"雷晶石","195":"黃龍鱗片","638":"天神佛珠","8245":"[天權] 咒術秘訣"})
for(const [id,name] of Object.entries(ghostHideoutGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.D61=[4543,4533,4557,4561,4107,6261]
growth.dropRates.D61={4543:20,4533:150,4557:300,4561:1500,4107:50,6261:50}
growth.monsterDrops.G194=[5298,6114,5855,195,638,8245,6261]
growth.dropRates.G194={5298:3,6114:1600,5855:600,195:500,638:500,8245:100,6261:100}
growth.expeditionRegions[60]='隆山 3層'
growth.expeditionMonsterNames.D18='火羅漢'
growth.expeditionMonsterNames.D19='水羅漢'
// MapIndex60 source Character List and MonsterBook; rates per 100,000 kills.
const ryungsanThirdGoods=Object.freeze({"2203":"星星碎片","1145":"[赤色的] 咒術秘訣","3625":"火羅漢的毒藥瓶","4109":"下級精髓","6261":"小型憤怒精髓(不可交易)","3124":"[靈敏的] 咒術秘訣","144":"人蔘"})
for(const [id,name] of Object.entries(ryungsanThirdGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.D18=[2203,1145,3625,4109,6261]
growth.dropRates.D18={2203:2200,1145:550,3625:880,4109:50,6261:50}
growth.monsterDrops.D19=[2203,3124,144,4109,6261]
growth.dropRates.D19={2203:2200,3124:550,144:3300,4109:50,6261:50}
growth.expeditionRegions[171]='桂林內城'
growth.expeditionMonsterNames.D176='薛原郎之魂'
growth.expeditionMonsterNames.D178='句芒的邪念'
// MapIndex171 source Character List and MonsterBook; rates per 100,000 kills.
const guilinInnerGoods=Object.freeze({"1130":"[談德的] 咒術秘訣","4956":"先祖的靈魂石(朝鮮)","4966":"花郎的髮飾","5644":"青龍的精髓(不可交易)","3651":"花郎頭戴","4962":"句芒的碎片","4965":"龍頭肩膀盔甲碎片","3643":"花郎盔甲","6261":"小型憤怒精髓(不可交易)"})
for(const [id,name] of Object.entries(guilinInnerGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.D176=[1130,4956,4966,5644]
growth.dropRates.D176={1130:220,4956:440,4966:1100,5644:70}
growth.monsterDrops.D178=[3651,4962,4956,4965,3643,6261]
growth.dropRates.D178={3651:12,4962:1100,4956:770,4965:2000,3643:10,6261:100}
growth.expeditionRegions[56]='鬼曲城 3層'
growth.expeditionMonsterNames.M81='虎鶴'
// MapIndex56 source Character List and MonsterBook; rates per 100,000 kills.
const ghostCastleThirdGoods=Object.freeze({"1081":"幻獸之魂","2499":"舊一朵紅之鏡臺","1216":"[郭再祐的] 咒術秘訣","2206":"赤色精氣石","4107":"上級精髓","6261":"小型憤怒精髓(不可交易)"})
for(const [id,name] of Object.entries(ghostCastleThirdGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.M81=[1081,2499,1216,2206,4107,6261]
growth.dropRates.M81={1081:150,2499:275,1216:330,2206:2000,4107:20,6261:55}
growth.expeditionRegions[55]='大觀嶺火田民俗村'
growth.expeditionMonsterNames.M47='瘟神'
// MapIndex55 source Character List and MonsterBook; rates per 100,000 kills.
const daeguanVillageGoods=Object.freeze({"1081":"幻獸之魂","2496":"舊善化公主之鏡","1199":"[龍麟做成的] 咒術秘訣","2206":"赤色精氣石","4107":"上級精髓"})
for(const [id,name] of Object.entries(daeguanVillageGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.M47=[1081,2496,1199,2206,4107]
growth.dropRates.M47={1081:150,2496:275,1199:330,2206:2000,4107:20}
growth.expeditionRegions[49]='幽冥界第2層'
growth.expeditionMonsterNames.M131='幽靈象'
growth.expeditionMonsterNames.M132='幽靈海底王'
// MapIndex49 source Character List and MonsterBook; rates per 100,000 kills.
const underworldSecondGoods=Object.freeze({"3126":"[銳利的] 咒術秘訣","1004":"幽靈象之牙","2473":"舊麻布護腕","4108":"中級精髓","2479":"舊百濟手鐲","1005":"石榴石","1006":"幽靈海底王的鱗","1201":"[證明霸王的] 咒術秘訣"})
for(const [id,name] of Object.entries(underworldSecondGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.M131=[3126,1004,2473,4108]
growth.dropRates.M131={3126:440,1004:550,2473:220,4108:30}
growth.monsterDrops.M132=[2479,1005,1006,1201,4108]
growth.dropRates.M132={2479:110,1005:330,1006:165,1201:500,4108:30}
growth.expeditionRegions[123]='大屯山藏身處'
growth.expeditionMonsterNames.D65='變質的馬賊頭目'
growth.expeditionMonsterNames.D52='饕餮'
// MapIndex123 source Character List and MonsterBook; rates per 100,000 kills.
const daidunHideoutGoods=Object.freeze({"427":"舊笞刑斧","3902":"結晶碎片(水)","2207":"黃色精氣石","70":"山蔘","4107":"上級精髓","4562":"暗黑水晶指環","4555":"饕餮的肩角","4533":"兇獸之魂","1080":"鳳凰頭盔","5940":"初級怪物生態資訊(不可交易)","6261":"小型憤怒精髓(不可交易)"})
for(const [id,name] of Object.entries(daidunHideoutGoods)) growth.dropNames[id] ??= name
growth.monsterDrops.D65=[427,3902,2207,70,4107]
growth.dropRates.D65={427:35,3902:330,2207:200,70:1000,4107:20}
growth.monsterDrops.D52=[4562,4555,4533,1080,5940,6261]
growth.dropRates.D52={4562:11,4555:1375,4533:1500,1080:10,5940:30,6261:95}
growth.expeditionMonsterNames.E56 = '紫紋蛇神'
// E56 source Character List + MonsterBook (MapIndex 7); rates per 100,000 normal kills.
const creekSnakeGoods = Object.freeze({3667: '毒珠', 3668: '蛇牙', 3670: '堅硬的蛇鱗', 4106: '生命的精髓'})
Object.assign(growth.dropNames, creekSnakeGoods)
growth.monsterDrops.E56 = [655, 3667, 3670, 3668, 4106]
growth.dropRates.E56 = {655: 22, 3667: 550, 3670: 1100, 3668: 800, 4106: 20}
const expeditionFields = [
  {map: 366, zone: '北郊', cover: [912, 229], tier: 0, duration: 300,
    monsters: ['M25', 'M07'], spawn: [0, 100], rocks: [[-140, 48, 47], [195, -75, 46], [64, -254, 58]]},
  {map: 366, zone: '西面路口', cover: [765, 271], tier: 1, duration: 330,
    monsters: ['M18', 'M08'], spawn: [0, 162], ...valleyTerrain},
  {map: 366, zone: '倭寇地區（新手）', cover: [555, 162], tier: 1, duration: 360,
    monsters: ['M26', 'M27'], captain: {code: 'N42', at: [-191, -70]}, spawn: [-222, 155],
    fires: [[-245, 37, 39]], ...riverTerrain},
  {map: 366, zone: '海賊地區（新手）', cover: [393, 318], tier: 1, duration: 360,
    monsters: ['M57', 'M63'], captain: {code: 'N43', at: [241, -18]}, spawn: [264, -156], ...riverTerrain},
  {map: 5, tier: 2, duration: 390, monsters: ['M02', 'M01', 'M08'], spawn: [-155, 118],
    // MonsterBook native M33 on Map5; grove coordinates are adapted, not a new wave or boss.
    wildResident: {code:'M33',at:[245,-157],trigger:91,label:'白虎棲地'},
    adaptation:'原作怪物分布 · 白虎棲於東北（棲地位置為改編）',
    palette: ['valleyFloor', 'valleyRough'], ...valleyTerrain},
  {map: 6, tier: 1, duration: 360, monsters: ['M33', 'M89'], spawn: [-355, 86],
    originalCover: ridgeMapArt, adaptation: '原作地名・改編戰場',
    palette: ['valleyRough','valleyFloor'],
    rocks: [[-181,-182,58],[-113,98,43],[-9,-124,56],[93,141,52],[238,28,69],[333,-145,59]],
    mud: [[145,151,444,225]]},
  // Original MapIndex 7 and its native low-tier monsters; the battle layout is adapted.
  {map: 7, tier: 1, duration: 360, monsters: ['M01', 'M08'], spawn: [-338, 147],
    originalCover: creekMapArt, adaptation: '原作地名・改編戰場',
    palette: ['valleyFloor', 'valleyRough'],
    rocks: [[-268,-155,62], [-157,-213,53], [105,-166,58], [219,-81,55], [333,-150,67]],
    mud: [[-136,49,235,132], [198,124,380,191]]},
  // E56 really inhabits MapIndex 7. Separate optional scenario, not a new original portal or layout.
  {map:7, zone:'蛇神深澗', variant:'creekSnake', tier:3, duration:420, monsters:['E56'],
    captain:{code:'E56',at:[174,-207]}, spawn:[-226,191], originalCover:creekMapArt,
    adaptation:'原作地名及紫紋蛇神・改編挑戰', palette:['valleyRough','valleyFloor'],
    rocks:[[-270,-142,50],[-115,77,56],[121,107,42],[267,79,55],[300,-98,50]],
    mud:[[-73,-40,88,56],[200,-142,380,-81]]},
  // MapIndex55, original village and inhabitant; survival playfield is adapted.
  {map:55,tier:2,duration:390,monsters:['M47'],
    captain:{code:'M47',at:[142,-195]},spawn:[-126,191],originalCover:'daeguanVillageMapOriginal',
    adaptation:'原作民俗村同瘟神・改編戰場與首領',palette:['valleyRough','valleyFloor'],
    rocks:[[-168,-14,58],[165,12,64],[-125,-161,45],[224,160,48]],
    mud:[[-68,42,58,45],[64,-78,72,46]]},
  // MapIndex56, decoded original map and inhabitant; survival playfield is adapted.
  {map:56,tier:3,duration:420,monsters:['M81'],
    captain:{code:'M81',at:[-182,-174]},spawn:[159,183],originalCover:'ghostCastleThirdMapOriginal',
    adaptation:'原作檔案：鬼曲城同虎鶴・改編戰場與首領',palette:['tombRough','tombFloor'],
    rocks:[[-188,0,62],[12,36,66],[143,-98,55],[216,86,44],[-116,-101,43]],
    fires:[[-64,82,41],[27,-133,52]]},
  {map: 45, tier: 2, duration: 420, monsters: ['M57', 'M63', 'M90'], spawn: [58, 243], nativePirateNotice:true,
    palette: ['seaCaveFloor', 'seaCaveRough'],
    rocks: [[-87, 138, 55], [107, 99, 65], [-224, -128, 77], [209, -213, 60], [24, -277, 62]],
    mud: [[-260, -80, 230, 35]]},
  {map: 23, zone: '一層', tier: 3, duration: 420, monsters: ['D62'], spawn: [0, 145],
    palette: ['tombFloor', 'tombRough'], rocks: [[-123, 55, 51], [127, 55, 51], [-125, -150, 55], [125, -150, 55]]},
  {map: 23, zone: '神劍之魂區', tier: 2, duration: 390, monsters: ['M40'], spawn: [0, 166],
    palette: ['tombFloor', 'tombRough'],
    rocks: [[-184, 11, 55], [174, 11, 55], [-182, -168, 62], [176, -168, 62], [0, -65, 61]]},
  {map: 23, zone: '神劍之魂區（深處）', tier: 3, duration: 420, monsters: ['D63'], spawn: [0, 166],
    palette: ['tombFloor', 'tombRough'],
    rocks: [[-184, 11, 55], [174, 11, 55], [-182, -168, 62], [176, -168, 62], [0, -65, 61]]},
  {map: 121, tier: 3, duration: 450, monsters: ['D54'], spawn: [0, 186],
    palette: ['tombRough', 'tombFloor'], rocks: [[-140, 85, 62], [140, 85, 62], [-75, -94, 56], [75, -94, 56]],
    wall: {y: -34, half: 26, gates: [-228, 228], gateHalf: 76, rockOnly: true}},
  {map: 1, tier: 1, duration: 360, monsters: ['M20', 'M13'], spawn: [0, 175],
    palette: ['caveFloor', 'caveRough'], rocks: [[-189,64,63],[182,64,63],[-148,-130,60],[152,-138,59]]},
  // 新增：按原作怪物圖鑑出現地點（遊戲資料/串連資料/任務目標及搵怪路線.json）
  {map: 22, tier: 1, duration: 360, monsters: ['M43'], spawn: [0, 170],
    palette: ['seaCaveFloor', 'seaCaveRough'],
    rocks: [[-160, 60, 58], [165, 40, 62], [-60, -160, 66], [190, -190, 55]], mud: [[-240, 110, 240, 190]]},
  {map: 13, tier: 2, duration: 390, monsters: ['M30'], spawn: [-120, 160],
    palette: ['valleyFloor', 'valleyRough'], ...valleyTerrain},
  {map: 19, tier: 2, duration: 390, monsters: ['M33', 'M41'], spawn: [0, 175],
    palette: ['valleyRough', 'valleyFloor'], rocks: [[-210, 30, 60], [215, 10, 58], [-40, -150, 70], [140, -240, 52]]},
  // 填補 Lv. 20~70：大屯山、鬼曲城、桂林庭園（怪物跟原作怪物圖鑑出現地點）
  {map: 30, tier: 2, duration: 390, monsters: ['M66'], spawn: [0, 175],
    palette: ['caveFloor', 'caveRough'], rocks: [[-170, 50, 60], [175, 40, 58], [-80, -150, 64], [150, -200, 55]]},
  {map: 31, tier: 2, duration: 390, monsters: ['M85', 'M79'], spawn: [0, 175],
    palette: ['caveRough', 'caveFloor'], rocks: [[-190, 70, 62], [185, 60, 60], [-30, -140, 66]],
    fires: [[-150, -60, 40], [160, -110, 40]]},
  // MapIndex 123: source inhabitants and Lv.150 passage, not the original battle geometry.
  {map:123,tier:3,duration:450,requireLevel:150,monsters:['D65'],
    captain:{code:'D52',at:[110,-197]},spawn:[-115,193],originalCover:daidunHideoutCover,
    adaptation:'原作藏身處同怪物・改編戰場與首領',palette:['caveRough','caveFloor'],
    rocks:[[-220,52,64],[205,18,45],[-179,-115,54],[60,-97,51]],
    fires:[[-88,-13,37],[159,109,38]]},
  {map: 32, tier: 2, duration: 420, monsters: ['M69', 'M68'], spawn: [0, 180],
    palette: ['tombFloor', 'tombRough'], rocks: [[-160, 60, 58], [160, 60, 58], [-110, -150, 56], [110, -150, 56]]},
  {map: 42, tier: 3, duration: 420, monsters: ['M87'], captain: {code: 'M78', at: [0, -215]}, spawn: [0, 180],
    palette: ['tombRough', 'tombFloor'], rocks: [[-150, 60, 60], [150, 60, 60], [-120, -140, 56], [120, -140, 56]],
    fires: [[-200, -40, 40], [200, -40, 40]]},
  // MapIndex122: decoded original hideout/inhabitants, adapted survival combat.
  {map:122,tier:3,duration:450,requireLevel:150,monsters:['D61'],
    captain:{code:'G194',at:[-176,-202]},spawn:[158,211],originalCover:'ghostHideoutMapOriginal',
    adaptation:'原作檔案：鬼曲城藏身處・改編戰場・飛行首領，建議帶可對空傭兵',palette:['tombRough','tombFloor'],
    rocks:[[-194,-67,51],[-91,99,55],[15,-147,54],[134,-43,56],[233,92,48]],
    fires:[[-55,-42,45],[118,117,49]]},
  {map: 170, tier: 3, duration: 450, monsters: ['D191', 'D192', 'D193'], captain: {code: 'D194', at: [0, -215]}, spawn: [0, 182],
    palette: ['valleyFloor', 'valleyRough'], ...valleyTerrain},
  // MapIndex171: decoded original inner castle/enemies, adapted battlefield and boss AI.
  {map:171,tier:3,duration:480,monsters:['D176'],
    captain:{code:'D178',at:[18,-200]},spawn:[-141,195],originalCover:'guilinInnerMapOriginal',
    adaptation:'原作檔案：桂林內城同怪物・改編戰場與首領打法',palette:['tombRough','tombFloor'],
    rocks:[[-190,-61,55],[-70,-120,56],[65,86,59],[170,-62,55],[225,109,43]],
    fires:[[-36,51,46],[126,-93,53]]},
  // MapIndex60: decoded original realm/inhabitants, adapted survival floor.
  // Original Map58 RyungSan01; floor 2 links both ways, and overworld links are not free fields.
  {map:58,tier:1,duration:330,monsters:['D09','D10'],
    captain:{code:'D10',at:[92,-133]},spawn:[-125,146],originalCover:'ryungsanFirstMapOriginal',
    adaptation:'原作地圖：隆山 1層｜改編生存戰、波次及首領配置；刺蝟依原檔屬地面單位，掉落按原作，未實裝原作招式',palette:['tombFloor','tombRough'],
    rocks:[[-147,-74,40],[44,-50,58],[173,53,45],[18,135,40]],
    fires:[[-101,46,24],[116,-67,30]]},
  // Original Map59 RyungSan02 and two selected native opponents; gameplay layout adapted.
  {map:59,tier:1,duration:360,monsters:['D14','D15'],
    captain:{code:'D15',at:[135,-147]},spawn:[-124,151],originalCover:'ryungsanSecondMapOriginal',
    adaptation:'原作地圖：隆山 2層｜改編：山道伏擊生存戰、波次與首領配置；原作掉落；未實裝原作特殊技能',palette:['tombFloor','tombRough'],
    rocks:[[-132,-70,28],[32,-52,65],[169,49,38],[-18,141,33]],
    fires:[[-122,36,27],[112,-107,36]]},
  {map:60,tier:1,duration:390,monsters:['D19','D18'],
    captain:{code:'D18',at:[165,-225]},spawn:[-169,179],originalCover:'ryungsanThirdMapOriginal',
    adaptation:'原作檔案：隆山同火／水羅漢・改編戰場與首領',palette:['tombFloor','tombRough'],
    rocks:[[-171,-50,46],[54,-120,61],[148,65,57],[239,-73,42],[-54,-204,49]],
    mud:[[-75,122,66,49],[100,-53,55,38]],
    fires:[[-142,-156,45],[53,73,40]]},
  {map: 61, tier: 3, duration: 450, monsters: ['E33', 'E34'], spawn: [0, 186],
    palette: ['caveFloor', 'caveRough'], rocks: [[-150, 70, 60], [150, 70, 60], [-90, -120, 58], [95, -120, 58]]},
  // 幽冥界：怪物跟原作怪物圖鑑（1層 地圖47、3層 地圖52）
  {map: 47, tier: 2, duration: 420, monsters: ['M29', 'M134', 'M135', 'M136'], spawn: [0, 180],
    palette: ['tombRough', 'tombFloor'], rocks: [[-180, 30, 60], [180, 30, 60], [-60, -160, 66], [120, -200, 58]],
    fires: [[-200, -90, 40]]},
  // Source U3/MapIndex 49: original setting/enemies, adapted battlefield and leader.
  {map:49,tier:2,duration:420,monsters:['M131','M132'],
    captain:{code:'M132',at:[142,-236]},spawn:[-101,200],originalCover:'underworldSecondMapOriginal',
    adaptation:'原作幽冥界同怪物・改編戰場與首領',palette:['tombRough','tombFloor'],
    rocks:[[-186,12,62],[190,43,54],[-212,-155,55],[133,-134,57]],
    mud:[[-70,-125,68,34],[-48,52,88,108]]},
  {map: 52, tier: 3, duration: 450, monsters: ['M130', 'M128'], captain: {code: 'M127', at: [0, -220]}, spawn: [0, 186],
    palette: ['tombRough', 'tombFloor'], rocks: [[-150, 60, 60], [150, 60, 60], [-110, -130, 56], [110, -130, 56]],
    fires: [[-210, -40, 42], [210, -40, 42]]},
  // 五大神獸地下城（原作要 Lv. 120 先入得，白商會任務線）：怪物同首領跟原作怪物圖鑑 MonsterBook
  {map: 94, tier: 3, duration: 450, monsters: ['E86', 'E88', 'E87'], captain: {code: 'E49', at: [0, -210]}, spawn: [0, 186],
    palette: ['valleyFloor', 'valleyRough'], ...valleyTerrain},
  {map: 95, tier: 3, duration: 450, monsters: ['E92', 'E94'], captain: {code: 'E82', at: [190, -170]}, spawn: [-160, 170],
    palette: ['seaCaveFloor', 'seaCaveRough'], rocks: [[-190, 20, 62], [200, 60, 58], [-30, -120, 70]]},
  {map: 96, tier: 3, duration: 450, monsters: ['E96', 'E97'], captain: {code: 'E83', at: [-180, -160]}, spawn: [160, 180],
    palette: ['seaCaveRough', 'seaCaveFloor'], ...riverTerrain},
  {map: 97, tier: 3, duration: 450, monsters: ['E89', 'E91'], captain: {code: 'E81', at: [0, -220]}, spawn: [0, 180],
    palette: ['valleyRough', 'valleyFloor'], rocks: [[-170, 40, 60], [170, 40, 60], [-80, -140, 56], [90, -150, 56]],
    fires: [[-120, -40, 42], [130, -60, 42]]},
  // Source Map202 centre and selected original foes; circuit and captain are adaptations.
  {map:202,tier:3,duration:480,requireLevel:150,monsters:['G42','G77'],
    captain:{code:'G77',at:[28,-214]},spawn:[-152,185],originalCover:'sumiMountainMapOriginal',
    adaptation:'原作檔案：須彌山・改編戰場，免入場費・飛行首領，建議帶可對空傭兵',palette:['valleyRough','valleyFloor'],
    rocks:[[-195,-114,42],[-118,76,56],[-38,-134,49],[142,82,62],[208,-143,46]],
    mud:[[69,27,58,63],[234,142,53,46]]},
  // MapIndex304: decoded historical original map and foes; survival arena/leader are adaptations.
  {map:304,tier:3,duration:480,requireLevel:200,monsters:['J138','J139'],
    captain:{code:'J139',at:[-175,-211]},spawn:[175,208],originalCover:'nightmareFirstMapOriginal',
    adaptation:'原作檔案：噩夢之痕・改編戰場與首領・黒死蝶可飛行，建議帶對空傭兵',palette:['tombRough','tombFloor'],
    rocks:[[-230,71,56],[-110,-34,46],[43,52,47],[139,-66,57],[230,119,51]],
    fires:[[-118,87,51],[60,-126,45]]},
  // MapIndex305: decoded second floor/inhabitants; survival layout and leader are adaptations.
  {map:305,tier:3,duration:495,requireLevel:200,monsters:['J129','J134'],
    captain:{code:'J134',at:[-167,-217]},spawn:[127,208],originalCover:'nightmareSecondMapOriginal',
    adaptation:'原作檔案：噩夢之痕2樓・改編戰場・飛行首領，建議帶可對空傭兵',palette:['tombFloor','tombRough'],
    rocks:[[-200,-55,61],[-108,130,48],[4,-141,63],[151,63,54],[238,-138,48]],
    fires:[[-87,-76,55],[53,90,60],[212,-41,42]]},
  // MapIndex306: decoded Nightmare Room and enemies; waves and relative stats are OpenRoad adaptations.
  {map:306,tier:3,duration:510,requireLevel:200,monsters:['I09','I10'],
    captain:{code:'I10',at:[206,-180]},spawn:[-140,170],originalCover:'nightmareRoomMapOriginal',
    adaptation:'原作地圖：噩夢之房｜改編：雙凶獸生存戰、波次與首領配置；原作技能與掉落未套用',palette:['tombFloor','tombRough'],
    rocks:[[-187,-30,49],[-46,-134,52],[135,77,51],[11,188,44]],
    fires:[[-132,90,51],[129,-80,56]]},
  // MapIndex311: original geography and two selected native opponents; OpenRoad arena and final boss role.
  {map:311,tier:3,duration:495,requireLevel:200,monsters:['I38','I45'],
    captain:{code:'I38',at:[188,-176]},spawn:[-143,161],originalCover:'nightmareRootFirstMapOriginal',
    adaptation:'原作地圖：噩夢的根源1層｜改編：熔岩與孤魂生存戰、波次及首領配置；原作技能與掉落未重現',palette:['tombFloor','tombRough'],
    rocks:[[-175,-45,45],[-32,-123,44],[149,64,45],[8,179,40]],
    fires:[[-110,84,55],[115,-68,53]]},
  // Native Map312 HM2F and selected original opponents; survival arena is an OpenRoad adaptation.
  {map:312,tier:3,duration:525,requireLevel:200,monsters:['I35','I36'],
    captain:{code:'I36',at:[155,-151]},spawn:[-130,145],originalCover:'nightmareRootSecondMapOriginal',
    adaptation:'原作地圖及掉落：噩夢的根源2層｜改編：水域巡獵生存戰、波次與首領配置；原作特殊技能尚未實裝',palette:['tombFloor','tombRough'],
    rocks:[[-154,-98,42],[5,-22,48],[158,60,44],[-26,188,38]],
    fires:[[-91,78,42],[73,-88,48]]},
  // Native Map316 (NMsecret2); the survival layout and captain are OpenRoad adaptations.
  {map:316,tier:3,duration:540,requireLevel:200,monsters:['I100','I99'],
    captain:{code:'I99',at:[88,-166]},spawn:[-133,147],originalCover:'nightmareAltarMapOriginal',
    adaptation:'原作地圖：噩夢祭壇｜改編：雙獸生存戰、波次同首領；窮奇可飛，記得帶對空傭兵。掉落按原作機率，原作特殊技能未套用。',palette:['tombRough','tombFloor'],
    rocks:[[-198,-77,43],[-74,50,45],[105,34,52],[199,-25,42]],
    fires:[[-164,30,35],[23,-84,32],[139,105,33]]},
  // Original map and P99; survival layout and captain are OpenRoad adaptations.
  {map:397,tier:3,duration:480,requireLevel:251,monsters:['P99'],
    captain:{code:'P99',at:[-76,-157]},spawn:[92,152],originalCover:'abyssGuilinMapOriginal',
    adaptation:'原作地圖：被蠶食的桂林內城｜改編：八分鐘猛虎生存戰同首領。普攻按原作法術判定、只打地面，免疫挑撥；掉落用原作機率，特殊技能未套用。',palette:['tombRough','tombFloor'],
    rocks:[[-198,-72,40],[-49,38,38],[84,-32,48],[177,63,42]],
    fires:[[-169,68,31],[26,-97,28],[137,15,27]]},
  // Map396 exact cover, bestiary and odds. OpenRoad's direct bulletin, arena and duration are adaptations.
  {map:396,tier:3,duration:480,requireLevel:251,monsters:['P98'],
    captain:{code:'P98',at:[146,-164]},spawn:[-106,178],originalCover:'abyssIceMapOriginal',
    adaptation:'原作：被蠶食的冰宮內城、飛行劉邦同原作掉寶機率。原作入口係冰宮祭壇（Map169），Lv.251、250萬文；萬里商途改用公告板直達、免費、八分鐘生存戰。原作特殊技能未實裝。',
    palette:['tombRough','tombFloor'], rocks:[[-177,-72,37],[-53,32,41],[65,-51,36],[182,77,28]]},
  // Original Map395 map and ground P97; arena settings remain OpenRoad adaptations.
  {map:395,tier:3,duration:480,requireLevel:251,monsters:['P97'],
    captain:{code:'P97',at:[-134,-159]},spawn:[117,170],originalCover:'abyssOrochiMapOriginal',
    adaptation:'原作：被蠶食的毒蛇之巢、地面本願寺、原作普攻接觸時點同掉寶機率。原作入口係毒蛇之巢（Map175），Lv.251、250萬文；萬里商途改用公告板直達、免費、八分鐘生存戰。本願寺唔會對空、免疫挑撥；原作特殊技能未實裝。',
    palette:['tombRough','tombFloor'], rocks:[[-171,48,42],[-99,-76,42],[42,76,39],[154,-41,51]],
    fires:[[-134,-37,39],[93,119,34]]},
  // Original Map398 map and ground P100; arena settings remain OpenRoad adaptations.
  {map:398,tier:3,duration:480,requireLevel:251,monsters:['P100'],
    captain:{code:'P100',at:[-134,-159]},spawn:[117,170],originalCover:'abyssSavageforestMapOriginal',
    adaptation:'沿用原作地圖、地面敵人美室、普攻命中時點與掉落機率。原作由野獸林幕舍（Map174）進入，須達到 Lv.251 並支付 250 萬文；《萬里商途》改為由公告板免費進入，進行八分鐘生存戰。美室無法攻擊空中目標，且免疫挑撥；未實裝原作特殊技能。',
    palette:['tombRough','tombFloor'], rocks:[[-164,65,43],[-71,-53,34],[81,47,40],[159,-85,48]],
    fires:[[-132,-117,40],[132,116,32]]},
  // Original Map399 cover and four Abyss monsters; run geometry and waves are adapted.
  {map:399,tier:3,duration:570,requireLevel:150,monsters:['P101','P102','P103','P104'],
    captain:{code:'P104',at:[145,-165]},spawn:[-97,167],originalCover:'abyssNightmareMapOriginal',
    adaptation:'原作地圖：被蠶食的噩夢及四種兇獸。本作改編：巡獵 Lv.150 門檻；原作步行無額外等級及費用，3,000,000 為通行證捷徑費，本作不走捷徑，九分半生存戰；四獸普攻按原作第一段接觸時點，只有窮奇可對空，四獸免疫挑撥。掉落用原作機率，特殊技能未實裝。',palette:['tombRough','tombFloor'],
    rocks:[[-181,-78,39],[-50,40,33],[81,-59,39],[195,77,43]],
    fires:[[-162,82,27],[24,-126,28],[138,19,26]]},
  {map: 93, tier: 3, duration: 450, monsters: ['E99', 'E100'], captain: {code: 'E84', at: [200, -150]}, spawn: [-150, 180],
    palette: ['tombFloor', 'tombRough'], rocks: [[-123, 55, 51], [127, 55, 51], [-125, -150, 55], [125, -150, 55]]}
]
// 推薦等級：按原作怪物經驗值，對照原版升級經驗表推算（遊戲設定）。同一地圖等差太大就拆開。
const monsterLevels = {M90:grade(growth.experience,280),M25: 1, M07: 1, M26: 1, M27: 2, M18: 3, M08: 3, M02: 2, M01: 4, M57: 8, M63: 9, M20: 9, M13: 10,
  N42: 6, N43: 10, E56: grade(growth.experience, 20000), D65: grade(growth.experience,18000), D52: grade(growth.experience,55000), M131: grade(growth.experience,2700), M132: grade(growth.experience,2600), M81: grade(growth.experience,3400), D176: grade(growth.experience,25000), D178: grade(growth.experience,90000), D09: grade(growth.experience,200), D10: grade(growth.experience,240), D14: grade(growth.experience,340), D15: grade(growth.experience,320), D18: grade(growth.experience,630), D19: grade(growth.experience,475), D61: grade(growth.experience,22000), G194: grade(growth.experience,225000), G42: grade(growth.experience,45000), G77: grade(growth.experience,60000), J138: grade(growth.experience,210000), J139: grade(growth.experience,210000), J129: grade(growth.experience,190000), J134: grade(growth.experience,330000), I09: grade(growth.experience,1700000), I10: grade(growth.experience,1700000), I35: grade(growth.experience,310000), I36: grade(growth.experience,190000), I99: grade(growth.experience,1700000), I100: grade(growth.experience,1700000), P97: grade(growth.experience,3300000), P100: grade(growth.experience,3300000), P98: grade(growth.experience,3300000), P99: grade(growth.experience,3300000), P101:grade(growth.experience,8700000), P102:grade(growth.experience,8700000), P103:grade(growth.experience,8700000), P104:grade(growth.experience,8700000), I45: grade(growth.experience,210000), I38: grade(growth.experience,150000), M47: grade(growth.experience,3700), M40: 47, D63: 118, D62: 124, D54: 150, M33: 11, M89: 14, M43: 17, M30: 18, M41: 29, E33: 78, E34: 100,
  M134: 36, M29: 38, M85: 23, M66: 25, M79: 30, M69: 30, M68: 30, M87: 35, M78: 72, D191: 49, D192: 57, D193: 64, D194: 71, M136: 43, M135: 44, M128: 73, M130: 76, M127: 93,
  ...Object.fromEntries(['E86', 'E88', 'E87', 'E49', 'E92', 'E94', 'E82', 'E96', 'E97', 'E83', 'E89', 'E91', 'E81', 'E99', 'E100', 'E84'].map(code => [code, 120]))}
// Native MonsterBook and Character List agree on base experience for these five maps.
const huntNativeExperience = Object.freeze({"E99":18000,"E100":17000,"E84":50000,"E86":15000,"E88":16000,"E87":16500,"E49":40000,"E92":15500,"E94":17500,"E82":50000,"E96":17000,"E97":17500,"E83":50000,"E89":17500,"E91":18000,"E81":50000})
function huntReferenceLevel(code) {
  return Object.hasOwn(huntNativeExperience,code)
    ? grade(growth.experience,huntNativeExperience[code]) : monsterLevels[code] ?? null
}
function fieldLevel(field, reference = false) {
  const levels = (field.coast ? allFieldMonsters(field) : field.monsters)
    .map(code => (reference ? huntReferenceLevel(code) : monsterLevels[code]) ?? 1)
  return [Math.min(...levels), Math.max(...levels)]
}
const huntLevelLabel = (low, high) => '本作參考 Lv. ' + (low === high ? low : low + '–' + high)
// Only explicit source rows belong here; a native entry requirement is never a monster level.
const huntXPReferenceCodes = new Set(["M90","E56","D65","D52","M131","M132","M81","D176","D178","D09","D10","D14","D15","D18","D19","D61","G194","G42","G77","J138","J139","J129","J134","I09","I10","I35","I36","I99","I100","P97","P100","P98","P99","P101","P102","P103","P104","I45","I38","M47"])
function huntFieldLevelLabel(field, low, high) {
  const tuned = huntLevelLabel(low, high)
  if (!field.monsters?.every(code => Object.hasOwn(huntNativeExperience,code))) return tuned
  const [nativeLow,nativeHigh] = fieldLevel(field,true)
  return tuned + '（原作經驗折算 Lv. ' + (nativeLow===nativeHigh ? nativeLow : nativeLow+'–'+nativeHigh) + '，並非本作難度）'
}
function huntMonsterReferenceLabel(code, level) {
  if(level === null) return ''
  return huntLevelLabel(level,level) + ((huntXPReferenceCodes.has(code) || Object.hasOwn(huntNativeExperience,code)) ? '（經驗值換算）' : '（本作設定）')
}
// MapPortal Need_Lv, recorded by destination and incoming portal ID.
const huntOriginalPortalLevels = {
  61:[50,[261]], 52:[70,[459]], 122:[150,[372]], 123:[150,[374]], 202:[150,[444,445]],
  304:[200,[503,506]], 305:[200,[505]], 306:[200,[507,508]],
  311:[200,[514,517]], 312:[200,[516]], 316:[200,[524,525]],
  395:[251,[706]],396:[251,[707]],397:[251,[708]],398:[251,[709]],399:[0,[710]]
}
function huntEntryLevelLabel(field, withPortal = false) {
  const local = '本作巡獵門檻：' + (field.requireLevel ? '主角 Lv. ' + field.requireLevel : '無獨立等級門檻')
  const original = !field.coast && huntOriginalPortalLevels[field.map]
  if(!withPortal || !original) return local
  const [level, codes]=original
  return local + ' · 原作指定傳送 ' + codes.map(id=>'#'+id).join('／') + '：' +
    (level ? '主角 Lv. ' + level : '無等級門檻') + '（其他條件另計）'
}
const huntLevelExplanation = '本作參考等級用於排序，部分按怪物經驗值換算，其餘為本作設定。這不是原作怪物等級、單人戰力建議或入場條件；請另看巡獵門檻。'
const survivalWaves = [
  {at: 0, label: '前哨', count: 3, interval: 2.6, cap: 28, health: 1, speed: 1, damage: 1, fronts: 2},
  {at: .12, label: '怪潮聚集', count: 5, interval: 2.35, cap: 38, health: 1.2, speed: 1.04, damage: 1, fronts: 2},
  {at: .28, label: '精英來襲', count: 7, interval: 2.15, cap: 50, health: 1.55, speed: 1.1, damage: 1.12, fronts: 3, eliteEvery: 24},
  {at: .48, label: '三面包抄', count: 9, interval: 1.9, cap: 62, health: 1.95, speed: 1.13, damage: 1.22, fronts: 3, eliteEvery: 21},
  {at: .68, label: '怪潮圍攻', count: 11, interval: 1.7, cap: 72, health: 2.45, speed: 1.19, damage: 1.36, fronts: 4, eliteEvery: 17},
  {at: .88, label: '最後一波', count: 14, interval: 1.45, cap: 84, health: 2.9, speed: 1.24, damage: 1.54, fronts: 4, eliteEvery: 13}
]
const expeditionMapArt = {
  366: ['beginner-minimap.png', 'New_m.AGF.png'],
  5: ['great-pass-minimap.png', 'DAEGUANMINIMAP1.AGF.png'],
  45: ['sea-cave-minimap.png', 'pirate01.AGF.png'],
  23: ['king-tomb-minimap.png', 'kingtomb1minimap.AGF.png'],
  121: ['king-tomb-hideout-minimap.png', 'kingtomb_new.AGF.png'],
  1: ['gosu-cave-minimap.png', 'GosuMiniMap.AGF.png'],
  22: ['geoje-sea-cave-minimap.png', 'gerjaeuwminimap0.AGF.png'],
  13: ['hallasan-minimap.png', 'HANRASANMINIMAP.AGF.png'],
  19: ['wolgibong-minimap.png', 'walkibongminimap0.AGF.png'],
  61: ['ryungsan-4f-minimap.png', 'RyungSan04.AGF.png'],
  47: ['underworld-1f-minimap.png', 'u1.AGF.png'],
  52: ['underworld-3f-minimap.png', 'u3.AGF.png'],
  93: ['kaema-manor-minimap.png', 'kaemajangwon.AGF.png'],
  94: ['white-tiger-forest-minimap.png', 'whitetigerwildwood.AGF.png'],
  95: ['north-ice-cave-minimap.png', 'northicecave.AGF.png'],
  96: ['blue-dragon-pond-minimap.png', 'bluedragonpond.AGF.png'],
  97: ['red-bird-peak-minimap.png', 'volcano.AGF.png'],
  30: ['daidun-1f-minimap.png', 'daidunm1minimap.AGF.png'],
  31: ['daidun-2f-minimap.png', 'daidunm2minimap.AGF.png'],
  32: ['ghost-castle-minimap.png', 'castleofghostminimap.AGF.png'],
  42: ['ghost-castle-2f-minimap.png', 'castleofghostminimap2.AGF.png'],
  170: ['guyirim-garden-minimap.png', 'GUYIRIM-MADANG.AGF.png']
}
const recruitStock = {
  soldier: growth.recruits.map(unit => ({...unit, cost: {U3: 120, U5: 200, U8: 150}[unit.id] ?? unit.cost})),
  monster: [{id: 'M25', step: 3, cost: 0}, {id: 'M41', step: 8, cost: 0},
    {id: 'M18', cost: 150}, {id: 'M26', cost: 165}, {id: 'M57', cost: 180},
    {id: 'M30', cost: 160}, {id: 'M13', cost: 155}, {id: 'M24', cost: 135},
    {id: 'M43', cost: 175}, {id: 'M33', cost: 220}, {id: 'M12', cost: 195},
    // 凶獸路線材料怪物（遊戲設定：原作要用封印書收服，呢度同其他怪物一樣用銀兩招募）
    {id: 'M5', cost: 170}, {id: 'M37', cost: 170}, {id: 'M17', cost: 180}, {id: 'M28', cost: 190},
    {id: 'M22', cost: 175}, {id: 'M32', cost: 185},
    {id: 'M64', cost: 190}, {id: 'M51', cost: 185}, {id: 'M55', cost: 180}, {id: 'M59', cost: 175},
    {id: 'M56', cost: 190}, {id: 'M62', cost: 200}, {id: 'M72', cost: 200},
    // 原作用精靈怪物證書攞嘅小精靈（遊戲設定：銀兩招募）
    {id: 'H44', cost: 600}, {id: 'H45', cost: 600}, {id: 'H46', cost: 600}, {id: 'H47', cost: 600},
    // 原作由怪物轉職；萬里商途先開放白石關後以銀兩招募。
    {id: 'E42', step: 4, cost: 450}, {id:'E44',step:4,cost:450}, {id:'E43',step:4,cost:450}]
}
// 原作怪物代碼／普通攻擊；擊殺條件同封印書數量係《萬里商途》委託設定。
const sealContracts = [
  {id:'M27', required:12, books:1, description:'遠程，可對空', gate:'完成白石關破陣', available:p=>p.claimed[3]},
  {id:'M63', required:16, books:2, description:'近戰，長鉤打地面', gate:'完成折帆礁灣', available:p=>p.coast.step>=2}
]
const troopNations = {1: '朝鮮', 10: '日本', 100: '中國', 1000: '台灣'}
const promotionLabels = {advancedSoldier: '進階', firstPromotion: '一轉', generalPromotion: '二轉',
  factionPromotion: '二轉', remodel: '改造', awakening: '覺醒', india: '印度轉職'}
const recipeSections = {monster: '朝鮮怪物訓練所', india: '印度及尼泊爾訓練所', legend: '道士・朴令監', myeongwang: '須彌山明王的使者', celestial: '神獸同四天王'}
const promotionSources = Object.fromEntries(Object.entries(growth.promotions).map(([id, route]) => [route.target, id]))
const dockTabs = ['storyTab', 'squadTab', 'bagTab']
const packedDirection = [4, 0, 1, 2, 3, 2, 1, 0]
const regroupDistance = 160
const stopRegroupDistance = 82
const patrolDistance = 142
const damageNumberLifetime = .76
const lootVisualLifetime = 1.6
const promotionLooks = {
  U47: {color: '#d0edd3', cloth: '#31574c', filter: 'hue-rotate(65deg) saturate(1.6) brightness(1.12)', scale: 1.1, rank: 1, width: 24, length: 35},
  U44: {color: '#e5d08c', cloth: '#734133', filter: 'hue-rotate(305deg) saturate(1.7) brightness(1.2)', scale: 1.12, rank: 1, width: 37, length: 23},
  U33: {color: '#ff9461', cloth: '#7c2e31', filter: 'hue-rotate(145deg) saturate(1.85) brightness(1.19)', scale: 1.16, rank: 2, width: 48, length: 51},
  U30: {color: '#8fe9ff', cloth: '#2e4c62', filter: 'hue-rotate(175deg) saturate(1.92) brightness(1.24)', scale: 1.16, rank: 2, width: 32, length: 51}
}
const purgatory = {
  radius: growth.purgatory.rangeUnits * 32,
  duration: growth.purgatory.durationMs / 1000,
  interval: growth.purgatory.intervalMs / 1000
}
const spearSpin = growth.spearSpin
const thunderArrow = growth.thunderArrow
// Cast distance is converted at 16 world pixels per client unit. AoE radii use the existing 32-pixel scale.
const skillTiming = order => {
  const spec = growth.skillTimings[order]
  return {radius: spec.radius * 32, duration: spec.durationMs / 1000, interval: spec.intervalMs / 1000}
}
const repeatedPulses = (center, duration, interval) => Array(Math.ceil(duration / interval)).fill(center)
const jumongBowGrip = [[-6, -45], [-15, -50], [-9, -48], [-3, -52], [5, -47]]
const troopAbilities = {
  ORDER_GROUNDEXP: {name: '煉獄術', detail: '喺目標位置留下 ' + purgatory.duration + ' 秒火場，每 ' + purgatory.interval + ' 秒造成傷害',
    range: 225, cooldown: 5.8},
  ORDER_MAGIC4C: {name: '氣功神砲', detail: '一條直線聚氣發炮，擊中目標後再向四周濺射', range: 340, cooldown: 6.4},
  ORDER_TORNADO_SPEAR: {name: '迴旋矛', detail: '喺目標位置旋轉長矛，每 0.2 秒打擊範圍內嘅怪', range: 272, cooldown: 6.2},
  ORDER_JUMONG_LIGHTSHOT: {name: '雷電彈', detail: '射出雷箭，命中後連續電擊附近敵人，有機會擊暈', range: 480, cooldown: 5.6},
  ORDER_CLON: {name: '分身術', detail: '召出一個會自動攻擊附近怪物嘅分身', range: 145, cooldown: 14},
  ORDER_HIGH_THORNPAIN: {name:'電擊之刺',detail:'地面雷刺持續 2 秒，每 0.6 秒命中，普通怪有 15% 機會短暈。傷害隨敏捷提升。',range:352,cooldown:8},
  ORDER_THORNPAIN: {name: '痛苦的刺', detail: '喺目標腳下留下 7.1 秒刺陣，每秒判定傷害', range: 265, cooldown: 11},
  ORDER_MANA_SUPPLY: {name: '補給術', detail: '遊戲設定：原作補法力改為減技能冷卻，替技能冷卻最長嘅隊友即時減少冷卻', range: 150, cooldown: 6, supply: true},
  ORDER_HEAL: {name: '治療', detail: '主角受傷時，自動喺施法距離內回復體力', range: 150, cooldown: 7.2, heal: true},
  ORDER_MAGIC6C: {name: '捕縛術', detail: '拋一粒落目標，再一圈圈向外擴散，每粒獨立命中，封住普通怪 2.5 秒', range: 224, cooldown: 7.6},
  ORDER_LIGHTNING: {name: '雷電術', detail: '閃電由上面打落目標位置，打擊附近怪物', range: 288, cooldown: 5.1},
  ORDER_EARTHQUAKE: {name: '地震術', detail: '4×4 範圍地震，打擊範圍內敵人，畫面會震動', range: 288, cooldown: 6.2},
  ORDER_MAGIC5J: {name: '滿月舞', detail: '擲出旋轉斧頭直線飛出，沿途打擊敵人，可連續釋放', range: 272, cooldown: 3.6},
  ORDER_BLUEDRAGON_CUT: {name: '青龍斬', detail: '青龍由施法方向撲落目標，落點範圍爆破；距離超短', range: 112, cooldown: 7},
  ORDER_SHUKRA_SHELLING: {name: '砲擊', detail: '空中連續落下 4 發炮彈，每發範圍爆炸，有機會擊暈普通怪', range: 288, cooldown: 7.6},
  ORDER_NOVA_BULLET: {name: '神聖彈', detail: '高速射出神聖炮彈，命中後範圍爆炸，可對空，可連續施放', range: 288, cooldown: 3.4},
  ORDER_MAGIC_BULLET: {name: '魔力彈', detail: '旋轉魔力球飛向敵人，命中後範圍濺射，可對空、可重疊', range: 288, cooldown: 4.2},
  ORDER_SAWTOOTH: {name: '破碎', detail: '四把鋸刃由落點向 X 字四方向散開貫穿，交叉點同時受四刃', range: 240, cooldown: 6.5},
  ORDER_TAEGEUKMUN: {name: '太極門', detail: '目標腳下太極紋連續扣血（Lv.100 兩次、Lv.150 三次），中心雙倍', range: 288, cooldown: 5.6},
  ORDER_BUCKSHOT_BULLETS: {name: '散彈射擊', detail: '1.4 秒內連續轟擊目標範圍，有機會擊暈普通怪 3 秒', range: 240, cooldown: 6},
  ORDER_ANIMAL_RUSH: {name: '猛獸突進', detail: '五隻猛獸直線衝過目標範圍，2 秒內持續打擊', range: 256, cooldown: 8},
  ORDER_THROW_SWORD: {name: '投擲大劍', detail: '大劍由天落下，落地擊暈普通怪，再連續發出衝擊波 3 秒', range: 240, cooldown: 8.4},
  ORDER_FROZEN_ORB: {name: '寒氣暴風', detail: '寒氣暴風持續 2.8 秒，攻擊範圍內的地面敵人 7 次，並有機會冰凍普通敵人。', range: 288, cooldown: 7.6},
  ORDER_SNAKE_BARRIER: {name: '蛇壁術', detail: '目標前方召出一排蛇叢擋住敵人 10 秒，蛇每秒咬附近 2 格嘅敵人', range: 320, cooldown: 12},
  ORDER_MAJO_PALGWAJIN: {name: '八卦陣', detail: '將敵人困喺八卦陣入面 1.5 秒持續傷害，陣內普通怪無法移動', range: 352, cooldown: 9},
  ORDER_BOKUTEN_SWORD: {name: '神道流', detail: '超遠程喺地面掀起刀風，1.5 秒內打 3 次，可連續施放', range: 368, cooldown: 4.8},
  ORDER_THUNDER_EXPLOSION: {name: '雷鳴爆炸', detail: '對空技能：在飛行目標附近引爆雷鳴，於 1.5 秒內攻擊 3 次。', range: 368, cooldown: 5.4, airOnly: true},
  ORDER_HIGH_TAEGEUK: {name: '太極陣', detail: '生成太極陣 2 秒，每 0.6 秒攻擊，有機會冰凍普通怪；施放快', range: 288, cooldown: 4.6},
  ORDER_GRIDING_WIND: {name: '風碎', detail: '風劍在固定範圍內旋轉 2 秒，每 0.5 秒攻擊地面敵人；不同施法者的效果可以重疊。', range: 288, cooldown: 5.2},
  ORDER_HONG_CYCLONE: {name: '召喚龍捲風', detail: '召出龍捲風持續 4 秒，打擊地面怪並減速 30%；唔打飛行怪。', range: 384, cooldown: 9},
  ORDER_MANSEONYA_DRAGON_RAGE: {name: '龍之憤怒', detail: '神龍追住體力最高嘅飛行敵人持續打擊 3 秒，目標倒下會轉追另一隻飛行怪', range: 320, cooldown: 9.5, airOnly: true, highestHp: true},
  ORDER_SPECIAL_TORNADO2: {name: '陣風', detail: '帶閃電嘅小風暴，中心威力最強', range: 256, cooldown: 4.2},
  ORDER_SPECIAL_AROUSAL_KURA_SPECIAL_TORNADO2: {name: '陣風', detail: '大陣風飛向敵人，1 秒後散出最多 6 個小陣風持續打擊，可連續施放', range: 288, cooldown: 5.6},
  ORDER_AROUSAL_BLUEDRAGON_CUT: {name: '黑龍出仕', detail: '黑龍由空中撲落噴出氣息，1.5 秒內打 3 次，有機會擊暈普通怪；唔打空中', range: 224, cooldown: 5.8},
  ORDER_EAGLE_ANGER: {name: '地天雷', detail: '吸收全隊法力，喺目標砸落巨大雷彈；隊伍越多人越痛', range: 256, cooldown: 12},
  ORDER_AROUSAL_OHENGI_EAGLE_ANGER: {name: '飛暴雷', detail: '地天雷強化版：法陣展開後連續爆炸 3 次，釋放快好多', range: 320, cooldown: 8},
  ORDER_FIREATTACK: {name: '封鎖彈', detail: '炮彈落地爆炸，中心傷害最強', range: 224, cooldown: 4.6},
  ORDER_SNAKE_TRAP: {name: '招喚蛇群', detail: '蛇群喺目標一帶亂竄 4.1 秒，每 0.4 秒咬一次', range: 240, cooldown: 9},
  ORDER_GS_GUNDARI_THOUSAND_FLASH:{name:'落天閃光',detail:'對地及對空；每段有機會觸電，飛行敵人魔抗 −10。',range:352,cooldown:10,anyTarget:true},
  ORDER_MONSTER_NAHANDONGIN: {name:'火壁',detail:'沿地面放置火壁，每 0.5 秒造成法術傷害。持續 10 秒，Lv.100 起升至 11 秒並加強威力。',range:208,cooldown:13},
  ORDER_GS_DAEWHUI_ABSORBWIND:{name:'旋風滅塵',detail:'可同時存在兩個旋風，聚攏範圍內地面同空中敵人並降低打擊抗性。忿天切換為連射。',range:336,cooldown:5,anyTarget:true},
  ORDER_FIREDRAGON_CALL:{name:'召喚火神',detail:'召喚火神，對地面範圍造成兩段火屬性法術傷害；依力量同智力提高威力。',range:320,cooldown:9.5},
  ORDER_MANAHEAL_DRAGON:{name:'魔力恢復',detail:'原作回魔比例 1:2.5；本作換成幫一名隊友將未完技能冷卻最多縮短 5 秒；未模擬原作屬性優勢加成。',range:192,cooldown:14,supply:true},
  ORDER_MONSTER_SSANGKALJAPI:{name:'亂刀',detail:'有地面敵人接近時，自身力量、敏捷、移速翻倍，普攻攻速 +10%；本作維持 8 秒、冷卻 22 秒。唔直接造成傷害。',range:126,cooldown:22,pick:'self'},
  ORDER_MONSTER_GAPMA:{name:'野獸之魂',detail:'靠近地面敵人時，甲馬自身力量、敏捷翻倍，攻速 +10%，維持 8 秒（本作）。',range:126,cooldown:22,pick:'self'},
  ORDER_GOD_SPEAR:{name:'神槍怒濤',detail:'向地面單一敵人發動強力槍擊，力量愈高威力愈高。',range:88,cooldown:7},
  ORDER_DARKKING_WINDSTORM:{name:'颶風',detail:'7 秒內聚攏同減速，物理範圍傷害；空中 72% 傷害。命中後 15 秒降低 10 點打擊抗性。',range:336,cooldown:9,anyTarget:true},
  ORDER_WIND_DRAGON_BREATH:{name:'風龍之息',detail:'直線物理傷害；空中半傷。命中後 15 秒降低 10 點打擊抗性並減速。',range:384,cooldown:8,anyTarget:true},
  ORDER_DEATHBREATH:{name:'死亡之息',detail:'向地面直線噴出火、毒、冰三道氣息；冰息可短暫凍結普通敵人。',range:288,cooldown:8},
  ORDER_MONSTER_CHEONGDONGSAJA: {name:'水花',detail:'向地面敵人施放，水花維持 5 秒，每 0.3 秒造成法術傷害。',range:224,cooldown:9},
  ORDER_DARKKING_SPEAR_RAIN: {name:'明王的雷鳴',detail:'地空都中；飛行怪只受一半傷害，另減 10 點魔抗、維持 10 秒。',range:352,cooldown:10,anyTarget:true},
  ORDER_GUJIMODARKFIRE: {name: '暗黑暴風', detail: '黑暗火焰漩渦維持 2.5 秒，每 0.5 秒打擊', range: 240, cooldown: 7.2},
  ORDER_BULLS_RUSH: {name: '公牛突進', detail: '一群火牛向前衝刺，1.4 秒內打 2 次，可連續施放', range: 304, cooldown: 5.4},
  ORDER_POISONING_HEAVENS: {name: '天地毒殺', detail: '寒氣同毒霧一齊爆開，有機會冰凍普通怪', range: 224, cooldown: 6.4},
  ORDER_BOMB_OF_HEAVEN: {name: '升天炮', detail: '巨炮落地升起蘑菇雲，大範圍爆炸', range: 240, cooldown: 8},
  ORDER_DARKFIRE: {name: '暗黑火焰風暴', detail: '黑焰由中間向周圍擴散，可疊加', range: 224, cooldown: 4.4},
  ORDER_PROVOCATION: {name: '挑撥', detail: '原作：範圍 4 內嘅怪（包括首領）10 秒內只打自己', range: 200, cooldown: 12, taunt: {radius: 180, duration: 10}},
  ORDER_TAUNT_TANK: {name: '挑撥', detail: '遊戲設定：附近嘅怪（包括首領）6 秒內集中打自己，坦克型傭兵專用', range: 150, cooldown: 14, taunt: {radius: 130, duration: 6}},
  ORDER_LONG_SPEAR: {name: '呼喚長槍', detail: '天上跌落一把長槍，插地爆出一排槍陣，地面震動', range: 240, cooldown: 6.8},
  // 第五批：之前未接入嘅武將技能（數值跟原作 SkillInfo／傷害公式；冇原作數值嘅位標明遊戲設定）
  ORDER_MADNESS_BLADE: {name: '狂氣刀刃', detail: '刀刃風暴打 3 下，5% 擊暈；中招 10 秒內受傷 +10%（遊戲設定）', range: 320, cooldown: 7.2},
  ORDER_THUNDERSHOT: {name: '雷鳴彈', detail: '射出雷彈，地面空中都打到，30% 擊暈 3 秒', range: 480, cooldown: 3.2, anyTarget: true},
  ORDER_FIREENERGYPA: {name: '飛擊黃龍拳', detail: '打出火焰掌風，命中後範圍 2 濺射（遊戲設定：最少普通攻擊 1.3 倍）', range: 192, cooldown: 3.8},
  ORDER_SHOGUN_ANGRY: {name: '將軍的憤怒', detail: '火柱由地面噴出，每 0.8 秒打一下；中招 20 秒內受傷 +10%', range: 336, cooldown: 9},
  ORDER_THUNDER_BALL: {name: '雷電珠', detail: '雷珠黏住目標 5 秒，每秒扣佢 5% 體力（遊戲設定：首領有上限）', range: 288, cooldown: 8},
  ORDER_DEATH_VIRUS: {name: '飛蝶魔滅', detail: '飛蝶爆開，範圍內敵人扣 15% 體力（遊戲設定：首領有上限）', range: 352, cooldown: 8.5},
  ORDER_DEATH_CHAIN: {name: '連幅幅飛蝶', detail: '先按目標體力同等級打一下，之後 6 秒每秒持續傷害', range: 224, cooldown: 10},
  ORDER_SNAKESTONE_BARRIER: {name: '蛇石術', detail: '四座蛇石圍住目標 10 秒，範圍內敵人減速 20%、受傷 +10%', range: 320, cooldown: 12},
  ORDER_AROUSAL_SEONMU_IRONWALL: {name: '暴流鐵壁', detail: '鐵壁隨宣武功臣移動，持續 20 秒。附近地面普通敵人每秒有 20% 機率被定身 3 秒（本作設定）；受擊時對附近地面敵人落下火球，每秒最多一次。', range: 200, cooldown: 24},
  ORDER_YEOPO_MILITARY_ZONE: {name: '武力地帶', detail: '插下圖騰造出武力地帶 15 秒（遊戲設定），區內敵人每秒受傷 +3%，最多 30%', range: 200, cooldown: 18},
  ORDER_YEOPO_FLAME_FURY: {name: '黑焰盛怒', detail: '黑焰爆發 1 秒打 3 下；喺武力地帶入面威力由 12 倍升到 30 倍', range: 160, cooldown: 5.5},
  ORDER_SULTANA_RECALL: {name: '大地捕食', detail: '召出固定分身同荊棘，5 秒內每 0.5 秒打擊地面敵人，移速降低 10%。分身繼承普攻射程同攻速。', range: 240, cooldown: 11},
  ORDER_CHIYOME_KAI_MAGICRES_DOWN: {name: '詛魂咒語', detail: '以千代女為中心，籠罩 23 格內地面同空中敵人。遊戲設定：魔抗 −30 點，維持 10 秒；特性可擴大範圍同效果。', range: 736, cooldown: 14, anyTarget: true},
  ORDER_SAND_SOLDIER: {name: '召喚沙兵', detail: '沙兵企喺地面目標位置 10 秒，沙沼每秒打附近地面敵人並減速 10%', range: 320, cooldown: 14},
  ORDER_RUSH: {name: '突擊', detail: '衝向目標，沿途斬中嘅敵人都受傷', range: 224, cooldown: 6},
  ORDER_MECHANIC_SIEGE_MODE: {name: '昂天大笑', detail: '架起炮車 6 秒（遊戲設定），每 0.5 秒向附近敵人開炮爆炸', range: 288, cooldown: 14},
  ORDER_ATB5_MPHPBURN: {name: '魔力火焰', detail: '燃燒法力轟炸目標範圍（遊戲冇法力：當 100 點法力計，最少普通攻擊 1.5 倍）', range: 224, cooldown: 6},
  ORDER_THUNDER_WHEEL: {name: '電擊輪', detail: '擲出電輪，打中後範圍 2 電擊', range: 240, cooldown: 4.2},
  ORDER_HANUMAN_TORNADO: {name: '旋風', detail: '身邊旋風圍繞 6 秒，打擊接近嘅地面敵人', range: 96, cooldown: 9},
  ORDER_AWAKENING_TORNADO: {name: '鋼鐵颶風', detail: '身邊鋼鐵颶風 6 秒，打擊並減慢周圍敵人 30%', range: 96, cooldown: 9},
  ORDER_DOUBLE_SWORD: {name: '雙劍亂舞', detail: '身邊光劍旋轉 20 秒，持續打擊附近敵人，可重疊', range: 96, cooldown: 14},
  ORDER_TORNADO: {name: '風刃術', detail: '風刃沿敵人方向推進，掠過嘅怪物會受到打擊', range: 224, cooldown: 7.4},
  ORDER_ICE_BARRIER: {name: '冰釋術', detail: '向目標方向築起一條冰牆，阻擋敵人 15 秒，築起時打擊接觸嘅敵人', range: 320, cooldown: 8.4},
  ORDER_FLOWER_NEEDLE_RAIN: {name: '滿天花雨', detail: '風蜜蜂：地面飛針維持約 10 秒，可重疊。普攻仍可對空。', range: 224, cooldown: 6.5},
  ORDER_STONE_MAGIC: {name: '石塊術', detail: '只打地面。原作巨石＋煙塵；本作定身 8 秒，首領 2 秒。', range: 224, cooldown: 6.8},
  ORDER_MONSTER_GEOSAN: {name: '石塊術', detail: '巨石落地造成傷害，命中嘅怪物 8 秒無法動彈（首領 2 秒）', range: 224, cooldown: 6.8},
  ORDER_KIMBOMB: {name: '暴雷擊', detail: '近敵接近時，由施法者身邊向外爆開', range: 145, cooldown: 6.9},
  ORDER_MAGIC4T: {name: '黑龍大車輪', detail: '向敵人投出大車輪，持續 8 秒來回扣血', range: 224, cooldown: 9},
  ORDER_MAGIC2T: {name: '毒霧術', detail: '喺目標位置放出毒霧，持續打擊留喺霧入面嘅怪', range: 224, cooldown: 7.3},
  ORDER_EXTINGUISH: {name: '滅火術', detail: '自動撲熄附近嘅火場。可喺倭寇地區或山口驛站試用', range: 160, cooldown: 5.8, extinguish: true},
  ORDER_LIGHTNING_FIELD: {name: '雷激震', detail: '目標腳下形成雷陣，空中持續落雷 4.2 秒，每 0.5 秒打擊，可疊加，唔打空中', range: 240, cooldown: 7.8},
  ORDER_AROUSAL_SUSAN_LIGHTNING: {name: '連雷擊', detail: 'X 字同十字輪流落兩輪粗雷，地面分出餘電，令普通怪短暫停頓，唔打空中', range: 288, cooldown: 7.5},
  ORDER_FIRE_ROUND_DANCE: {name: '強羌水越來', detail: '遠距離喺目標腳下放出兩條火龍，繞住落點 5 秒，每 0.3 秒各自判定命中', range: 208, cooldown: 7.4},
  ORDER_FURY_OF_VOLCANO: {name: '激怒煙砲', detail: '地面湧出火山，每秒灼燒附近敵人，再向外拋出火山彈', range: 208, cooldown: 8.2},
  ORDER_MECHANIC_QUAKE_VEHICLE: {name: '連發射擊', detail: '自動連發炮彈，炮彈落地時打擊附近怪物', range: 288, cooldown: 5.6},
  ORDER_FIRE_SPEAR: {name: '火焰矛', detail: '數支火矛由上而下落到目標附近，各自造成打擊', range: 272, cooldown: 6.9},
  ORDER_AIR_BULLET: {name: '空中彈', detail: '鎖定飛行怪物，2 秒內連續轟擊四次；高手洞窟可遇到蝙蝠',
    range: 288, cooldown: 6.4, airOnly: true},
  ORDER_ONSLAUGHT_FIREBALL: {name: '猛擊火龍破', detail: '發射一條火龍直穿怪群，沿途打擊地面敵人', range: 230, cooldown: 6.2},
  ORDER_MECHANIC_ONSLAUGHT_FIREBALL: {name: '強化猛擊火龍破', detail: '同時放出三路火龍，每路獨立判定沿途命中',
    range: 288, cooldown: 6.8},
  ORDER_FIRERAIN_OF_GOD: {name: '天罰火勢', detail: '多支火箭依次落向目標周圍，逐個落點判定傷害', range: 240, cooldown: 6.7},
  ORDER_GARUDA: {name: '召喚不死鳥', detail: '召出不死鳥向前飛過敵陣，沿途打擊怪物', range: 260, cooldown: 8.1},
  ORDER_MANY_ARROW: {name: '百萬視', detail: '向飛行敵人落下箭雨，傷害按敏捷、攻擊力同等級計算', range: 224, cooldown: 6.5, airOnly: true},
  ORDER_IMAGINATION: {name: '忠臣的魂', detail: '只打仲有法力嘅地面怪。按實際吸取量造成傷害；本作每次最多吸取 300。', range: 224, cooldown: 8.6},
  ORDER_AROUSAL_SIHO_LIGHTNING: {name: '雷電矢', detail: '瞄準飛行敵人降落雷矢，傷害按敏捷、攻擊力同等級計算', range: 288, cooldown: 6.6, airOnly: true},
  ORDER_RECALL_AROUSAL_ARCHER: {name: '召喚弓手', detail: '召喚高級弓兵，達 Lv. 150 同時召喚高級弓騎兵', range: 320, cooldown: 9, anyTarget: true},
  ORDER_SWORD_DANCE: {name: '劍輪', detail: '喺目標位置持續旋轉劍輪', range: 240, cooldown: 6.6},
  ORDER_SNOWSTORM: {name: '暴風雪', detail: '持續打擊目標範圍，有機會凍結敵人', range: 288, cooldown: 7.7},
  ORDER_SNOW_BLIZZARD: {name: '暴雪', detail: '持續打擊並減慢範圍內嘅敵人', range: 288, cooldown: 7.7},
  ORDER_MECHANIC_ICE_POISON: {name: '冷氣毒殺', detail: '喺目標位置引爆寒冰同毒氣，有機會凍結敵人', range: 288, cooldown: 6.8},
  ORDER_MAGICBOMB: {name: '魔力砲', detail: '喺目標位置爆炸，削減範圍內敵人嘅法力', range: 288, cooldown: 6.6},
  ORDER_SNOWFLOWER: {name: '冰花', detail: '冰花持續打擊地面敵人，有機會凍結 3 秒', range: 352, cooldown: 7.8},
  ORDER_BEASTRUSH: {name: '野獸奔騰', detail: '召出野獸衝入目標範圍，傷害受體質影響', range: 352, cooldown: 8.2},
  ORDER_DRAWINGSWORD1: {name: '襲擊', detail: '向目標方向拔刀，範圍內連打三次', range: 336, cooldown: 7.6},
  ORDER_LIGHTNING_STRIKE: {name: '飛擊震天雷', detail: '投下震天雷，落點連續爆炸三次', range: 368, cooldown: 10},
  ORDER_NOVA: {name: '狂雷', detail: '雷擊落地後向四面八方放出地電，每條電獨立計傷害', range: 208, cooldown: 7.4},
  ORDER_MECHANIC_NOVA: {name: '強化狂雷', detail: '連續三波地面電流，每條電獨立計傷害，可同時疊中同一隻怪', range: 320, cooldown: 8.5}
}
const passiveSkills = {
  ORDER_GS_GUNDARI_HASTE:'神速 · 同屬性四天王優先，或轉移敏捷俾最高敏捷嘅隊友',
  ATTACKATB_STAB: '刺擊術 · 每次普攻都會向目標發出遠程刺擊',
  ATTACKATB_FLAME_STING: '火焰刺擊術 · 每次普攻都射出火焰刺擊，命中後火焰濺射周圍',
  ATTACKATB_JUSTICEK: '麻痺術 · 普攻發出法彈，命中後令目標短暫停頓',
  ORDER_ATTACKPOWER_UP: '指揮 · 自身 Lv. 100 後提高附近隊友攻擊',
  ORDER_PHYSICALRESIST_UP: '忍耐 · 自身 Lv. 100 後提高附近隊友物理防禦',
  ORDER_MAGICRESIST_UP: '激勵 · 自身 Lv. 100 後提高附近隊友魔法防禦',
  ORDER_MANA_UP: '智慧 · 遊戲設定：原作全員回法力改為全隊技能冷卻加快（Lv. 100 時 10%，之後每 2 級 +1%）',
  ORDER_COURAGE: '勇猛 · 原作 Lv. 100 起提高友軍攻擊，最高 16%（遊戲設定：Lv. 100 時 8%，每 10 級 +1%）',
  ORDER_AROUSAL: '精密 · 遊戲設定：Lv. 100 起全隊傷害 +5%，每 10 級再 +0.5%（原作 200 級起計）',
  ORDER_CHIYOME_PASSIVE: '主人的領域（水） · 範圍內水屬性傭兵傷害 +20%，特性可再提高傷害同範圍',
  ORDER_MANSEONYA_DRAGON_RALLY: '主人的領域（雷） · 需至少 1 級雷主；只增強範圍內雷屬性友軍嘅技能，同款取最高。',
  ORDER_SULTANA_PASSIVE: '主人的領域（地） · 需至少 1 級地主；範圍內地屬性友軍對地、對空分別加傷，同款取最高。',
  ORDER_YEOPO_HWAJU_PASSIVE: '主人的領域（火） · 範圍內火屬性傭兵傷害 +20%，特性可再提高傷害同範圍',
  ORDER_WIND_BLESS_BUF: '主人的領域（風） · 需至少 1 級風主；只增強範圍內風屬性友軍嘅技能，同款取最高。'
}
const domainSkills = {ORDER_CHIYOME_PASSIVE: '水', ORDER_MANSEONYA_DRAGON_RALLY: '雷', ORDER_SULTANA_PASSIVE: '地',
  ORDER_YEOPO_HWAJU_PASSIVE: '火', ORDER_WIND_BLESS_BUF: '風'}
const elementCache = {}
function unitElement(id) {
  if (id in elementCache) return elementCache[id]
  const skills = growth.units[id]?.skills ?? []
  const domain = skills.find(order => domainSkills[order])
  // 原作屬性（巨商全能百科整理嘅傭兵屬性；只有部分高階傭兵有）
  const element = (id==='H46' ? '水' : ['T121','T64','H45','T89'].includes(id) ? '火' : ['T66','H44','T88','V27'].includes(id) ? '風' : ['T62','T86','H47','V29'].includes(id) ? '雷' : celestialForms[id]?.element) ?? window.UI_ICONS?.elements?.[id] ?? (domain ? domainSkills[domain] : '')
  return elementCache[id] = element
}

// 第六批：召喚、護盾、控制、自身強化、治療（數值有「遊戲設定」標記嘅係萬里商途自訂）
Object.assign(troopAbilities, {
  ORDER_FILING_OFF: {name: '熊貓召喚術', detail: '原作：召喚熊貓，被打死會分裂（最多分 3 次、同時最多 8 隻）。遊戲設定：熊貓有施術者 1.5 倍體力、1.2 倍攻擊，出場挑撥附近怪 4 秒，維持 15 秒', range: 240, cooldown: 16, pick: 'spot'},
  ORDER_NINJARECALL: {name: '召喚女忍者', detail: '原作：召喚女忍者用連發炮彈（濺射）；100 級 2 隻、150 級 3 隻。遊戲設定：維持 12 秒，覺醒阿莫嘅女忍者命中令怪受傷 +10%', range: 240, cooldown: 15, pick: 'spot'},
  ORDER_CATAPULT_RECALL: {name: '召喚鐵弩', detail: '弩車發射猛毒箭，5 秒內減敵人物抗，降幅按施術者等級計。遊戲設定：弩車原地唔郁，維持 15 秒', range: 240, cooldown: 15, pick: 'spot'},
  ORDER_STRONGER_CATAPULT_RECALL: {name: '召喚弩車', detail: '強化弩車同時射 3 隻怪，猛毒箭減物抗 5 秒，降幅按施術者等級計。遊戲設定：原地唔郁，維持 15 秒', range: 240, cooldown: 15, pick: 'spot'},
  ORDER_SUMMONS: {name: '將軍的召喚', detail: '遊戲設定：召喚足輕刀兵同鐵砲兵各 1 名助戰 12 秒（原作係瞬間召回一個單位）', range: 200, cooldown: 21, pick: 'spot'},
  ORDER_CONDUCTING: {name: '將軍的指揮', detail: '原作：將我軍移動到指定位置。遊戲設定：主角被圍或者隊友散開時，全隊即時集合到主角身邊，攻速 +20%（8 秒）', range: 400, cooldown: 21, pick: 'rally'},
  ORDER_SUMMON_DOLL: {name: '娃娃招喚術', detail: '原作：造出冰娃娃（反射傷害）；100 級起加冰鳥（冷氣攻擊）。遊戲設定：娃娃反彈近身傷害 30%，冰鳥命中有機會凍住怪 1 秒，維持 14 秒', range: 220, cooldown: 15, pick: 'spot'},
  ORDER_SHIELD_DAMAGE: {name: '防護罩', detail: '原作：保護膜抵擋攻擊 15 秒。遊戲設定：俾最危險嘅隊友一個護盾，吸收 = 施術者體力 60%', range: 240, cooldown: 15, pick: 'shield'},
  ORDER_SHIELD_RANGE: {name: '多重防護罩', detail: '原作：為 5 格範圍內的友軍（含施術者）施加保護膜，持續 15 秒。遊戲設定：每人吸收 = 施術者體力 40%', range: 240, cooldown: 15, pick: 'shield'},
  ORDER_PROTECTIVE_MEMBRANE: {name: '神聖的祝福', detail: '原作：以自己為中心，範圍 6，打抗及法抗各 +5 個百分點，維持 20 秒。遊戲設定：另加 15 秒吸收盾（施術者最大體力 50%），破盾唔會提早消除抗性。', range: 192, cooldown: 15, pick: 'shieldMembrane'},
  ORDER_PERFECT_DEFENSE: {name: '鐵壁', detail: '原作：無敵並向四周發出小型爆雷擊。遊戲設定：體力低過 60% 時發動，無敵 4 秒，每 0.5 秒爆雷一次', range: 130, cooldown: 18, pick: 'hurt'},
  ORDER_STEALTH_ON: {name: '隱身術', detail: '原作：透明，普通攻擊打唔中（範圍技能照中）。遊戲設定：受傷時隱身 6 秒，期間普攻 +30%', range: 130, cooldown: 16, pick: 'hurt'},
  ORDER_MADNESS_BEAST: {name: '野獸的狂氣', detail: '原作：體力同力量 +50%。遊戲設定：15 秒內最大體力 +50%、攻擊 +30%', range: 150, cooldown: 24, pick: 'self'},
  ORDER_UPGRADE_MADNESS_BEAST: {name: '狂暴化', detail: '原作：力量同體質 +50%。遊戲設定：18 秒內最大體力 +50%、攻擊 +40%', range: 150, cooldown: 24, pick: 'self'},
  ORDER_SOUL: {name: '野獸之魂', detail: '原作：力量同敏捷雙倍 15 秒（隨等級延長）。遊戲設定：攻擊 +40%、攻速 +40%，15 秒 + 每 20 級 1 秒', range: 150, cooldown: 26, pick: 'self'},
  ORDER_CHAOS_MADNESS: {name: '混沌的狂氣', detail: '原作：將自己敏捷 10% 轉俾隊友。遊戲設定：最強隊友攻速 +25%，12 秒', range: 288, cooldown: 18, pick: 'ally'},
  ORDER_PERCENT_HEAL: {name: '恢復', detail: '回復 (Lv/2.5+10)% 體力（本作上限 90%），並解除暈眩同緩速。優先救低血量隊友，否則會幫仍受影響嘅附近隊友解狀態。', range: 240, cooldown: 8, pick: 'healCleanse'},
  ORDER_CHIYOME_ZAI_HEAL: {name: '號令箴言', detail: '站定吟唱 10 秒，每秒為附近我軍回復體質 ÷ 7 + 智力 ÷ 5；移動或倒下就中止。遊戲設定：每次基礎回復最多為目標體力上限 8%，再計治療特性', range: 200, cooldown: 12, pick: 'heal'},
  ORDER_REMOVE_MEESIL: {name: '淨化', detail: '解除範圍內隊友嘅暈眩同緩速，並回復等同美室智力嘅體力（每位最多 35% 體力上限）。優先救低血量隊友，滿血受控亦會觸發。', range: 320, cooldown: 20, pick: 'healCleanse'},
  ORDER_SILENCE: {name: '沉默', detail: '原作：敵人無法使用法術。遊戲設定：目標同附近怪 4 秒唔可以攻擊（首領 2 秒），仍然識行', range: 288, cooldown: 18, pick: 'strong'},
  ORDER_PEACE: {name: '休戰符', detail: '遊戲設定：範圍內所有怪 3 秒唔可以攻擊（首領 1.5 秒）', range: 240, cooldown: 20, pick: 'crowd'},
  ORDER_FASTEN: {name: '誘惑', detail: '施法 2 秒後生效；若目標離開範圍或倒下，則無法定身。原作：敵人無法動彈，自己亦不能行動，被定住嘅敵人無敵。遊戲設定：優先定首領 3 秒，普通怪 5 秒', range: 300, cooldown: 30, pick: 'strong'},
  ORDER_DAMAGE_PUBLIC: {name: '生死界', detail: '原作：生死決，同一範圍嘅怪共享體力。遊戲設定：連住目標附近最多 6 隻怪 8 秒，打其中一隻，其他會一齊受 35% 傷害', range: 256, cooldown: 16, pick: 'crowd'},
  ORDER_TEMPTATION_MEESIL: {name: '魅惑', detail: '原作：操縱怪物，同一時間只可以操縱 1 隻，無法控制首領。遊戲設定：被操縱嘅怪會一直幫手打到死為止，體力加埋美室體力，攻擊跟美室；佢死咗 20 秒後可以再魅惑過', range: 260, cooldown: 20, pick: 'charm'},
  ORDER_SOUL_CHANGE: {name: '憑依術', detail: '原作：一定機率控制敵人。遊戲設定：50% 機率控制一隻普通怪 10 秒，之後消失', range: 240, cooldown: 15, pick: 'charm'},
  ORDER_TELEPORT: {name: '影子移動', detail: '原作：瞬間移動後回復智力 × 7 嘅體力，最多 30,000。本作：體力低過 50% 同附近有敵人時，自動閃返主角身邊。', range: 150, cooldown: 22, pick: 'hurt', hurtAt: .5}
})

// 第七批：凶獸、明王路線
Object.assign(troopAbilities, {
  ORDER_MONSTER_TAU: {name: '衝擊波', detail: '原作：牛魔王衝擊波，旁邊範圍 3 濺射。遊戲設定：傷害 = 普攻 2.2 倍', range: 240, cooldown: 8},
  ORDER_MONSTER_SEOLRYEONG: {name: '凍氣波', detail: '原作：雪姬凍氣，範圍 3。遊戲設定：30% 凍住普通怪 1.5 秒', range: 224, cooldown: 8},
  ORDER_MONSTER_DOKJO: {name: '毒霧', detail: '原作：毒霧維持 6 秒，每秒傷害範圍內嘅怪', range: 224, cooldown: 10},
  ORDER_DOCHEOL_DESTRUCTION: {name: '饕餮的破壞', detail: '原作：將自身力量轉移俾隊友。遊戲設定：最強隊友攻擊 +20%，12 秒', range: 288, cooldown: 16, pick: 'allyBoost'},
  ORDER_GUNGGI_GUILE: {name: '窮奇的狡猾', detail: '原作：將自身智力轉移俾隊友。遊戲設定：最強隊友技能傷害 +25%，12 秒', range: 288, cooldown: 16, pick: 'allyFocus'},
  ORDER_GHOSTLANGE: {name: '鬼槍', detail: '原作：一次 3 支槍矛連續放 4 次，怪物集中時傷害更大；不可對空', range: 320, cooldown: 8},
  ORDER_FEATHERSRAIN_SKILL: {name: '天羽時', detail: '原作：羽毛喺範圍 4 內旋轉，每 0.5 秒打一次，維持 10 秒，對空對地都打', range: 288, cooldown: 12, anyTarget: true},
  ORDER_FREEZE_RAIN: {name: '冰羽', detail: '原作：對空對地，1.2 秒內打 3 次，6% 冰結', range: 320, cooldown: 9, anyTarget: true},
  ORDER_ICE_SPEAR: {name: '冰之槍', detail: '原作：冰槍落下，範圍 3，2.2 秒內每 0.4 秒打一次', range: 288, cooldown: 8},
  ORDER_RECALL_HWASIN: {name: '召喚火神', detail: '原作：召喚火焰饕餮，用火焰鈎近身攻擊，有機會挑撥。遊戲設定：體力 = 施術者 1.5 倍，維持 15 秒', range: 320, cooldown: 18, pick: 'spot'},
  ORDER_DARKKING_GOD_OF_FIRE_RECALL: {name: '火神', detail: '太初之火神挑釁地面怪，受擊會儲火球。儲滿三粒引爆，空中怪受到一半傷害。維持 18 秒。', range: 320, cooldown: 18, pick: 'spot'},
  ORDER_GS_HANGSAM_HWAMUSIN_RECALL: {name: '火武神降臨', detail: '火武神代主人承受 50% 傷害，自動放炎狼攻擊地面同飛行敵人，維持 20 秒。', range: 320, cooldown: 20, pick: 'spot'},
  ORDER_DARKKING_PROTECT: {name: '保佑', detail: '原作：範圍 3 暴雪，5% 冰結。遊戲設定：8 秒內自己受傷減半，暴雪每秒打身邊嘅怪', range: 140, cooldown: 14, pick: 'self'},
  ORDER_DARKKING_PROVOCATION: {name: '挑撥', detail: '原作：範圍 4 內嘅怪 10 秒只打自己', range: 4*32, cooldown: 12, taunt: {radius: 4*32, duration: 10}},
  ORDER_GS_YACHA_PROVOCATION: {name: '挑撥', detail: '原作：10 秒內附近嘅怪（地面同空中）只打自己', range: 4*32, cooldown: 12, taunt: {radius: 4*32, duration: 10, airborne: true}},
  ORDER_GS_YACHA_TRANSFER: {name: '電步', detail: '原作：閃去敵陣後挑撥同淨化自己；範圍 3 雷擊，20% 冰結 1 秒。本作自動施放，冷卻 10 秒。', range: 320, cooldown: 10, pick: 'crowd'}
})
Object.assign(passiveSkills, {
  ORDER_MAGIC_ICE_ARROW: '冰箭 · 本作每 6 秒將下一下對地普攻轉為冰箭法傷；對空保留普通物理箭。',
  ORDER_DARKNESSDOG: '一擊必殺 · 本作每 7 秒強化下一下對地普攻，傷害依攻擊力、力量同等級。',
  ORDER_GS_DAEWHUI_PATIENCE: '堅毅 · 優先支援廣目天王，否則支援體力最高嘅隊友；需投資堅毅特性先有轉移比例',
  ORDER_DARKKING_PATIENCE: '明王的毅力 · 轉移自身 5% 體力，優先四天王，否則體力最高嘅傭兵',
  ORDER_DARKKING_HASTE: '明王的迅速 · 自動轉移敏捷俾敏捷最高嘅隊友',
  ORDER_DARK_DEBUFF: '噩夢 · 遊戲設定：普攻命中令怪 3 秒內受傷 +10%',
  ORDER_DARKKING_DESTROY: '明王的破壞 · 自動轉移部分力量俾力量最高嘅傭兵',
  ORDER_DARKKING_MYSTERY: '明王的神秘 · 自動轉移部分智力俾智力最高嘅傭兵',
  ORDER_GS_HANGSAM_DESTROY: '破壞 · 遊戲設定：普攻 20% 機會喺目標身上爆炸，打周圍嘅怪',
  ORDER_GS_HANGSAM_WEAPON_BUFF: '天結 · 原作：20% 機會發動，維持 4 秒。遊戲設定：普攻 20% 機會令自己攻擊 +20%（4 秒）',
  ORDER_GS_YACHA_MYSTERY: '神祕 · 遊戲設定：受攻擊時 15% 機會完全閃避'
})

// 遊戲設定：靠捱打同反擊嘅坦克型近戰傭兵加「挑撥」（原作只有黑熊、金剛夜叉明王等有，遊戲未有呢啲兵種）
// 刀手系（刀手→高級刀手→權慄→宣武功臣→覺醒宣武功臣）、斧頭巨漢系、忍耐系、哈奴曼、覺醒梵天丸（回旋斬受擊反擊）、那羅延天、巨山
const tankUnits = new Set(['U86', 'U115', 'U87', 'T1', 'V1', 'U55', 'U64', 'U70', 'T36', 'T92', 'T45', 'T96', 'T57', 'T26', 'T78', 'E33', 'M30'])

// CharInfo、Battlemenu、SkillInfo；220–350 px 同冷卻為萬里商途節奏；黑鬼受擊爆冰門檻亦係本作平衡。
const awakenedJigukOrder = 'ORDER_GS_JIGUK_YEOMHWA'
const awakenedGwangmokOrder = 'ORDER_GS_GWANGMOK_WINDSPEAR'
const awakenedDamunOrder = 'ORDER_ICE_WATERFALL'
const frostTigerOrder = 'ORDER_RECALL_FROST_TIGER'
const awakenedCelestialAffinity = new Set(['V06','V07','V08','V09'])
const awakenedJungjangOrder = 'ORDER_GS_JUNGJANG_LIGHTNING_STRIKE'
const celestialMoves = {
  [awakenedJungjangOrder]:{name:'天宮雷擊',detail:'兩段範圍雷擊，可打地面同飛行怪；傷害隨敏捷上升。',range:336,cooldown:4.3,radius:96,color:'#dabdff',anyTarget:true},
  [awakenedDamunOrder]:{name:'清冰激流',detail:'四段地面冰擊，傷害隨智力上升；有機會短暫凍住普通怪。',range:368,cooldown:4.8,radius:58,color:'#b6e7ff'},
  [frostTigerOrder]:{name:'召喚瑞虎',detail:'召喚瑞虎助戰；能力隨召喚者成長，普攻有 35% 機會變成寒霜衝擊。每位多聞最多一隻。',range:320,cooldown:15,color:'#c6f4ff'},
  [awakenedGwangmokOrder]:{name:'風極盡滅',detail:'三段風屬性打擊，只打地面。體質越高越強；普攻可打飛行怪。',range:262,cooldown:4.6,radius:112,color:'#a7ffd5'},
  [awakenedJigukOrder]:{name:'焰火無極陣',detail:'兩段地面火屬性法術；每次施法使灼傷加一層並更新 5 秒，最多十層。施法後 5 秒力量 +20%；普攻可打飛行怪。',range:352,cooldown:3.4,radius:96,color:'#ff7848'},
  // The field radius / recovery are Open Road tuning. The source skills use Vital and hit ground units.
  ORDER_WINDKICK: {name:'神風腳',detail:'以白虎企位為中心，三段近身打擊。只打地面，傷害隨體質上升。',range:100,cooldown:6,radius:104,hits:3,interval:.6,color:'#cbe9de',wind:'kick'},
  ORDER_BREATH_OF_WIND_DRAGON: {name:'風龍扇',detail:'向敵陣放出三段大範圍風擊。只打地面，傷害隨體質上升。',range:246,cooldown:6.5,radius:155,hits:3,interval:.6,color:'#b1f4cd',wind:'breath'},
  ORDER_WRATH: {name:'天譴神罰',detail:'召雷打地面同飛行怪；四段落雷，範圍較集中。',range:320,cooldown:7,radius:68,hits:4,interval:.5,color:'#9bf0b7',anyTarget:true,lightning:true},
  ORDER_NOERYONG: {name:'雷龍擊',detail:'三段範圍雷擊，同時打地面同飛行怪。',range:336,cooldown:6,radius:128,hits:3,interval:.7,color:'#c9b8ff',anyTarget:true,lightning:true},
  ORDER_PHOENIXMETEOR: {name:'流星雨',detail:'地面範圍落下 3 段流星，有機會震暈普通怪。', range:320,cooldown:8,radius:160,hits:3,interval:.6,color:'#ffac5e',stunPercent:15},
  ORDER_WHIRLPOOL: {name:'漩渦',detail:'地面範圍持續造成傷害；維持約 4 秒。', range:320,cooldown:9,radius:128,hits:7,interval:.6,color:'#efd27a'},
  ORDER_ICEABSORPTION: {name:'寒冰吸收',detail:'近身冰擊，可打地面同飛行怪，吸收實際傷害嘅 30% 回血。', range:105,cooldown:5,radius:84,hits:1,interval:0,color:'#4fbff0',anyTarget:true,drain:.3},
  ORDER_AVALANCHE: {name:'雪崩',detail:'地面範圍連續落冰，命中普通怪有 15% 機會短暈。', range:350,cooldown:6,radius:102,hits:2,interval:1,color:'#a1e1ff',stunPercent:15},
  ORDER_RECALL_HEUKGWI: {name:'召喚黑鬼',detail:'黑鬼挑撥地面怪；失去相當於一半體力上限嘅累計血量時，喺身邊爆冰。每位多聞最多一隻。',range:260,cooldown:14,color:'#9ebdf5'},
  ORDER_YEOMRYONG: {name:'炎龍殺陣',detail:'地面範圍連續 5 段火焰法術傷害；命中附加 7 秒灼傷，重複命中更新時間，唔疊加。', range:352,cooldown:8,radius:160,hits:5,interval:1,color:'#ff6b43'}
}
Object.assign(troopAbilities,celestialMoves)
passiveSkills.ORDER_LIGHTNING_ARROW = '閃電箭 · 普攻改用雷屬性法術箭；普通怪有 15% 機會感電減速 3 秒。'
function abilitiesFor(id, nativeTraits = nativeTraitEffects(profile,id), level = unitLevel(profile,id)) {
  const orders = [...growth.units[id].skills, ...(tankUnits.has(id) ? ['ORDER_TAUNT_TANK'] : []),
    ...(growth.units[id].skills.some(order => /PROVOCATION/.test(order) && !troopAbilities[order]) ? ['ORDER_PROVOCATION'] : [])]
  return [...new Set(orders)].filter(order => troopAbilities[order])
    .map(order => {
      const ability = troopAbilities[order]
      // Original skill identifier; healing quantities and priority are scaled for OpenRoad.
      if (id==='T87' && order==='ORDER_DARKKING_PROTECT') return {...ability,order,name:'明王的庇護',
        detail:'自保與寒氣同行 8 秒（本作）；寒氣傷害隨攻擊力同智力，命中地面普通怪有 5% 機會冰結。庇護特性加強寒氣同減傷。'}
      if (id==='T65' && order==='ORDER_FREEZE_RAIN') return {...ability,order,
        detail:'1.2 秒內三段，打地面同飛行敵人；傷害隨攻擊力、智力同等級上升。6% 機會凍住普通怪（本作 2 秒）；貫穿只加對空傷害。'}
      if (id==='D57' && order==='ORDER_FEATHERSRAIN_SKILL') return {...ability,order,
        detail:'打地面同飛行敵人；每 0.5 秒一段，持續 10 秒。傷害隨攻擊力、智力同等級上升；空中炮彈只加對空傷害。'}
      if (id==='H46' && order==='ORDER_ICE_SPEAR') return {...ability,order,
        detail:'原作傭兵版本：對地，範圍 3，維持 1 秒，每 0.4 秒判定。傷害按攻擊力、敏捷同等級；普攻仍可對空。'}
      if (id==='T64' && order==='ORDER_RECALL_HWASIN') return {...ability,order,
        detail:'召喚一隻火焰饕餮 15 秒，可以挑撥同施放火旋風；強化特性提高召喚獸力量同體力。'}
      // SkillInfo's Fire Wall ranks use 10 then 13 at level 100; preserve the existing skill-range mapping.
      if (id==='E44' && order==='ORDER_MONSTER_NAHANDONGIN') return {...ability,order,range:(level>=100?13:10)*16}
      if (id==='E40' && order==='ORDER_MONSTER_TAU') return {...ability,order,
        detail:'只打地面。命中點與外圍分開判定，外圍傷害係中心兩倍；同一敵人只受一段。'}
      if (id==='D56' && order==='ORDER_GHOSTLANGE' && nativeTraits.AT_IMPACT) return {...ability,order,
        range:growth.skillRanges[order] > 0 ? growth.skillRanges[order] * 16 : ability.range,
        detail:ability.detail + '；衝突特性：每次命中有 '+nativeTraits.AT_IMPACT+'% 機會令普通怪短暈。'}
      if (id==='E39' && order==='ORDER_HEAL') return {...ability,order,range:148,
        detail:'自動治療範圍內體力比例最低、而且低於八成嘅存活隊友。智力愈高回復愈多。'}
      const range = celestialMoves[order] ? 0 : growth.skillRanges[order]
      // Self skills need a proximity trigger for automatic casting even if the original range is zero.
      if (order === 'ORDER_GS_GUNDARI_THOUSAND_FLASH' && nativeTraits.AT_GS_GUNDARI_THOUSAND_FLASH_REMOVE_RANGE) return {...ability,range:ability.range*2,order}
      if (order === awakenedJungjangOrder) return {...ability,range:ability.range+(nativeTraits.AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RANGE??0)*16,order}
      if (order === awakenedDamunOrder) {
        const focus = nativeTraits.AT_AWAKE_DAMUN_WHOLEHEARTEDLY_RANGE > 0 ? 16 : 0
        return {...ability,range:ability.range+focus,radius:ability.radius+focus+(nativeTraits.AT_AWAKE_DAMUN_REST_AREA??0)*16,order}
      }
      if (order === 'ORDER_PROTECTIVE_MEMBRANE') return {...ability, order}
      const gwangmokFinal = order === awakenedGwangmokOrder && nativeTraits.AT_GS_GWANGMOK_DAMAGED_DOWN_UP > 0
      const extra = order === awakenedJigukOrder ? (nativeTraits.AT_GS_JIGUK_DISTANCE_UP ?? 0) * 16 : gwangmokFinal ? 16 : 0
      if (gwangmokFinal) return {...ability,range:ability.range+extra,radius:ability.radius+16,order}
      return {...ability, range: (range > 0 ? range * 16 : ability.range) + extra, order}
    })
    .sort((a, b) => Number(Boolean(b.heal || b.supply || b.airOnly || /heal|shield|hurt/.test(b.pick))) -
      Number(Boolean(a.heal || a.supply || a.airOnly || /heal|shield|hurt/.test(a.pick))))
}

// 原作技能／特性圖示（巨商全能百科整理，私人雲端載入）
const iconSheets = {}
function iconCanvas(kind, index, size = 40) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.className = 'skill-icon'
  canvas.setAttribute('aria-hidden', 'true')
  const data = window.UI_ICONS
  if (!data || index == null) return canvas
  const sheet = iconSheets[kind] ??= (() => {
    const image = new Image()
    const loading = artUrl(kind === 'trait' ? data.traitSrc : data.skillSrc)
      .then(url => { image.src = url; return image.decode() }).then(() => image)
    return loading
  })()
  sheet.then(image => {
    const surface = canvas.getContext('2d')
    surface.imageSmoothingEnabled = false
    const cell = data.cell
    surface.drawImage(image, index % data.columns * cell, Math.floor(index / data.columns) * cell, cell, cell, 0, 0, size, size)
  }).catch(() => {})
  return canvas
}

function skillIconIndex(order) {
  return window.UI_ICONS?.skills?.[order]
}

// 喺對話框下面列出技能（有圖示）
function showSkillList(id, abilities, recovery) {
  const list = get('panelExtra')
  const rows = unitSkillRows(id, abilities, recovery)
  const element = unitElement(id)
  if (element) rows.unshift({element, text: '屬性 · ' + element})
  list.replaceChildren(...rows.map(row => {
    const item = document.createElement('li')
    if (row.element) {
      const badge = document.createElement('b')
      badge.className = 'element-badge element-' + row.element
      badge.textContent = row.element
      item.append(badge)
    } else if (celestialMoves[row.order] || row.order === 'ORDER_LIGHTNING_ARROW') {
      const {name,color}=celestialMoves[row.order] ?? {name:'雷',color:'#c9b8ff'}
      const badge=document.createElement('b')
      badge.className='element-badge'
      badge.style.setProperty('color',color)
      badge.textContent=name[0]
      badge.setAttribute('aria-hidden','true')
      item.append(badge)
    } else item.append(iconCanvas('skill', skillIconIndex(row.order)))
    const text = document.createElement('span')
    text.textContent = row.text
    item.append(text)
    return item
  }))
  list.hidden = !rows.length
}

function unitSkillRows(id, abilities = abilitiesFor(id), recovery) {
  const rows = abilities.map(ability => ({order: ability.order, name: ability.name, text: ability.name +
    (recovery ? ' · 冷卻 ' + (ability.cooldown * recovery).toFixed(1) + ' 秒' : '') + ' · ' + ability.detail}))
  for (const order of growth.units[id].skills) {
    if (passiveSkills[order]) rows.push({order, text: passiveSkills[order]})
  }
  return rows
}

function pendingSkillLines(id) {
  const pending = growth.units[id].skills.filter(order => !passiveSkills[order] && !troopAbilities[order])
    .map(order => growth.skillNames[order])
  const named = pending.filter(Boolean)
  return pending.length ? ['待接入原作技能 · ' + (named.length ? named.join('、') : pending.length + ' 招') +
    (named.length && named.length < pending.length ? ' 等共 ' + pending.length + ' 招' : '')] : []
}

function unitSkillDetails(id, abilities = abilitiesFor(id), recovery) {
  const lines = unitSkillRows(id, abilities, recovery).map(row => row.text)
  const pending = []
  for (const order of growth.units[id].skills) {
    if (!passiveSkills[order] && !troopAbilities[order]) pending.push(growth.skillNames[order])
  }
  const element = unitElement(id)
  if (element) lines.push('屬性 · ' + element)
  const named = pending.filter(Boolean)
  if (pending.length) lines.push('待接入原作技能 · ' + (named.length ? named.join('、') : pending.length + ' 招') +
    (named.length && named.length < pending.length ? ' 等共 ' + pending.length + ' 招' : ''))
  return lines
}
const mallExchange = [{id: '3506', price: 180}]
const chapters = [
  {
    name: '山口驛站', title: '山口嘅失蹤報信人',
    story: '驛站守夜人冇返嚟。曹鐵西沿住山道搵佢，卻見到驛站嘅旗號落咗喺山賊手上。',
    terrain: '開闊草地適合拉開距離。東面有一處火場，帶申砬可以撲熄。',
    ending: '你喺山賊身上搵到守夜人嘅燈牌。燈牌背面寫住一個地方：青石河渡。',
    wait: 65, goal: 18, markers: [], mobs: ['raccoon', 'bandit'], spawn: [-180, 0],
    rocks: [[155, -116, 61], [-310, -172, 51], [338, 174, 68], [-153, 292, 50]],
    fires: [[22, 40, 47]]
  },
  {
    name: '青石河渡', title: '河兩岸嘅信號',
    story: '渡口兩岸嘅烽火都熄咗。你要點返兩盞燈，等被困嘅守夜人知道河邊仲有人接應。',
    terrain: '河道只可以經上、下兩條石橋通過。追兵亦會經橋過河。',
    ending: '河霧散開，守夜人終於現身。佢指住山上嘅舊瞭望台，話幕後首領就藏喺嗰度。',
    wait: 75, goal: 0, markers: [[-376, -126], [350, 105]], mobs: ['bandit', 'raccoon'], spawn: [-332, 72],
    rocks: [[-510, 240, 55], [342, -278, 55], [570, 205, 62]], river: true
  },
  {
    name: '霧林遺址', title: '霧後嘅伏兵',
    story: '守夜人畀你指出兩座舊哨塔。先查清哨塔嘅位置，再逼山賊首領現身。',
    terrain: '泥地會拖慢主角同怪物，石堆之間留有乾路。穿過泥地前先睇清退路。',
    ending: '伏兵散去，守夜人安全返抵驛站。佢帶返嘅關防簿記低，山賊最後一隊守軍仲封住白石關。',
    wait: 90, goal: 0, markers: [[-487, 242], [394, -196]], mobs: ['boar', 'bandit'], spawn: [-155, 5],
    rocks: [[-185, -120, 61], [20, 170, 70], [285, -190, 62], [-400, -255, 53], [324, 264, 71]],
    mud: [[-590, -305, -208, 124], [74, -84, 450, 320]]
  },
  {
    name: '白石關', title: '白石關破陣',
    story: '關防簿指向兩道隘口。拆散兩名守關精英，再打低督守，驛站條山路先會重新開通。',
    terrain: '斷崖只可經兩道狹窄隘口通過。督守衝鋒前地上會出紅線，避開之後有空檔反擊。',
    ending: '督守落敗，兩道關門重開。驛站派人沿白石關送出通行消息。',
    wait: 95, goal: 0, markers: [], mobs: ['bandit', 'boar'], spawn: [0, 238],
    rocks: [[-105, 91, 60], [125, 159, 68], [28, -296, 61], [-435, -241, 54], [435, -255, 67]],
    wall: {y: -70, half: 44, gates: [-268, 268], gateHalf: 70},
    sentries: [[-270, -201], [271, -201]]
  }
]

// 萬里商途精簡版一轉試煉：沿用山口戰場，唔當係原作武道場完整流程。
// 萬里商途舊篇故事：地圖同故事係新設計，海賊代碼沿用原作圖鑑。
const coastStory = [
  {name: '鹽風河口', title: '斷纜嘅運鹽船', contact: 0, wait: 12, goal: 0,
    story: '白石關重開，等候過關嘅運鹽船卻冇到。韓逸請你沿鹽風河口查兩處斷纜，搵出失蹤船隊嘅方向。',
    terrain: '河道只有南、北兩道橋。行近兩處金色標記調查，再擊退追兵船長。',
    ending: '斷纜有刀痕。你喺礁石旁搵到半張潮汐圖，另一半應該喺潮退先露出嘅礁灣。',
    objective: '查斷纜', markers: [[-315,-120],[267,133]], monsters: ['M57','M63'],
    bossCode: 'N43', bossName: '河口追兵船長', bossAt: [382,-69], bossHealth: 410, bossDamage: 12,
    spawn: [-347,172], river: true, rocks: [[-426,-195,60],[-193,54,55],[182,-105,57],[413,134,68]],
    reward: {silver:1400, hero:12000, credit:2400, troop:12000}},
  {name: '折帆礁灣', title: '潮退之前', contact: 3, wait: 20, goal: 12,
    story: '守衛按潮汐圖找到海賊泊船位。沿礁灣找出兩處囚船記號，清走埋伏，再攔住海賊船長，替運鹽船打通出海口。',
    terrain: '濕礁會減速。紅圈係船長掃擊範圍，見紅圈就退，等佢收招先返去攻擊。',
    ending: '被困船員重回碼頭。兩張潮汐圖拼好，商路終於由白石關接通海灣。',
    objective: '找囚船記號', markers: [[-360,-91],[281,-188]], monsters: ['M63','M57'],
    bossCode: 'N43', bossName: '海賊船長', bossAt: [5,-294], bossHealth: 770, bossDamage: 14,
    spawn: [41,247], palette: ['seaCaveFloor','seaCaveRough'],
    mud: [[-150,-221,147,101], [220,103,550,220]],
    rocks: [[-292,166,78],[315,198,63],[-179,-247,69],[180,-88,55],[421,-64,81]],
    reward: {silver:2500, hero:20000, credit:4800, troop:20000}},
  {name: '潮閘鹽倉', title: '最後一程鹽車', contact: 0, wait: 0, goal: 12,
    story: '船員返到碼頭，先發現裝鹽嘅倉印被偷咗。韓逸留低一架未送到嘅鹽車：護送佢穿過潮閘，守倉嘅倭寇先會現身。',
    terrain: '留喺鹽車綠圈內佢先會行。敵人靠近會攔車兼破壞車身，清走佢哋先繼續。鹽車入倉後安全，小心頭目嘅紅線衝鋒。',
    ending: '倉印交返畀船員，鹽車平安入倉。今次由山口送到海岸嘅貨，終於可以重新出發。',
    objective: '護送鹽車', markers: [], monsters: ['M57','M63','M26'],
    escort: [[-420,239],[-235,219],[-57,124],[126,26],[212,-65],[237,-155],[374,-211]],
    bossCode: 'N42', bossName: '攔路・倭寇頭目', bossAt: [490,-240], bossHealth: 1300, bossDamage: 19,
    spawn: [-455,261], palette: ['valleyRough','caveRough'],
    wall: {y: -65, half: 38, gates: [-330, 212], gateHalf: 66},
    rocks: [[-350,128,57],[-42,10,55],[70,197,55],[335,39,62],[81,-220,63],[458,-134,45]],
    reward: {silver:3400, hero:40000, credit:7200, troop:40000, item:'654'}}
]

// Append only: old saves with coast.step === 3 have already received the salt-cart reward.
const coastMouth = coastStory[0]
coastStory.push({
  name: coastMouth.name, title: '守住第一盞航燈', contact: 0, wait: 18, goal: 16,
  story: '鹽倉重開，第一班商船今晚返航。韓逸收到船員報信：河口兩岸嘅航燈被海賊換咗記號。返去查清兩盞燈、清走守喺橋邊嘅伏兵，唔好畀船隊再入錯水道。',
  terrain: '沿用之前河口嘅南北兩道橋；今次標記喺西岸南面同東岸北面。鐵砲倭寇會喺遠處開火，過橋前先清附近追兵，唔好困喺橋中間。',
  ending: '兩岸重新亮起正確嘅航燈。第一班商船平安過河，韓逸代船員送上封印書，俾你日後收服新戰友。',
  objective: '查驗航燈', markers: [[-273,202],[277,-175]], monsters: ['M27','M63','M57'],
  bossCode: 'N43', bossName: '假燈伏兵・海賊頭目', bossAt: [382,-69], bossHealth: 1470, bossDamage: 18,
  spawn: [-360,100], river: coastMouth.river, rocks: coastMouth.rocks,
  reward: {silver:3600, hero:42000, credit:7500, troop:42000, item:'3506'}
})

// Chapter 9 appends to the existing coast save index; it cannot replay chapter 8's reward.
const coastReef = coastStory[1]
coastStory.push({
  name: coastReef.name, title: '追查假航燈嘅貨單', contact: 3, wait: 22, goal: 18,
  story: '船員話假航燈唔係臨時掛上去：有人知道邊艘商船幾時過河。守衛喺折帆礁灣發現被撕開嘅三份貨單，趁潮水未漲，分頭收返三處證據。呢一章係萬里商途原創劇情。',
  terrain: '沿用折帆礁灣嘅濕礁同石路。三份貨單分別喺西岸、東灣同北面；踩入濕礁會減速，鐵砲倭寇仍可喺遠處開火。',
  ending: '三份貨單寫住同一艘商船，時間卻各有出入。守衛扣起證據，鹽船改用唔公開嘅新航期；今次唔使再靠賊人留下嘅航燈。',
  objective: '收回貨單', markers: [[-381,55],[307,-145],[63,-285]], monsters: ['M26','M27','M63'],
  bossCode: 'N42', bossName: '滅證・倭寇頭目', bossAt: [4,-208], bossHealth: 1650, bossDamage: 20,
  spawn: coastReef.spawn, palette: coastReef.palette, mud: coastReef.mud, rocks: coastReef.rocks,
  reward: {silver:4000, hero:46000, credit:8000, troop:46000}
})

// Chapter 10 keeps old story save indexes. MapIndex 5 (DaeGuan1) and
// MonsterBook M01/M02/M08 are source-verified; the combat geometry and story are adapted.
const daeguanStoryField = expeditionFields.find(field => field.map === 5 && !field.zone)
coastStory.push({
  arc: '大觀嶺商道', map: daeguanStoryField.map, name: fieldName(daeguanStoryField), sourceMap:true,
  title: '大觀嶺失蹤嘅商隊', contact: 0, wait: 24, goal: 20,
  story: '貨單上有個熟悉嘅商號，韓逸認出係經大觀嶺運貨嘅商隊。車隊冇按時返村，入山搵返兩處遺落嘅路牌，再清理擋住商道嘅敵人。呢一章係萬里商途原創劇情。',
  terrain: '地名、預覽小地圖同怪物沿用原作大觀嶺山谷；戰鬥地形係改編，唔係原作地圖復刻。路牌喺西面山路同東北面；避開谷中央嘅泥地。',
  ending: '你清開山路之後，商隊終於由岩石後面安全撤走。韓逸收到消息：有商隊成員喺另一條山路見過偷走貨物嘅人。',
  objective: '查明路牌', markers: [[-270,-105],[270,-187]], monsters: daeguanStoryField.monsters,
  bossCode:'M01', bossName:'攔路・山谷猛虎', bossAt:[48,-250], bossHealth:1800, bossDamage:22,
  spawn:daeguanStoryField.spawn, palette:daeguanStoryField.palette, mud:daeguanStoryField.mud, rocks:daeguanStoryField.rocks,
  reward:{silver:4400, hero:50000, credit:8500, troop:50000}
})

// MapIndex 7 DaeGuan3: existing creek field and original cover; no new geography claim.
const creekStoryField = expeditionFields.find(field => field.map === 7 && !field.zone)
coastStory.push({
  arc: '大觀嶺商道', map: creekStoryField.map, name: fieldName(creekStoryField), sourceMap:true,
  title: '溪谷斷橋嘅失貨', contact: 0, wait: 26, goal: 22,
  story: '獲救嘅商隊話，山賊沿溪谷拎走三箱貨，仲喺沿路留下唔同嘅記號。順溪搵返三處貨箱記號，查到山賊落腳點再截住頭目。呢一章係萬里商途原創劇情。',
  terrain: '預覽同地名沿用原作大觀嶺溪谷；戰鬥地形係改編。由西南入谷，三處記號喺西岸、中游北面同東岸；盡量繞開谷底泥地。',
  ending: '三處記號證明箱貨屬於同一支商隊。韓逸交還貨箱，叫商隊等木橋修好先重新出發。',
  objective: '查明貨箱記號', markers: [[-307,-32],[0,-130],[315,-43]], monsters: creekStoryField.monsters,
  bossCode:'M08', bossName:'藏貨・鐵鎚寨頭', bossAt:[42,-235], bossHealth:1980, bossDamage:24,
  spawn:creekStoryField.spawn, palette:creekStoryField.palette, mud:creekStoryField.mud, rocks:creekStoryField.rocks,
  reward:{silver:4800, hero:54000, credit:9000, troop:54000}
})

// MapIndex6 DaeGuan2: original valley-to-ridge connection; this story field remains adapted.
const ridgeStoryField = expeditionFields.find(field => field.map === 6 && !field.zone)
coastStory.push({
  arc: '大觀嶺商道', map: ridgeStoryField.map, name: fieldName(ridgeStoryField), sourceMap:true,
  title: '稜線重掛引路旗', contact: 0, wait: 23, goal: 24,
  story: '溪谷條木橋未修好，韓逸叫商隊經山谷轉上稜線。先喺西坡同東坡掛返兩面引路旗，再清出路面，等商隊唔使摸黑翻山。呢一章係萬里商途原創劇情。',
  terrain: '預覽同地名沿用原作大觀嶺稜線；戰鬥地形係改編。由西面入山，避開凸石，旗位分別喺西北同東北。',
  ending: '兩面旗掛返好，商隊沿稜線安全過山。韓逸叫你留意下個商站嘅聯絡人，舊路同巡獵都照常開放。',
  objective: '重掛引路旗', markers: [[-295,-88],[170,-152]], monsters: ridgeStoryField.monsters,
  bossCode:'M33', bossName:'攔路・稜線白虎', bossAt:[12,-241], bossHealth:2120, bossDamage:24,
  spawn:ridgeStoryField.spawn, palette:ridgeStoryField.palette, mud:ridgeStoryField.mud, rocks:ridgeStoryField.rocks,
  reward:{silver:5200, hero:58000, credit:9500, troop:58000}
})

// Fictional handoff at two existing camp NPCs; no battle, new map or combat reward.
const ridgeLetterMission = {
  arc:'大觀嶺商道', name:'新手軍營', title:'送抵稜線路信', contact:0, delivery:true, markers:[], monsters:[],
  story:'韓逸將商隊安全過山嘅消息封好，請你交畀商人・元泰。唔使開戰，亦唔使買任何嘢。',
  terrain:'喺新手軍營搵元泰交路信，攞到收條後返去向韓逸覆命。呢段係萬里商途原創劇情。',
  ending:'元泰已登記商路重開，收條亦已交畀韓逸。商隊下次唔使再喺稜線等消息。',
  reward:{silver:1600,hero:16000,credit:4000,troop:0}
}
coastStory.push(ridgeLetterMission)
// MapIndex13 hanrasan.map; native M30 from MonsterBook. Story, route and encounter are adaptations.
const hallasanStoryField = expeditionFields.find(field => field.map === 13 && !field.zone)
coastStory.push({
  arc:'南島石路', map:hallasanStoryField.map, name:fieldName(hallasanStoryField), sourceMap:true,
  title:'漢拏山辨石路', contact:2, wait:0, goal:0,
  story:'元泰收到路信之後，托你替南島貨隊探路。商隊手上有兩張互相矛盾嘅石路拓本：去漢拏山對照兩處界石，再擊退守住出口嘅石爺爺。呢一章係萬里商途原創劇情。',
  terrain:'沿用原作漢拏山地名、小地圖同石爺爺；戰鬥地形係改編。兩處界石分別喺西南同東北，核實兩處就會引出首領，唔使刷擊殺數。',
  ending:'你帶返兩處界石嘅拓本，元泰確認貨單上嘅方向寫反咗。商隊可以改行正確嘅石路，唔使再摸黑上山。',
  objective:'核對界石', markers:[[-230,92],[228,-188]], monsters:hallasanStoryField.monsters,
  bossCode:'M30',bossName:'封路・石爺爺',bossAt:[20,-260],bossHealth:2260,bossDamage:26,
  spawn:hallasanStoryField.spawn,palette:hallasanStoryField.palette,mud:hallasanStoryField.mud,rocks:hallasanStoryField.rocks,
  reward:{silver:4200,hero:60000,credit:9800,troop:60000,item:'148'}
})

// MapIndex 19 Walkibong0 / entrance minimap; MonsterBook places M41 here.
// The courier, passable waypoints and escort encounter are OpenRoad adaptations.
const wolgibongStoryField = expeditionFields.find(field => field.map === 19 && !field.zone)
coastStory.push({
  arc:'月奇峰北路', map:wolgibongStoryField.map, name:fieldName(wolgibongStoryField), sourceMap:true,
  title:'護送月奇峰糧車', contact:2, wait:0, goal:0,
  story:'漢拏山石路已核實。元泰收到北方商站告急：月奇峰入口有山豬堵路，糧車唔敢上山。貼住糧車清開攔路嘅山豬，護佢去到路站，再擊退追上嚟嘅首領。呢一章係萬里商途原創劇情。',
  terrain:'原作月奇峰地名、小地圖同山豬；戰鬥地形係改編，護送路線亦係。留喺糧車綠圈內，敵人攔車就先清走，冇指定擊殺數。',
  ending:'糧車平安到咗路站，元泰收到回條。訓練同舊日巡獵照常開放。',
  objective:'護送糧車到路站', markers:[], monsters:['M41'],
  escort:[[0,175],[0,45],[72,-59],[70,-147],[30,-231]],
  escortLabel:'糧車', escortArrival:'糧車已到路站',
  bossCode:'M41',bossName:'追糧・月奇峰山豬王',bossAt:[-180,-236],bossHealth:2400,bossDamage:27,
  spawn:wolgibongStoryField.spawn,palette:wolgibongStoryField.palette,rocks:wolgibongStoryField.rocks,
  reward:{silver:4800,hero:62000,credit:10000,troop:62000,item:'647'}
})

// MapIndex 30 DAIDUNM1 and MonsterBook M66; staging and story are adaptations.
const daidunStoryField = expeditionFields.find(field => field.map === 30 && !field.zone)
coastStory.push({
  arc:'大屯山商站', map:daidunStoryField.map, name:fieldName(daidunStoryField), sourceMap:true,
  title:'大屯山雙口清障', contact:2, wait:0, goal:0,
  story:'月奇峰路站收到糧車後，將下一批貨交畀元泰調配。大屯山一樓兩個洞口各有一隻毒蠍守住，先打低呢兩隻，再截住循聲而來嘅蠍王。呢一章係萬里商途原創劇情。',
  terrain:'原作大屯山一樓地名及小地圖、原作毒蠍；戰鬥地形係改編。由南面入洞，兩隻守關精英喺西北同東北，其他怪唔計入目標。',
  ending:'兩個洞口已經清通。元泰叫商隊先派人探路，再搬埋餘下物資入站。',
  objective:'清除兩處洞口毒蠍', markers:[], monsters:['M66'],
  sentries:[[-244,-142],[228,-134]], sentryCode:'M66',
  bossCode:'M66',bossName:'雙口・毒蠍王',bossAt:[32,-255],bossHealth:2610,bossDamage:28,
  spawn:daidunStoryField.spawn,palette:daidunStoryField.palette,rocks:daidunStoryField.rocks,
  reward:{silver:5200,hero:64000,credit:10300,troop:64000,item:'4109'}
})

// MapIndex 31 DAIDUNM2 and MapPortal 78/79 (30 <-> 31). Stations are fictional.
const daidunUpperStoryField = expeditionFields.find(field => field.map === 31 && !field.zone)
coastStory.push({
  arc:'大屯山商站', map:daidunUpperStoryField.map, name:fieldName(daidunUpperStoryField), sourceMap:true,
  title:'大屯山滅火開路', contact:2, wait:0, goal:0,
  story:'兩個洞口重開之後，元泰派人沿大屯山一樓上二樓，發現兩處火場封住貨路。撲熄火場，再擊退守喺深處嘅熔岩怪。呢一章係萬里商途原創劇情。',
  terrain:'原作大屯山二樓地名、小地圖、鬼火同熔岩怪；戰鬥地形係改編。留喺任一水桶標記旁 1.2 秒就會撲熄附近嘅火，滅火術亦有效，唔限陣容。',
  ending:'火場熄晒，元泰安排搬運隊沿清好嘅山路運貨。',
  objective:'撲熄兩處火場', markers:[[-101,0],[105,0]], monsters:daidunUpperStoryField.monsters,
  fires:daidunUpperStoryField.fires, waterHold:1.2,
  bossCode:'M79',bossName:'守焰・熔岩怪',bossAt:[0,-246],bossHealth:2800,bossDamage:29,
  spawn:daidunUpperStoryField.spawn,palette:daidunUpperStoryField.palette,rocks:daidunUpperStoryField.rocks,
  reward:{silver:5600,hero:66000,credit:10600,troop:66000,item:'1007'}
})

// MapIndex 123; MapPortal 374/375 connects the hideout to Daidun 31. Trail is fictional.
const daidunHideoutStoryField = expeditionFields.find(field => field.map === 123 && !field.zone)
coastStory.push({
  arc:'大屯山商站', map:daidunHideoutStoryField.map, name:fieldName(daidunHideoutStoryField), sourceMap:true,
  title:'循暗號入藏身處', contact:2, wait:0, goal:0,
  story:'撲熄二樓火場後，元泰收到走失探路人留低嘅暗號。沿原作地名大屯山藏身處嘅貨路，照 1、2、3 次序搵齊三段暗號，再擊退截路嘅首領。呢一章係萬里商途原創劇情。',
  terrain:'沿用原作小地圖同怪物；戰鬥地形係改編。由南面出發，先搵南面暗號，再去中央，最後去東北。唔使刷擊殺數，亦唔影響自由巡獵入場條件。',
  ending:'三段暗號拼埋，元泰搵返走失嘅探路人。商隊改道，唔再喺藏身處紮營。',
  objective:'按序查暗號', markers:[[-122,104],[-12,40],[164,-135]], orderedMarks:true, monsters:daidunHideoutStoryField.monsters,
  bossCode:'D52',bossName:'截路・藏身處首領',bossAt:[30,-238],bossHealth:3050,bossDamage:30,
  spawn:daidunHideoutStoryField.spawn,palette:daidunHideoutStoryField.palette,rocks:daidunHideoutStoryField.rocks,fires:daidunHideoutStoryField.fires,
  reward:{silver:6000,hero:68000,credit:11000,troop:68000,item:'70'}
})

// MapIndex 32 CastleOfGhost; MonsterBook verifies M69/M68. Cargo and route are fictional.
const ghostCastleStoryField = expeditionFields.find(field => field.map === 32 && !field.zone)
coastStory.push({
  arc:'鬼曲城失貨', map:ghostCastleStoryField.map, name:fieldName(ghostCastleStoryField), sourceMap:true,
  title:'截回鬼曲城貨袋', contact:2, wait:0, goal:0,
  story:'探路人返嚟之後，元泰發現原本要運往鬼曲城嘅貨袋俾天狗搶走。截住沿城內巡走嘅運貨天狗，拾返跌出嚟嘅貨袋，帶到南面交收點再擊退攔路首領。呢一章係萬里商途原創劇情。',
  terrain:'鬼曲城地名同小地圖沿用原作；天狗同妖術師取材自 Map 32 嘅舊資料，戰鬥地形係改編。追住有「貨袋」記號嘅天狗，擊倒後走近貨袋拾取，再返南面。唔需要刷其他擊殺。',
  ending:'貨袋已送到交收點，元泰點清物資後交還商隊。',
  objective:'截回貨袋並帶到南面', markers:[], monsters:ghostCastleStoryField.monsters,
  cargo:{code:'M68', route:[[-88,120],[50,95],[92,-30],[-65,-70]], exit:[0,180]},
  bossCode:'M69',bossName:'截貨・鬼曲城妖術師',bossAt:[0,-231],bossHealth:3250,bossDamage:31,
  spawn:ghostCastleStoryField.spawn,palette:ghostCastleStoryField.palette,rocks:ghostCastleStoryField.rocks,
  reward:{silver:6400,hero:70000,credit:11300,troop:70000,item:'2204'}
})

// MapPortal 120/121 link Map32 and Map42; M87/M78 are decode-backed. Witness scenario and arena are adaptations.
const ghostCastleUpperStoryField = expeditionFields.find(field => field.map === 42 && !field.zone)
coastStory.push({
  arc:'鬼曲城證詞', map:ghostCastleUpperStoryField.map, name:fieldName(ghostCastleUpperStoryField), sourceMap:true,
  title:'守住鬼曲城交證點', contact:2, wait:0, goal:0,
  story:'元泰喺取回嘅貨袋入面搵到一張調包單。二層嘅點貨人願意作證，但要有人留喺堂口護住佢抄低口供。守住交證點，等證詞封存，再擊退封住出口嘅天草四郎。呢一章係萬里商途原創劇情。',
  terrain:'原作傳送 120／121 連接鬼曲城同鬼曲城二層；沿用二層地名、小地圖，敵人參考 Map 42 圖鑑，戰鬥地形係改編。留喺圈內護住證人記錄；你離開或者有敵人入圈，都會暫停進度，已寫低嘅部分會保留。唔需要刷擊殺數。',
  ending:'口供已封存。元泰會用貨單同證詞追查點解有人調包，商隊唔使再等。',
  objective:'守住交證圈，等證詞封存', markers:[], monsters:ghostCastleUpperStoryField.monsters,
  testimony:{x:0,y:48,radius:72,seconds:12},
  bossCode:'M78',bossName:'封口・天草四郎',bossAt:[0,-215],bossHealth:3480,bossDamage:32,
  spawn:ghostCastleUpperStoryField.spawn,palette:ghostCastleUpperStoryField.palette,rocks:ghostCastleUpperStoryField.rocks,
  reward:{silver:6800,hero:72000,credit:11600,troop:72000,item:'2207'}
})
// MapIndex 170 GUYIRim-Madang; native roster from MonsterBook. The travel between chapters and gate puzzle are fiction.
const gardenStoryField = expeditionFields.find(field => field.map === 170 && !field.zone)
coastStory.push({
  arc:'桂林追查', map:gardenStoryField.map, name:fieldName(gardenStoryField), sourceMap:true,
  title:'辨開桂林庭園三門', contact:2, wait:0, goal:0,
  story:'鬼曲城證詞指向喺桂林庭園接頭嘅買家。元泰收到一張手繪路紙：走水門、葉門、再走山門。逐段行入對應門印，避開假印嘅反震，再捉住守住北門嘅異斯夫之魂。呢一章係萬里商途原創劇情。',
  terrain:'桂林庭園地名、小地圖同怪物參考原作 Map 170；由鬼曲城追到庭園嘅情節、戰場同三門機關屬改編，唔係原作兩地直通。跟畫面提示辨印；揀錯會受一次反震，但留低已解開嘅門。',
  ending:'庭園北門開咗。元泰攞到買家遺低嘅名冊，下一程可以追到真正收貨嘅地方。',
  objective:'辨認水、葉、山三道門印', markers:[], monsters:gardenStoryField.monsters,
  gates:[{y:138,answers:['水','火'],valid:0},{y:14,answers:['石','葉'],valid:1},{y:-90,answers:['山','雲'],valid:0}],
  bossCode:'D194',bossName:'北門・異斯夫之魂',bossAt:[0,-215],bossHealth:3700,bossDamage:33,
  spawn:gardenStoryField.spawn,palette:gardenStoryField.palette,rocks:gardenStoryField.rocks,river:gardenStoryField.river,mud:gardenStoryField.mud,
  reward:{silver:7200,hero:74000,credit:11900,troop:74000,item:'4967'}
})
// MapIndex 47 U1; M134/M135/M136 from decoded MonsterBook. The ledgers, lanterns and shield are OpenRoad fiction.
const underworldStoryField = expeditionFields.find(field => field.map === 47 && !field.zone)
coastStory.push({
  arc:'幽冥界結案', map:underworldStoryField.map, name:fieldName(underworldStoryField), sourceMap:true,
  title:'引亡靈撞破護印', contact:2, wait:0, goal:0,
  story:'桂林名冊顯示，失貨被蓋咗假商印，再送到幽冥界轉手。收貨人嘅護印擋住所有攻擊。點亮左右兩座破印燈，企喺燈後引幽靈巫女入圈；每盞燈只破一道護印。破晒先可以擊敗巫女、收返被扣商印。',
  terrain:'沿用原作幽冥界一層 Map 47 地名、小地圖及圖鑑怪物；名冊、走私案、戰鬥地形同破印玩法係萬里商途原創劇情改編。走入細圈點燈，再退到燈後；普通敵人入圈無效。',
  ending:'元泰用交收證詞、買家名冊同失而復得嘅商印證明有人調包。失貨交返商隊，舊路重新通行。',
  objective:'點燈引巫女破兩道護印', markers:[], monsters:underworldStoryField.monsters,
  wardLanterns:[[-85,54],[85,54]],
  bossCode:'M136',bossName:'假印守主・幽靈巫女',bossAt:[0,-100],bossHealth:3950,bossDamage:34,
  spawn:underworldStoryField.spawn,palette:underworldStoryField.palette,rocks:underworldStoryField.rocks,fires:underworldStoryField.fires,
  reward:{silver:7600,hero:76000,credit:12200,troop:76000,item:'1005'}
})
// MapIndex 95 NorthIceCave; decoded MonsterBook supplies E92/E94/E82. The cold mechanic and relief expedition are fictional.
const iceRescueStoryField = expeditionFields.find(field => field.map === 95 && !field.zone)
coastStory.push({
  arc:'北路雪訊', map:iceRescueStoryField.map, name:fieldName(iceRescueStoryField), sourceMap:true,
  title:'帶暖火救冰窟信使', contact:2, wait:0, goal:0,
  story:'商印案結束後，北路商隊送來第一封急信：兩名信使被寒流困住，散落喺北海冰窟。到暖爐補滿暖火，繞開寒流區，再去攙扶兩名失溫信使。兩人得救後，擊退堵住路口嘅狂魔邪武，帶北路急信回村。',
  terrain:'沿用北海冰窟 Map 95 地名、小地圖同圖鑑怪物；救援、寒流同戰鬥地形係萬里商途原創劇情改編。暖火不足三成救唔到人；入橙圈即補滿。藍圈降溫更快，凍到見底會行慢；救咗嘅人唔會走返轉頭。',
  ending:'兩名信使平安，急信寫住北路驛站失聯。元泰接下消息，準備搵出北路斷供原因。',
  objective:'沿暖爐保住暖火，救兩名信使', markers:[], monsters:iceRescueStoryField.monsters,
  coldRescue:{heaters:[[-160,170],[105,103]], chill:[[-100,-29,59],[76,7,57]],
    people:[[-138,-181,'西面信使'],[112,-130,'東面信使']]},
  bossCode:'E82',bossName:'斷路・狂魔邪武',bossAt:[190,-170],bossHealth:4150,bossDamage:35,
  spawn:iceRescueStoryField.spawn,palette:iceRescueStoryField.palette,rocks:iceRescueStoryField.rocks,
  reward:{silver:8000,hero:78000,credit:12500,troop:78000,item:'3921'}
})
// MapIndex 96 BlueDragonPond; E96/E97/E83 from decoded MonsterBook. Patrol interruption and surge attack are fiction.
const dragonPondStoryField = expeditionFields.find(field => field.map === 96 && !field.zone)
coastStory.push({
  arc:'北路斷供', map:dragonPondStoryField.map, name:fieldName(dragonPondStoryField), sourceMap:true,
  title:'避開青龍潭斷流', contact:2, wait:0, goal:0,
  story:'冰窟信使話，北路驛站原本等緊一班補給，途中轉經青龍潭後就失聯。元泰請你過橋追查。狂魔惡龍會輪流鎖定主角腳下嘅直道同橫道。見到預警，離開紅帶；避開斷流之後，惡龍會短暫露出破綻。擊敗佢就可以取回改過嘅運貨單。',
  terrain:'青龍潭地名、小地圖同怪物參考原作 Map 96；渡河戰場、斷流攻擊同運貨單係萬里商途原創劇情改編。首領縱向預警時左右走，橫向預警時前後走；唔需要刷擊殺數。',
  ending:'運貨單證實有人將北路補給改派，唔係天氣咁簡單。元泰留低副本，等下一程查出落貨地。',
  objective:'側移避開斷流 · 趁破綻打倒狂魔惡龍', markers:[], monsters:dragonPondStoryField.monsters,
  surgeEncounter:true,
  bossCode:'E83',bossName:'斷流・狂魔惡龍',bossAt:[-180,-160],bossHealth:4350,bossDamage:36,
  spawn:dragonPondStoryField.spawn,palette:dragonPondStoryField.palette,rocks:dragonPondStoryField.rocks,river:dragonPondStoryField.river,
  reward:{silver:8400,hero:80000,credit:12800,troop:80000,item:'3922'}
})
// MapIndex 94 WhiteTigerWildwood; E86/E87/E88/E49 from decoded MonsterBook. The drop-off and diversion are fiction.
const whiteTigerStoryField = expeditionFields.find(field => field.map === 94 && !field.zone)
coastStory.push({
  arc:'北路交收', map:whiteTigerStoryField.map, name:fieldName(whiteTigerStoryField), sourceMap:true,
  title:'調開白虎林守簿人', contact:2, wait:0, goal:0,
  story:'青龍潭嘅改單指住白虎林係落貨點。黑色商團飼育師守住一本交收簿，入面應該記低北路補給真正落喺邊個手上。到南面敲響空籠，引開守衛，再趁佢未返到攞簿；硬闖打低守衛都得。攞到簿先引出狂虎。',
  terrain:'白虎林地名、小地圖同怪物參考原作 Map 94；交收案、空籠同戰鬥地形係萬里商途原創劇情改編。行入南面橙圈敲籠，等守衛離開北面綠圈先攞簿；守衛返位後可以再敲。',
  ending:'交收簿寫明貨唔係俾人賣咗，而係被轉去封鎖區作私用。元泰開始查封鎖令係邊個簽發。',
  objective:'敲空籠調開守簿人，或者擊敗佢再取交收簿', markers:[], monsters:whiteTigerStoryField.monsters,
  ledgerDiversion:{ledger:[0,-130],post:[0,-115],bell:[58,110],code:'E88',duration:9,guardRange:102},
  bossCode:'E49',bossName:'滅證・狂虎',bossAt:[0,-218],bossHealth:4550,bossDamage:37,
  spawn:whiteTigerStoryField.spawn,palette:whiteTigerStoryField.palette,rocks:whiteTigerStoryField.rocks,mud:whiteTigerStoryField.mud,
  reward:{silver:8800,hero:82000,credit:13100,troop:82000,item:'3926'}
})
// MapIndex 97 Volcano; E89/E91/E81 from decoded MonsterBook. The lockout pass and valve puzzle are OpenRoad fiction.
const volcanoStoryField = expeditionFields.find(field => field.map === 97 && !field.zone)
coastStory.push({
  arc:'北路封條', map:volcanoStoryField.map, name:fieldName(volcanoStoryField), sourceMap:true,
  title:'截停炎雀峰三路火閘', contact:2, wait:0, goal:0,
  story:'白虎林交收簿指向炎雀峰封鎖區，押糧嘅封條藏喺火閘後面。三座控制踏板連住不同火喉，踩一次就會將標示嘅火喉開關反轉。截停三路噴火，闖入封鎖區，從狂魔紅雀身後取回封條。元泰要用佢查出邊個批准斷供。',
  terrain:'沿用漢拏山炎雀峰 Map 97 地名、小地圖同圖鑑怪物；火喉、封條、戰場係萬里商途原創劇情改編。開始得西、東喉開住。踩一次踏板，佢標明嘅兩路或三路會同時反轉；走開再踩可以反轉返。避開亮紅噴火圈。',
  ending:'封條上嘅印證明北路有人私自封貨。元泰已集齊改單、交收簿同封條，仲差最後一處囤糧地嘅位置。',
  objective:'用相連踏板閂晒三路火喉', markers:[], monsters:volcanoStoryField.monsters,
  ventControl:{initial:5, vents:[[-79,-48,'西'],[0,-82,'中'],[82,-48,'東']],
    valves:[[-85,131,3,'西＋中'],[0,102,7,'全三路'],[85,131,6,'中＋東']]},
  bossCode:'E81',bossName:'封關・狂魔紅雀',bossAt:[0,-220],bossHealth:4750,bossDamage:38,
  spawn:volcanoStoryField.spawn,palette:volcanoStoryField.palette,rocks:volcanoStoryField.rocks,
  reward:{silver:9200,hero:84000,credit:13400,troop:84000,item:'3920'}
})
// MapIndex 93 Kaemajangwon; decoded E99/E100/E84. The hidden grain store and watchfield are fiction.
const kaemaStoryField = expeditionFields.find(field => field.map === 93 && !field.zone)
coastStory.push({
  arc:'北路囤糧', map:kaemaStoryField.map, name:fieldName(kaemaStoryField), sourceMap:true,
  title:'避開介馬莊園監哨', contact:2, wait:0, goal:0,
  story:'炎雀峰封條嘅背面印住介馬莊園，北路失蹤嘅糧車就收埋喺度。由陰影通過監哨區，去糧庫揭開封貨單。警戒升到頂會有斧兵增援；用掩護等警戒降返，再入糧庫。搵到囤糧證據之後，擊退黑魂魔，北路就可以重新發糧。',
  terrain:'沿用介馬莊園 Map 93 地名、小地圖同怪物；糧庫、巡哨同戰場係萬里商途原創劇情改編。紅圈內冇掩護會升警戒，藍圈陰影降得最快。警戒低過四成先可以開糧庫；拉響警報都可以重新匿埋，唔使刷擊殺。',
  ending:'元泰拎到完整證據，商隊將庫入面嘅糧送返各驛站。北路重開，兩名信使親手送出第一封復航信。',
  objective:'用陰影避過監哨，查明糧庫', markers:[], monsters:kaemaStoryField.monsters,
  watchfield:{watch:[0,-43,186],cover:[[0,38,44],[0,-80,48]],store:[0,-132],backup:[95,162]},
  bossCode:'E84',bossName:'囤糧・黑魂魔',bossAt:[200,-150],bossHealth:4950,bossDamage:39,
  spawn:kaemaStoryField.spawn,palette:kaemaStoryField.palette,rocks:kaemaStoryField.rocks,
  reward:{silver:9600,hero:86000,credit:13700,troop:86000,item:'3938'}
})
// MapIndex 171, MapPortal 408/409 link 170 and 171; D176/D178 from decoded MonsterBook. Counterweight story/terrain are fiction.
const guilinInnerStoryField = expeditionFields.find(field => field.map === 171 && !field.zone)
coastStory.push({
  arc:'復路工程', map:guilinInnerStoryField.map, name:fieldName(guilinInnerStoryField), sourceMap:true,
  originalCover:guilinInnerStoryField.originalCover,
  title:'推配重重開桂林內城', contact:2, wait:0, goal:0,
  story:'北路恢復之後，元泰想重開桂林嘅轉運站。由庭園入內城，但升門機關斷咗鏈。用身位推動石配重，將佢推上地台；如果卡住，就返南面重置圈。門開後擊退句芒的邪念，等修路隊安全入城。',
  terrain:'原作傳送 408／409 連接桂林庭園同內城；沿用 Map 171 地名、小地圖及圖鑑怪物。配重、劇情同戰鬥地形係萬里商途原創改編。由石配重側面行入，朝對面推；角色企上地台唔算，唔需要刷怪。',
  ending:'轉運站重開，第一批修路木料入城。元泰將庭園、內城同北路嘅新路線畫入路冊。',
  objective:'將石配重推到綠圈地台', markers:[], monsters:guilinInnerStoryField.monsters,
  counterweight:{origin:[-115,5],plate:[8,5],reset:[-141,145]},
  bossCode:'D178',bossName:'鎖門・句芒的邪念',bossAt:[18,-200],bossHealth:5100,bossDamage:39,
  spawn:guilinInnerStoryField.spawn,palette:guilinInnerStoryField.palette,rocks:guilinInnerStoryField.rocks,
  reward:{silver:10000,hero:88000,credit:14000,troop:88000,item:'4966'}
})
// MapIndex 60 RyungSan03; decoded MonsterBook D18 and D19. The rebuilding job, bridge and aimed fire are adapted fiction.
const ryungsanRepairStoryField = expeditionFields.find(field => field.map === 60 && !field.zone)
coastStory.push({
  arc:'復路工程', map:ryungsanRepairStoryField.map, name:fieldName(ryungsanRepairStoryField), sourceMap:true,
  originalCover:ryungsanRepairStoryField.originalCover,
  title:'替隆山木橋擋火', contact:2, wait:0, goal:0,
  story:'桂林木料到埗後，隆山三層嘅修路隊開始補橋。火羅漢喺兩側瞄準橋架。行近橋頭開工；見到紅線就企入射線中段，以主角擋火護橋，或者打低兩側火羅漢。橋修好，再擊退帶隊嘅火羅漢，木料先可以繼續送出去。',
  terrain:'原作隆山三層 Map 60 地名、小地圖及火／水羅漢照用；木橋、射擊同戰場係萬里商途原創劇情改編。橋開工後唔使留喺圈；截火時守住紅線中段，貼住火羅漢或者橋尾都擋唔到。橋耐久歸零就要再試。',
  ending:'隆山木橋重新通行，修路隊將運費捐返驛站，幫受影響嘅小商戶恢復補給。',
  objective:'開工後截住攻向橋架嘅火線，或先擊倒射手', markers:[], monsters:ryungsanRepairStoryField.monsters,
  bridgeRepair:{site:[0,57],posts:[[-100,-38],[130,-45]],seconds:15},
  bossCode:'D18',bossName:'焚橋・火羅漢',bossAt:[165,-225],bossHealth:5300,bossDamage:40,
  spawn:ryungsanRepairStoryField.spawn,palette:ryungsanRepairStoryField.palette,rocks:ryungsanRepairStoryField.rocks,mud:ryungsanRepairStoryField.mud,
  reward:{silver:10400,hero:90000,credit:14300,troop:90000,item:'3625'}
})
// MapIndex55 DaeGuan4 and MapPortal 231/232 link Map7 and 55; decoded M47; survey and arena are fiction.
const villageSurveyStoryField=expeditionFields.find(field=>field.map===55&&!field.zone)
coastStory.push({
  arc:'復路工程',map:55,name:fieldName(villageSurveyStoryField),sourceMap:true,originalCover:villageSurveyStoryField.originalCover,
  title:'替民俗村拉安全繩路',contact:2,wait:0,goal:0,
  story:'隆山橋修好，元泰請你替大觀嶺民俗村劃一條可行嘅補給路。由南樁領繩，拖去北樁。紅圈瓦礫耗繩快三倍；先向東繞行，唔好直穿。繩用晒可以返南樁重領。繩路拉好再擊退攔路瘟神。',
  terrain:'原作傳送 231／232 連接大觀嶺溪谷同火田民俗村；沿用 Map 55 地名、小地圖同瘟神。繩路、瓦礫同戰鬥地形係萬里商途原創劇情改編。只係實際移動先耗繩；原地唔郁唔扣。',
  ending:'安全繩路連起山谷同民俗村。驛站重開，補給車可以沿新路落村，修路工程完成。',
  objective:'由南樁領繩，繞開瓦礫去北樁',markers:[],monsters:villageSurveyStoryField.monsters,
  surveyRope:{start:[-126,145],end:[120,-160],rubble:[0,0,91],length:560},
  bossCode:'M47',bossName:'斷路・民俗村瘟神',bossAt:[142,-195],bossHealth:5500,bossDamage:41,
  spawn:villageSurveyStoryField.spawn,palette:villageSurveyStoryField.palette,rocks:villageSurveyStoryField.rocks,mud:villageSurveyStoryField.mud,
  reward:{silver:10800,hero:92000,credit:14600,troop:92000,item:'1199'}
})
// Native MapIndex202 SumiM-center and decoded G42/G77; research encounter, geometry and sparring moves are adapted fiction.
const sumiStoryField=expeditionFields.find(field=>field.map===202&&!field.zone)
coastStory.push({
  arc:'山河見聞',map:202,name:fieldName(sumiStoryField),sourceMap:true,originalCover:sumiStoryField.originalCover,
  title:'喺須彌山記低兩招',contact:2,wait:0,goal:0,
  story:'補給路重開後，元泰想編一本商旅避險手冊。須彌山嘅大神金剛願意示範兩招。近身引出震圈，再退開；中距離引出直線，再向側邊走。留喺觀察圈內避到先記低。完成筆記後，擊退闖入練場嘅冷酷窮奇。',
  terrain:'須彌山 Map 202 地名、小地圖、大神金剛同冷酷的窮奇參考原作；示範招式、見聞任務同戰地係萬里商途原創劇情改編。見到大藍圈就知觀察範圍，唔好退過界；受擊就重新試嗰招。',
  ending:'元泰收到手冊嘅第一頁：遇到獸患時，睇清攻擊方向比盲目跑更有用。',
  objective:'引出兩種示範，喺觀察圈內閃避並記低',markers:[],monsters:['G42'],
  studyDrill:{site:[0,-12],near:110,outer:220,radius:82,length:226,half:29},
  bossCode:'G77',bossName:'闖陣・冷酷的窮奇',bossAt:[28,-214],bossHealth:5700,bossDamage:42,
  spawn:sumiStoryField.spawn,palette:sumiStoryField.palette,rocks:sumiStoryField.rocks,mud:sumiStoryField.mud,
  reward:{silver:11200,hero:94000,credit:14900,troop:94000,item:'5788'}
})
// MapIndex304 NM1F; native portals 503/504 connect with Sumi, MonsterBook J138/J139. Dual realm puzzle is entirely an adaptation.
const nightmareStoryField=expeditionFields.find(field=>field.map===304&&!field.zone)
coastStory.push({
  arc:'山河見聞',map:304,name:fieldName(nightmareStoryField),sourceMap:true,originalCover:nightmareStoryField.originalCover,
  title:'穿越噩夢之痕明暗門',contact:2,wait:0,goal:0,
  story:'須彌山嘅筆記提到附近有一道噩夢裂口。元泰叫你去一樓記低兩面路碑。明境開西門，影境開東門；行入鏡圈切換。北面亦有一面鏡，抄低同境路碑再換另一面。兩碑齊先擊退噩夢武士，完成第二頁避險手冊。',
  terrain:'沿用原作噩夢之痕一樓 Map 304、須彌山 503／504 傳送關係、小地圖及怪物。明暗切換、路碑、劇情同戰地係萬里商途原創改編。停喺鏡圈唔會連續切換；離開再入可以換返。',
  ending:'手冊第二頁標明兩面路碑同出入口。元泰將筆記交俾驛站，免得商隊喺裂口迷路。',
  objective:'切換明境／影境，抄齊兩面路碑',markers:[],monsters:nightmareStoryField.monsters,
  realmPuzzle:{wallY:-24,gateWidth:48,gate:[-153,151],mirrors:[[112,138],[0,-109]],seals:[[-145,-156],[120,-166]]},
  bossCode:'J139',bossName:'守碑・噩夢武士',bossAt:[-175,-211],bossHealth:5900,bossDamage:43,
  spawn:nightmareStoryField.spawn,palette:nightmareStoryField.palette,rocks:[[-230,71,56],[-253,-34,46],[43,52,47],[243,-78,57],[230,119,51]],
  reward:{silver:11600,hero:96000,credit:15200,troop:96000,item:'7264'}
})
// MapIndex305 NM2F, MapPortal 505/506 from first floor and decoded J129/J134. Radar survey and arena are adapted fiction.
const nightmareEchoStoryField=expeditionFields.find(field=>field.map===305&&!field.zone)
coastStory.push({
  arc:'山河見聞',map:305,name:fieldName(nightmareEchoStoryField),sourceMap:true,originalCover:nightmareEchoStoryField.originalCover,
  title:'對準噩夢之痕雙回聲',contact:2,wait:0,goal:0,
  story:'一樓路碑提到，二樓有一處真出口嘅封記，周圍都係假回聲。分別行入南面同東面嘅鳴鐘圈；聲波會向外傳。只有同時收到兩邊回聲嘅封記會轉綠。趁回聲未散去抄低封記，再擊退污染嘅守護龍。',
  terrain:'原作噩夢之痕二樓 Map 305 同一樓由 505／506 傳送連接；沿用小地圖、炎鬼同污染的守護龍。雙回聲、封記、劇情及戰鬥地形係萬里商途原創改編。只見到單邊灰色回聲唔算；回聲散咗可以返鐘圈重試。',
  ending:'手冊補上兩邊回聲都確認到嘅出口記號。下次商隊唔使靠估行出裂口。',
  objective:'敲兩邊鐘，趁真封記轉綠去抄低',markers:[],monsters:nightmareEchoStoryField.monsters,
  echoSurvey:{bells:[[-35,150],[168,-54]],signals:[[-125,-115,1],[34,-58,3],[136,-152,2]],speed:260,reach:425,echoTime:4.6},
  bossCode:'J134',bossName:'阻路・污染的守護龍',bossAt:[-167,-217],bossHealth:6100,bossDamage:44,
  spawn:nightmareEchoStoryField.spawn,palette:nightmareEchoStoryField.palette,rocks:nightmareEchoStoryField.rocks,
  reward:{silver:12000,hero:98000,credit:15500,troop:98000,item:'7270'}
})
// MapIndex 7 DaeGuan3, actual portal pair 12/13. The return trip and sluices are OpenRoad fiction.
coastStory.push({
  arc:'山河見聞',map:7,name:fieldName(creekStoryField),sourceMap:true,originalCover:creekStoryField.originalCover,
  title:'穩住大觀嶺溪谷水位',contact:2,wait:0,goal:0,
  story:'循住二樓封記搵到一條返大觀嶺嘅補給路，但溪谷水位唔穩。行入兩座水閘嘅圈，每次會按「關 → 半開 → 全開」輪轉。兩閘都校到半開，再去中間水尺守住 3 秒，先可以確認水位穩定。',
  terrain:'沿用原作大觀嶺溪谷 Map 7（大觀嶺山谷傳送 12／13）、原作小地圖同怪物。水閘、水尺、劇情及戰鬥地形係萬里商途原創改編。離開水尺圈就要重新讀數。',
  ending:'兩岸水位都穩定，工人而家可以沿溪谷搬返補給。',
  objective:'校兩閘至半開，守住水尺圈 3 秒',markers:[],monsters:creekStoryField.monsters,
  sluiceGauge:{controls:[[-307,-32],[315,-43]],gauge:[0,-130],hold:3},
  bossCode:'M08',bossName:'堵路・鐵鎚山賊',bossAt:[42,-235],bossHealth:6300,bossDamage:45,
  spawn:creekStoryField.spawn,palette:creekStoryField.palette,rocks:creekStoryField.rocks,mud:creekStoryField.mud,
  reward:{silver:12400,hero:100000,troop:100000,credit:15800}
})
const nightmareRelayField=expeditionFields.find(f=>f.map===306)
coastStory.push({
  arc:'山河見聞',map:306,name:fieldName(nightmareRelayField),sourceMap:true,originalCover:nightmareRelayField.originalCover,
  title:'將鎮印送入噩夢之房',contact:2,wait:0,goal:0,
  story:'溪谷補給送到，元泰請你帶鎮印入噩夢之房。喺入口拎印，先經西面穩印台，再經北面穩印台，最後放入東面石座。鎮印得 4 秒效力，每過一座穩印台會續時；失效就返入口再拎。',
  terrain:'沿用原作噩夢之房 Map 306、傳送 507／508／509、小地圖及兩隻太初凶獸；鎮印接力、劇情及戰鬥地形係萬里商途原創改編。',
  ending:'鎮印已放好，商隊終於可以封住惡夢入口。',
  objective:'限時接力：入口拎印 → 西台 → 北台 → 東面石座',markers:[],monsters:nightmareRelayField.monsters,
  sealRelay:{sites:[[-140,170],[-268,68],[-125,-200],[123,-202]],window:4},
  bossCode:'I10',bossName:'鎮印之敵・太初之混沌',bossAt:[206,-180],bossHealth:6500,bossDamage:46,
  spawn:nightmareRelayField.spawn,palette:nightmareRelayField.palette,rocks:nightmareRelayField.rocks,fires:nightmareRelayField.fires,
  reward:{silver:12800,hero:102000,troop:102000,credit:16100}
})
coastStory.push({
  arc:'山河見聞',map:202,name:fieldName(sumiStoryField),sourceMap:true,originalCover:sumiStoryField.originalCover,
  title:'由正面立好須彌山路標',contact:2,wait:0,goal:0,
  story:'鎮印放好後，元泰想替撤出噩夢之痕嘅商旅立路標。三塊路標各有一個入向：南標由下入、中標由左入、東標由上入。可以任意次序；行錯邊就退出圈再兜返。三塊立好之後再擊退冷酷的窮奇。',
  terrain:'沿用原作須彌山 Map 202、小地圖及大神金剛同冷酷的窮奇；路標、劇情及戰鬥地形係萬里商途原創改編。',
  ending:'三塊路標指向安全出口。元泰將正確方向加到避險手冊，俾後續商旅跟路。',
  objective:'照箭嘴方向行入三塊路標圈',markers:[],monsters:sumiStoryField.monsters,
  compassPosts:{sites:[[0,145,0,1,'南標 ↑'],[30,-50,-1,0,'中標 →'],[135,-55,0,-1,'東標 ↓']]},
  bossCode:'G77',bossName:'守路・冷酷的窮奇',bossAt:[28,-214],bossHealth:6650,bossDamage:47,
  spawn:sumiStoryField.spawn,palette:sumiStoryField.palette,rocks:sumiStoryField.rocks,mud:sumiStoryField.mud,
  reward:{silver:13200,hero:104000,troop:104000,credit:16400}
})
const hideoutCargoField=expeditionFields.find(f=>f.map===122)
coastStory.push({
  arc:'山河見聞',map:122,name:fieldName(hideoutCargoField),sourceMap:true,originalCover:hideoutCargoField.originalCover,
  title:'分清鬼曲城兩箱失貨',contact:2,wait:0,goal:0,
  story:'元泰收到失貨清單，鬼曲城藏身處仲有兩箱貨。南面藥箱送西面藥棧，北面糧箱送東面糧棧。每次只搬一箱；去錯貨棧唔會卸貨，繼續送去啱嘅地方就得。兩箱入棧先擊退守路敵人。',
  terrain:'沿用原作鬼曲城藏身處 Map 122、傳送 372／373、小地圖及原作怪物；分箱任務、劇情及戰鬥地形係萬里商途原創改編。',
  ending:'藥材同糧食各自入棧，清單已核對。元泰會派人按住路標接走貨物。',
  objective:'南面藥箱送西棧，北面糧箱送東棧',markers:[],monsters:hideoutCargoField.monsters,
  cargoSort:{loads:[[0,176,'藥箱','#9ce7dd'],[83,-101,'糧箱','#ffcf83']],docks:[[-142,8,'西面藥棧'],[180,168,'東面糧棧']]},
  bossCode:'G194',bossName:'截貨・藏身處守敵',bossAt:[-176,-202],bossHealth:6800,bossDamage:48,
  spawn:hideoutCargoField.spawn,palette:hideoutCargoField.palette,rocks:hideoutCargoField.rocks,fires:hideoutCargoField.fires,
  reward:{silver:13600,hero:106000,troop:106000,credit:16700}
})
// Map311, native I45 / I38, portals 514/515. Seal and story are OpenRoad fiction.
const nightmareSealField=expeditionFields.find(f=>f.map===311)
coastStory.push({
  arc:'山河見聞',map:311,name:fieldName(nightmareSealField),sourceMap:true,originalCover:nightmareSealField.originalCover,
  title:'引熔岩蟹踏入鎮印',contact:2,wait:0,goal:0,
  story:'熔岩蟹身上有層打唔穿嘅熔殼。行近引佢追你，帶佢踏入中央鎮印；要蟹踩入圈先破到殼，你自己踩入去冇用。破殼後可以喺任何位置擊倒佢。最後擊退溺死鬼，記得帶可對空嘅傭兵。',
  terrain:'沿用原作噩夢的根源1層 Map 311、傳送 514／515、小地圖及原作怪物；鎮印、劇情及戰鬥地形係萬里商途原創改編。',
  ending:'熔殼碎落鎮印，出口已經解封。元泰記低咗點樣破解熔殼，等下一隊商旅可以安全通過。',
  objective:'引熔岩蟹踏入鎮印破殼，再擊倒佢',markers:[],monsters:['I45'],
  lureSeal:{code:'I45',guardAt:[-92,-25],at:[18,22],radius:59,lureRange:210},
  bossCode:'I38',bossAirHeight:52,bossName:'堵住出口・溺死鬼',bossAt:nightmareSealField.captain.at,bossHealth:7000,bossDamage:49,
  spawn:nightmareSealField.spawn,palette:nightmareSealField.palette,rocks:nightmareSealField.rocks,fires:nightmareSealField.fires,
  reward:{silver:14000,hero:108000,troop:108000,credit:17000}
})
// Map305 is original geography; reactive armor and the story are OpenRoad fiction.
const nightmareArmorField=expeditionFields.find(f=>f.map===305)
coastStory.push({
  arc:'山河見聞',map:305,name:fieldName(nightmareArmorField),sourceMap:true,originalCover:nightmareArmorField.originalCover,
  title:'拆解噩夢守衛嘅轉甲',contact:2,wait:0,goal:0,
  story:'元泰請你返去噩夢之痕二樓搵一批遺失嘅貨。守衛每受一種傷害就會換甲，連續用相同類型嘅攻擊會變弱。物理同法術打交替更快；得一種攻擊都可以慢慢打穿。守衛一倒，就會引出空中首領。',
  terrain:'沿用原作噩夢之痕二樓 Map 305、小地圖同原作怪物。轉甲規則、任務及戰鬥場地係萬里商途改編。',
  ending:'守衛轉甲已破，留低嘅貨已經搵返。返去同元泰交代。',
  objective:'擊倒會轉甲嘅守衛，再擊退空中首領',markers:[],monsters:['J129'],
  reactiveArmor:{code:'J129',at:[81,112],repeatRate:.35},
  bossCode:'J134',bossAirHeight:52,bossName:'守住失貨嘅飛行首領',bossAt:nightmareArmorField.captain.at,bossHealth:7500,bossDamage:49,
  spawn:nightmareArmorField.spawn,palette:nightmareArmorField.palette,rocks:nightmareArmorField.rocks,fires:nightmareArmorField.fires,
  reward:{silver:14400,hero:110000,troop:110000,credit:17300}
})
// HM2F is original geography; the gate guardians and story are adapted.
const nightmareGateField=expeditionFields.find(f=>f.map===312)
coastStory.push({
  arc:'山河見聞',map:312,name:fieldName(nightmareGateField),sourceMap:true,originalCover:nightmareGateField.originalCover,
  title:'合力封住噩夢源頭',contact:2,wait:0,goal:0,
  story:'元泰搵到噩夢嘅源頭。兩隻龜首山守住入口；打低第一隻，另一隻會接收佢嘅力量，移動同攻擊變強。可以先將兩隻打到低血，再逐一收尾。清晒守衛先會引出空中嘅海馬人。',
  terrain:'沿用原作噩夢的根源二層 Map 312、小地圖同原作怪物；雙守衛、封印劇情同生存戰場係萬里商途改編。',
  ending:'噩夢源頭已封住，商隊終於可以安穩返村。返去同元泰交代。',
  objective:'擊倒雙守衛，再擊退空中海馬人',markers:[],monsters:['I35'],
  twinGate:{code:'I35',posts:[[-72,65],[74,64]]},
  bossCode:'I36',bossAirHeight:52,bossName:'噩夢源頭・海馬人',bossAt:nightmareGateField.captain.at,bossHealth:8400,bossDamage:51,
  spawn:nightmareGateField.spawn,palette:nightmareGateField.palette,rocks:nightmareGateField.rocks,fires:nightmareGateField.fires,
  reward:{silver:15200,hero:115000,troop:115000,credit:18000}
})
// Original Map171 geography and enemies; the dispatch chase is OpenRoad fiction.
const guilinDispatchField=expeditionFields.find(f=>f.map===171)
coastStory.push({
  arc:'南路商盟',map:171,name:fieldName(guilinDispatchField),sourceMap:true,originalCover:guilinDispatchField.originalCover,
  title:'截住桂林嘅通風報信',contact:2,wait:0,goal:0,
  story:'北邊商路重開，元泰想同桂林商戶接上南路。不過有斥候想跑去通風報信。追住佢截停就可以突襲頭目；俾佢走掉，頭目會預先備戰，但仍然過得關。',
  terrain:'沿用原作桂林內城 Map 171、小地圖同原作怪物；斥候追截、南路商盟劇情及戰鬥係萬里商途改編。',
  ending:'桂林商戶收到消息，願意派人同元泰商議南路重開。返村覆命。',
  objective:'追截報信斥候，再打低內城頭目',markers:[],monsters:['D176'],
  dispatch:{code:'D176',start:[0,125],exit:[0,-205],radius:26},
  bossCode:'D178',bossName:'桂林內城頭目',bossAt:guilinDispatchField.captain.at,bossHealth:7500,bossDamage:48,
  spawn:guilinDispatchField.spawn,palette:guilinDispatchField.palette,rocks:guilinDispatchField.rocks,fires:guilinDispatchField.fires,
  reward:{silver:15500,hero:117000,troop:117000,credit:18300}
})
coastStory.push({
  arc:'南路商盟',map:171,name:fieldName(guilinDispatchField),sourceMap:true,originalCover:guilinDispatchField.originalCover,
  title:'借照契燈打開商盟偏門',contact:2,wait:0,goal:0,
  story:'桂林商戶約好喺內城偏門交換盟契。護契頭目借兩盞照契燈護身。企入亮燈嘅圈，全隊就可以打足傷害；頭目半血會改用另一盞。唔入圈仍然打得入，只係慢啲。',
  terrain:'沿用原作桂林內城 Map 171、小地圖同原作怪物；照契燈、偏門劇情及首領招式係萬里商途改編。',
  ending:'偏門已通，桂林商戶將盟契交咗畀你。返去搵元泰交收。',
  objective:'企入亮住嘅照契燈圈，擊敗護契頭目',markers:[],monsters:['D176'],
  contractLanterns:{posts:[[18,-126],[104,-190]],radius:35,guardRate:.35},
  bossCode:'D178',bossName:'桂林護契頭目',bossAt:guilinDispatchField.captain.at,bossHealth:8000,bossDamage:48,
  spawn:guilinDispatchField.spawn,palette:guilinDispatchField.palette,rocks:guilinDispatchField.rocks,fires:guilinDispatchField.fires,
  reward:{silver:15800,hero:119000,troop:119000,credit:18600}
})
// Original RyungSan02 geography and enemies; the merchant inspection is OpenRoad fiction.
const ryungsanTradeField=expeditionFields.find(f=>f.map===59)
coastStory.push({
  arc:'南路商盟',map:59,name:fieldName(ryungsanTradeField),sourceMap:true,originalCover:ryungsanTradeField.originalCover,
  title:'驗封商貨過隆山',contact:2,wait:0,goal:0,
  story:'元泰想由隆山運第一批盟貨。藥箱先去南面驗封台，糧箱先去北面驗封台，驗完先可以送返各自嘅貨棧。一次只可以搬一箱，送錯唔會扣貨。兩箱入棧後再擊退封路嘅猿人。',
  terrain:'沿用原作隆山二層 Map 59、小地圖同原作怪物；驗封貨路、貨棧同首領戰係萬里商途改編。',
  ending:'盟貨送到隆山，商隊可以用新貨路。返去搵元泰交接。',
  objective:'藥箱同糧箱各自驗封入棧，再擊退猿人',markers:[],monsters:['D14','D15'],
  cargoSort:{loads:[[-122,150,'藥箱','#9ce7dd'],[30,93,'糧箱','#ffcf83']],inspect:[[-44,23,'南面驗封台'],[-44,-106,'北面驗封台']],docks:[[163,119,'東面藥棧'],[189,-87,'東面糧棧']]},
  bossCode:'D15',bossName:'隆山封路猿人',bossAt:ryungsanTradeField.captain.at,bossHealth:8250,bossDamage:49,
  spawn:ryungsanTradeField.spawn,palette:ryungsanTradeField.palette,rocks:ryungsanTradeField.rocks,fires:ryungsanTradeField.fires,
  reward:{silver:16100,hero:121000,troop:121000,credit:18900}
})
// Original RyungSan01 geography and portraits; the supply choice is OpenRoad fiction.
const ryungsanSupplyField=expeditionFields.find(f=>f.map===58)
coastStory.push({
  arc:'南路商盟',map:58,name:fieldName(ryungsanSupplyField),sourceMap:true,originalCover:ryungsanSupplyField.originalCover,
  title:'隆山分策護盟路',contact:2,wait:0,goal:0,
  story:'商隊要喺隆山一層開路。企定喺其中一個準備點約兩秒：西面斷糧令頭目少四分一血，東面設擋板就封住頭目嘅近身掃擊。每次只可揀一項，未揀定可以走開；兩條路嘅交收獎勵一樣。',
  terrain:'沿用原作隆山一層 Map 58、地圖原圖及怪物。準備點同頭目掃擊係萬里商途改編。',
  ending:'隆山商路已通。返去搵元泰交收。',
  objective:'揀一個準備點企定，然後擊退守路刺蝟',markers:[],monsters:['D09','D10'],
  supplyChoice:{sites:[[-72,-124,'斷糧・頭目少25%血'],[106,95,'設擋板・頭目冇掃擊']],seconds:2,radius:36,hpRate:.75},
  bossCode:'D10',bossName:'隆山守路刺蝟',bossAt:ryungsanSupplyField.captain.at,bossHealth:8600,bossDamage:50,
  spawn:ryungsanSupplyField.spawn,palette:ryungsanSupplyField.palette,rocks:ryungsanSupplyField.rocks,fires:ryungsanSupplyField.fires,
  reward:{silver:16400,hero:123000,troop:123000,credit:19200}
})
// Native Map60 RyungSan03; alternation signals and traversal are OpenRoad fiction.
coastStory.push({
  arc:'南路商盟',map:60,name:fieldName(ryungsanRepairStoryField),sourceMap:true,originalCover:ryungsanRepairStoryField.originalCover,
  title:'循雙燈過隆山三層',contact:2,wait:0,goal:0,
  story:'隆山三層嘅巡守用兩盞燈交替放行。先等西燈轉綠，行入西檢查點；再等東燈轉綠，行入東檢查點。可以企喺圈邊等，紅燈唔會扣血或清進度。兩關過齊先會引出截商嘅水羅漢。',
  terrain:'沿用原作隆山三層 Map 60、地圖原圖同火／水羅漢。雙燈值守同首領對決係萬里商途改編。',
  ending:'兩邊守燈人記低盟貨通關，南路商隊有路出山。返去搵元泰交接。',
  objective:'趁綠燈按西、東順序過兩個檢查點，再擊退水羅漢',markers:[],monsters:ryungsanRepairStoryField.monsters,
  signalCrossing:{sites:[[-75,100,'西燈'],[108,-46,'東燈']],half:3.2,radius:42},
  bossCode:'D19',bossName:'隆山截商水羅漢',bossAt:[165,-225],bossHealth:8850,bossDamage:51,
  spawn:ryungsanRepairStoryField.spawn,palette:ryungsanRepairStoryField.palette,rocks:ryungsanRepairStoryField.rocks,mud:ryungsanRepairStoryField.mud,
  reward:{silver:16700,hero:125000,troop:125000,credit:19500}
})
// Use the verified native Map60 cover and roster; timed rockfall drill is invented for OpenRoad.
coastStory.push({
  arc:'南路商盟',map:60,name:fieldName(ryungsanRepairStoryField),sourceMap:true,originalCover:ryungsanRepairStoryField.originalCover,
  title:'避落石護送商路圖',contact:2,wait:0,goal:0,
  story:'商隊會跟你帶返去嘅路圖出山。落石會先喺你腳下標出危險區；紅圈定咗位就要移開。成功避三次先可以入關；中招會受傷，但已記低嘅安全路段唔會取消。',
  terrain:'沿用原作隆山三層 Map 60、地圖原圖同火／水羅漢。落石勘路係萬里商途改編。',
  ending:'路圖標好三段落石位置。返去搵元泰，交畀下一隊商旅。',
  objective:'避開三次落石並擊退火羅漢',markers:[],monsters:ryungsanRepairStoryField.monsters,
  rockfallSurvey:{required:3,radius:58,warning:1.25,gap:1.35,damage:24},
  bossCode:'D18',bossName:'隆山斷路火羅漢',bossAt:[165,-225],bossHealth:9100,bossDamage:53,
  spawn:ryungsanRepairStoryField.spawn,palette:ryungsanRepairStoryField.palette,rocks:ryungsanRepairStoryField.rocks,mud:ryungsanRepairStoryField.mud,
  reward:{silver:17000,hero:127000,troop:127000,credit:19800}
})
// Native Guilin interior reused; the trade-arc finale and boss charge are adapted.
coastStory.push({
  arc:'南路商盟',map:171,name:fieldName(guilinDispatchField),sourceMap:true,originalCover:guilinDispatchField.originalCover,
  title:'守住南路商盟契印',contact:2,wait:0,goal:0,
  story:'盟貨同路圖都送齊，桂林商戶準備蓋下最後一枚盟印。攔路頭目會儲力震地：儲力時集中攻擊可以打斷，打唔切就避開佢腳下嘅紅圈。唔使指定傭兵或技能，直接擊敗佢一樣可以完成盟約。',
  terrain:'沿用原作桂林內城 Map 171、地圖原圖同原作怪物。盟契終章同震地機關係萬里商途改編。',
  ending:'最後一枚盟印蓋好。桂林同隆山商隊正式共用新商路，返去搵元泰交契，完成南路商盟。',
  objective:'擊退阻止蓋印嘅頭目；儲力時可打斷或避開震地',markers:[],monsters:['D176'],
  treatyCharge:{windup:2.4,radius:112,damage:76,breakRate:.045,recovery:2.2,repeat:6.3},
  bossCode:'D178',bossName:'桂林奪印頭目',bossAt:guilinDispatchField.captain.at,bossHealth:9850,bossDamage:53,
  spawn:guilinDispatchField.spawn,palette:guilinDispatchField.palette,rocks:guilinDispatchField.rocks,fires:guilinDispatchField.fires,
  reward:{silver:18500,hero:135000,troop:135000,credit:21100}
})
// Original Map397 and P99 art; the Riftwatch encounters are OpenRoad fiction.
const abyssStoryField=expeditionFields.find(f=>f.map===397)
coastStory.push({
  arc:'蝕界守望',map:397,name:fieldName(abyssStoryField),sourceMap:true,originalCover:abyssStoryField.originalCover,
  title:'踏過第一道蝕風',contact:0,wait:0,goal:0,
  story:'舊商路安定未夠一晚，桂林城牆後面就有另一座城嘅倒影。渡入倒影追查，猛虎會儲力吹出向外擴散嘅一圈蝕風。見到藍色內圈就可以靠近避風，或者退到外圈之外。風圈掃過只會命中一次，唔使指定傭兵或者殺夠小怪。',
  terrain:'原作地形及怪物：被蠶食的桂林內城 Map 397、被蠶食的猛虎（風）。主線入口、蝕風玩法同戰場係萬里商途改編；唔影響原作巡獵入口嘅 Lv.251 要求。',
  ending:'蝕風散去之後，城牆上留下第二道裂縫嘅方向。返村交代你睇到嘅異象，蝕界守望由此開始。',
  objective:'擊敗蝕風猛虎；儲力時行入藍圈或退到外圈之外',markers:[],monsters:['P99'],
  riftPulse:{windup:1.8,duration:1.65,start:102,end:250,halfWidth:19,damage:80,repeat:5.8},
  bossCode:'P99',bossName:'蝕風猛虎',bossAt:abyssStoryField.captain.at,bossHealth:10300,bossDamage:56,
  spawn:abyssStoryField.spawn,palette:abyssStoryField.palette,rocks:abyssStoryField.rocks,fires:abyssStoryField.fires,
  reward:{silver:19000,hero:140000,troop:140000,credit:22000}
})
// Same original Map397 and P99; the breakwater encounter is unique to OpenRoad.
coastStory.push({
  arc:'蝕界守望',map:397,name:fieldName(abyssStoryField),sourceMap:true,originalCover:abyssStoryField.originalCover,
  title:'借斷碑截住蝕流',contact:0,wait:0,goal:0,
  story:'裂縫深處浮出兩塊殘碑。猛虎會先鎖死一條直線再噴蝕流。可以向兩邊閃；如果引佢射中斷碑，斷碑會截住蝕流保護後方，猛虎亦會硬直片刻。每塊碑只擋到一次。',
  terrain:'原作地形及怪物：被蠶食的桂林內城 Map 397、被蠶食的猛虎（風）。斷碑、蝕流同主線戰場係萬里商途改編；巡獵入口維持 Lv.251。',
  ending:'斷碑下露出一道舊刻痕，指向倒影中更深嘅裂口。返村將刻痕拓本交畀元泰。',
  objective:'避開直線蝕流，或借斷碑截流，再擊敗猛虎',markers:[],monsters:['P99'],
  riftBeam:{pillars:[[-143,-8],[14,38]],pillarRadius:32,halfWidth:30,length:490,lead:1.55,recover:1.5,repeat:5.8,damage:86},
  bossCode:'P99',bossName:'蝕流猛虎',bossAt:abyssStoryField.captain.at,bossHealth:10650,bossDamage:57,
  spawn:abyssStoryField.spawn,palette:abyssStoryField.palette,rocks:abyssStoryField.rocks,fires:abyssStoryField.fires,
  reward:{silver:19500,hero:143000,troop:143000,credit:22400}
})
// Map 397 and P99 are original; the jade echoes and their pursuit are OpenRoad fiction.
coastStory.push({
  arc:'蝕界守望',map:397,name:fieldName(abyssStoryField),sourceMap:true,originalCover:abyssStoryField.originalCover,
  title:'追住真印辨開雙影',contact:0,wait:0,goal:0,
  story:'拓本嘅菱形刻印映進兩段會游走嘅殘影。跟住寫有「真印」嘅菱形影約一秒，行遠咗只要重新跟近，收好嘅印唔會消失。圓形假影唔會傷人，亦唔計進度。',
  terrain:'原作地形及怪物：被蠶食的桂林內城 Map 397、被蠶食的猛虎（風）。追蹤殘影同主線戰場係萬里商途改編；巡獵仍然需要 Lv.251。',
  ending:'兩道殘影同拓本合成一個完整印記。返村向元泰覆命，等佢解開印記指向嘅下一道入口。',
  objective:'追貼兩道菱形真印各一秒，再擊敗守印猛虎',markers:[],monsters:['P99'],
  riftEcho:{hold:1,radius:39,speed:2.3,amplitude:44,rows:[{y:151,real:2},{y:-145,real:1}],lanes:[-124,4,130]},
  bossCode:'P99',bossName:'守印猛虎',bossAt:abyssStoryField.captain.at,bossHealth:11000,bossDamage:58,
  spawn:abyssStoryField.spawn,palette:abyssStoryField.palette,rocks:abyssStoryField.rocks,fires:abyssStoryField.fires,
  reward:{silver:20000,hero:146000,troop:146000,credit:22800}
})
// Original Map399 and P101 art; the sidewind and anchors are OpenRoad fiction.
const abyssNightmareStoryField=expeditionFields.find(f=>f.map===399)
coastStory.push({
  arc:'蝕界守望',map:399,name:fieldName(abyssNightmareStoryField),sourceMap:true,originalCover:abyssNightmareStoryField.originalCover,
  title:'穿過逆風定住裂口',contact:0,wait:0,goal:0,
  story:'循真印入到噩夢深處，前路有兩段橫風。地面箭嘴會預告方向；橫風只會推人，唔會扣血。可以等風停先行，亦可以頂風穿過。行近東、西兩塊鎮風石，各自止住一段風，先可以引出守口嘅饕餮。',
  terrain:'原作地形及怪物：被蠶食的噩夢 Map 399、被蠶食的饕餮（火）。鎮風石、側風同主線戰場係萬里商途改編；須彌山巡獵入口維持本作 Lv.150。',
  ending:'鎮返裂口外沿之後，噩夢深處仍然傳出回聲。返村報平安，記低饕餮守住嘅位置。',
  objective:'靠近東、西鎮風石，令兩段橫風停低，再擊敗饕餮',
  markers:[],monsters:['P101'],
  riftWind:{radius:32,force:104,cycle:4.4,warning:1,burst:2.25,sites:[
    {x:112,y:134,low:56,high:108,offset:0,name:'東石'},
    {x:-89,y:-122,low:-103,high:-36,offset:1.1,name:'西石'}
  ]},
  bossCode:'P101',bossName:'裂口饕餮',bossAt:[145,-165],bossHealth:11400,bossDamage:60,
  spawn:abyssNightmareStoryField.spawn,palette:abyssNightmareStoryField.palette,rocks:abyssNightmareStoryField.rocks,fires:abyssNightmareStoryField.fires,
  reward:{silver:20500,hero:149000,troop:149000,credit:23200}
})
// Original Map399/P103 art; portable sample and contamination pools are OpenRoad fiction.
coastStory.push({
 arc:'蝕界守望',map:399,name:fieldName(abyssNightmareStoryField),sourceMap:true,originalCover:abyssNightmareStoryField.originalCover,
 title:'將裂隙蝕樣送返岸',contact:0,wait:0,goal:0,
 story:'錨石定住咗裂口，岸邊嘅封樣匠終於睇清污流來源。去北崖取樣，帶返南岸封存。紫池唔傷人，只會污染樣本；可繞道，或喺西台停留淨化。封存後擊退撞向岸堤嘅檮杌。',
 terrain:'原作地名及怪物：被蠶食的惡夢 Map 399、被蠶食的檮杌（土）。蝕樣、污染池及封樣屬戰場改編；本作 Lv.150 巡獵入口不變。',
 ending:'檮杌退返裂隙。封樣匠保住咗未變色嘅蝕樣，岸堤能繼續落釘，亦終於有證據追查上游污染。',
 objective:'北崖取樣 · 避紫池或經西台淨化 · 南岸封樣後擊退檮杌',
 markers:[],monsters:['P103'],
 riftSample:{radius:27,threshold:.85,cleanTime:1.4,source:{x:-88,y:-135,name:'北崖取樣'},kit:{x:-178,y:142,name:'西台淨化'},bank:{x:110,y:129,name:'南岸封樣'},pools:[{x:6,y:-25,r:53},{x:71,y:63,r:40}]},
 bossCode:'P103',bossName:'崩岸檮杌',bossAt:[163,-112],bossHealth:11900,bossDamage:62,
 spawn:abyssNightmareStoryField.spawn,palette:abyssNightmareStoryField.palette,rocks:abyssNightmareStoryField.rocks,fires:abyssNightmareStoryField.fires,
 reward:{silver:21000,hero:152000,troop:152000,credit:23600}
})
// Original Map399 and P104 art. Conductors, ward and strikes are OpenRoad adaptation.
coastStory.push({
 arc:'蝕界守望',map:399,name:fieldName(abyssNightmareStoryField),sourceMap:true,originalCover:abyssNightmareStoryField.originalCover,
 title:'截斷蝕界回流',contact:0,wait:0,goal:0,
 story:'蝕樣指出最後一股污流由混沌護住。企近東西兩座導柱，等混沌紅圈鎖定腳下，再離開紅圈。落雷會封住附近嘅導柱；兩座都封好，混沌護罩就會消失。次序不限，失手可以再引。',
 terrain:'原作地名及怪物：被蠶食的惡夢 Map 399、被蠶食的混沌（雷）。導柱、護罩和引雷屬戰場改編；本作 Lv.150 巡獵入口不變。',
 ending:'兩道導柱截斷污流，混沌倒下。岸堤終於可以落釘，商隊拎住封樣記錄安全返城，蝕界守望告一段落。',
 objective:'喺兩座導柱旁引雷，見紅圈即離開；破護罩後擊退混沌。',
 markers:[],monsters:['P104'],
 riftCoil:{windup:1.35,repeat:3.2,radius:45,contact:24,damage:48,sites:[{x:-119,y:-126,name:'西導柱'},{x:120,y:132,name:'東導柱'}]},
 bossCode:'P104',bossName:'守源混沌',bossAt:[145,-165],bossHealth:12400,bossDamage:64,
 spawn:abyssNightmareStoryField.spawn,palette:abyssNightmareStoryField.palette,rocks:abyssNightmareStoryField.rocks,fires:abyssNightmareStoryField.fires,
 reward:{silver:21500,hero:155000,troop:155000,credit:24000}
})

// Existing NPCs; sample review and reopening policy are OpenRoad fiction.
coastStory.push({
 arc:'商路復行',name:'新手軍營',title:'封樣入案開商路',contact:0,delivery:true,riftHearing:true,markers:[],monsters:[],
 story:'回流已被截斷，但韓逸尚未撤下封路牌。元泰保管封樣，玄旭剛完成巡堤。請向兩人查證後決定通行安排，查證順序不限。',
 terrain:'沿用新手軍營既有角色。對話、查證和通行安排均為《萬里商途》改編內容，原有巡獵入口不受影響。',
 ending:'封樣和巡堤證詞已一併登記。商隊得知哪些路段仍不安全，不會因混沌倒下便解除全線封鎖。',
 objective:'向元泰查封樣 → 向玄旭對巡堤簿（次序不限）→ 決定通行安排 → 向韓逸覆命',
 reward:{silver:4800,hero:32000,troop:0,credit:7600}
})
// Original Map 60 imagery. Traffic controls, route branches and cargo retelling are OpenRoad fiction.
const hearingTraffic={
  close:{label:'東堤暫封・西路轉運',stations:[[-239,101,'舊渡口領封貨',0],[-258,-89,'西岸交收台',0],[274,-158,'北站收貨',0]],
    ending:'貨物已經由舊渡口運抵北站。元泰：「東堤仍未開放，所幸西岸也能備齊貨件。請將這份西路收條交給下一隊商旅。」'},
  watch:{label:'東堤限行・逐站核票',stations:[[115,166,'東堤領票',0],[222,112,'巡堤員核票',.72],[274,-158,'北站交票',0]],
    ending:'貨物已按照限行安排通過東堤。玄旭：「輕車依序核票放行。這份名冊會記下本次的通行方式。」'}
}
const trafficPolicy=state=>state?.hearingPolicy==='watch'?'watch':'close'
coastStory.push({
  arc:'商路復通',map:60,name:fieldName(ryungsanRepairStoryField),sourceMap:true,originalCover:ryungsanRepairStoryField.originalCover,
  title:'按堤令送抵北站',contact:2,wait:0,goal:0,
  story:'韓逸將先前議定的堤令交給你。若東堤暫封，請先到舊渡口領取封存貨物，再經西岸交收；若東堤限行，請在東堤領票，並留在核票區等候巡堤員核對。兩條路均通往北站，無須戰鬥，亦無時限。未記錄堤令的舊存檔將採取暫封路線。',
  terrain:'沿用原作隆山三層（Map 60）和小地圖；東堤、渡口、核票閘及交收點均為《萬里商途》改編內容。原有巡獵不受影響。',
  ending:'北站已完成貨物交收，請回村向元泰覆命。',
  objective:'按上一章堤令走對應路線，依次完成三個交收點',markers:[],monsters:[],
  hearingTraffic:true,spawn:ryungsanRepairStoryField.spawn,palette:ryungsanRepairStoryField.palette,rocks:ryungsanRepairStoryField.rocks,
  reward:{silver:6200,hero:42000,troop:0,credit:8400}
})
// Verified native Map60 to Map61 adjacency. This specific cargo route is OpenRoad fiction.
const northPassField=expeditionFields.find(f=>f.map===61&&!f.zone)
const northPassTraffic={
  close:{seal:[174,-220,'舊渡口封條'],ending:'舊渡口收條與原封一致。元泰：「西岸交收可以延續；東堤未獲復查通過，仍維持封閉。」'},
  watch:{seal:[339,-205,'東堤通行票'],ending:'東堤通行票與巡堤簿相符。元泰：「本次僅准已核票的輕車通過，並未解除全線管制。」'}
}
const northPassPortal=[244,-332,'通往隆山四層']
const northPassChecks=[[16,84,'車重簿'],[0,-35,'出入簿']]
const northPassDesk=[20,-178,'山口貨棧']
const northPassFloor={
  map:61,name:fieldName(northPassField),title:'核驗貨單通山口',
  spawn:northPassField.spawn,palette:northPassField.palette,rocks:northPassField.rocks,markers:[],monsters:[]
}
coastStory.push({
  arc:'商路復通',map:60,name:fieldName(ryungsanRepairStoryField),sourceMap:true,originalCover:ryungsanRepairStoryField.originalCover,
  title:'核驗貨單通山口',contact:2,wait:0,goal:0,markers:[],monsters:[],northPass:true,
  story:'北站已接收上批貨物，這次須將原封送往山口備查。暫封路線採舊渡口封條，限行路線採東堤通行票。取件後，沿北站盡頭的通道步行至隆山四層；在山口核對車重簿及出入簿後，才能把貨物交給貨棧。兩本簿冊的查核順序不限。',
  terrain:'原作地理：隆山三層與四層相連（Map 60 → 61），入四層須主角等級 50。北站、貨棧及地面出口位置為《萬里商途》改編，原有巡獵與怪物資料不受影響。',
  ending:'山口貨棧已完成核驗，請回村向元泰覆命。',
  objective:'領取對應憑證，步行至隆山四層，查核兩本簿冊後交貨',
  spawn:[274,-157],palette:ryungsanRepairStoryField.palette,rocks:ryungsanRepairStoryField.rocks,
  reward:{silver:7100,hero:47000,troop:0,credit:9200}
})
// Chapter 57: OpenRoad's warehouse investigation, on the existing original Map61.
const yardAuditGateY=-72
const yardAuditDesk=[0,142,'山口貨棧']
const yardAuditLatch=[0,-34,'北柵手輪']
const yardAuditStation=[0,-199,'北棧點收處']
const yardAuditRoutes={
  close:{check:[-63,39,'西岸封存架'],detail:'比對舊渡口封存貨件',found:'封蠟未破；西岸簿冊卻記載同一件貨物已交收。',ending:'棧吏許舟：「封蠟未破，是西岸轉錄時重登了一次。已撤銷重複條目；東堤仍維持封閉。」'},
  watch:{check:[68,38,'東側磅秤'],detail:'重秤持票輕車的貨件',found:'磅秤與巡堤簿相符；額外重量來自未卸下的空箱。',ending:'棧吏許舟：「已卸除空箱並校正貨單。這張票只適用於本車，不代表東堤已解除限行。」'}
}
coastStory.push({
  arc:'商路復通',map:61,name:fieldName(northPassField),sourceMap:true,originalCover:northPassField.originalCover,
  title:'釐清北棧重錄',contact:2,wait:0,goal:0,markers:[],monsters:[],northPass:true,yardAudit:true,
  story:'山口貨棧尚未放行：兩本簿冊出現一項差異。棧吏許舟說：「封條或通行票只能查明貨件從何而來，不能代替現場核對。請按本趟堤令取證，再操作北柵手輪，把勘驗記錄親送北棧。」',
  terrain:'沿用原作隆山四層（Map 61）。貨棧、磅秤、封存架及北柵均為《萬里商途》改編；此處並非通往其他原作地圖的出口。',
  ending:'勘驗記錄已送抵北棧，請回村向元泰覆命。',
  objective:'向棧吏查詢差異，依堤令勘驗，開啟北柵後步行送冊',
  spawn:northPassField.spawn,palette:northPassField.palette,rocks:northPassField.rocks,
  reward:{silver:7600,hero:51000,troop:0,credit:9800}
})
// MapPortal 444: Map61 → Map202, Lv150 and 10000 silver in native files. Scenario coordinates are adapted.
const sumiCrossStart=[0,123,'北棧裝封臺']
const sumiCrossPortal=[36,-218,'前往須彌山']
const sumiCrossCarrier=[-19,-132,'候關的行腳使']
const sumiCrossPost=[-79,164,'留底收發臺']
const sumiCrossStamp=[-81,105,'界碑校印臺']
const sumiCrossDesk=[-6,-12,'須彌山接牒臺']
const sumiCrossField=expeditionFields.find(f=>f.map===202&&!f.zone)
const sumiCrossFloor={...sumiCrossField,map:202,name:fieldName(sumiCrossField),title:'循山徑交驗關牒',markers:[],monsters:[]}
coastStory.push({
  arc:'商路復通',map:61,name:fieldName(northPassField),sourceMap:true,originalCover:northPassField.originalCover,
  title:'循山徑交驗關牒',contact:2,wait:0,goal:0,markers:[],monsters:[],northPass:true,sumiCross:true,
  story:'北棧已更正貨冊，尚須送交一份關牒。許舟：「請先裝封。達到 150 級可親自步行入須彌山，在界碑校印後交牒。未達 150 級，請把副本交予候關的行腳使，再返回北棧登記收條。未獲入山許可，不得越關。」',
  terrain:'原作地理：隆山四層通往須彌山（Map 61 → 202，傳送點 444），須達 150 級。原作收取銀兩 10,000，本章不收費；裝封、校印、候關行腳使及交牒位置均為《萬里商途》改編。',
  ending:'許舟：「關牒已有正式記錄。下一隊商旅只須查閱收發簿，便知應循哪一條路，不必重填北棧貨冊。」',
  objective:'裝封後沿山徑親送關牒，或交給行腳使並於北棧登記',
  spawn:northPassField.spawn,palette:northPassField.palette,rocks:northPassField.rocks,
  reward:{silver:8200,hero:56000,troop:0,credit:10400}
})
const sumiWitnessMile=[-81,105,'山腳路碑：核對第七站']
const sumiWitnessSign=[-6,-12,'掌管臺：核對分箱印']
const sumiWitnessReconcile=[-19,-132,'北院書吏：核對過路簿']
const sumiWitnessYardProof=[-79,164,'北院副冊：核對分箱印']
const sumiWitnessDesk=[0,123,'北院登記臺：交核對結果']
const sumiWitnessCabinet=[-9,44,'須彌山案臺：交核對結果']
const sumiWitnessFloor={...sumiCrossFloor,title:'核清須彌山第七站'}
coastStory.push({
  ...coastStory.find(c=>c.sumiCross),
  title:'核清須彌山第七站',sumiWitness:true,
  story:'許州：「路簿寫六箱，清單寫七箱，唔好就咁答失貨。先喺北院封登記簿。到 150 級可以行原路上須彌山，對清路碑同分箱印；未夠等就喺北院對過路簿同副冊。核對齊先交結果。」',
  terrain:'原作地理：隆山四層、須彌山（Map 61 → 202，傳送點 444，Lv.150）。北院同山上核對地點、故事同免收通行費係《萬里商途》改編；不設虛構回程傳送。',
  ending:'元泰：「許州送嚟嘅副冊證實，第七站只係將一箱拆成兩箱，兩邊印一樣。收貨單寫明係分箱，唔係多收咗一箱。落筆之前走多兩步，仲快過賠一車貨。」',
  objective:'步行核對兩份路證，再交回結果',
  reward:{silver:8600,hero:58000,troop:0,credit:11000}
})
const sumiLampHigh=[[-81,105,'下站燈盤'],[-6,-12,'上站燈盤'],[-9,44,'山臺核驗圈']]
const sumiLampLow=[[-19,-132,'下站燈架'],[-79,164,'上站燈架'],[0,123,'北院核驗圈']]
const sumiLampFloor={...sumiCrossFloor,title:'重啟須彌山引路燈'}
coastStory.push({
  ...coastStory.find(c=>c.sumiCross),
  title:'重啟須彌山引路燈',sumiLamp:true,
  story:'元泰：「分箱已查清，但回報的人誤入岔路。請先在北院領取備燈，再點亮下站、上站兩盞燈，最後站在核驗圈內一秒確認燈號。次序錯了，便要重新點燈。未達一百五十級，可在北院測試同一套燈號。」',
  terrain:'原作地理：隆山四層至須彌山（Map 61 → 202，傳送點 444，Lv.150）。燈號、核驗圈與免收通行費為《萬里商途》改編；本章不增設回程傳送。',
  ending:'元泰：「兩盞燈已接通。今後，下站見到上站回燈，才可派出押貨人，不必再靠猜測選路。」',
  objective:'依序點亮下站及上站，再在核驗圈確認一秒',
  reward:{silver:9000,hero:60000,troop:0,credit:11600}
})
const sumiEscortHigh=[[-81,105],[-45,62],[-9,44],[-6,-12]]
const sumiEscortLow=[[-79,164],[-48,142],[0,123],[0,95]]
const sumiEscortFloor={...sumiCrossFloor,title:'護送燈下第一隊行商'}
coastStory.push({
  ...coastStory.find(c=>c.sumiCross),
  title:'護送燈下第一隊行商',sumiEscort:true,
  story:'元泰：「道路已亮，行商卻不敢獨自出發。先到北院領取護送旗，再往會合圈接引商隊。請沿燈線同行；若距離太遠，商隊便會停下等候。抵達終點後，請靠近商隊交接。未達一百五十級者，改護送北院短程商隊。」',
  terrain:'原作地理：隆山四層至須彌山（Map 61 → 202，傳送點 444，Lv.150）。會合圈、商隊路線與免收通行費為《萬里商途》改編；本章不增設回程傳送。',
  ending:'元泰：「商隊已安全交接，沿途沒有落單。下一隊依舊要等護送者到齊才出發；看見燈亮，不等於可以先走。」',
  objective:'循燈線伴隨商隊，抵達終點後靠近交接',
  reward:{silver:9400,hero:62000,troop:0,credit:12000}
})
const sumiWindHigh=[[-81,105,'西側壓桿'],[-6,-12,'東側壓桿'],[-9,44,'橋面驗收點']]
const sumiWindLow=[[-79,164,'西側壓桿'],[0,95,'東側壓桿'],[-48,142,'木臺驗收點']]
const sumiWindFloor={...sumiCrossFloor,title:'協力穩固風口木橋'}
coastStory.push({
  ...coastStory.find(c=>c.sumiCross),
  title:'協力穩固風口木橋',sumiWind:true,
  story:'元泰：「第一隊商旅回報，木橋遇上陣風便會搖晃。請先到北院領取木楔，再找橋匠一同試壓。橋匠駐守西桿，你在東桿持續按壓兩秒；中途離開，壓力便會歸零。橋面平穩後，走到橋面驗收點。未達一百五十級，可在北院檢驗備用木臺。」',
  terrain:'原作地理：隆山四層至須彌山（Map 61 → 202，傳送點 444，Lv.150）。木橋、橋匠及試壓為《萬里商途》改編；不增設回程傳送。',
  ending:'元泰：「東西兩邊一同受力，木橋便不再偏斜。請把紀錄交給下一班橋匠，讓他們照此巡查。」',
  objective:'安排橋匠守西桿、持續按東桿兩秒，再驗收',
  reward:{silver:9800,hero:64000,troop:0,credit:12400}
})
const sumiInkHigh=[[-81,105,'橋匠唐霖 · 領乾拓紙'],[-9,44,'避濺石棚 · 封好紙筒'],[-6,-12,'驛簿臺 · 交付新拓本']]
const sumiInkLow=[[-79,164,'橋匠唐霖 · 領乾拓紙'],[0,123,'北院石棚 · 封好紙筒'],[0,95,'北院驛簿臺 · 交付新拓本']]
const sumiInkFloor={...sumiCrossFloor,title:'護住風口橋銘拓本'}
coastStory.push({
  ...coastStory.find(c=>c.sumiCross),title:'護住風口橋銘拓本',sumiInk:true,
  story:'元泰：「木橋驗收完了。橋匠唐霖想留一張橋銘拓本，讓下一班人知道哪片木板換過。到他那兒取紙，先在避濺石棚把拓紙封入紙筒，再交驛簿臺。從紅色濺水區抄近路會打濕未包好的拓紙，得回去換一張。未到 Lv.150 時，北院可辦同樣手續。」',
  terrain:'原作地理：隆山四層至須彌山（Map 61 → 202，傳送點 444，Lv.150）。橋銘、石棚與濺水區為《萬里商途》改編，不增設回程傳送。',
  ending:'唐霖：「拓紙乾爽，刻字也清楚。這一張收進驛簿，來年拆板時就不會只靠人記得。」',
  objective:'領拓紙、避濺水、於石棚封筒，再交驛簿臺',
  reward:{silver:9900,hero:65000,troop:0,credit:12500}
})
growth.dropNames['654'] ??= growth.equipment['654'].name
growth.dropNames['3506'] ??= '封印書'

// 通關後解鎖普通狩獵；唔會重新發主線獎勵或者重置主線。
const coastHunts = coastStory.slice(0, 2).map((mission, i) => ({
  coast: true, label: mission.name + '・巡獵', map: 45, tier: i, duration: 300 + 30 * i,
  monsters: mission.monsters, captain: {code: mission.bossCode, at: mission.bossAt},
  spawn: mission.spawn, rocks: mission.rocks, river: mission.river, mud: mission.mud, palette: mission.palette
}))
const availableHuntFields = () => {
  const fields = profile.coast.step >= coastHunts.length ? [...expeditionFields, ...coastHunts] : expeditionFields
  return fields.filter(field=>!field.requireLevel || grade(growth.experience,profile.heroExperience)>=field.requireLevel)
}


// 原作任務 72183–72187：主角 Lv.185、按次序挑戰五隻首領。
// 萬里商途每次巡獵只有一隻首領，故每關改為一殺，獎勵按本作進度調整。
const divineLevel = 185
const divineCredit = 2000
const divineExp = 600000
const divineTargets = [
  ['E49', '狂虎'], ['E81', '狂魔紅雀'], ['E82', '狂魔邪武'], ['E83', '狂魔惡龍'], ['E84', '黑魂魔']
].map(([code, name], i) => ({code, name, id: 72183 + i,
  field: expeditionFields.find(field => field.captain?.code === code)}))
const hunterTrainingGround = {...chapters[0], name: '新手軍營・獵人試煉', title: '獵人試煉', goal: 18, wait: 38}

const divineArcherLevel = 250
const divineArcherCredit = 8_000_000
// 試煉由《萬里商途》重新設計，唔複製原作任務或消耗材料。
const divineArcherGround = {...chapters[2], name: '霧林遺址', title: '神弓試煉', wait: 32, goal: 16, markers: [],
  monsters: ['M01', 'M20'], bossCode: 'E49', bossName: '試煉・狂虎', bossAt: [320, -105], bossHealth: 1200, bossDamage: 21}

const practiceSeconds = 30
const practiceGround = {name:'漢陽練習場', title:'30 秒輸出測試', wait: Infinity, goal: Infinity, spawn:[-45,40],
  markers:[], rocks:[], palette:['valleyFloor','valleyRough']}

function loadProfile() {
  // 遊戲設定：新存檔起始銀兩 2000，夠請兵同買雞肉
  const profile = {silver: 2000, unlocked: 0, mastery: 0}
  let saved
  try {
    saved = JSON.parse(localStorage.getItem(profileKey))
    for (const key of Object.keys(profile)) {
      if (Number.isSafeInteger(saved?.[key]) && saved[key] >= 0) profile[key] = saved[key]
    }
  } catch {}
  const progress = readGrowth(saved)
  const finished = progress.claimed.findLastIndex(Boolean)
  profile.unlocked = Math.max(profile.unlocked, finished + 1)
  profile.unlocked = clamp(profile.unlocked, 0, chapters.length - 1)
  const mall = {}
  for (const entry of mallCatalog) mall[entry.key] = Number.isSafeInteger(saved?.mall?.[entry.key]) && saved.mall[entry.key] > 0
    ? Math.min(entry.max ?? 999, saved.mall[entry.key]) : 0
  return {...profile, ...progress, ...readEquipment(saved, progress.roster), ...readJourney(saved), mall, board: readBoard(saved),
    deferUpgrades: saved?.deferUpgrades === true, autoPromote: saved?.autoPromote === true, seenPromoteTip: saved?.seenPromoteTip === true,
    seenTutorial: saved?.seenTutorial === true, reducedVfx: saved?.reducedVfx === true, compactSquadHud: saved?.compactSquadHud === true,
    coast: readCoastStory(saved, progress.claimed), seals: readSealContracts(saved?.seals, progress.roster), divine: readDivine(saved?.divine, progress.roster),
    heroJob: ['hunter', 'divineArcher'].includes(saved?.heroJob) ? saved.heroJob : 'starter',
    hunterTrialPassed: saved?.hunterTrialPassed === true || ['hunter', 'divineArcher'].includes(saved?.heroJob),
    heroTraits: sanitizeDivineTraits(saved?.heroTraits, saved?.heroJob, saved?.heroExperience),
    divineArcherTrialPassed: saved?.divineArcherTrialPassed === true || saved?.heroJob === 'divineArcher',
    hunterBowClaimed: saved?.hunterBowClaimed === true || (saved?.gearInventory?.[hunterBowId] ?? 0) > 0}
}

function readCoastStory(saved, claimed) {
  const value = saved?.coast
  const step = claimed[3] && Number.isSafeInteger(value?.step) ? clamp(value.step, 0, coastStory.length) : 0
  const accepted = claimed[3] === true && step < coastStory.length && value?.accepted === true
  const cleared = accepted && value?.cleared === true
  const deployed = cleared && Array.isArray(value?.deployed) ? [...new Set(value.deployed.filter(id =>
    typeof id === 'string' && Object.hasOwn(growth.units, id)))].slice(0, squadMax) : []
  const result = {step, accepted, cleared, deployed}
  const hearing = coastStory.findIndex(m=>m.riftHearing)
  const policy = ['close','watch'].includes(value?.hearingPolicy) ? value.hearingPolicy : null
  const checks = Number.isInteger(value?.hearingChecks) && value.hearingChecks>=0 && value.hearingChecks<=3 ? value.hearingChecks : 0
  if (step === hearing && accepted) {
    result.hearingChecks = checks
    result.cleared = cleared && checks===3 && Boolean(policy)
    if (result.cleared) result.hearingPolicy = policy
    result.deployed = []
  } else if (step>hearing && policy) result.hearingPolicy=policy
  return result
}

// Source #71666/#71667, MapNPC201 at native (8,63), nine tiles south of #126 landing (8,54).
const pirateNoticeSite = Object.freeze({x:58,y:387,radius:45})
// M90 has a verified neutral element, raw book resistances and XP, but no verified native level or drop probabilities.
growth.expeditionMonsterNames.M90 ??= '骷髏兵'
growth.monsterResists.M90 ??= {physical:50,magic:50}
growth.dropNames[4469] ??= '古銅錢（不可交易）'
growth.dropNames[7728] ??= '勇氣的證明（不可交易）'
const pirateNoticeQuests = [
  {id:71666,title:'[每日]探險海底洞窟(1)',cycle:'daily',level:1,nativePirate:true,monsters:[{code:'M57',name:'海賊',quantity:50}],rewards:{Credit:300,Exp:30000},items:{}},
  {id:71667,title:'[每日]探險海底洞窟(2)',cycle:'daily',level:1,nativePirate:true,previous:71666,monsters:[{code:'M63',name:'鐵鉤海賊',quantity:30}],rewards:{Credit:500,Exp:50000},items:{}},
  {id:71668,title:'[每日]探險海底洞窟(3)',cycle:'daily',level:1,nativePirate:true,previous:71667,monsters:[{code:'M90',name:'骷髏兵',quantity:30}],rewards:{Credit:1000,Exp:70000},items:{4469:1,7728:1}}
]
for(const q of pirateNoticeQuests){const old=boardQuest(q.id);if(old)Object.assign(old,q);else growth.boardQuests.push(q)}
let nativeResetSaveBase=null
try{nativeResetSaveBase=localStorage.getItem(profileKey)}catch{}
const profile = loadProfile()
let mode = 'loading', stageIndex = 0, run = null, pointer = null, camera = {x: -500, y: -280}
let freeField = null
const town = {player: makeActor('hero', townSpawn.x, townSpawn.y), goal: null, route: [], time: 0}
let guildLessonVisit = null
let hanWelcomeVisit = null
const activeChapter = () => run?.coastMission?.sumiCross&&run.northPass?.floor===202 ? (run.coastMission.sumiInk?sumiInkFloor:run.coastMission.sumiWind?sumiWindFloor:run.coastMission.sumiEscort?sumiEscortFloor:run.coastMission.sumiLamp?sumiLampFloor:run.coastMission.sumiWitness?sumiWitnessFloor:sumiCrossFloor) : run?.practice ? practiceGround : run?.secondTrial ? divineArcherGround : run?.hunterTrial ? hunterTrainingGround : run?.northPass?.floor===61 && !run?.coastMission?.yardAudit && !run?.coastMission?.sumiCross ? northPassFloor : run?.coastMission ?? freeField ?? chapters[stageIndex]
const awakenedYamantakaBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyV27-'+p)
const fireDragonNativeBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyT121-'+p)
const hangsammBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyT89-'+p)
const hangsammSkillArt=['t89FireRing','t89Bead1','t89Bead2','t89Bead3','t89BeadMerge','t89BeadBlast']
const yamantakaBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyT88-'+p)
const dollWindArt=['dollWindBreath1','dollWindBreath2','dollWindBreath3','dollWindBreath4']
const dollBreathArt=['dollDeathbreathFire','dollDeathbreathPoison','dollDeathbreathIce']
const baseKundariBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyT86-'+p)
const awakenedKundariBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyV29-'+p)
const awakenedYachaBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyV28-'+p)
const baseYachaBodies=['idle','move','attack','cast','down'].map(p=>'kingBodyT87-'+p)
const iceGunggiRainArt=Array.from({length:6},(_,i)=>'iceGunggiRain'+(i+1))
const normalProjectiles = {
  iceGunggiBasic:{sprite:'needle',directional:true,speed:525,air:true,impact:null},
  gunggiBasic:{sprite:'needle',directional:true,speed:525,air:true,impact:null},
  dochulBasic:{sprite:'needle',directional:true,speed:690,air:true,impact:null},
  dollBasic:{sprite:'paralysisShot',frames:4,air:true,impact:null},
  arrow: {air: true, impact: null},
  shot: {sprite: 'gunBullet', speed: 820, air: true, impact: null},
  budaFire: {sprite: 'paralysisShot', frames: 4, impact: null},
  paralysis: {sprite: 'paralysisShot', frames: 4, air: true, halt: true, impact: null},
  snowSpiritBasic: {sprite:'paralysisShot',frames:4,air:true,impact:null},
  iceGolem: {sprite: 'paralysisShot', frames: 4, air: true, halt: true, impact: null},
  cannon: {sprite: 'quakeShell', speed: 420, impact: 'cannonHit', impactTime: 2.3, impactFrames: 16},
  farangi: {sprite: 'quakeShell', first: 10, speed: 405, impact: 'farangiHit', impactTime: 1.294},
  quake: {sprite: 'quakeShell', frames: 2, speed: 420, impact: null},
  turtle: {sprite: 'turtleFireball', frames: 15, directional: true, impact: null},
  thunder: {sprite: 'novaBolt', frames: 11, directional: true, impact: 'novaHit', impactTime: .288},
  poisonIce: {sprite: 'poisonIceBullet', frames: 11, directional: true, impact: 'poisonIceHit', impactTime: 3.738},
  catapult: {sprite: 'catapultStone', frames: 11, directional: true, speed: 415},
  fireDragon: {sprite: 'fireDragonMissile', frames: 9, directional: true, attack2: true,
    speed: 415, impact: 'fireDragonHit', impactTime: 2.731},
  phoenix: {sprite: 'phoenixFeather', directional: true},
  jumong: {sprite: 'thunderMissile', frames: 15, directional: true, scale: 1, speed: 690, air: true},
  dart: {sprite: 'dart', frames: 4, speed: 720, impact: null},
  needle: {sprite: 'needle', directional: true, speed: 690, impact: null},
  elderCactus: {sprite:'needle',directional:true,speed:620,air:true,impact:null},
  windBeeNeedle: {sprite:'needle',directional:true,speed:690,air:true,impact:null},
  cannonJ: {sprite: 'cannonJBullet', first: 1, frames: 29, speed: 690, impact: null}
}

const saveTimeKey = profileKey + ':at'
let cloudPushTimer = null
const localSaveTime = () => Number(localStorage.getItem(saveTimeKey)) || 0
function pushCloudSave() {
  clearTimeout(cloudPushTimer)
  cloudPushTimer = null
  if (!window.CloudArt?.enabled || !window.CloudArt.email) return
  try { window.CloudArt.pushSave(JSON.parse(localStorage.getItem(profileKey)), localSaveTime()).catch(() => {}) } catch {}
}
async function syncCloudSave() {
  if (!window.CloudArt?.enabled) return
  try {
    const remote = await window.CloudArt.pullSave()
    const local = localSaveTime()
    if (remote && remote.at > local && !sessionStorage.getItem('openroad-cloud-pulled')) {
      localStorage.setItem(profileKey, JSON.stringify(remote.data))
      localStorage.setItem(saveTimeKey, String(remote.at))
      sessionStorage.setItem('openroad-cloud-pulled', '1')
      location.reload()
      return new Promise(() => {})
    }
    if (localStorage.getItem(profileKey) && (!remote || local > remote.at)) {
      if (!local) localStorage.setItem(saveTimeKey, String(Date.now()))
      pushCloudSave()
    }
  } catch {}
}
addEventListener('visibilitychange', () => {
  if (!document.hidden) return
  clearMovementInput()
  if (cloudPushTimer) pushCloudSave()
  // 切去背景自動暫停，返嚟唔會蝕時間
  if (mode === 'play') pause()
})

function save() {
  try {
    const value=JSON.stringify(profile)
    localStorage.setItem(profileKey,value)
    nativeResetSaveBase=value
    localStorage.setItem(saveTimeKey, String(Date.now()))
  } catch {}
  if (window.CloudArt?.enabled && !cloudPushTimer) cloudPushTimer = setTimeout(pushCloudSave, 4000)
  get('silver').textContent = '銀兩 ' + profile.silver
  get('credit').textContent = '信用 ' + creditLevel(profile)
}

function viewFor(direction) {
  return {group: direction > 4 ? 8 - direction : direction, flip: direction > 4}
}

function directionFor(dx, dy) {
  return (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 6) % 8
}

function setDock(tab) {
  get('dock').hidden = !tab
  for (const id of dockTabs) get(id)?.setAttribute('aria-pressed', String(id === tab))
}

let panelKeyboardNavigation = false
let panelReturnFocus = null
document.addEventListener('keydown', event => {
  if (['Tab', 'Enter', ' ', 'Escape'].includes(event.key)) panelKeyboardNavigation = true
  if (event.key !== 'Tab' || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return
  const scrim = get('scrim'), dock = get('dock')
  if (scrim.hidden) return
  const selector = 'button, a[href], input:not([type=hidden]), select, textarea, [tabindex]'
  const targets = [scrim, ...(!dock.hidden ? [dock] : [])].flatMap(root =>
    [...root.querySelectorAll(selector)].filter(el => el.tabIndex >= 0 &&
      !el.matches(':disabled') && !el.closest('[hidden], [inert]') &&
      el.getClientRects().length && getComputedStyle(el).visibility === 'visible'))
  if (!targets.length) return
  const current = targets.indexOf(document.activeElement)
  const edge = event.shiftKey ? 0 : targets.length - 1
  if (current >= 0 && current !== edge) return
  // Keep game shortcuts behind the overlay out of the Tab order; the visible camp dock belongs to the panel.
  event.preventDefault()
  targets[event.shiftKey ? targets.length - 1 : 0].focus()
}, true)
document.addEventListener('pointerdown', () => { panelKeyboardNavigation = false }, true)
document.addEventListener('click', event => {
  if (event.target instanceof Element && event.target.closest('button')) panelKeyboardNavigation = event.detail === 0
}, true)
function focusPanelTitle() {
  if (!panelKeyboardNavigation) return
  const title = get('panelTitle')
  title.tabIndex = -1
  title.focus({preventScroll: true})
}

function panel(title, text, options = [], tab = null, speaker = null) {
  if (get('scrim').hidden) panelReturnFocus = document.activeElement
  clearMovementInput()
  get('battleToast').hidden = true
  get('lootToast').hidden = true
  setDock(tab)
  get('fieldSquad').hidden = true
  get('townSpots').hidden = true
  get('townHint').hidden = true
  canvas.closest('main').dataset.mode = tab ? 'camp' : mode
  get('bossBar').hidden = true
  get('panelTitle').textContent = title
  get('panelText').textContent = text
  get('panelExtra').replaceChildren()
  get('panelExtra').hidden = true
  const portrait = get('speakerPortrait')
  portrait.hidden = !art.beginnerNpcPortraits?.frames[speaker]
  if (!portrait.hidden) {
    const surface = portrait.getContext('2d')
    surface.clearRect(0, 0, 80, 80)
    frame('beginnerNpcPortraits', speaker, 40, 80, 1, false, surface)
  }
  get('actions').replaceChildren(...options.map(({label, detail, unit, item, glyph, field, cardGroup, click, disabled}) => {
    const button = document.createElement('button')
    button.type = 'button'
    const text = document.createElement('span')
    if (cardGroup) button.dataset.cardGroup = cardGroup
    text.append(label)
    if (detail) {
      const meta = document.createElement('small')
      meta.textContent = detail
      text.append(meta)
    }
    if (unit) {
      const portrait = document.createElement('canvas')
      portrait.width = portrait.height = 96
      portrait.setAttribute('aria-hidden', 'true')
      drawUnitPortrait(portrait, unit)
      button.append(portrait)
    }
    if (field) {
      button.classList.add('destination-card')
      button.append(expeditionCover(field))
    }
    if (item) button.append(itemIcon(item))
    if (glyph) button.append(iconCanvas(...glyph))
    button.append(text)
    button.disabled = disabled ?? false
    button.addEventListener('click', () => { sound('click'); click() })
    return button
  }))
  get('scrim').hidden = false
  // Start each new panel at its title. List-return handlers can restore their own position afterwards.
  get('actions').closest('.sheet').scrollTop = 0
  focusPanelTitle()
}

function enterTown() {
  const restoreTownFocus = panelKeyboardNavigation && !get('scrim').hidden && panelReturnFocus !== null
  const townReturnTarget = panelReturnFocus
  panelReturnFocus = null
  town.questTravel = null
  guildLessonVisit = null
  hanWelcomeVisit = null
  if (marketWalk) {
    marketWalk = null
    get('townSpots').replaceChildren()
    get('townGuide').textContent='城內指引'
    Object.assign(town.player, {x:townStops[1].x+32,y:townStops[1].y})
  }
  rememberSkillArt()
  bgm('camp')
  if (run) {
    Object.assign(town.player, townSpawn)
    setAction(town.player, 'idle')
  }
  run = null
  freeField = null
  mode = 'town'
  loadHeroPortraits()
  town.goal = null
  town.route = []
  townWalkStatus()
  clearMovementInput()
  canvas.closest('main').dataset.mode = 'town'
  get('routeName').textContent = '新手村 · ' + growth.quests[0].map
  get('scrim').hidden = true
  for (const id of ['hud', 'hint', 'bossBar', 'fieldSquad', 'battleToast', 'lootToast', 'joystick']) get(id).hidden = true
  setDock('town')
  const spots = get('townSpots')
  if (!spots.childElementCount) {
    for (const station of townStops) {
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = station.label
      button.addEventListener('click', () => visitStation(station))
      spots.append(button)
    }
  }
  markNextStation(spots)
  spots.hidden = false
  get('townHint').hidden = false
  syncTownRouteControl()
  fit()
  save()
  if (restoreTownFocus) {
    const target = townReturnTarget instanceof HTMLButtonElement && !townReturnTarget.disabled &&
      !townReturnTarget.closest('[hidden], [inert]') && townReturnTarget.getClientRects().length
      ? townReturnTarget : get('townGuide')
    target.focus({preventScroll: true})
  }
}

// 下一步要搵嘅 NPC 名牌頂加「！」；告示板有任務可以覆命就加「？」
function townMainStation() {
  const quest = growth.quests[profile.journeyStep]
  if (!quest) return null
  const status = profile.acceptedQuest === quest.id ? questStatus(quest) : null
  return (!status || status.done ? townStops[instructorIndex(quest)] : townStops[status.station ?? instructorIndex(quest)]) ?? null
}

function markNextStation(spots) {
  const next = townMainStation()
  const boardReady = growth.boardQuests.some(boardQuestDone)
  ;[...spots.children].forEach((button, i) => {
    const stop = townStops[i]
    button.dataset.mark = stop === next ? '！' : stop.id === 'MAPNPC1199' && boardReady ? '？' : ''
  })
}

const tutorialPages = [
  ['行路同戰鬥', '拖住畫面任何位置就係搖桿，主角會行向你拖嘅方向。\n主角會自動擲石，傭兵會自動攻擊同放技能，你主要負責走位同執經驗珠（藍色小點）。'],
  ['傭兵同局內轉職', '傭兵頭像喺畫面底。局內升級夠咗，頭像右上角會出「轉」字，撳頭像就可以轉職。\n轉職後攻擊、體力同技能都會大升，係過關嘅關鍵；暫停畫面可以開「夠級自動轉職」。'],
  ['升級同強化卡', '執夠經驗珠就升級，揀一張今局強化卡（大部分係強化傭兵）。\n唔想被截停，可以揀「暫存，遲啲揀」，之後撳上面「強化」一次過揀。'],
  ['任務同傳送', '同韓逸傾偈接任務，殺怪任務會寫明去邊張地圖。\n打夠目標，上面會出「覆命」掣，撳咗就結算返村。下一步要搵嘅 NPC 名牌頂會有「！」。']
]

function recruitTutorial() {
  const free = squadLimitFor(profile) - profile.squad.length
  panel('出戰前 · 請兵', '第一場戰鬥之前，先將隊伍請滿。\n而家出戰隊伍 ' + profile.squad.length + '/' + squadLimitFor(profile) +
    '，仲可以請 ' + free + ' 個傭兵。請兵每個大約 80～200 銀兩，你而家有 ' + profile.silver + ' 銀兩。\n' +
    '近戰兵企前擋怪，遠程兵（弓手）喺後面輸出，兩樣都要有。請完撳「返回任務」去北郊。', [
    {label: '去請兵', detail: '朝鮮傭兵', click: () => recruitHall('soldier', 1)},
    {label: '遲啲先，返回任務', click: () => journeyDesk()}], 'storyTab', townStops[0].portrait)
}

function showTutorial(page = 0, done = () => journeyDesk()) {
  const [title, text] = tutorialPages[page]
  panel('玩法講解 ' + (page + 1) + '/' + tutorialPages.length + ' · ' + title, text, [
    page + 1 < tutorialPages.length ? {label: '下一頁', click: () => showTutorial(page + 1, done)}
      : {label: '明白，開始', click: () => { profile.seenTutorial = true; save(); done() }},
    ...(page ? [{label: '上一頁', click: () => showTutorial(page - 1, done)}] : [])
  ], 'storyTab', townStops[0].portrait)
}

let townWalkStatusTimer
function townWalkStatus(station=null, result='') {
  const status = get('townWalkStatus')
  if (!status) return
  clearTimeout(townWalkStatusTimer)
  const text = !station || marketWalk ? '' :
    result === 'blocked' ? '未能走到' + station.label + '。請沿道路移動後重試。' :
    result === 'stopped' ? '已停止前往' + station.label + '。' :
    '正步行前往' + station.label + '。'
  status.textContent = text
  if (result && text) townWalkStatusTimer = setTimeout(() => {status.textContent = ''}, 3800)
}

function syncTownRouteControl() {
  const control = get('stopTownRoute')
  if (!control) return
  const goal=marketWalk?.goal??town.goal
  const returnTownFocus = !goal && document.activeElement === control
  control.hidden = !goal
  if (goal) {
    control.setAttribute('aria-label', '停止前往' + goal.label)
    control.setAttribute('aria-keyshortcuts', 'X')
    control.title = '停止行走（X）'
  } else {
    if (returnTownFocus && mode === 'town' && get('scrim').hidden)
      get('townGuide').focus({preventScroll: true})
    control.removeAttribute('aria-label')
    control.removeAttribute('aria-keyshortcuts')
    control.removeAttribute('title')
  }
}

function stopTownRoute(result='') {
  if (result === 'stopped' || result === 'blocked') townWalkStatus(town.goal, result)
  else townWalkStatus()
  town.nativePeaceTravel = null
  town.questTravel = null
  town.goal = null
  town.route = []
  syncTownRouteControl()
}

get('stopTownRoute')?.addEventListener('click', () => {
  if (mode==='town' && marketWalk?.goal) {
    marketWalk.goal=null
    syncTownRouteControl()
    setAction(town.player,'idle')
    get('townGuide').focus({preventScroll:true})
    return
  }
  if (mode !== 'town' || !town.goal) return
  const index = townStops.indexOf(town.goal)
  stopTownRoute('stopped')
  setAction(town.player, 'idle')
  const destination = get('townSpots').children[index]
  const focusTarget = destination && !destination.hidden ? destination : get('townGuide')
  focusTarget.focus({preventScroll:true})
})

function closeTownGuide(station = null) {
  mode = 'town'
  get('scrim').hidden = true
  canvas.closest('main').dataset.mode = 'town'
  setDock('town')
  get('townSpots').hidden = false
  get('townHint').hidden = false
  if (panelKeyboardNavigation) get('townGuide').focus({preventScroll:true})
  if (station) visitStation(station)
}

get('townGuide').addEventListener('click', () => {
  if (mode !== 'town') return
  if(marketWalk)return marketTownGuide()
  mode = 'townGuide'
  const next = townMainStation()
  panel("城內指引", (next ? "第一項是當前主線的下一站。到達後才能與對方交談。\n" : "") +
    "選擇地點後沿城內道路步行；亦可拖曳畫面自行移動。步行到設施旁，可按 E 互動。", [
    ...(next ? [{label: "主線下一步 · " + next.label, detail: "步行前往", click: () => closeTownGuide(next)}] : []),
    ...townStops.filter(station => station !== next).map(station => ({label: station.label, detail: "步行前往", click: () => closeTownGuide(station)})),
    {label: "返回城內", click: () => closeTownGuide()}
  ])
})

function nearbyCampStation() {
  if (mode !== 'town' || marketWalk || town.goal) return null
  let closest = null, best = Infinity
  for (const station of townStops) {
    const gap = distance(town.player, station)
    if (gap <= 39 && gap < best) { closest = station; best = gap }
  }
  return closest
}

function visitStation(station) {
  if (mode !== 'town') return
  if(station!==townStops[1])town.questTravel=null
  if(station!==townStops[4])town.nativePeaceTravel=null
  if (distance(town.player, station) > 39) {
    town.route = findTownRoute(town.player, station)
    town.goal = town.route.length ? station : null
    townWalkStatus(station, town.goal ? '' : 'blocked')
    syncTownRouteControl()
    return
  }
  const quest=town.questTravel
  const peace=town.nativePeaceTravel
  stopTownRoute()
  if(station===townStops[4]&&peace){nativePeaceDesk(peace.page);return}
   if(station===townStops[1]&&raccoonLessonPending())raccoonLessonTravel()
  else if(station===townStops[1]&&beginnerBanditPending())beginnerBanditTravel()
  else if(station===townStops[1]&&wokouLessonPending())wokouLessonTravel()
  else if(station===townStops[1]&&westRoadLessonPending())westRoadLessonTravel()
  else if(station===townStops[1]&&shoreLessonPending())shoreLessonTravel()
  else if(station===townStops[1]&&rationPracticeActive(quest))rationPracticeTravel(quest)
  else if(station===townStops[1]&&originalQuestHuntPending(quest))expeditionDesk({...quest,returnTo:questJournal,returnLabel:'返回任務簿'})
  else station.open()
}

// Source Map0 town IDs, positions, and first stock IDs; the legible walkable district is an OpenRoad adaptation.
const marketMapArt='gyeonggiMarketMap0Original'
const marketMapScale=8
const marketMapOrigin={x:2460,y:855}
const marketMapCrop={x:2360,y:795,w:180,h:132}
function marketProject(cx,cy){
  return {x:(2000+cx-cy-marketMapOrigin.x)*marketMapScale,
    y:((cx+cy)/2-marketMapOrigin.y)*marketMapScale}
}
const marketTowns=[
 ['KY000001','漢陽',1098,624,[19,140,23]], ['KY000002','水原',1106,652,[391,76,312]],
 ['KY000003','開城',1064,591,[188,193,191]], ['KY000004','江華',1058,620,[82,199,190]],
 ['KY000005','仁川',1077,634,[246,432,71]]
].map(([id,label,cx,cy,stock])=>({id,label,...marketProject(cx,cy),stock}))
const marketGoods={19:'馬肉脯',140:'雞肉',23:'魚乾',391:'竹槍',76:'短槍',312:'長槍',188:'熊皮甲',193:'松木甲',191:'竹甲',82:'牛皮甲',199:'馬皮甲',190:'虎皮甲',246:'彈弓',432:'短弓',71:'貊弓'}
const suwonArmsMarket=marketTowns.find(t=>t.id==='KY000002')
const marketArrival={id:'return',label:'漢陽集合處',...marketProject(1106,625)}
// #50006 QuestText 24198–24199; KY000001 (1098,624) is the city marker, not an exact hall door.
const recruit121Station={...marketTowns[0],id:'hanyang-recruit-121',label:'漢陽 · 訓練所'}
const recruit121Quest=()=>growth.quests[profile.journeyStep]?.id===50006&&profile.acceptedQuest===50006
const marketStations=[...marketTowns,marketArrival]
const market121Radius=()=>marketWalk?.errand==='recruit121'?26:36
const marketSessionStations=()=>marketWalk?.errand==='recruit121'?[recruit121Station,marketArrival]:marketWalk?.errand==='bamboo'?[suwonArmsMarket,marketArrival]:marketStations
let marketWalk=null
function marketQuestActive(){return profile.acceptedQuest===50008&&growth.quests[profile.journeyStep]?.id===50008}
const marketAllVisited=()=>profile.marketVisits.length===marketTowns.length
// #50008 QuestText 24221–22: only visited towns have goods records.
const surveyedMarketEntryIds=()=>[...new Set([...(profile.marketArchives??[]),...profile.marketVisits])]
function marketNotebook(back=questJournal,pick=null){
 const ids=surveyedMarketEntryIds(), town=marketTowns.find(t=>t.id===pick&&ids.includes(t.id))
 const title='京畿 · 已抄錄貨簿'
 journalPanel(title,(town?town.label+' · '+town.stock.map(id=>marketGoods[id]).join('、')+'。':'已保留 '+ids.length+'／5 座城鎮的到訪抄錄。')+
   '\n此處不是即時行情，也不會交易或移動；未抄錄的鎮不顯示貨品。',[
   ...marketTowns.map(m=>({label:m.label,detail:m===town?'目前查閱':ids.includes(m.id)?'已抄錄 · 查看原作貨品':'未有到訪抄錄',
     disabled:m===town||!ids.includes(m.id),click:()=>{
       if(get('panelTitle').textContent===title&&surveyedMarketEntryIds().includes(m.id))marketNotebook(back,m.id)
     }})),
   {label:'返回',click:back}
 ])
}
function marketQuestDone(){return profile.marketPriceChecked||(marketAllVisited()&&profile.marketSurveyReturned)}
const marketClerkNearby=()=>distance(town.player,townStops[1])<=39
function marketTravelDesk(){
 const resume=profile.marketSurveyAway&&profile.marketVisits.length>0
 if(!marketQuestActive()||marketQuestDone()||!marketClerkNearby())return expeditionDesk()
 panel('移動管理員 · 五鎮查價','本次外出由移動管理員送往漢陽。抵達後須步行前往五個商鎮查閱貨簿，再走回漢陽集合處。\n原作交通收費 3,000 兩；本作訓練路線免收費，以免舊存檔無法續行。商鎮位置與貨品取自原作，步行地形及回營接應為本作改編。',[
   {label:resume?'續行 · 恢復上次查帳處':'從漢陽開始查訪',click:enterMarketWalk},
   {label:'其他遠行',click:()=>expeditionDesk()},
   {label:'留在新手村',click:enterTown}
 ],'storyTab',townStops[1].portrait)
}
const bambooMarketQuest=()=>growth.quests[profile.journeyStep]?.id===50005&&profile.acceptedQuest===50005
const bambooMarketPending=()=>bambooMarketQuest()&&profile.bamboo<1
const bambooMarketReturn=()=>bambooMarketQuest()&&profile.bambooMarketReturn===true&&profile.bamboo>0
const bambooMarketPrice=500 // OpenRoad price; native stock ID only, not a claim about historical market price.
const marketWalkQuestValid=()=>marketWalk?.errand==='recruit121'?recruit121Quest():marketWalk?.errand==='bamboo'?bambooMarketQuest():marketQuestActive()
function bambooMarketTravel(){
 if(!(bambooMarketPending()||bambooMarketReturn())||!marketClerkNearby()||marketWalk)return false
 mode='bambooMarketTravel'
 panel('敬辰 · 水原購槍',bambooMarketReturn()?'已保存水原交貨記錄。請由原位續行，步行回漢陽會合處，再返回軍營。':'原作列水原為竹槍的販售地。由漢陽下車，再步行至水原兵器店；買妥後先走回漢陽集合處，再回軍營沿路向韓逸覆命。城鎮與貨品見原作資料；步道、回程接應及免車資為本作改編。',[
  {label:bambooMarketReturn()?'續行 · 返回水原兵器店外':'乘接應前往漢陽',click:()=>enterMarketWalk('bamboo')},
  {label:'查看其他遠行',click:()=>expeditionDesk()},
  {label:'留在新手村',click:enterTown}
 ],'storyTab',townStops[1].portrait)
 return true
}
function enterMarketWalk(errand='survey'){
 const bamboo=errand==='bamboo', recruit=errand==='recruit121'
 if(marketWalk||!marketClerkNearby()||(recruit?mode!=='expedition'||!recruit121Quest()||questStatus(growth.quests[profile.journeyStep]).done:bamboo?mode!=='bambooMarketTravel'||!(bambooMarketPending()||bambooMarketReturn()):!marketQuestActive()||marketQuestDone()))return
 const checkpoint = bamboo&&bambooMarketReturn()?suwonArmsMarket:!bamboo&&!recruit&&profile.marketSurveyAway
   ? marketTowns.find(t=>t.id===profile.marketVisits.at(-1))??marketArrival : marketArrival
 if(!bamboo&&!recruit)profile.marketSurveyAway=true
 const spots=get('townSpots');spots.replaceChildren()
 marketWalk={goal:null,errand}; mode='town'
 requestSkillArt(marketMapArt)
  Object.assign(town.player,{x:checkpoint.x,y:checkpoint.y}); setAction(town.player,'idle')
 town.goal=null;town.route=[];clearMovementInput()
  canvas.closest('main').dataset.mode='town';setDock(null)
  get('scrim').hidden=true;spots.hidden=false;get('townHint').hidden=false
 for(const station of marketSessionStations()){
   const b=document.createElement('button');b.type='button';b.textContent=station.label
   b.addEventListener('click',()=>marketInteract(station));spots.append(b)
 }
 get('townGuide').textContent='商路指引'; marketHeader(); syncTownRouteControl(); fit(); save()
}
function marketHeader(){
 const n=profile.marketVisits.length
 const source=art[marketMapArt]?.bitmaps ? '原作底圖 · 改編步道' : '改編簡圖'
 const recruit=marketWalk?.errand==='recruit121'
 const value='京畿商路 · '+source+(recruit?' · 漢陽招募':marketWalk?.errand==='bamboo'?' · '+(profile.bamboo?'返回漢陽會合處':'前往水原兵器店'):' · 貨簿 '+n+'/5')
 if(get('routeName').textContent!==value)get('routeName').textContent=value
}
function nearbyMarketStation(){
 if(mode!=='town'||!marketWalk||marketWalk.goal||!marketWalkQuestValid()||!get('scrim').hidden)return null
 const stops=marketSessionStations()
 let nearest=null,best=Infinity
 for(const stop of stops){
   const gap=distance(town.player,stop)
   if(gap<=market121Radius()&&gap<best){nearest=stop;best=gap}
 }
 return nearest
}
function marketTownGuide(){
 if(!marketWalk||!marketWalkQuestValid())return
 mode='marketGuide'
 const bamboo=marketWalk.errand==='bamboo',recruit=marketWalk.errand==='recruit121'
 const choices=marketSessionStations().map(q=>({label:q.label,detail:recruit?'步行抵達才可互動':bamboo?
   (q===marketArrival?'步行返回軍營接應處':'步行前往兵器店 · 抵達才可購買'):q===marketArrival
   ?(marketAllVisited()?'五冊齊備 · 步行會合':'步行前往接應處')
   :(profile.marketVisits.includes(q.id)?'已抄錄 · 步行重訪':'步行前往 · 到場方可抄錄'),
   click:()=>{resumeMarketWalk();marketInteract(q)}}))
 choices.push({label:'返回商路',click:resumeMarketWalk})
 panel('京畿商路 · 步行導覽',bamboo?'這裡只標記步行目的地。須到水原才能購買竹槍；接應人在漢陽等候。步行至目的地附近後，可按 E 互動。':'這裡只標記步行目的地。步行至目的地附近後，可按 E 查閱貨簿或與接應人會合。',choices,'storyTab')
}
// Native Map0 KY000002 stock + weapon.txt #391/#76/#312: Min.Dam, Max.Dam, Weight, Req.Lv., AttackRange.
const suwonSpearRows=[
  {id:391,low:1,high:2,weight:10,level:2,range:1},
  {id:76,low:6,high:8,weight:18,level:8,range:1},
  {id:312,low:12,high:17,weight:24,level:16,range:1}
]
function compareSuwonSpears(walk,station,order){
  const near=()=>marketWalk===walk&&station===suwonArmsMarket&&bambooMarketQuest()&&distance(town.player,station)<=36&&!get('scrim').hidden
  if(!near())return
  const title='水原兵器店 · 比較三種槍'
  const current=()=>near()&&get('panelTitle').textContent===title
  const rows=[...suwonSpearRows].sort((a,b)=>order==='damage'?b.high-a.high:a.weight-b.weight)
  const heroLevel=grade(growth.experience,profile.heroExperience)
  const text=['按'+(order==='damage'?'原作攻擊上限（由高至低）':'原作重量（由輕至重）')+'排列。曹鐵西目前 Lv. '+heroLevel+'。',
    ...rows.map(o=>marketGoods[o.id]+' #'+o.id+'：攻擊 '+o.low+'–'+o.high+'，重量 '+o.weight+'，需求 Lv. '+o.level+
      '（'+(heroLevel>=o.level?'已達等級':'等級未達')+'），原作距離欄 '+o.range+'。'),
    '三槍的原作距離欄相同；「長槍」不代表此欄的數值更高。此處只比較原作物品資料，不會購買、裝備或改變本作戰鬥數值。韓逸只收竹槍。']
  panel(title,text.join('\n'),[
    {label:'按重量比較',disabled:order==='weight',click:()=>{if(current())compareSuwonSpears(walk,station,'weight')}},
    {label:'按攻擊上限比較',disabled:order==='damage',click:()=>{if(current())compareSuwonSpears(walk,station,'damage')}},
    {label:'返回水原貨架',click:()=>{if(current()){resumeMarketWalk();marketInteract(station)}}}
  ],'storyTab')
}
// #50005: preserve the original single #391 hand-in. The relay is an OpenRoad adaptation.
function bamboo124Handoff(walk){
 if(marketWalk!==walk||!bambooMarketReturn()||get('scrim').hidden||distance(town.player,suwonArmsMarket)>36)return
 const title='水原兵器店 · 竹槍交收'
 const here=()=>marketWalk===walk&&bambooMarketReturn()&&!get('scrim').hidden&&get('panelTitle').textContent===title&&distance(town.player,suwonArmsMarket)<=36
 panel(title,'已收取竹槍 #391 一把。本作已保存買槍記錄。請把槍帶回漢陽集合處；這裡不會交付給韓逸，也不會再扣款。',[
  {label:'循路步行回漢陽集合處',click:()=>{if(here()){resumeMarketWalk();marketInteract(marketArrival)}}},
  {label:'留在水原路上',click:()=>{if(here())resumeMarketWalk()}}
 ],'storyTab')
}
function marketInteract(station){
 if(!marketWalk||!marketWalkQuestValid()||!marketSessionStations().includes(station)||!get('scrim').hidden)return
 if(distance(town.player,station)>market121Radius()){marketWalk.goal=station;syncTownRouteControl();return}
 marketWalk.goal=null;syncTownRouteControl();clearMovementInput();setAction(town.player,'idle')
 if(marketWalk.errand==='recruit121'){
   if(station===recruit121Station)return recruitHall('soldier',cityHalls[0].nation)
   const walk=marketWalk
   return panel('漢陽會合處','沿接應路線返回新手軍營。招募名冊會保留；這裡不交任務。',[
    {label:'由接應返回軍營',click:()=>{if(marketWalk===walk&&recruit121Quest()&&!get('scrim').hidden&&distance(town.player,marketArrival)<=market121Radius())goToStation(0)}},
    {label:'繼續沿路步行',click:resumeMarketWalk}
   ],'storyTab')
 }
 if(marketWalk.errand==='bamboo'){
   const walk=marketWalk
   if(station===marketArrival){
     return panel('漢陽會合處',profile.bamboo?'已備竹槍。返回軍營後，請根據道路指引向韓逸覆命。':'尚未購槍，仍可先回軍營，稍後再來。',[
       {label:'由接應返回',click:()=>{
         if(marketWalk!==walk||!bambooMarketQuest()||get('scrim').hidden||get('panelTitle').textContent!=='漢陽會合處'||distance(town.player,station)>36)return
         const ready=bambooMarketReturn()
         profile.bambooMarketReturn=false
         if(ready)goToStation(0);else enterTown()
         save()
       }},
       {label:'繼續步行',click:resumeMarketWalk}
     ],'storyTab')
   }
   if(station!==suwonArmsMarket)return panel(station.label+' · 商路歇腳處','這趟差事的竹槍由水原兵器店販售。',[
     {label:'返回商路',click:resumeMarketWalk}
   ],'storyTab')
   const current=()=>marketWalk===walk&&bambooMarketQuest()&&!get('scrim').hidden&&get('panelTitle').textContent==='水原兵器店'&&distance(town.player,station)<=36
   return panel('水原兵器店','貨架上陳列竹槍、短槍及長槍。竹槍為原作貨品 #391；'+bambooMarketPrice+' 兩是本作定價。'+
     (profile.bamboo?'\n您已有竹槍，請返回漢陽會合處。':'\n可買一把，交予韓逸查驗。'),[
     ...(bambooMarketPending()?[{label:'購買竹槍',detail:bambooMarketPrice+' 銀兩',disabled:profile.silver<bambooMarketPrice,click:()=>{
       if(!current()||!bambooMarketPending()||profile.silver<bambooMarketPrice)return
       profile.silver-=bambooMarketPrice
       profile.bamboo+=1
       profile.bambooMarketReturn=true
       save();bamboo124Handoff(walk)
     }}]:[]),
     ...(bambooMarketReturn()?[{label:'查看竹槍交收及回程',click:()=>{if(current())bamboo124Handoff(walk)}}]:[]),
     {label:'比較三種槍（可略）',detail:'查原作攻擊、重量、距離和所需等級；不會交易。',click:()=>{if(current())compareSuwonSpears(walk,station,'weight')}},
     {label:'返回商路',click:resumeMarketWalk}
   ],'storyTab')
 }
 if(station===marketArrival){
   const walk=marketWalk, complete=marketAllVisited()
   panel('漢陽會合處',complete?'五冊齊備。循本作接應路線返回新手軍營，再親自向韓逸交報。':'尚未查齊五冊。若暫時返回，已抄錄的貨簿仍會保留。',[
     {label:'由接應返回',click:()=>{
       if(marketWalk!==walk||!marketQuestActive()||distance(town.player,marketArrival)>36)return
       if(marketAllVisited())profile.marketSurveyReturned=true
       profile.marketSurveyAway=false
       enterTown()
     }},{label:'繼續步行',click:resumeMarketWalk}
   ],'storyTab')
   return
 }
  const visited=profile.marketVisits.includes(station.id)
 panel(station.label+' · 貨簿','貨簿所列：'+station.stock.map(id=>marketGoods[id]).join('、')+'。此處只抄錄貨品，並不交易。'+(visited?'\n此鎮已記錄，再看不增加進度。':''),[
   {label:visited?'返回商路':'抄錄此鎮貨簿',click:()=>{
     if(!marketWalk||!marketQuestActive()||distance(town.player,station)>36)return
     if(!profile.marketVisits.includes(station.id)){profile.marketVisits.push(station.id);save()}
     resumeMarketWalk()
   }}
 ])
}
function resumeMarketWalk(){
 if(!marketWalk)return
 const restoreGuide=panelKeyboardNavigation&&!get('scrim').hidden
 mode='town';canvas.closest('main').dataset.mode='town';setDock(null)
 get('scrim').hidden=true;get('townSpots').hidden=false;get('townHint').hidden=false;marketHeader();syncTownRouteControl()
 if(restoreGuide)get('townGuide').focus({preventScroll:true})
}
function updateMarketWalk(dt){
 if(!get('scrim').hidden||mode!=='town')return
 const p=town.player,[ix,iy]=movement(),g=marketWalk.goal
 const vx=ix||iy?ix:g?g.x-p.x:0,vy=ix||iy?iy:g?g.y-p.y:0
 if((ix||iy)&&marketWalk.goal){marketWalk.goal=null;syncTownRouteControl()}
 const d=Math.hypot(vx,vy)
 if(d>.01){
   const step=g&&!(ix||iy)?Math.min(d,dt*225)/d:dt*225/Math.max(1,d)
   p.x=clamp(p.x+vx*step,-370,380);p.y=clamp(p.y+vy*step,-350,355)
   p.direction=directionFor(vx,vy);setAction(p,'move')
 }else setAction(p,'idle')
 if(marketWalk.goal&&distance(p,marketWalk.goal)<=market121Radius())marketInteract(marketWalk.goal)
 const next=marketWalk.goal||(marketWalk.errand==='recruit121'?(questStatus(growth.quests[profile.journeyStep]).done?marketArrival:recruit121Station):null)||(marketWalk.errand==='bamboo'?(profile.bamboo?marketArrival:suwonArmsMarket):null)||marketTowns.filter(t=>!profile.marketVisits.includes(t.id)).sort((a,b)=>distance(a,p)-distance(b,p))[0]||marketArrival
 const compass=(next.y<p.y-35?'北':next.y>p.y+35?'南':'')+(next.x<p.x-35?'西':next.x>p.x+35?'東':'')
 const hint='商路指引 · '+next.label+(compass?'（'+compass+'）':'')
 if(get('townGuide').textContent!==hint)get('townGuide').textContent=hint
 camera.x+=(p.x-canvas.width/2-camera.x)*Math.min(1,dt*6)
 camera.y+=(p.y-canvas.height/2-camera.y)*Math.min(1,dt*6)
 p.clock+=dt
}
function drawMarketWalk(){
 ctx.fillStyle='#263e33';ctx.fillRect(0,0,canvas.width,canvas.height)
 const source=art[marketMapArt]?.bitmaps
 // Existing private owner-only atlas. Never request the original PNG by a public URL.
 if(source){
   ctx.save();ctx.imageSmoothingEnabled=false
   frame(marketMapArt,0,(marketMapCrop.x-marketMapOrigin.x)*marketMapScale-camera.x,
     (marketMapCrop.y-marketMapOrigin.y)*marketMapScale-camera.y,marketMapScale)
   ctx.restore()
 }
 marketHeader()
 const point=p=>[p.x-camera.x,p.y-camera.y]
 const lines=[[marketArrival,marketTowns[0],marketTowns[4],marketTowns[3],marketTowns[2]],
   [marketArrival,marketTowns[1],marketTowns[4]],[marketTowns[0],marketTowns[2]]]
 // Schematic links are a fallback only; neither image paths nor procedural movement imply original collision.
 if(!source){
   ctx.strokeStyle='#8d7954';ctx.lineWidth=18;ctx.lineJoin='round';ctx.lineCap='round'
   for(const nodes of lines){ctx.beginPath();nodes.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](...point(p)));ctx.stroke()}
 }
 const labels=get('townSpots').children
 marketSessionStations().forEach((p,i)=>{
   const [x,y]=point(p),b=labels[i];if(!b)return
     const done=marketWalk.errand==='bamboo' ? p===suwonArmsMarket&&profile.bamboo>0 : profile.marketVisits.includes(p.id)
   ctx.fillStyle=p===marketArrival?'#e7bf79':done?'#8bd2aa':'#dacca1'
   ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fill()
   b.hidden=x<28||x>canvas.width-28||y<85||y>canvas.height-28
   b.style.left=x/canvas.width*100+'%';b.style.top=(y-25)/canvas.height*100+'%'
   b.dataset.mark=done?'✓':marketWalk.goal===p?'！':''
 })
 drawActor(town.player)
}
function chapterMenu() {
  run = null
  freeField = null
  campaignJournal()
}

function questStatus(quest) {
  const {id, quantity, target} = quest
  if (quest.monsters.length) {
    const targets = huntTargets(quest)
    if(id===50002){
      const done=targets.every(mob=>(profile.huntCounts[mob.code]??0)>=mob.quantity)
      return {text:(profile.acceptedQuest===id?huntSummary(quest):'北郊狸貓（M25）×20')+'。'+(done
        ?'請沿軍營道路回到韓逸處。覆命後將領到下一課的半雞湯。'
        :'由敬辰指引到北郊出戰，只計該地狸貓，無須先另行招募。此課不足 20 秒主動離場，本場不發戰鬥經驗；已記擊殺不撤回。'),done,station:done?0:1}
    }
    if(id===50007){
     const done=targets.every(mob=>(profile.huntCounts[mob.code]??0)>=mob.quantity)
     return {text:'目標：新手軍營北郊 · 山賊（M07）'+(profile.acceptedQuest===id?' '+huntSummary(quest):' ×20')+
       (done?'。已達標，請回軍營親自向韓逸覆命。':'。步行到敬辰處，前往北郊；狸貓及其他戰場不列入此項。'),done,station:done?0:1}
   }
     if(isShoreLesson(quest)){
      const done=targets.every(mob=>(profile.huntCounts[mob.code]??0)>=mob.quantity)
      return {text:(profile.acceptedQuest===id?huntSummary(quest):targets.map(mob=>mob.name+' ×'+mob.quantity).join('、'))+'。'+(done
        ?'請沿軍營道路，親自向盧恩覆命。'
        :id===50013?'先到敬辰處，進入軍營西岸；沿堅實岸邊走近船長查閱戰損的岩灘。'
        :'步行往敬辰，由移動管理員前往軍營西岸前哨。只計西岸的海賊與鐵鉤海賊；海賊洞窟不列入此課。'),done,station:done?3:1}
    }
    if(quest.id===50011){
      const done=targets.every(mob=>(profile.huntCounts[mob.code]??0)>=mob.quantity)
      return {text:(profile.acceptedQuest===id?huntSummary(quest):'弓手山賊 ×30、鐵鎚山賊 ×30')+'。'+(done
        ?'已截斷西面路口的兩支隊伍。回軍營親自向盧恩覆命，再商議西岸海賊。'
        :'步行到敬辰，循西段道路出營。只計西面路口的兩種武裝山賊，不必一局打完。'),done,station:done?3:1}
    }
    if(isWokouLesson(quest)){
      const done=targets.every(mob=>(profile.huntCounts[mob.code]??0)>=mob.quantity)
      return {text:(profile.acceptedQuest===id?huntSummary(quest):targets.map(mob=>mob.name+' ×'+mob.quantity).join('、'))+'。'+(done
        ?'請步行回軍營，親自向盧恩覆命。'
        :id===50010?'請步行找敬辰，進入同一倭寇地區後循山路前行。到達望哨才會遇見頭目。'
        :'請步行找敬辰，前往軍營西北的倭寇地區。兩種倭寇各二十名，不限一局。'),done,station:done?3:1}
    }
    return {text: (profile.acceptedQuest === id ? huntSummary(quest) : targets.map(mob => mob.name + ' ×' + mob.quantity).join('、')) +
      '\n揀有目標嘅地點出戰。擊殺即時計入，打夠就可以返村覆命。',
    done: targets.every(mob => (profile.huntCounts[mob.code] ?? 0) >= mob.quantity), station: 1}
  }
  switch (id) {
    case 50000: return {text:profile.acceptedQuest===50000?'已聽韓逸介紹軍營。可沿路看看元泰的店面，再親自回來交談；巡覽並非必須。':'循村路拜見教官韓逸，聽他介紹新手軍營。',done:profile.acceptedQuest===50000,station:0}
    case 50001: {
      const ready=profile.chicken>=quantity
      return {text:'韓逸：「武器店賣兵器與防具，藥房備有補藥，米店售糧食，市場則售工具與衣物。先到我右方找元泰買一份雞肉，帶回來讓我查驗。」\n'+(ready
        ? '已備雞肉，請步行回韓逸處查驗，再交付一份。'
        : '步行前往軍營內的元泰，買一份雞肉（原作物品 #140）。'+(profile.silver<350?' 目前銀兩不足。':'')),done:ready,station:2}
    }
    case 50003: return {station:profile.satiety<quantity&&!profile.soup&&!profile.chicken?2:0,text:'韓逸：「此行消耗了不少體力。用我給你的半雞湯補充飽度，吃飽再回來覆命。」\n飽度 '+profile.satiety+'／'+quantity+'；半雞湯 '+profile.soup+' 碗。'+(profile.satiety>=quantity?' 已達標，請回韓逸處覆命。':profile.soup?' 可從背包服用。':' 目前沒有半雞湯。可用背包的雞肉，或到元泰的糧食櫃補給。'),done:profile.satiety>=quantity}
    case 50004: {
      const lv=grade(growth.experience,profile.heroExperience), done=lv>=5
      const from='韓逸：「角色從戰鬥累積經驗。你若未到五級，便去北郊討伐山賊，再回來談各種能力。」'
      return {text:from+'\n曹鐵西 Lv. '+lv+'／5。'+(done?' 已達五級，請親自向韓逸覆命；不必另行出戰。':' 請步行往敬辰處，循現有北郊路線出戰。只看主角等級，沒有指定擊殺數。'),done,station:done?0:1}
    }
    case 50005: {
       if(bambooMarketReturn())return {text:'竹槍已買妥，尚未由漢陽會合處返回。請找敬辰續行，步行回漢陽會合處後方可覆命。',done:false,station:1}
       const instruction = '韓逸：「武器和防具不只提高攻防，也會改變能力。請替我買一把竹槍回來，再談如何選用裝備。」'
      const route = '原作可在漢陽附近的水原或日本那古野購買。可循路前往水原，或向軍營商人代購；兩處 500 銀兩均為本作定價。'
      const ready = profile.bamboo >= quantity
      return {text: instruction + '\n' + route + '\n' + (ready
        ? '已備竹槍，請回韓逸處交付一把。'
        : '向軍營商人代購，或找敬辰前往漢陽後步行至水原買竹槍（原作物品 #391）；再步行回韓逸處。'),
        done:ready, station: 2}
    }
    case 50006: {
      const hired = recruitStock.soldier.filter(({id}) => Object.hasOwn(profile.roster,id)).length
      const ready=hired>=quantity
      return {text: '韓逸：「一個人守不住整支商隊。到都城的訓練所，請 ' + quantity + ' 名傭兵加入，再來見我。」\n名冊已有 '+Math.min(hired,quantity)+'／'+quantity+' 名合資格傭兵，後備也計算在內。\n'+(ready?'名冊已齊，請親自返回韓逸處覆命。':'步行找敬辰，再乘現有傳送前往漢陽訓練所。'), done:ready,station:ready?0:1}
    }
    case terrainLessonId: return {text:profile.acceptedQuest===terrainLessonId
      ? '已聽過求助信及特殊地形的介紹。請再與盧恩交談，聽取千年湖入口與妙賢的說明。'
      : '商團課程已完成。請與盧恩交談，了解求助信提到的千年湖。',done:false}
    case guildLessonId: return {text:profile.acceptedQuest===guildLessonId
      ? '已聽過商團簡介。請再與盧恩交談，了解加入、行首與大房。'
      : '海賊首領已被擊退。請到新手軍營找盧恩，聽他說明何謂商團。',done:false}
    case 50008: return {text: profile.marketPriceChecked
      ? '已保留舊版查價收據，不視為新路線的五冊記錄；可親自向韓逸覆命。'
      : marketQuestDone() ? '已由漢陽接應處返回，請到韓逸面前交回五冊。'
      : marketAllVisited() ? '五冊已齊，請步行返回漢陽會合處，由接應返回。'
      : '請步行至轉送管理員處出發，逐一查閱五座城鎮的貨簿。已記錄 '+profile.marketVisits.length+'/5。',
      done: marketQuestDone(), station: 1}
  }
}

function goToStation(index) {
  enterTown()
  visitStation(townStops[index])
}

function instructorIndex(quest) {
  return townStops.findIndex(stop => stop.label === quest.npc)
}

const requiresInstructorVisit = quest => quest?.id===guildLessonId || quest?.id===terrainLessonId
function canFinishGuildLesson(quest, visit) {
  return !!(visit && visit===guildLessonVisit && visit.followUp && visit.quest===quest &&
    mode==='journey' && distance(town.player,townStops[3])<=39)
}

let hanTradeVisit=null
const beginnerErrands=new Set([50000,50001,50003,50004,50005,50006,50008])
const physicalBeginnerContact=q=>restoredBeginnerHunt(q)||beginnerErrands.has(q?.id)
function finishJourney(quest, visit=null) {
  if(marketWalk)return
  if(quest.id===50000&&(!visit||hanWelcomeVisit!==visit||visit.quest!==quest||!visit.followUp||!hanWelcomeHere()))return
  if(physicalBeginnerContact(quest)&&(!atRestoredBeginnerContact(quest)||mode!=='journey'))return
  if (growth.quests[profile.journeyStep] !== quest || profile.acceptedQuest !== quest.id || !(requiresInstructorVisit(quest) ? canFinishGuildLesson(quest,visit) : questStatus(quest).done)) return
  if (quest.id === 50000) hanWelcomeVisit=null
  if (quest.id === 50001 && !canFinishTradeLesson(quest,visit))return
  if (quest.id === 50001) {hanTradeVisit=null;profile.chicken -= quest.quantity}
  // Native Quest row 50005: Item #391 ×1, collect/consume flag=1.
  if (quest.id === 50005) {profile.bamboo -= quest.quantity;profile.bambooMarketReturn=false}
  if (quest.id === 50002) profile.soup += 10
  if (quest.id === 50003) profile.foodLessonRelief=false
  if (quest.id === 50010) profile.wokouTrailSeen=false
  profile.silver += quest.rewards.Money ?? 0
  profile.heroExperience += quest.rewards.Exp ?? 0
  profile.creditPoints += quest.rewards.Credit ?? 0
  if (requiresInstructorVisit(quest)) guildLessonVisit = null
  for (const [id,quantity] of Object.entries(quest.rewards.Items ?? {})) profile.loot[id]=(profile.loot[id] ?? 0)+quantity
  if (quest.id === 50008) {
    profile.marketArchives = [...profile.marketVisits]
    profile.marketVisits = []
    profile.marketSurveyReturned = profile.marketSurveyAway = false
  }
  profile.journeyStep += 1
  profile.acceptedQuest = 0
  profile.huntCounts = {}
  save()
  const rewards = []
  if (quest.rewards.Money) rewards.push('銀兩 +' + quest.rewards.Money)
  if (quest.rewards.Exp) rewards.push('主角經驗 +' + quest.rewards.Exp)
  if (quest.rewards.Credit) rewards.push('信用經驗 +' + quest.rewards.Credit)
  if (quest.id === 50002) rewards.push('半雞湯 ×10')
  for (const [id,quantity] of Object.entries(quest.rewards.Items ?? {})) rewards.push(growth.dropNames[id]+' ×'+quantity)
  const next = growth.quests[profile.journeyStep]
  const actions = [{label: '返回村莊', click: enterTown}]
  if(quest.id===50008&&surveyedMarketEntryIds().length)actions.unshift({label:'查閱已抄錄貨簿',click:()=>marketNotebook(questJournal)})
  if(quest.id===terrainLessonId)actions.unshift({label:'查看妙賢入口指引',detail:'先讀原作路線，也可選擇不消耗傳送符的局部走讀。',click:()=>{if(get('panelTitle').textContent==='已覆命 · '+quest.title&&profile.journeyStep>growth.quests.indexOf(quest))thousandLakeFieldNotes(questJournal,'lake')}})
  if(quest.id===50012)actions.unshift({label:'步行找浩俊 · 查看銅錢價目',detail:'原作備戰建議 · 可略，不會消耗任何資源。',click:()=>goToStation(5)})
  if(quest.id===50007)actions.unshift({label:'查看訓練生的挑釁符',click:()=>banditCharmDesk(enterTown)})
  if (next) actions.unshift(next.npc === quest.npc && !requiresInstructorVisit(next)
    ? (quest.id===50011&&next.id===50012
      ? {label:'向盧恩聽取西岸作戰計畫',detail:'先聽取簡報；不會自動接令或出戰。',click:()=>{
          if(mode==='journey'&&get('panelTitle').textContent==='已覆命 · '+quest.title&&growth.quests[profile.journeyStep]===next&&atRestoredBeginnerContact(next))journeyDesk()
        }}
      : {label:'同'+quest.npc.split('・').at(-1)+'再傾',click:()=>journeyDesk()})
    : {label: '前往' + next.npc, click: () => goToStation(instructorIndex(next))})
  const combatLesson=quest.id===50002?'韓逸：「已見識過北郊的戰鬥。開戰後不要太早離場，免得白費這場的經驗。我已把你帶回的雞肉做成半雞湯；下一課再談如何補充飽度。」\n\n':''
  const welcomeCapital=quest.id===50000?'韓逸：「朝廷設立這座軍營，正是為了扶助初入行的商人。這一千兩是你起步的本錢，請先核對手上的銀兩。」\n目前持有 '+profile.silver.toLocaleString('en-CA')+' 銀兩。下一課才需到元泰處購買雞肉。\n\n':''
  const bambooLesson = quest.id===50005
    ? '已交付竹槍 ×1。\n\n韓逸：「武器的重量、攻擊速度與距離各異。防具則有頭盔、盔甲、手套、腰帶、鞋子和戒環；挑選與戰法相稱的裝備，比只看攻擊力更重要。」\n\n'
    : ''
  const levelLesson=quest.id===50004?'韓逸：「力量有助負重與攻防；敏捷關乎命中與閃避。生命力提高體力，智力提高法力。原作每升一級可分配四點；本作不會在此扣點或更改能力。」\n\n':''
  const tradeLesson=quest.id===50001?'已交付雞肉 ×1。\n\n韓逸：「先看貨品的品質，再比較各地的數量與價格。低價買進、高價賣出之前，記得把路程也算進去。」\n\n':''
  // #50011 QuestText 24264–66: report to the same instructor before the new west-coast plan.
  const wokouReport=quest.id===50010?'盧恩：「倭寇已撤，但他們似乎引來了山賊與渡海的海賊。頭目既已敗，餘眾暫不能合勢。接下來須趁他們尚未會合，各個擊破。」\n\n':''
  const westRoadReport=quest.id===50011?'盧恩：「兩支山賊都已擊退。沒想到他們換上弓箭和鐵鎚，仍這麼快被你打散。接下來要對付的是渡海而來的海賊。我已擬好作戰計畫，你歇一歇，再來聽令。」\n\n':''
  const pirateSupplies=quest.id===50012?'盧恩：「海賊暫退，你可先整備。到浩俊處查看手上信物能兌換甚麼裝備；若已準備妥當，就直接接下討伐船長的差事。」\n\n':''
  const marketHandoff=quest.id===50008?'韓逸：「我能教你的商路入門已告一段落。往軍營下方找盧恩吧，他會接著教你如何處理營外的差事。」\n\n':''
  panel('已覆命 · ' + quest.title, welcomeCapital + combatLesson + bambooLesson + tradeLesson + levelLesson + wokouReport + westRoadReport + pirateSupplies + marketHandoff + rewards.join(' · '), actions, 'storyTab',
    townStops.find(stop => stop.label === quest.npc)?.portrait)
}

// Main-story guidance reads the same chapter objects and save flags as the battle and quest desks.
const storyMobCodes = {raccoon:'M25',bandit:'M06',boar:'M41'}
function storyMissionGuide(mission) {
  if (mission.riftHearing || mission.hearingTraffic || mission.northPass) return {mobs:'',objective:mission.objective}
  if (mission.delivery) return {mobs:'', objective:'交路信畀元泰 → 攞收條 → 向韓逸覆命'}
  const mobs = (mission.monsters ?? mission.mobs.map(sprite=>storyMobCodes[sprite]))
    .map(code=>growth.units[code]?.name ?? growth.expeditionMonsterNames[code]).filter(Boolean)
  const tasks = []
  if (mission.escort) tasks.push(mission.escortLabel ? mission.objective : '護送鹽車入倉'); if (mission.cargo || mission.testimony || mission.gates || mission.wardLanterns || mission.coldRescue || mission.surgeEncounter || mission.ledgerDiversion || mission.ventControl || mission.watchfield || mission.counterweight || mission.bridgeRepair || mission.surveyRope || mission.studyDrill || mission.realmPuzzle || mission.echoSurvey || mission.sluiceGauge || mission.sealRelay || mission.compassPosts || mission.cargoSort || mission.lureSeal || mission.reactiveArmor || mission.twinGate || mission.dispatch || mission.contractLanterns || mission.supplyChoice || mission.signalCrossing || mission.rockfallSurvey || mission.treatyCharge || mission.riftPulse || mission.riftBeam || mission.riftEcho || mission.riftWind || mission.riftSample || mission.riftCoil) tasks.push(mission.objective)
  if (mission.markers.length) {
    const verb = mission.objective ?? (mission.river ? '點亮烽火' : '調查哨塔')
    tasks.push(verb + ' ×' + mission.markers.length)
  }
  if (mission.goal) tasks.push('擊倒敵人 ×' + mission.goal)
  if (mission.sentries?.length) tasks.push('擊倒守關精英 ×' + mission.sentries.length)
  const boss = mission.bossName ?? (mission.sentries ? '白石關督守' : '山賊首領')
  tasks.push('擊敗' + boss)
  return {mobs:mobs.join('、'), objective:tasks.join(' → ')}
}

function campaignPosition() {
  const next = chapters.findIndex((chapter,i)=>!profile.claimed[i])
  if (!profile.claimed[3] && next >= 0) {
    const unlocked = Math.min(next, profile.unlocked)
    return {mission:chapters[unlocked], step:unlocked+1, action:'睇出發指引', click:()=>briefing(unlocked)}
  }
  const nextSea = coastStory[profile.coast.step]
  return nextSea ? {
    mission:nextSea, step:chapters.length+profile.coast.step+1,
    action:profile.coast.cleared?'去覆命':profile.coast.accepted?'睇出發指引':'睇接任務指引',
    contact:townStops[nextSea.contact]?.label, click:coastStoryDesk
  } : null
}

function journalActiveRows() {
  const rows = []
  const tutorial = growth.quests[profile.journeyStep]
  if (tutorial && profile.acceptedQuest===tutorial.id) {
    const status = questStatus(tutorial)
    rows.push({label:tutorial.title, detail:'原作主線 · '+(status.done?'可以覆命':tutorial.npc), ready:status.done, click:()=>walkToOriginalQuest(tutorial)})
  }
  const sea = coastStory[profile.coast.step]
  if (sea && profile.coast.accepted) rows.push({label:sea.title, detail:'舊篇故事 · '+(profile.coast.cleared?'可以覆命':sea.name),
    ready:profile.coast.cleared, click:coastStoryDesk})
  if (profile.sideState==='accepted') rows.push({label:growth.sideQuest.title,
    detail:'白七嘅支線 · '+(tombQuestDone()?'可以覆命':huntSummary(growth.sideQuest,profile.sideCounts)),ready:tombQuestDone(),click:tombQuestDesk})
  for (const quest of growth.boardQuests) if (profile.board.active[quest.id]) rows.push({label:cleanBoardTitle(quest),
    detail:(quest.nativePirate?'海賊洞窟一層 · ':questCycleNames[quest.cycle]+'告示板 · ')+boardStatus(quest),ready:boardQuestDone(quest),click:()=>boardQuestDesk(quest.id,quest.cycle)})
  for (const c of sealContracts) if (Object.hasOwn(profile.seals,c.id)) rows.push({label:growth.units[c.id].name,
    detail:'收服委託 · '+sealStatus(c),ready:profile.seals[c.id]>=c.required&&fusionItemCount(profile,'3506')>=c.books,click:()=>sealDesk(c)})
  const day = currentDivine()
  if (day.accepted && divineTargets[day.step]) rows.push({label:'神獸訓練 · '+divineTargets[day.step].name,
    detail:day.cleared?'可以覆命':fieldName(divineTargets[day.step].field),ready:day.cleared,click:divineDesk})
  if (profile.heroJob==='starter' && profile.hunterTrialPassed && hunterEligible()) rows.push({label:'獵人一轉',
    detail:'試煉已通過 · 可以確認轉職',ready:true,click:heroPromotionDesk})
  if (profile.heroJob==='hunter' && profile.divineArcherTrialPassed && divineArcherEligible()) rows.push({label:'神弓二轉',
    detail:'試煉已通過 · 可以確認轉職',ready:true,click:divineArcherPromotionDesk})
  if (profile.trainingOrder && Object.hasOwn(trainingRules,profile.trainingOrder)) rows.push({
    label:'軍需訓練 · '+growth.units[profile.trainingOrder].name,detail:'完成高階巡獵可以領取欠缺嘅轉職材料',ready:false,click:journalSupplyOrder})
  return rows.sort((a,b)=>Number(b.ready)-Number(a.ready))
}

function journalPanel(title, text, rows) {
  guildLessonVisit = null
  mode = 'journey'
  get('routeName').textContent='任務簿'
  get('hud').hidden = true
  get('hint').hidden = true
  panel(title,text,rows,'storyTab')
  get('actions').closest('.sheet').scrollTop=0
}

const originalMainChapters = [
  {
    "id": "newcomer",
    "title": "新手軍營・初入商途",
    "ids": [
      50000,
      50001,
      50002,
      50003,
      50004
    ],
    "summary": "先聽韓逸講解，再到元泰處購買雞肉；往北郊練習狩獵，回營補給並升至五級。"
  },
  {
    "id": "squad",
    "title": "新手軍營・招兵行商",
    "ids": [
      50005,
      50006,
      50007,
      50008
    ],
    "summary": "購置竹槍、招募傭兵，帶隊討伐山賊，再查驗商貨行情。"
  },
  {
    "id": "coastal-defense",
    "title": "新手軍營・沿海追剿",
    "ids": [
      50009,
      50010,
      50011,
      50012,
      50013
    ],
    "summary": "由盧恩接辦，循倭寇、山賊與海賊的線索，最後討伐海賊船長。"
  },
  {id:'guild-introduction',title:'新手軍營・商團入門',ids:[guildLessonId],
    summary:'向盧恩問明商團的來由與職責。原作此任務只需交談，無須加入或創立商團。'},
  {id:'special-terrain-lesson',title:'新手軍營・千年湖來信',ids:[terrainLessonId],
    summary:'先聽求助信與特殊地形的介紹，再回到盧恩處了解千年湖入口。這課不需前往千年湖；本作尚未開放該傳送。'}
]

// Verified source: #50015, #53000, #50016; quest directions are not portals.
// Read-only movement exercise. Only native MapPortal #122–125 transition; no rewards or item use. #124–125 agree in gersang.gcs and HQ exports.
function thousandLakePassage(back) {
  const world={id:0,left:1111,right:1120,top:854,bottom:859,name:'千年湖入口外'}
  const cave={id:43,left:0,right:82,top:3,bottom:82,name:'千年湖土窟'}
  const peak={id:44,left:48,right:56,top:4,bottom:77,name:'千年湖最高峰'}
  const enter={x:1112,y:856,name:'土窟入口'}, monk={x:1116,y:855,name:'妙賢'}, leave={x:1,y:44,name:'湖外出口'}, up={x:58,y:5,name:'最高峰入口'}, down={x:53,y:5,name:'回土窟入口'}
  // MAPNPC027/028; QuestText 23481–23530. Arc is portrayed as a read-only archive, not actual quest progress.
  const sealKeeper={x:80,y:80,name:'紫雲妃'},general={x:50,y:75,name:'妃下郎'}
  // MAPNPC193: Map 43 (3,55), NPC 160. Source-native daily sequence #71639–71641, QuestText 7400–7414.
  // Route marker cells all equal attribute 9 in the three year1000_1f.map exports; no collision meaning inferred.
  const dailyBoard={x:3,y:55,name:'千年湖副本公告'},approach=[[1,44],[2,44],...Array.from({length:10},(_,i)=>[2,45+i]),[3,54],[3,55]]
  let traceDaily=false
  const actor={map:world,x:1119,y:858}
  let scrollScene=0,sealScene=0,generalScene=0,actionRevision=0
  const equal=(a,b)=>a.x===b.x&&a.y===b.y
  function move(dx,dy,steps=1){
    const g=actor.map
    for(let i=0;i<steps;i++){
      const x=actor.x+dx,y=actor.y+dy
      if(x<g.left||x>g.right||y<g.top||y>g.bottom)return show('已抵達導覽範圍邊緣。')
      actor.x=x;actor.y=y
    if(g===world&&equal(actor,enter)){
      Object.assign(actor,{map:cave,x:1,y:44})
      return show('由原作入口抵達洞窟（1, 44）。離開落點後，再走回出口即可返回。')
    }
    if(g===cave&&equal(actor,leave)){
      Object.assign(actor,{map:world,x:1118,y:858})
      return show('已沿原作出口回到千年湖入口外（1118, 858）。')
    }
      if(g===cave&&equal(actor,up)){
        Object.assign(actor,{map:peak,x:53,y:7})
        return show('沿原作入口抵達最高峰（53, 7）。向北走到回程入口即可下山。')
      }
      if(g===peak&&equal(actor,down)){
        Object.assign(actor,{map:cave,x:58,y:5})
        return show('已回到土窟（58, 5）。可往西南循湖外出口返回。')
      }
    }
    show(actor.map===world&&equal(actor,monk)?'已抵妙賢的位置。可停步聽取原作對話。':'')
  }
  function show(note=''){
    const g=actor.map, doors=g===world?[enter]:g===cave?[leave,up]:[down]
    const revision=++actionRevision
    const live=(title='千年湖 · 入口走讀')=>actionRevision===revision&&get('panelTitle').textContent===title
    const atGuide=g===world&&equal(actor,monk)
    const resident=g===cave?sealKeeper:g===peak?general:monk
    const atResident=g!==world&&equal(actor,resident)
    const atBoard=g===cave&&equal(actor,dailyBoard)
    const boardApproach=g===cave&&actor.x<=9&&actor.y>=41&&actor.y<=58
    function boardRead(page=0){
      const boardTitle='千年湖副本公告 · 每日三項',
       route=['第一項 · 從赤賊取得三個骨針','第二項 · 討伐三十名巫女','第三項 · 討伐十名阿魯塔']
      const details=['骨針為原作物品 #1108，由赤賊 M95 掉落。原作完成後，才會開放第二項。',
        '本項須先完成 #71639。對象為原作圖鑑的巫女 M96，不是司令武女。完成後才會開放第三項。',
        '本項須先完成 #71640。對象為阿魯塔 M98；原作在此項才給古銅錢及勇氣的證明，各一件。']
      if(!atBoard)return
      const boardRevision=++actionRevision,boardLive=()=>actionRevision===boardRevision&&get('panelTitle').textContent===boardTitle
      journalPanel(boardTitle,'這是土窟的每日公告，與妙賢的故事線分開。\n\n原作 #'+(71639+page)+'：'+route[page]+'。'+details[page]+'\n\n此處只供查閱，沒有接取、進度或獎品。',[
        ...route.map((label,i)=>({label,disabled:i===page,click:()=>{if(boardLive())boardRead(i)}})),
        {label:'返回土窟走讀',click:()=>{if(boardLive())show()}}
      ])
    }
    const openLegend=()=>{
      if(!live()||!atGuide)return
      const stage=scrollScene
      journalPanel('妙賢 · 千年湖的傳說',stage===0
        ?'妙賢：「我是新羅的後裔，世代守護此湖。你若想知道千年湖的傳說，準備好後再來找我。」\n\n此為原作任務 #53000 的對話走讀，不會接取或發放獎勵。'
        :'妙賢：「新羅始祖朴赫居世曾打倒阿魯塔，將他封在千年湖。封印如今有鬆動的徵兆，我需要有人來查明。」\n\n原作接著是 #53001「千年湖的試驗」；先對付赤賊，再向妙賢回報。本作尚未開放該段戰場。',[
        {label:stage===0?'聽完問候 · 稍後再談':'記下後續 · 返回湖畔',click:()=>{if(live('妙賢 · 千年湖的傳說')){scrollScene=Math.max(scrollScene,stage+1);show(stage===0?'已聽過問候，可再與妙賢說話。':'已聽完傳說。可沿原路離開走讀。')}}},
        {label:'先返回湖畔',click:()=>{if(live('妙賢 · 千年湖的傳說'))show()}}
      ])
    }
    function archivalTalk(){
      if(!live()||!atResident)return
      const seal=g===cave,stage=seal?sealScene:generalScene
      const title=seal?'紫雲妃 · 封印手記':'妃下郎 · 神木前的守候'
      const words=seal
        ? stage===0?'紫雲妃：「我是看守封印之人的後裔。那些受咒術侵蝕的巫女，原也與我一同守護此處。」\n\n原作先完成妙賢的兩項試驗：#53001 討伐二十名赤賊，#53002 討伐二十名巫女，才會引薦至此。'
          :'紫雲妃：「要使封印穩固，還須備齊石材。我的夫君妃下郎正在上層守著神木；封印穩定後，再請人把煎餅帶給他。」\n\n原作 #53003 討伐二十名死靈巫女（圖鑑：司令武女）；#53004 取得五個千年石與兩個赤色精氣石。'
        : stage===0?'妃下郎：「神木之地不可擅入。若你是紫雲妃派來的人，請先說明來意。」\n\n原作 #53005 先完成紫雲妃的委託，再到最高峰與妃下郎交談。'
          :'妃下郎：「阿魯塔借神木之力不死，舊劍的力量卻漸弱。在恢復神劍以前，我只能將他困在這裡。」\n\n原作此節須再次與妃下郎對話。';
      journalPanel(title,words+'\n\n此為原作故事選段，不接取任務、不交付物品，也不發放獎勵。',[
        {label:stage===0?'讀畢前段 · 返回走讀':'記下此節 · 返回走讀',click:()=>{
          if(!live(title))return;if(stage===0){if(seal)sealScene=1;else generalScene=1}show(stage===0?'可在原地再聽下一段。':'已讀完此地的故事選段。')
        }},
        {label:'先返回走讀',click:()=>{if(live(title))show()}}
      ])
    }
    const steps=[[0,-1,'北'],[-1,0,'西'],[1,0,'東'],[0,1,'南']]
    journalPanel('千年湖 · 入口走讀',g.name+'（'+actor.x+', '+actor.y+'）'+(note?'。'+note:'。請循圖上的入口標記步行。'),[
      ...(atGuide?[{label:scrollScene===0?'問候妙賢':scrollScene===1?'再與妙賢交談':'重聽千年湖的傳說',detail:'原作兩次對話 · 不接取任務',click:openLegend}]:[]),
      ...(atResident?[{label:'聽'+resident.name+( (g===cave?sealScene:generalScene) ?'說明後續':'敘述原委'),click:archivalTalk}]:[]),
      ...(atBoard?[{label:'查看千年湖副本公告',detail:'原作每日委託，另列於妙賢故事之外',click:()=>{if(live())boardRead()}}]:[]),
      ...(boardApproach?[{label:traceDaily?'隱藏公告步線':'顯示公告步線',detail:'只標出已核對的格序，不會移動角色',click:()=>{if(live()){traceDaily=!traceDaily;show()}}}]:[]),
      ...steps.map(([dx,dy,label])=>({label:'向'+label+'走一格',detail:'移動一格',click:()=>{if(live())move(dx,dy)}})),
      ...(g!==world?steps.map(([dx,dy,label])=>({label:'向'+label+'連走五格',detail:'逐格移動；經過入口或邊界即停',click:()=>{if(live())move(dx,dy,5)}})):[]),
      {label:'離開走讀',detail:'不用傳送符，不影響存檔',click:()=>{if(live()){++actionRevision;back()}}}
    ])
    get('panelText').append(document.createTextNode(' 此為原作座標示意，格線不代表原作地形可通行範圍，也不是實際戰場。'))
    if(g!==world)get('panelText').append(document.createTextNode(' 路標：'+[...doors,resident,...g===cave?[dailyBoard]:[]].map(m=>m.name+'（'+m.x+', '+m.y+'）').join('；')+'。'))
    if(boardApproach&&traceDaily){
      const hit=approach.findIndex(([x,y])=>equal(actor,{x,y})), next=approach[hit+1]
      const hint=atBoard?'已抵公告，可停步閱讀。':hit<0?'可從土窟入口（1, 44）循標線起步。':'下一格（'+next.join(', ')+'）；沿標線走到公告。'
      get('panelText').append(document.createTextNode(' '+hint+' 標線只參照三份原檔一致的格位屬性，不代表原作移動規則。'))
    }
    const left=Math.max(g.left,Math.min(actor.x-4,g.right-9)),right=Math.min(left+9,g.right)
    const top=Math.max(g.top,Math.min(actor.y-2,g.bottom-5)),bottom=Math.min(top+5,g.bottom)
    const field=document.createElement('div')
    field.setAttribute('aria-label','原作座標走讀示意圖')
    field.setAttribute('role','img')
    field.style.cssText='display:grid;grid-template-columns:repeat('+(right-left+1)+',minmax(22px,1fr));gap:2px;max-width:340px;margin:8px auto;padding:4px'
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const tile=document.createElement('span'),pt={x,y},at=equal(actor,pt),door=doors.find(m=>equal(m,pt)),guide=equal(resident,pt)
      const board=g===cave&&equal(dailyBoard,pt),trace=g===cave&&traceDaily&&approach.some(([u,v])=>u===x&&v===y)
      tile.textContent=at?'行':door?(door===up?'峰':'門'):guide?resident.name[0]:board?'告':trace?'○':'·'
      tile.title=x+', '+y+(door?' · '+door.name:guide?' · '+resident.name:board?' · '+dailyBoard.name:trace?' · 公告步線':'')
      tile.style.cssText='display:grid;place-items:center;min-height:24px;border-radius:4px;color:#fff2c7;background:'+(at?'#694017':door?'#7d3825':guide?'#493c75':board||trace?'#285e60':'#263d3a')+';font-size:13px'
      field.append(tile)
    }
    get('panelText').append(field)
  }
  show()
}

function thousandLakeFieldNotes(back = questJournal, page = 'index') {
  const returnRow={label:'返回入口指引',click:()=>thousandLakeFieldNotes(back)}
  if(page==='lake')return journalPanel('千年湖入口 · 原作路線',
    '千年湖位於朝鮮光州一帶。本頁有原作入口資料及局部走讀；目前不能由萬里商途正式前往戰場。',[
      ...(profile.journeyStep>growth.quests.findIndex(q=>q.id===terrainLessonId)?[{label:'步行走讀千年湖入口',detail:'循原作門位步行，依次走讀湖外妙賢、土窟紫雲妃和最高峰妃下郎的故事。只供導覽，不消耗道具。',click:()=>thousandLakePassage(()=>thousandLakeFieldNotes(back,'lake'))}]:[]),
      {label:'見守湖人妙賢',detail:'入口外・朝鮮野外（1116, 855）／#53000「千年湖的傳說」',disabled:true},
      {label:'徒步入口與回程',detail:'入口（1112, 856）進入千年湖洞窟；由洞窟原作出口返回（1118, 858）。土窟（58, 5）上最高峰（53, 7）；最高峰（53, 5）回土窟（58, 5）。',disabled:true},
      {label:'傳送符的原作用途',detail:'獎勵 #11476 可將玩家送至入口外（1119, 858），原作使用一次即消失。本作只保留物品，不會扣除。',disabled:true},returnRow])
  if(page==='daily')return journalPanel('玄旭 · 每日村莊的和平',
    '這是軍營教官玄旭負責的兩項原作每日委託，不是妙賢的後續。請到軍營向他查問兩份委託口述。原作的狩獵點尚未在萬里商途開放。',[
      {label:'步行前往教官玄旭',detail:'抵達後可直接向玄旭查閱原作每日委託，不會接取任務。',click:()=>walkToNativePeace()},
      {label:'前往查閱 #50016',detail:'抵達營地後，直接向教官查閱第一項；不會接受任務。',click:()=>walkToNativePeace('first')},
      {label:'前往查閱 #50017',detail:'抵達營地後，直接向教官查閱第二項；原作須先完成 #50016。',click:()=>walkToNativePeace('second')},returnRow])
  return journalPanel('探查特殊地形 · 入口指引',
    '盧恩的地形課在軍營完成。千年湖見妙賢與玄旭每日委託是兩條不同路線；此處只供查閱。',[
      {label:'千年湖入口 · 妙賢',detail:'原作入口、傳送符目的地與後續 #53000',click:()=>thousandLakeFieldNotes(back,'lake')},
      {label:'玄旭 · 每日村莊的和平',detail:'原作 #50016 → #50017，另有 Lv.150 門檻',click:()=>thousandLakeFieldNotes(back,'daily')},
      {label:'返回上一頁',click:back}
    ])
}

function questJournal() {
  const current = growth.quests[profile.journeyStep]
  const active = journalActiveRows()
  const ready = active.filter(row=>row.ready).length
  const rows = [
    ...(current?[{label:'繼續原作主線 · '+current.title, detail:originalQuestRouteHint(current), click:()=>walkToOriginalQuest(current)}]:[]),
    ...(surveyedMarketEntryIds().length?[{label:'查閱已抄錄貨簿',detail:'京畿實際到訪紀錄 · 不交易',click:()=>marketNotebook(questJournal)}]:[]),
    {label:'原作主線 · 新手軍營', detail:Math.min(profile.journeyStep,growth.quests.length)+'／'+growth.quests.length+' 項完成 · '+originalMainChapters.length+' 章',click:tutorialJournal},
    ...(profile.journeyStep>=growth.quests.findIndex(q=>q.id===terrainLessonId)?[
      {label:'千年湖與玄旭 · 原作入口指引',detail:'原作地圖及任務分流 · 查閱，不會傳送',click:()=>thousandLakeFieldNotes()}
    ]:[]),
    {label:'萬里商途 · 舊篇故事',detail:'本作原創關卡；原有進度和獎勵保留',click:campaignJournal},
    {label:'進行中／可覆命', detail:active.length+' 項跟進'+(ready?' · '+ready+' 項可覆命／確認':''),click:()=>journalPanel('進行中／可覆命',
      '已接任務喺度一齊睇，可覆命嘅排最前。', [...journalActiveRows(),{label:'返回任務簿',click:questJournal}])},
    {label:'支線同收服委託', detail:'白七委託、漢陽怪物收服',click:sideJournal},
    {label:'玄旭告示板', detail:'每日、每週同一次任務分開睇',click:()=>boardDesk()},
    {label:'進階試煉', detail:'主角轉職、雲師每日神獸訓練',click:advancedJournal},
    {label:'返回村莊',click:enterTown}
  ]
  journalPanel('任務簿','主線依照所核對的新手軍營任務順序推進。每章包含多項任務；舊篇故事及各類委託可獨立進行。',rows)
}

function campaignJournal(showAll = false) {
  const next = campaignPosition()
  const early = chapters.map((chapter,i)=>({label:(i+1)+'　'+chapter.title,
    detail:chapter.name+' · 原創戰場 · '+(profile.claimed[i]?'已完成／可重玩':i<=profile.unlocked?'可出發':'先完成上一關'),
    click:()=>briefing(i),disabled:i>profile.unlocked}))
  const later = coastStory.map((mission,i)=>{
    const current = profile.claimed[3] && i===profile.coast.step
    return {label:(chapters.length+i+1)+'　'+mission.title,detail:mission.name+(mission.sourceMap ? ' · 原作地名／改編戰場 · ' : ' · 原創戰場 · ')+
      (profile.claimed[3]&&i<profile.coast.step?'已完成':current ? (profile.coast.cleared?'可以覆命':profile.coast.accepted?'可出發':'可接任務') :
        profile.claimed[3]?'先完成上一關':'先攻下白石關'),click:coastStoryDesk,disabled:!current}
  })
  const all = [...early,...later]
  const windowStart = Math.max(0, Math.min((next?.step ?? all.length) - 3, all.length - 5))
  const nearby = all.slice(windowStart,windowStart+5)
  const toggle = all.length>nearby.length ? [{
    label: showAll ? '收起完整章節' : '顯示全部 '+all.length+' 關',
    detail: showAll ? '只睇附近章節' : '目前顯示第 '+(windowStart+1)+' 至 '+(windowStart+nearby.length)+' 關',
    cardGroup:'campaign-scope',click:()=>{
      campaignJournal(!showAll)
      get('actions').querySelector('[data-card-group="campaign-scope"]')?.focus({preventScroll:true})
    }
  }] : []
  journalPanel('萬里商途 · 舊篇故事','劇情屬本作原創；已完成的關卡和獎勵不會重置。',[
    ...(next?[{label:'繼續舊篇 · '+next.action, detail:next.mission.name+' · '+(next.action==='去覆命'?'搵'+next.contact:storyMissionGuide(next.mission).objective),click:next.click}]:[]),
    {label:'返回任務簿',click:questJournal},
    ...toggle,
    ...(showAll?all:nearby),
    ...(profile.coast.step>=coastHunts.length?[{label:'重返鹽風海路巡獵',detail:'普通狩獵 · 唔重領主線獎勵',click:()=>expeditionDesk(null,'coast')}]:[])
  ])
  get('actions').querySelector('[data-card-group="campaign-scope"]')?.setAttribute('aria-expanded',String(showAll))
}

function originalQuestProgress(quest) {
  const index=growth.quests.indexOf(quest)
  return index<profile.journeyStep?'已完成':index>profile.journeyStep?'待前置任務完成':
    profile.acceptedQuest===quest.id?(questStatus(quest).done?'可覆命':'進行中'):'可接任務'
}
function originalQuestHuntPending(quest) {
  return !!(quest && growth.quests[profile.journeyStep]===quest && profile.acceptedQuest===quest.id &&
    quest.monsters.length && !questStatus(quest).done)
}
const pendingBeginnerSupply = quest => (quest?.id===50001 || quest?.id===50005) && growth.quests[profile.journeyStep]===quest &&
  profile.acceptedQuest===quest.id && !questStatus(quest).done
const pendingMarketSurvey = quest => quest?.id===50008 && marketQuestActive()&&!marketQuestDone()
function originalQuestRouteHint(quest) {
  if(levelLessonNeedsHunt(quest))return '升至 Lv. 5 · 先步行往敬辰，再往北郊'
  if(foodLessonActive(quest)&&!profile.soup&&!profile.chicken)return '沒有食糧 · 沿路往元泰的糧食櫃'
  if(pendingMarketSurvey(quest))return marketAllVisited()?'五冊已齊 · 回漢陽會合處':'京畿查冊 '+profile.marketVisits.length+'/5 · 步行至轉送管理員'
  if(quest.id===50005&&bambooMarketReturn())return '已保存水原位置 · 找敬辰續行，從漢陽返回'
  if(pendingBeginnerSupply(quest))return quest.id===50001?'購買雞肉 · 步行往元泰':'購買竹槍 · 步行找敬辰，再前往水原（軍營仍可代購）'
  if(originalQuestHuntPending(quest))return quest.id===50010&&profile.wokouTrailSeen?'山徑已記 · 由敬辰出發，徒步往望哨':'待狩獵 · 先步行到傳送官'
  if(requiresInstructorVisit(quest) && growth.quests[profile.journeyStep]===quest && profile.acceptedQuest===quest.id)return '回盧恩處再談一次'
  return quest.npc+' · '+originalQuestProgress(quest)
}
function walkToOriginalQuest(quest) {
  if(growth.quests[profile.journeyStep]!==quest)return tutorialJournal()
  if(quest.id===50005&&bambooMarketReturn())return goToStation(1)
  if(pendingBeginnerSupply(quest))return goToStation(quest.id===50005?1:2)
  if(levelLessonNeedsHunt(quest))return goToStation(1)
  if(foodLessonActive(quest)&&!profile.soup&&!profile.chicken)return goToStation(2)
  if(pendingMarketSurvey(quest))return goToStation(1)
  if(originalQuestHuntPending(quest)){
    enterTown()
    town.questTravel=quest
    visitStation(townStops[1])
    if(mode==='town'&&!town.goal)town.questTravel=null
    return
  }
  const station=instructorIndex(quest)
  if(station>=0)goToStation(station)
}
function originalMainChapter(index) {
  const chapter=originalMainChapters[index]
  if(!chapter)return tutorialJournal()
  const quests=chapter.ids.map(id=>growth.quests.find(q=>q.id===id)).filter(Boolean)
  journalPanel('第 '+(index+1)+' 章 · '+chapter.title,chapter.summary,[
    ...quests.map((quest,i)=>({label:(i+1)+'　'+quest.title,detail:originalQuestRouteHint(quest)+
      (quest.id===50008?' · 沿京畿商路查閱五冊':''),disabled:quest!==growth.quests[profile.journeyStep],
      click:()=>walkToOriginalQuest(quest)})),
    ...(chapter.ids.includes(terrainLessonId)?[{label:'查閱原作入口指引',detail:'區分妙賢後續與玄旭每日委託',click:()=>thousandLakeFieldNotes(()=>originalMainChapter(index))}]:[]),
    {label:'返回原作主線',click:tutorialJournal},
    {label:'返回任務簿',click:questJournal}
  ])
}
function tutorialJournal() {
  const current=growth.quests[profile.journeyStep]
  journalPanel('原作主線 · 新手軍營','按原作任務前置順序推進。章節分組為 OpenRoad 編排，個別操作或路線另標改編。',[
    ...originalMainChapters.map((chapter,i)=>{
      const finished=chapter.ids.filter(id=>growth.quests.slice(0,profile.journeyStep).some(q=>q.id===id)).length
      return {label:'第 '+(i+1)+' 章 · '+chapter.title,detail:finished+'／'+chapter.ids.length+' 項完成'+
        (chapter.ids.includes(current?.id)?' · 目前章節':finished===chapter.ids.length?' · 已完成':''),click:()=>originalMainChapter(i)}
    }),
    {label:'玩法講解',click:()=>showTutorial(0,tutorialJournal)},
    {label:'返回任務簿',click:questJournal}
  ])
}

function sideJournal() {
  journalPanel('支線同收服委託','呢度係單次委託，唔阻主線。',[
    {label:'白七 · '+growth.sideQuest.title,detail:profile.sideState==='complete'?'已完成':profile.sideState==='accepted'?(tombQuestDone()?'可以覆命':'武寧王陵 · 進行中'):'武寧王陵 · 可接',click:tombQuestDesk},
    ...sealContracts.map(c=>({label:'漢陽 · '+growth.units[c.id].name,detail:sealStatus(c),click:()=>sealDesk(c)})),
    {label:'返回任務簿',click:questJournal}
  ])
}

function journalSupplyOrder() {
  const id=profile.trainingOrder, rule=trainingRules[id]
  if (!rule) return advancedJournal()
  const fields=availableHuntFields().filter(f=>f.tier>=2)
  journalPanel('軍需訓練 · '+growth.units[id].name,'呢張訓練單跟傭兵轉職路線。完成以下巡獵先有軍需材料。\n'+
    materialText(rule.items).join('\n'),[
    ...fields.map(f=>({label:fieldName(f),detail:'一局 '+clockText(f.duration),click:()=>fieldStart(f)})),
    {label:'返回進階試煉',click:advancedJournal},{label:'返回任務簿',click:questJournal}
  ])
}

function advancedJournal() {
  const day = currentDivine()
  journalPanel('進階試煉','轉職、神獸訓練同傭兵軍需唔會阻主線。',[
    {label:'主角轉職 · 獵人／神弓',detail:profile.heroJob==='divineArcher'?'已二轉 · 可加特性':profile.heroJob==='hunter'?'已一轉 · 神弓門檻 Lv.250／800 萬信用經驗':'主角 Lv.150 開放一轉試煉',click:heroPromotionDesk},
    {label:'雲師 · 每日神獸訓練',detail:'Lv.185 · 今日 '+day.step+'/'+divineTargets.length+' 關已完成',click:divineDesk},
    ...(profile.trainingOrder ? [{label:'進行中嘅軍需訓練',detail:growth.units[profile.trainingOrder].name,click:journalSupplyOrder}] : []),
    {label:'返回任務簿',click:questJournal}
  ])
}

// #50014 QuestText 24301–24304: a lesson, not an actual application or investment.

const guildDrillTitle='盧恩 · 商團資格演練'
const guildDrillCases=[
 {caseText:'一位商人在本城沒有加入其他商團，想加入已有的商團。應先走哪一步？',answers:['向大房提出入團申請','證明自己持有投資最高的城池','先把信用練到二十再創團'],right:0,out:'加入既有商團先申請，由大房審核；創團和投資是不同的途徑。'},
 {caseText:'一位團員已是某座城池投資額最高的商人，但不想另創商團。他屬於哪一類？',answers:['大房','團員，最高投資沒有意義','行首'],right:2,out:'商團成員在至少一座村莊投資居首，可以成為行首。'},
 {caseText:'一位商人已達三十等、信用二十等，但未在任何村莊投資居首。他現時可創立商團嗎？',answers:['可以，人物等級已達標','不可以，仍須在至少一村投資居首','可以，只需向別團大房申請'],right:1,out:'大房三項條件須同時符合：人物三十等、信用二十等、最少一座村莊投資居首。'}
]
let guildDrillSession=0
function guildRoleDrill(quest,contact,choices,step=0,feedback=''){
 const eligible=()=>quest.id===guildLessonId&&growth.quests[profile.journeyStep]===quest&&profile.acceptedQuest===quest.id&&!run&&distance(town.player,contact)<=39
 if(!eligible())return
 mode='guildRoleDrill'
 const token=++guildDrillSession, current=()=>token===guildDrillSession&&mode==='guildRoleDrill'&&get('panelTitle').textContent===guildDrillTitle&&eligible()
 const q=guildDrillCases[step]
 const next=()=>{if(current())guildRoleDrill(quest,contact,choices,step+1)}
 const back=()=>{if(current())guildRoleCheck(quest,contact,null,choices)}
 panel(guildDrillTitle, (q?'案例 '+(step+1)+'/3 · '+q.caseText:'三項案例已辨清。這是演練，不會提交申請、投資或建立商團。')+(feedback?'\n\n'+feedback:''),[
  ...(q&&!feedback?q.answers.map((answer,i)=>({label:answer,click:()=>{
   if(current())guildRoleDrill(quest,contact,choices,step,i===q.right?'已核對。'+q.out:'再想一想。'+q.out)
  }})):[]),
  ...(q&&feedback?[{label:feedback.startsWith('已核對。')?'查看下一項案例':'重新作答',click:feedback.startsWith('已核對。')?next:()=>{if(current())guildRoleDrill(quest,contact,choices,step)}}]:[]),
  {label:'返回三種商團身分',click:back}
 ],'storyTab',contact.portrait)
}

function guildRoleCheck(quest,contact,choice,choices) {
  if(quest.id!==guildLessonId||growth.quests[profile.journeyStep]!==quest||profile.acceptedQuest!==quest.id||
    run||distance(town.player,contact)>39)return
  mode='guildRoleCheck'
  const lv=grade(growth.experience,profile.heroExperience), credit=creditLevel(profile)
  const roles={
    member:['團員','須先確認沒有加入其他商團，再到擬加入的商團所在村莊提出申請，由大房審核。各商團的收錄條件可以不同。'],
    investor:['行首','在商團內成為至少一座村莊的最高投資者，方可成為行首。只看角色等級或信用，不能判定是否具備這個資格。'],
    founder:['大房','創立商團者才是大房。須達角色三十級、信用二十級，並為至少一座村莊的最高投資者。']
  }
  const current=()=>mode==='guildRoleCheck'&&get('panelTitle').textContent==='盧恩 · 商團身分查閱'&&
    !run&&distance(town.player,contact)<=39&&growth.quests[profile.journeyStep]===quest&&profile.acceptedQuest===quest.id
  const found=roles[choice]
  const actual=choice==='founder'
    ? '\n\n本存檔可核對的條件：\n角色等級 '+lv+'／30 · '+(lv>=30?'已達標':'未達標')+'\n信用等級 '+credit+'／20 · '+(credit>=20?'已達標':'未達標')
    : ''
  panel('盧恩 · 商團身分查閱',(found?found[0]+'：'+found[1]+actual:'可選擇一種身分，查閱原作條件。')+
    '\n\n只供學習。此處不核實商團會籍或村莊投資，也不會提交申請或成立商團。',[
      {label:'試做三項資格案例（可略）',detail:'團員、行首、大房；不費銀兩。',click:()=>{if(current())guildRoleDrill(quest,contact,choices)}},
      ...Object.entries(roles).map(([key,[name]])=>({label:'查閱'+name,disabled:choice===key,click:()=>{if(current())guildRoleCheck(quest,contact,key,choices)}})),
      {label:'返回盧恩課程',click:()=>{if(current()){mode='journey';guildLessonDesk(quest,contact,true,[...choices])}}},
      {label:'離開課程 · 返回村莊',click:()=>{if(current())enterTown()}}
    ],'storyTab',contact.portrait)
}
function guildLessonDesk(quest, contact, physical, choices) {
  const terrain=quest.id===terrainLessonId
  const followUp = profile.acceptedQuest === quest.id
  const visit = physical ? {quest,followUp} : null
  guildLessonVisit = visit
  if (!physical) {
    choices.unshift({label:'步行前往盧恩',click:()=>goToStation(3)})
    panel(quest.title, questStatus(quest).text,choices,'storyTab',contact.portrait)
    return
  }
  const terrainText = followUp
    ? '盧恩：「千年湖在朝鮮光州附近。到入口後，可以找世代管理千年湖的妙賢；信中請託仍等人查明。」\n\n盧恩：「原作的傳送符可直達入口，使用一次便會消失。我的課到這裡告一段落，往後也別忘了在軍營學過的事。」\n\n本作目前只保留原作獎勵中的傳送符記錄，不開放使用、傳送或領取妙賢的委託。'
    : '盧恩：「我收到一封求助信，說朝鮮有一處叫千年湖的特殊地形，需要商人相助。世界各地都有這些地方，棲息著比平常更難對付的怪物，狩獵得來的經驗與物品也更豐厚。」\n\n盧恩：「筆跡像是女子所寫，寄件人卻還不清楚。先記下這些，再回來聽我說明怎樣找到入口。」'
  const text = terrain ? terrainText : followUp
    ? '盧恩：「若未加入任何商團，可到該團所在的村莊提出申請，由大房審核。入團後先當團員；若是至少一座村莊的最高投資者，便可成為行首。」\n\n盧恩：「創團另有條件：角色三十級、信用二十級，也要是至少一座村莊的最高投資者。那是創團的條件，今日只是講解，不必現在加入或創立。」'
    : '盧恩：「討伐海賊的消息已傳到朝廷，也有商團想招攬你。所謂商團，就是志同道合的商人結伴，在交易、作戰和狩獵時互相扶持。入團另有團員優惠與技能。」\n\n盧恩：「若想知道團員、行首和大房有何分別，請一會兒再來找我。」'
  if(followUp&&!terrain){
    const lessonChoices=[...choices]
    choices.unshift({label:'查閱商團身分與條件（可略）',click:()=>{
      if(guildLessonVisit!==visit||mode!=='journey'||get('panelTitle').textContent!==quest.title)return
      guildLessonVisit=null
      guildRoleCheck(quest,contact,null,lessonChoices)
    }})
  }
  if(followUp)choices.unshift({label:terrain?'聽畢並結束地形課程':'聽畢並交回商團課程',click:()=>finishJourney(quest,visit)})
  else choices.unshift({label:terrain?'聽完千年湖來信':'聽完商團簡介',click:()=>{
    if(growth.quests[profile.journeyStep]!==quest || profile.acceptedQuest ||
      guildLessonVisit!==visit || mode!=='journey' || distance(town.player,contact)>39)return
    profile.acceptedQuest=quest.id
    profile.huntCounts={}
    save()
    enterTown()
  }})
  panel(quest.title,text,choices,'storyTab',contact.portrait)
}

const restoredBeginnerZone = {50002:'北郊',50007:'北郊',50009:'倭寇地區（新手）',50010:'倭寇地區（新手）',50011:'西面路口',50012:'海賊地區（新手）',50013:'海賊地區（新手）'}
const restoredBeginnerText = {
  50002:'走出軍營，到北邊討伐二十隻狸貓，再回來向韓逸覆命。覆命時，他會交給你下一課準備好的半雞湯。',
  50007:'既已招募傭兵，且到北郊一試身手。近來山賊屢擾行旅，請討伐二十名山賊，再回軍營向韓逸覆命。',
  50009:'韓逸已將你討伐山賊的經過告訴我。請往西北越過山地，討伐倭寇與鐵炮倭寇各二十名，再回來覆命。',
  50010:'盧恩：「倭寇雖受挫，仍像受過操練的隊伍。若有人在後方整頓他們，光擊退先頭的人也不夠。請繼續沿山路，尋找帶隊的倭寇頭目。」',
  50011:'倭寇頭目敗退後，山賊改在軍營西面的路口聚集。盧恩懷疑他們想和西岸登陸的海賊聯手，命你先討伐弓手山賊與鐵鎚山賊各三十名，再回營覆命。',
  50013:'據報，海賊船長已從西岸登陸，正在清點前哨的損失。請前往新手軍營西岸的海賊地區，擊退船長，再向盧恩覆命。',
  50012:'盧恩：「海賊已在西岸築起前哨。他們比山賊與倭寇難對付，但渡海未久，尚不能發揮全部實力。現在正是出兵的時候。接令後可找敬辰，由他指引前往西岸。」'
}
function atRestoredBeginnerContact(quest=growth.quests[profile.journeyStep]){return !run&&distance(town.player,townStops[instructorIndex(quest)])<=39}

// #50003: satiety goal 4,000; native food #3971 restores 50%, #140 restores 50 points.
// QuestText #24163–64: sum deployed levels, then divide by 10; this local practice rounds down.
const rationPracticeActive=q=>q?.id===50003&&growth.quests[profile.journeyStep]===q&&profile.acceptedQuest===q.id
const rationPracticeCost=ids=>Math.floor((grade(growth.experience,profile.heroExperience)+ids.reduce((sum,id)=>sum+unitLevel(profile,id),0))/10)
function rationPracticeTravel(quest){
  const clerk=townStops[1],near=()=>!run&&distance(town.player,clerk)<=39
  if(!near()||!rationPracticeActive(quest))return
  const field=availableHuntFields().find(northBanditField)
  if(!field)return
  const cost=rationPracticeCost(profile.squad.slice(0,squadLimitFor(profile,true)))
  mode='rationPracticeTravel'
  panel('敬辰 · 北郊糧秣演練','只限自願參加的一場北郊巡獵。原作按出陣全隊等級總和的十分之一扣飽度；本作演練將總數向下取整，飽度最低為零，不扣體力。'+
    '目前飽度 '+profile.satiety+'，以現有出陣名單預計扣 '+Math.min(cost,profile.satiety)+'（原算式 '+cost+'）。',[
    {label:'開始巡獵 · 演練糧秣',detail:'結算後須補足 4,000 才能交回原作課程。可不參加。',field,click:()=>{
      if(mode==='rationPracticeTravel'&&get('panelTitle').textContent==='敬辰 · 北郊糧秣演練'&&near()&&rationPracticeActive(quest))
        fieldStart(field,null,null,quest)
    }},
    {label:'返回軍營道路',click:enterTown}
  ],'travelTab',clerk.portrait)
}
const lessonChickenCost=350 // Existing OpenRoad camp price; original local retail prices vary.
const foodLessonActive=q=>q?.id===50003&&growth.quests[profile.journeyStep]===q&&profile.acceptedQuest===50003&&profile.satiety<q.quantity
function lessonFoodActions(quest,source,returnTo) {
  if(!foodLessonActive(quest))return []
  const satiety=profile.satiety
  const inPanel=()=>source==='journey'
    ? mode==='journey'&&get('panelTitle').textContent===quest.title&&atRestoredBeginnerContact(quest)
    : mode==='gear'&&get('panelTitle').textContent==='背包'
  return [
    {field:'soup',label:'飲用半雞湯',name:'碗',gain:quest.quantity/2},
    {field:'chicken',label:'食用雞肉',name:'份',gain:50}
  ].flatMap(({field,label,name,gain})=>{
    const count=profile[field],recover=Math.min(gain,quest.quantity-satiety)
    return count>0?[{label,detail:'恢復 '+recover+' 飽度 · 剩餘 '+count+' '+name,click:()=>{
      if(!inPanel()||run||!foodLessonActive(quest)||profile[field]!==count||profile.satiety!==satiety)return
      profile[field]=count-1
      profile.satiety=satiety+recover
      save();returnTo()
    }}]:[]
  })
}
function foodLessonCounter(q){
  const here=()=>mode==='gear'&&!run&&get('panelTitle').textContent===('商人・元泰')&&distance(town.player,townStops[2])<=39
  if(!foodLessonActive(q))return []
  if(distance(town.player,townStops[2])>39)return [{label:'步行前往元泰的糧食櫃',click:()=>goToStation(2)}]
  const balance=profile.silver, chicken=profile.chicken
  const rows=[{label:'買雞肉作食糧',detail:lessonChickenCost+' 銀兩 · 雞肉可在背包食用，恢復 50 飽度',disabled:balance<lessonChickenCost,
    click:()=>{
      if(!here()||!foodLessonActive(q)||profile.silver!==balance||profile.chicken!==chicken||balance<lessonChickenCost)return
      profile.silver-=lessonChickenCost
      profile.chicken+=1
      save();gearShop()
    }},
    {label:'打開背包 · 食用食糧',click:()=>{if(here()&&foodLessonActive(q))lootLedger()}}]
  if(!profile.soup&&!profile.chicken&&!profile.foodLessonRelief){
    const satiety=profile.satiety, bowls=Math.ceil((q.quantity-satiety)/(q.quantity/2))
    rows.unshift({label:'請領缺失的教學補給',detail:'舊存檔若已沒有食糧，可補領半雞湯 '+bowls+' 碗；本作補救，每課只可領一次。',click:()=>{
      if(!here()||!foodLessonActive(q)||profile.soup||profile.chicken||profile.satiety!==satiety||profile.foodLessonRelief)return
      profile.foodLessonRelief=true
      profile.soup=bowls
      save();gearShop()
    }})
  }
  return rows
}
// Quest #50004 / QuestText 24168–24180: recommended bandit hunt, not an additional quest objective.
const currentLevelLesson=q=>q?.id===50004&&growth.quests[profile.journeyStep]===q&&profile.acceptedQuest===q.id
const levelLessonNeedsHunt=q=>currentLevelLesson(q)&&!questStatus(q).done
function levelLessonTravel(){
  const q=growth.quests[profile.journeyStep], near=()=>!run&&distance(town.player,townStops[1])<=39
  if(!levelLessonNeedsHunt(q)||!near())return false
  const field=availableHuntFields().find(f=>f.map===366&&f.zone==='北郊'&&allFieldMonsters(f).includes('M07'))
  if(!field)return false
  mode='levelLessonTravel'
  panel('敬辰 · 北郊練習','北郊有山賊出沒。從這裡前往現有的北郊狩獵路線，照常獲得經驗。主角達五級便可回營；無須擊倒指定數目的怪物。',[
    {label:'前往北郊狩獵',detail:'原作新手軍營 Map366 · 現有戰場',field,click:()=>{
      if(mode==='levelLessonTravel'&&get('panelTitle').textContent==='敬辰 · 北郊練習'&&near()&&levelLessonNeedsHunt(q))fieldStart(field,null,null,null,null,null,q)
    }},
    {label:'查看其他狩獵地點',click:()=>expeditionDesk(null,'hunt')},
    {label:'返回軍營道路',click:enterTown}
  ],'travelTab',townStops[1].portrait)
  return true
}
function recruitLessonTravel(){
  const q=growth.quests[profile.journeyStep]
  const near=()=>!run&&distance(town.player,townStops[1])<=39
  if(q?.id!==50006||profile.acceptedQuest!==q.id||!near()||questStatus(q).done)return false
  mode='expedition'
  panel('敬辰 · 前往漢陽訓練所', '敬辰：「沿軍營道路來找我就對了。原作可由移動管理員前往本國都城。這次抵達漢陽會合處後，請沿路步行至城標旁的招募處。會合路線為本作改編。」\n'+questStatus(q).text.split('\n')[1], [
    {label:'搭乘接應至漢陽 · 再步行往訓練所',click:()=>{if(mode==='expedition'&&growth.quests[profile.journeyStep]===q&&profile.acceptedQuest===q.id&&near()&&!questStatus(q).done)enterMarketWalk('recruit121')}},
    {label:'查看其他傳送地點',click:()=>expeditionDesk()},
    {label:'返回軍營道路',click:enterTown}
  ],'travelTab',townStops[1].portrait)
  return true
}
// #50000 uses two original NPC260 conversations. General gameplay help is independent.
const hanWelcomeHere=()=>mode==='journey'&&!run&&distance(town.player,townStops[0])<=39&&get('panelTitle').textContent===growth.quests[0].title
const hanWelcomePending=()=>growth.quests[profile.journeyStep]?.id===50000&&profile.acceptedQuest===50000
const beginnerChickenPrice=350 // Existing adaptation, not a claim about the original market's selling price.
function hanWelcomeDesk(quest,physical,choices){
 const contact=townStops[0],followUp=hanWelcomePending()
 const visit=physical?{quest,followUp}:null
 hanWelcomeVisit=visit
 if(!physical){
   return panel(quest.title,questStatus(quest).text,[{label:'步行前往韓逸',click:()=>goToStation(0)},...choices],'storyTab',contact.portrait)
 }
 const current=()=>hanWelcomeVisit===visit&&hanWelcomeHere()&&growth.quests[profile.journeyStep]===quest
 const guide={label:'查看操作說明',detail:'可略，不會啟動或結算原作任務。',click:()=>{if(current()){hanWelcomeVisit=null;showTutorial(0,enterTown)}}}
 if(followUp)return panel(quest.title,'韓逸：「軍營的環境可還熟悉？接下來按部就班，便能學會商賈所需的本領。」\n只有與韓逸再次交談才會領到第一桶金；不必購買任何東西。',[
   {label:'再與韓逸交談 · 領取第一桶金',click:()=>{if(current()&&hanWelcomePending())finishJourney(quest,visit)}},
   {label:'先步行查看元泰店面（可略）',click:()=>{if(current())goToStation(2)}},
   guide,...choices
 ],'storyTab',contact.portrait)
 return panel(quest.title,'韓逸：「我是指導見習商人的韓逸。朝廷為初入行的商人設立這座村莊。且先熟悉四周，待會兒再來找我。」',[
   {label:'聽完韓逸介紹 · 回到軍營道路',click:()=>{
     if(!current()||profile.acceptedQuest)return
     profile.acceptedQuest=quest.id;profile.huntCounts={}
     hanWelcomeVisit=null;save();enterTown()
   }},
   guide,...choices
 ],'storyTab',contact.portrait)
}
function hanMarketPreview(){
 const contact=townStops[2]
 const atShop=()=>!run&&distance(town.player,contact)<=39
 if(!hanWelcomePending()||mode!=='gear'||!atShop()||get('panelTitle').textContent!=='商人・元泰')return
 mode='hanMarketPreview'
 const price=beginnerChickenPrice,balance=profile.silver
 panel('元泰 · 軍營店面預覽',
  '我是軍營商人元泰。下一課會請你來買一份雞肉（原作物品 #140）；本作價格 '+price+' 銀兩。現在只是熟悉店面，尚不需買。\n'+
  '目前持有 '+balance.toLocaleString('en-CA')+' 銀兩。韓逸的起步資金須由你回去與他交談領取。',[
   {label:'步行返回韓逸',click:()=>{if(mode==='hanMarketPreview'&&hanWelcomePending()&&atShop())goToStation(0)}},
   {label:'返回軍營道路',click:enterTown}
 ],'storyTab',contact.portrait)
}
function hanTradeHere(quest) {
  return mode==='journey'&&!run&&growth.quests[profile.journeyStep]===quest&&quest.id===50001&&
    profile.acceptedQuest===quest.id&&profile.chicken>=quest.quantity&&atRestoredBeginnerContact(quest)
}
function canFinishTradeLesson(quest,visit) {
  return !!(visit&&hanTradeVisit===visit&&visit.quest===quest&&visit.stage==='review'&&hanTradeHere(quest)&&
    get('panelTitle').textContent==='生意的基本 · 貨價比較')
}
function hanTradeReview(quest) {
  if(!hanTradeHere(quest)||get('panelTitle').textContent!==quest.title)return
  const visit={quest,stage:'review'}
  hanTradeVisit=visit
  const compare='韓逸：「你選的雞肉很新鮮。識貨之後，還要比較各地的存量與價格。例如漢陽只有一百份雞肉、平壤卻有一萬份，平壤貨源較多，通常較便宜。」\n\n例題存量（並非即時行情）\n漢陽：100 份　｜　平壤：10,000 份\n\n韓逸：「實際入貨前還要查價。買賣可累積信用；信用等級提高後，可購買的貨品種類也會增加。原作每日所得的信用另有上限。現在把雞肉交給我吧。」'
  panel('生意的基本 · 貨價比較',compare,[
    {label:'交付雞肉 ×1 · 向韓逸覆命',click:()=>finishJourney(quest,visit)},
    {label:'稍後交付 · 返回村莊',click:()=>{if(canFinishTradeLesson(quest,visit)){hanTradeVisit=null;enterTown()}}}
  ],'storyTab',townStops[0].portrait)
}
// #50004 QuestText 24174–24179: try allocating the four points from one sample level.
const levelPracticeTitle='韓逸 · 能力值分配演練'
function levelPointPractice(quest){
  if(mode!=='journey'||get('panelTitle').textContent!==quest.title||quest.id!==50004||!atRestoredBeginnerContact(quest)||
    growth.quests[profile.journeyStep]!==quest||profile.acceptedQuest!==quest.id||!questStatus(quest).done)return
  const stats=['力量','敏捷','生命力','智力'], points=[0,0,0,0]
  mode='levelPointPractice'
  let revision=0
  function render(){
    const frame=++revision
    const current=()=>frame===revision&&mode==='levelPointPractice'&&get('panelTitle').textContent===levelPracticeTitle&&
      growth.quests[profile.journeyStep]===quest&&profile.acceptedQuest===quest.id&&atRestoredBeginnerContact(quest)
    const remaining=4-points.reduce((a,b)=>a+b,0)
    const controls=stats.flatMap((name,i)=>[
      {label:name+' +1',detail:'目前分配 '+points[i],disabled:!remaining,click:()=>{if(current()&&remaining){points[i]++;render()}}},
      ...(points[i]?[{label:name+' −1',click:()=>{if(current()){points[i]--;render()}}}]:[])
    ])
    controls.push({label:'重置四點',disabled:remaining===4,click:()=>{if(current()){points.fill(0);render()}}},
      {label:'結束演練 · 返回韓逸課程',click:()=>{if(current())journeyDesk()}})
    const text=[
      '模擬原作升一級所得的四點。只供比較，不更改實際能力、裝備或特性點。',
      '尚可分配 '+remaining+'／4 點。',
      '生命力每點增加 4 最大體力；智力每點增加 4 最大法力。',
      '本次原作換算：體力上限 +'+points[2]*4+'；法力上限 +'+points[3]*4+'。',
      '力量關乎負重與攻防，敏捷關乎命中與閃避；本演練不假定這兩項的精確戰鬥公式。'
    ]
    panel(levelPracticeTitle,text.join('\n'),controls,'storyTab',townStops[0].portrait)
  }
  render()
}
// #50006 QuestText 24201–04: actual roster muster before the next field lesson; optional, no new hire.
function reviewRecruitMuster(q){
  const title='韓逸 · 出戰點名'
  const local=()=>q?.id===50006&&growth.quests[profile.journeyStep]===q&&profile.acceptedQuest===q.id&&
    atRestoredBeginnerContact(q)&&questStatus(q).done
  if(!local()||mode!=='journey'||get('panelTitle').textContent!==q.title)return
  mode='recruitMuster'
  let revision=0
  function draw(){
    const frame=++revision,cap=squadLimitFor(profile,true)
    const fielded=profile.squad.slice(0,cap)
    const qualified=recruitStock.soldier.filter(({id})=>Object.hasOwn(profile.roster,id)).map(({id})=>id)
    const reserves=qualified.filter(id=>!fielded.includes(id))
    const alreadyListed=new Set(profile.squad)
    const current=()=>frame===revision&&mode==='recruitMuster'&&get('panelTitle').textContent===title&&local()
    const names=ids=>ids.length?ids.map(id=>growth.units[id].name).join('、'):'無'
    const text=['名冊合資格 '+qualified.length+' 位；後備同樣計入招募任務。',
      '下一場可出戰 '+fielded.length+'／'+cap+' 位（本作依信用等級等條件計算）。',
      '現役：'+names(fielded)+'。','合資格後備：'+names(reserves)+'。',
      '原作教學：人手增多，宜多預備糧食；傭兵到達各自的條件後可轉職。本點名不招募、不收費，也不要求改動陣容。']
    const choices=reserves.filter(id=>!alreadyListed.has(id)).map(id=>({label:'安排出戰 · '+growth.units[id].name,unit:id,
      detail:profile.squad.length>=cap?'目前滿員；可到訓練所調整。':'加入空缺，不移除現役，也不收費。',
      disabled:profile.squad.length>=cap,
      click:()=>{
        if(!current()||!Object.hasOwn(profile.roster,id)||profile.squad.includes(id)||profile.squad.length>=squadLimitFor(profile,true))return
        profile.squad.push(id);save();draw()
      }}))
    choices.push({label:'開啟訓練所陣容',click:()=>{if(current())barracks()}},
      {label:'回到韓逸面前',click:()=>{if(current())journeyDesk()}})
    panel(title,text.join('\n'),choices,'storyTab',townStops[0].portrait)
  }
  draw()
}
function journeyDesk(station) {
  hanTradeVisit=null
  const hanPhysical = mode==='town' && station===0 && distance(town.player,townStops[0])<=39
  hanWelcomeVisit = null
  const guildPhysical = mode==='town' && station===3 && distance(town.player,townStops[3])<=39
  guildLessonVisit = null
  mode = 'journey'
  const quest = growth.quests[profile.journeyStep]
  const choices = [{label:'返回原作主線',click:tutorialJournal},
    {label:'任務簿',click:questJournal},{label:'返回村莊',click:enterTown}]
  const index = instructorIndex(quest ?? growth.quests.at(-1))
  const contact = townStops[Number.isInteger(station) ? station : index]
  get('routeName').textContent = contact.label
  if (quest && contact.label !== quest.npc) {
    choices.unshift({label: '前往' + quest.npc, click: () => goToStation(index)})
    panel(contact.label, '下一個任務由' + quest.npc + '負責。', choices, 'storyTab', contact.portrait)
    return
  }
  if (!quest) {
    choices.unshift({label: '查看傳送地圖', click: expeditionDesk})
    panel('新手軍營任務已完成', '', choices, 'storyTab', contact.portrait)
    return
  }
  if(quest.id===50000)return hanWelcomeDesk(quest,hanPhysical,choices)
  if(requiresInstructorVisit(quest))return guildLessonDesk(quest,contact,guildPhysical,choices)
  if(physicalBeginnerContact(quest)&&!atRestoredBeginnerContact()){
    const instructor=quest.npc.split('・').at(-1)
    choices.unshift({label:'步行前往'+instructor,click:()=>goToStation(index)})
    return panel(quest.title,(restoredBeginnerText[quest.id]||questStatus(quest).text)+'\n須抵達'+instructor+'處，方可接取與覆命。',choices,'storyTab',contact.portrait)
  }
  const status = questStatus(quest)
  if(quest.id===50013&&beginnerCurrencyGuideOpen())choices.unshift({label:'步行找浩俊 · 查閱備戰價目（可略）',detail:'不影響船長任務。',click:()=>goToStation(5)})
  let action
  if (profile.acceptedQuest !== quest.id) {
    action = {label: '接受任務', click: () => {
      if(physicalBeginnerContact(quest)&&(growth.quests[profile.journeyStep]!==quest||profile.acceptedQuest||mode!=='journey'||!atRestoredBeginnerContact(quest)))return
      profile.acceptedQuest = quest.id
      profile.huntCounts = {}
      save()
      journeyDesk()
    }}
  } else if (quest.id===50001 && status.done) {
    action={label:'請韓逸查驗雞肉 · 比較貨價',detail:'先聽韓逸解說，確認後才交付雞肉。',click:()=>hanTradeReview(quest)}
  } else if (status.done) {
    action = {label: '向' + quest.npc.split('・').at(-1) + '覆命', click: () => finishJourney(quest)}
  } else if (quest.monsters.length) {
    action = quest.id===50002 ? {label:'步行找敬辰 · 前往北郊討伐狸貓',click:()=>{if(raccoonLessonPending())walkToOriginalQuest(quest)}}
      : quest.id===50007 ? {label:'步行找敬辰 · 討伐北郊山賊',click:()=>{if(beginnerBanditPending())walkToOriginalQuest(quest)}}
      : isWokouLesson(quest)?{label:quest.id===50010?'步行找敬辰 · 追蹤倭寇頭目':'步行找敬辰 · 前往西北山地',click:()=>{if(wokouLessonPending())walkToOriginalQuest(quest)}}
      : quest.id===50011?{label:'步行找敬辰 · 走西段道路',click:()=>{if(westRoadLessonPending())walkToOriginalQuest(quest)}}
      : isShoreLesson(quest)?{label:quest.id===50013?'步行找敬辰 · 追查岸上船長':'步行找敬辰 · 前往西岸前哨',click:()=>{if(shoreLessonPending())walkToOriginalQuest(quest)}}
      : {label: '查看任務目標地點', click: () => expeditionDesk(quest)}
  } else if (quest.id === 50003) {
    choices.unshift(...lessonFoodActions(quest,'journey',()=>journeyDesk()),{label:'步行往元泰的糧食櫃',detail:'米店食糧是原作的替代路線；本作由軍營元泰代售。',click:()=>goToStation(2)})
    action=null
  } else if (levelLessonNeedsHunt(quest)) {
     action={label:'步行往敬辰 · 前往北郊',click:()=>{if(levelLessonNeedsHunt(quest))goToStation(1)}}
   } else if (quest.id === 50006) {
    action = {label:'步行前往敬辰',detail:'先沿軍營道路抵達傳送處；後備傭兵也會計入。',click:()=>{if(growth.quests[profile.journeyStep]===quest&&profile.acceptedQuest===quest.id&&!questStatus(quest).done)goToStation(1)}}
  } else if (quest.id===50005 && bambooMarketPending()) {
    choices.unshift({label:'步行找敬辰 · 往水原買槍',detail:'先到漢陽，再步行至原作貨源水原；並非直接購買。',click:()=>{if(bambooMarketPending())goToStation(1)}})
    action={label:'步行前往軍營商人 · 代購',detail:'保留舊版軍營路線。',click:()=>{if(bambooMarketPending())goToStation(2)}}
  } else if (status.station !== undefined) {
    action = {label: '步行前往' + townStops[status.station].label, click: () => goToStation(status.station)}
  }
  if(quest.id===50008&&marketQuestActive())choices.unshift({label:'步行找元泰 · 查巡獵收購價（可略）',
    click:()=>{if(mode==='journey'&&get('panelTitle').textContent===quest.title&&atRestoredBeginnerContact(quest)&&marketQuestActive())goToStation(2)}})
  if(rationPracticeActive(quest))choices.unshift({label:'步行找敬辰 · 體驗戰後飽度（可略）',detail:'北郊一場，可直接略過。',click:()=>{
    if(mode!=='journey'||get('panelTitle').textContent!==quest.title||!atRestoredBeginnerContact(quest)||!rationPracticeActive(quest))return
    enterTown();town.questTravel=quest;visitStation(townStops[1])
  }})
  if(quest.id===50004&&profile.acceptedQuest===quest.id&&status.done)choices.unshift({
    label:'試分配能力值（可略）',detail:'只演練一級的四點，不改動存檔。',click:()=>levelPointPractice(quest)
  })
  if(quest.id===50006&&profile.acceptedQuest===quest.id&&status.done)choices.unshift({
    label:'向韓逸點名 · 查看出戰與後備（可略）',click:()=>reviewRecruitMuster(quest)
  })
  if (action) choices.unshift(action)
  const chapterIndex=originalMainChapters.findIndex(ch=>ch.ids.includes(quest.id))
  const part=chapterIndex<0?'新手軍營':'第 '+(chapterIndex+1)+' 章 · '+originalMainChapters[chapterIndex].title
  panel(quest.title, part + '\n' + (restoredBeginnerText[quest.id]?restoredBeginnerText[quest.id]+'\n':'') + status.text,
    choices, 'storyTab', contact.portrait)
}

function hearingEnding(mission,state) {
  if(mission?.hearingTraffic)return hearingTraffic[trafficPolicy(state)].ending
  if(mission?.sumiCross)return mission.ending
  if(mission?.yardAudit)return yardAuditRoutes[trafficPolicy(state)].ending
  if(mission?.northPass)return northPassTraffic[trafficPolicy(state)].ending
  if(!mission?.riftHearing)return mission?.ending ?? ''
  return mission.ending + (state.hearingPolicy==='watch' ? '\n\n「東堤只准輕車逐一通過，由玄旭點名。西埂只供巡堤人員通行，貨隊不得進入。」' :
    state.hearingPolicy==='close' ? '\n\n「請先繞行舊渡口。待元泰和玄旭再查驗東堤後，方可更換通行牌。」' : '')
}
function riftHearingContact(mission, state, i) {
  if(profile.coast!==state || coastStory[state.step]!==mission || !mission.riftHearing || !state.accepted || state.cleared || (i!==0&&i!==1))return coastStoryDesk()
  const bit = 1<<i, who=townStops[i===0?2:4]
  mode='journey';get('routeName').textContent=who.label+' · 商路復行'
  const words=i===0?'元泰：「封蠟完好，污染樣本的顏色也沒有加深。但封樣只能說明污流是否停止，不能證明堤防足以承載車輛。」\n\n你：「我會如實記下樣本沒有變化，不會把它當作全段堤防安全的證明。」':
    '玄旭：「東堤兩塊基石沒有再移位，輕車可依序通過。但西埂下方仍有一段懸空，只供巡堤人員步行，車輛不得駛入。」\n\n你：「我會分別記錄東堤和西埂的情況，不會籠統地寫成全線通行。」'
  panel(who.label+' · '+(i===0?'核對封樣':'對巡堤簿'),words,[
    {label:state.hearingChecks&bit?'回韓逸處核對':'將此記錄抄入驛簿',click:()=>{
      if(profile.coast!==state||coastStory[state.step]!==mission||!state.accepted||state.cleared)return coastStoryDesk()
      if(!(state.hearingChecks&bit)){state.hearingChecks=(state.hearingChecks??0)|bit;save()}
      coastStoryDesk()
    }},
    {label:'返回主線',click:coastStoryDesk}], 'storyTab',who.portrait)
}
function chooseHearingPolicy(mission,state,policy) {
  if(profile.coast!==state||coastStory[state.step]!==mission||!mission.riftHearing||!state.accepted||state.cleared||state.hearingChecks!==3||!['close','watch'].includes(policy))return
  state.hearingPolicy=policy
  state.cleared=true
  state.deployed=[]
  save()
  coastStoryDesk()
}

function coastStoryDesk() {
  const state = profile.coast
  const mission = coastStory[state.step]
  const contact = townStops[mission?.contact ?? 3]
  mode = 'journey'
  const arc = mission?.arc ?? (mission ? '鹽風海路' : coastStory.at(-1).arc ?? '鹽風海路')
  get('routeName').textContent = contact.label + ' · ' + arc
  const choices = [{label:'返回舊篇列表', click: campaignJournal}, {label:'返回村莊', click: enterTown}]
  if (!profile.claimed[3]) {
    choices.unshift({label:'查看驛站試煉', click: chapterMenu})
    panel('舊篇故事 · 鹽風海路', '白石關仲未打通。完成驛站試煉「白石關破陣」先會收到運鹽船嘅消息。', choices, 'storyTab', contact.portrait)
    return
  }
  if (state.step >= coastHunts.length) choices.unshift({label:'巡獵鹽風海路', detail: '兩張地圖 · 正常戰鬥經驗、掉落同討伐進度', click: () => expeditionDesk(null, 'coast')})
  if (!mission) {
    panel(arc + ' · 已完成', hearingEnding(coastStory.at(-1),state) + '\n\n海路同大觀嶺嘅巡獵照常開放。', choices, 'storyTab', contact.portrait)
    return
  }
  const reward = mission.reward
  if (state.cleared) choices.unshift({label:'向' + contact.label.split('・').at(-1) + '覆命', click: () => finishCoastMission(mission)})
  else if (state.accepted && mission.riftHearing) {
    choices.unshift(...((state.hearingChecks===3)?[
      {label:'東堤暫封 · 改走舊渡口',detail:'貨隊繞行舊渡口；東堤完成復查後才放行',click:()=>chooseHearingPolicy(mission,state,'close')},
      {label:'東堤限行 · 玄旭逐車點名',detail:'僅准輕車依序通過，西埂維持封閉',click:()=>chooseHearingPolicy(mission,state,'watch')}
    ]:[]),...[
      {label:'問元泰 · 核對封樣',bit:1,i:0},
      {label:'問玄旭 · 對巡堤簿',bit:2,i:1}
    ].map(s=>({label:s.label,detail:state.hearingChecks&s.bit?'已抄入驛簿 · 可回看':'未核對',click:()=>riftHearingContact(mission,state,s.i)})))
  } else if (state.accepted && mission.delivery) choices.unshift({label:'去搵商人・元泰', detail:'交路信 · 不用購買裝備', click:gearShop})
  else if (state.accepted) choices.unshift({label:(mission.hearingTraffic||mission.northPass?'前往':'出發去') + mission.name, detail:mission.hearingTraffic?hearingTraffic[trafficPolicy(state)].label:mission.yardAudit?yardAuditRoutes[trafficPolicy(state)].detail:mission.sumiInk?'經石棚送出乾拓紙':mission.sumiWind?'與橋匠協力試壓':mission.sumiEscort?'循燈線護送首隊行商':mission.sumiLamp?'點亮上下站，核驗燈號':mission.sumiWitness?'對過路簿同分箱印':mission.sumiCross?'從北棧裝封，循山徑交驗關牒':mission.northPass?'從北站步行至隆山四層':undefined, field:mission.sourceMap ? expeditionFields.find(field => field.map === mission.map && !field.zone) : undefined, click: () => startCoastMission(mission)})
  else choices.unshift({label:'接受任務', click: () => {
    if (!profile.claimed[3] || coastStory[state.step] !== mission || state.accepted) return
    state.accepted = true
    save()
    coastStoryDesk()
  }})
  const guide = storyMissionGuide(mission)
  const trafficMemo=mission.hearingTraffic?'\n\n本趟堤令：'+hearingTraffic[trafficPolicy(state)].label:''
  const hearingMemo=mission.riftHearing&&state.accepted&&!state.cleared?'\n\n韓逸：「兩份記錄須一併查核，方可更改通行牌。」'+
    '\n驛簿：封樣 '+(state.hearingChecks&1?'已核對':'未核對')+' · 巡堤 '+(state.hearingChecks&2?'已核對':'未核對'):''
  panel(mission.title, '舊篇故事 · ' + arc + ' · 第 ' + (chapters.length + state.step + 1) + ' 關 · ' + mission.name +
    '\n\n' + (state.cleared ? '下一步：向' + contact.label + '覆命。\n\n' + hearingEnding(mission,state) :
      (mission.delivery || mission.hearingTraffic || mission.northPass ? '任務目標：' + guide.objective : '戰鬥目標：' + guide.objective + '\n常見敵人：' + guide.mobs) + '\n\n' + mission.story + '\n\n' + mission.terrain + hearingMemo + trafficMemo) +
    '\n\n一次性獎勵：銀兩 ' + reward.silver + (mission.delivery || mission.northPass ? ' · 主角經驗 ' : ' · 主角／每位出戰傭兵經驗 ') + reward.hero +
    ' · 信用經驗 ' + reward.credit + (reward.item ? ' · ' + growth.dropNames[reward.item] + ' ×1' : ''), choices, 'storyTab', contact.portrait)
}

function startCoastMission(mission) {
  if (mission.delivery) return
  if (mode !== 'journey' && mode !== 'result') return
  if (!profile.claimed[3] || coastStory[profile.coast.step] !== mission || !profile.coast.accepted || profile.coast.cleared) return
  freeField = null
  if (mission.escort) stageIndex = 1
  start(false, mission)
}

function finishCoastMission(mission) {
  const state = profile.coast
  if (!profile.claimed[3] || coastStory[state.step] !== mission || !state.accepted || !state.cleared) return
  if(mission.riftHearing && (state.hearingChecks!==3 || !['close','watch'].includes(state.hearingPolicy)))return
  const {silver, hero, credit, troop, item} = mission.reward
  profile.silver += silver
  profile.heroExperience += hero
  profile.creditPoints += credit
  if (item) profile.loot[item] = (profile.loot[item] ?? 0) + 1
  for (const id of state.deployed) if (Object.hasOwn(profile.roster, id)) profile.roster[id] += troop
  profile.coast = {step: state.step + 1, accepted: false, cleared: false, deployed: [],...(state.hearingPolicy?{hearingPolicy:state.hearingPolicy}:{})}
  save()
  const contact = townStops[mission.contact]
  panel('已覆命 · ' + mission.title, hearingEnding(mission,state) + (item ? '\n\n已領取 ' + growth.dropNames[item] : ''), [
    {label: profile.coast.step === 1 ? '跟進潮汐圖' : profile.coast.step < coastStory.length ? '繼續' + (coastStory[profile.coast.step].arc ?? '鹽風海路') : '查看主線', click: coastStoryDesk},
    {label: '返回村莊', click: enterTown}], 'storyTab', contact.portrait)
}

function tombQuestDone() {
  return growth.sideQuest.monsters.every(target => (profile.sideCounts[target.code] ?? 0) >= target.quantity)
}

function tombQuestDesk() {
  const quest = growth.sideQuest
  mode = 'journey'
  get('routeName').textContent = quest.npc
  const choices = [{label: '返回支線列表', click: sideJournal}, {label: '返回村莊', click: enterTown}]
  const summary = huntSummary(quest, profile.sideCounts)
  let content = quest.intro + '\n' + summary
  if (profile.sideState === 'complete') {
    content = '已完成 · ' + summary
  } else if (profile.sideState === 'accepted') {
    if (tombQuestDone()) choices.unshift({label: '向白七覆命', click: finishTombQuest})
    else choices.unshift({label: '查看任務目標地點', detail: '武寧王陵 · 神劍之魂區', click: () => expeditionDesk(quest)})
  } else {
    choices.unshift({label: '接受委託',
      click: () => {
        if (profile.sideState) return
        profile.sideState = 'accepted'
        save()
        tombQuestDesk()
      }})
  }
  panel(quest.title, content, choices, 'storyTab', quest.portrait)
}

function finishTombQuest() {
  if (profile.sideState !== 'accepted' || !tombQuestDone()) return
  const {title, portrait, rewards, items} = growth.sideQuest
  profile.sideState = 'complete'
  profile.heroExperience += rewards.Exp
  profile.creditPoints += rewards.Credit
  for (const [id, quantity] of Object.entries(items)) profile.loot[id] = (profile.loot[id] ?? 0) + quantity
  save()
  const itemNames = Object.entries(items).map(([id, quantity]) => growth.dropNames[id] + ' ×' + quantity)
  panel('已覆命 · ' + title, '主角經驗 +' + rewards.Exp + ' · 信用經驗 +' + rewards.Credit + '\n' + itemNames.join(' · '),
    [{label: '查看背包', click: lootLedger}, {label: '返回支線列表', click: sideJournal}], 'storyTab', portrait)
}

// 告示板（教官・玄旭）：原作每日／每週／一次性任務，目標同獎勵跟原作
// 遊戲設定：信用經驗 = 原作 × 20（原作數字對比戰場結算太細）
const boardCreditScale = 20

function readBoard(saved) {
  const valid = new Set(growth.boardQuests.map(quest => String(quest.id)))
  const active = {}
  for (const [id, counts] of Object.entries(saved?.board?.active ?? {})) {
    const quest = boardQuest(id)
    if (!valid.has(id) || !quest || (quest.nativePirate && counts?.day!=null && counts.day!==boardPeriod('daily'))) continue
    active[id] = Object.fromEntries(quest.monsters.map(mob => [mob.code, Math.min(mob.quantity, count(counts?.[mob.code]))]))
  }
  for(const [id,counts] of Object.entries(active))if(boardQuest(id)?.nativePirate)counts.day=boardPeriod('daily')
  const done = Object.fromEntries(Object.entries(saved?.board?.done ?? {})
    .filter(([id, key]) => valid.has(id) && typeof key === 'string'))
  return {active, done}
}

function boardQuest(id) {
  return growth.boardQuests.find(quest => quest.id === Number(id))
}

function boardPeriod(cycle) {
  const now = new Date()
  if (cycle === 'once') return 'once'
  if (cycle === 'weekly') now.setDate(now.getDate() - (now.getDay() + 6) % 7)
  return now.getFullYear() + '-' + (now.getMonth() + 1) + '-' + now.getDate()
}


function readDivine(value, roster, day = boardPeriod('daily')) {
  if (value?.day !== day || !Number.isInteger(value.step) || value.step < 0 || value.step > divineTargets.length) {
    return {day, step: 0, accepted: false, cleared: false, deployed: []}
  }
  const accepted = value.accepted === true && value.step < divineTargets.length
  const cleared = accepted && value.cleared === true
  const deployed = cleared && Array.isArray(value.deployed) ? [...new Set(value.deployed.filter(id =>
    typeof id === 'string' && Object.hasOwn(roster, id)))].slice(0, squadMax) : []
  return {day, step: value.step, accepted, cleared, deployed}
}

function currentDivine() {
  const day = boardPeriod('daily')
  if (profile.divine.day !== day) profile.divine = readDivine(null, profile.roster, day)
  return profile.divine
}

const damunRingRewardText = '萬里商途獎勵：帶多聞或覺醒多聞出戰，打低每日神獸訓練嘅最終首領；覆命時出戰嘅多聞須達 Lv.210。每個存檔限領一枚。'
const jungjangRingRewardText = '萬里商途獎勵：帶增長或覺醒增長出戰，擊敗每日神獸訓練第二關狂魔紅雀；覆命時出戰嘅增長須達 Lv.210。每個存檔限領一枚。'
const gwangmokRingRewardText = '萬里商途獎勵：帶廣目或覺醒廣目出戰，擊敗每日神獸訓練第三關狂魔邪武；覆命時出戰嘅廣目須達 Lv.210。每個存檔限領一枚。'
function divineDesk() {
  const contact = growth.beginnerNpcs.MAPNPC1206
  mode = 'journey'
  get('routeName').textContent = contact.name
  const day = currentDivine()
  const target = divineTargets[day.step]
  const allowed = grade(growth.experience, profile.heroExperience) >= divineLevel
  const choices = []
  if (target && allowed) {
    if (!day.accepted) choices.push({label: '接受第 ' + (day.step + 1) + ' 關 · ' + target.name, click: () => {
      if (currentDivine() !== day || day.accepted) return divineDesk()
      day.accepted = true
      save()
      divineDesk()
    }})
    else if (!day.cleared) choices.push({label: '出發去' + fieldName(target.field), detail: '擊敗最終首領先算完成', field: target.field,
      click: () => { if (currentDivine() === day && !day.cleared) fieldStart(target.field); else divineDesk() }})
    else choices.push({label: '向雲師覆命', click: () => finishDivine(day)})
  }
  choices.push({label: '返回村莊', click: enterTown})
  const stages = divineTargets.map((row, index) => (index < day.step ? '✓ ' : index === day.step ? '▶ ' : '・') +
    (index + 1) + '　' + row.name + (index === day.step && day.cleared ? '（可以覆命）' : '')).join('\n')
  panel('雲師・每日神獸訓練', '需要主角 Lv. ' + divineLevel + '。每關打低一隻首領後覆命，按本機日期每日重置。\n' +
    '每關：信用經驗 +' + divineCredit.toLocaleString('zh-HK') + '、今局出戰傭兵每位經驗 +' + divineExp.toLocaleString('zh-HK') +
    (ownedEquipmentCount(damunRingId) ? '' : '\n\n多聞之戒 · ' + damunRingRewardText) +
    (ownedEquipmentCount(jungjangRingId) ? '' : '\n\n增長之戒 · ' + jungjangRingRewardText) +
    (ownedEquipmentCount(gwangmokRingId) ? '' : '\n\n廣目之戒 · ' + gwangmokRingRewardText) +
    '\n\n' + stages + (target ? '' : '\n今日五關已完成。'), choices, 'storyTab', contact.portrait)
}

function finishDivine(day) {
  if (day !== currentDivine() || !day.accepted || !day.cleared) return divineDesk()
  profile.creditPoints += divineCredit
  const paid = day.deployed.filter(id => Object.hasOwn(profile.roster, id))
  const damunRingAwarded = awardDamunRing(profile,day)
  const jungjangRingAwarded = awardJungjangRing(profile,day)
  const gwangmokRingAwarded = awardGwangmokRing(profile,day)
  for (const id of paid) profile.roster[id] += divineExp
  profile.divine = {...day, step: day.step + 1, accepted: false, cleared: false, deployed: []}
  save()
  const contact = growth.beginnerNpcs.MAPNPC1206
  panel('已覆命 · ' + divineTargets[day.step].name, '信用經驗 +' + divineCredit.toLocaleString('zh-HK') +
    ' · ' + paid.length + ' 位出戰傭兵獲得經驗。' + (profile.divine.step === divineTargets.length ? '\n今日五關已完成。' : '') +
    (damunRingAwarded ? '\n首次獎勵：多聞天王的戒指已放入背包。' : '') +
    (jungjangRingAwarded ? '\n首次獎勵：增長天王的戒指已放入背包。' : '') +
    (gwangmokRingAwarded ? '\n首次獎勵：廣目天王指環已放入背包。' : ''),
    [...(damunRingAwarded ? [{label:'查看多聞天王的戒指',item:damunRingId,click:() => itemDetail(damunRingId)}] : []),
      ...(jungjangRingAwarded ? [{label:'查看增長天王的戒指',item:jungjangRingId,click:() => itemDetail(jungjangRingId)}] : []),
      ...(gwangmokRingAwarded ? [{label:'查看廣目天王指環',item:gwangmokRingId,click:() => itemDetail(gwangmokRingId)}] : []),
      {label: '返回雲師', click: divineDesk}, {label: '返回村莊', click: enterTown}], 'storyTab', contact.portrait)
}

function recordDivineVictory(target) {
  if (run.isolated || !freeField || target !== run.finalBoss || !target.finalBoss) return
  const day = currentDivine()
  const expected = divineTargets[day.step]
  if (!day.accepted || day.cleared || !expected || expected.code !== target.monsterCode ||
    expected.field.map !== freeField.map || grade(growth.experience, profile.heroExperience) < divineLevel) return
  day.cleared = true
  day.deployed = [...new Set(run.deployedIds.filter(id => Object.hasOwn(profile.roster, id)))].slice(0, squadMax)
  save()
}

function atPirateNotice() {
  return !!run&&freeField?.nativePirateNotice===true&&distance(run.player,pirateNoticeSite)<=pirateNoticeSite.radius
}
function pirateNoticeAction(quest) {
  if(!atPirateNotice()||mode!=='paused')return false
  const day=boardPeriod('daily'),{active,done}=profile.board
  if(done[quest.id]===day||(quest.previous&&done[quest.previous]!==day))return false
  const prog=active[quest.id]
  if(prog?.day!==day){
    active[quest.id]={day,[quest.monsters[0].code]:0}
  }else{
    if(!boardQuestDone(quest))return false
    delete active[quest.id]
    done[quest.id]=day
    profile.heroExperience+=quest.rewards.Exp;profile.creditPoints+=quest.rewards.Credit
    for(const [id,quantity] of Object.entries(quest.items))profile.loot[id]=(profile.loot[id]??0)+quantity
  }
  save();pirateNoticeDesk()
  return true
}
function pirateNoticeDesk(){
  if(!atPirateNotice()||!['play','paused'].includes(mode))return
  mode='paused'
  const day=boardPeriod('daily'),{active,done}=profile.board
  const rows=pirateNoticeQuests.map(q=>{
    const counts=active[q.id]?.day===day?active[q.id]:null
    const finished=done[q.id]===day,locked=q.previous&&done[q.previous]!==day
    const ready=counts&&boardQuestDone(q)
    return {label:q.title+' · '+(finished?'今日已完成':locked?'先完成第'+(q.previous===71666?'一':'二')+'項':ready?'覆命':counts?'進行中':'接取'),
      detail:huntSummary(q,counts??{})+' · 經驗 '+q.rewards.Exp+'／信用 '+q.rewards.Credit+
        (q.id===71668?' · 古銅錢、勇氣的證明各一':'') ,
      disabled:finished||!!locked||!!(counts&&!ready),click:()=>pirateNoticeAction(q)}
  })
  panel('海賊洞窟一層 · 告示板','此處是海賊洞窟的原作告示。依次討伐海賊、鐵鉤海賊和骷髏兵。須在本層擊退指定目標，再回告示板覆命。告示牌按原作相對位置配置，本作戰場為改編。',[
    ...rows,{label:'繼續探索',click:resume}
  ])
}

function boardQuestDone(quest) {
  const counts = profile.board.active[quest.id]
  return Boolean(counts) && (!quest.nativePirate||counts.day===boardPeriod('daily')) && quest.monsters.every(mob => (counts[mob.code] ?? 0) >= mob.quantity)
}

function boardStatus(quest) {
  const heroLevel = grade(growth.experience, profile.heroExperience)
  if (profile.board.done[quest.id] === boardPeriod(quest.cycle)) return quest.cycle === 'once' ? '已完成' : quest.cycle === 'daily' ? '今日已完成' : '本週已完成'
  if (profile.board.active[quest.id]) return boardQuestDone(quest) ? '可以覆命' : huntSummary(quest, profile.board.active[quest.id])
  if (heroLevel < quest.level) return '需要主角 Lv. ' + quest.level
  return '可以接受'
}

function boardRewardText(quest) {
  const parts = []
  if (quest.rewards.Credit) parts.push('信用經驗 +' + quest.rewards.Credit * boardCreditScale)
  if (quest.rewards.Exp) parts.push('主角經驗 +' + quest.rewards.Exp)
  if (quest.rewards.Money) parts.push('銀兩 +' + quest.rewards.Money)
  for (const [id, amount] of Object.entries(quest.items)) parts.push(growth.dropNames[id] + ' ×' + amount)
  return parts.join(' · ')
}

const questCycleNames = {daily:'每日',weekly:'每週',once:'一次'}
const cleanBoardTitle = quest => quest.title.replace(/^\[[^\]]*\]\s*/, '')

// Native quest.txt #50016, #50017; QuestText 24428–39; MapNPC1199 / NPC 262.
const nativePeaceTitle='玄旭 · 原作每日委託'
const nativePeaceContact=()=>townStops[4]
const nativePeaceNearby=()=>!run&&!marketWalk&&distance(town.player,nativePeaceContact())<=39
let nativePeaceView=0
function walkToNativePeace(page=null){
 enterTown()
 town.nativePeaceTravel={page}
 visitStation(nativePeaceContact())
 if(!town.goal)town.nativePeaceTravel=null
}
function nativePeaceDesk(page=null){
 if(!nativePeaceNearby())return
 const version=++nativePeaceView,near=()=>nativePeaceView===version&&nativePeaceNearby()&&mode==='nativePeace'&&get('panelTitle').textContent===nativePeaceTitle
 const lv=grade(growth.experience,profile.heroExperience)
 const gate='原作門檻：角色 Lv.150。此角色 Lv.'+lv+(lv>=150?'（已達等級門檻）':'（尚未達標）')+'。'
 const note='原作逐項覆命，每項規格為全隊經驗 7,000,000、信用經驗 2,000、新手物物交換銅錢 ×3。此處只查閱，不可接取、出戰或領賞。'
 const lines={
  first:'「倭寇總監督官有時會在燈火通明的路上出沒。先沿倭寇出沒之處尋到櫻花樹盡頭，再留意那一段路。」\n\n#50016：擊退倭寇總監督官（N44）一名，回玄旭處覆命。這不是主線的倭寇頭目（N42）。',
  second:'「村莊仍受海賊侵擾。倭寇總監督官退去後，若還能作戰，請到海賊出沒的深處尋找偶爾現身的海賊王。」\n\n#50017：原作須先完成 #50016，再擊退海賊王（N45）一名並覆命。這不是西岸主線船長（N43）；此作未有 #50016 完成判定。'
 }
 mode='nativePeace'
 panel(nativePeaceTitle,(lines[page]??'「若你來問軍營每日委託，請分清這兩名首領。這兩件事不是盧恩的主線，也不同於告示板上的改編巡獵。」')+'\n\n'+gate+'\n'+note,[
  {label:'查閱第一項 · 倭寇總監督官',disabled:page==='first',click:()=>{if(near())nativePeaceDesk('first')}},
  {label:'查閱第二項 · 海賊王',disabled:page==='second',click:()=>{if(near())nativePeaceDesk('second')}},
  {label:'返回玄旭告示板',click:()=>{if(near())boardDesk()}},
  {label:'返回軍營道路',click:()=>{if(near())enterTown()}}
 ],'storyTab',nativePeaceContact().portrait)
}

function boardDesk(cycle) {
  mode = 'journey'
  const contact = townStops.find(stop => stop.id === 'MAPNPC1199')
  get('routeName').textContent = contact.label
  const kinds = Object.keys(questCycleNames)
  if (!kinds.includes(cycle)) {
    panel('玄旭嘅告示板','「改編委託」可接取；「原作每日委託」只供查問。兩者的首領與任務進度不相通。',[
      {label:nativePeaceNearby()?'向玄旭查問原作每日委託':'步行向玄旭查問原作每日委託',detail:'村莊的和平 #50016、#50017 · 原作 Lv.150 · 不接取',click:()=>{if(mode==='journey'&&get('panelTitle').textContent==='玄旭嘅告示板'){if(nativePeaceNearby())nativePeaceDesk();else walkToNativePeace()}}},
      ...kinds.map(kind=>{
        const quests = growth.boardQuests.filter(q=>q.cycle===kind&&!q.nativePirate)
        const ready=quests.filter(boardQuestDone).length
        return {label:questCycleNames[kind]+'任務',detail:quests.length+' 項'+(ready?' · '+ready+' 項可覆命':''),click:()=>boardDesk(kind)}
      }),
      {label:'返回任務簿',click:questJournal},{label:'返回村莊',click:enterTown}
    ],'storyTab',contact.portrait)
    return
  }
  const priority = status => status === '可以覆命' ? 0 : status === '可以接受' ? 2 : status.includes('/') ? 1 : 3
  const choices = growth.boardQuests.filter(q=>q.cycle===cycle).map(quest=>({quest,status:boardStatus(quest)}))
    .sort((a,b)=>priority(a.status)-priority(b.status)||a.quest.level-b.quest.level)
    .map(({quest,status})=>({label:cleanBoardTitle(quest),detail:status+' · '+boardRewardText(quest),
      click:()=>boardQuestDesk(quest.id,cycle)}))
  choices.push({label:'返回告示板分類',click:()=>boardDesk()},{label:'返回任務簿',click:questJournal})
  panel('玄旭 · '+questCycleNames[cycle]+'任務','擊殺可喺任何適用嘅普通狩獵地點計入。'+
    (cycle==='daily'?'每日午夜重置。':cycle==='weekly'?'每逢星期一重置。':'完成後唔會重置。')+
    '\n本作信用經驗係原作 ×'+boardCreditScale+'。',choices,'storyTab',contact.portrait)
  get('actions').closest('.sheet').scrollTop=0
}

function boardQuestDesk(id, cycle) {
  const quest = boardQuest(id)
  if(quest?.nativePirate)return expeditionDesk(quest)
  const contact = townStops.find(stop => stop.id === 'MAPNPC1199')
  const status = boardStatus(quest)
  const choices = []
  if (status === '可以接受') choices.push({label: '接受任務', click: () => {
    profile.board.active[quest.id] = Object.fromEntries(quest.monsters.map(mob => [mob.code, 0]))
    save()
    boardQuestDesk(quest.id,cycle)
  }})
  else if (status === '可以覆命') choices.push({label: '向玄旭覆命', click: () => finishBoardQuest(quest,cycle)})
  else if (profile.board.active[quest.id]) {
    choices.push({label: '查看任務目標地點', click: () => expeditionDesk(quest)})
    choices.push({label: '放棄任務', detail: '進度會清零', click: () => {
      delete profile.board.active[quest.id]
      save()
      boardDesk(cycle)
    }})
  }
  choices.push({label: '返回告示板', click:()=>boardDesk(cycle ?? quest.cycle)}, {label: '返回任務簿', click:questJournal})
  panel(quest.title, (quest.intro ? quest.intro + '\n\n' : '') + '目標 · ' + huntSummary(quest, profile.board.active[quest.id] ?? {}) +
    '\n獎勵 · ' + boardRewardText(quest) + '\n狀態 · ' + status, choices, 'storyTab', contact.portrait)
}

function finishBoardQuest(quest, cycle) {
  if (!boardQuestDone(quest)) return
  delete profile.board.active[quest.id]
  profile.board.done[quest.id] = boardPeriod(quest.cycle)
  profile.creditPoints += (quest.rewards.Credit ?? 0) * boardCreditScale
  profile.heroExperience += quest.rewards.Exp ?? 0
  profile.silver += quest.rewards.Money ?? 0
  for (const [id, amount] of Object.entries(quest.items)) profile.loot[id] = (profile.loot[id] ?? 0) + amount
  save()
  const contact = townStops.find(stop => stop.id === 'MAPNPC1199')
  panel('已覆命 · ' + quest.title, boardRewardText(quest) + '\n信用 Lv. ' + creditLevel(profile),
    [{label: '返回告示板', click:()=>boardDesk(cycle ?? quest.cycle)}, {label: '返回任務簿', click:questJournal}], 'storyTab', contact.portrait)
}

function countBoardKill(code) {
  let finished = false
  for (const [id, counts] of Object.entries(profile.board.active)) {
    const quest = boardQuest(id)
    if(quest?.nativePirate&&(!run||freeField?.nativePirateNotice!==true||counts.day!==boardPeriod('daily')))continue
    const objective = quest?.monsters.find(mob => mob.code === code)
    if (!objective || (counts[code] ?? 0) >= objective.quantity) continue
    counts[code] = (counts[code] ?? 0) + 1
    if (boardQuestDone(quest)) { finished = true; if (run) showBattleToast('告示板任務完成', quest.title) }
  }
  if (finished || Math.random() < .2) save()
}

function boardProgressText() {
  const lines = Object.keys(profile.board.active).map(id => boardQuest(id))
    .map(quest => quest.title + ' · ' + (boardQuestDone(quest) ? '可以覆命' : huntSummary(quest, profile.board.active[quest.id])))
  return lines.length ? '\n' + lines.join('\n') : ''
}

// These two original flyers are free-hunt opponents only; preserve their scripted story versions.
const nativeHuntFlyerMaps=Object.freeze({E83:96,E81:97})
const airborneHuntMonsters = new Set(['E83', 'E81', 'M20', 'G194', 'G77', 'J138', 'J134', 'I38', 'I36', 'I99', 'P98', 'P102'])
const huntAirSearchTerms = new Set(['飛行', '空中', 'airborne', 'flying'])
// A complete flight keyword filters by combat altitude, even for ground monsters named 飛行刺蝟.
function huntSearchWordMatches(word, text, flies) { return huntAirSearchTerms.has(word) ? flies : text.includes(word) }
function huntMonsterFlies(code) { return airborneHuntMonsters.has(code) }

function allFieldMonsters(field) {
  const list = field.captain ? [...field.monsters, field.captain.code] : field.monsters
  return field.wildResident ? [...list, field.wildResident.code] : list
}

function fieldName(field) {
  if (field.label) return field.label
  const region = growth.expeditionRegions[field.map]
  return field.zone ? region + ' · ' + field.zone : region
}

function expeditionCover(field) {
  const cover = document.createElement('div')
  cover.className = 'destination-cover'
  if (field.originalCover) {
    // Private asset; signed-out or unavailable files use this neutral terrain card.
    cover.style.background = 'linear-gradient(158deg,#33473b 29%,#536850 37%,#273d36 59%)'
    const attach = () => {
      const image = art[field.originalCover]?.bitmaps?.[0]
      if (!image) return
      const map = document.createElement('img')
      map.alt = ''
      map.src = image.src
      cover.prepend(map)
    }
    if (art[field.originalCover]?.bitmaps) attach()
    else requestSkillArt(field.originalCover)?.then(attach)
  } else if (!field.coast) {
    const map = document.createElement('img')
    const [hosted, original] = expeditionMapArt[field.map]
    map.alt = ''
    if (document.documentElement.dataset.artSource === 'site') map.src = 'art/' + hosted
    else artUrl('../Gersang-Original-Art/PNG/Online/Map/' + original).then(url => { map.src = url }).catch(() => {})
    if (field.cover) {
      map.className = 'destination-sector'
      map.style.left = (50 - field.cover[0] / 1200 * 230) + '%'
      map.style.top = (50 - field.cover[1] / 600 * 180) + '%'
    }
    cover.append(map)
  } else {
    cover.style.background = field.river ? 'linear-gradient(110deg,#304339 37%,#26596a 39%,#26596a 60%,#304339 63%)'
      : 'linear-gradient(145deg,#123047 36%,#465569 38%,#465569 75%,#273747 78%)'
  }
  const monsters = document.createElement('canvas')
  monsters.width = 160
  monsters.height = 65
  monsters.setAttribute('aria-hidden', 'true')
  const surface = monsters.getContext('2d')
  const paintMonsters = () => {
    surface.clearRect(0, 0, monsters.width, monsters.height)
    for (const [i, code] of allFieldMonsters(field).entries()) {
      const originalKey = expeditionOriginalBodies[code]
      const original = originalKey && art[originalKey]?.bitmaps
      const sprite = original ? originalKey : expeditionMonsters[code]
      const spec = art[sprite]
      const index = original ? (code === 'M89' ? 84 : spec.kingPoses.idle[0]) : spec.actions.idle[0][packedDirection[0]]
      const [, , , w, h, fx, fy] = spec.frames[index]
      const scale = 47 / Math.max(1, w, h)
      frame(sprite, index, 37 + i * 43 - (fx - spec.anchor[0] + w / 2) * scale,
        63 - (fy - spec.anchor[1] + h) * scale, scale, false, surface)
    }
  }
  paintMonsters()
  for (const code of new Set(allFieldMonsters(field))) {
    const key = expeditionOriginalBodies[code]
    if (key && !art[key]?.bitmaps) requestSkillArt(key)?.then(paintMonsters)
  }
  cover.append(monsters)
  return cover
}

// #50007 QuestText 24206–24216: the M07 bandits are north of the training camp.
const northBanditField=f=>f?.map===366&&f.zone==='北郊'&&!f.variant
const isWokouLesson=q=>q?.id===50009||q?.id===50010
const wokouField=f=>f?.map===366&&f.zone==='倭寇地區（新手）'&&f.captain?.code==='N42'&&!f.variant
// #50011 QuestText 24257–24268: West Crossroads, not the North bandit territory.
const westRoadField=f=>f?.map===366&&f.zone==='西面路口'&&!f.variant
const isShoreLesson=q=>q?.id===50012||q?.id===50013
const westShoreField=f=>f?.map===366&&f.zone==='海賊地區（新手）'&&f.captain?.code==='N43'&&!f.variant
const huntFieldFits=(q,f)=>q?.id===50002||q?.id===50007?northBanditField(f):isWokouLesson(q)?wokouField(f):q?.id===50011?westRoadField(f):isShoreLesson(q)?westShoreField(f):true
// QuestText 24145–24152: first actual fight north of camp; recruitment is a later lesson.
const raccoonLessonPending=()=>activeHunt()?.id===50002&&!questStatus(activeHunt()).done
const beginnerRetreatSeconds=20
const isRaccoonTrainingRun=()=>run?.hunt?.id===50002&&northBanditField(freeField)&&!run.isolated
function raccoonLessonTravel(){
 const q=activeHunt(),near=()=>!run&&distance(town.player,townStops[1])<=39
 if(!near()||!raccoonLessonPending())return
 const f=availableHuntFields().find(x=>northBanditField(x)&&allFieldMonsters(x).includes('M25'))
 if(!f)return
 mode='raccoonLessonTravel'
 panel('敬辰 · 北郊初戰','軍營以北有狸貓出沒。到北郊實際討伐，回營向韓逸覆命。\n'+huntSummary(q)+'。不足 20 秒主動撤退，依本作教學說明不發本場戰鬥經驗；戰前經驗與已記擊殺保留。',[
  {label:'出發前往北郊',detail:'新手軍營 Map366 · 可依現有隊伍出戰',field:f,click:()=>{
   if(mode==='raccoonLessonTravel'&&get('panelTitle').textContent==='敬辰 · 北郊初戰'&&near()&&activeHunt()===q&&raccoonLessonPending())fieldStart(f)
  }},
  {label:'返回軍營道路',click:enterTown}
 ],'travelTab',townStops[1].portrait)
}
// Native quest.txt rows #50012 -> #50013: M57 and M63 (30 each), then N43 (1).
const shoreCrewPhase=()=>run?.hunt?.id===50012&&!run.isolated&&westShoreField(freeField)
const shoreLessonPending=()=>isShoreLesson(activeHunt())&&!questStatus(activeHunt()).done
function shoreLessonTravel(){
 const q=activeHunt(),near=()=>!run&&distance(town.player,townStops[1])<=39
 if(!near()||!shoreLessonPending())return
 const map=availableHuntFields().find(f=>westShoreField(f)&&['M57','M63'].every(k=>allFieldMonsters(f).includes(k)))
 if(!map)return
 const captain=q.id===50013
 mode='westShoreLesson'
 panel('敬辰 · 西岸海賊前哨',captain
   ?'船長登岸查點戰損。沿岸走近岩灘，和候在那裡的船長交戰，不必等待巡獵時計。本作使用既有戰場的岩灘位置，非原作精確座標。'
   :'原作指示可由移動管理員前往西岸前哨。抵達後分別討伐海賊與鐵鉤海賊；其他海賊地點不計。\n'+'　兩類船員皆須達標後，才向盧恩領取下一課。'+huntSummary(q),[
   {label:captain?'前往西岸 · 尋找船長':'由敬辰前往西岸前哨',field:map,click:()=>{
     if(mode==='westShoreLesson'&&get('panelTitle').textContent==='敬辰 · 西岸海賊前哨'&&near()&&activeHunt()===q&&shoreLessonPending())fieldStart(map)
   }},
   {label:'返回軍營道路',click:enterTown}
 ],'travelTab',townStops[1].portrait)
}
// Native #50011 QuestText 24258–63 confirms the two gangs and the west crossroads.
function westRoadChoicePending(q,id){
 return q?.id===50011&&['M18','M08'].includes(id)&&
   huntTargets(q).some(m=>m.code===id&&(profile.huntCounts[id]??0)<m.quantity)
}
const westRoadLessonPending=()=>activeHunt()?.id===50011&&!questStatus(activeHunt()).done
function westRoadLessonTravel(){
 const q=activeHunt(),near=()=>!run&&distance(town.player,townStops[1])<=39
 if(!near()||!westRoadLessonPending())return
 const map=availableHuntFields().find(f=>westRoadField(f)&&['M18','M08'].every(k=>allFieldMonsters(f).includes(k)))
 if(!map)return
 mode='westRoadLesson'
 panel('敬辰 · 軍營西面路口','兩支武裝山賊意圖與西岸海賊會合。沿西段道路出營截擊，再回軍營找盧恩。\n'+huntSummary(q),[
  {label:'沿西段道路出營',detail:'載入現有的新手軍營西面路口（Map366）',field:map,click:()=>{
   if(mode==='westRoadLesson'&&get('panelTitle').textContent==='敬辰 · 軍營西面路口'&&near()&&activeHunt()===q&&westRoadLessonPending())fieldStart(map)
  }},
  ...[['M18','弓手山賊'],['M08','鐵鎚山賊']].filter(([id])=>westRoadChoicePending(q,id)).map(([id,name])=>({
    label:'沿西段道路 · 先截'+name,
    detail:'本作選用：首名一般敵人優先為此隊；其餘波次、總數與覆命條件不變。',
    field:map,click:()=>{
      if(mode==='westRoadLesson'&&get('panelTitle').textContent==='敬辰 · 軍營西面路口'&&near()&&activeHunt()===q&&westRoadLessonPending()&&westRoadChoicePending(q,id))
        fieldStart(map,null,null,null,id)
    }
  })),
  {label:'返回軍營道路',click:enterTown}
 ],'travelTab',townStops[1].portrait)
}
const wokouLessonPending=()=>isWokouLesson(activeHunt())&&!questStatus(activeHunt()).done
const wokouCrewNames=Object.freeze({M26:'倭寇',M27:'鐵炮倭寇'})
function wokouCrewPending(q,id){
 return q?.id===50009&&Object.hasOwn(wokouCrewNames,id)&&
   huntTargets(q).some(target=>target.code===id&&(profile.huntCounts[id]??0)<target.quantity)
}
function wokouLessonTravel(){
  const q=activeHunt(), near=()=>!run&&distance(town.player,townStops[1])<=39
  if(!near()||!wokouLessonPending())return
  const map=availableHuntFields().find(wokouField)
  if(!map)return
  const leader=q.id===50010
  mode='wokouLessonTravel'
  panel('敬辰 · 西北山地',leader?(profile.wokouTrailSeen?'你的山徑記錄還在。由原入口進山，這次可直接沿步道尋望哨；並不傳送，也不保留先前的戰鬥。':'盧恩要你繼續向前追蹤。進入同一倭寇地區後，沿西岸山徑步行，到達望哨才會遭遇頭目。')+'望哨位於本作現有戰場，並非原作已核實的敵人座標。':'盧恩派你往軍營西北的山地。兩種倭寇分開記數，途中回營不會失去已記進度。\n'+huntSummary(q),[
    {label:leader?'進入山地 · 步行追蹤頭目':'前往西北山地討伐倭寇',field:map,click:()=>{
      if(mode==='wokouLessonTravel'&&get('panelTitle').textContent==='敬辰 · 西北山地'&&near()&&activeHunt()===q&&wokouLessonPending())fieldStart(map)
    }},
    ...Object.entries(wokouCrewNames).filter(([id])=>wokouCrewPending(q,id)).map(([id,name])=>({
      label:'循山路先截'+name,
      detail:'本作戰術選項：第一名一般敵人優先為此隊。其餘波次不變；兩隊仍須分別討伐二十名。',
      field:map,click:()=>{
        if(mode==='wokouLessonTravel'&&get('panelTitle').textContent==='敬辰 · 西北山地'&&near()&&activeHunt()===q&&wokouCrewPending(q,id))
          fieldStart(map,null,null,null,null,id)
      }
    })),
    {label:'返回軍營道路',click:enterTown}
  ],'travelTab',townStops[1].portrait)
}
const banditQuest=()=>growth.quests.find(q=>q.id===50007)
const beginnerBanditPending=()=>activeHunt()?.id===50007&&!questStatus(activeHunt()).done
const banditCharmLifetime=3*24*60*60*1000
const banditCharmUnlocked=()=>profile.journeyStep>growth.quests.indexOf(banditQuest())
function banditCharmRemaining(now=Date.now()){
 const started=profile.banditCharmStarted
 return Number.isSafeInteger(started)&&started>0&&started<=now?Math.max(0,started+banditCharmLifetime-now):0
}
const banditCharmIsOn=()=>banditCharmUnlocked()&&profile.banditCharmEnabled===true&&banditCharmRemaining()>0
function banditCharmDesk(back){
 if(run||!banditCharmUnlocked())return
 mode='banditCharmDesk'
 const left=banditCharmRemaining(), enabled=banditCharmIsOn(), have=profile.loot[8777]??0
 const current=()=>!run&&mode==='banditCharmDesk'&&get('panelTitle').textContent==='訓練生的挑釁符'&&banditCharmUnlocked()
 panel('訓練生的挑釁符','原作道具 #8777：使用一張後有效三日，開戰多一隊。本站先在新手軍營北郊實作：首波額外出現一隊三名山賊，依正常規則作戰。此處停用不會暫停有效期，也不影響已開戰的場次。\n'+
  (left?'剩餘約 '+Math.ceil(left/3600000)+' 小時 · '+(enabled?'已啟用':'已停用'):'尚未啟用 · 現有 '+have+' 張'),[
   ...(left?[{label:enabled?'停用北郊挑釁符':'重新啟用北郊挑釁符',click:()=>{
     if(!current()||!banditCharmRemaining()||banditCharmIsOn()!==enabled)return
     profile.banditCharmEnabled=!enabled;save();banditCharmDesk(back)
   }}]:[{label:'消耗一張 · 啟用三日',disabled:!have,click:()=>{
     if(!current()||banditCharmRemaining()||!profile.loot[8777])return
     profile.loot[8777]-=1;profile.banditCharmStarted=Date.now();profile.banditCharmEnabled=true
     save();banditCharmDesk(back)
   }}]),
   {label:'返回',click:back}
 ],'bagTab')
}
function beginnerBanditTravel(){
  const near=()=>!run&&distance(town.player,townStops[1])<=39
  const map=availableHuntFields().find(f=>northBanditField(f)&&allFieldMonsters(f).includes('M07'))
  if(!near()||!beginnerBanditPending()||!map)return
  mode='beginnerBanditTravel'
  panel('敬辰 · 北郊山賊','已記錄：'+huntSummary(banditQuest())+'。只計北郊實際擊倒的山賊；不必一局打完。',[
    {label:'前往北郊討伐山賊',detail:'新手軍營 Map366 · 正常狩獵',field:map,click:()=>{
      if(mode==='beginnerBanditTravel'&&get('panelTitle').textContent==='敬辰 · 北郊山賊'&&near()&&beginnerBanditPending())fieldStart(map)
    }},
    {label:'返回軍營道路',click:enterTown}
  ],'travelTab',townStops[1].portrait)
}

function activeHunt() {
  const quest = growth.quests[profile.journeyStep]
  return quest?.id === profile.acceptedQuest && quest.monsters.length ? quest : null
}

function huntSummary(quest, counts = profile.huntCounts) {
  return huntTargets(quest).map(target => target.name + ' ' + (counts[target.code] ?? 0) +
    '/' + target.quantity).join(' · ')
}

function clockText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function fieldHasQuestTarget(field) {
  const codes = allFieldMonsters(field)
  const quest = activeHunt()
  const open = (counts, mob, quantity = mob.quantity) => codes.includes(mob.code) && (counts[mob.code] ?? 0) < quantity
  return Boolean(quest && huntFieldFits(quest,field) && huntTargets(quest).some(mob => open(profile.huntCounts, mob))) ||
    (profile.sideState === 'accepted' && growth.sideQuest.monsters.some(mob => open(profile.sideCounts, mob))) ||
    Object.entries(profile.board.active).some(([id, counts]) => {const q=boardQuest(id);return (!q?.nativePirate||field.nativePirateNotice&&counts.day===boardPeriod('daily'))&&q?.monsters.some(mob=>open(counts,mob))})
}


// MapPortal 10/11, 12/13: ridge and creek each connect to the original valley.
function linkedDaeguanHunts(field) {
  if (field.coast) return []
  // MapPortal 374/375 connects the Taiwanese Daidun second floor and hideout.
  // MapPortal 457–460: link the three Underworld floors; 49 → 52 requires Lv.70.
  // MapPortal 231/232: creek ↔ village; source party battle-point gate is not converted.
  // MapPortal 233/234: ghost castle floor 2 ↔ 3; source party battle-point gate is not converted.
  // MapPortal 408/409: Guilin Garden ↔ Inner Castle.
  // MapPortal 261/262: floor 3 → 4 requires Lv.50; heading to floor 3 is unrestricted.
  // Original MapPortal 444/445 reach Sumi at Lv150; no reverse to either entrance.
  // MapPortal 503/504: the Lv200 Nightmare branch connects back to Sumi (standard travel, not the original paid shortcut).
  // MapPortal 507/508 entrances at Lv200; 509 return has no native level gate.
  // MapPortal 710 from Map202 to Map399 (native 3,000,000 fee waived); 715 back.
  // MapPortal 708 enters Map397 from 171 at Lv251; 713 returns with no separate gate.
  // MapPortal 524/525 enter the Nightmare Altar at Lv200, 526 returns to 312 without a separate portal gate.
  // MapPortal 516/517: Nightmare Root 1F <-> 2F, hero Lv200 (both original portal rows).
  // MapPortal 514/515: Mount Sumeru to Nightmare Root 1F at Lv200 and return.
  // MapPortal 505/506: Nightmare 1F ↔ 2F with Lv200 endpoints; no optional paid shortcut.
  const maps = ({58:[59],59:[58,60],60:grade(growth.experience,profile.heroExperience)>=50?[59,61]:[59],61:[60,202],93:[202],202:[304,311,399],399:[202],311:[202,312],312:[311,316],316:[312],304:[202,305],305:[304,306],306:[305],170:[171],171:[170,397],397:[171],42:[56,122],56:[42],122:[42],5:[6,7],6:[5],7:field.variant?[5]:[5,55],55:[7],31:[123],123:[31],47:[49],49:grade(growth.experience,profile.heroExperience)>=70?[47,52]:[47],52:[49]})[field.map] ?? []
  return availableHuntFields().filter(candidate => !candidate.coast && !candidate.variant && maps.includes(candidate.map))
}

// MapPortal 505/506 connects Nightmare 1F and 2F at Lv200. Arena positions are adapted.
// Monster dungeon stair #505 is free; the 3M source value is a pass-shortcut price, not a field-walk charge.
const nightmarePasses=Object.freeze({304:{to:305,id:505,x:175,y:-198},305:{to:304,id:506,x:-185,y:173}})
// Native #516/517 connect the Root floors. Arrival near #517 matches the native
// north-to-south floor transition and #526 also exits onto that southern landing.
const rootFloorForward=Object.freeze([{to:312,id:516,x:234,y:-210,arrival:[188,229],
 label:'石階 · 前往凶夢根源二層',minLevel:200}])
const rootFloorBack=Object.freeze({to:311,id:517,x:169,y:220,arrival:[223,-195],
 label:'石階 · 返回凶夢根源一層',minLevel:200})
// Two original portals enter the same altar coordinate; its only return exits elsewhere on 2F.
const altarPassRoutes=Object.freeze({
 311:rootFloorForward,
 312:Object.freeze([rootFloorBack,{to:316,id:524,x:124,y:-217,arrival:[-180,173],label:'北門 · 前往噩夢祭壇'},
                    {to:316,id:525,x:-240,y:-35,arrival:[-180,173],label:'西門 · 前往噩夢祭壇'}]),
 316:Object.freeze([{to:312,id:526,x:-167,y:157,arrival:[188,229],label:'祭壇出口 · 返回噩夢根源二層'}])
})
// Native Ryungsan floor links (#257–260): no independent level or toll gate.
// Ring and arrival coordinates are adapted to the existing survival layouts.
const ryungsanWalkPasses=Object.freeze({
 58:Object.freeze([{to:59,id:257,x:-235,y:-203,arrival:[226,216],label:'隆山石門 · 前往二層',minLevel:0,ryungsan:true}]),
 59:Object.freeze([{to:58,id:258,x:215,y:207,arrival:[-225,-195],label:'隆山石門 · 返回一層',minLevel:0,ryungsan:true},
                    {to:60,id:259,x:-218,y:-195,arrival:[-226,-206],label:'隆山石門 · 前往三層',minLevel:0,ryungsan:true}]),
 // #261 requires Lv.50; #262 is ungated. Both physical links are free.
 60:Object.freeze([{to:59,id:260,x:-238,y:-215,arrival:[-208,-188],label:'隆山石門 · 返回二層',minLevel:0,ryungsan:true},
                    {to:61,id:261,x:241,y:211,arrival:[-179,-209],label:'隆山石門 · 前往四層',minLevel:50,ryungsan:true}]),
 61:Object.freeze([{to:60,id:262,x:-234,y:-209,arrival:[187,211],label:'隆山石門 · 返回三層',minLevel:0,ryungsan:true}])
})
// Native #507/#508 share a Room landing. Its #509 exit arrives near #506 but is distinct.
const nightmareRoomWalkPasses=Object.freeze({
 305:Object.freeze([nightmarePasses[305],
   {to:306,id:507,x:-279,y:211,arrival:[-192,179],label:'南壁 · 前往惡夢房間',minLevel:200},
   {to:306,id:508,x:-279,y:-214,arrival:[-192,179],label:'北壁 · 前往惡夢房間',minLevel:200}]),
 306:Object.freeze([{to:305,id:509,x:-170,y:159,arrival:[-165,172],label:'房間出口 · 返回惡夢二層',minLevel:0}])
})
// Native Mount Sumeru foot gates #503/514 reach different dungeons. Native fee columns
// distinguish free field walking from the 1M map shortcut and 3M pass shortcut.
const sumiBranchWalkPasses=Object.freeze({
 202:Object.freeze([{to:304,id:503,x:-268,y:-192,arrival:[-278,177],label:'西北山門 · 惡夢裂縫',minLevel:200,hubOut:true},
                    {to:311,id:514,x:264,y:214,arrival:[-252,207],label:'東南山門 · 凶夢根源',minLevel:200,hubOut:true},
                    {to:399,id:710,x:-12,y:-224,arrival:[-242,170],label:'北嶺山門 · 前往被蠶食的噩夢',minLevel:150,erosionNightmare:true}]),
 399:Object.freeze([{to:202,id:715,x:-226,y:157,arrival:[-2,-207],label:'山道出口 · 返回須彌山',minLevel:0,hubReturn:true}]),
 304:Object.freeze([nightmarePasses[304],{to:202,id:504,x:-267,y:169,arrival:[-258,-184],label:'山道出口 · 返回須彌山',minLevel:0,hubReturn:true}]),
 311:Object.freeze([...rootFloorForward,{to:202,id:515,x:-233,y:199,arrival:[274,224],label:'山道出口 · 返回須彌山',minLevel:0,hubReturn:true}])
})
// Native #708 (Lv251) / #713 connect Guilin Inner Castle to its Erosion field. Walking is free.
const guilinAbyssWalkPasses=Object.freeze({
 // Native #408/#409 link the garden and inner castle without a walking toll or gate.
 // The playable survival layouts use their own physical door and landing positions.
 170:Object.freeze([{to:171,id:408,x:244,y:-193,arrival:[-192,212],label:'桂林城門 · 前往內城',minLevel:0,guilinCity:true}]),
 171:Object.freeze([{to:170,id:409,x:-246,y:212,arrival:[210,-234],label:'桂林城門 · 返回外苑',minLevel:0,guilinCity:true},
                    {to:397,id:708,x:-275,y:-211,arrival:[-244,150],label:'北門 · 前往侵蝕桂林',minLevel:251,guilinAbyss:true}]),
 397:Object.freeze([{to:171,id:713,x:-228,y:151,arrival:[-263,-194],label:'石門 · 返回桂林內城',minLevel:0,hubReturn:true}])
})
// Native #232 is the ungated return only. #231 needs original team battle power.
const daeguanVillageReturnPasses=Object.freeze([{to:7,id:232,x:251,y:-212,arrival:[-370,-181],label:'村口山徑 · 返回溪谷',minLevel:0,villageReturn:true}])
// Native #234 returns from Ghost Castle 3F to 2F with no fee/level gate; positions are adapted.
// Reverse #233 uses 20,000 team battle power (not converted to hero Lv).
const ghostCastleReturnPasses=Object.freeze([{to:42,id:234,x:263,y:-202,arrival:[219,-207],label:'鬼曲城石門 · 返回二層',minLevel:0,ghostCastleReturn:true}])
// Original MapPortal #372–375. Arena door and landing positions are adapted.
const hideoutWalkPasses=Object.freeze({
 31:Object.freeze([{to:123,id:374,x:268,y:-202,arrival:[-192,199],label:'大屯山石門 · 前往藏身處',minLevel:150,hideout:true}]),
 123:Object.freeze([{to:31,id:375,x:-247,y:199,arrival:[220,-230],label:'藏身處出入口 · 返回大屯山二層',minLevel:0,hideout:true}]),
 42:Object.freeze([{to:122,id:372,x:264,y:-206,arrival:[126,210],label:'鬼曲城石門 · 前往藏身處',minLevel:150,hideout:true}]),
 122:Object.freeze([{to:42,id:373,x:180,y:210,arrival:[211,-225],label:'藏身處出入口 · 返回鬼曲城二層',minLevel:0,hideout:true}])
})
// Native MapPortal #459/#460: free physical stair, with Lv.70 only from 2F to 3F.
// Source floor linkage is exact; positions are adapted to the current survival arenas.
const underworldWalkPasses=Object.freeze({
 49:Object.freeze([{to:47,id:458,x:-224,y:220,arrival:[-100,197],label:'幽冥界石階 · 返回一層',minLevel:0,underworld:true},{to:52,id:459,x:100,y:218,arrival:[-171,216],label:'幽冥界石門 · 前往三層',minLevel:70,underworld:true}]),
 52:Object.freeze([{to:49,id:460,x:-230,y:216,arrival:[52,213],label:'幽冥界石門 · 返回二層',minLevel:0,underworld:true}])
})
// Native #79 and #121 are zero-fee, ungated return stairs; coordinates fit OpenRoad arenas.
// Original MapPortal #329 and #330 link Map13 and Map97. Walking is free in both directions.
const volcanoWalkPasses=Object.freeze({
 13:Object.freeze([{to:97,id:329,x:171,y:218,arrival:[-146,213],label:"火山山徑 · 前往火山",minLevel:0,volcanoWalk:true}]),
 97:Object.freeze([{to:13,id:330,x:-216,y:213,arrival:[118,215],label:"火山山徑 · 返回山區",minLevel:0,volcanoWalk:true}])
})
// Decoded MapPortal #445: Map93 126,155 → Map202 156,173; level 150, Need_Money 10000, no ticket or battle-power gate. The arena markers are adapted.
const kaemaSumiWalkPasses=Object.freeze([Object.freeze({to:202,id:445,x:169,y:214,arrival:[164,205],label:"須彌山石門",minLevel:150,kaemaSumi:true,walkingFee:10000})]);
const originalFreeReturnPasses=Object.freeze({
 31:Object.freeze([{to:30,id:79,x:-196,y:212,arrival:[-75,191],label:"大屯山石階 · 返回一層",minLevel:0,returnPower:8000},...hideoutWalkPasses[31]]),
 42:Object.freeze([{to:32,id:121,x:-216,y:211,arrival:[-92,194],label:"鬼哭城石階 · 返回一層",minLevel:0,returnPower:10000},...hideoutWalkPasses[42]])
})
const fieldWalkLevelLocked=pass=>(pass.kaemaSumi||pass.ryungsan||pass.underworld)&&pass.minLevel>grade(growth.experience,profile.heroExperience)
const noNightmarePasses=Object.freeze([])
function nightmarePassList() {
 if(!freeField||freeField.coast||freeField.variant||!run||run.practice)return noNightmarePasses
 return (freeField.map===55?daeguanVillageReturnPasses:null) ?? (freeField.map===56?ghostCastleReturnPasses:null) ?? (freeField.map===93&&!freeField.zone?kaemaSumiWalkPasses:null) ?? volcanoWalkPasses[freeField.map] ?? originalFreeReturnPasses[freeField.map] ?? underworldWalkPasses[freeField.map] ?? hideoutWalkPasses[freeField.map] ?? guilinAbyssWalkPasses[freeField.map] ?? sumiBranchWalkPasses[freeField.map] ?? ryungsanWalkPasses[freeField.map] ?? altarPassRoutes[freeField.map] ?? nightmareRoomWalkPasses[freeField.map] ?? (nightmarePasses[freeField.map]?[nightmarePasses[freeField.map]]:noNightmarePasses)
}
function nightmarePass() {
 const options=nightmarePassList()
 let best=null,dist=Infinity
 for(const p of options){
  const range=(run.player.x-p.x)**2+(run.player.y-p.y)**2
  if(range<dist){best=p;dist=range}
 }
 return best
}
function nightmarePassNear(radius=32) {
 const p=nightmarePass();return p&&Math.hypot(run.player.x-p.x,run.player.y-p.y)<=radius
}
function tickNightmarePass(dt) {
 const pass=nightmarePass()
 if(!pass||run.player.hp<=0)return false
 if(!nightmarePassNear(43)){run.nightPassLatch=false;run.nightPassHold=0;return false}
 if(!nightmarePassNear()||run.nightPassLatch||fieldWalkLevelLocked(pass)){run.nightPassHold=0;return false}
 const destination=availableHuntFields().find(f=>f.map===pass.to&&!f.variant&&!f.coast)
 if(!destination)return false
 if(run.nightPassId!==pass.id){run.nightPassId=pass.id;run.nightPassHold=0}
 run.nightPassHold=(run.nightPassHold??0)+dt
 if(run.nightPassHold<.82)return false
 const old=run,origin=freeField,entry=nightmarePasses[destination.map]
 const arrival=pass.arrival??[entry.x,entry.y]
 old.nightPassLatch=true;old.nightPassHold=0
 mode='paused';keys.clear();clearPointerInput()
 if(pass.kaemaSumi){
  const fee=pass.walkingFee
  const active=()=>mode==='paused'&&run===old&&freeField===origin&&nightmarePass()===pass&&nightmarePassNear()&&!fieldWalkLevelLocked(pass)&&availableHuntFields().includes(destination)
  panel("石門步道 · "+fieldName(destination),"原作石門 #445 為蓋馬莊園通往須彌山的單向步道。主角須達 Lv.150；確認通過時扣除 10,000 銀兩。不需戰力或通行證，不增加討伐次數。\n原圖入口 126,155，出口 156,173；現場石門位置為生存地形的對應點。",[
   {label:"付 10,000 銀兩並通過",field:destination,disabled:profile.silver<fee,click:()=>{
    if(!active()||!Number.isSafeInteger(profile.silver)||profile.silver<fee)return
    fieldStart(destination,origin.huntView,arrival)
    if(run!==old&&freeField?.map===pass.to){profile.silver-=fee;save()}
   }},
   {label:"留在原地",click:()=>{if(mode==='paused'&&run===old)resume()}}
  ]);return true
 }
 panel((pass.volcanoWalk?'火山山徑 · ':pass.returnPower?pass.label+' · ':pass.underworld?'幽冥界石門 · ':pass.ghostCastleReturn?'鬼曲城石門 · ':pass.villageReturn?'村口山徑 · ':pass.ryungsan?'隆山石門 · ':pass.guilinCity?'桂林城門 · ':pass.hideout?'藏身處石門 · ':'噩夢石門 · ')+fieldName(destination),
   (pass.ghostCastleReturn?'沿原作石門返回 ':pass.villageReturn?'沿原作山徑通往 ':pass.guilinCity?'沿原作城門通往 ':pass.hideout?'沿原作石門通往 ':'沿原作樓梯通往 ')+fieldName(destination)+'。轉場會結束此局，不發勝場或結算獎勵；已入背包的物品不受影響。新一局由原作對應入口開始（戰場位置為改編）。\n'+(pass.volcanoWalk?(pass.id===329?'原作步行沒有通行費，亦無等級或戰力門檻。50 萬為通行證捷徑費用，不是步行費。':'原作回程沒有通行費、等級或戰力門檻。'):pass.returnPower?'原作回程沒有通行費、等級或戰力門檻。反向入口要求原作戰力 '+pass.returnPower.toLocaleString('zh-HK')+'；本作未換算此門檻，暫未開放反向步道。':pass.underworld?(pass.id===458?'原作回程無通行費，亦沒有等級或戰力門檻。反向入口要求原作戰力 10,000；本作未換算此門檻，暫未開放反向步道。':pass.minLevel?'原作入口需主角 Lv.70，不收通行費。':'原作回程不收通行費，也沒有另設等級門檻。'):pass.ghostCastleReturn?'原作回程不收費，不設等級或隊伍戰力門檻。反向上樓要求隊伍戰力 20,000；本作暫未換算此門檻，不開放反向步行。':pass.villageReturn?'原作回程不收費，亦不設等級或隊伍戰力門檻。反向入村的原作關口要求隊伍戰力 20,000；本作未換算這項門檻，暫未開放反向步行。':pass.id===261?'原作入口需主角 Lv.50，不收通行費。現場門位為生存地形改編。':pass.ryungsan||pass.guilinCity?'原作不另設等級或通行費。現場門位為生存地形改編。':pass.hideout?(pass.minLevel?'原作入口需主角 Lv.150，不收通行費。':'原作回程不收通行費，也沒有另設等級門檻。'):pass.guilinAbyss?'原作步行關口 Lv.251，不收費。通行證捷徑 250 萬，本作不使用捷徑。':pass.erosionNightmare?'原作步行關口不收費，也不另設等級門檻。本作狩獵保留 Lv.150 推進條件；原作 300 萬為通行證捷徑費，此路不使用捷徑。':pass.hubOut?'原作步行關口 Lv.200，不收費。地圖捷徑 100 萬、通行證捷徑 300 萬，本作不使用捷徑。':(pass.id===505||pass.id===516)?'原作 Lv.200，步行石階無通行費；300 萬是通行證捷徑的原作費用，本作不使用捷徑。':(pass.hubReturn||pass.id===526||pass.id===509)?'原作返回免收費，且沒有另設等級門檻。':'原作 Lv.200，免收通行費。'),
   [{label:'通過石門',field:destination,click:()=>{if(mode==='paused'&&run===old&&freeField===origin&&nightmarePass()===pass&&nightmarePassNear()&&!fieldWalkLevelLocked(pass)&&availableHuntFields().includes(destination))fieldStart(destination,origin.huntView,arrival)}},
    {label:'留在此層',click:()=>{if(mode==='paused'&&run===old)resume()}}])
 return true
}
function drawNightmarePass() {
 if(freeField?.map===7&&!freeField.coast&&!freeField.variant&&run&&!run.practice){
  const x=-373-camera.x,y=-204-camera.y
  ctx.save();ctx.font='bold 13px sans-serif';ctx.textAlign='center'
  ctx.fillStyle='rgba(28,24,19,.86)';ctx.fillRect(x-101,y-17,202,37)
  ctx.fillStyle='#f1db9e';ctx.fillText('入村山徑 · 暫未開放步行',x,y-2)
  ctx.fillStyle='#e0d2af';ctx.fillText('原作隊伍戰力需 20,000',x,y+13);ctx.restore()
 }
 if(freeField?.map===42&&!freeField.coast&&!freeField.variant&&run&&!run.practice){
  const x=112-camera.x,y=-211-camera.y
  ctx.save();ctx.font='bold 13px sans-serif';ctx.textAlign='center'
  ctx.fillStyle='rgba(28,24,19,.86)';ctx.fillRect(x-103,y-17,206,37)
  ctx.fillStyle='#f1db9e';ctx.fillText('鬼曲城三層 · 暫未開放步行',x,y-2)
  ctx.fillStyle='#e0d2af';ctx.fillText('原作隊伍戰力需 20,000',x,y+13);ctx.restore()
 }
 const gates=nightmarePassList();if(!gates.length)return
 for(const p of gates){
  const x=p.x-camera.x,y=p.y-camera.y,ready=grade(growth.experience,profile.heroExperience)>=(p.minLevel??(p.id===526?0:200))
  ctx.save();ctx.strokeStyle=ready?'#e6bb75':'#a17e75';ctx.fillStyle='rgba(151,107,71,.24)';ctx.lineWidth=2
  ctx.beginPath();ctx.arc(x,y,32,0,Math.PI*2);ctx.fill();ctx.stroke()
  if(run.nightPassHold>0&&run.nightPassId===p.id){ctx.beginPath();ctx.lineWidth=5;ctx.arc(x,y,36,-Math.PI*.5,-Math.PI*.5+Math.PI*2*clamp(run.nightPassHold/.82,0,1));ctx.stroke()}
  ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillStyle=ready?'#fff0c5':'#efb6aa'
  const label = p.label??(p.to===305?'石門 · 噩夢二層':'石門 · 噩夢一層')
  ctx.fillText(label+(!ready&&(p.kaemaSumi||p.hubOut||p.guilinAbyss||p.erosionNightmare||p.hideout||p.ryungsan||p.underworld)?' · 需 Lv.'+(p.minLevel??200):''),x,y-40)
  ctx.restore()
 }
}
function fieldStart(field, huntView = null, arrival = null, rationQuest = null, westRoadChoice = null, wokouCrewChoice = null, levelLesson = null) {
  if (!availableHuntFields().includes(field)) return
  const next = {...field, name:fieldName(field), markers:[], huntView}
  if(arrival)next.spawn=arrival
  if(rationPracticeActive(rationQuest)&&northBanditField(field))next.rationQuest=rationQuest
  if(westRoadField(field)&&westRoadChoicePending(activeHunt(),westRoadChoice))next.westRoadChoice=westRoadChoice
  if(wokouField(field)&&wokouCrewPending(activeHunt(),wokouCrewChoice))next.wokouCrewChoice=wokouCrewChoice
  if(northBanditField(field)&&levelLessonNeedsHunt(levelLesson))next.levelLesson=levelLesson
  freeField=next;stageIndex=field.tier
  start()
  if(arrival){next.spawn=field.spawn;run.nightPassLatch=true;run.nightPassHold=0}
}

const originalMonsterElements = Object.freeze({"M90":0,"D09":0,"D10":0,"D14":0,"D15":0,"D176":0,"D178":0,"D18":0,"D19":0,"D191":0,"D192":0,"D193":0,"D194":0,"D52":0,"D54":0,"D61":0,"D62":0,"D63":0,"D65":0,"E100":0,"E33":0,"E34":0,"E49":0,"E56":0,"E81":0,"E82":0,"E83":0,"E84":0,"E86":0,"E87":0,"E88":0,"E89":0,"E91":0,"E92":0,"E94":0,"E96":0,"E97":0,"E99":0,"G194":4,"G42":0,"G77":0,"I09":1,"I10":4,"I100":3,"I35":2,"I36":2,"I38":2,"I45":1,"I99":2,"J129":1,"J134":4,"J138":2,"J139":3,"M01":0,"M02":0,"M06":0,"M07":0,"M08":0,"M127":0,"M128":0,"M13":0,"M130":0,"M131":0,"M132":0,"M134":0,"M135":0,"M136":0,"M18":0,"M20":0,"M25":0,"M26":0,"M27":0,"M29":0,"M30":0,"M33":0,"M40":0,"M41":0,"M43":0,"M47":0,"M57":0,"M63":0,"M66":0,"M68":0,"M69":0,"M78":0,"M79":0,"M81":0,"M85":0,"M87":0,"M89":0,"P100":4,"P101":1,"P102":2,"P103":3,"P104":4,"P97":1,"P98":2,"P99":3})
const monsterElementNames = Object.freeze(['無','火','水','風','雷','土'])
function originalMonsterElement(code) {
  return Object.hasOwn(originalMonsterElements,code) ? monsterElementNames[originalMonsterElements[code]] : null
}

// Keep the public hunt IDs stable; the Korean client uses separate wild and recruit rows.
const huntResistanceSources=Object.freeze({
 E33:{code:'E54',wild:true,air:false},E34:{code:'E112',wild:true,air:true},
 N42:{code:'N42',wild:false},N43:{code:'N43',wild:false}
})
function huntResistanceProvenance(code) {
 const source=huntResistanceSources[code]
 if(!source)return ''
 if(source.wild)return '已核對原作野怪代碼 '+source.code+'（怪物圖鑑與角色表；並非可招募版本）。狩獵普攻'+(source.air?'可對空':'僅對地')+'。'
 return '已核對原作角色表代碼 '+source.code+'。此處列原始抗性，不代表原作最終減傷。'
}
function huntIndex() {
  const entries = new Map()
  for (const field of availableHuntFields()) {
    for (const code of new Set(allFieldMonsters(field))) {
      if (!entries.has(code)) {
        const drops = Object.entries(growth.dropRates[code] ?? {}).filter(([, rate]) => rate > 0)
          .map(([id]) => growth.dropNames[id] ?? growth.equipment[id]?.name ?? fusionItems[id] ?? id)
        entries.set(code, {code, name: growth.expeditionMonsterNames[code] ?? code,
          level: huntReferenceLevel(code), element: originalMonsterElement(code), flying: huntMonsterFlies(code), drops, fields: []})
      }
      entries.get(code).fields.push(field)
    }
  }
  return [...entries.values()].sort((a, b) => (a.level ?? Infinity) - (b.level ?? Infinity) || a.name.localeCompare(b.name, 'zh-HK'))
}

function bestiary(query = '', restore = null) {
  mode = 'expedition'
  get('routeName').textContent = townStops[1].label
  const entries = huntIndex()
  const altitudeLabels = {all:'全部',ground:'地面',air:'飛行'}
  let altitude = Object.hasOwn(altitudeLabels,restore?.altitude) ? restore.altitude : 'all'
  const resistanceOptions = {all:'全部（不比較）',physical:'物理抗性較低',magic:'法術抗性較低',equal:'物理與法術抗性相同'}
  let resistance = Object.hasOwn(resistanceOptions,restore?.resistance) ? restore.resistance : 'all'
  const facts = new Map(entries.map(entry => [entry.code, bestiaryOriginalResistance(entry.code)]))
  panel('狩獵圖鑑', '可查閱怪物、掉落道具及出沒地點。只列出已開放的巡獵地圖。', [
    {label: '返回傳送地圖', click: () => expeditionDesk()},
    ...entries.map(entry => ({label: entry.name,
      detail: [huntMonsterReferenceLabel(entry.code,entry.level), entry.flying ? '飛行' : '地面', entry.element !== null ? '元素 ' + entry.element : '',
        facts.get(entry.code) ? '物抗 ' + facts.get(entry.code).physical + '／法抗 ' + facts.get(entry.code).magic : '',
        entry.fields.length + ' 個地點', entry.drops.length + ' 種一般掉落'].filter(Boolean).join(' · '),
      click: () => bestiaryMonster(entry.code, search.value, {scrollTop:sheet.scrollTop, code:entry.code, altitude, resistance})}))
  ], 'travelTab', townStops[1].portrait)
  const extra = get('panelExtra')
  const label = document.createElement('label')
  const search = document.createElement('input')
  search.type = 'search'
  search.id = 'bestiarySearch'
  search.placeholder = '例如：洞窟、飛行、兇獸之魂'
  search.value = query
  Object.assign(search.style, {display: 'block', width: '100%', padding: '9px', font: 'inherit', fontSize: '16px',
    borderRadius: '8px', border: '1px solid #8e8365', background: '#171a1c', color: '#fff0d1'})
  label.htmlFor = search.id
  label.textContent = '搜尋怪物、地圖或道具'
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  const row = document.createElement('li')
  row.className = 'bestiary-search-row'
  const searchControls = document.createElement('div')
  searchControls.className = 'bestiary-search-controls'
  const clearSearch = document.createElement('button')
  clearSearch.type = 'button'
  clearSearch.textContent = '清除'
  clearSearch.setAttribute('aria-label', '清除圖鑑搜尋')
  clearSearch.disabled = !search.value
  clearSearch.addEventListener('click', () => {
    search.value = ''
    composing=false
    refresh()
    search.focus({preventScroll: true})
  })
  searchControls.append(search, clearSearch)
  const altitudeGroup = document.createElement('div')
  altitudeGroup.setAttribute('role','group')
  altitudeGroup.setAttribute('aria-label','怪物類型')
  Object.assign(altitudeGroup.style,{display:'grid',gridTemplateColumns:'repeat(3,minmax(0,1fr))',gap:'6px'})
  const altitudeButtons = Object.entries(altitudeLabels).map(([key,title]) => {
    const button=document.createElement('button')
    button.type='button'
    button.textContent=title
    button.dataset.altitude=key
    Object.assign(button.style,{minHeight:'44px',font:'inherit',padding:'4px',border:'1px solid #8e8365',borderRadius:'8px'})
    button.addEventListener('click',()=>{
      if(altitude===key)return
      altitude=key
      filter(lastQuery)
      sheet.scrollTop=0
    })
    altitudeGroup.append(button)
    return [key,button]
  })
  const resistLabel = document.createElement('label')
  resistLabel.htmlFor = 'bestiaryResistance'
  resistLabel.textContent = '比較原作抗性'
  const resistSelect = document.createElement('select')
  resistSelect.id = resistLabel.htmlFor
  Object.assign(resistSelect.style,{width:'100%',font:'inherit',fontSize:'16px',minHeight:'44px',padding:'5px 9px',color:'#fff0d1',background:'#202529',border:'1px solid #8e8365',borderRadius:'8px'})
  for(const [value,title] of Object.entries(resistanceOptions)) {
    const option = document.createElement('option')
    option.value=value
    option.textContent=title
    resistSelect.append(option)
  }
  resistSelect.value=resistance
  resistSelect.addEventListener('change',()=>{
    resistance=Object.hasOwn(resistanceOptions,resistSelect.value) ? resistSelect.value : 'all'
    filter(lastQuery)
    sheet.scrollTop=0
  })
  row.append(label, searchControls, altitudeGroup, resistLabel, resistSelect, status)
  extra.append(row)
  extra.hidden = false
  const rows = [...get('actions').children].slice(1)
  const sheet = get('actions').closest('.sheet')
  const norm = value => value.normalize('NFKC').toLocaleLowerCase('zh-HK')
  const hay = entries.map(entry => norm([entry.name, entry.code,huntResistanceSources[entry.code]?.code??'', entry.element === null ? '' : '元素' + entry.element,
    ...entry.fields.map(fieldName), ...entry.drops].join(' ')))
  const filter = value => {
    const words = norm(value).trim().split(/\s+/).filter(Boolean)
    let count = 0
    for (const [i, row] of rows.entries()) {
      const altitudeMatch = altitude==='all' || (altitude==='air')===entries[i].flying
      const stats = facts.get(entries[i].code)
      const resistanceMatch = resistance==='all' || Boolean(stats && (resistance==='physical' ? stats.physical<stats.magic : resistance==='magic' ? stats.magic<stats.physical : stats.physical===stats.magic))
      const show = altitudeMatch && resistanceMatch && words.every(word => huntSearchWordMatches(word, hay[i], entries[i].flying))
      const display = show ? '' : 'none'
      if (row.style.display !== display) row.style.display = display
      if (show) count++
    }
    const summary = count ? count + ' 種怪物' : '沒有符合條件的怪物，請調整搜尋或類型。'
    if (status.textContent !== summary) status.textContent = summary
    for(const [key,button] of altitudeButtons){
      const active=key===altitude,pressed=String(active)
      if(button.getAttribute('aria-pressed')===pressed)continue
      button.setAttribute('aria-pressed',pressed)
      button.style.color=active?'#171a1c':'#fff0d1'
      button.style.backgroundColor=active?'#e8b86d':'#202529'
    }
  }
  let composing=false,lastQuery=search.value
  const refresh=()=>{
    if(clearSearch.disabled!==!search.value)clearSearch.disabled=!search.value
    if(lastQuery===search.value)return
    lastQuery=search.value
    filter(lastQuery)
    sheet.scrollTop=0
  }
  search.addEventListener('compositionstart',()=>{composing=true})
  search.addEventListener('compositionend',()=>{composing=false;refresh()})
  search.addEventListener('input',event=>{if(!composing&&!event.isComposing)refresh()})
  filter(lastQuery)
  sheet.scrollTop = restore?.scrollTop ?? 0
  if (restore?.code) rows[entries.findIndex(entry => entry.code === restore.code)]?.focus({preventScroll:true})
}

// MonsterBook rows E96/E97 list Map96; CharInfo A1 and AttackAtbInfo ARROW/SWORD give the ordinary attack references only.
function dragonPondBasicReference(code,field) {
  if (field?.map!==96||field.variant||field.coast||!field.monsters?.includes(code)||field.captain?.code===code) return "";
  if (code==="E96") return "普通個體・原作物理箭擊，可擊中空中目標（原始動作 1.32 秒，命中幀 5／8）。";
  if (code==="E97") return "普通個體・原作物理近擊，不可擊中空中目標（原始動作 1.14 秒，命中幀 7／8）。";
  return "";
}

function bestiaryMonster(code, query, back = null) {
  const entry = huntIndex().find(mob => mob.code === code)
  if (!entry) return bestiary(query, back)
  mode = 'expedition'
  const erosionKind = entry.fields.map(field=>huntNativeBasicKind(code,field)).find(Boolean)
  const erosionFact = erosionKind ? '原作普通攻擊：'+(erosionKind==='magic'?'法術':'物理')+'（適用於對應侵蝕巡獵；不代表特殊技能）。' : ''
  const imjinFact = code==='D192'&&entry.fields.some(field=>field.map===170&&!field.variant&&!field.coast)
    ? '原作普攻為物理箭矢，可對空；本作巡獵採用共用遠程射程。' : ''
  const resistanceText = [originalExpeditionResistanceText(code),huntResistanceProvenance(code),erosionFact,imjinFact].filter(Boolean).join('\n')
  const facts = ['原作怪物等級：未核實', huntMonsterReferenceLabel(code,entry.level),
    Object.hasOwn(huntNativeExperience,code) ? '原作基礎經驗值：' + huntNativeExperience[code].toLocaleString('zh-HK') + '（資料參考，並非本作擊殺獎勵）。' : '',
    entry.flying ? '飛行怪物，需要對空攻擊。' : '地面怪物。', '原作元素：' + (entry.element ?? '未核實') + '（圖鑑資料，不代表戰鬥換算）。', resistanceText].filter(Boolean).join('\n')
  panel(entry.name, facts + '\n\n一般擊殺掉落：' + (entry.drops.length ? entry.drops.join('、') : '沒有獨立掉落表。') +
    '\n以下為可前往的狩獵地點。\n' + huntLevelExplanation, [
    {label: '返回狩獵圖鑑', click: () => bestiary(query, back)},
    ...entry.fields.map(field => {
      const [low, high] = fieldLevel(field)
      const bossCode = field.captain?.code ?? [...field.monsters].sort((a, b) => (monsterLevels[a] ?? 1) - (monsterLevels[b] ?? 1)).at(-1)
      const role = bossCode === code ? (field.monsters.includes(code) ? '普通敵群／最終首領' : '最終首領') : '普通敵群'
      return {label: fieldName(field), field, detail: role + ' · ' + huntFieldLevelLabel(field, low, high) + ' · ' + huntEntryLevelLabel(field,true) +
        ' · ' + clockText(field.duration) + (field.adaptation ? ' · ' + field.adaptation : '') + (dragonPondBasicReference(code,field) ? ' · ' + dragonPondBasicReference(code,field) : ''), click: () => fieldStart(field)}
    })
  ], 'travelTab', expeditionOriginalFaces[code] ? undefined : townStops[1].portrait)
  if (expeditionOriginalFaces[code]) {
    const faceKey=expeditionOriginalFaces[code]
    const node = document.createElement('canvas')
    node.width=80; node.height=80
    node.setAttribute('aria-label',entry.name+'原作大頭像')
    const paint=()=> {
      if(!art[faceKey]?.bitmaps || get('panelTitle').textContent!==entry.name || node.isConnected) return
      frame(faceKey,code,0,0,1,false,node.getContext('2d'))
      const extra=get('panelExtra'),row=document.createElement('li');row.append(node);extra.append(row);extra.hidden=false
    }
    if(art[faceKey]?.bitmaps) paint()
    else requestSkillArt(faceKey)?.then(paint)
  }
  get('actions').closest('.sheet').scrollTop = 0
}


function addHuntMapSearch(fields, choices, view = null) {
  const extra = get('panelExtra')
  const row = document.createElement('li')
  row.className = 'bestiary-search-row'
  const label = document.createElement('label')
  label.htmlFor = 'huntMapSearch'
  label.textContent = '搜尋地圖或怪物'
  const controls = document.createElement('div')
  controls.className = 'bestiary-search-controls'
  const search = document.createElement('input')
  search.type = 'search'
  search.id = label.htmlFor
  search.value = view?.query ?? ''
  search.placeholder = '例如：隆山、猿人、Lv.200'
  const clear = document.createElement('button')
  clear.type = 'button'
  clear.textContent = '清除'
  clear.setAttribute('aria-label', '清除地圖搜尋')
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  const cards = [...get('actions').children].slice(0, fields.length)
  const norm = value => value.normalize('NFKC').toLocaleLowerCase('zh-HK')
  const text = fields.map((field, i) => norm([choices[i].label, choices[i].detail, ...allFieldMonsters(field)].join(' ')))
  const flyingFields = fields.map(field => allFieldMonsters(field).some(huntMonsterFlies))
  const sheet = get('actions').closest('.sheet')
  const apply = () => {
    const words = norm(search.value).trim().split(/\s+/).filter(Boolean)
    let count = 0
    for (let i = 0; i < cards.length; i++) {
      const visible = words.every(word => huntSearchWordMatches(word, text[i], flyingFields[i]))
      const display = visible ? '' : 'none'
      if (cards[i].style.display !== display) cards[i].style.display = display
      if (visible) count++
    }
    const summary = count ? count + ' 張地圖' : '搵唔到地圖，試下用短啲嘅字。'
    if (status.textContent !== summary) status.textContent = summary
    const disabled = !search.value
    if (clear.disabled !== disabled) clear.disabled = disabled
  }
  let composing = false, lastQuery = search.value
  const refresh = () => {
    if (search.value === lastQuery) return
    lastQuery = search.value
    apply()
    sheet.scrollTop = 0
  }
  search.addEventListener('compositionstart', () => { composing = true })
  search.addEventListener('compositionend', () => { composing = false; refresh() })
  search.addEventListener('input', e => { if (!composing && !e.isComposing) refresh() })
  search.addEventListener('keydown', event => {
    if(composing||event.isComposing||event.repeat||event.ctrlKey||event.metaKey||event.altKey) return
    if(event.key==='Escape'&&search.value){event.preventDefault();search.value='';refresh();return}
    if(event.key!=='Enter'&&event.key!=='ArrowDown') return
    const card=cards.find(card=>card.style.display!=='none'&&!card.disabled)
    if(card){event.preventDefault();card.focus()}
  })
  clear.addEventListener('click', () => {
    search.value = ''
    refresh()
    search.focus({preventScroll:true})
  })
  controls.append(search, clear)
  row.append(label, controls, status)
  extra.append(row)
  extra.hidden = false
  apply()
  if (view) {
    sheet.scrollTop = view.scrollTop
    const card = cards[fields.indexOf(view.field)]
    if (card && card.style.display !== 'none') card.focus({preventScroll:true})
    else search.focus({preventScroll:true})
  }
  return field => ({query:search.value, scrollTop:sheet.scrollTop, field})
}

function expeditionDesk(filterQuest, section, view = null) {
  mode = 'expedition'
  if (!filterQuest?.monsters && !section) {
    // 先揀類別：城鎮（招募、轉職）／狩獵地圖（開戰）／任務目標
    get('routeName').textContent = townStops[1].label
    const fields = availableHuntFields()
    const targets = fields.filter(fieldHasQuestTarget)
    panel('傳送地圖', '揀去邊度。', [
      {label: '城鎮', detail: '招募傭兵、合成、轉職', click: () => expeditionDesk(null, 'towns')},
      {label: '狩獵地圖', detail: fields.length + ' 張地圖 · 按本作參考等級排列', click: () => expeditionDesk(null, 'hunt')},
      {label: '狩獵圖鑑', detail: '查怪物、地點同未入手嘅掉落', click: () => bestiary()},
      {label: '任務目標', detail: targets.length ? targets.length + ' 張地圖有你接咗嘅任務目標' : '而家冇接住要殺怪嘅任務',
        disabled: !targets.length, click: () => expeditionDesk(null, 'quest')},
      {label: '返回村莊', click: enterTown}
    ], 'travelTab', townStops[1].portrait)
    return
  }
  if (section === 'towns') {
    const towns = Object.entries(cityHalls).map(([city, hall]) => ({label: hall.name + ' · ' + troopNations[hall.nation] + '訓練所',
      detail: hall.extra ? '招募、怪物、合成、轉職' : '招募' + troopNations[hall.nation] + '傭兵', click: () => trainingHall(Number(city))}))
    panel('傳送地圖 · 城鎮', '', [...towns, {label: '返回傳送地圖', click: () => expeditionDesk()}], 'travelTab', townStops[1].portrait)
    return
  }
  get('routeName').textContent = townStops[1].label
  const quest = activeHunt()
  const filtered = Boolean(filterQuest?.monsters)
  const available = availableHuntFields()
  const fields = (filtered ? available.filter(field => huntFieldFits(filterQuest,field)&&(!filterQuest.nativePirate||field.nativePirateNotice)&&huntTargets(filterQuest).some(target =>
    allFieldMonsters(field).includes(target.code))) : section === 'quest' ? available.filter(fieldHasQuestTarget)
    : section === 'coast' ? available.filter(field => field.coast) : [...available]).sort((a, b) => {
      const preferred=restoredBeginnerZone[filterQuest?.id]
      const priority=f=>preferred&&f.map===366&&f.zone===preferred?1:0
      return priority(b)-priority(a)||fieldLevel(a)[0]-fieldLevel(b)[0]
    })
  const heroLevel = grade(growth.experience, profile.heroExperience)
  const squadLevels = profile.squad.map(id => unitLevel(profile, id))
  const squadText = squadLevels.length
    ? '出戰傭兵 ' + squadLevels.length + ' 位（平均 Lv. ' + Math.round(squadLevels.reduce((s, v) => s + v, 0) / squadLevels.length) + '）'
    : '單人出戰'
  let captureHuntView = null
  const choices = fields.map(field => {
    const codes = allFieldMonsters(field)
    const relevant = quest && huntFieldFits(quest,field) && huntTargets(quest).some(mob =>
      codes.includes(mob.code) && (profile.huntCounts[mob.code] ?? 0) < mob.quantity)
    const sideRelevant = profile.sideState === 'accepted' && growth.sideQuest.monsters.some(mob =>
      codes.includes(mob.code) && (profile.sideCounts[mob.code] ?? 0) < mob.quantity)
    const boardRelevant = Object.entries(profile.board.active).some(([id,counts])=>{const q=boardQuest(id);return (!q?.nativePirate||field.nativePirateNotice&&counts.day===boardPeriod('daily'))&&q?.monsters.some(mob=>codes.includes(mob.code)&&(counts[mob.code]??0)<mob.quantity)})
    const [low, high] = fieldLevel(field)
    const levelText = huntFieldLevelLabel(field, low, high)
    return {label: fieldName(field), field, detail: levelText + ' · ' + huntEntryLevelLabel(field,true) + ' · ' + codes.map(code => growth.expeditionMonsterNames[code]).join('、') +
      ' · ' + clockText(field.duration) + ' · 精英／首領' + (relevant || sideRelevant || boardRelevant ? ' · 有任務目標' : '') +
      (field.adaptation ? ' · ' + field.adaptation : '') +
      (field.fires ? ' · 有火場' : '') +
      (codes.some(huntMonsterFlies) ? ' · 有飛行怪物' : '') +
      (codes.some(code => growth.monsterDrops[code]?.includes(4533)) ? ' · 掉落兇獸之魂' : '') +
      (profile.trainingOrder && field.tier >= 2 ? ' · 軍需訓練' : ''),
      click: () => fieldStart(field, captureHuntView?.(field))}
  })
  if (filtered) {
    const side = filterQuest === growth.sideQuest
    const onBoard = Boolean(boardQuest(filterQuest.id))
    choices.push({label: '查看所有傳送地圖', click: expeditionDesk},
      typeof filterQuest.returnTo === 'function' ? {label: filterQuest.returnLabel ?? '返回配方', click: filterQuest.returnTo} :
      String(filterQuest.id).startsWith('item-') ? {label: '返回背包', click: () => lootLedger()} :
        {label: '返回任務', click: side ? tombQuestDesk : onBoard ? () => boardQuestDesk(filterQuest.id) : () => journeyDesk()})
    panel(filterQuest.title + ' · 目標地點', (String(filterQuest.id).startsWith('item-')
      ? '掉落怪物：' + filterQuest.monsters.map(mob => mob.name).join('、')
      : huntSummary(filterQuest, side ? profile.sideCounts : onBoard ? profile.board.active[filterQuest.id] ?? {} : profile.huntCounts)) +
      '\n' + huntLevelExplanation,
      choices, 'travelTab', townStops[1].portrait)
  } else {
    choices.push({label: '返回傳送地圖', click: () => expeditionDesk()})
    panel(section === 'quest' ? '傳送地圖 · 任務目標' : section === 'coast' ? '鹽風海路 · 巡獵' : '傳送地圖 · 狩獵', (quest ? quest.title + ' · ' + huntSummary(quest) + '\n' : '') +
      '主角 Lv. ' + heroLevel + ' · ' + squadText + '\n' + huntLevelExplanation, choices, 'travelTab', townStops[1].portrait)
    if (section === 'hunt' && fields.length) captureHuntView = addHuntMapSearch(fields, choices, view)
  }
}

function npcAssignments(npc) {
  mode = 'journey'
  get('routeName').textContent = npc.name
  const quests = npc.quests.length === 5 ? [npc.quests[0], npc.quests.at(-1)].join(' 至 ') : npc.quests.join('\n')
  panel(npc.name, '以下委託稍後開放。\n\n' + quests, [{label: '返回村莊', click: enterTown}], 'storyTab', npc.portrait)
}

// QuestText 24277–24279 leads from the coast to the real beginner exchange NPC.
const beginnerCurrencyGuideOpen=()=>profile.journeyStep>growth.quests.findIndex(q=>q.id===50012)
const beginnerCurrencyGuideNear=()=>!run&&distance(town.player,townStops[5])<=39
const beginnerQuoteRows=Object.freeze(['太皇手套','太皇腰帶','太皇戰鬥靴'])
function beginnerCurrencyGuide(){
 if(!beginnerCurrencyGuideOpen()||!beginnerCurrencyGuideNear())return
 const coins=fusionItemCount(profile,'11385'), silver=profile.silver
 const missingCoins=Math.max(0,10-coins), missingSilver=Math.max(0,1000000-silver)
 mode='hojunPriceGuide'
 const now='身上有 '+coins+' 枚銅錢及 '+silver.toLocaleString('en-CA')+' 銀兩。'
 const entryCost=missingCoins||missingSilver?'如要換取其中一件，尚差 '+missingCoins+' 枚銅錢及 '+missingSilver.toLocaleString('en-CA')+' 銀兩。':'手上資源已達其中一件的原作標價。'
 panel('浩俊 · 新手銅錢價目',
  '以下為原作浩俊店內的部分價目。此頁只供對照，三件裝備尚未在本作開放兌換。\n'+now+'\n'+
  beginnerQuoteRows.map(name=>name+'：10 枚銅錢 ＋ 1,000,000 銀兩。').join('\n')+'\n'+entryCost,[
   {label:'返回浩俊店面',click:()=>{if(mode==='hojunPriceGuide'&&beginnerCurrencyGuideNear())exchangeDesk()}},
   {label:'步行回盧恩處',detail:'可直接接續主線。',click:()=>{if(mode==='hojunPriceGuide'&&beginnerCurrencyGuideNear())goToStation(3)}}
  ],'gearTab',townStops[5].portrait)
}
function exchangeDesk(returnTo = null, onlyItem = null) {
  mode = 'gear'
  const name = growth.beginnerNpcs.MAPNPC1201.name
  get('routeName').textContent = name
  const choices = mallCatalog.filter(entry => onlyItem === null || entry.id === onlyItem).map(entry => {
    const owned = entry.item ? fusionItemCount(profile, entry.id) : profile.mall[entry.key]
    const full = entry.max !== undefined && owned >= entry.max
    const status = entry.item ? '持有 ' + owned : entry.permanent ? '已用 ' + owned + '/' + entry.max
      : entry.stack ? '持有 ' + owned : owned ? '生效中 · 剩 ' + owned + ' 場' : '未使用'
    return {label: '換領' + entry.name, item: entry.id,
      detail: entry.detail + '\n' + entry.price + ' 銀兩 · ' + status + (full ? ' · 已到上限' : ''),
      disabled: profile.silver < entry.price || full, click: () => {
        if (profile.silver < entry.price || full) return
        profile.silver -= entry.price
        if (entry.item) profile.items[entry.id] = (profile.items[entry.id] ?? 0) + 1
        else if (entry.runs) profile.mall[entry.key] += entry.runs
        else profile.mall[entry.key] += 1
        save()
        exchangeDesk(returnTo, onlyItem)
      }}
  })
  if(onlyItem===null&&beginnerCurrencyGuideOpen())choices.unshift(beginnerCurrencyGuideNear()
    ?{label:'查閱新手銅錢價目',detail:'原作部分費用 · 只查閱，不扣銅錢或銀兩。',click:()=>{if(mode==='gear'&&get('panelTitle').textContent===name&&beginnerCurrencyGuideNear())beginnerCurrencyGuide()}}
    :{label:'步行往浩俊 · 查閱銅錢價目',click:()=>goToStation(5)})
  if (typeof returnTo === 'function') choices.push({label: '返回配方', click: returnTo})
  else choices.push({label: '查看背包', click: lootLedger}, {label: '返回村莊', click: enterTown})
  panel(name, '銀兩 ' + profile.silver + ' · 出戰上限 ' + squadLimitFor(profile) + ' 位\n原作商城道具兌換。限時道具以出征場數計算。', choices, null,
    growth.beginnerNpcs.MAPNPC1201.portrait)
}

function itemIcon(id) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  canvas.setAttribute('aria-hidden', 'true')
  const name = 'bag-' + id
  canvas.dataset.item = id
  const originalKey = String(id) === '463' && art.nightmareAltarDropsOriginal?.frames[altarGunId] ? 'nightmareAltarDropsOriginal' :
    String(id) === jigukRingId ? 'jigukRingOriginal' :
    String(id) === damunRingId ? 'damunRingOriginal' :
    String(id) === jungjangRingId ? 'jungjangRingOriginal' :
    String(id) === gwangmokRingId ? 'gwangmokRingOriginal' :
    String(id) === seaKingArmorId ? 'seaKingArmorOriginal' :
    String(id) === seaKingHelmId ? 'seaKingHelmOriginal' :
    String(id) === evilSpiritBootsId ? 'evilSpiritBootsOriginal' :
    String(id) === evilSpiritBeltId ? 'evilSpiritBeltOriginal' :
    String(id) === soulGlovesId ? 'soulGlovesOriginal' :
    String(id) === evilSpiritMaskId ? 'evilSpiritMaskOriginal' :
    String(id) === evilSpiritArmorId ? 'evilSpiritArmorOriginal' :
    String(id) === oldCatDollId ? 'oldCatDollOriginal' :
    String(id) === princessMirrorId ? 'daeguanVillageDropsOriginal' :
    String(id) === iltahongMirrorId ? 'ghostCastleThirdDropsOriginal' :
    Object.hasOwn(ridgeDropSale, id) ? 'ridgeDropsOriginal' : null
  const originalItemKey = originalKey ?? (art.creekDropsOriginal?.frames[id] ? 'creekDropsOriginal' :
    art.creekSnakeDropsOriginal?.frames[id] ? 'creekSnakeDropsOriginal' :
    art.daidunHideoutDropsOriginal?.frames[id] ? 'daidunHideoutDropsOriginal' :
    art.underworldSecondDropsOriginal?.frames[id] ? 'underworldSecondDropsOriginal' :
    art.daeguanVillageDropsOriginal?.frames[id] ? 'daeguanVillageDropsOriginal' :
    art.ghostCastleThirdDropsOriginal?.frames[id] ? 'ghostCastleThirdDropsOriginal' :
    art.guilinInnerDropsOriginal?.frames[id] ? 'guilinInnerDropsOriginal' :
    art.ryungsanThirdDropsOriginal?.frames[id] ? 'ryungsanThirdDropsOriginal' :
    art.ghostHideoutDropsOriginal?.frames[id] ? 'ghostHideoutDropsOriginal' :
    art.sumiMountainDropsOriginal?.frames[id] ? 'sumiMountainDropsOriginal' :
    art.nightmareFirstDropsOriginal?.frames[id] ? 'nightmareFirstDropsOriginal' :
    art.nightmareSecondDropsOriginal?.frames[id] ? 'nightmareSecondDropsOriginal' :
    art.nightmareRoomDropsOriginal?.frames[id] ? 'nightmareRoomDropsOriginal' :
    art.nightmareRootFirstDropsOriginal?.frames[id] ? 'nightmareRootFirstDropsOriginal' :
    art.nightmareRootSecondDropsOriginal?.frames[id] ? 'nightmareRootSecondDropsOriginal' :
    art.nativeSupportWeaponIconsOriginal?.frames[id] ? 'nativeSupportWeaponIconsOriginal' :
    art.ryungsanSecondDropsOriginal?.frames[id] ? 'ryungsanSecondDropsOriginal' :
    art.ryungsanFirstDropsOriginal?.frames[id] ? 'ryungsanFirstDropsOriginal' :
    art.nightmareAltarDropsOriginal?.frames[id] ? 'nightmareAltarDropsOriginal' :
    art.abyssGuilinDropsOriginal?.frames[id] ? 'abyssGuilinDropsOriginal' :
    art.abyssNightmareDropsOriginal?.frames[id] ? 'abyssNightmareDropsOriginal' :
    art.abyssIceDropsOriginal?.frames[id] ? 'abyssIceDropsOriginal' :
    art.abyssOrochiDropsOriginal?.frames[id] ? 'abyssOrochiDropsOriginal' :
    art.abyssSavageforestDropsOriginal?.frames[id] ? 'abyssSavageforestDropsOriginal' : null)
  const originalAtlas = art[originalItemKey]
  const drawOriginalItem = () => {
    // Each repaired mirror uses the same native sprite frame as its old counterpart.
    const frameId = String(id) === '463' ? altarGunId : String(id) === iltahongMirrorId ? oldIltahongMirrorId : String(id) === princessMirrorId ? oldPrincessMirrorId : id
    const crop = originalAtlas?.frames[frameId], source = originalAtlas?.bitmaps?.[crop?.[0]]
    if (!source) return false
    const [,x,y,w,h] = crop, scale = Math.min(58/w,58/h)
    const ink = canvas.getContext('2d')
    ink.clearRect(0,0,64,64); ink.imageSmoothingEnabled = false
    ink.drawImage(source,x,y,w,h,(64-w*scale)/2,(64-h*scale)/2,w*scale,h*scale)
    canvas.dataset.originalItem = id
    delete canvas.dataset.itemArtFallback
    return true
  }
  if (drawOriginalItem()) return canvas
  if (originalAtlas) requestSkillArt(originalItemKey)?.then(drawOriginalItem)
  const lootFrame = art.lootArt?.frames[name]
  if (lootFrame && art.lootArt.bitmaps?.[lootFrame[0]]) {
    frame('lootArt', name, 32, 32, 1, false, canvas.getContext('2d'))
  } else if (lootFrame) {
    // The manifest may exist even when the phone could not obtain its image page.
    const ink = canvas.getContext('2d')
    const itemName = growth.equipment[id]?.name || growth.dropNames[id] || fusionItems[id] || '物品'
    ink.fillStyle = '#3d534f'; ink.fillRect(9,9,46,46)
    ink.strokeStyle = '#a89160'; ink.lineWidth = 2; ink.strokeRect(9,9,46,46)
    ink.fillStyle = '#e0ca96'; ink.font = 'bold 27px sans-serif'
    ink.textAlign = 'center'; ink.textBaseline = 'middle'
    ink.fillText(Array.from(itemName)[0],32,33)
    canvas.dataset.itemArtFallback = 'true'
  } else if (id === hunterBowId || id === divineBowId) {
    // 自畫符號；唔會未獲授權就將原作素材上 GitHub。
    const ink = canvas.getContext('2d')
    ink.lineCap = 'round'; ink.strokeStyle = '#6ad8cb'; ink.lineWidth = 4
    ink.beginPath(); ink.moveTo(18,10); ink.quadraticCurveTo(54,32,18,54); ink.stroke()
    ink.strokeStyle = '#e8dba6'; ink.lineWidth = 2
    ink.beginPath(); ink.moveTo(18,10); ink.lineTo(25,32); ink.lineTo(18,54)
    ink.moveTo(10,32); ink.lineTo(52,32); ink.lineTo(45,26); ink.moveTo(52,32); ink.lineTo(45,38); ink.stroke()
  } else if (Object.hasOwn(ridgeDropSale, id) || Object.hasOwn(creekSnakeGoods, id) || Object.hasOwn(daidunHideoutGoods,id) || Object.hasOwn(underworldSecondGoods,id) || Object.hasOwn(daeguanVillageGoods,id) || Object.hasOwn(ghostCastleThirdGoods,id) || Object.hasOwn(guilinInnerGoods,id) || Object.hasOwn(ryungsanThirdGoods,id) || Object.hasOwn(ghostHideoutGoods,id) || Object.hasOwn(sumiMountainGoods,id) || Object.hasOwn(nightmareFirstGoods,id) || Object.hasOwn(nightmareSecondGoods,id) || Object.hasOwn(nightmareRoomGoods,id) || Object.hasOwn(nightmareRootFirstGoods,id) || Object.hasOwn(nightmareRootSecondGoods,id) || Object.hasOwn(ryungsanSecondGoods,id) || Object.hasOwn(ryungsanFirstGoods,id) || Object.hasOwn(nightmareAltarGoods,id) || Object.hasOwn(abyssGuilinGoods,id) || Object.hasOwn(abyssNightmareGoods,id) || Object.hasOwn(abyssIceGoods,id) || Object.hasOwn(abyssOrochiGoods,id) || Object.hasOwn(abyssSavageforestGoods,id)) {
    // Generic manuscript-style marker when the owner's original pack isn't present.
    const ink = canvas.getContext('2d')
    ink.fillStyle = '#3d534f'; ink.fillRect(11,11,42,42)
    ink.fillStyle = '#e0ca96'; ink.font = 'bold 29px sans-serif'
    ink.textAlign = 'center'; ink.textBaseline = 'middle'
    ink.fillText(growth.dropNames[id][0],32,33)
  } else if (String(id) === iltahongMirrorId || String(id) === princessMirrorId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#4b586c';ink.strokeStyle='#edd49f';ink.lineWidth=2.5
    ink.beginPath();ink.ellipse(32,25,16,18,0,0,Math.PI*2);ink.fill();ink.stroke()
    ink.beginPath();ink.moveTo(32,43);ink.lineTo(32,54);ink.moveTo(22,55);ink.lineTo(42,55);ink.stroke()
  } else if (String(id) === evilSpiritArmorId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#592f45'; ink.strokeStyle='#dabb9c'; ink.lineWidth=2.5
    ink.beginPath();ink.moveTo(11,23);ink.lineTo(22,15);ink.lineTo(28,20);ink.lineTo(36,20)
    ink.lineTo(42,15);ink.lineTo(53,23);ink.lineTo(49,35);ink.lineTo(43,33);ink.lineTo(43,50)
    ink.lineTo(21,50);ink.lineTo(21,33);ink.lineTo(15,35);ink.closePath();ink.fill();ink.stroke()
    ink.beginPath();ink.moveTo(23,36);ink.lineTo(32,42);ink.lineTo(41,36);ink.stroke()
  } else if (String(id) === evilSpiritMaskId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#572e50'; ink.strokeStyle='#e7b4b6'; ink.lineWidth=2.5
    ink.beginPath(); ink.moveTo(14,16); ink.lineTo(27,23); ink.lineTo(37,23); ink.lineTo(50,16)
    ink.lineTo(47,43); ink.lineTo(32,52); ink.lineTo(17,43); ink.closePath(); ink.fill(); ink.stroke()
    ink.fillStyle='#ffce8a'; ink.fillRect(21,31,7,3); ink.fillRect(36,31,7,3)
  } else if (String(id) === soulGlovesId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#536583'; ink.strokeStyle='#c4daf0'; ink.lineWidth=2.5
    ink.beginPath(); ink.moveTo(24,49); ink.lineTo(17,37); ink.lineTo(14,27)
    ink.lineTo(20,24); ink.lineTo(24,31); ink.lineTo(25,14); ink.lineTo(30,12)
    ink.lineTo(32,26); ink.lineTo(34,10); ink.lineTo(40,11); ink.lineTo(43,34)
    ink.lineTo(38,49); ink.closePath(); ink.fill(); ink.stroke()
  } else if (String(id) === evilSpiritBeltId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#524960'; ink.strokeStyle='#d3bcf1'; ink.lineWidth=2.5
    ink.fillRect(10,25,44,15); ink.strokeRect(10,25,44,15)
    ink.strokeRect(24,21,16,23); ink.fillStyle='#c7a1e0'; ink.fillRect(29,28,6,8)
  } else if (String(id) === evilSpiritBootsId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#524960'; ink.strokeStyle='#d3bcf1'; ink.lineWidth=2.5
    ink.beginPath(); ink.moveTo(22,13); ink.lineTo(43,13); ink.lineTo(41,37)
    ink.quadraticCurveTo(58,37,53,49); ink.lineTo(17,49); ink.lineTo(19,40)
    ink.lineTo(22,13); ink.closePath(); ink.fill(); ink.stroke()
  } else if (String(id) === seaKingHelmId) {
    const ink=canvas.getContext('2d')
    ink.fillStyle='#276c78'; ink.strokeStyle='#aee1dd'; ink.lineWidth=2.5
    ink.beginPath(); ink.moveTo(15,46); ink.lineTo(15,28); ink.quadraticCurveTo(19,11,32,11)
    ink.quadraticCurveTo(45,11,49,28); ink.lineTo(49,46); ink.lineTo(39,46)
    ink.lineTo(39,35); ink.lineTo(25,35); ink.lineTo(25,46); ink.closePath(); ink.fill(); ink.stroke()
    ink.beginPath(); ink.moveTo(32,13); ink.lineTo(32,33); ink.stroke()
  } else if (String(id) === seaKingArmorId) {
    const ink = canvas.getContext('2d')
    ink.fillStyle='#276c78'; ink.strokeStyle='#aee1dd'; ink.lineWidth=2.5
    ink.beginPath(); ink.moveTo(12,23); ink.lineTo(22,12); ink.lineTo(28,20); ink.lineTo(36,20)
    ink.lineTo(42,12); ink.lineTo(52,23); ink.lineTo(44,34); ink.lineTo(44,49); ink.lineTo(20,49)
    ink.lineTo(20,34); ink.closePath(); ink.fill(); ink.stroke()
    ink.beginPath(); ink.moveTo(23,34); ink.lineTo(41,34); ink.moveTo(23,40); ink.lineTo(41,40); ink.stroke()
  } else if (growth.equipment[id]?.slot === 'ring') {
    // Shared fallback until the original picture is included in the item atlas.
    const ink = canvas.getContext('2d')
    ink.lineWidth = 6
    ink.strokeStyle = '#d5ad65'
    ink.beginPath()
    ink.ellipse(32, 37, 16, 13, 0, 0, Math.PI * 2)
    ink.stroke()
    ink.fillStyle = String(id) === '4562' ? '#a18adb' : '#da8c55'
    ink.beginPath()
    ink.moveTo(32, 10)
    ink.lineTo(42, 20)
    ink.lineTo(32, 30)
    ink.lineTo(22, 20)
    ink.closePath()
    ink.fill()
  }
  return canvas
}

// 背包：圖示格仔，撳道具睇詳情、用途、邊度掉，同埋可以裝備或者賣
let bagFilter = 'all'
function lootLedger(filter = bagFilter, view = null) {
  mode = 'gear'
  bagFilter = filter
  const names = {...growth.dropNames, ...fusionItems}
  for (const item of gearStock) names[item.id] ??= item.name
  const counts = {all:0, gear:0, material:0, other:0}
  const materials = new Set(Object.values(trainingRules).flatMap(rule => rule.items?.map(item => item.id) ?? []))
  const shown = []
  for (const [id, name] of Object.entries(names)) {
    const gear = growth.equipment[id]
    const count = gear ? ownedEquipmentCount(id) : fusionItemCount(profile, id)
    if (!count) continue
    const kind = gear ? 'gear' : materials.has(id) ? 'material' : 'other'
    counts.all++
    counts[kind]++
    if (filter === 'all' || kind === filter) shown.push({id, name, count})
  }
  const tabs = {all: '全部', gear: '裝備', material: '合成材料', other: '其他'}
  const norm = text => text.normalize('NFKC').toLocaleLowerCase('zh-HK')
  const search = document.createElement('input')
  search.type = 'search'
  search.id = 'bagSearch'
  search.placeholder = '例如：封印書、海王、872'
  search.value = view?.query ?? ''
  const foodLesson=growth.quests[profile.journeyStep]
  const banditCharmRow=banditCharmUnlocked()&&(profile.loot[8777]>0||banditCharmRemaining()>0)?[{label:'管理挑釁符 · 北郊',detail:'啟用後三日，北郊首波多一隊山賊；可停用。',click:()=>banditCharmDesk(()=>lootLedger(filter,{query:search.value}))}]:[]
  const foodActions=lessonFoodActions(foodLesson,'bag',()=>lootLedger(filter,{query:search.value}))
  const foodReady=foodLesson?.id===50003 && profile.acceptedQuest===50003 && profile.satiety>=foodLesson.quantity
  panel('背包', counts.all ? '選擇道具查看用途、來源，或進行裝備及出售。' : '怪物掉落的道具會自動收入背包。', [
    ...foodActions, ...banditCharmRow,
    ...(foodReady?[{label:'飽度已足 · 步行返回韓逸',click:()=>goToStation(0)}]:[]),
    ...Object.entries(tabs).map(([key, label]) => ({label: label + (key === filter ? ' ✓' : ''), cardGroup: 'bag-tab',
      detail: counts[key] + ' 種', click: () => lootLedger(key, {query:search.value})})),
    {label: '返回村莊', click: enterTown}], 'bagTab')
  // Keep the selected filter visible and exposed as a toggle to assistive technology.
  get('actions').querySelectorAll('[data-card-group="bag-tab"]').forEach((button, index) => {
    button.setAttribute('aria-pressed', String(Object.keys(tabs)[index] === filter))
  })
  const sheet = get('actions').closest('.sheet')
  if (!counts.all) { sheet.scrollTop = 0; return }
  const label = document.createElement('label')
  label.htmlFor = search.id
  label.textContent = '搜尋背包道具'
  Object.assign(search.style, {display:'block', width:'100%', minHeight:'44px', padding:'8px 10px', font:'inherit', fontSize:'16px',
    borderRadius:'8px', border:'1px solid #8e8365', background:'#171a1c', color:'#fff0d1'})
  const status = document.createElement('p')
  status.setAttribute('role','status')
  status.style.margin = '3px 0 0'
  const row = document.createElement('li')
  const controls = document.createElement('div')
  controls.className = 'bestiary-search-controls'
  const clear = document.createElement('button')
  clear.type = 'button'
  clear.textContent = '清除'
  clear.setAttribute('aria-label','清除背包搜尋')
  controls.append(search,clear)
  row.append(label,controls,status)
  const extra = get('panelExtra')
  extra.append(row)
  extra.hidden = false
  const grid = document.createElement('div')
  grid.className = 'bag-grid'
  const cells = new Map()
  for (const {id, name, count} of shown) {
    const cell = document.createElement('button')
    cell.type = 'button'
    cell.className = 'bag-cell'
    const quantity = document.createElement('b')
    quantity.textContent = count
    const label = document.createElement('span')
    label.textContent = name
    cell.append(itemIcon(id), quantity, label)
    cell.addEventListener('click', () => {
      sound('click')
      const mark = {query:search.value, scrollTop:sheet.scrollTop, id}
      itemDetail(id, () => lootLedger(filter, mark))
    })
    cells.set(id,{cell, key:norm(name+' '+id)})
    grid.append(cell)
  }
  get('actions').children[Object.keys(tabs).length - 1].after(grid)
  const apply = () => {
    const words = norm(search.value).trim().split(/\s+/).filter(Boolean)
    let visible = 0
    for (const {cell,key} of cells.values()) {
      const matches = words.every(word => key.includes(word))
      const display = matches ? '' : 'none'
      if (cell.style.display !== display) cell.style.display = display
      if (matches) visible++
    }
    const summary = visible ? visible + ' 種道具' : '冇符合嘅道具，可以試下其他分類。'
    if (status.textContent !== summary) status.textContent = summary
    const disabled = search.value.length === 0
    if (clear.disabled !== disabled) clear.disabled = disabled
  }
  let composing = false, lastQuery = search.value
  const refresh = () => {
    if (lastQuery === search.value) return
    lastQuery = search.value
    apply()
    sheet.scrollTop = 0
  }
  search.addEventListener('compositionstart', () => { composing = true })
  search.addEventListener('compositionend', () => { composing = false; refresh() })
  search.addEventListener('input', e => { if (!composing && !e.isComposing) refresh() })
  clear.addEventListener('click', () => {
    search.value = ''
    refresh()
    search.focus({preventScroll:true})
  })
  apply()
  sheet.scrollTop = view?.scrollTop ?? 0
  const selected = cells.get(view?.id)?.cell
  if (selected && selected.style.display !== 'none') selected.focus({preventScroll:true})
}

// 道具用途：傭兵合成配方、訓練材料
function itemUses(id) {
  const uses = []
  for (const [key, rule] of Object.entries(trainingRules)) {
    const need = rule.items?.find(item => item.id === id)
    if (need) uses.push((rule.kind ? '轉職' : '合成') + (growth.units[key]?.name ?? key) + ' 要 ' + need.quantity + ' 個')
  }
  return uses
}

// 邊隻怪掉呢樣嘢、喺邊張地圖
function itemSources(id) {
  const key = String(id)
  return Object.entries(growth.monsterDrops).filter(([, pool]) => pool.some(item => String(item) === key))
    .map(([code]) => ({code, name: growth.expeditionMonsterNames[code] ?? code}))
    .filter(source => availableHuntFields().some(field => allFieldMonsters(field).includes(source.code)))
}

// 遊戲設定：指定巡獵貨品有獨立收購價；其餘用一般賣價。
function itemPrice(id) {
  if (id === altarGunId || id === altarSpearId || id === whiteTigerRingId || id === blackTortoiseRingId || id === vermilionBirdRingId || id === azureDragonRingId || Object.hasOwn(abyssKingRings,id) || id === goldenHuntingSlingId || id === oldIltahongMirrorId || id === flyingSnowRodId || id === oldPrincessMirrorId || id === princessMirrorId || id === greatMoonAxeId || id === amaterasuGlovesId || id === greatPowerBowId || id === heavenlyBeadsId || id === emperorGlovesId || hwarangGearIds.has(id) || id === oldCatDollId || id === oldPunishmentAxeId || id === oldBaekjeBraceletId) return 5 // Retain existing loot buyback.
  if (Object.hasOwn(ridgeDropSale, id)) return ridgeDropSale[id]
  const gear = growth.equipment[id]
  return gear ? Math.max(10, (gear.level ?? 1) * 10) : 5
}

function ownedEquipmentCount(id) {
  // Equip/unequip counts bought and dropped copies together. Crafting stocks are separate.
  return (profile.gearInventory[id] ?? 0) + (profile.loot[id] ?? 0)
}

function heroEquipmentComparison(item, current) {
  if (item.slot !== 'ring') return equipmentComparison(item,current)
  const before = heroRingEffects(current), after = heroRingEffects(item)
  const values = [
    ['基礎攻擊',after.damage-before.damage,''],
    ['攻速',(after.haste-before.haste)*100,' 百分點'],
    ['體力',after.health-before.health,''],
    ['冷卻縮短',(after.cooldownReduction-before.cooldownReduction)*100,' 百分點']
  ]
  const changes = values.flatMap(([label,delta,unit]) => {
    const number=Math.round(delta*100)/100
    return number ? [label + (number > 0 ? ' +' : ' −') + Math.abs(number) + unit] : []
  })
  return '比較主角實效：' + (changes.length ? changes.join(' · ') : '冇變化')
}

function troopEquipmentComparison(item, current, unitId) {
  const form=growth.units[unitId]
  const weaponBase=item?.slot==='weapon'&&Number.isFinite(form?.weaponDamage)?form.weaponDamage:null
  const comparison=equipmentComparison(item,current,weaponBase)
  const base=form?.damageKind
  if(item?.slot!=='weapon'||!['physical','magic'].includes(base))return comparison
  const before=current?.basicDamageKind??base, after=item.basicDamageKind??base
  if(before===after||!['physical','magic'].includes(before)||!['physical','magic'].includes(after))return comparison
  const channel=kind=>kind==='magic'?'法術':'物理'
  return [comparison,'普攻傷害類型：'+channel(before)+' → '+channel(after)+'（技能不變）'].filter(Boolean).join(' · ')
}

function equipmentComparison(item, current, weaponBase = null) {
  if (item === current) return ''
  const labels = {...attributeNames, guard: '減傷', speed: '移動速度'}
  const before = current?.stats ?? {}
  const after = item?.stats ?? {}
  const changes = Object.keys(labels).flatMap(stat => {
    const fallback = stat === 'guard' ? 1 : 0
    const old = stat === 'damage' && weaponBase !== null ? (current ? before.damage ?? 0 : weaponBase) : before[stat] ?? fallback
    const next = stat === 'damage' && weaponBase !== null ? (item ? after.damage ?? 0 : weaponBase) : after[stat] ?? fallback
    const raw = stat === 'guard' ? (old - next) * 100 : next - old
    const delta = Math.round(raw * 100) / 100
    return delta ? [labels[stat] + (delta > 0 ? ' +' : ' −') + Math.abs(delta) +
      (stat === 'guard' ? ' 百分點' : '')] : []
  })
  return '比較詞條：' + (changes.length ? changes.join(' · ') : '冇變化')
}

function princessMirrorStatus() {
  if (spareGear(profile,oldPrincessMirrorId) < 1) return '需要一件未裝備的舊善化公主之鏡'
  if (profile.silver < princessMirrorRepairCost) return '銀兩不足：需要 ' + princessMirrorRepairCost
  return ''
}

function restorePrincessMirror() {
  if (princessMirrorStatus()) return false
  const stock = profile.loot[oldPrincessMirrorId] > 0 ? profile.loot : profile.gearInventory
  stock[oldPrincessMirrorId]--
  if (!stock[oldPrincessMirrorId]) delete stock[oldPrincessMirrorId]
  profile.silver -= princessMirrorRepairCost
  profile.gearInventory[princessMirrorId] = (profile.gearInventory[princessMirrorId] ?? 0) + 1
  save()
  return true
}

function iltahongMirrorStatus() {
  if (!profile.claimed[3] || profile.coast.step < iltahongMirrorGate) return '完成第 14 關後開放整修'
  if (spareGear(profile,oldIltahongMirrorId) < 1) return '要一件未裝備嘅舊一朵紅之鏡臺'
  if (profile.silver < iltahongMirrorCost) return '銀兩不足：需要 ' + iltahongMirrorCost
  return ''
}

function restoreIltahongMirror() {
  if (iltahongMirrorStatus()) return false
  const stock = profile.loot[oldIltahongMirrorId] > 0 ? profile.loot : profile.gearInventory
  stock[oldIltahongMirrorId]--
  if (!stock[oldIltahongMirrorId]) delete stock[oldIltahongMirrorId]
  profile.silver -= iltahongMirrorCost
  profile.gearInventory[iltahongMirrorId] = (profile.gearInventory[iltahongMirrorId] ?? 0) + 1
  save()
  return true
}

// 原作 accessary 6527/6526：可製造版本同本作覆命送嘅 Lv.210 版本分開。
const nativeHeavenlyRingBooks = Object.freeze({
  '7799': {id:'6527', name:'持國天王的戒指', stats:'力量 +250 · 體質 +100 · 智力 +100', heart:'8623', heartName:'燃燒的守護神之心', reward:'12564'},
  '7802': {id:'6526', name:'增長天王的戒指', stats:'敏捷 +400 · 體質 +50 · 智力 +50', heart:'8625', heartName:'閃電的守護神之心', reward:'12563'}
})

function nativeHeavenlyRingMaterials(bookId) {
  const recipe = nativeHeavenlyRingBooks[bookId]
  return [
    [bookId,growth.dropNames[bookId],1], ['4990','蚩尤天王指環',3], [recipe.heart,recipe.heartName,30],
    ['6852','元氣丹',20], ['4626','封印之力碎片',200]
  ].map(([id,name,need]) => {
    const owned = growth.equipment[id] ? spareGear(profile,id) : fusionItemCount(profile,id)
    return {id,name,need,owned,missing:Math.max(0,need-owned)}
  })
}

function nativeHeavenlyRingIndex(back = gearShop) {
  panel('天王戒指 · 原作製造配方',
    '未有製造書都可以查閱。畫面只顯示材料進度，未開放製造。',
    [...Object.entries(nativeHeavenlyRingBooks).map(([id,recipe]) => {
      const materials = nativeHeavenlyRingMaterials(id)
      const ready = materials.filter(material => !material.missing).length
      return {label:recipe.name,item:id,detail:'Lv.235 · 材料 ' + ready + ' / ' + materials.length + ' 項齊',
        click:() => nativeHeavenlyRingRecipe(id,() => nativeHeavenlyRingIndex(back))}
    }),{label:'返回',click:back}])
}

// Decoded accessary #6526/#6527 and #12563/#12564 share raw attributes but differ in level and manufacture columns.
function nativeHeavenlyRingCompare(bookId, back, fromReward) {
  const recipe=nativeHeavenlyRingBooks[bookId]
  if(!recipe)return
  const reward=growth.equipment[recipe.reward]
  const next=fromReward
    ? {label:'查看製造版原作配方',item:bookId,click:()=>nativeHeavenlyRingRecipe(bookId,back)}
    : {label:'查看本作獎勵版資料',item:recipe.reward,click:()=>itemDetail(recipe.reward,back)}
  panel('同名戒指比較 · '+recipe.name,[
    '製造版 #'+recipe.id+' · Lv.235 · 原作製造書 #'+bookId+'。',
    '不可交易版 #'+recipe.reward+' · Lv.'+reward.level+' · 本作覆命獎勵。',
    '兩款原作基礎屬性相同：'+recipe.stats+'。',
    '製造版仍未開放製造；兩款編號有別，查材料時不應互相代替。'
  ].join('\n'),[next,{label:'返回',click:back}],'bagTab')
}
function nativeHeavenlyRingRecipe(bookId, back) {
  if (!Object.hasOwn(nativeHeavenlyRingBooks,bookId)) return
  const recipe = nativeHeavenlyRingBooks[bookId]
  const materials = nativeHeavenlyRingMaterials(bookId)
  const rows = materials.map(({name,owned,need,missing}) =>
    name + ' · ' + owned + '/' + need + (missing ? '（欠 ' + missing + '）' : '（齊）'))
  const choices = materials.map(({id,name,missing}) => {
    const hasSource = itemSources(id).length > 0
    return {label:'查看' + name + (hasSource ? '掉落' : '資料'),item:id,
      detail:(missing ? '欠 ' + missing + ' 個' : '已齊') + (hasSource ? '' : ' · 未確認本作掉落'),
      click:() => itemDetail(id,() => nativeHeavenlyRingRecipe(bookId,back),{recipeMaterialName:name})}
  })
  choices.push({label:'比較製造版及不可交易版',item:recipe.reward,click:()=>nativeHeavenlyRingCompare(bookId,()=>nativeHeavenlyRingRecipe(bookId,back),false)})
  choices.push({label:'返回',click:back})
  panel('原作配方 · ' + recipe.name, [
    '原作製造版 Lv.235 · ' + recipe.stats,
    '原作製作用具：雕刻刀 #165、鑿 #164；原作工費欄：200,000。',
    '呢份清單只用作參考；《萬里商途》未開放製造，唔會扣除材料。',
    '呢款唔係覆命獎勵嘅 Lv.210 不可交易版。',
    '', ...rows
  ].join('\\n'),choices)
}

// Original Armor #657: four materials, anvil #172 and hammer #171. Reference only.
function nativeSoulGlovesRecipe(back) {
  const spec = nativeArmorRecipeIndex[0].materials;
  const state = spec.map(([id,name,need]) => ({id,name,need,owned:fusionItemCount(profile,id)}));
  const choices = state.map(({id,name,need,owned}) => ({
    label:'查看 · '+name, item:id,
    detail:owned>=need ? '數量已齊' : '尚欠 '+(need-owned)+' 個'+(itemSources(id).length?' · 有巡獵資料':' · 本作掉落尚未確認'),
    click:()=>itemDetail(id,()=>nativeSoulGlovesRecipe(back),{recipeMaterialName:name})
  }));
  choices.push({label:'返回魂之手套',click:back});
  panel('原作配方 · 魂之手套',[
    '原作裝備需求 Lv.70；製作用具為鐵砧 #172、鐵鎚 #171。',
    '此處只供查閱，不會扣材料。萬里商途店面代售與原作製造分開計算。',
    ...state.map(({name,need,owned})=>name+' · '+owned+' / '+need)
  ].join('\n'),choices,'bagTab');
}
// Original Armor #866. Use IDs for counting and links to distinguish similarly named ores.
function nativeSeaKingArmorRecipe(back) {
  const rows = nativeArmorRecipeIndex[1].materials
    .map(([id,name,need])=>({id,name,need,owned:fusionItemCount(profile,id)}));
  const choices=rows.map(({id,name,need,owned})=>({label:'查看 · '+name,item:id,
    detail:owned>=need?'數量已齊':'尚欠 '+(need-owned)+' 個'+(itemSources(id).length?' · 有巡獵資料':' · 本作掉落尚未確認'),
    click:()=>itemDetail(id,()=>nativeSeaKingArmorRecipe(back),{recipeMaterialName:name})}));
  choices.push({label:'返回海王盔甲',click:back});
  panel('原作配方 · 海王盔甲',[
    '原作裝備需求 Lv.140；製作用具為火爐 #162、鐵鎚 #171。',
    '此處只供查閱，不會扣材料。萬里商途店面代售與原作製造分開計算。',
    ...rows.map(({id,name,need,owned})=>name+' #'+id+' · '+owned+' / '+need)
  ].join('\n'),choices,'bagTab');
}
// Original Armor #5298, five material rows and two tools. Owning the ingredients does not enable crafting.
// Original Armor #872: the copper material is #174, not the cuirass's #147.
function nativeSeaKingHelmRecipe(back){
  const recipe=nativeArmorRecipeIndex.find(entry=>entry.id===seaKingHelmId);
  const rows=recipe.materials.map(([id,name,need])=>({id,name,need,held:fusionItemCount(profile,id)}));
  const choices=rows.map(({id,name,need,held})=>({label:'查看 · '+name,item:id,
   detail:held>=need?'持有量已齊':'尚欠 '+(need-held)+' 個',
   click:()=>itemDetail(id,()=>nativeSeaKingHelmRecipe(back),{recipeMaterialName:name})}));
  choices.push({label:'返回海王頭盔',click:back});
  panel('原作配方 · 海王頭盔',[
   '原作裝備需求 Lv.140；製作用具為鐵砧 #172、鐵鎚 #171。',
   '頭盔要銅 #174；海王盔甲用同名嘅 #147。兩款材料唔可以互換。呢度只供查閱，唔會扣除材料。',
   ...rows.map(({id,name,need,held})=>name+' #'+id+' · '+held+' / '+need)
  ].join('\n'),choices,'bagTab');
}
function nativeRecipeMaterialStock(id){
  if(!growth.equipment[id]){const held=fusionItemCount(profile,id);return {held,free:held,equipped:0}}
  const held=ownedEquipmentCount(id),free=Math.max(0,spareGear(profile,id))
  return {held,free,equipped:Math.max(0,held-free)}
}
function nativeRecipeMaterialStatus(free,need,equipped){
  return (free>=need?'可用材料已足':'可用材料尚缺 '+(need-free)+' 個')+(equipped?' · 已裝備 '+equipped+' 件':'')
}
function nativeReadOnlyEquipmentRecipe(id,back){
  const recipe=nativeArmorRecipeIndex.find(entry=>entry.id===id);
  const materials=recipe.materials.map(([item,name,need])=>({item,name,need,...nativeRecipeMaterialStock(item)}));
  const choices=materials.map(({item,name,need,free,equipped})=>({label:'查看 · '+name,item,
   detail:nativeRecipeMaterialStatus(free,need,equipped),
   click:()=>itemDetail(item,()=>nativeReadOnlyEquipmentRecipe(id,back),{recipeMaterialName:name})}));
  choices.push({label:'返回'+recipe.name,click:back});
  panel('原作配方 · '+recipe.name,[
   '裝備需求 Lv.'+(recipe.lv??160)+'；製作用具為'+(recipe.tools??'鐵砧 #172、鐵鎚 #171')+'。',
   '材料以原作編號區分；本頁只供查閱，不會製作或扣除材料。',
   ...materials.map(({item,name,need,held,free,equipped})=>name+' #'+item+' · '+held+' / '+need+(equipped?'（未裝備可用 '+free+'；已裝備 '+equipped+'）':''))
  ].join('\n'),choices,'bagTab');
}
function nativeEmperorGlovesRecipe(back) {
  const rows=nativeArmorRecipeIndex.find(entry=>entry.id==='5298').materials.map(([id,name,need])=>({id,name,need,...nativeRecipeMaterialStock(id)}));
  const choices=rows.map(({id,name,need,free,equipped})=>({label:'查看 · '+name,item:id,
    detail:nativeRecipeMaterialStatus(free,need,equipped),
    click:()=>itemDetail(id,()=>nativeEmperorGlovesRecipe(back),{recipeMaterialName:name})}));
  choices.push({label:'返回黃帝的手套',click:back});
  panel('原作配方 · 黃帝的手套',[
    '原作裝備需求 Lv.225；製作用具為鐵砧 #172、鐵鎚 #171。',
    '下列為總持有量；可用數量不包括已裝備的物品。此處只供查閱，不能製造，亦不會扣除材料。',
    ...rows.map(({id,name,need,held,free,equipped})=>name+' #'+id+' · '+held+' / '+need+(equipped?'（未裝備可用 '+free+'；已裝備 '+equipped+'）':''))
  ].join('\n'),choices,'bagTab');
}
// One source of truth for forward recipe lists and reverse links from collected materials.
const nativeArmorRecipeIndex = [
  {id:'657',name:'魂之手套',open:nativeSoulGlovesRecipe,materials:[['196','白色寶珠',1],['642','靈魂之鋼',50],['63','絲綢',100],['152','玉',300]]},
  {id:'866',name:'海王盔甲',open:nativeSeaKingArmorRecipe,materials:[['642','靈魂之鋼',100],['195','黃龍鱗片',5],['206','火龍之火',3],['147','銅',100],['154','金',100]]},
  {id:'2269',name:'惡靈面具',open:back=>nativeReadOnlyEquipmentRecipe('2269',back),materials:[['1006','幽靈海底王鱗片',30],['1118','龍形玉',20],['2279','破碎的頭盔',20],['2286','華麗的絲綢碎片',20],['1009','骷髏骨片（2）',100]]},
  {id:'2270',name:'惡靈盔甲',open:back=>nativeReadOnlyEquipmentRecipe('2270',back),materials:[['1000','螭龍鱗片',20],['890','紫雲飛玉',20],['2280','損壞的鱗甲',20],['2287','黑鐵塊',40],['1008','骷髏骨片（1）',100]]},
  {id:'2273',name:'惡靈腰帶',lv:140,open:back=>nativeReadOnlyEquipmentRecipe('2273',back),materials:[['1003','綠柱石',50],['1002','翡翠',10],['2283','碎裂的腰帶',20],['2290','黃玉吊飾',20],['1115','八卦紋布',100]]},
  {id:'2274',name:'惡靈靴',lv:150,tools:'剪刀 #179、雕刻刀 #165',open:back=>nativeReadOnlyEquipmentRecipe('2274',back),materials:[['195','黃龍鱗片',10],['1010','骷髏骨片（3）',30],['2284','破損的長靴',30],['2294','毒蜘蛛腳',50],['1110','匈奴的染料',100]]},
  {id:'1080',name:'鳳凰頭盔',lv:160,tools:'鐵鎚 #171、火爐 #162',open:back=>nativeReadOnlyEquipmentRecipe('1080',back),materials:[['3060','原文（封）모',1],['3066','原文（封）재',1],['3083','冰龍的碎片',10],['2560','追蹤者的血痕',30],['1006','幽靈海底王鱗片',100]]},
  {id:'5304',name:'天照的手套',lv:225,open:back=>nativeReadOnlyEquipmentRecipe('5304',back),materials:[['657','魂之手套',3],['5335','冰凍的骨片',200],['4721','天照大神的青銅鏡',30],['5338','雪女的淚之結晶',50],['4626','封印的力量碎片',50]]},
  {id:'655',name:'金剛石戒指',lv:90,tools:'雕刻刀 #165、鑿 #164',open:back=>nativeReadOnlyEquipmentRecipe('655',back),materials:[['152','玉',9],['148','大理石',5],['642','靈魂之鋼',5],['196','白色寶珠',1]]},
  {id:'638',name:'天神佛珠',lv:79,tools:'雕刻刀 #165、鑿 #164',open:back=>nativeReadOnlyEquipmentRecipe('638',back),materials:[['160','橡木板',10],['159','梧桐木板',8],['154','金',10]]},
  {id:'82',name:'牛皮盔甲',lv:3,tools:'剪刀 #179',open:back=>nativeReadOnlyEquipmentRecipe('82',back),materials:[['69','牛皮',4]]},
  {id:'639',name:'高級天神佛珠',lv:82,tools:'雕刻刀 #165、鑿 #164',open:back=>nativeReadOnlyEquipmentRecipe('639',back),materials:[['160','橡木板',11],['159','梧桐木板',9],['154','金',10]]},
  {id:'247',name:'大力弓',lv:70,tools:'火爐 #162',open:back=>nativeReadOnlyEquipmentRecipe('247',back),materials:[['150','鐵',7],['151','銀',6]]},
  {id:'424',name:'巨月斧',lv:61,tools:'火爐 #162、鐵鎚 #171',open:back=>nativeReadOnlyEquipmentRecipe('424',back),materials:[['150','鐵',5],['147','銅',4],['152','玉',4]]},
  {id:'464',name:'雙發鐵炮',lv:61,tools:'火爐 #162、鐵鎚 #171',open:back=>nativeReadOnlyEquipmentRecipe('464',back),materials:[['160','橡木板',7],['150','鐵',7],['152','玉',4]]},
  {id:'406',name:'旗槍',lv:61,tools:'火爐 #162、鐵鎚 #171',open:back=>nativeReadOnlyEquipmentRecipe('406',back),materials:[['150','鐵',7],['160','橡木板',7],['152','玉',4]]},
  {id:'427',name:'舊笞刑斧',lv:76,tools:'火爐 #162、鐵鎚 #171',open:back=>nativeReadOnlyEquipmentRecipe('427',back),materials:[['150','鐵',5],['147','銅',5],['154','金',5]]},
  {id:'759',name:'黃金投石索',lv:52,tools:'火爐 #162、鐵鎚 #171',open:back=>nativeReadOnlyEquipmentRecipe('759',back),materials:[['150','鐵',6],['147','銅',6]]},
  {id:'872',name:'海王頭盔',open:nativeSeaKingHelmRecipe,materials:[['206','火龍之火',2],['643','堅硬的殼',100],['174','銅',300],['154','金',300]]},
  {id:'5298',name:'黃帝的手套',open:nativeEmperorGlovesRecipe,materials:[['3593','太皇的手套',5],['1011','黃帝的書信',200],['655','金剛石戒指',20],
    ['5979','黃金海星外殼',30],['4626','封印的力量碎片',50]]}
];
function gearTargetSearchControl({query, count, total, apply}) {
  const row = document.createElement('li')
  row.className = 'bestiary-search-row'
  const label = document.createElement('label')
  label.htmlFor = 'gearTargetSearch'
  label.textContent = '搜尋相容傭兵'
  const form = document.createElement('form')
  form.className = 'bestiary-search-controls gear-target-search'
  const field = document.createElement('input')
  field.type = 'search'
  field.id = label.htmlFor
  field.maxLength = 48
  field.placeholder = '傭兵名稱或代號'
  field.value = query
  const search = document.createElement('button')
  search.type = 'submit'; search.textContent = '搜尋'
  const clear = document.createElement('button')
  clear.type = 'button'; clear.textContent = '清除'
  clear.setAttribute('aria-label', '清除相容傭兵搜尋')
  clear.disabled = !query
  field.addEventListener('input', () => { clear.disabled = !query && !field.value.trim() })
  const summary = document.createElement('p')
  summary.setAttribute('role', 'status')
  summary.textContent = '符合 ' + count + ' / ' + total + ' 位相容傭兵（含未達等級）'
  form.addEventListener('submit', event => {
    event.preventDefault()
    const refocus = document.activeElement === field
    apply(field.value)
    if (refocus) get('gearTargetSearch')?.focus({preventScroll: true})
  })
  clear.onclick = () => { apply(''); get('gearTargetSearch')?.focus({preventScroll: true}) }
  form.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    event.stopPropagation()
    const first = get('actions').querySelector('button[data-card-group="gear-target"]:not([disabled])')
    if (first) first.focus()
    else { summary.tabIndex = -1; summary.focus() }
  })
  form.append(field, search, clear)
  row.append(label, form, summary)
  const extra = get('panelExtra')
  extra.append(row)
  extra.hidden = false
}

// Item/weapon: low/high base damage and requirement columns; no new combat math.
const nativeMirrorPairs=Object.freeze([
  {ids:['2496','2497'],ranges:[[9,14],[11,17]],levels:[40,43],cost:120},
  {ids:['2499','2500'],ranges:[[25,36],[26,39]],levels:[67,70],cost:450}
])
function nativeMirrorCompare(pair,id,back){
  const other=pair.ids.find(x=>x!==id)
  panel('修整前後 · 原作武器數值',[
    ...pair.ids.map((x,i)=>(i?'修整後：':'修整前：')+growth.equipment[x].name+' #'+x+' · Lv.'+pair.levels[i]+' · 基礎傷害 '+pair.ranges[i].join('–')),
    '以上是原作武器面板傷害，並非實戰最終傷害。',
    '本作固定修整：一件未裝備的舊品＋'+pair.cost+'銀兩。此頁只作比較，不會扣除任何物品。'
  ].join('\n'),[{label:'查看另一版本',item:other,click:()=>itemDetail(other,back)},{label:'返回',click:back}],'bagTab')
}
function itemDetail(id, back = lootLedger, {recipeMaterialName = null, fromResult = false, gearPage = 0, gearQuery = ""} = {}) {
  const names = {...growth.dropNames, ...fusionItems}
  const gear = growth.equipment[id]
  const name = names[id] ?? gear?.name ?? recipeMaterialName ?? id
  const owned = gear ? ownedEquipmentCount(id) : fusionItemCount(profile, id)
  const spare = gear ? spareGear(profile, id) : owned
  const lines = ['持有 ' + owned + ' 個' + (gear && spare < owned ? '（' + (owned - spare) + ' 個裝備緊）' : '')]
  if (gear) {
    lines.push(gearSlots[gear.slot] + ' · 需要 Lv. ' + gear.level + (gear.heroJob ? (hwarangGearIds.has(id) ? ' · 一轉獵人專用' : gear.heroJob === 'starter' ? ' · 未轉職主角專用' : gear.heroJob === 'divineArcher' ? ' · 神弓專用' : ' · 獵人／神弓可用') : gear.weaponType ? ' · 限' + gear.weaponType : ''))
    const inactiveTroops = Object.keys(profile.troopGear).filter(unitId => profile.troopGear[unitId]?.[gear.slot] === id && !equipmentApplies(profile,gear,id,unitId)).length
    const heroItem = heroGear.find(item => item.id === id)
    const inactiveHero = heroItem && profile.equippedGear?.[heroItem.slot] === id && !equipmentApplies(profile,heroItem,id)
    const inactive = inactiveTroops + Number(!!inactiveHero)
    if (inactive) lines.push('未生效 '+inactive+' 件 · 仍在裝備欄，可卸下；符合使用條件後才會生效。')
    const summary = gear.summary ?? Object.entries(gear.stats).filter(([stat]) => attributeNames[stat])
      .map(([stat, value]) => attributeNames[stat] + (value > 0 ? ' +' : ' ') + value).join(' · ')
    if (summary) lines.push(summary)
  }
  if(id==='8777'&&banditCharmUnlocked())lines.push('原作：使用後有效三日，戰鬥多一隊。本站先於新手軍營北郊實作：首波另有三名山賊，不影響其他地圖。')
  if (id === jigukRingId) lines.push('持國及覺醒持國可用 · 不可出售',
    '萬里商途獎勵：出戰 Lv.210 或以上嘅持國，並勝出第 3 階或以上嘅自由巡獵。每個存檔限領一次。')
  if (id === damunRingId) lines.push('多聞及覺醒多聞可用 · 不可出售', damunRingRewardText)
  if (id === jungjangRingId) lines.push('增長及覺醒增長可用 · 不可出售', jungjangRingRewardText)
  if (id === soulGlovesId) lines.push('萬里商途進貨：完成「斷纜嘅運鹽船」後，可向元泰以 850 銀兩買入。')
  if (id === evilSpiritBeltId) lines.push('萬里商途進貨：完成「漢拏山辨石路」後，可向元泰以 2300 銀兩買入。')
  if (id === evilSpiritBootsId) lines.push('萬里商途進貨：完成「稜線重掛引路旗」後，可向元泰以 2100 銀兩買入。')
  if (id === seaKingHelmId) lines.push('萬里商途進貨：完成「大觀嶺失蹤嘅商隊」後，可向元泰以 1800 銀兩買入。')
  if (id === seaKingArmorId) lines.push('萬里商途進貨：完成「追查假航燈嘅貨單」後，可向元泰以 2400 銀兩買入。')
  if (id === gwangmokRingId) lines.push('廣目及覺醒廣目可用 · 不可出售', gwangmokRingRewardText)
  if (Object.hasOwn(creekNativeWeapons,id)) lines.push(
    (creekNativeWeapons[id][0] === 'magic' ? '法術' : '物理') + '普攻，冇附加技能。')
  if (id === goldenHuntingSlingId) lines.push('指定投石索系傭兵可用；物理普攻，冇附加技能。',
    '須彌山 · 冷酷的窮奇掉落，商店冇得買。')
  if (id === flyingSnowRodId) lines.push('指定棒系傭兵可用；物理普攻，冇附加技能。',
    '噩夢之房 · 太初之混沌掉落，商店冇得買。')
  if (id === altarGunId || id === altarSpearId) lines.push('Lv.61 原作指定傭兵可用 · 物理普攻；未加武器技能。',
    '噩夢祭壇 · '+(id === altarGunId ? '太初窮奇' : '太初檮杌')+'掉落，商店冇得買。')
  if (id === '6131') lines.push('原作武器技能：降低物理抗性。此版尚未實裝；普通砲擊不會降低抗性。')
  if (Object.hasOwn(nativeEarlySupportBasics,id)) lines.push('Lv.'+growth.equipment[id].level+' · '+(nativeEarlySupportBasics[id][0] === 'magic' ? '法術' : '物理')+'普攻；不新增主動武器技能。')
  if (Object.hasOwn(advancedNativeWeaponBasics,id)) lines.push('Lv.'+growth.equipment[id].level+' · '+(advancedNativeWeaponBasics[id][0] === 'magic' ? '法術' : '物理')+'普攻；未改動武器技能。')
  if (Object.hasOwn(blackLotusBasics,id)) lines.push('Lv.200 · '+(blackLotusBasics[id][0] === 'magic' ? '法術' : '物理')+'普攻；未改動武器技能。')
  if (Object.hasOwn(nativeSupportWeaponBasics,id)) lines.push((nativeSupportWeaponBasics[id] === 'magic' ? '法術' : '物理') + '普攻；唔會新增技能。')
  if (id === oldStoneRodId) lines.push('棒系傭兵可裝備 · 女鬼掉落，商店冇得買。')
  if (Object.hasOwn(abyssKingRings,id)) lines.push('Lv.'+gear.level+' 傭兵可戴 · 未足等級嘅已戴戒指會保留，但暫時唔加屬性。',
    '被蠶食的噩夢 · '+abyssKingRings[id][2]+'原作掉落 0.001%；現時商店冇得買，未開製造。')
  if (id === whiteTigerRingId) lines.push('Lv.215 傭兵可戴 · 力量 +125 · 體質 +25 · 智力 +25。',
    '被蠶食的桂林內城 · 猛虎原作掉落 0.001%，商店冇得買；未足 Lv.215 嘅已戴戒環唔加屬性。')
  if (id === azureDragonRingId) lines.push(
    '215 級傭兵可佩戴。力量 +25、體質 +50、智力 +80。低於等級要求時，戒指仍保留於裝備欄，但不提供屬性。',
    '來源：被蠶食的野獸林幕舍 · 被蠶食的美室(雷)。單次掉落率為 0.001%，不設保底，商人不出售。巡獵入口要求主角達到 251 級。')
  if (id === vermilionBirdRingId) lines.push(
    '等級達到 220 的傭兵方可佩戴。低於等級要求時，戒指會保留在裝備欄，但不提供屬性加成。',
    '被蠶食的毒蛇之巢 · 被蠶食的本願寺(火)單次掉落率為 0.001%。此道具無保底，不由商人出售。巡獵入口要求主角達到 251 級。')
  if (id === blackTortoiseRingId) lines.push(
    'Lv.220 傭兵可戴；未足等級嘅已戴戒環會保留，但唔加屬性。',
    '被蠶食的冰宮內城 · 被蠶食的劉邦(水)原作掉落 0.001%，冇保底，商店冇得買。巡獵入口需主角 Lv.251。')
  if (id === diamondRingId) lines.push('主角同傭兵共用背包。主角體力 +5、攻速 +2.4%、基礎攻擊 +0.4（結算取整）；獵人／神弓陷阱同連射冷卻縮短 2.8%。呢啲係本作換算，轉職試煉唔計。')
  if (id === diamondRingId) lines.push('原作巡獵掉落：大觀嶺溪谷嘅紫紋蛇神 · 商店冇得買。未足 Lv.90 時，已戴嘅指環會保留，但唔加屬性。')
  if (id === darkCrystalRingId) lines.push('原作饕餮掉落 · 大屯山藏身處。Lv.150 主角同傭兵可用，共用背包件數。',
    '本作主角換算：普攻 +6；獵人／神弓嘅陷阱同連射冷卻縮短 6%。轉職試煉唔計。')
  if (id === cowhideArmorId) lines.push('原作鐵鎚山賊掉落 · Lv.3 主角同傭兵可用，共用背包件數。',
    '本作主角換算：防禦 +5 約減少 9% 受傷；轉職試煉唔計。')
  if (hwarangGearIds.has(id)) {
    const {strength=0,dexterity,vitality,armor,physical,magic}=gear.stats
    lines.push('句芒的邪念掉落 · 桂林內城 · 冇商店貨／未實裝套裝效果。',
      '本作戰鬥換算：' + (strength ? '普攻 +' + strength * .2 + ' · ' : '') +
      '攻速 +' + (dexterity * .4) + '% · 體力 +' + vitality +
      ' · 防禦減傷 ' + Math.round((1 - 100 / (100 + armor * .25)) * 100) + '% · 物抗 +' + physical + '／法抗 +' + magic)
    if (hwarangGear.every(item => profile.equippedGear[item.slot] === item.id && heroGearFits(profile,item)))
      lines.push('兩件同穿效果（數值相加，唔係套裝獎勵）：普攻 +6、攻速 +68%、體力 +60、防禦減傷約 38%、物抗 +60／法抗 +50。')
  }
  if (id === iltahongMirrorId || id === oldIltahongMirrorId) lines.push(
    '本作元泰整修（第 14 關後）：一件未裝備嘅舊鏡臺 + 450 銀兩，固定換一件新鏡臺，唔會整爛。原作係隨機加工。')
  if (id === oldIltahongMirrorId) lines.push('Lv.67 指定鏡系傭兵可用；普通攻擊屬法術，冇附加技能。',
    '鬼曲城三樓原作掉落，商店冇得買。已裝備嘅舊鏡臺唔會用咗去整修。')
  if (id === iltahongMirrorId) lines.push('Lv.70 指定鏡系傭兵可用。普通攻擊屬法術，武器冇附加技能。')
  if (id === amaterasuGlovesId) lines.push('原作巡獵掉落 · 商店冇得買。偏重體力、智力同法抗，冇額外套裝獎勵。',
    '未足 Lv.225 時，舊存檔已戴嘅手套會保留，但唔加屬性。')
  if (id === emperorGlovesId) lines.push('原作巡獵掉落：鬼曲城藏身處嘅狂雷的天草四郎 · 商店冇得買。',
    '未足 Lv.225 時，舊存檔已戴嘅手套會保留，但唔加屬性。')
  if (id === heavenlyBeadsId) lines.push('原作佛珠系指定傭兵可用，普攻屬法術傷害；武器冇附加技能。',
    '鬼曲城藏身處嘅狂雷的天草四郎掉落，商店冇得買。未足 Lv.79 會保留已裝備嘅佛珠，但唔加屬性。')
  if (id === '5855') lines.push('原作掉落名稱：雷晶石；同合成畫面嘅「雷精石」係同一件。')
  if (id === greatPowerBowId) lines.push('原作弓系指定傭兵可用，普通箭屬打擊傷害；武器冇附加技能。',
    '須彌山嘅大神金剛掉落，商店冇得買。主角版未實裝。未足 Lv.70 會保留已裝備嘅弓，但唔加屬性。')
  if (id === princessMirrorId || id === oldPrincessMirrorId) lines.push(
    '元泰修整（本作改編）：一件未裝備的舊善化公主之鏡 + 120 銀兩，固定修成普通版本，不會損壞。原作機率與高級成品未實裝。')
  if (id === princessMirrorId) lines.push('原作 Lv.43 鏡系武器 · 只有法術普攻，不新增主動武器技能或怪物掉落。')
  if (id === oldPrincessMirrorId) lines.push('指定鏡系傭兵可用；普攻屬法術傷害，冇附加技能。',
    '大觀嶺民俗村嘅瘟神掉落，商店冇得買。未足 Lv.40 嘅已裝備鏡會保留，但唔加屬性。')
  if (id === greatMoonAxeId) lines.push('指定斧系傭兵可用；普攻屬打擊傷害，冇附加技能。',
    '噩夢之痕二樓嘅炎鬼掉落，商店冇得買。主角及未開放傭兵版本未實裝。未足 Lv.61 會保留已裝備嘅斧，但唔加屬性。')
  if (!gear && ['6919','6920','6921','6922'].includes(id)) lines.push('原作掉落，現可收藏；鑲嵌未實裝。')
  const nativeRingBook = Object.hasOwn(nativeHeavenlyRingBooks,id)
  const rewardRingBook=!recipeMaterialName&&Object.keys(nativeHeavenlyRingBooks).find(bookId=>nativeHeavenlyRingBooks[bookId].reward===id)
  if (nativeRingBook) lines.push('原作掉落；可查原作配方同材料差額。本作未開放製造。')
  if (id === oldCatDollId) lines.push('鐵鉤海賊掉落 · 商店冇得買。原作娃娃武器技能未實裝；本版只加主角基本攻擊。')
  if (id === evilSpiritArmorId) lines.push('本作元泰進貨：完成第 18 關後，3100 銀兩。偏重打擊防禦，冇加法抗。',
    '同類抗性仍受本作 65% 上限，冇額外套裝獎勵；未足 Lv.160 嘅已裝備盔甲會保留，但唔加屬性。')
  if (id === evilSpiritMaskId) lines.push('萬里商途進貨：完成第 16 關後可向元泰以 2550 銀兩買入。未足 Lv.160 時，舊存檔已戴嘅面具會保留，但唔加屬性。')
  if (id === phoenixHelmId) lines.push('原作 Lv.160 傭兵頭盔 · 體質 +60、智力 +20、防禦 +130、物理抗性 +30 · 大屯山藏身處嘅饕餮掉落。未足 Lv.160 時，已穿嘅頭盔會保留，但唔加屬性。')
  if (id === oldHempBracerId) lines.push('Lv.40 指定手鐲系傭兵可用，包括楠洞人。裝喺武器欄，物理普攻，冇附加技能。')
  if (id === oldBaekjeBraceletId) lines.push('Lv.76 原作手鐲系武器，物理普攻，冇附加技能 · 幽靈海底王掉落，商店冇得買。')
  if (id === oldPunishmentAxeId) lines.push('原作斧系指定傭兵可裝備 · 變質的馬賊頭目掉落，商店冇得買。')
  if (Object.hasOwn(ridgeDropSale, id)) lines.push('巡獵收購品 · 每個賣 ' + itemPrice(id) + ' 銀兩')
  const uses = itemUses(id)
  if (uses.length) lines.push('', '用途：', ...uses.slice(0, 6), ...(uses.length > 6 ? ['…等 ' + uses.length + ' 項'] : []))
  const sources = itemSources(id)
  if (sources.length) lines.push('', '掉落：' + sources.slice(0, 5).map(source => source.name).join('、'))
  if (fromResult) {
    panel(name, lines.join('\n'), [{label:'返回結算', click:back}])
    return
  }
  const choices = []
  let targetSearch = null
  if (id === azureDragonRingId && sources.some(source => source.code === 'P100')) choices.push({label:'查看美室掉落 · 野獸林幕舍',monster:'P100',
    detail:'查看單次掉落率與巡獵入口',click:() => bestiaryMonster('P100','',() => itemDetail(id,back,{recipeMaterialName}))})
  if (id === vermilionBirdRingId && sources.some(source => source.code === 'P97')) choices.push({label:'查看本願寺掉落 · 毒蛇之巢',monster:'P97',
    detail:'查看單次掉落率與巡獵入口',click:() => bestiaryMonster('P97','',() => itemDetail(id,back,{recipeMaterialName}))})
  if (id === blackTortoiseRingId && sources.some(source => source.code === 'P98')) choices.push({label:'查看劉邦掉落 · 冰宮內城',monster:'P98',
    detail:'原作掉落機率同巡獵資料',click:() => bestiaryMonster('P98','',() => itemDetail(id,back,{recipeMaterialName}))})
  if(rewardRingBook)choices.push({label:'比較製造版及不可交易版',item:id,click:()=>nativeHeavenlyRingCompare(rewardRingBook,()=>itemDetail(id,back,{gearPage,gearQuery}),true)})
  if (nativeRingBook && !recipeMaterialName) choices.push({label:'查看原作配方同材料',item:id,
    click:() => nativeHeavenlyRingRecipe(id,() => itemDetail(id,back))})
  if (!recipeMaterialName) {
    for (const recipe of nativeArmorRecipeIndex) {
      const row=recipe.materials.find(([material])=>material===id);
      if(row)choices.push({label:'原作用途 · '+recipe.name,item:recipe.id,
        detail:'需要 '+row[2]+' 個 · 只供查閱，不會消耗物品',
        click:()=>recipe.open(()=>itemDetail(id,back,{gearPage,gearQuery}))});
    }
  }
  if (!recipeMaterialName && !nativeRingBook) {
    for (const [bookId,recipe] of Object.entries(nativeHeavenlyRingBooks)) {
      const material = nativeHeavenlyRingMaterials(bookId).find(row => row.id === id)
      if (!material) continue
      choices.push({label:'原作配方 · ' + recipe.name,item:bookId,detail:'需要 ' + material.need + ' 個',
        click:() => nativeHeavenlyRingRecipe(bookId,() => itemDetail(id,back))})
    }
  }
  if (recipeMaterialName && !sources.length) lines.push('暫未確認呢件材料喺本作嘅掉落來源。')
  const nativeMirrorPair=!recipeMaterialName&&nativeMirrorPairs.find(pair=>pair.ids.includes(id))
  if(nativeMirrorPair)choices.push({label:'比較修整前後數值',item:id,detail:'查閱原作基礎傷害與等級要求，不會進行修整',click:()=>nativeMirrorCompare(nativeMirrorPair,id,()=>itemDetail(id,back,{gearPage,gearQuery}))})
  if (id === princessMirrorId || id === oldPrincessMirrorId) {
    const blocked = princessMirrorStatus()
    choices.push({label:'修整成善化公主之鏡',item:princessMirrorId,
      detail:blocked || '1 件未裝備舊鏡 + 120 銀兩 · 普攻傷害平均 +2.5',
      disabled:Boolean(blocked),click:() => { if (restorePrincessMirror()) itemDetail(princessMirrorId, back) }})
  }
  if (id === iltahongMirrorId || id === oldIltahongMirrorId) {
    const blocked = iltahongMirrorStatus()
    choices.push({label:'整修成一朵紅之鏡臺',item:iltahongMirrorId,
      detail:blocked || '消耗 1 件未裝備舊鏡臺 + 450 銀兩 · 武器攻擊 +2',
      disabled:Boolean(blocked),click:() => { if (restoreIltahongMirror()) itemDetail(iltahongMirrorId, back) }})
  }
  if (id === evilSpiritArmorId) {
    const inStock = () => profile.claimed[3] && profile.coast.step >= evilSpiritArmorGateStep
    choices.push({label:'買入惡靈盔甲',item:id,
      detail:inStock() ? evilSpiritArmorCost + ' 銀兩 · 放入背包' : '完成第 18 關後進貨',
      disabled:!inStock() || profile.silver < evilSpiritArmorCost,
      click:() => {
        if (!inStock() || profile.silver < evilSpiritArmorCost) return
        profile.silver -= evilSpiritArmorCost
        profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
        save(); itemDetail(id, back)
      }})
  }
  if (id === evilSpiritMaskId) {
    const inStock = () => profile.claimed[3] && profile.coast.step >= evilSpiritMaskGateStep
    choices.push({label:'買入惡靈面具',item:id,
      detail:inStock() ? evilSpiritMaskCost + ' 銀兩 · 放入背包' : '完成第 16 關後進貨',
      disabled:!inStock() || profile.silver < evilSpiritMaskCost,
      click:() => {
        if (!inStock() || profile.silver < evilSpiritMaskCost) return
        profile.silver -= evilSpiritMaskCost
        profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
        save(); itemDetail(id, back)
      }})
  }
  if (id === emperorGlovesId && !recipeMaterialName) choices.push({label:'查看黃帝的手套原作配方',
    detail:'核對五項原作材料與持有量 · 不影響掉落',click:()=>nativeEmperorGlovesRecipe(()=>itemDetail(id,back,{gearPage,gearQuery}))});
  if (id === soulGlovesId && !recipeMaterialName) choices.push({label:'查看魂之手套原作配方',
    detail:'核對原作四項材料與持有量 · 只供查閱',click:()=>nativeSoulGlovesRecipe(()=>itemDetail(id,back,{gearPage,gearQuery}))});
  if (id === soulGlovesId) choices.push({label:'買入魂之手套',item:id,
    detail:profile.claimed[3] && profile.coast.step >= soulGlovesGateStep ? soulGlovesCost + ' 銀兩 · 放入背包' : '完成第 5 關「斷纜嘅運鹽船」後進貨',
    disabled:!profile.claimed[3] || profile.coast.step < soulGlovesGateStep || profile.silver < soulGlovesCost,
    click:() => {
      if (!profile.claimed[3] || profile.coast.step < soulGlovesGateStep || profile.silver < soulGlovesCost) return
      profile.silver -= soulGlovesCost
      profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
      save(); itemDetail(id)
    }})
  if (id === evilSpiritBeltId) choices.push({label:'買入惡靈腰帶',item:id,
    detail:profile.claimed[3] && profile.coast.step >= evilSpiritBeltGateStep ? evilSpiritBeltCost + ' 銀兩 · 放入背包' : '完成第 14 關「漢拏山辨石路」後進貨',
    disabled:!profile.claimed[3] || profile.coast.step < evilSpiritBeltGateStep || profile.silver < evilSpiritBeltCost,
    click:() => {
      if (!profile.claimed[3] || profile.coast.step < evilSpiritBeltGateStep || profile.silver < evilSpiritBeltCost) return
      profile.silver -= evilSpiritBeltCost
      profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
      save(); itemDetail(id, back)
    }})
  if (id === evilSpiritBootsId) choices.push({label:'買入惡靈靴',item:id,
    detail:profile.claimed[3] && profile.coast.step >= evilSpiritBootsGateStep ? evilSpiritBootsCost + ' 銀兩 · 放入背包' : '完成第 12 關「稜線重掛引路旗」後進貨',
    disabled:!profile.claimed[3] || profile.coast.step < evilSpiritBootsGateStep || profile.silver < evilSpiritBootsCost,
    click:() => {
      if (!profile.claimed[3] || profile.coast.step < evilSpiritBootsGateStep || profile.silver < evilSpiritBootsCost) return
      profile.silver -= evilSpiritBootsCost
      profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
      save(); itemDetail(id, back)
    }})
  if (!recipeMaterialName && (id===evilSpiritMaskId || id===evilSpiritArmorId || id===evilSpiritBeltId || id===evilSpiritBootsId || id===phoenixHelmId || id===amaterasuGlovesId || id===diamondRingId || id===heavenlyBeadsId || id===cowhideArmorId || id==='639' || id===greatPowerBowId || id===greatMoonAxeId || id===altarGunId || id===altarSpearId || id===oldPunishmentAxeId || id===goldenHuntingSlingId)){
    const recipe=nativeArmorRecipeIndex.find(entry=>entry.id===id);
    choices.push({label:'查看'+recipe.name+'原作配方',detail:'核對材料編號、持有量及需求數量 · 只供查閱',
     click:()=>recipe.open(()=>itemDetail(id,back,{gearPage,gearQuery}))});
  }
  if (id === seaKingHelmId && !recipeMaterialName) choices.push({label:'查看海王頭盔原作配方',
    detail:'核對同名銅料編號、持有量同欠缺數量 · 只供查閱',click:()=>nativeSeaKingHelmRecipe(()=>itemDetail(id,back,{gearPage,gearQuery}))});
  if (id === seaKingHelmId) choices.push({label:'買入海王頭盔',item:id,
    detail:profile.claimed[3] && profile.coast.step >= seaKingHelmGateStep ? seaKingHelmCost + ' 銀兩 · 放入背包' : '完成第 10 關「大觀嶺失蹤嘅商隊」後進貨',
    disabled:!profile.claimed[3] || profile.coast.step < seaKingHelmGateStep || profile.silver < seaKingHelmCost,
    click:() => {
      if (!profile.claimed[3] || profile.coast.step < seaKingHelmGateStep || profile.silver < seaKingHelmCost) return
      profile.silver -= seaKingHelmCost
      profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
      save(); itemDetail(id, back)
    }})
  if (id === seaKingArmorId && !recipeMaterialName) choices.push({label:'查看海王盔甲原作配方',
    detail:'核對五項原作材料、冶具及持有量 · 只供查閱',click:()=>nativeSeaKingArmorRecipe(()=>itemDetail(id,back,{gearPage,gearQuery}))});
  if (id === seaKingArmorId) choices.push({label:'買入海王盔甲',item:id,
    detail:profile.claimed[3] && profile.coast.step >= seaKingArmorGateStep ? seaKingArmorCost + ' 銀兩 · 放入背包' : '完成第 9 關「追查假航燈嘅貨單」後進貨',
    disabled:!profile.claimed[3] || profile.coast.step < seaKingArmorGateStep || profile.silver < seaKingArmorCost,
    click:() => {
      if (!profile.claimed[3] || profile.coast.step < seaKingArmorGateStep || profile.silver < seaKingArmorCost) return
      profile.silver -= seaKingArmorCost
      profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
      save(); itemDetail(id, back)
    }})
  if ((gear?.heroJob || sharedHeroGearIds.has(id)) && owned > 0) {
    const current = heroGear.find(item => item.id === profile.equippedGear[gear.slot])
    const renderedSlot = profile.equippedGear[gear.slot]
    const equipped = current?.id === id
    choices.push({label: equipped ? '卸下' + gear.name : '裝備畀主角', disabled: !equipped && (!heroGearFits(profile, gear) || spare <= 0),
      detail: equipped ? '' : [current ? '換走 ' + current.name : '空位', heroEquipmentComparison(gear, equipmentApplies(profile,current,current?.id) ? current : undefined)].join(' · '),
      click: () => {
        if (profile.equippedGear[gear.slot] !== renderedSlot ||
            !equipped && (!heroGearFits(profile,gear) || spareGear(profile,id) <= 0)) return
        if (equipItem(profile,id)) { save();itemDetail(id,back,{recipeMaterialName,fromResult,gearQuery,gearPage}) }
      }})
  }
  if (gear && !gear.heroJob && owned > 0) {
    const squadFirst = [...new Set([...profile.squad, ...Object.keys(profile.roster)])]
      .filter(unit => Object.hasOwn(profile.roster,unit) && Object.hasOwn(growth.units,unit))
    // Show every wearer before any potential replacement target, even if none remain spare.
    // Listing an unequip must not depend on the equip level or current weapon classification.
    const wearing = squadFirst.filter(unit => profile.troopGear[unit]?.[gear.slot] === id)
    for (const unit of wearing) choices.push({
      label: '從' + growth.units[unit].name + '卸下', unit, detail:'已裝備 · 卸下後可重新分配',
      click: () => {
        if (profile.troopGear[unit]?.[gear.slot] === id && equipItem(profile,id,unit)) { save();itemDetail(id,back) }
      }})
    const compatible = spare > 0 ? squadFirst.filter(unit => !wearing.includes(unit) && gearFits(unit,gear)) : []
    const ready = compatible.filter(unit => unitLevel(profile,unit) >= gear.level)
    const locked = compatible.filter(unit => unitLevel(profile,unit) < gear.level)
    const eligible = [...ready, ...locked]
    const normalise = value => value.normalize('NFKC').toLocaleLowerCase('zh-HK')
    const query = (typeof gearQuery === 'string' ? gearQuery : '').trim().slice(0,48)
    const terms = normalise(query).split(/\s+/).filter(Boolean)
    const fits = terms.length ? eligible.filter(unit => {
      const target = normalise(growth.units[unit].name + ' ' + unit)
      return terms.every(term => target.includes(term))
    }) : eligible
    if (eligible.length > 8 || query) targetSearch = {query, count:fits.length, total:eligible.length,
      apply: next => itemDetail(id,back,{recipeMaterialName,fromResult,gearQuery:next})}
    const size = 8, lastPage = Math.max(0,Math.ceil(fits.length/size)-1)
    const page = Number.isSafeInteger(gearPage) ? Math.max(0,Math.min(gearPage,lastPage)) : 0
    const browse = next => itemDetail(id,back,{recipeMaterialName,fromResult,gearPage:next,gearQuery:query})
    for (const unit of fits.slice(page*size,(page+1)*size)) {
      const level = unitLevel(profile,unit)
      if (level < gear.level) {
        choices.push({label:growth.units[unit].name + ' · 尚未達標',unit,cardGroup:'gear-target',
          detail:'目前 Lv. ' + level + ' · 需要 Lv. ' + gear.level + '（尚差 ' + (gear.level - level) + ' 級）',disabled:true,click:() => {}})
        continue
      }
      const previous = profile.troopGear[unit]?.[gear.slot]
      const current = growth.equipment[previous]
      choices.push({label:'裝備至' + growth.units[unit].name, unit, cardGroup:'gear-target',
        detail:[current ? '替換' + current.name : '空位',troopEquipmentComparison(gear,equipmentApplies(profile,current,previous,unit) ? current : undefined,unit)].join(' · '),
        click: () => {
          // A retired comparison may not silently replace equipment added after it was opened.
          if (profile.troopGear[unit]?.[gear.slot] !== previous) { browse(page); return }
          if (spareGear(profile,id) > 0 && previous !== id &&
              equipItem(profile,id,unit)) { save();browse(page) }
        }})
    }
    if (lastPage > 0) {
      if (page>0) choices.push({label:'上一頁傭兵',detail:(page+1)+' / '+(lastPage+1),click:()=>browse(page-1)})
      if (page<lastPage) choices.push({label:'下一頁傭兵',detail:(page+1)+' / '+(lastPage+1),click:()=>browse(page+1)})
    }
    if (spare > 0 && !fits.length && (!wearing.length || query))
      choices.push({label:query ? '找不到符合搜尋的傭兵' : '沒有符合條件的傭兵',
        detail:query ? '可清除搜尋，查看其他相容的傭兵' : '已招募的傭兵中沒有相容的裝備對象',disabled:true,click:() => {}})
  }
  if (sources.length) {
    const quest = {id: 'item-' + id, title: name, monsters: sources.map(source => ({...source, quantity: 1}))}
    choices.push({label: '去打' + name, detail: '列出有呢啲怪嘅地圖', click: () => expeditionDesk(quest)})
  }
  if (id==='11476') {
    lines.push('原作傳送目標是千年湖入口的妙賢。此為教學存錄，不可交易；傳送與消耗功能尚未開放。')
    choices.push({label:'查看千年湖入口指引',detail:'原作目的地與步行入口 · 不會消耗此符',click:()=>thousandLakeFieldNotes(()=>itemDetail(id,back,{recipeMaterialName,fromResult,gearQuery,gearPage}),'lake')})
  }
  else if (Object.hasOwn(guildLessonItemNames,id) && !(id==='8777'&&banditCharmUnlocked())) lines.push('原作任務獎勵・不可交易。此版先保留實物記錄，不開放裝備或兌換。')
  if (!Object.hasOwn(guildLessonItemNames,id) && !recipeMaterialName && spare > 0 && (!gear?.heroJob || id === oldCatDollId || hwarangGearIds.has(id)) && !gear?.nonTrade) {
    const price = itemPrice(id)
    const sell = amount => {
      // Recheck at click time: a sold copy must never be one already equipped.
      if (!Number.isInteger(amount) || amount <= 0 ||
          amount > (gear ? spareGear(profile, id) : fusionItemCount(profile, id))) return
      const fromLoot = Math.min(amount, profile.loot[id] ?? 0)
      if (fromLoot) {
        profile.loot[id] -= fromLoot
        if (!profile.loot[id]) delete profile.loot[id]
      }
      if (amount > fromLoot) {
        const stock = gear ? profile.gearInventory : profile.items
        stock[id] -= amount - fromLoot
        if (!stock[id]) delete stock[id]
      }
      profile.silver += price * amount
      save()
      const left = gear ? ownedEquipmentCount(id) : fusionItemCount(profile, id)
      left > 0 ? itemDetail(id, back) : back()
    }
    choices.push({label: '賣 1 個', detail: '+' + price + ' 銀兩' + (uses.length ? ' · 留意：合成要用' : ''), click: () => sell(1)})
    if (spare > 1) choices.push({label: '賣晒（' + spare + ' 個）', detail: '+' + price * spare + ' 銀兩', click: () => {
      const owner = profile;
      const openItem = () => itemDetail(id,back,{recipeMaterialName,fromResult,gearQuery,gearPage});
      const currentSpare = () => gear ? spareGear(profile,id) : fusionItemCount(profile,id);
      if (currentSpare() !== spare) { openItem(); return; }
      panel('確認批量出售',name + ' × ' + spare + ' · 可得 ' + price * spare + ' 銀兩。' +
        (uses.length ? '\n此物品亦可用於合成。' : '') + (gear ? '\n已裝備的數量不會出售。' : ''),
        [{label:'先不出售',click:openItem},
          {label:'確認出售 ' + spare + ' 個',click:() => {
            if (profile !== owner) return;
            if (currentSpare() !== spare) { openItem(); return; }
            sell(spare);
          }}],'bagTab');
    }})
  }
  if ([damunRingId,jungjangRingId,gwangmokRingId].includes(id) && owned === 0) choices.push({label:'去雲師・每日神獸訓練',click:divineDesk})
  choices.push({label: '返回背包', click: back})
  panel(name, lines.join('\n'), choices, 'bagTab')
  if (targetSearch) gearTargetSearchControl(targetSearch)
  const icon = itemIcon(id)
  icon.className = 'item-hero'
  get('panelText').prepend(icon)
}

// 敬辰傳送：原作新手軍營捷徑嘅四個城市，各有自己國家嘅訓練所
const cityHalls = {
  0: {name: '漢陽', nation: 1, extra: true},
  1: {name: '江戶', nation: 10},
  2: {name: '大加吶堡(台北)', nation: 1000},
  3: {name: '南京', nation: 100}
}
let currentHall = 0
function trainingHall(city = currentHall) {
  currentHall = city
  bgm(['chosun', 'japan', 'taiwan', 'china'][city] ?? 'camp')
  const hall = cityHalls[city]
  mode = 'roster'
  get('routeName').textContent = hall.name + ' · ' + troopNations[hall.nation] + '訓練所'
  const choices = [{label: '招募' + troopNations[hall.nation] + '傭兵', click: () => recruitHall('soldier', hall.nation)}]
  if (hall.extra) choices.push(
    {label: '招募怪物', detail: '戰鬥同合成材料', click: () => recruitHall('monster')},
    {label: '怪物收服委託', detail: '用封印書招募新戰友', click: sealHall},
    {label: '練習場 · 輸出測試', detail: '地面／對空 · 30 秒傷害報告', click: practiceDesk},
    {label: '合成怪物', click: fusionHall},
    {label: '神獸同四天王', detail:'各方神獸配麒麟，可合成火／水／雷／風四天王', click: () => recipeDesk('celestial')},
    {label: '天王裝備 · 持國之戒', item:jigukRingId, detail:'自由巡獵獎勵 · 持國或覺醒持國 Lv.210', click: () => jigukRingDesk()},
    {label: '天王裝備 · 多聞之戒', item:damunRingId, detail:'雲師覆命獎勵 · 多聞或覺醒多聞 Lv.210', click: () => itemDetail(damunRingId)},
    {label: '天王裝備 · 增長之戒', item:jungjangRingId, detail:'狂魔紅雀覆命獎勵 · 增長或覺醒增長 Lv.210', click: () => itemDetail(jungjangRingId)},
    {label: '天王裝備 · 廣目之戒', item:gwangmokRingId, detail:'狂魔邪武覆命獎勵 · 廣目或覺醒廣目 Lv.210', click: () => itemDetail(gwangmokRingId)},
    {label: '印度轉職', click: () => recipeDesk('india')},
    {label: '傳說將帥', click: () => recipeDesk('legend')})
  choices.push({label: '傭兵陣容同轉職', click: barracks}, {label: '傳送返新手村', click: enterTown})
  panel(hall.name + ' · ' + troopNations[hall.nation] + '訓練所', '銀兩 ' + profile.silver + ' · 出戰 ' +
    profile.squad.length + '/' + squadLimitFor(profile), choices, 'squadTab')
}

function hunterEligible() {
  return grade(growth.experience, profile.heroExperience) >= 150
}

function divineArcherEligible() {
  return profile.heroJob === 'hunter' && grade(growth.experience, profile.heroExperience) >= divineArcherLevel &&
    profile.creditPoints >= divineArcherCredit
}

function startDivineArcherTrial() {
  if (!divineArcherEligible() || profile.divineArcherTrialPassed) return
  freeField = null
  stageIndex = 0
  start(false, null, true)
}

function divineArcherPromotionDesk() {
  mode = 'journey'
  const back = {label: '返回轉職', click: heroPromotionDesk}
  if (!divineArcherEligible()) {
    panel('曹鐵西 · 神弓二轉', '需要一轉獵人、主角 Lv. 250 同 800 萬信用經驗。\n目前 Lv. ' +
      grade(growth.experience, profile.heroExperience) + ' · 信用經驗 ' + profile.creditPoints.toLocaleString('zh-HK'), [back], 'storyTab')
    return
  }
  panel('曹鐵西 · 神弓二轉', profile.divineArcherTrialPassed
    ? '試煉已通過。二轉保留等級、裝備同傭兵；獲得神弓之弓，但唔會自動換裝。'
    : '試煉借用神弓技能同專武，打倒 16 隻敵人同狂虎。可以帶原有隊伍，唔消耗道具，冇一般戰利品。', [
      profile.divineArcherTrialPassed ? {label: '確認二轉做神弓', click: () => {
        if (!divineArcherEligible() || !profile.divineArcherTrialPassed) return
        profile.heroJob = 'divineArcher'
        for (const slot of ['head','body']) if (hwarangGearIds.has(profile.equippedGear[slot])) delete profile.equippedGear[slot]
        loadHeroPortraits()
        profile.gearInventory[divineBowId] = Math.max(profile.gearInventory[divineBowId] ?? 0, 1)
        save()
        heroPromotionDesk()
      }} : {label: '開始神弓試煉', click: startDivineArcherTrial},
      back
    ], 'storyTab')
}

function divineTraitText(key, rank) {
  const {a,b} = divineTraits[key]
  const v = a[rank - 1] ?? 0
  const w = b?.[rank - 1] ?? 0
  if (key === 'diffusion') return '設伏傷害 +' + v + '% · 持續 +' + w + ' 秒'
  if (key === 'impact') return '首領暈眩機率 +' + v + ' 百分點 · 持續 +' + w + ' 秒'
  if (key === 'explosion') return '連射打中正受設伏灼燒嘅敵人：傷害 +' + v + '%'
  return '連射命中後：打擊及法術抗性 −' + v + ' 點 · 2 秒（首領減半）'
}

function divineTraitDesk(confirmReset = false) {
  if (profile.heroJob !== 'divineArcher') return heroPromotionDesk()
  mode = 'journey'
  const max = divineTraitLimit(profile.heroJob, profile.heroExperience)
  const spent = divineTraitSpent(profile.heroTraits)
  if (confirmReset === true) {
    panel('重置神弓特性？', '還返 ' + spent + ' 點。唔會改動等級、武器或傭兵。', [
      {label: '確認重置', click: () => { profile.heroTraits = {}; save(); divineTraitDesk() }},
      {label: '取消', click: () => divineTraitDesk()}
    ], 'storyTab')
    return
  }
  const rows = Object.entries(divineTraits).map(([key, def]) => {
    const rank = profile.heroTraits[key] ?? 0
    const blocked = def.pre && (profile.heroTraits[def.pre] ?? 0) < 2
    return {label: def.name + ' · ' + rank + '/' + def.a.length, detail:
      (def.weapon ? '神弓之弓 · ' : '設伏 · ') + (blocked ? '需要「' + divineTraits[def.pre].name + '」Lv. 2 · ' : '') +
      (rank >= def.a.length ? '已滿：' + divineTraitText(key, rank) : '下一級：' + divineTraitText(key, rank + 1)),
      disabled: Boolean(blocked || rank >= def.a.length || spent >= max),
      click: () => {
        if (profile.heroJob !== 'divineArcher' || (profile.heroTraits[key] ?? 0) !== rank || blocked ||
            divineTraitSpent(profile.heroTraits) >= max || rank >= def.a.length) return
        profile.heroTraits[key] = rank + 1
        save()
        divineTraitDesk()
      }}
  })
  if (spent) rows.push({label: '重置神弓特性', detail: '免費退還 ' + spent + ' 點', click: () => divineTraitDesk(true)})
  rows.push({label: '返回神弓', click: heroPromotionDesk})
  panel('神弓特性', '可用 ' + (max - spent) + ' / ' + max + ' 點。撳一項用 1 點升一級。\n' +
    '二轉有 5 點，升至 Lv.260 共 16 點。爆炸同精密只會喺裝上神弓之弓時生效。', rows, 'storyTab')
}

function heroPromotionDesk() {
  mode = 'journey'
  const level = grade(growth.experience, profile.heroExperience)
  const back = {label: '返回新手村', click: enterTown}
  if (profile.heroJob === 'divineArcher') {
    const equipped = profile.equippedGear.weapon === divineBowId
    panel('曹鐵西 · 神弓', '二轉火屬性 · 設伏會燒同短暫暈眩地面敵人。' +
      (equipped ? '\n已裝備神弓之弓，啟用四屬性連射。' : '\n裝備神弓之弓可啟用四屬性連射。'), [
      {label: '神弓特性', click: () => divineTraitDesk()},
      {label: '查看神弓之弓', item: divineBowId, click: () => itemDetail(divineBowId)}, back
    ], 'storyTab')
    return
  }
  if (profile.heroJob === 'hunter') {
    const equipped = profile.equippedGear.weapon === hunterBowId
    const detail = equipped ? '已裝備青鹿角弓。三連箭可打地面同飛行敵人。' :
      profile.hunterBowClaimed ? '可以喺背包或元泰裝備青鹿角弓，啟用三連箭。' : '完成一轉後可以領一把青鹿角弓。'
    const choices = [{label: '神弓二轉', detail: '主角 Lv. 250 · 信用經驗 800 萬', click: divineArcherPromotionDesk}, back]
    if (!profile.hunterBowClaimed) choices.unshift({label:'領取青鹿角弓', item:hunterBowId, detail:'一次性專武 · 唔會改動現有裝備', click: claimHunterBow})
    else choices.unshift({label:'查看青鹿角弓', item:hunterBowId, click: () => itemDetail(hunterBowId)})
    panel('曹鐵西 · 獵人', '弓箭射程更遠，遇到地面敵人會自動設置陷阱。\n' + detail, choices, 'storyTab')
    return
  }
  if (!hunterEligible()) {
    panel('曹鐵西 · 獵人轉職', '需要局外 Lv. 150。目前 Lv. ' + level + '。打完獵人試煉先可以一轉。', [back], 'storyTab')
    return
  }
  panel('曹鐵西 · 獵人轉職', profile.hunterTrialPassed
    ? '已通過試煉。確認後永久轉做獵人，保留主角等級、裝備、背包同傭兵。'
    : '萬里商途一轉試煉：擊倒 18 隻敵人同首領。可以帶原有傭兵；唔消耗商城道具，冇一般掉落或經驗獎勵。', [
    profile.hunterTrialPassed
      ? {label: '確認轉職做獵人', click: () => {
        if (profile.heroJob === 'hunter' || !profile.hunterTrialPassed || !hunterEligible()) return
        profile.heroJob = 'hunter'
        if (profile.equippedGear.weapon === oldCatDollId) delete profile.equippedGear.weapon
        loadHeroPortraits()
        save()
        heroPromotionDesk()
      }}
      : {label: '開始獵人試煉', click: startHunterTrial},
    back
  ], 'storyTab')
}

function claimHunterBow() {
  if (profile.heroJob !== 'hunter' || !hunterEligible() || profile.hunterBowClaimed) return
  profile.hunterBowClaimed = true
  profile.gearInventory[hunterBowId] = Math.max(profile.gearInventory[hunterBowId] ?? 0, 1)
  save()
  heroPromotionDesk()
}

function startHunterTrial() {
  if (!hunterEligible() || profile.hunterTrialPassed || profile.heroJob !== 'starter') return
  freeField = null
  stageIndex = 0
  start(true)
}

function heroGearSlots() {
  return ['weapon', ...(profile.heroJob === 'hunter' ? ['head'] : []), 'body', 'hands', 'waist', 'feet', 'ring']
}

function equipmentSummary(unitId) {
  const loadout = equippedLoadout(profile, unitId)
  const slots = unitId ? Object.keys(gearSlots) : heroGearSlots()
  return slots.map(slot => {
    const item = growth.equipment[loadout?.[slot]]
    return gearSlots[slot] + ' · ' + (item?.name ?? '空位') +
      (item && !equipmentApplies(profile, item, loadout?.[slot], unitId) ? '（未生效）' : '')
  }).join('\n')
}

function jigukRingDesk() {
  mode = 'gear'
  const owned = ownedEquipmentCount(jigukRingId) > 0
  const eligible = profile.squad.some(id => jigukRingEligible(profile,id))
  const fields = availableHuntFields().filter(field => field.tier >= jigukRingTier)
  const choices = owned ? [{label:'查看已獲得裝備',item:jigukRingId,click:() => itemDetail(jigukRingId)}] :
    [{label:'檢查出戰陣容',click:barracks},
      ...fields.map(field => ({label:fieldName(field),detail:'第 '+field.tier+' 階自由巡獵',
        disabled:!eligible,click:() => fieldStart(field)}))]
  choices.push({label:'返回訓練所',click:() => trainingHall(0)})
  panel('天王裝備 · 持國之戒', '萬里商途限定巡獵獎勵：持國或覺醒持國 Lv.210 或以上出戰，勝出第 3 階或以上自由巡獵。每個存檔限一次。\n' +
    '力量 +250 · 體質 +100 · 智力 +100\n' +
    (owned ? '已領取' : !fields.length ? '未解鎖合資格巡獵地圖' : eligible ? '已安排合資格天王出戰' : '先喺陣容加入合資格嘅持國'),choices,'squadTab')
}

function equipmentChoices(unitId, refresh, slot) {
  const loadout = equippedLoadout(profile, unitId)
  const stock = unitId ? gearStock.filter(item => item.slot === slot && gearFits(unitId, item) &&
    (item.cost || spareGear(profile, item.id) > 0 || loadout?.[slot] === item.id))
    .sort((a, b) => a.level - b.level) : heroGear.filter(item => (sharedHeroGearIds.has(item.id) || item.id === oldCatDollId || hwarangGearIds.has(item.id))
      ? (!slot || slot === item.slot) && ownedEquipmentCount(item.id) > 0
      : !item.heroJob || profile.gearInventory[item.id] > 0)
  return stock.map(item => {
    const spare = spareGear(profile, item.id)
    const equipped = loadout?.[item.slot] === item.id
    const requirement = (unitId || item.heroJob || sharedHeroGearIds.has(item.id)) && item.level ? '需要 Lv. ' + item.level : ''
    const locked = unitId ? unitLevel(profile, unitId) < item.level : !heroGearFits(profile, item)
    const summary = item.summary ?? Object.entries(item.stats).filter(([stat]) => attributeNames[stat])
      .map(([stat, value]) => attributeNames[stat] + (value > 0 ? ' +' : ' ') + value).join(' · ')
    const action = equipped ? '卸下' : spare > 0 ? '裝備' : '買入並裝備'
    const active = equipped && equipmentApplies(profile,item,item.id,unitId)
    const availability = equipped ? (active ? '已裝備' : '已裝備，未生效') : spare > 0 ? '可用 ' + spare + ' 件' : item.cost + ' 銀兩'
    const currentId = loadout?.[item.slot]
    const worn = unitId ? growth.equipment[currentId] : heroGear.find(entry => entry.id === currentId)
    const current = equipmentApplies(profile,worn,currentId,unitId) ? worn : undefined
    return {label: item.name + ' · ' + action, item: item.id,
      detail: [requirement, summary, availability, equipped ? '' : unitId ? troopEquipmentComparison(item,current,unitId) : heroEquipmentComparison(item,current)].filter(Boolean).join(' · '),
      disabled: !equipped && (locked || spare <= 0 && (!item.cost || profile.silver < item.cost)), click: () => {
        // Retired menu choices cannot replace a newer loadout or switch between equipping and purchasing.
        if (equippedLoadout(profile,unitId)?.[item.slot] !== currentId ||
            !equipped && (spareGear(profile,item.id) > 0) !== (spare > 0)) return
        if (equipItem(profile, item.id, unitId)) { save(); refresh(item.id) }
      }}
  })
}

// 自動裝備：只用背包入面已有嘅裝備（唔會自動買），每格揀等級最高、能力最好又合用嘅
function gearScore(item) {
  const stats = item.stats ?? {}
  return (item.level ?? 0) * 100 + (stats.damage ?? 0) * 3 + (stats.armor ?? 0) * 2 + (stats.health ?? 0) * .5 +
    (stats.guard ? (1 - stats.guard) * 300 : 0) +
    Object.entries(stats).filter(([key]) => !['damage', 'armor', 'health', 'guard'].includes(key))
      .reduce((sum, [, value]) => sum + Math.max(0, value), 0)
}

function autoEquip(unitId) {
  const loadout = {...(equippedLoadout(profile, unitId) ?? {})}
  if (unitId) profile.troopGear[unitId] = loadout
  else profile.equippedGear = loadout
  const pool = unitId ? gearStock : heroGear
  const slots = unitId ? Object.keys(gearSlots) : heroGearSlots()
  const changed = []
  for (const slot of slots) {
    const currentId = loadout[slot]
    const worn = currentId && (unitId ? growth.equipment[loadout[slot]] : heroGear.find(entry => entry.id === loadout[slot]))
    const current = equipmentApplies(profile,worn,currentId,unitId) ? worn : undefined
    const weaponFloor = unitId && slot === 'weapon' ? (current ? current.stats.damage ?? 0 : growth.units[unitId]?.weaponDamage) : null
    let best = null
    for (const item of pool) {
      if (item.slot !== slot || item.id === loadout[slot] || spareGear(profile, item.id) <= 0) continue
      // Automatic gear selection must not downgrade weapon power. Manual swaps still allow tactical tradeoffs.
      if (Number.isFinite(weaponFloor) && (item.stats.damage ?? 0) < weaponFloor) continue
      if (unitId ? !gearFits(unitId, item) || unitLevel(profile, unitId) < item.level : !heroGearFits(profile, item)) continue
      if (!best || gearScore(item) > gearScore(best)) best = item
    }
    if (best && (!current || gearScore(best) > gearScore(current))) {
      loadout[slot] = best.id
      changed.push(gearSlots[slot] + '：' + best.name)
    }
  }
  if (unitId && !Object.keys(loadout).length) delete profile.troopGear[unitId]
  return changed
}

function autoEquipAll(ids, back) {
  const lines = []
  const heroChanges = ids.includes(null) ? autoEquip(null) : []
  if (heroChanges.length) lines.push('主角 · ' + heroChanges.join('、'))
  for (const id of ids.filter(Boolean)) {
    const changes = autoEquip(id)
    if (changes.length) lines.push(growth.units[id].name + ' · ' + changes.join('、'))
  }
  save()
  panel('自動裝備', lines.length ? lines.join('\n') : '背包入面冇更好又合用嘅裝備。', [{label: '返回', click: back}], 'squadTab')
}

// #50008 QuestText 24218–20: check the merchant's actual buyback offer, not the shelf price.
const marketAppraisalTitle='元泰 · 巡獵貨物估價'
let marketAppraisalEpoch=0
const marketAppraisalNear=()=>marketQuestActive()&&!marketWalk&&!run&&distance(town.player,townStops[2])<=39
function marketAppraisalGoods(){
 const drops=new Set(['M25','M07'].flatMap(m=>(growth.monsterDrops[m]??[]).map(String)))
 return Object.keys(profile.loot).filter(id=>drops.has(id)&&profile.loot[id]>0&&growth.dropNames[id]&&
   !Object.hasOwn(growth.equipment,id)&&!Object.hasOwn(guildLessonItemNames,id)&&itemUses(id).length===0)
}
function marketAppraisalDesk(id=null, receipt=''){
 if(!marketAppraisalNear()||
   !((mode==='gear'&&get('panelTitle').textContent==='商人・元泰')||(mode==='marketAppraisal'&&get('panelTitle').textContent===marketAppraisalTitle)))return
 const ids=marketAppraisalGoods(), chosen=ids.includes(id), epoch=++marketAppraisalEpoch
 const here=()=>marketAppraisalEpoch===epoch&&mode==='marketAppraisal'&&get('panelTitle').textContent===marketAppraisalTitle&&marketAppraisalNear()
 mode='marketAppraisal'
 const rows=chosen?[]:ids.map(code=>({label:'查價 · '+growth.dropNames[code],item:code,
   detail:'每個 '+itemPrice(code)+' 銀兩 · 持有 '+profile.loot[code],click:()=>{if(here())marketAppraisalDesk(code)}}))
 if(chosen){
   const qty=profile.loot[id],offer=itemPrice(id)
   rows.push({label:'確認售出一件',detail:'收取 '+offer+' 銀兩；只出售本項一件。',click:()=>{
     if(!here()||!marketAppraisalGoods().includes(id)||profile.loot[id]!==qty||itemPrice(id)!==offer)return
     profile.loot[id]--
     if(!profile.loot[id])delete profile.loot[id]
     profile.silver+=offer;save()
     marketAppraisalDesk(null,'已售出 '+growth.dropNames[id]+' 一件，收入 '+offer+' 銀兩。')
   }},{label:'取消出售',click:()=>{if(here())marketAppraisalDesk()}})
 }
 rows.push({label:'返回元泰店面',click:()=>{if(here())gearShop()}})
 const notes=[receipt,chosen?'本作收購價：'+growth.dropNames[id]+'，每個 '+itemPrice(id)+' 銀兩。':'只估價，不必出售。'+(!ids.length?'目前沒有可供本課估價的普通巡獵掉落品。':''),
   '此處採用本作既有收購價，不是店面售價。原作曾以水原不處理玉米、只能以三分之一價格賣出為例；本作不套用該折價。五鎮任務仍須步行查冊，與交易無關。']
 panel(marketAppraisalTitle,notes.filter(Boolean).join('\n'),rows,'gearTab',townStops[2].portrait)
}
function gearShop() {
  mode = 'gear'
  const choices = equipmentChoices(null, gearShop)
  const delivery = profile.coast
  if (profile.claimed[3] && coastStory[delivery.step] === ridgeLetterMission && delivery.accepted) {
    const received = delivery.cleared
    choices.unshift({label:received ? '帶收條向韓逸覆命' : '交稜線路信畀元泰', detail:'舊篇故事 · 唔使買裝備',
      click:() => {
        const state = profile.coast
        if (!profile.claimed[3] || coastStory[state.step] !== ridgeLetterMission || !state.accepted) return
        if (!state.cleared) {
          state.cleared = true
          state.deployed = []
          save()
        }
        coastStoryDesk()
      }})
  }
  const supplies = [{quest: 50001, field: 'chicken', cost: beginnerChickenPrice}, {quest: 50005, field: 'bamboo', cost: 500}]
  const questItems = foodLessonCounter(growth.quests[profile.journeyStep])
  if(marketAppraisalNear())questItems.push({label:'巡獵貨物估價（可略）',detail:'實際收購價；確認以前不會出售。',click:()=>marketAppraisalDesk()})
  for (const {quest, field, cost} of supplies) {
    if (profile.acceptedQuest !== quest) continue
    const current = growth.quests[profile.journeyStep]
    if(current?.id!==quest)continue
    const {target, quantity} = current
    const bamboo = quest===50005
    const atMerchant = () => distance(town.player,townStops[2])<=39
    if(profile[field]<quantity && !atMerchant()){
      questItems.push({label:bamboo?'步行前往軍營商人':'步行前往元泰',cardGroup:'quest',detail:bamboo?'原作竹槍 #391 · 本作軍營代售':'原作雞肉 #140 · 軍營商人元泰',click:()=>goToStation(2)})
      continue
    }
    if (profile[field] >= quantity) questItems.push({label:'步行返回韓逸覆命',cardGroup:'quest',click:()=>goToStation(0)})
    questItems.push({label: '任務 · 買' + target, item: growth.shopItems[field], cardGroup: 'quest',
      detail: profile[field] >= quantity ? '已買齊' : cost + ' 銀兩' + (bamboo?' · 軍營代售（改編）':'') + (profile.silver<cost?' · 銀兩不足':''),
      disabled: profile.silver < cost || profile[field] >= quantity, click: () => {
        if (mode!=='gear' || growth.quests[profile.journeyStep]!==current || profile.acceptedQuest!==quest ||
            !atMerchant() || profile.silver < cost || profile[field] >= quantity) return
        profile.silver -= cost
        profile[field] += 1
        save()
        gearShop()
      }})
  }
  choices.push({label: '返回村莊', click: enterTown})
  choices.unshift({label: '查看背包', click: lootLedger},
    {label:'查閱天王戒指原作配方',item:'7799',detail:'只查材料 · 唔使持有製造書',click:() => nativeHeavenlyRingIndex()},
    {label:'武器修整 · 善化公主之鏡',item:princessMirrorId,detail:'以閒置的舊鏡修整 · Lv.43 · 法術普攻',click:() => itemDetail(princessMirrorId,gearShop)},
    {label:'武器整修 · 一朵紅之鏡臺',item:iltahongMirrorId,detail:'第 14 關後 · 使用未裝備嘅舊鏡臺',click:() => itemDetail(iltahongMirrorId,gearShop)},
    {label:'防具 · 惡靈盔甲',item:evilSpiritArmorId,detail:'Lv.160 · 力量 +85 · 防禦 +200 · 打擊抗性 +50',click:() => itemDetail(evilSpiritArmorId)},
    {label:'防具 · 惡靈面具',item:evilSpiritMaskId,detail:'Lv.160 · 力量 +50 · 防禦 +100 · 物抗／法抗各 +20',click:() => itemDetail(evilSpiritMaskId)},
    {label:'防具 · 魂之手套',item:soulGlovesId,detail:'Lv.70 · 智力 +30 · 防禦 +15',click:() => itemDetail(soulGlovesId)},
    {label:'防具 · 惡靈腰帶',item:evilSpiritBeltId,detail:'Lv.140 · 體力同智力各 +25 · 法術抗性 +30',click:() => itemDetail(evilSpiritBeltId)},
    {label:'防具 · 惡靈靴',item:evilSpiritBootsId,detail:'Lv.150 · 力量 +75 · 打擊抗性 +10',click:() => itemDetail(evilSpiritBootsId)},
    {label:'防具 · 海王頭盔',item:seaKingHelmId,detail:'Lv.140 · 打擊同法術抗性各 +10',click:() => itemDetail(seaKingHelmId)},
    {label:'防具 · 海王盔甲',item:seaKingArmorId,detail:'Lv.140 · 打擊同法術抗性各 +40',click:() => itemDetail(seaKingArmorId)})
  // 背包有未裝嘅裝備先顯示自動裝備
  const spare = [...gearStock, ...heroGear].some(item => spareGear(profile, item.id) > 0)
  if (spare) choices.unshift({label: '全隊自動裝備', detail: '只用背包已有嘅裝備，唔會自動買',
    click: () => autoEquipAll([null, ...profile.squad, ...Object.keys(profile.roster).filter(id => !profile.squad.includes(id))], gearShop)})
  if(hanWelcomePending()&&distance(town.player,townStops[2])<=39)questItems.unshift({label:'查看軍營店面 · 入門巡覽',detail:'只查看，不交易。',click:hanMarketPreview})
  choices.unshift(...questItems)
  panel('商人・元泰', equipmentSummary(), choices, 'gearTab', townStops[2].portrait)
}

function readSealContracts(value, roster) {
  return Object.fromEntries(sealContracts.flatMap(c => {
    const amount = value?.[c.id]
    return Object.hasOwn(roster,c.id) || !Number.isSafeInteger(amount) || amount < 0 ? [] : [[c.id,Math.min(c.required,amount)]]
  }))
}

function sealStatus(c) {
  if (Object.hasOwn(profile.roster,c.id)) return '已加入名冊'
  if (!c.available(profile)) return c.gate + '後開放'
  const kills = profile.seals[c.id]
  return kills === undefined ? '未接委託' : kills < c.required ? '擊退 ' + kills + '/' + c.required :
    '可以覆命 · 需要 ' + c.books + ' 本封印書'
}

function sealHall() {
  mode = 'recruit'
  panel('怪物收服委託', '接委託後，喺一般巡獵打低目標先會計。完成後返漢陽，用封印書招募一次。', [
    ...sealContracts.map(c => ({label:growth.units[c.id].name, unit:c.id, detail:c.description + ' · ' + sealStatus(c), click:()=>sealDesk(c)})),
    {label:'返回訓練所', click:()=>trainingHall(0)}
  ],'squadTab')
}

function sealDesk(c) {
  mode = 'recruit'
  const received = Object.hasOwn(profile.roster,c.id)
  const available = !received && c.available(profile)
  const amount = profile.seals[c.id]
  const books = fusionItemCount(profile,'3506')
  const rows = []
  if (available && amount === undefined) rows.push({label:'接受收服委託',click:()=>{
    if (!c.available(profile) || Object.hasOwn(profile.roster,c.id) || Object.hasOwn(profile.seals,c.id)) return
    profile.seals[c.id] = 0
    save();sealDesk(c)
  }})
  else if (available && amount < c.required) rows.push({label:'睇目標狩獵地點',click:()=>{
    mode = 'expedition'
    const fields = availableHuntFields().filter(f=>allFieldMonsters(f).includes(c.id))
    panel(growth.units[c.id].name + ' · 委託地點','一般巡獵先計擊殺。',[
      ...fields.map(f=>({label:fieldName(f), field:f, detail:'一局 ' + clockText(f.duration), click:()=>fieldStart(f)})),
      {label:'返回委託',click:()=>sealDesk(c)}
    ],'travelTab')
  }})
  else if (available && amount >= c.required) rows.push({label:'用封印書招募',detail:'消耗 ' + c.books + ' 本 · 唔扣銀兩',
    disabled:books < c.books, click:()=>enlistSealedMonster(c)})
  if (available && books < c.books) rows.push({label:'去浩俊換領封印書',click:exchangeDesk})
  rows.push({label:'返回收服委託',click:sealHall})
  panel(growth.units[c.id].name,sealStatus(c) + '\n' + c.description + '\n目標：擊退 ' + c.required +
    ' 隻同類 · 封印書持有 ' + books + ' 本。',rows,'squadTab')
}

function enlistSealedMonster(c) {
  if (!c.available(profile) || Object.hasOwn(profile.roster,c.id) ||
      (profile.seals[c.id] ?? 0) < c.required || fusionItemCount(profile,'3506') < c.books) return
  const stock = Math.min(c.books,profile.items['3506'] ?? 0)
  profile.items['3506'] = (profile.items['3506'] ?? 0) - stock
  if (stock < c.books) profile.loot['3506'] -= c.books - stock
  profile.roster[c.id] = 0
  delete profile.seals[c.id]
  if (profile.squad.length < squadLimitFor(profile)) profile.squad.push(c.id)
  save()
  panel('已收服 · ' + growth.units[c.id].name,profile.squad.includes(c.id) ? '已加入出戰隊伍。' : '隊伍滿員，已加入後備名冊。',[
    {label:'出戰陣容',click:barracks},{label:'返回收服委託',click:sealHall}
  ],'squadTab')
}

function countSealKill(id) {
  if (!freeField || run.isolated || !Object.hasOwn(profile.seals,id)) return
  const contract = sealContracts.find(c=>c.id===id)
  if (!contract?.available(profile) || profile.seals[id]>=contract.required) return
  profile.seals[id] += 1
  if (profile.seals[id]===contract.required) showBattleToast('收服目標完成',growth.units[id].name + ' · 返漢陽覆命')
  save()
}

function recruitHall(group, nation) {
  mode = 'recruit'
  if (group === 'soldier' && nation === undefined) {
    panel('招募傭兵', '', [...Object.entries(troopNations).map(([key, title]) => ({
      label: title, click: () => recruitHall(group, Number(key))
    })), {label: '返回訓練所', click: () => trainingHall()}], 'squadTab')
    return
  }
  const choices = recruitStock[group].filter(unit => nation === undefined || unit.nation === nation)
    .map(({id, step = 0, cost}) => {
    const hired = Object.hasOwn(profile.roster, id)
    const price = cost ? cost + ' 銀兩' : '免費加入'
    const style = id === 'E43' ? '遠程法術普攻・可對空' : growth.units[id].attack === 'melee' ? '近戰' : '遠程'
    return {label: growth.units[id].name, unit: id,
      detail: hired ? '已加入名冊' : profile.journeyStep < step ? '完成「' + growth.quests[step - 1].title + '」解鎖' :
        style + ' · ' + price + (profile.silver < cost ? ' · 銀兩不足' : ''),
      disabled: hired || profile.journeyStep < step || profile.silver < cost, click: () => {
        if (Object.hasOwn(profile.roster, id) || profile.journeyStep < step || profile.silver < cost) return
        profile.silver -= cost
        profile.roster[id] = 0
        if (profile.squad.length < squadLimitFor(profile)) profile.squad.push(id)
        save()
        recruitHall(group, nation)
      }}
  })
  if (profile.acceptedQuest === 50002) choices.push({label: '返回任務', detail: '募齊隊員後，前往北郊討伐狸貓。', click: () => journeyDesk()})
  const hireLesson=growth.quests[profile.journeyStep]
  const hireReady=hireLesson?.id===50006&&profile.acceptedQuest===50006&&group==='soldier'&&questStatus(hireLesson).done
  if(marketWalk?.errand==='recruit121'&&group==='soldier'){
   const walk=marketWalk;choices.push({label:'回到漢陽道路',detail:hireReady?'名冊已齊 · 循路往會合處':'名冊會保留 · 可先走回會合處',click:()=>{if(marketWalk===walk&&recruit121Quest()&&!get('scrim').hidden)resumeMarketWalk()}})
  }else if(hireReady)choices.push({label:'步行返回韓逸',detail:'三人已入名冊；返回軍營後仍須沿路走到韓逸面前。',click:()=>{if(profile.acceptedQuest===50006&&questStatus(hireLesson).done)goToStation(0)}})
  if(marketWalk?.errand!=='recruit121')choices.push({label: '出戰陣容', click: barracks}, {label: '返回訓練所', click: () => trainingHall()})
  panel(group === 'soldier' ? troopNations[nation] + ' · 招募傭兵' : '招募怪物',
    '銀兩 ' + profile.silver + ' · 出戰 ' + profile.squad.length + '/' + squadLimitFor(profile) +
    '\n隊伍滿員時，新成員會加入後備名冊。'+(hireLesson?.id===50006&&profile.acceptedQuest===50006&&group==='soldier'?'\n'+questStatus(hireLesson).text.split('\n')[1]:''), choices, 'squadTab')
}

function addRosterSearch(rows, query) {
  const extra = get('panelExtra'), row = document.createElement('li')
  row.className = 'bestiary-search-row'
  const label = document.createElement('label')
  label.htmlFor = 'rosterSearch'
  label.textContent = '搜尋傭兵'
  const controls = document.createElement('div')
  controls.className = 'bestiary-search-controls'
  const search = document.createElement('input')
  search.type = 'search'
  search.id = label.htmlFor
  search.placeholder = '用傭兵名或代碼'
  search.value = query
  const clear = document.createElement('button')
  clear.type = 'button'
  clear.textContent = '清除'
  clear.setAttribute('aria-label', '清除傭兵搜尋')
  const status = document.createElement('p')
  status.setAttribute('role', 'status')
  const cards = [...get('actions').children].filter(el => el.dataset.cardGroup === 'roster-unit')
  const norm = value => value.normalize('NFKC').toLocaleLowerCase('zh-HK')
  const text = rows.map(({label, unit}) => norm(label + ' ' + unit))
  function filter() {
    const terms = norm(search.value).trim().split(/\s+/).filter(Boolean)
    let count = 0
    for (let i = 0; i < cards.length; i++) {
      const match = terms.every(term => text[i].includes(term))
      const display = match ? '' : 'none'
      if (cards[i].style.display !== display) cards[i].style.display = display
      if (match) count++
    }
    const summary = count ? count + ' 位傭兵' : '呢個分類冇符合嘅傭兵。'
    if (status.textContent !== summary) status.textContent = summary
    clear.disabled = !search.value
  }
  // Preserve the last committed results while a Chinese input method assembles its text.
  let composing = false
  search.addEventListener('input', event => { if (!composing && !event.isComposing) filter() })
  search.setAttribute('aria-keyshortcuts', 'Enter Escape')
  let rosterEnter = false
  search.addEventListener('blur', () => { rosterEnter = false })
  search.addEventListener('compositionstart', () => { composing = true; rosterEnter = false })
  search.addEventListener('compositionend', () => { composing = false; filter() })
  search.addEventListener('keydown', event => {
    if (composing || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    if (event.key === 'Enter') {
      event.preventDefault();event.stopPropagation()
      if (!event.repeat) rosterEnter = true
    } else if (event.key === 'Escape' && search.value && !event.repeat) {
      event.preventDefault();event.stopPropagation();search.value = '';filter()
    }
  })
  search.addEventListener('keyup', event => {
    if (event.key !== 'Enter' || !rosterEnter) return
    rosterEnter = false
    if (event.isComposing || event.keyCode === 229) return
    event.preventDefault();event.stopPropagation()
    // Move focus on release, never activate the mercenary card with the same key press.
    const first = cards.find(card => !card.disabled && card.style.display !== 'none')
    if (first) first.focus()
  })
  clear.addEventListener('click', () => {
    search.value = ''
    filter()
    search.focus({preventScroll:true})
  })
  controls.append(search, clear)
  row.append(label, controls, status)
  extra.append(row)
  extra.hidden = false
  filter()
}
function barracks(view = 'all', returnScroll = 0, query = '', returnUnit = null) {
  if (!['all','deployed','reserve'].includes(view)) view = 'all'
  mode = 'roster'
  // 先列出戰隊（按出戰次序），再列後備
  const order = new Map(profile.squad.map((id, i) => [id, i + 1]))
  const ordered = [...profile.squad, ...Object.keys(profile.roster).filter(id => !order.has(id))]
  const limit = squadLimitFor(profile)
  const visible = ordered.filter(id => view === 'all' || (view === 'deployed' ? order.has(id) : !order.has(id)))
  const rows = visible.map(id => ({
    label: growth.units[id].name, detail: '局外 Lv. ' + unitLevel(profile, id) + ' · ' + (order.has(id) && order.get(id) <= limit ? '出戰 · 第 ' + order.get(id) + ' 位' : '後備') +
      (growth.units[id].visualPreview ? ' · 試玩版造型' : ''),
    unit: id, cardGroup: 'roster-unit', click: () => {
      const scrollTop = get('actions').closest('.sheet').scrollTop
      const currentQuery = get('rosterSearch')?.value ?? ''
      unitDetail(id, () => barracks(view, scrollTop, currentQuery, id))
    }
  }))
  if (needsPromotionArt()) {
    rows.push({label: '匯入轉職原圖（選用）', detail: promotionImportStatus || '只儲存喺呢部裝置',
      click: () => get('promotionArtFile').click()})
  }
  rows.unshift({label: '全隊自動裝備', detail: '主角同所有傭兵（出戰優先）裝上背包入面最好又合用嘅裝備',
    click: () => autoEquipAll([null, ...profile.squad, ...Object.keys(profile.roster).filter(id => !profile.squad.includes(id))], barracks)})
  rows.unshift({label: '出戰編隊', detail: '儲存同切換最多 3 組', click: formationDesk})
  rows.unshift(...[['all','全部傭兵',ordered.length],['deployed','只睇出戰',order.size],['reserve','只睇後備',ordered.length-order.size]].map(([key,label,count]) => ({
    label: (key === view ? '✓ ' : '') + label, detail: count + ' 位', disabled: key === view, click: () => barracks(key, 0, get('rosterSearch')?.value ?? '')
  })))
  rows.push({label: '匯出存檔', detail: '複製存檔碼，搬去另一條連結或另一部機繼續玩', click: exportSave})
  rows.push({label: '匯入存檔', detail: '貼上存檔碼，會取代呢部機而家嘅進度', click: importSave})
  rows.push({label: '返回村莊', click: enterTown})
  panel('訓練所 · 傭兵陣容', '出戰 ' + Math.min(profile.squad.length, limit) + '/' + limit + ' · 信用 ' + creditLevel(profile) +
    (!visible.length ? '\n呢個分類暫時冇傭兵。' : ''), rows, 'squadTab')
  addRosterSearch(rows.filter(row => row.cardGroup === 'roster-unit'), query)
  if (returnScroll > 0) get('actions').closest('.sheet').scrollTop = returnScroll
  if (returnUnit) {
    const cards = [...get('actions').children].filter(el => el.dataset.cardGroup === 'roster-unit')
    const original = cards[visible.indexOf(returnUnit)]
    if (original && original.style.display !== 'none' && !original.disabled) original.focus({preventScroll:true})
    else {
      const heading = get('panelTitle')
      heading.tabIndex = -1
      heading.focus({preventScroll:true})
    }
  }
}

const formationNames = ['編隊一', '編隊二', '編隊三']
const formationList = ids => ids.map(id => growth.units[id].name).join('、')

function formationDesk(notice = '') {
  mode = 'roster'
  const rows = formationNames.map((label, index) => {
    const {available, overflow} = previewFormation(profile, index)
    const summary = formationList(available.slice(0, 3)) + (available.length > 3 ? '等 ' + available.length + ' 位' : '')
    return {label, detail: available.length ? summary + (overflow ? ' · ' + overflow + ' 位超出上限' : '') : '未儲存',
      click: () => formationSlotDesk(index)}
  })
  rows.push({label:'返回陣容', click:barracks})
  panel('出戰編隊', (notice ? notice + '\n\n' : '') + '一鍵換出戰名單同次序，唔會改裝備、天賦或訓練單。', rows, 'squadTab')
}

function formationSlotDesk(index) {
  const title = formationNames[index]
  const {available, deployed, overflow} = previewFormation(profile, index)
  const summary = available.length ? available.map((id, i) => (i + 1) + '. ' + growth.units[id].name +
    (i >= deployed.length ? '（超出今次上限）' : '')).join('\n') : '呢組未儲存。'
  const rows = []
  if (deployed.length) rows.push({label:'換成呢組', detail:'今次安排 ' + deployed.length + ' 位出戰', click:() => {
    if (!useFormation(profile, index)) return
    save()
    formationDesk('已換成' + title + '。' + (overflow ? '今次上限較低，超出嘅 ' + overflow + ' 位留喺後備；原編隊冇改。' : ''))
  }})
  rows.push({label:available.length ? '用而家陣容覆蓋' : '儲存而家陣容',
    detail:formationList(profile.squad) || '而家冇傭兵出戰', disabled: !profile.squad.length,
    click:() => {
      const write = () => {
        if (!saveFormation(profile, index)) return
        save()
        formationDesk('已儲存' + title + '。')
      }
      if (!available.length) return write()
      panel('覆蓋' + title + '？', '現有編隊會改成：\n' + formationList(profile.squad),
        [{label:'確認覆蓋', click:write}, {label:'取消', click:() => formationSlotDesk(index)}], 'squadTab')
    }})
  rows.push({label:'返回出戰編隊', click: () => formationDesk()})
  panel(title, summary, rows, 'squadTab')
}

async function exportSave() {
  save()
  const code = 'ORSAVE1:' + btoa(unescape(encodeURIComponent(localStorage.getItem(profileKey) || '{}')))
  let copied = false
  try { await navigator.clipboard.writeText(code); copied = true } catch {}
  if (!copied) window.prompt('長按全選再複製呢段存檔碼：', code)
  else window.alert('存檔碼已複製。去新連結打開遊戲 → 訓練所 → 匯入存檔，貼上就得。')
}

async function importSave() {
  const code = (window.prompt('貼上存檔碼（以 ORSAVE1: 開頭）：') || '').trim()
  if (!code) return
  try {
    if (!code.startsWith('ORSAVE1:')) throw new Error('format')
    const data = JSON.parse(decodeURIComponent(escape(atob(code.slice(8)))))
    if (!data || typeof data !== 'object' || !data.roster) throw new Error('data')
    if (!window.confirm('匯入之後，呢部機而家嘅進度會被取代。確定？')) return
    localStorage.setItem(profileKey, JSON.stringify(data))
    localStorage.setItem(saveTimeKey, String(Date.now()))
    if (window.CloudArt?.enabled) await window.CloudArt.pushSave(data, Date.now()).catch(() => {})
    location.reload()
  } catch { window.alert('存檔碼唔啱，請重新複製一次。') }
}

function unitDetail(id, returnToRoster = barracks) {
  mode = 'roster'
  const selected = profile.squad.includes(id)
  const route = growth.promotions[id]
  const choices = [{
    label: selected ? '轉入後備' : '安排出戰',
    disabled: !selected && profile.squad.length >= squadLimitFor(profile), click: () => {
      if (profile.squad.includes(id)) profile.squad = profile.squad.filter(unit => unit !== id)
      else if (profile.squad.length < squadLimitFor(profile)) profile.squad.push(id)
      save()
      unitDetail(id, returnToRoster)
    }
  }]
  if (selected) {
    const index = profile.squad.indexOf(id)
    for (const [offset, label] of [[-1, '出戰次序向前'], [1, '出戰次序向後']]) {
      choices.push({label, detail:'目前第 ' + (index + 1) + ' 位', disabled:index + offset < 0 || index + offset >= profile.squad.length,
        click: () => { if (moveSquadMember(profile, id, offset)) { save(); unitDetail(id, returnToRoster) } }})
    }
  }
  choices.push({label: '傭兵裝備', click: () => troopEquipment(id, null, returnToRoster)})
  choices.push({label: '傭兵天賦', detail: '可用點數 ' + talentPoints(profile, id), click: () => troopTalentDesk(id, returnToRoster)})
  if (growth.nativeTraits[id]) choices.push({
    label: '原作特性', detail: '可用點數 ' + nativeTraitPoints(profile, id), click: () => nativeTraitDesk(id, '', returnToRoster)
  })
  if (route) {
    const blocker = promotionBlock(profile, id)
    const requirement = [promotionLabels[route.kind], route.level && 'Lv. ' + route.level,
      route.credit && '信用 ' + route.credit, blocker].filter(Boolean).join(' · ')
    choices.push({label: '轉職為' + growth.units[route.target].name, detail: requirement, unit: route.target,
      disabled: Boolean(blocker), click: () => {
        if (!promote(profile, id)) return
        save()
        unitDetail(route.target, returnToRoster)
      }})
    const order = supplyOption(route.target, () => unitDetail(id, returnToRoster))
    if (order) choices.push(order)
  }
  choices.push(...recipeUses(id))
  choices.push({label: '返回陣容', click: returnToRoster})
  const attributes = troopAttributes(growth.units[id], unitLevel(profile, id), 1, gearBonuses(profile, id))
  const description = [Object.entries(attributes).map(([name, value]) => attributeNames[name] + ' ' + value).join(' · '),
    '自動加點 · ' + attributeNames[formPrimaryAttributes.get(growth.units[id])],
    ...pendingSkillLines(id), ...(route?.items.length ? [materialText(route.items).join(' · ')] : [])]
  panel(growth.units[id].name, '局外 Lv. ' + unitLevel(profile, id) + ' · 累積經驗 ' +
    profile.roster[id].toLocaleString('zh-HK') + (description.length ? '\n' + description.join('\n') : ''), choices, 'squadTab')
  showSkillList(id)
}

function troopTalentDesk(id, returnToRoster = barracks) {
  mode = 'roster'
  const points = talentPoints(profile, id)
  const spent = talentSpent(profile, id)
  const choices = []
  if (spent) choices.push({label: '重置天賦', detail: '退返 ' + spent + ' 點，可以重新分配', click: () => {
    resetTalents(profile, id)
    save()
    troopTalentDesk(id, returnToRoster)
  }})
  choices.push({label: '返回傭兵資料', click: () => unitDetail(id, returnToRoster)})
  panel(growth.units[id].name + ' · 天賦樹', '可用 ' + points + ' 點 · 局外每升 10 級得 1 點\n每條樹枝由上面點起，前一格點滿先開下一格。最尾一格每級要 3 點。',
    choices, 'squadTab')
  get('actions').prepend(talentTree(id, points, returnToRoster))
}

// 天賦樹圖：三條直行樹枝，每格係圖案按鈕，有線連住，點滿會發光
function talentTree(id, points, returnToRoster) {
  const tree = document.createElement('div')
  tree.className = 'talent-tree'
  for (const [branch, title] of Object.entries(talentBranches)) {
    const column = document.createElement('div')
    column.className = 'talent-branch'
    column.dataset.branch = branch
    const heading = document.createElement('h3')
    heading.textContent = title
    column.append(heading)
    const nodes = Object.entries(troopTalents).filter(([, t]) => t.branch === branch).sort((a, b) => a[1].step - b[1].step)
    for (const [key, talent] of nodes) {
      const rank = profile.talents[id]?.[key] ?? 0
      const open = talentUnlocked(profile, id, key)
      const node = document.createElement('button')
      node.type = 'button'
      node.className = 'talent-node'
      node.dataset.state = rank >= talent.max ? 'full' : rank ? 'some' : open ? 'open' : 'locked'
      const glyph = document.createElement('b')
      glyph.textContent = talent.glyph
      const name = document.createElement('span')
      name.textContent = talent.name + ' ' + rank + '/' + talent.max
      const pips = document.createElement('i')
      pips.textContent = '●'.repeat(rank) + '○'.repeat(talent.max - rank)
      node.append(glyph, name, pips)
      node.disabled = !open || rank >= talent.max || points < talent.cost
      node.title = talent.detail + (talent.cost > 1 ? '（每級 ' + talent.cost + ' 點）' : '')
      node.addEventListener('click', () => {
        sound('click')
        if (trainTalent(profile, id, key)) { save(); troopTalentDesk(id, returnToRoster) }
      })
      const info = document.createElement('small')
      info.textContent = talent.detail + (talent.cost > 1 ? ' · 3 點' : '')
      column.append(node, info)
    }
    tree.append(column)
  }
  return tree
}

function nativeTraitDesk(id, notice = '', returnToRoster = barracks) {
  mode = 'roster'
  const points = nativeTraitPoints(profile, id)
  const resistanceTraits = ['AT_BOMBSHELL_MAGIC_RESIST_DOWN', 'AT_MULAN_MAGIC_RESIST_DOWN', 'AT_MAJO_MAGIC_RESIST_DOWN']
  const options = Object.entries(growth.nativeTraits[id]).map(([key, trait]) => {
    const rank = profile.nativeRanks[id]?.[key] ?? 0
    const live = nativeTraitImplemented(id,key)
    const prerequisiteMet = nativeTraitPrerequisiteMet(profile, id, key)
    const next = Object.values(trait.effects).map(values => values[Math.min(rank, values.length - 1)])
    let stat = 0
    let detail = trait.detail.replace(/%[gd](%%|%)?/g, (_, percent) => {
      const value = next[stat++]
      return value === undefined ? '' : value + (percent ? '%' : '')
    })
    if (resistanceTraits.includes(key)) {
      detail = '命中後降低' + (key === 'AT_MULAN_MAGIC_RESIST_DOWN' ? '飛行' : '地面') +
        '敵人魔抗 ' + next[0] + ' 點，維持 10 秒，可同詛魂咒語疊加。'
      if (key !== 'AT_MULAN_MAGIC_RESIST_DOWN') detail += '飛擊震天雷同八卦陣以最後命中嘅效果為準。'
    }
    if (key === 'AT_BOKUTEN_CRITICAL_UP') detail = '神道流命中地面敵人後，全隊對佢嘅暴擊機率增加 ' + next[0] + '%，維持 10 秒。'
    if (key === 'AT_AKBAR_SAND_DAMAGE') detail = '沙沼傷害 +' + next[0] +
      '%；命中時令敵人更易受屬性攻擊 ' + next[1] + ' 點（每點 +1% 屬性傷害，取最高，不疊加）。'
    if (key === 'AT_AKBAR_SAND_BUFF') detail = '阿克巴身邊 25 格內，有屬性嘅友軍獲得 +' + next[0] +
      ' 點（每點 +1% 屬性輸出，取最高，不疊加）。'
    if (key === 'AT_MADNESS_POWER_UP') detail = '狂氣刀刃傷害 +' + next[0] + '%；命中後 10 秒內，敵人受到地屬性傷害 +' + next[1] + '%。'
    if (key === 'AT_CS_INT') detail = '智慧光環嘅全隊技能冷卻速度額外增加 ' + next[0] / 5 + '%（以原作回魔量換算）。'
    if (key === 'AT_GS_YACHA_WALL_ALL_DAMAGED_DOWN_UP') {
      detail = '全隊受傷減少 ' + next[0] + '%（取最高級影壁）；自己技能冷卻速度 +' + next[1] / 5
        + '%（萬里商途：原作最大魔力換算）。Lv. 5 致命傷觸發守護連結：保護自己同受擊隊友 5 秒，冷卻 120 秒。'
      if (!prerequisiteMet) detail = '需要神秘 Lv. 1。' + detail
    }
    if (key === 'AT_GS_YACHA_ANGER_RANGE_UP') {
      detail = '普攻射程增加 ' + next[0] + ' 格。每受擊 ' + next[1] + ' 次，傷害增加 ' + next[2] +
        '%，最多增加 ' + next[3] + '%。攻速增加 ' + next[4] + '%。'
      if (!prerequisiteMet) detail = '需要庇護 Lv. 1。' + detail
    }
    if (key === awakenedKingCommonTrait) detail = '自身屬性 +15；出戰存活時，隊中有屬性嘅成員 +' + next[0] +
      '（地屬性 +2）。兩位明王嘅共同光環唔疊加；萬里商途每點換算 +1% 對敵傷害。'
    if (key === 'AT_GS_HANGSAM_HWAMUSIN_VIT') detail = '火武神體力增加 ' + next[0] + '%，減傷 ' + next[1] + '%。'
    if (key === 'AT_GS_HANGSAM_DESTROY') detail = '向一名隊友轉移自身力量嘅 ' + (10 + next[0]) + '%，同屬性四天王優先。'
    if (key === 'AT_GS_YACHA_MYSTERY') detail = '向一名隊友轉移自身智力嘅 ' + (10 + next[0]) + '%，同屬性四天王優先。'
    if (key === 'AT_DARKKING_MYSTERY') detail = '轉移自身智力嘅 ' + (5 + next[0]) + '%，受惠傭兵嘅技能冷卻速度額外增加 ' + next[0] / 5 + '%（以原作回魔加成換算）。'
    if (key === 'AT_DARKKING_DESTROY') detail = '轉移自身力量嘅 ' + (10 + next[0]) + '%。'
    if (key === 'AT_DARKKING_GODFIRE_HP') detail = '火神力量同體力增加 ' + next[0] + '%，吸收傷害增加 ' + next[1] + ' 個百分點。'
    if (key === 'AT_GS_HANGSAM_FLAME_WAVE_ADD_DAMAGE') {
      detail = (prerequisiteMet ? '' : '需要破壞 Lv. 1。') + '炎狼每下令敵人受傷增加 ' + next[0] + '%，維持 5 秒，最多疊加 ' +
        Math.max(1, next[1]) + ' 層。Lv. 5 提高召喚射程同挑釁範圍。'
    }
    if (key === 'AT_GS_HANGSAM_HWAMUSIN_DAMAGE_UP') {
      detail = (prerequisiteMet ? '' : '需要火神 Lv. 1。') + '炎狼傷害增加 ' + next[0] + '%。Lv. 5 可每 2 秒重新部署火武神。'
    }
    const cost = nativeTraitCost(key)
    const maximum = rank >= trait.maxRank
    const prerequisiteName = growth.nativeTraits[id][nativeTraitPrerequisite(key)]?.name
    const status = !live ? '待接入戰鬥' : maximum ? '滿級' : '下一級 · ' + cost + ' 點'
    const blockers = []
    if (live && !maximum) {
      if (!prerequisiteMet && !detail.startsWith('需要')) blockers.push(prerequisiteName ? '需要「' + prerequisiteName + '」Lv. 1' : '未解鎖前置特性')
      if (points < cost) blockers.push('尚欠 ' + (cost - points) + ' 點')
    }
    return {label: trait.name + ' Lv. ' + rank + '/' + trait.maxRank, glyph: ['trait', window.UI_ICONS?.traits?.[id]?.[key]],
      detail: [status, ...blockers, detail].join(' · '),
      disabled: !live || !prerequisiteMet || points < cost || maximum, click: () => {
        const learned=commitNativeTraitTraining(id,key)
        nativeTraitDesk(id, learned ? '' : '未習得：無法確認存檔或配點條件已改變。請重新進入核對。', returnToRoster)
      }}
  })
  const spent = spentNativeTraitPoints(profile, id)
  const budget = nativeTraitBudget(profile,id)
  const summary = '可用 ' + points + ' 點 · 已用 ' + spent + '/' + budget + ' 點 · ' + nativeTraitRule(id)
    + (spent > budget ? '\n舊配點保留，效果照常；免費重置後可按目前等級重新分配。' : '')
  panel(growth.units[id].name + ' · 原作特性', (notice ? notice + '\n' : '') + summary,
    [{label: '返回傭兵資料', cardGroup: 'trait-back', click: () => unitDetail(id, returnToRoster)}, ...options, {
      label: '重置特性', cardGroup: 'trait-reset',
      detail: spent ? '免費重置後可分配 ' + budget + ' 點，只影響呢位傭兵。' : '未用過特性點，毋須重置。',
      disabled: !spent, click: () => confirmNativeTraitReset(id, returnToRoster)
    }], 'squadTab')
}

// Edit only this unit in the saved record. Never announce a refund until its write reads back.
function nativeResetSnapshot(id, allowEmpty = false) {
  try {
    const raw=localStorage.getItem(profileKey),record=JSON.parse(raw)
    const ordered=ranks=>Object.entries(ranks??{}).filter(([,n])=>n>0).sort(([a],[b])=>a.localeCompare(b))
    if (raw===null||raw!==nativeResetSaveBase||!record||(!allowEmpty&&!Object.hasOwn(record.nativeRanks??{},id))||
      JSON.stringify(ordered(readGrowth(record).nativeRanks[id]))!==JSON.stringify(ordered(profile.nativeRanks[id]))) return null
    return raw
  } catch { return null }
}

function commitNativeTraitReset(id, snapshot) {
  if (snapshot===null||nativeResetSnapshot(id)!==snapshot)return null
  const record=JSON.parse(snapshot),refunded=nativeTraitRefund(profile,id)
  delete record.nativeRanks[id]
  if (!writeNativeTraitRecord(record)) return null
  resetNativeTraits(profile,id)
  return refunded
}

function writeNativeTraitRecord(record) {
  const next=JSON.stringify(record)
  try { localStorage.setItem(profileKey,next) } catch { return false }
  try { if(localStorage.getItem(profileKey)!==next)return false } catch { return false }
  nativeResetSaveBase=next
  try { localStorage.setItem(saveTimeKey,String(Date.now())) } catch {}
  if (window.CloudArt?.enabled&&!cloudPushTimer)cloudPushTimer=setTimeout(pushCloudSave,4000)
  return true
}

function commitNativeTraitTraining(id,key) {
  const snapshot=nativeResetSnapshot(id,true)
  if (snapshot===null) return false
  const record=JSON.parse(snapshot),ranks={...profile.nativeRanks[id]}
  const candidate={...profile,nativeRanks:{...profile.nativeRanks,[id]:ranks}}
  if (!trainNativeTrait(candidate,id,key))return false
  record.nativeRanks={...record.nativeRanks,[id]:{...record.nativeRanks?.[id],[key]:ranks[key]}}
  if (nativeResetSnapshot(id,true)!==snapshot||!writeNativeTraitRecord(record))return false
  profile.nativeRanks[id]=ranks
  return true
}

function confirmNativeTraitReset(id, returnToRoster = barracks) {
  const spent = spentNativeTraitPoints(profile, id)
  if (!spent) return nativeTraitDesk(id, '', returnToRoster)
  const snapshot=nativeResetSnapshot(id)
  const name = growth.units[id].name
  panel('重置「' + name + '」的特性？',
    '此操作會清除該傭兵的所有原作特性等級。重置後可重新分配 ' + nativeTraitBudget(profile,id) + ' 點。重置免費，不影響等級、天賦或裝備。', [
      {label: '取消', click: () => nativeTraitDesk(id, '', returnToRoster)},
      {label: '確認重置', cardGroup: 'trait-reset-confirm', click: () => {
        const refunded=commitNativeTraitReset(id,snapshot)
        if(refunded===null)return nativeTraitDesk(id,'未重置：未能確認本機存檔，或存檔已在另一分頁更新。請重新載入核對。',returnToRoster)
        nativeTraitDesk(id, '特性已重置，退還 ' + refunded + ' 點。', returnToRoster)
      }}
    ], 'squadTab')
}

function inactiveTroopSlots(id) {
  if(!Object.hasOwn(profile.roster,id))return [];
  const loadout=equippedLoadout(profile,id);
  return Object.keys(gearSlots).flatMap(slot=>{
    const itemId=loadout?.[slot],item=growth.equipment[itemId];
    return item&&item.slot===slot&&!equipmentApplies(profile,item,itemId,id)?[[slot,itemId,item.name]]:[];
  });
}
function releaseInactiveTroopGear(id, expected) {
  if(JSON.stringify(inactiveTroopSlots(id))!==JSON.stringify(expected)||!expected.length)return false;
  const before=profile.troopGear[id],after={...before};
  for(const [slot] of expected)delete after[slot];
  try {
    if(localStorage.getItem(profileKey)!==nativeResetSaveBase)return false;
    profile.troopGear[id]=after;
    const raw=JSON.stringify(profile);
    localStorage.setItem(profileKey,raw);
    nativeResetSaveBase=raw;
  } catch {profile.troopGear[id]=before;return false}
  try{localStorage.setItem(saveTimeKey,String(Date.now()))}catch{}
  if(window.CloudArt?.enabled&&!cloudPushTimer)cloudPushTimer=setTimeout(pushCloudSave,4000);
  return true;
}
function inactiveTroopGearDesk(id, back){
  const expected=inactiveTroopSlots(id);
  if(!expected.length)return back();
  const title='卸下未生效裝備';
  panel(title,expected.map(([slot,,name])=>gearSlots[slot]+' · '+name).join('\n')+
    '\n只卸下呢啲未生效嘅裝備，放返做可用存貨；唔會出售，亦唔會改動其他裝備。',
    [{label:'先保留裝備',click:back},{label:'確認卸下 '+expected.length+' 件',click:()=>{
      if(mode!=='roster'||get('panelTitle').textContent!==title)return;
      if(releaseInactiveTroopGear(id,expected)){back();return}
      panel('未有卸下裝備','裝備或本機存檔已更新。請先核對目前狀態。',[{label:'返回裝備欄',click:back}],'squadTab');
    }}],'squadTab');
}
function troopEquipment(id, slot, returnToRoster = barracks, restore = null) {
  mode = 'roster'
  if (slot) {
    const sheet = get('actions').closest('.sheet')
    const choices = equipmentChoices(id, item => {
      const active = document.activeElement
      troopEquipment(id, slot, returnToRoster, {
        item, scrollTop: sheet.scrollTop,
        focused: active?.dataset.equipItem === String(item)
      })
    }, slot)
    const current = growth.equipment[equippedLoadout(profile,id)?.[slot]]
    panel(growth.units[id].name + ' · ' + gearSlots[slot], '銀兩 ' + profile.silver +
      '\n目前：' + (current?.name ?? '空位') + (choices.length ? '' : '\n暫時未有合用裝備'),
      [{label: '返回裝備欄', click: () => troopEquipment(id, null, returnToRoster)}, ...choices], 'squadTab')
    const buttons = get('actions').children
    for (let i=0; i<choices.length; i++) buttons[i+1].dataset.equipItem = String(choices[i].item)
    if (restore) {
      sheet.scrollTop = restore.scrollTop
      if (restore.focused) {
        const target = [...buttons].find(button => button.dataset.equipItem === String(restore.item))
        if (target && !target.disabled) target.focus({preventScroll: true})
        else {
          // A formerly equipped, low-level item can become disabled on removal.
          // Leave keyboard focus at the sheet rather than jumping past the visible list.
          sheet.tabIndex = -1
          sheet.focus({preventScroll: true})
        }
      }
    }
    return
  }
  const loadout = equippedLoadout(profile, id)
  const inactive=inactiveTroopSlots(id);
  const slots = Object.entries(gearSlots).map(([key, label]) => ({
    label, item: loadout?.[key], detail: (growth.equipment[loadout?.[key]]?.name ?? '空位')+
      (inactive.some(([slot])=>slot===key)?'（未生效）':''),
    click: () => troopEquipment(id, key, returnToRoster)
  }))
  panel(growth.units[id].name + ' · 裝備', '銀兩 ' + profile.silver,
    [{label: '自動裝備', detail: '用背包入面最好又合用嘅裝備', click: () => autoEquipAll([id], () => troopEquipment(id, null, returnToRoster))},
      ...(inactive.length?[{label:'卸下未生效裝備',detail:inactive.length+' 件 · 可先查閱，唔會自動卸下',
        click:()=>inactiveTroopGearDesk(id,()=>troopEquipment(id,null,returnToRoster))}]:[]),
      ...slots, {label: '返回傭兵資料', click: () => unitDetail(id, returnToRoster)}], 'squadTab')
}

function fusionHall() {
  recipeDesk('monster')
}

function recipeDesk(section) {
  mode = 'fusion'
  const choices = growth.recipes.filter(recipe => recipe.section === section).map(recipe => ({
    label: growth.units[recipe.result].name, unit: recipe.result,
    detail: fusionBlock(profile, recipe) || (recipe.awakening ? '材料已齊，可以覺醒' : '材料已齊，可以合成'),
    click: () => fusionDetails(recipe, () => recipeDesk(section))
  }))
  if (section === 'monster') {
    choices.push({label: '向浩俊換領封印書', click: exchangeDesk},
      {label: '印度轉職', click: () => recipeDesk('india')},
      {label: '明王轉職', detail: '須彌山明王的使者：覺醒凶獸加小精靈轉職做明王', click: () => recipeDesk('myeongwang')},
      {label: '傳說將帥', click: () => recipeDesk('legend')})
  }
  choices.push({label: '返回訓練所', click: () => trainingHall(0)})
  const title = section === 'celestial' ? '神獸培養與天王合成' : section === 'legend' ? '傳說將帥' : section === 'india' ? '印度轉職' : section === 'myeongwang' ? '明王轉職' : '合成怪物'
  panel(recipeSections[section] + ' · ' + title, '', choices, 'fusionTab')
}

function materialText(items) {
  return items.map(item => fusionItems[item.id] + '　' + fusionItemCount(profile, item.id) + '/' + item.quantity)
}

function recipeUses(id) {
  return growth.recipes.filter(recipe => recipe.units.includes(id)).map(recipe => ({
    label: '查看' + growth.units[recipe.result].name + '配方', unit: recipe.result,
    click: () => fusionDetails(recipe, () => Object.hasOwn(profile.roster, id) ? unitDetail(id) : unitGuide(id))
  }))
}

function unitGuide(id, back = barracks) {
  const source = promotionSources[id]
  const recipe = growth.recipes.find(entry => entry.result === id)
  const recruit = recruitStock.soldier.find(entry => entry.id === id)
  const choices = []
  if (source) {
    const route = growth.promotions[source]
    choices.push({label: growth.units[source].name, unit: source,
      detail: [promotionLabels[route.kind], route.level && 'Lv. ' + route.level,
        route.credit && '信用 ' + route.credit, ...materialText(route.items)].filter(Boolean).join(' · '),
      click: () => Object.hasOwn(profile.roster, source) ? unitDetail(source) : unitGuide(source, () => unitGuide(id, back))})
  }
  if (recipe) choices.push({label: '查看配方', click: () => fusionDetails(recipe, () => unitGuide(id, back))})
  if (recruit) choices.push({label: '前往' + troopNations[recruit.nation] + '招募', click: () => recruitHall('soldier', recruit.nation)})
  choices.push({label: '返回', click: back})
  mode = 'roster'
  panel(growth.units[id].name + ' · 技能同取得方法', pendingSkillLines(id).join('\n'), choices, 'squadTab')
  showSkillList(id)
}

function supplyOption(target, back) {
  if (!trainingRules[target].items.some(item => !['3506', '4533'].includes(item.id) &&
    fusionItemCount(profile, item.id) < item.quantity)) return
  const selected = profile.trainingOrder === target
  return {label: selected ? '已接軍需訓練' : '接軍需訓練', detail: '完成高階傳送戰可領取呢條路線欠缺嘅轉職道具',
    disabled: selected, click: () => {
      profile.trainingOrder = target
      save()
      back()
    }}
}

function fusionDetails(recipe, back = () => recipeDesk(recipe.section)) {
  mode = 'fusion'
  const {result, units, items} = recipe
  const materials = [...materialText(items)]
  if (recipe.awakening) materials.unshift('須彌山 · 帝釋天的使者。覺醒保留本作等級與合用裝備，原形特性唔轉去新特性頁。欠料可接本作軍需訓練。')
  else if (recipe.section === 'celestial') materials.unshift(units.length
    ? '確認合成會用掉 Lv. ' + recipe.unitLevel + ' ' + units.map(id=>growth.units[id].name).join('、') + '。新兵員由 Lv. 1 開始，出戰名單會更新。'
    : '石像同根源可以從軍需訓練取得；封印書可以向浩俊換領。')
  if (result==='T121') materials.unshift('《巨商》原作梵天使者配方。萬里商途：封印書向浩俊換領，其餘四種可接軍需訓練，贏高階傳送戰取得。')
  if (result==='D56') materials.unshift('《巨商》原作合成材料；本作沿用凶獸信用門檻。兇獸之魂可獵大屯山藏身處嘅饕餮，封印書可向浩俊換領。')
  if (recipe.credit) materials.push('信用　' + creditLevel(profile) + '/' + recipe.credit)
  const blocker = fusionBlock(profile, recipe)
  const choices = [
    {label: (recipe.awakening ? '確認 ' : recipe.section === 'monster' ? '合成' : '轉職為') + growth.units[result].name,
      detail: blocker || (recipe.awakening ? '先核對會保留同重置嘅資料' : '消耗指定成員同道具'), unit: result,
      disabled: Boolean(blocker), click: () => {
        if (recipe.awakening || recipe.section === 'celestial') return confirmCelestialFusion(recipe, back)
        if (combine(profile, recipe)) { save(); unitDetail(result) }
      }}
  ]
  const toRecipe = () => fusionDetails(recipe, back)
  for (const item of items) {
    const have = fusionItemCount(profile, item.id)
    if (have >= item.quantity) continue
    const detail = '仲欠 ' + (item.quantity - have) + ' 個（' + have + '/' + item.quantity + '）'
    const name = fusionItems[item.id] ?? item.name ?? item.id
    if (item.id === '3506') {
      choices.push({label:'向浩俊換領封印書', item:item.id, detail, click:() => exchangeDesk(toRecipe, item.id)})
      continue
    }
    const sources = itemSources(item.id)
    if (sources.length) {
      const route = {id:'item-'+item.id, title:name, monsters:sources.map(source => ({...source, quantity:1})), returnTo:toRecipe}
      choices.push({label:'去打' + name, item:item.id, detail, click:() => expeditionDesk(route)})
    }
  }
  for (const id of units) {
    const hasUnit = Object.hasOwn(profile.roster, id)
    choices.push({label: growth.units[id].name, unit: id,
      detail: (hasUnit ? '已持有 · Lv. ' + unitLevel(profile, id) : '未取得') +
        (recipe.unitLevel ? ' · 需要 Lv. ' + recipe.unitLevel : ''),
      click: () => hasUnit ? unitDetail(id) : unitGuide(id, () => fusionDetails(recipe, back))})
  }
  const order = supplyOption(recipe.result, toRecipe)
  if (order) choices.push(order)
  if (units.some(id => recruitStock.monster.some(entry => entry.id === id) && !Object.hasOwn(profile.roster, id))) {
    choices.push({label: '招募材料怪物', click: () => recruitHall('monster')})
  }
  choices.push({label: '返回', click: back})
  panel(growth.units[result].name + (recipe.awakening ? ' · 覺醒' : ' · 合成'), materials.join('\n'), choices, 'fusionTab')
}

function confirmCelestialFusion(recipe, back) {
  const {result, units, awakening} = recipe
  const names = units.map(id => growth.units[id].name).join('、')
  let summary = names ? '會永久消耗：' + names + '，以及以下道具。' : '確認之後會消耗以下道具。'
  if (awakening) {
    const id = units[0], level = unitLevel(profile, id)
    const removedGear = Object.values(profile.troopGear?.[id] ?? {}).filter(item => !gearFits(result, growth.equipment[item]))
    const budget = earnedTraitPoints(result, level)
    summary = [
      names + ' → ' + growth.units[result].name + '（保留 Lv. ' + level + ' 同經驗）。',
      '現有戰鬥天賦同合用裝備會保留；唔合用嘅裝備會卸下並留喺背包。',
      ...(removedGear.length ? ['將會卸下：' + removedGear.map(item => growth.equipment[item]?.name ?? item).join('、') + '。'] : []),
      '原形特性會重置；新形態按本作規則有 ' + budget + ' 點可以重新分配。',
      '確定之後先會消耗以下道具：'
    ].join('\n')
  }
  panel((awakening ? '確認覺醒 · ' : '確認合成') + growth.units[result].name,
    summary + '\n' + materialText(recipe.items).join('\n'),
    [{label:recipe.awakening ? '確定覺醒' : '確定合成',click:()=>{if(combine(profile,recipe)){save();unitDetail(recipe.result)}else fusionDetails(recipe,back)}},
      {label:awakening ? '唔覺醒，返回' : '唔合成，返回',click:()=>fusionDetails(recipe,back)}],'fusionTab')
}

get('squadTab').addEventListener('click', barracks)
get('bagTab').addEventListener('click', () => lootLedger())
get('storyTab')?.addEventListener('click', questJournal)

function briefing(index) {
  if (index > profile.unlocked) return
  mode = 'briefing'
  freeField = null
  stageIndex = index
  run = null
  const chapter = chapters[index]
  get('routeName').textContent = chapter.name + ' · ' + chapter.title
  get('hud').hidden = true
  get('hint').hidden = true
  const guide = storyMissionGuide(chapter)
  const progress = profile.claimed[index] ? ' · 已完成／可重玩' : ''
  panel(chapter.title, '舊篇故事 · 第 ' + (index+1) + '／' + (chapters.length+coastStory.length) + ' 關 · ' + chapter.name + progress +
    '\n\n戰鬥目標：' + guide.objective + '\n常見敵人：' + guide.mobs + '\n\n' + chapter.story + '\n\n' + chapter.terrain, [
    {label: '進入' + chapter.name, click: start},
    {label: '返回舊篇列表', click: chapterMenu}
  ])
}

function makeActor(sprite, x, y, props = {}) {
  return {sprite, x, y, direction: 0, action: 'idle', clock: 0, cooldown: 0, attack: null, ...props}
}

function updateTroopStats(unit, upgrades = run.upgrades, might = Boolean(run?.buffs?.might)) {
  const form = growth.units[unit.battleId]
  const gear = gearBonuses(profile, unit.unitId ?? unit.battleId, unit.battleId)
  const talents = profile.talents[unit.unitId ?? unit.battleId] ?? {}
  unit.nativeTraits = unit.unitId && unit.unitId !== unit.battleId ? {} : nativeTraitEffects(profile, unit.battleId)
  const attributes = troopAttributes(form, unit.rosterLevel, unit.battleLevel, gear)
  const gwangmokVital = (unit.nativeTraits.AT_GS_GWANGMOK_MAXHP_UP ?? 0) / 100
  const [strength, dexterity, vitality, intelligence] = ['strength', 'dexterity', 'vitality', 'intelligence']
    .map((name, i) => attributes[name] - form.attributes[i])
  unit.attributes = attributes
  const effectiveLevel = Math.min(unit.rosterLevel + unit.battleLevel - 1, growth.levelBonuses.length)
  unit.skillInputs = formDamageInputs(form, effectiveLevel, attributes, gear)
  if (gwangmokVital) {
    attributes.vitality = Math.round(attributes.vitality * (1+gwangmokVital))
    unit.skillInputs.Vital = attributes.vitality
  }
  const bowRank = form.attack === 'arrow' ? upgrades.bowcraft ?? 0 : 0
  const meleeRank = form.attack === 'melee' ? upgrades.vanguard ?? 0 : 0
  unit.sprite = form.sprite
  loadMercenaryArt(form.sprite)
  unit.attackType = unit.battleId === 'V16' ? 'shot' : form.attack
  unit.damageKind = form.damageKind
  unit.basicDamageKind = gear.weaponBasicDamageKind ?? form.damageKind
  const spearContactId = profile.troopGear[unit.unitId ?? unit.battleId]?.weapon
  // A verified equipped spear supplies ordinary ground contact, not the unarmed flame-sting adapter.
  unit.nativeDochulSpearContact = gear.weaponBasicDamageKind === "physical" && (["4127","397","403","409","390","4033"].includes(spearContactId) ||
    unit.attackType === 'stab' && growth.equipment[spearContactId]?.weaponType === "spear")
  // CharInfo: both East Silver and Thunder Lord forms share the native MAGIC2 attack-air flag.
  unit.nativeBasicAir = form.nativeBasicAir === true || (unit.attackType === 'budaFire' &&
    (unit.battleId === 'T8' || unit.battleId === 'T22' || unit.battleId === 'T60' || unit.battleId === 'T68'))
    // CharInfo #100607 / #14387: both native phoenix A1 basics carry ATB_ATTACKAIR.
    || (unit.attackType === 'phoenix' && (unit.battleId === 'U109' || unit.battleId === 'T47'))
  unit.reach = form.reach + bowRank * 22 + meleeRank * 13 + ((unit.nativeTraits.AT_GS_YACHA_ANGER_RANGE_UP ?? 0) + (unit.nativeTraits.AT_SULTANA_ATK_RANGE ?? 0)) * 32
  unit.scale = form.scale
  unit.damage = Math.round(form.damage + (unit.rosterLevel - 1) * .4 + (unit.battleLevel - 1) * 1.4 +
    strength * .4 + intelligence * .2 +
    bowRank * 12 + meleeRank * 15 + gear.damage
  )
  unit.damage = Math.round(unit.damage * (1 + .12 * (upgrades.command ?? 0)))
  unit.skillInputs.AttackPower *= 1 + .12 * (upgrades.command ?? 0)
  if (might) unit.damage = Math.round(unit.damage * 1.25)
  unit.damage = Math.round(unit.damage * (1 + .05 * (talents.arms ?? 0)))
  unit.talentCombo = .1 * (talents.combo ?? 0)
  unit.talentCrit = (talents.crit ?? 0) > 0
  unit.talentRegen = .01 * (talents.regen ?? 0)
  unit.talentRevive = (talents.undying ?? 0) > 0
  unit.skillInputs.AttackPower *= (1 + .05 * (talents.arms ?? 0)) * (might ? 1.25 : 1)
  unit.attackRate = (1 + dexterity * .004) * (1 + .15 * (upgrades.drill ?? 0)) * (1 + .06 * (talents.swift ?? 0))
  unit.mobility = 1 + .18 * (upgrades.march ?? 0)
  unit.gearSpeed = gear.speed
  unit.gearGuard = 100 / (100 + (gear.armor ?? 0) * 2)
  unit.equipmentPhysicalResist = clamp((gear.physical ?? 0) / 100, 0, .65)
  unit.equipmentMagicResist = clamp((gear.magic ?? 0) / 100, 0, .65)
  unit.skillRecovery = .86 ** (upgrades.channel ?? 0) * .95 ** (talents.focus ?? 0)
  unit.skillPower = (1 + .2 * (upgrades.ritual ?? 0)) * (1 + .08 * (talents.mastery ?? 0))
  // 天賦鐵甲同升級卡鐵壁陣：傭兵自己承受傷害減少
  unit.talentGuard = (1 - .05 * (talents.armor ?? 0)) * .88 ** (upgrades.shield ?? 0)
  unit.experienceRate = (1 + .25 * (talents.insight ?? 0)) * (1 + .5 * (upgrades.tactics ?? 0))
  unit.abilities = abilitiesFor(unit.battleId,unit.nativeTraits,effectiveLevel)
  const fireGod = unit.abilities.find(ability => ability.order === 'ORDER_GS_HANGSAM_HWAMUSIN_RECALL')
  if (fireGod) fireGod.range += (unit.nativeTraits.AT_GS_HANGSAM_RECALL_RANGE ?? 0) * 16
  const absorbWind=unit.abilities.find(a=>a.order==='ORDER_GS_DAEWHUI_ABSORBWIND')
  if (absorbWind) absorbWind.range+=(unit.nativeTraits.AT_GS_DAEWHUI_SKILL_DISTANCE_UP??0)*16
  unit.ability = unit.abilities[0] ?? null
  unit.skillReadyAt ??= {}
  unit.inspires = unit.rosterLevel >= 100 && form.skills.includes('ORDER_ATTACKPOWER_UP')
  // 明王被動
  unit.weaponBuff = form.skills.includes('ORDER_GS_HANGSAM_WEAPON_BUFF')
  unit.destroyBlast = form.skills.includes('ORDER_GS_HANGSAM_DESTROY')
  unit.mystery = form.skills.includes('ORDER_GS_YACHA_MYSTERY')
  unit.lightningArrows = form.skills.includes('ORDER_LIGHTNING_ARROW')
  unit.onShotHit = unit.lightningArrows ? enemy => {
    if (!enemy.boss && !enemy.finalBoss && Math.random()<.15) {
      enemy.celestialShockUntil = run.time+3
      run.skillBursts.push({x:enemy.x,y:aimHeight(enemy),kind:'celestialSpark',color:'#c9b8ff',start:run.time,duration:.25})
    }
  } : form.skills.includes('ORDER_DARK_DEBUFF') ? enemy => myeongwangHit(unit, enemy) : null
  unit.physicalGuard = unit.rosterLevel >= 100 && form.skills.includes('ORDER_PHYSICALRESIST_UP')
  unit.magicGuard = unit.rosterLevel >= 100 && form.skills.includes('ORDER_MAGICRESIST_UP')
  // 遊戲化：傭兵體力按局外/局內等級估算，近戰較耐打
  const maxHp = Math.round((113 + vitality * 4 + (unit.battleLevel - 1) * 10 +
    (form.attack === 'melee' ? 70 : 0) + gear.health) * (1 + .08 * (talents.stamina ?? 0)) * (1+gwangmokVital))
  unit.hpBoost = null
  unit.patienceHp = 0
  if (!unit.maxHp) unit.hp = maxHp
  else if (unit.hp > 0) unit.hp = Math.max(1, Math.round(unit.hp * maxHp / unit.maxHp))
  unit.maxHp = maxHp
}

function battlefieldExperience(level) {
  const gained = level - 1
  return 2 * gained * gained + 3 * gained
}

function trainDeployedTroops() {
  for (const ally of run.allies) {
    ally.battleExperience += ally.experienceRate ?? 1
    while (ally.battleExperience >= battlefieldExperience(ally.battleLevel + 1)) {
      ally.battleLevel += 1
      updateTroopStats(ally)
      notifyPromotion(ally)
    }
  }
}

function trialPromotion(unit) {
  const route = growth.promotions[unit.battleId]
  if (!route) return null
  const level = {advancedSoldier: 2, firstPromotion: 4, generalPromotion: 6, factionPromotion: 6,
    awakening: 8, remodel: 8, india: 6}[route.kind]
  return {target: route.target, level}
}

function promoteInBattle(unit) {
  const route = trialPromotion(unit)
  if (!route || unit.battleLevel < route.level) return false
  const target = growth.units[route.target]
  unit.battleId = route.target
  unit.attack = null
  unit.skillReadyAt = {}
  unit.promoteNotified = false
  setAction(unit, 'idle')
  updateTroopStats(unit)
  showBattleToast('轉職 · ' + target.name, unit.ability?.name ?? '普攻強化')
  run.skillBursts.push({x: unit.x, y: unit.y, radius: 56, kind: 'promotion', start: run.time, duration: .8})
  notifyPromotion(unit)
  return true
}

// 傭兵夠級轉職：自動轉職就即刻轉；否則提示，第一次仲會停低講解
function notifyPromotion(unit) {
  const route = trialPromotion(unit)
  if (!route || unit.battleLevel < route.level || unit.promoteNotified || unit.hp <= 0) return
  unit.promoteNotified = true
  if (profile.autoPromote) { promoteInBattle(unit); return }
  const name = growth.units[unit.battleId].name, target = growth.units[route.target].name
  if (!profile.seenPromoteTip && mode === 'play') {
    profile.seenPromoteTip = true
    save()
    mode = 'troop'
    run.troopBackToPause = false
    panel('傭兵可以轉職！', name + ' 夠級轉職做「' + target + '」。\n\n局內轉職係過關嘅關鍵：轉職後攻擊、體力同技能都會大幅提升，' +
      '只維持到今局結束。\n頭像右上角有「轉」字就代表可以轉職，撳頭像就轉。', [
      {label: '即刻轉職', click: () => { mode = 'troop'; promoteInBattle(unit); resume() }},
      {label: '以後夠級自動轉職', detail: '暫停畫面可以隨時改返', click: () => {
        profile.autoPromote = true
        save()
        mode = 'troop'
        promoteInBattle(unit)
        for (const ally of run.allies) { ally.promoteNotified = false; notifyPromotion(ally) }
        resume()
      }},
      {label: '遲啲先', click: resume}])
    return
  }
  showBattleToast(name + ' 可以轉職', '撳頭像轉做' + target)
}

function closeTroop() {
  if (mode !== 'troop' || !run) return
  if (run.troopBackToPause) {
    mode = 'play'
    pause()
  } else resume()
}

function openTroop(unit, backToPause = false) {
  if (mode !== (backToPause ? 'paused' : 'play') || !run.allies.includes(unit)) return
  run.troopBackToPause = backToPause
  mode = 'troop'
  const route = trialPromotion(unit)
  const form = growth.units[unit.battleId]
  const details = ['局內 Lv. ' + unit.battleLevel + ' · 局外 Lv. ' + unit.rosterLevel + ' · 攻擊 ' + unit.damage]
  details.push('普攻射程 ' + unit.reach + ' · 攻速 ' + Math.round(rateOf(unit) * 100) + '%')
  if (unit.nativeTraits?.AT_GS_YACHA_ANGER_HIT_MAXSTACK) {
    details.push('盛怒 · 傷害 +' + Math.round((nativeDamageMultiplier(unit) - 1) * 100) + '%')
  }
  details.push(...pendingSkillLines(unit.battleId))
  if (form.visualPreview) details.push('試玩版轉職造型')
  const choices = []
  if (route) {
    const target = growth.units[route.target]
    choices.push({label: '本局轉職為' + target.name,
      detail: '局內 Lv. ' + route.level + ' · ' + (abilitiesFor(route.target)[0]?.name ?? '強化普攻'),
      disabled: unit.battleLevel < route.level, click: () => {
        if (mode !== 'troop' || unit.battleLevel < route.level) return
        promoteInBattle(unit)
        closeTroop()
      }})
  }
  choices.push({label: backToPause ? '返回暫停選單' : '返回戰鬥', click: closeTroop})
  panel(form.name, details.join('\n') + '\n\n本局轉職只維持到戰鬥結束。', choices)
  showSkillList(unit.battleId, unit.abilities, unit.skillRecovery)
}

const faceSheet = (() => {
  const data = window.UNIT_PORTRAITS
  if (!data) return null
  const image = new Image()
  if (!window.CloudArt?.enabled) image.src = data.src
  return {...data, image}
})()

// Starter portrait is already supported in the private artwork delivery. Job portraits are optional.
const heroLooks = {
  starter:{name:'曹鐵西',mark:'曹',file:'hero-portrait-c0.webp',tone:'#e4bc6d'},
  hunter:{name:'獵人',mark:'獵',file:'hero-portrait-hunter.png',tone:'#adcfe1',cloth:'#304d58',bow:'#aa7949'},
  divineArcher:{name:'神弓',mark:'弓',file:'hero-portrait-divine.png',tone:'#f1b170',cloth:'#723e44',bow:'#e6b369'}
}
const heroFaces = new Map()
function heroLookJob(unit) {
  if (unit && unit === run?.player)
    return run.secondTrial || unit.divineArcher ? 'divineArcher' : run.hunterTrial || unit.hunter ? 'hunter' : 'starter'
  return Object.hasOwn(heroLooks, profile.heroJob) ? profile.heroJob : 'starter'
}

function requestHeroFace(job) {
  if (heroFaces.has(job)) return
  heroFaces.set(job,null)
  artUrl(heroLooks[job].file).then(url => {
    if (!url) return
    const img=new Image()
    img.addEventListener('load',()=>{
      if (img.naturalWidth!==80||img.naturalHeight!==80) return
      heroFaces.set(job,img)
      loadHeroPortraits()
    },{once:true})
    img.src=url
  }).catch(()=>{})
}

function loadHeroPortraits() {
  const careers = new Set([heroLookJob(), heroLookJob(run?.player)])
  for (const job of careers) {
    for (const action of ['idle', 'move', 'attack']) requestSkillArt('localHero-' + job + '-' + action)
  }
  for (const [id,job] of [['portrait',heroLookJob()],['battlePortrait',heroLookJob(run?.player)]]) {
    const icon=get(id), surface=icon.getContext('2d'), look=heroLooks[job]
    requestHeroFace(job)
    requestHeroFace('starter')
    const face=heroFaces.get(job), fallback=heroFaces.get('starter')
    const w=icon.width,h=icon.height
    surface.clearRect(0,0,w,h)
    if (face||fallback) {
      surface.imageSmoothingEnabled=true
      surface.drawImage(face||fallback,0,0,w,h)
    } else {
      surface.fillStyle='#241e1a'
      surface.fillRect(0,0,w,h)
      surface.fillStyle=look.tone
      surface.font='700 '+Math.round(w*.46)+'px system-ui'
      surface.textAlign='center'
      surface.textBaseline='middle'
      surface.fillText('曹',w/2,h/2)
    }
    if (job!=='starter') {
      surface.fillStyle=look.tone
      const size=Math.round(w*.39)
      surface.fillRect(w-size,h-size,size,size)
      surface.fillStyle='#201b16'
      surface.font='700 '+Math.round(size*.76)+'px system-ui'
      surface.textAlign='center'
      surface.textBaseline='middle'
      surface.fillText(look.mark,w-size/2,h-size/2)
    }
    icon.dataset.heroJob=job
    icon.dataset.portrait=face?'original':job==='starter'?'initial':'job-mark'
    icon.setAttribute('aria-label',look.name+'大頭像')
  }
}

const portraitRenderTarget = new WeakMap()
function drawLocalKingPortrait(canvas, unit, queue = false) {
  portraitRenderTarget.set(canvas, unit)
  const exactKey=unit==='M63'?'localHookPirateFace':unit==='H45'?'localFireLizardFace':unit==='T89'?'localHangsammFace':unit==='H46'?'localWaterHunterFace':unit==='T87'?'localBaseYachaFace':null
  const exact=exactKey ? art[exactKey] : null
  if (exact?.frames[unit] && queue && !exact.bitmaps) requestSkillArt(exactKey)?.then(()=>{
    if (canvas.isConnected && exact.bitmaps && portraitRenderTarget.get(canvas) === unit) drawLocalKingPortrait(canvas,unit,false)
  })
  const key = exact?.frames[unit] && exact.bitmaps ? exactKey
    : art.localOriginalMenuFaces?.frames[unit] ? 'localOriginalMenuFaces'
    : art.localAwakenedKundariFace?.frames[unit] ? 'localAwakenedKundariFace'
    : art.localAwakenedYamantakaFace?.frames[unit] ? 'localAwakenedYamantakaFace'
    : art.localYamantakaFace?.frames[unit] ? 'localYamantakaFace'
    : art.localWindBeeFace?.frames[unit] ? 'localWindBeeFace'
    : art.localAwakenedDollFace?.frames[unit] ? 'localAwakenedDollFace'
    : art.localDollFace?.frames[unit] ? 'localDollFace'
    : art.localIceGolemFace?.frames[unit] ? 'localIceGolemFace'
    : art.localNahanFace?.frames[unit] ? 'localNahanFace'
    : art.localFireDragonFace?.frames[unit] ? 'localFireDragonFace'
    : art.localAwakenedDochulFace?.frames[unit] ? 'localAwakenedDochulFace'
    : art.localIceGunggiFace?.frames[unit] ? 'localIceGunggiFace'
    : art.localGunggiFace?.frames[unit] ? 'localGunggiFace'
    : art.localDochulFace?.frames[unit] ? 'localDochulFace'
    : art.localTwinBladeFace?.frames[unit] ? 'localTwinBladeFace'
    : art.localSnowSpiritFace?.frames[unit] ? 'localSnowSpiritFace'
    : art.localDokjoFace?.frames[unit] ? 'localDokjoFace'
    : art.localTauFace?.frames[unit] ? 'localTauFace'
    : art.localTribalElderFace?.frames[unit] ? 'localTribalElderFace'
    : art.localGapmaFace?.frames[unit] ? 'localGapmaFace'
    : art.localHaetaeFace?.frames[unit] ? 'localHaetaeFace'
    : art.localKundariFamilyFaces?.frames[unit] ? 'localKundariFamilyFaces'
    : art.localAwakenedBeastPortraits?.frames[unit] ? 'localAwakenedBeastPortraits'
    : awakenedCelestialAffinity.has(unit) ? 'localAwakenedKingPortraits' : 'localKingPortraits'
  const atlas = art[key]
  const crop = atlas?.frames[unit]
  if (!crop) return false
  const [page, sx, sy, w, h] = crop
  const paint = () => {
    if (portraitRenderTarget.get(canvas) !== unit || (atlas !== exact && exact?.bitmaps)) return false
    const image = atlas.bitmaps?.[page]
    if (!image) return false
    const surface = canvas.getContext('2d')
    surface.clearRect(0, 0, canvas.width, canvas.height)
    surface.imageSmoothingEnabled = false
    surface.drawImage(image, sx, sy, w, h, 0, 0, canvas.width, canvas.height)
    canvas.dataset.originalPortrait = unit
    return true
  }
  if (paint()) return true
  if (queue) requestSkillArt(key)?.then(() => { if (canvas.isConnected) paint() })
  return false
}

function drawUnitFace(canvas, unit) {
  if (drawLocalKingPortrait(canvas, unit, true)) return true
  const spot = faceSheet?.units[unit]
  if (!spot || !faceSheet.image.complete || !faceSheet.image.naturalWidth) return false
  const surface = canvas.getContext('2d')
  surface.clearRect(0, 0, canvas.width, canvas.height)
  surface.imageSmoothingEnabled = false
  const cell = faceSheet.cell
  surface.drawImage(faceSheet.image, spot[0] * cell, spot[1] * cell, cell, cell, 0, 0, canvas.width, canvas.height)
  return true
}

function drawUnitPortrait(portrait, unit, fill = 78) {
  if (drawLocalKingPortrait(portrait, unit, true)) return true
  const spec = growth.units[unit]
  const atlas = art[spec.sprite]
  const icon = portrait.getContext('2d')
  const half = portrait.width / 2
  icon.clearRect(0, 0, portrait.width, portrait.height)
  if (unit==='T121' || celestialForms[unit]) {
    drawCelestialPiece(unit,half,half,portrait.width / 60,icon)
    return true
  }
  if (!atlas || atlas.lazy) {
    frame('mercenaryPreview', spec.sprite, half, half, 1.3 * portrait.width / 96, false, icon)
    return false
  }
  const index = atlas.actions.idle[0][packedDirection[0]]
  const [, , , width, height, left, top] = atlas.frames[index]
  const bust = fill === 'bust'
  const scale = bust ? portrait.height / Math.max(1, height * .62) : fill * portrait.width / 96 / Math.max(1, width, height)
  const x = half - (left - atlas.anchor[0] + width / 2) * scale
  const y = bust ? portrait.height * .06 - (top - atlas.anchor[1]) * scale : half - (top - atlas.anchor[1] + height / 2) * scale
  drawTroopForm(unit, spec.sprite, index, x, y, scale, false, 0, icon)
  return true
}

// 原作音效對應（音效及配樂索引）
const sound = (key, volume) => key && window.GameAudio?.sfx(key, volume)
const bgm = (key, loop = true) => window.GameAudio?.music(key, loop)
const fieldMusic = {366: 'battle', 5: 'gosu', 6: 'gosu', 7: 'gosu', 1: 'gosu', 45: 'sea', 22: 'sea', 13: 'battle', 19: 'battle', 23: 'muryung', 121: 'muryung', 61: 'muryung', 47: 'muryung', 52: 'muryung', 93: 'muryung', 94: 'gosu', 95: 'sea', 96: 'sea', 97: 'gosu', 30: 'gosu', 31: 'gosu', 32: 'muryung', 42: 'muryung', 170: 'battle'}
const attackSounds = {iceGunggiBasic:'arrow',gunggiBasic:'arrow',melee: 'sword', arrow: 'arrow', thunder: 'arrow', jumong: 'arrow', dart: 'arrow', needle: 'arrow', windBeeNeedle:'arrow', elderCactus:'arrow',
  shot: 'gun', farangi: 'gun', cannon: 'gun', cannonJ: 'gun', catapult: 'stone', stab: 'spear', turtle: 'gun',
  snowSpiritBasic:'magic4c', budaFire: 'magic6c', paralysis: 'magic4c', iceGolem: 'magic4c', quake: 'quake', fireDragon: 'magic6c', phoenix: 'magic6c', poisonIce: 'magic4c'}
function skillSound(order) {
  if (/HEAL/.test(order)) return 'heal'
  if (/CLON/.test(order)) return 'clone'
  if (/QUAKE|EARTHQUAKE|GROUNDEXP|STONE/.test(order)) return 'quake'
  if (/LIGHTNING|THUNDER/.test(order)) return 'lightning'
  if (/NOVA/.test(order)) return 'nova'
  if (/TORNADO/.test(order)) return 'tornado'
  if (/MAGIC4C|ICE/.test(order)) return 'magic4c'
  if (/SPEAR/.test(order)) return 'spearHit'
  if (/JUMONG|NEEDLE|AIR_BULLET/.test(order)) return 'arrowHit'
  if (/UP$|EXTINGUISH/.test(order)) return 'justice'
  return 'bomb'
}

function syncSoundToggle() {
  const button = get('soundToggle'), state = window.GameAudio?.settings
  if (!button || !state) return
  button.textContent = state.music ? '♪' : state.sound ? '♩' : '✕'
  button.title = state.music ? '配樂＋音效' : state.sound ? '只開音效' : '靜音'
  button.setAttribute('aria-label', state.music ? '聲音：配樂和音效開啟，按下切換為只有音效' : state.sound ? '聲音：只有音效，按下切換為靜音' : '聲音：靜音，按下開啟配樂和音效')
  button.dataset.off = String(!state.sound)
}
get('soundToggle')?.addEventListener('click', () => {
  const state = window.GameAudio?.settings
  if (!state) return
  if (state.music) window.GameAudio.setOption('music', false)
  else if (state.sound) window.GameAudio.setOption('sound', false)
  else { window.GameAudio.setOption('sound', true); window.GameAudio.setOption('music', true) }
  syncSoundToggle()
})
syncSoundToggle()

function updateFieldSquad() {
  const strip = get('fieldSquad')
  const control = get('squadHudToggle')
  const available = mode === 'play' && run.allies.length > 0
  const expanded = available && !profile.compactSquadHud
  setHudHidden(control, !available)
  // Retain critical party information without rendering portraits in compact mode.
  let lowCount=0,downCount=0
  if(available&&!expanded)for(const ally of run.allies){
    if(ally.downedAt!=null||ally.hp<=0)downCount++
    else if(ally.maxHp>0&&ally.hp/ally.maxHp<.35)lowCount++
  }
  const compactStatus=[lowCount?'危'+lowCount:'',downCount?'倒'+downCount:''].filter(Boolean).join('／')
  const compactLabel='隊伍'+(compactStatus?' · '+compactStatus:'')
  if(control.textContent!==compactLabel)control.textContent=compactLabel
  const description=[lowCount?lowCount+' 位傭兵體力不足':'',downCount?downCount+' 位傭兵已倒下':''].filter(Boolean).join('，')
  if(description){if(control.getAttribute('aria-description')!==description)control.setAttribute('aria-description',description)}
  else if(control.hasAttribute('aria-description'))control.removeAttribute('aria-description')
  const state = String(expanded)
  if (control.getAttribute('aria-expanded') !== state) {
    control.setAttribute('aria-expanded', state)
    const action = expanded ? '收起出戰隊伍' : '展開出戰隊伍'
    control.setAttribute('aria-label', action)
    control.title = action
  }
  const hidden = !expanded
  const restoreCollapse = hidden && !strip.hidden && mode === 'play' && strip.contains(document.activeElement)
  if (strip.hidden !== hidden) strip.hidden = hidden
  if (strip.hidden) {
    if (restoreCollapse) (available ? control : get('pause')).focus({preventScroll: true})
    return
  }
  let cards = run.squadHudCards
  const rebuild = !cards || cards.length !== run.allies.length || run.allies.some((ally, i) =>
    cards[i].ally !== ally || cards[i].battleId !== ally.battleId)
  const refreshArt = rebuild || (run.squadArtPending && run.time >= run.squadArtRetry)
  if (rebuild) {
    const focusedAlly = strip.contains(document.activeElement)
      ? cards?.find(card => card.button === document.activeElement)?.ally : null
    strip.dataset.rows = run.allies.length > 6 ? '2' : '1'
    strip.style.setProperty('--cols', String(run.allies.length > 6 ? Math.ceil(run.allies.length / 2) : run.allies.length))
    cards = run.squadHudCards = run.allies.map(ally => {
      const route = trialPromotion(ally)
      const ready = Boolean(route && ally.battleLevel >= route.level)
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.ready = String(ready)
      button.setAttribute('aria-label', growth.units[ally.battleId].name + ' 戰 Lv.' + ally.battleLevel + (ready ? ' 可轉職' : ''))
      const face = document.createElement('canvas')
      const level = document.createElement('b')
      level.className = 'lv'
      level.textContent = ally.battleLevel
      const bar = document.createElement('i')
      bar.className = 'hp'
      const fill = document.createElement('i')
      bar.append(fill)
      button.append(face, level, bar)
      const badge = document.createElement('em')
      badge.textContent = '轉'
      if (ready) button.append(badge)
      button.addEventListener('click', () => openTroop(ally))
      return {ally, battleId: ally.battleId, battleLevel: ally.battleLevel, button, face, fill, level, badge}
    })
    strip.replaceChildren(...cards.map(card => card.button))
    if (focusedAlly) (cards.find(card => card.ally === focusedAlly)?.button ?? control).focus({preventScroll: true})
  }

  // Keep the touch/click target and keyboard focus while late portraits are retried.
  if (refreshArt) {
    run.squadArtPending = false
    run.squadArtRetry = run.time + 1
    cards.forEach(({ally, face}) => {
      face.width = face.height = 80
      if (!drawUnitFace(face, ally.battleId)) {
        face.width = face.height = 96
        drawUnitPortrait(face, ally.battleId, 'bust')
        if (faceSheet?.units[ally.battleId]) run.squadArtPending = true
      }
    })
  }
  for (const card of cards) {
    const {ally, button, fill, level, badge} = card
    if (card.battleLevel !== ally.battleLevel) {
      // Mid-tap levels should update the original button, not replace its touch target.
      card.battleLevel = ally.battleLevel
      level.textContent = ally.battleLevel
      const route = trialPromotion(ally)
      const ready = Boolean(route && ally.battleLevel >= route.level)
      button.dataset.ready = String(ready)
      button.setAttribute('aria-label', growth.units[ally.battleId].name + ' 戰 Lv.' + ally.battleLevel + (ready ? ' 可轉職' : ''))
      if (ready && !badge.parentNode) button.append(badge)
      else if (!ready && badge.parentNode) badge.remove()
    }
    const downed = ally.downedAt != null
    const downChanged = card.downed !== downed
    if (downChanged) { card.downed = downed; button.dataset.down = String(downed) }
    if (!downChanged && card.hp === ally.hp && card.maxHp === ally.maxHp) continue
    card.hp = ally.hp; card.maxHp = ally.maxHp
    const ratio = clamp(ally.hp / ally.maxHp, 0, 1)
    const width = (ratio * 100).toFixed(1) + '%'
    const low = String(ratio < .35)
    if (fill.style.width !== width) fill.style.width = width
    if (fill.dataset.low !== low) fill.dataset.low = low
    // Read on focus, not as a noisy live announcement on every battle frame.
    const hpText = Math.ceil(clamp(ally.hp, 0, ally.maxHp)) + '／' + Math.ceil(ally.maxHp)
    const description = '體力 ' + hpText + (downed ? ' · 已倒下' : low === 'true' ? ' · 體力不足' : '')
    if (card.description !== description) {
      card.description = description
      button.setAttribute('aria-description', description)
    }
  }
}

function practiceDesk() {
  mode = 'recruit'
  const names = profile.squad.slice(0, squadLimitFor(profile,false)).map(id => growth.units[id].name)
  panel('漢陽練習場', '用現有裝備同出戰陣容測 30 秒。靶唔會反擊，不計物品消耗、經驗或任務。' +
    '\n隊伍：' + (names.join('、') || '只出主角') + '。', [
    {label:'測試地面輸出', detail:'單一地面靶 · 無基礎抗性', click:()=>startPractice('ground')},
    {label:'測試對空輸出', detail:'單一飛行靶 · 只有對空招式打到', click:()=>startPractice('air')},
    {label:'返回漢陽訓練所', click:()=>trainingHall(0)}
  ],'squadTab')
}

function startPractice(type) {
  if (type !== 'ground' && type !== 'air') return
  freeField = null
  stageIndex = 0
  start(false,null,false,type)
}

function makePracticeTarget(type) {
  const sprite = type === 'air' ? 'caveBat' : 'valleyTiger'
  loadMercenaryArt(sprite)
  return makeActor(sprite,64,-7,{enemy:true, practiceDummy:true, airHeight:type==='air'?52:0,
    hp:500000, maxHp:500000, speed:0, reach:0, damage:0, cooldown:Infinity})
}

function recordPracticeDamage(target, label, dealt) {
  // 只計靶件；上限係靶當時剩餘體力，唔會將溢出傷害當成有效命中。
  if (!run.practice || !target.practiceDummy) return
  const hits = run.practice.hits
  const key = label || '普攻／未標明'
  const part = hits.get(key) ?? {damage:0,hits:0}
  part.damage += dealt;part.hits += 1
  hits.set(key,part)
  run.practice.damage += dealt
}

function practiceResult(details = false) {
  const practice = run.practice
  const seconds = Math.min(practiceSeconds,run.time)
  const fmt = n=>Math.round(n).toLocaleString('zh-HK')
  const rows = [...practice.hits].sort((a,b)=>b[1].damage-a[1].damage)
  const summary = (practice.type==='air'?'對空':'地面') + ' · ' + seconds.toFixed(1) + ' 秒 · 傷害 ' +
    fmt(practice.damage) + ' · 每秒 ' + fmt(seconds > 0 ? practice.damage / seconds : 0) +
    '\n\n' + (rows.length ? (details ? rows : rows.slice(0,5)).map(([name,r])=>name+'　'+fmt(r.damage)+'（'+fmt(r.hits)+' 次）').join('\n') : '冇命中。')
  panel('輸出測試結果',summary,[
    ...(rows.length>5 ? [{label:details?'收起招式明細':'睇晒招式明細',click:()=>practiceResult(!details)}] : []),
    {label:'用同一陣容再測',click:()=>startPractice(practice.type)},
    {label:practice.type==='air'?'改測地面':'改測對空',click:()=>startPractice(practice.type==='air'?'ground':'air')},
    {label:'返回練習場選單',click:()=>{enterTown();practiceDesk()}},
    {label:'返村換裝備或陣容',click:enterTown}
  ])
}

function start(hunterTrial = false, coastMission = null, secondTrial = false, practiceType = null) {
  prepareSkillArt()
  hunterTrial = hunterTrial === true
  const divineArcher = secondTrial || (!hunterTrial && profile.heroJob === 'divineArcher')
  const hunter = divineArcher || (!hunterTrial && profile.heroJob === 'hunter')
  const divineBowEquipped = secondTrial || (divineArcher && profile.equippedGear.weapon === divineBowId && heroGearFits(profile, divineBow))
  const hunterBowEquipped = !divineBowEquipped && hunter && profile.equippedGear.weapon === hunterBowId && heroGearFits(profile, hunterBow)
  const isolated = hunterTrial || secondTrial || Boolean(coastMission || practiceType)
  const questStart = isolated ? {board: {}} : snapshotQuestProgress()
  const chapter = practiceType ? practiceGround : secondTrial ? divineArcherGround : hunterTrial ? hunterTrainingGround : coastMission ?? freeField ?? chapters[stageIndex]
  const gear = gearBonuses(profile)
  if (hunterTrial && profile.equippedGear.weapon === oldCatDollId && heroGearFits(profile, oldCatDoll)) gear.damage -= oldCatDoll.stats.damage
  if (hunterTrial && profile.equippedGear.weapon === hunterBowId) gear.damage -= hunterBow.stats.damage
  if (secondTrial) gear.damage += divineBow.stats.damage - (gear.weaponDamage ?? 0)
  // OpenRoad projection of native C02 gear; leave scripted promotion trials on their baseline.
  const hwarang = {}
  if (!hunterTrial && !secondTrial && profile.heroJob === 'hunter') {
    for (const item of hwarangGear) {
      if (profile.equippedGear[item.slot] !== item.id || !heroGearFits(profile, item)) continue
      for (const [stat,value] of Object.entries(item.stats)) hwarang[stat] = (hwarang[stat] ?? 0) + value
    }
  }
  const cowhideDefense = !hunterTrial && !secondTrial && profile.equippedGear.body === cowhideArmorId &&
    heroGearFits(profile, {id:cowhideArmorId,level:cowhideArmor.level}) ? cowhideArmor.stats.armor : 0
  const ringItem = heroGear.find(item => item.slot === 'ring' && item.id === profile.equippedGear.ring)
  const ring = heroRingEffects(!hunterTrial && !secondTrial && ringItem && heroGearFits(profile,ringItem) ? ringItem : null)
  const heroSkillCooldown = 1 - ring.cooldownReduction
  const heroMaxHp = 100 + gear.health + (hwarang.vitality ?? 0) + ring.health
  const might = !isolated && profile.mall.might > 0
  const deployed = profile.squad.slice(0, squadLimitFor(profile, !isolated))
  const rationCost=!isolated&&northBanditField(freeField)&&rationPracticeActive(freeField.rationQuest)?rationPracticeCost(deployed):null
  if(freeField?.rationQuest)delete freeField.rationQuest
  const westRoadChoice=!isolated&&westRoadField(freeField)&&westRoadChoicePending(activeHunt(),freeField?.westRoadChoice)?freeField.westRoadChoice:null
  if(freeField?.westRoadChoice)delete freeField.westRoadChoice
  const wokouCrewChoice=!isolated&&wokouField(freeField)&&wokouCrewPending(activeHunt(),freeField?.wokouCrewChoice)?freeField.wokouCrewChoice:null
  if(freeField?.wokouCrewChoice)delete freeField.wokouCrewChoice
  const levelLesson=!isolated&&northBanditField(freeField)&&levelLessonNeedsHunt(freeField?.levelLesson)?freeField.levelLesson:null
  if(freeField?.levelLesson)delete freeField.levelLesson
  const offsets = deployed.map((_, i) => {
    const ring = i < 6 ? 0 : 1, count = ring ? deployed.length - 6 : Math.min(6, deployed.length)
    const angle = ((ring ? i - 6 : i) / count) * Math.PI * 2 + Math.PI / 2 + ring * .5
    const radius = 38 + ring * 30
    return [Math.round(Math.cos(angle) * radius), Math.round(Math.sin(angle) * radius * .78)]
  })
  run = {
    questStart, hunterTrial, secondTrial, coastMission, isolated, rationCost, westRoadChoice, wokouCrewChoice, levelLesson,
    practice: practiceType ? {type:practiceType, damage:0, hits:new Map()} : null,
    time: 0, nextWave: practiceType || chapter.studyDrill ? Infinity : .5, bossSpawned: false, bossBeaten: false, kills: 0,
    hunt: isolated || !huntFieldFits(activeHunt(),freeField) ? null : activeHunt(),
    banditCharmPack:!isolated&&northBanditField(freeField)&&banditCharmIsOn(),
    wokouTrail:!isolated&&wokouField(freeField)&&activeHunt()?.id===50010&&!questStatus(activeHunt()).done ? {step:profile.wokouTrailSeen?1:0} : null,
    shoreCaptain:!isolated&&westShoreField(freeField)&&activeHunt()?.id===50013&&!questStatus(activeHunt()).done ? {engaged:false} : null, survival: freeField ? {wave: -1, nextElite: 0, elites: 0, spawnCursor: 0} : null,
    sideHunt: !isolated && profile.sideState === 'accepted',
    trainingOrder: freeField ? profile.trainingOrder : null,
    level: 1, xp: 0, nextLevel: 8, haste: 1 + (hwarang.dexterity ?? 0) * .004 + ring.haste, gather: 92,
    speed: 181 + gear.speed, split: 0, splash: 76, critChance: 0, guard: 1, pierce: 0,
    upgrades: {}, lastOffers: [], deployedIds: [...deployed],
    buffs: isolated ? {} : Object.fromEntries(mallCatalog.filter(entry => entry.runs && profile.mall[entry.key] > 0).map(entry => [entry.key, true])),
    marks: chapter.markers.map(([x, y]) => ({x, y, active: false})),
    dispatch: chapter.dispatch ? {runner:null,outcome:null} : null,
    twinGate: chapter.twinGate ? {guards:[],defeated:0} : null,
    reactiveArmor: chapter.reactiveArmor ? {guard:null,lastKind:null,done:false} : null,
    lureSeal: chapter.lureSeal ? {guard:null,tracking:false,broken:false,done:false} : null,
    cargoSort: chapter.cargoSort ? {carry:-1,loaded:chapter.cargoSort.loads.map(()=>false),stamped:chapter.cargoSort.loads.map(()=>!chapter.cargoSort.inspect),inside:-1,done:false} : null,
    northPass: chapter.northPass ? {policy:trafficPolicy(profile.coast),floor:(chapter.yardAudit||chapter.sumiCross)?61:60,seal:false,books:0,delivered:false,
      ...(chapter.yardAudit?{auditStep:0,auditHold:0}:chapter.sumiCross?{crossStep:0}: {})} : null,
    hearingTraffic: chapter.hearingTraffic ? {policy:trafficPolicy(profile.coast),step:0,held:0} : null,
    riftCoil: chapter.riftCoil ? {sealed:[false,false],active:null,next:2.1} : null,
    riftSample: chapter.riftSample ? {stage:0,exposure:0,clean:0} : null,
    riftWind: chapter.riftWind ? {used:[false,false]} : null,
    riftEcho: chapter.riftEcho ? {found:0,held:0,roundAt:0} : null,
    riftBeam: chapter.riftBeam ? {next:3.2,active:null,flash:null,used:new Set(),recoverUntil:0} : null,
    riftPulse: chapter.riftPulse ? {next:2.8,active:null} : null,
    treatyCharge: chapter.treatyCharge ? {next:2.2,active:null,recoverUntil:0} : null,
    rockfallSurvey: chapter.rockfallSurvey ? {dodged:0,next:2,warning:null} : null,
    signalCrossing: chapter.signalCrossing ? {step:0} : null,
    supplyChoice: chapter.supplyChoice ? {hover:-1,elapsed:0,picked:-1} : null,
    compassPosts: chapter.compassPosts ? {hit:chapter.compassPosts.sites.map(()=>false),inside:-1,done:false} : null,
    sealRelay: chapter.sealRelay ? {next:0,left:0,inside:-1,done:false} : null,
    sluiceGauge: chapter.sluiceGauge ? {levels:[2,0],inside:-1,read:0,done:false} : null,
    echoSurvey: chapter.echoSurvey ? {taken:false,inside:-1,waves:[null,null],echoes:chapter.echoSurvey.signals.map(()=>[0,0])} : null,
    realmPuzzle: chapter.realmPuzzle ? {side:0,ink:[false,false],mirror:-1} : null,
    studyDrill: chapter.studyDrill ? {seen:{near:false,far:false},cast:null,nextAt:0,examiner:makeActor(expeditionMonsters.G42,...chapter.studyDrill.site,{monsterCode:"G42",hp:1,maxHp:1,scale:1.22})} : null,
    surveyRope: chapter.surveyRope ? {phase:"idle",remaining:chapter.surveyRope.length,line:[],last:null} : null,
    bridgeRepair: chapter.bridgeRepair ? {started:null,hp:100,done:false,nextAt:0,index:0,volley:null,shooters:[]} : null,
    counterweight: chapter.counterweight ? {x:chapter.counterweight.origin[0],y:chapter.counterweight.origin[1],seated:false,resetInside:false} : null,
    watchfield: chapter.watchfield ? {alert:0,alarmed:false,reinforcements:0,hidden:false,taken:false} : null,
    vents: chapter.ventControl ? {mask:chapter.ventControl.initial,lastValve:-1,nextHeat:0} : null,
    diversion: chapter.ledgerDiversion ? {taken:false,until:0,insideBell:false} : null,
    surge: chapter.surgeEncounter ? {index:0,nextAt:null,active:null,opening:0} : null,
    coldRescue: chapter.coldRescue ? {warm:100, saved:[], coldZone:false, tooCold:false} : null,
    wards: chapter.wardLanterns?.map(([x,y]) => ({x,y,lit:false,spent:false})) ?? null,
    gatePuzzle: chapter.gates ? {index:0, lock:false} : null,
    testimony: chapter.testimony ? {elapsed:0, status:"approach"} : null,
    cargo: chapter.cargo ? {phase:'chase',drop:null} : null,
    escort: chapter.escort ? {x: chapter.escort[0][0], y: chapter.escort[0][1], waypoints: chapter.escort,
      index: 1, hp: 160, maxHp: 160, arrived: false, label: chapter.escortLabel ?? '鹽車', arrival: chapter.escortArrival ?? '鹽車已入倉', situation: '跟住' + (chapter.escortLabel ?? '鹽車')} : null,
    player: makeActor('hero', ...chapter.spawn,
      {hp: heroMaxHp, maxHp: heroMaxHp, gearGuard: gear.guard * 100 / (100 + (hwarang.armor ?? 0) * .25 + cowhideDefense * 2),
        equipmentPhysicalResist: clamp((hwarang.physical ?? 0) / 100,0,.65),
        equipmentMagicResist: clamp((hwarang.magic ?? 0) / 100,0,.65), hunter, divineArcher, divineBowEquipped, heroSkillCooldown, element: divineArcher ? '火' : '',
        archerTraits: divineTraitBonuses(secondTrial ? {} : profile.heroTraits), hunterTrapReadyAt: 2, hunterBowEquipped, hunterVolleyReadyAt: 2.5,
        damage: Math.round((46 + profile.mastery * 4 + gear.damage + (hwarang.strength ?? 0) * .2 + ring.damage) * (might ? 1.25 : 1)),
        reach: divineArcher ? 205 : hunter ? 185 : 122}),
    allies: deployed.map((id, slot) => {
      const spec = growth.units[id]
      const [dx, dy] = offsets[slot]
      const ally = makeActor(spec.sprite, chapter.spawn[0] + dx, chapter.spawn[1] + dy,
        {unitId: id, battleId: id, rosterLevel: unitLevel(profile, id), battleLevel: 1 + 2 * (profile.talents[id]?.legacy ?? 0),
          battleExperience: battlefieldExperience(1 + 2 * (profile.talents[id]?.legacy ?? 0)),
          patrolAt: 1.3 + slot * .84, patrolAngle: slot * 2.1, patrolGoal: null})
      updateTroopStats(ally, {}, might)
      return ally
    }),
    enemies: practiceType ? [makePracticeTarget(practiceType)] : (chapter.sentries ?? []).map(([x, y]) =>
      chapter.sentryCode ? makeActor(expeditionMonsters[chapter.sentryCode], x, y, {
        enemy: true, sentry: true, monsterCode: chapter.sentryCode,
        hp: 560, maxHp: 560, damage: 17, reach: 48, speed: 76, scale: 1.1
      }) : makeActor('chief', x, y,
        {enemy: true, sentry: true, hp: 172, maxHp: 172, damage: 12, reach: 43, speed: 79})),
    sentriesDefeated: 0, gems: [], shots: [], hits: [], fallen: [], lootVisuals: [], pickups: [], loot: {}, summons: [],
    damageNumbers: [], troopEffects: [], skillBursts: [], iceWalls: [],
    hostileFires: (chapter.fires ?? []).map(([x, y, radius]) => ({x, y, radius, at: 0, extinguished: false}))
  }
  if (chapter.dispatch) {
    const {code,start}=chapter.dispatch
    const runner=makeActor(expeditionMonsters[code],...start,{enemy:true,monsterCode:code,
      name:'報信斥候',hp:1450,maxHp:1450,damage:0,reach:35,speed:65,scale:1.12})
    run.dispatch.runner=runner
    run.enemies.push(runner)
  }
  if (chapter.twinGate) {
    const {code,posts}=chapter.twinGate
    for (const [index,at] of posts.entries()) {
      const guard=makeActor(expeditionMonsters[code],...at,{
        enemy:true,monsterCode:code,name:index===0?'左門守衛':'右門守衛',
        hp:2100,maxHp:2100,damage:29,reach:47,speed:76,scale:1.12
      })
      run.twinGate.guards.push(guard)
      run.enemies.push(guard)
    }
  }
  if (chapter.reactiveArmor) {
    const {code,at}=chapter.reactiveArmor
    const guard=makeActor(expeditionMonsters[code],...at,{
      enemy:true,monsterCode:code,name:'轉甲守衛',hp:2600,maxHp:2600,damage:28,reach:45,speed:90,scale:1.12
    })
    run.reactiveArmor.guard=guard
    run.enemies.push(guard)
  }
  if (chapter.lureSeal) {
    const {code,guardAt}=chapter.lureSeal
    const guard=makeActor(expeditionMonsters[code],...guardAt,{
      enemy:true,monsterCode:code,storySealGuard:true,name:'熔殼・熔岩蟹',hp:2100,maxHp:2100,damage:26,reach:39,speed:104,scale:1.12
    })
    run.lureSeal.guard=guard
    run.enemies.push(guard)
  }
  if (chapter.bridgeRepair) {
    run.bridgeRepair.shooters=chapter.bridgeRepair.posts.map(([x,y]) => makeActor(expeditionMonsters.D18,x,y,{
      enemy:true,monsterCode:'D18',bridgeShooter:true,hp:920,maxHp:920,damage:12,reach:45,speed:0
    }))
    run.enemies.push(...run.bridgeRepair.shooters)
  }
  if (chapter.ledgerDiversion) {
    const {code,post} = chapter.ledgerDiversion
    const keeper = makeActor(expeditionMonsters[code], ...post, {
      enemy:true, monsterCode:code, hp:1450, maxHp:1450, damage:21, reach:53, speed:106, scale:1.15
    })
    run.diversion.keeper = keeper
    run.enemies.push(keeper)
  }
  if (chapter.cargo) {
    const {code, route} = chapter.cargo
    const carrier = makeActor(expeditionMonsters[code], ...route[0], {
      enemy:true, monsterCode:code, cargoCarrier:true, cargoLeg:1,
      hp:950, maxHp:950, damage:17, reach:46, speed:65, scale:1.15
    })
    run.cargo.carrier = carrier
    run.enemies.push(carrier)
  }
  if (chapter.captain && !freeField) {
    const {code, at} = chapter.captain
    const seaCaptain = code === 'N43'
    // 神獸地下城首領（遊戲化數值）：體力同傷害按地圖難度放大
    const divine = /^E/.test(code) || code === 'M127'
    const health = seaCaptain ? 1950 : divine ? 5200 : 1560
    loadMercenaryArt(expeditionMonsters[code])
    run.enemies.push(makeActor(expeditionMonsters[code], ...at,
      {enemy: true, boss: true, monsterCode: code, canRush: !seaCaptain, sweepAt: seaCaptain ? 1.2 : null,
        hp: health, maxHp: health, damage: divine ? 30 : 16, reach: 65, speed: 94, rushAt: 1.35}))
    run.bossSpawned = true
  }
  camera = {x: run.player.x - canvas.width / 2, y: run.player.y - canvas.height / 2}
  bgm(fieldMusic[coastMission?.map ?? freeField?.map] ?? (coastMission ? 'sea' : 'battle'))
  get('routeName').textContent = chapter.title ? chapter.name + ' · ' + chapter.title : chapter.name
  resume()
}

function resume() {
  const restoreKeyboardFocus = panelKeyboardNavigation && !get('scrim').hidden
  const previousFocus = panelReturnFocus
  panelReturnFocus = null
  mode = 'play'
  canvas.closest('main').dataset.mode = mode
  get('scrim').hidden = true
  setDock(null)
  get('townSpots').hidden = true
  get('townHint').hidden = true
  get('hud').hidden = false
  get('hint').hidden = false
  loadHeroPortraits()
  updateHud()
  if (restoreKeyboardFocus) {
    const target = previousFocus instanceof HTMLButtonElement && !previousFocus.disabled && previousFocus.getClientRects().length
      ? previousFocus : get('pause')
    target.focus({preventScroll: true})
  }
}

function reportChoices() {
  const choices = []
  if (run?.isolated) return choices
  const quest = activeHunt()
  if (quest && questStatus(quest).done) {
    choices.push({label: '向' + quest.npc.split('・').at(-1) + '覆命', click: () => physicalBeginnerContact(quest)?goToStation(instructorIndex(quest)):journeyDesk()})
  }
  if (profile.sideState === 'accepted' && tombQuestDone()) {
    choices.push({label: '向白七覆命', click: tombQuestDesk})
  }
  return choices
}

// 結算畫面：數字格、掉落圖示、傭兵頭像同任務進度條，一眼睇晒
function resultBoard({won, loot, credit, heroGain, trained, progress, showResult, view}) {
  const board = document.createElement('div')
  board.className = 'result-board'
  const tiles = document.createElement('div')
  tiles.className = 'result-tiles'
  for (const [label, value, tone] of [['生存', clockText(Math.floor(run.time)), won ? 'good' : ''], ['擊倒', run.kills],
    ['精英', run.survival.elites], ['銀兩', '+' + loot, 'gold'], ['信用經驗', '+' + credit.toLocaleString('zh-HK'), 'gold'],
    ['主角經驗', '+' + heroGain.toLocaleString('zh-HK'), 'gold']]) {
    const tile = document.createElement('div')
    if (tone) tile.dataset.tone = tone
    const big = document.createElement('b')
    big.textContent = value
    const small = document.createElement('small')
    small.textContent = label
    tile.append(big, small)
    tiles.append(tile)
  }
  board.append(tiles)
  const drops = Object.entries(run.loot).sort((a, b) => b[1] - a[1])
  if (drops.length) {
    const title = document.createElement('h3')
    title.textContent = '掉落'
    const grid = document.createElement('div')
    grid.className = 'bag-grid result-drops'
    const appendDrop = (target, [id, amount]) => {
      const cell = document.createElement('button')
      cell.type = 'button'
      cell.className = 'bag-cell'
      const count = document.createElement('b')
      count.textContent = '×' + amount
      const label = document.createElement('span')
      label.textContent = growth.dropNames[id] ?? id
      cell.append(itemIcon(id), count, label)
      cell.dataset.resultDrop = id
      cell.addEventListener('click', () => {
        const scrollTop = get('actions').closest('.sheet').scrollTop
        const expanded = board.querySelector('.result-more-drops')?.open === true
        itemDetail(id, () => showResult({scrollTop, expanded, id}), {fromResult:true})
      })
      target.append(cell)
    }
    for (const drop of drops.slice(0, 12)) appendDrop(grid, drop)
    board.append(title, grid)
    if (drops.length > 12) {
      const more = document.createElement('details')
      more.className = 'result-more-drops'
      more.open = view?.expanded === true
      const summary = document.createElement('summary')
      summary.textContent = '其餘掉落 · ' + (drops.length - 12) + ' 款'
      const remaining = document.createElement('div')
      remaining.className = 'bag-grid result-drops'
      for (const drop of drops.slice(12)) appendDrop(remaining, drop)
      more.append(summary, remaining)
      board.append(more)
    }
  }
  if (trained.length) {
    const title = document.createElement('h3')
    title.textContent = '傭兵'
    const row = document.createElement('div')
    row.className = 'result-units'
    for (const {id, from, to} of trained) {
      const card = document.createElement('div')
      const face = document.createElement('canvas')
      face.width = face.height = 80
      if (!drawUnitFace(face, id)) { face.width = face.height = 96; drawUnitPortrait(face, id, 'bust') }
      const level = document.createElement('small')
      level.textContent = to > from ? 'Lv.' + from + '→' + to : 'Lv.' + to
      if (to > from) card.dataset.up = 'true'
      card.append(face, level)
      row.append(card)
    }
    board.append(title, row)
  }
  if (progress.length) {
    const title = document.createElement('h3')
    title.textContent = '任務'
    board.append(title)
    for (const line of progress) {
      const quest = line.quest
      const targets = quest === activeHunt() ? huntTargets(quest) : quest.monsters
      const counts = quest === activeHunt() ? profile.huntCounts : quest === growth.sideQuest ? profile.sideCounts : profile.board.active[quest.id] ?? {}
      const need = targets.reduce((sum, mob) => sum + mob.quantity, 0)
      const have = targets.reduce((sum, mob) => sum + Math.min(mob.quantity, counts[mob.code] ?? 0), 0)
      const bar = document.createElement('div')
      bar.className = 'result-quest'
      bar.innerHTML = '<span></span><i><i></i></i><small></small>'
      bar.querySelector('span').textContent = quest.title
      bar.querySelector('i i').style.width = Math.round(100 * have / Math.max(1, need)) + '%'
      const meter = bar.querySelector('i')
      meter.setAttribute('role', 'progressbar')
      meter.setAttribute('aria-label', quest.title)
      meter.setAttribute('aria-valuemin', '0')
      meter.setAttribute('aria-valuemax', String(Math.max(1, need)))
      meter.setAttribute('aria-valuenow', String(have))
      meter.setAttribute('aria-description', (line.done ? '可回報；' : '') + have + ' / ' + need)
      bar.querySelector('small').textContent = line.done ? '可以覆命' + ' · ' + have + '/' + need : line.gained ? '今局 +' + line.gained + ' · ' + have + '/' + need : '今局冇推進 · ' + have + '/' + need
      board.append(bar)
    }
  }
  return board
}

// 結算用：今局每個任務實際推進咗幾多（開局時記低進度再比較）
function snapshotQuestProgress() {
  const hunt = activeHunt()
  return {hunt: hunt ? {...profile.huntCounts} : null, side: profile.sideState === 'accepted' ? {...profile.sideCounts} : null,
    board: Object.fromEntries(Object.entries(profile.board.active).map(([id, counts]) => [id, {...counts}]))}
}

function runQuestProgress() {
  const before = run.questStart ?? {board: {}}
  const lines = []
  const describe = (quest, counts, start) => {
    const parts = quest.monsters.map(mob => {
      const target = quest === activeHunt() ? huntTargets(quest).find(t => t.code === mob.code) : mob
      const now = counts[mob.code] ?? 0, gained = now - (start?.[mob.code] ?? 0)
      return {text: mob.name + ' ' + now + '/' + target.quantity + (gained > 0 ? '（今局 +' + gained + '）' : ''), gained,
        done: now >= target.quantity}
    })
    const gained = parts.reduce((sum, part) => sum + Math.max(0, part.gained), 0)
    const done = parts.every(part => part.done)
    lines.push({quest, gained, done, text: quest.title + ' · ' + parts.map(part => part.text).join('、') +
      (done ? ' · 可以覆命' : gained ? '' : ' · 今局冇推進')})
  }
  const hunt = activeHunt()
  if (hunt) describe(hunt, profile.huntCounts, before.hunt)
  if (profile.sideState === 'accepted') describe(growth.sideQuest, profile.sideCounts, before.side)
  for (const [id, counts] of Object.entries(profile.board.active)) describe(boardQuest(id), counts, before.board[id])
  return lines
}

// Native #50004 checks the persistent hero level; run.level is only a combat upgrade level.
function settlementHeroCombatExperience(won,withdrew){
  const boost=run.buffs?.exp||run.buffs?.drop?1.5:1
  return withdrew&&!won&&isRaccoonTrainingRun()&&run.time<beginnerRetreatSeconds?0:Math.round(run.kills*125*boost)
}
function levelLessonBattle(){
  return !!(run?.levelLesson&&!run.isolated&&northBanditField(freeField)&&currentLevelLesson(run.levelLesson))
}
function levelLessonAfterRetreat(){
  return grade(growth.experience,profile.heroExperience+settlementHeroCombatExperience(false,true))
}
const canSettleTraining=()=>levelLessonBattle()&&levelLessonAfterRetreat()>=5
function complete(won, withdrew = false) {
  if (mode !== 'play' && !(withdrew && mode === 'paused')) return
  mode = 'result'
  bgm(won ? 'win' : 'lose', false)
  const chapter = activeChapter()
  if (run.practice) {
    get('hud').hidden = true
    get('hint').hidden = true
    practiceResult()
    return
  }
  if (run.secondTrial) {
    const passed = won && run.storyBoss?.hp <= 0 && run.bossBeaten && objectiveMet(chapter)
    if (passed) { profile.divineArcherTrialPassed = true; save() }
    get('hud').hidden = true
    get('hint').hidden = true
    panel(passed ? '神弓試煉通過' : '神弓試煉未通過', passed ? '可返村確認二轉。' : '要擊倒 16 隻敵人同狂虎。', [
      passed ? {label: '返村辦理二轉', click: () => { enterTown(); divineArcherPromotionDesk() }}
        : {label: '再試一次', click: startDivineArcherTrial}, {label: '返回村莊', click: enterTown}
    ])
    return
  }
  if (run.hunterTrial) {
    const passed = won && run.bossBeaten && objectiveMet(chapter)
    if (passed) { profile.hunterTrialPassed = true; save() }
    get('hud').hidden = true
    get('hint').hidden = true
    panel(passed ? '獵人試煉通過' : '獵人試煉未通過', passed ? '可返村確認轉職。' : '擊倒 18 隻敵人同首領，再試一次。',
      [passed ? {label: '返村辦理轉職', click: () => { enterTown(); heroPromotionDesk() }}
        : {label: '再試一次', click: startHunterTrial}, {label: '返回村莊', click: enterTown}])
    return
  }
  if (run.coastMission) {
    const state = profile.coast, mission=run.coastMission
    const passed = won && (run.northPass ? run.northPass.delivered : run.hearingTraffic ? run.hearingTraffic.step===3 : run.bossBeaten && objectiveMet(chapter)) &&
      profile.claimed[3] && coastStory[state.step] === mission && state.accepted
    if (passed) {
      state.cleared = true
      state.deployed = run.hearingTraffic || run.northPass ? [] : [...run.deployedIds]
      save()
    }
    get('hud').hidden = true
    get('hint').hidden = true
    panel(passed ? '完成 · ' + mission.title : '未完成 · ' + mission.title,
      passed ? (run.hearingTraffic||run.northPass?hearingEnding(mission,state)+'\n\n回村覆命領取獎勵。':chapter.ending+'\n\n返村覆命領獎。') : run.escort?.hp <= 0 ? (run.escort.label + '俾敵人破壞咗。下次留近車身，優先清走攔車嘅敵人。') : (run.hearingTraffic||run.northPass?'尚未完成交收，本次未消耗道具。你可以重新出發。':'未完成目標，今局唔會消耗道具。可以再出發。'),
      [passed ? {label:(mission.yardAudit||mission.sumiCross)?'回村覆命':'返村覆命', click: () => {enterTown(); coastStoryDesk()}} :
        {label:'再試一次', click: () => startCoastMission(mission)}, {label:'返回村莊', click:enterTown}])
    return
  }
  // 遊戲設定：新手期銀兩唔夠用，過關獎勵同每隻怪銀兩都加多咗
  const loot = (won ? 150 + stageIndex * 60 : 0) + Math.floor(run.kills / 2)
  profile.silver += loot
  const expBoost = run.buffs?.exp || run.buffs?.drop ? 1.5 : 1
  const earlyRaccoonRetreat=withdrew&&!won&&isRaccoonTrainingRun()&&run.time<beginnerRetreatSeconds
  const combatExperience = settlementHeroCombatExperience(won,withdrew)
  const heroLevel = grade(growth.experience, profile.heroExperience)
  const heroRank = Math.min(growth.experience.length, heroLevel + 4 + stageIndex * 2)
  const heroTraining = won && freeField ? growth.experience[heroRank - 1] - profile.heroExperience : 0
  const heroGain = Math.max(combatExperience, heroTraining)
  profile.heroExperience += heroGain
  const found = Object.entries(run.loot).map(([id, amount]) => growth.dropNames[id] + ' ×' + amount).join(' · ')
  if (freeField) {
    // 遊戲設定：精英每隻 +1500 信用經驗（輸咗都計），鼓勵打精英
    const credit = Math.round(((won ? (stageIndex + 1) * 40000 + run.kills * 80 : run.kills * 25) + run.survival.elites * 1500) *
      (run.buffs?.credit ? 1.5 : 1))
    for (const key of Object.keys(run.buffs ?? {})) if (mallCatalog.find(entry => entry.key === key)?.runs) profile.mall[key] = Math.max(0, profile.mall[key] - 1)
    profile.creditPoints += credit
    const jigukRingAwarded = awardJigukRing(profile,run,freeField,won)
    const trained = run.deployedIds.map(id => {
      const current = profile.roster[id]
      const level = unitLevel(profile, id)
      const target = Math.min(growth.experience.length, level + 4 + stageIndex * 2)
      const training = won ? Math.round((growth.experience[target - 1] - current) * expBoost) : 0
      profile.roster[id] += Math.max(combatExperience, training)
      return {id, from: level, to: unitLevel(profile, id)}
    })
    const supplies = trainingSupplies(profile, run.trainingOrder, stageIndex, won)
    const rationCharged=run.rationCost===null?null:Math.min(run.rationCost,profile.satiety)
    if(rationCharged!==null)profile.satiety-=rationCharged
    const rationNote=rationCharged===null?'':'\n糧秣演練 · 飽度 −'+rationCharged+'；剩餘 '+profile.satiety+'／4,000。'
    save()
    get('hud').hidden = true
    get('hint').hidden = true
    const field = freeField
    const progress = runQuestProgress()
    const connectedFields = won ? linkedDaeguanHunts(field) : []
    const finishedRun = run
    const showResult = (view = null) => {
      if (mode !== 'result' || run !== finishedRun || freeField !== field) return
      const choices = [...reportChoices()]
       const levelLessonQuest=growth.quests[profile.journeyStep]
       if(currentLevelLesson(levelLessonQuest)) {
         const ready=questStatus(levelLessonQuest).done
         choices.unshift({label:ready?'回軍營 · 步行向韓逸覆命':'回軍營 · 步行向敬辰再出發',
           detail:ready?'已達 Lv. 5 · 不會自動覆命':questStatus(levelLessonQuest).text.split('\n')[1],click:()=>{
           if(mode==='result'&&run===finishedRun&&freeField===field&&currentLevelLesson(levelLessonQuest))walkToOriginalQuest(levelLessonQuest)
         }})
       }
       if (sealContracts.some(c => (profile.seals[c.id] ?? 0) >= c.required)) choices.push({label:'返回收服委託',click:()=>{enterTown();sealHall()}})
      if (currentDivine().cleared) choices.push({label: '向雲師覆命', click: () => { enterTown(); divineDesk() }})
      const originalHunt=activeHunt()
      const nativeRoute=restoredBeginnerHunt(originalHunt)
      if(nativeRoute){
        const ready=questStatus(originalHunt).done, name=originalHunt.npc.split('・').at(-1)
        const heading=won?'生存成功':withdrew?'已撤退':'戰鬥結束'
        choices.unshift({label:ready?'回軍營 · 步行向'+name+'覆命':'回軍營 · 步行找敬辰再出發',
          detail:huntSummary(originalHunt)+(ready?' · 須親自覆命，並非領取獎勵':' · 保留已記進度'),
          click:()=>{
            if(mode!=='result'||run!==finishedRun||freeField!==field||get('panelTitle').textContent!==heading||
              activeHunt()!==originalHunt||questStatus(originalHunt).done!==ready)return
            walkToOriginalQuest(originalHunt)
          }})
      }
      // Native hunts use the physical camp route above; generic objectives keep their search results.
      for (const line of progress.filter(line => !line.gained && !line.done && line.quest && !restoredBeginnerHunt(line.quest))) {
        choices.push({label: '去' + line.quest.title + '的目標地圖', detail: line.text, click: () => { enterTown(); expeditionDesk(line.quest) }})
      }
      choices.push({label: '傭兵升級明細（' + trained.length + ' 位）', click: () =>
        panel('傭兵升級明細', trained.map(row => growth.units[row.id].name + ' Lv. ' + row.from + ' → ' + row.to).join('\n') +
          (supplies.length ? '\n\n軍需訓練 · ' + supplies.join(' · ') : ''), [{label: '返回結算', click: showResult}])})
      if (jigukRingAwarded) choices.push({label:'獲得 · 持國天王的戒指',item:jigukRingId,click:() =>
        panel('獲得 · 持國天王的戒指','已放入背包。持國及覺醒持國可裝備。',[
          {label:'查看戒指',item:jigukRingId,click:() => itemDetail(jigukRingId,showResult,{fromResult:true})},
          {label:'返回結算',click:showResult}
        ])})
      for (const connectedField of connectedFields) {
        const [low, high] = fieldLevel(connectedField)
        choices.push({
          label: '沿山路去' + fieldName(connectedField), field: connectedField,
          detail: '原作相連 · 開新一局 · 推薦 Lv. ' + (low === high ? low : low + '–' + high) + ' · ' + clockText(connectedField.duration),
          click: () => { if (mode === 'result' && freeField === field) fieldStart(connectedField, field.huntView) }
        })
      }
      choices.push({label: '再打一局', click: () => { freeField = field; start() }})
      if (field.huntView) choices.push({label: '返回巡獵搜尋', click: () => {
        if (mode !== 'result' || run !== finishedRun || freeField !== field) return
        enterTown()
        expeditionDesk(null, 'hunt', field.huntView)
      }})
      choices.push({label: '揀其他地圖', click: () => { enterTown(); expeditionDesk() }})
      choices.push({label: '返回新手村', click: enterTown})
      const earlyNote=earlyRaccoonRetreat?'\n不足 20 秒主動撤退 · 不發本場戰鬥經驗；戰前經驗及已記狸貓擊殺保留。':''
      panel(won ? '生存成功' : withdrew ? '已撤退' : '戰鬥結束', field.name+earlyNote+rationNote, choices)
      const board = resultBoard({won, loot, credit, heroGain, trained, progress, showResult, view})
      const actions = get('actions')
      actions.prepend(board)
      if (view) {
        actions.closest('.sheet').scrollTop = view.scrollTop
        ;[...board.querySelectorAll('[data-result-drop]')].find(cell => cell.dataset.resultDrop === view.id)
          ?.focus({preventScroll:true})
      }
    }
    showResult()
    return
  }
  if (won) profile.unlocked = Math.max(profile.unlocked, Math.min(stageIndex + 1, chapters.length - 1))
  const reward = settleGrowth(profile, run.deployedIds, stageIndex, won, run.kills)
  save()
  get('hud').hidden = true
  get('hint').hidden = true
  const next = stageIndex + 1
  const choices = [...reportChoices(), {label: '回城整備', click: enterTown}]
  if (won && next < chapters.length) choices.push({label: '下一章 · ' + chapters[next].name, click: () => briefing(next)})
  else {
    if (won && stageIndex === 3 && profile.coast.step < coastStory.length) choices.push({
      label:'繼續主線 · 鹽風海路', click:() => {enterTown(); coastStoryDesk()}
    })
    choices.push({label: '再挑戰一次', click: start})
  }
  const rewards = ['銀兩 +' + loot, '出戰經驗 +' + reward.experience]
  if (reward.credit) rewards.push('信用經驗 +' + reward.credit)
  if (reward.unit) rewards.push(reward.unit)
  if (reward.item) rewards.push(reward.item)
  if (found) rewards.push('戰利品 ' + found)
  const trained = run.deployedIds.map(id => growth.units[id].name + '　局外 Lv. ' + unitLevel(profile, id))
  panel(won ? '任務完成' : withdrew ? '已撤退' : '挑戰結束',
    (won ? chapter.ending + '\n\n' : '') + rewards.join(' · ') + (trained.length ? '\n\n' + trained.join('\n') : ''), choices)
}

function cancelAbandonBattle() {
  if (mode !== 'confirmAbandon' || !run) return
  mode = 'play'
  pause()
}

function confirmAbandonBattle() {
  if (mode !== 'paused' || !run) return
  mode = 'confirmAbandon'
  panel('放棄本局？', '返村會結束呢場戰鬥，未完成嘅本局進度會失去。已領取嘅獎勵唔受影響。', [
    {label:'唔放棄，返回暫停', click:cancelAbandonBattle},
    {label:'確認放棄並回城', click:() => { if (mode === 'confirmAbandon') enterTown() }}
  ])
}

function cancelPracticeRestart() {
  if (mode !== 'confirmPracticeRestart' || !run?.practice) return
  mode = 'play'
  pause()
}

function confirmPracticeRestart() {
  if (mode !== 'paused' || !run?.practice) return
  const type = run.practice.type
  mode = 'confirmPracticeRestart'
  panel('重新開始輸出測試？', '今次嘅計時同傷害紀錄會清零。測試類型、出戰陣容同裝備不變，唔會扣資源。', [
    {label:'保留紀錄，返回暫停', click:cancelPracticeRestart},
    {label:'確認由零開始', click:() => { if (mode === 'confirmPracticeRestart') startPractice(type) }}
  ])
}

// Optional phone battle control. Session-only; no profile fields or changes to town controls.
let wideBattleStick = false
function battleStickMenu() {
  if(mode !== 'paused' || !run) return
  panel('戰鬥搖桿行程', '寬幅需要滑動較遠才會全速，方便在怪群旁以小幅移動走位。最大速度、鍵盤與城內操作不變；重新載入後恢復標準。使用鍵盤時可按住 Shift 慢行。', [
    {label:'標準 · 33 像素', detail:wideBattleStick?'恢復一般行程':'目前使用', click:()=>{wideBattleStick=false;mode='play';pause()}},
    {label:'寬幅 · 54 像素', detail:wideBattleStick?'目前使用':'小幅移動更慢', click:()=>{wideBattleStick=true;mode='play';pause()}},
    {label:'返回暫停', click:()=>{mode='play';pause()}}
  ])
}
function pause() {
  if (mode !== 'play') return
  mode = 'paused'
  const active = upgradeCards.filter(card => run.upgrades[card.id]).map(card => card.label + ' ' + run.upgrades[card.id])
  const canReport = reportChoices().length > 0
  const ready = run.allies.filter(ally => { const route = trialPromotion(ally); return route && ally.battleLevel >= route.level })
  const practiceStatus = run.practice ? '輸出測試 · ' + (run.practice.type === 'air' ? '對空' : '地面') +
    ' · ' + Math.min(practiceSeconds, run.time).toFixed(1) + ' / ' + practiceSeconds + ' 秒\n' : ''
  const recap = run.recentBattleNotices?.length ? '\n\n本場最近提示\n' + run.recentBattleNotices.join('\n') : ''
  panel('暫停', practiceStatus + '本局卡片：' + (active.length ? active.join('、') : '未揀卡') + recap, [
    ...(atPirateNotice()?[{label:'查看海賊洞窟告示板',click:pirateNoticeDesk}]:[]),
    {label: '繼續', click: resume},
    {label: '戰鬥搖桿行程 · '+(wideBattleStick?'寬幅':'標準'), click:battleStickMenu},
    ...(run.practice ? [
      {label:'結束測試睇結果',click:()=>complete(false,true)},
      {label:'重新開始同一測試',click:confirmPracticeRestart}
    ] : []),
    {label: profile.reducedVfx ? '切換完整特效' : '切換精簡特效',
      detail: profile.reducedVfx ? '目前：精簡 · 無閃屏同震鏡' : '目前：完整 · 精簡模式會保留危險警示',
      click: () => { profile.reducedVfx = !profile.reducedVfx; save(); mode = 'play'; pause() }},
    ...(run.pendingUpgrades ? [{label: '揀強化（待選 ' + run.pendingUpgrades + ' 張）', click: () => openUpgrade(true)}] : []),
    ...ready.map(ally => ({label: '可轉職 · ' + growth.units[ally.battleId].name, detail: '戰 Lv. ' + ally.battleLevel + ' · 撳入去逐個確認',
      click: () => openTroop(ally, true)})),
    {label: profile.deferUpgrades ? '升級時彈出揀卡' : '升級自動暫存', detail: profile.deferUpgrades ? '而家：升級唔截停，有空先揀' : '而家：每次升級即刻揀',
      click: () => { profile.deferUpgrades = !profile.deferUpgrades; save(); mode = 'play'; pause() }},
    {label: profile.autoPromote ? '改返手動轉職' : '夠級自動轉職', detail: profile.autoPromote ? '而家：傭兵夠級即刻自動轉職' : '而家：要自己撳頭像轉職',
      click: () => {
        profile.autoPromote = !profile.autoPromote
        save()
        mode = 'play'
        if (profile.autoPromote) for (const ally of run.allies) { ally.promoteNotified = false; notifyPromotion(ally) }
        pause()
      }},
    freeField || canReport ? {label: canReport ? '結算並覆命' : '撤退並結算',
      detail:isRaccoonTrainingRun()&&run.time<beginnerRetreatSeconds?'不足 20 秒離場不發本場經驗；擊殺記錄保留':undefined,click: () => complete(false, true)}
      : {label: '放棄本局並回城', click: confirmAbandonBattle}
  ])
}
get('pause').addEventListener('click', pause)
get('squadHudToggle').addEventListener('click', () => {
  if (mode !== 'play' || !run?.allies.length) return
  profile.compactSquadHud = !profile.compactSquadHud
  updateFieldSquad()
  save()
})
get('upgradeNow').addEventListener('click', () => { if (mode === 'play') openUpgrade() })
function cancelFieldReport() {
  if (mode === 'confirmFieldReport' && run) resume()
}
function confirmFieldReport() {
  if (mode !== 'play' || !run || (!run.questReady&&!canSettleTraining())) return
  const training=!run.questReady&&canSettleTraining()
  const reportingRun = run
  mode = 'confirmFieldReport'
  panel(training?'完成北郊練習？':'結束戰鬥並回報？', training?'按本場實得經驗，結算後主角已可達五級。確認只會結束戰鬥，仍須步行回軍營向韓逸覆命。':'回報會結束本場戰鬥。若想留下繼續作戰，請選「繼續戰鬥」。', [
    {label:'繼續戰鬥', click:cancelFieldReport},
    {label:'確認結束並回報', click:()=>{if(mode==='confirmFieldReport'&&run===reportingRun&&(training?canSettleTraining():run.questReady)){mode='play';complete(false,true)}}}
  ])
}
get('reportNow').addEventListener('click', confirmFieldReport)

// 局內強化卡（重構）：以傭兵、技能同轉職為主；一局大約升 10 級，所以每張效果加大
const upgradeCards = [
  {id: 'command', label: '強兵', detail: '所有傭兵攻擊 +12%', max: 3, group: 'troop'},
  {id: 'drill', label: '操練', detail: '所有傭兵普攻速度 +15%', max: 3, group: 'troop'},
  {id: 'channel', label: '熟習法術', detail: '傭兵技能冷卻縮短 14%', max: 3, group: 'troop',
    applies: ally => Boolean(ally.ability)},
  {id: 'ritual', label: '術法精研', detail: '傭兵技能傷害及分身攻擊 +20%', max: 3, group: 'troop',
    applies: ally => Boolean(ally.ability)},
  {id: 'tactics', label: '兵法傳授', detail: '傭兵局內經驗 +50%，更快轉職', max: 2, group: 'troop'},
  {id: 'shield', label: '鐵壁陣', detail: '傭兵承受傷害 −12%', max: 3, group: 'troop'},
  {id: 'march', label: '行軍', detail: '傭兵追敵、巡邏同歸隊速度 +18%', max: 2, group: 'troop'},
  {id: 'vanguard', label: '近戰突擊', detail: '近戰傭兵攻擊 +15、普攻距離 +13', max: 3, group: 'troop',
    applies: ally => ally.attackType === 'melee'},
  {id: 'bowcraft', label: '弓術精研', detail: '弓兵攻擊 +12、普攻射程 +22', max: 3, group: 'troop',
    applies: ally => ally.attackType === 'arrow'},
  {id: 'pierce', label: '穿透箭', detail: '弓兵嘅箭命中後直飛，沿途額外命中上限 +1', max: 2, group: 'troop',
    applies: ally => ally.attackType === 'arrow', apply: state => { state.pierce += 1 }},
  {id: 'cleave', label: '近戰橫掃', detail: '近戰普攻波及目標附近多 1 隻怪，造成一半傷害', max: 2, group: 'troop',
    applies: ally => ally.attackType === 'melee'},
  {id: 'power', label: '遠攻精研', detail: '主角傷害 +15、攻速 +12%、射程 +9', max: 3, apply: state => {
    state.player.damage += 15
    state.player.reach += 9
    state.haste += .12
  }},
  {id: 'magnet', label: '聚氣', detail: '經驗拾取距離 +50', max: 2, apply: state => { state.gather += 50 }},
  {id: 'guard', label: '護身', detail: '主角受到嘅傷害減少 16%', max: 3, apply: state => { state.guard *= .84 }},
  {id: 'stride', label: '輕步', detail: '主角移動速度 +25', max: 2, apply: state => { state.speed += 25 }},
  {id: 'health', label: '鐵骨', detail: '主角體力上限 +30，並回復 30 體力', max: 3, apply: state => {
    state.player.maxHp += 30
    state.player.hp += 30
  }},
  {id: 'heal', label: '戰地急救', detail: '即時回復 50% 體力', max: 4, eligible: state => state.player.hp < state.player.maxHp,
    apply: state => { state.player.hp = Math.min(state.player.maxHp, state.player.hp + state.player.maxHp * .5) }}
]

function showBattleToast(label, detail) {
  const line = label + ' · ' + detail
  const notices = run.recentBattleNotices ??= []
  if (notices[0] !== line) {
    const previous = notices.indexOf(line)
    if (previous !== -1) notices.splice(previous, 1)
    notices.unshift(line)
    if (notices.length > 3) notices.pop()
  }
  run.toast = {line, until: run.time + 2.5}
}

function upgradeValue(card) {
  const {player} = run
  const rank = run.upgrades[card.id] ?? 0
  const stats = {
    power: ['飛石傷害', player.damage], haste: ['攻速', Math.round(run.haste * 100) + '%'],
    magnet: ['拾取距離', run.gather], tactics: ['傭兵局內經驗', 100 + rank * 50 + '%'],
    shield: ['傭兵承受傷害', Math.round(100 * .88 ** rank) + '%'],
    guard: ['承受傷害', Math.round(run.guard * run.player.gearGuard * 100) + '%'],
    stride: ['移速', run.speed], pierce: ['額外穿透', run.pierce], command: ['傭兵攻擊', 100 + rank * 12 + '%'],
    drill: ['傭兵普攻速度', 100 + rank * 15 + '%'], march: ['傭兵移速', 100 + rank * 18 + '%'],
    vanguard: ['近戰額外攻擊', rank * 15], bowcraft: ['弓兵額外射程', rank * 22],
    channel: ['自動施法冷卻', Math.round(100 * .86 ** rank) + '%'], ritual: ['技能傷害', 100 + rank * 20 + '%'],
    cleave: ['額外波及目標', rank],
    health: ['體力上限', player.maxHp], heal: ['體力', player.hp]
  }
  return stats[card.id]
}

function upgradeOfferEligible(card, state) {
  return (state.upgrades[card.id] ?? 0) < card.max && (!card.eligible || card.eligible(state)) &&
    (card.group !== 'troop' || state.allies.some(ally => !card.applies || card.applies(ally)))
}

function drawUpgrades(state, retained = []) {
  const pool = upgradeCards.filter(card => !retained.includes(card) && upgradeOfferEligible(card,state))
  const choices = retained.slice()
  const pick = matches => {
    if (choices.length >= 3) return
    const options = pool.filter(matches)
    const fresh = options.filter(card => !state.lastOffers.includes(card.id))
    const available = fresh.length ? fresh : options
    if (!available.length) return
    const choice = available[Math.floor(Math.random() * available.length)]
    choices.push(choice)
    pool.splice(pool.indexOf(choice), 1)
  }
  pick(card => card.group === 'troop')
  pick(card => card.group === 'troop')
  if (state.player.hp <= state.player.maxHp * .4) pick(card => card.id === 'heal')
  if (choices.length < 3) pick(card => card.group !== 'troop')
  while (choices.length < 3 && pool.length) {
    pick(() => true)
  }
  return choices
}

function levelUp() {
  sound('levelUp')
  run.xp -= run.nextLevel
  run.level += 1
  // 遊戲設定：升級冇咁密（一局大約 10 級），每級主角體力上限 +8
  run.nextLevel += 15
  run.player.maxHp += 8
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + 8)
  run.pendingUpgrades = (run.pendingUpgrades ?? 0) + 1
  // 暫存模式：唔截停戰鬥，等玩家搵安全位先一次過揀（一張都唔會吞）
  if (profile.deferUpgrades || run.deferThisRun) {
    showBattleToast('強化待選 ' + run.pendingUpgrades + ' 張', '撳上面「強化」一次過揀')
    return
  }
  openUpgrade()
}

function deferUpgrade() {
  if (mode !== 'upgrade' || !run) return
  run.deferThisRun = true
  if (run.upgradeBackToPause) { mode = 'play'; pause() }
  else resume()
}

function openUpgrade(backToPause = false) {
  const close = () => {
    if (backToPause) { mode = 'play'; pause() }
    else resume()
  }
  if (!run.pendingUpgrades) return
  const pending = run.pendingUpgradeOffer
  const retained = pending?.filter(card => upgradeOfferEligible(card,run)) ?? []
  // Changes such as healing or troop promotion can invalidate a card; retain every valid offer.
  const cards = pending && retained.length === pending.length ? pending : drawUpgrades(run,retained)
  if (!cards.length) { run.pendingUpgradeOffer = null; run.pendingUpgrades = 0; if (backToPause) close(); return }
  mode = 'upgrade'
  run.upgradeBackToPause = backToPause
  run.pendingUpgradeOffer = cards
  run.lastOffers = cards.map(card => card.id)
  const waiting = run.pendingUpgrades
  const choices = cards.map(card => {
    const rank = (run.upgrades[card.id] ?? 0) + 1
    const isTroop = card.group === 'troop'
    return {label: card.label + '　' + rank + '/' + card.max,
      detail: (isTroop ? '傭兵 · ' : '主角 · ') + card.detail, cardGroup: isTroop ? 'troop' : 'hero', click: () => {
      if (mode !== 'upgrade') return
      const [stat, before] = upgradeValue(card)
      run.upgrades[card.id] = rank
      card.apply?.(run)
      const affected = isTroop ? run.allies.filter(ally => !card.applies || card.applies(ally)) : [run.player]
      if (isTroop) {
        for (const ally of affected) {
          const oldRecovery = ally.skillRecovery
          updateTroopStats(ally)
          if (card.id === 'channel') {
            for (const [order, at] of Object.entries(ally.skillReadyAt)) {
              if (at > run.time) ally.skillReadyAt[order] = run.time + (at - run.time) * ally.skillRecovery / oldRecovery
            }
          }
        }
      }
      showBattleToast('已生效 · ' + card.label, stat + ' ' + before + ' → ' + upgradeValue(card)[1])
      for (const ally of affected) {
        run.skillBursts.push({x: ally.x, y: ally.y, radius: 45, kind: 'upgrade', start: run.time, duration: .5})
      }
      run.pendingUpgradeOffer = null
      run.pendingUpgrades = Math.max(0, run.pendingUpgrades - 1)
      // Finish the pending stack without leaving its parent screen.
      if (backToPause) {
        if (run.pendingUpgrades > 0) openUpgrade(true)
        else close()
      } else {
        resume()
        if (run.pendingUpgrades > 0) openUpgrade()
      }
    }}
  })
  choices.push({label: '暫存，遲啲揀', detail: (backToPause ? '返回暫停選單' : '戰鬥繼續') + '；待選 ' + waiting + ' 張，稍後可以再揀',
    cardGroup:'upgrade-defer', click: deferUpgrade})
  choices.push({label: profile.deferUpgrades ? '升級時彈出揀卡' : '以後升級都自動暫存',
    detail: profile.deferUpgrades ? '改返每次升級即刻揀' : '升級唔再截停戰鬥，有空先揀',
    click: () => { profile.deferUpgrades = !profile.deferUpgrades; save(); openUpgrade(backToPause) }})
  panel('升到 Lv. ' + run.level + (waiting > 1 ? ' · 待選 ' + waiting + ' 張' : ''), '揀一張今局強化。', choices)
}

function blocked(chapter, x, y, pad = 0) {
  if (chapter.town) return blockedInTown(x, y, pad)
  if (chapter.sumiCross && run?.northPass?.floor===61 &&
      (run.northPass.crossStep!==1||!sumiLevelReady()) && Math.abs(x-sumiCrossPortal[0])<22+pad &&
      Math.abs(y-sumiCrossPortal[1])<8+pad)return true
  if (chapter.yardAudit && run?.northPass && Math.abs(y-yardAuditGateY)<8+pad &&
      (run.northPass.auditStep<3||Math.abs(x)>27-pad))return true
  if (chapter.northPass && run?.northPass?.floor===60 && (!run.northPass.seal || !northPassLevelReady()) && Math.abs(x-northPassPortal[0])<25+pad && Math.abs(y-northPassPortal[1])<7+pad) return true
  if (chapter.hearingTraffic && run?.hearingTraffic && trafficGateClosed(run.hearingTraffic) && x>=100-pad && Math.abs(y-24)<9+pad) return true
  if (chapter.realmPuzzle) {
    const task=chapter.realmPuzzle,side=run?.realmPuzzle?.side ?? 0
    if (Math.abs(y-task.wallY)<15+pad && Math.abs(x-task.gate[side])>task.gateWidth-pad) return true
  }
  if (chapter.river && Math.abs(x) < 98 + pad && bridges.every(center => Math.abs(y - center) > 54 - pad)) return true
  const wall = chapter.wall
  if (wall && Math.abs(y - wall.y) < wall.half + pad &&
      wall.gates.every(center => Math.abs(x - center) > wall.gateHalf - pad)) return true
  return chapter.rocks.some(([rx, ry, r]) => Math.hypot(x - rx, y - ry) < r + pad)
}

function townSurface(x, y) {
  if (x >= -391 && x <= -164 && y >= 74 && y <= 129) return 'bridge'
  const coast = -333 + 116 * Math.exp(-((y - 105) ** 2) / 18000) + (y + 65) * .065
  const east = 402 - (y - 35) ** 2 * .00075
  if (x < coast || x > east || y < -315 - x * .09 || y > 334 - x * .1) return 'water'
  const plaza = (x / 147) ** 2 + ((y + 18) / 112) ** 2 < 1
  if (plaza || x > 104 && x < 304 && y > -54 && y < 155) return 'townPlaza'
  if (x < -40 && x > -215 && Math.abs(y - 68 + x * .16) < 33 ||
      y > 36 && y < 245 && Math.abs(x + 31 - y * .45) < 35) return 'road'
  return 'grass'
}

function blockedInTown(x, y, pad) {
  const {left, right, top, bottom} = townBoundary
  if (x < left + pad || x > right - pad || y < top + pad || y > bottom - pad) return true
  for (let dy = -pad; dy <= pad; dy++) {
    if (townSurface(x - pad, y + dy) === 'water' || townSurface(x + pad, y + dy) === 'water') return true
  }
  return townProps.some(prop => prop.footprint &&
    Math.abs(x - prop.x) < prop.footprint[0] + pad && Math.abs(y - prop.y) < prop.footprint[1] + pad)
}

function findTownRoute(from, destination) {
  const step = 16
  const {left, right, top, bottom} = townBoundary
  const columns = Math.floor((right - left) / step) + 1
  const rows = Math.floor((bottom - top) / step) + 1
  const cell = (x, y) => ({x: left + x * step, y: top + y * step})
  const cx = Math.round((from.x - left) / step)
  const cy = Math.round((from.y - top) / step)
  const starts = [-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => cell(cx + dx, cy + dy)))
  const start = starts.filter(node => !blockedInTown(node.x, node.y, 7) &&
    !blockedInTown((node.x + from.x) / 2, (node.y + from.y) / 2, 5))
    .sort((a, b) => distance(a, from) - distance(b, from))[0]
  if (!start) return []
  const queue = [start]
  const token = node => (node.y - top) / step * columns + (node.x - left) / step
  const seen = new Set([token(start)])
  const directions = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i]
    if (distance(node, destination) <= 31) {
      const path = []
      for (let point = node; point; point = point.parent) path.unshift(point)
      return path.filter((point, index) => {
        const prev = path[index - 1], next = path[index + 1]
        return !prev || !next || point.x - prev.x !== next.x - point.x || point.y - prev.y !== next.y - point.y
      })
    }
    for (const [dx, dy] of directions) {
      const next = {x: node.x + dx * step, y: node.y + dy * step, parent: node}
      if (next.x < left || next.x >= left + columns * step || next.y < top || next.y >= top + rows * step ||
        seen.has(token(next)) || blockedInTown(next.x, next.y, 7) ||
        blockedInTown(node.x + dx * step / 2, node.y + dy * step / 2, 7)) continue
      seen.add(token(next))
      queue.push(next)
    }
  }
  return []
}

function muddy(chapter, x, y) {
  return chapter.mud?.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom)
}

function setAction(unit, action) {
  if (unit.action !== action) { unit.action = action; unit.clock = 0 }
}

function shift(unit, dx, dy, chapter, turn = true) {
  const oldX = unit.x, oldY = unit.y
  const x = clamp(oldX + dx, -bounds.x, bounds.x), y = clamp(oldY + dy, -bounds.y, bounds.y)
  if (!blocked(chapter, x, y, 5)) { unit.x = x; unit.y = y }
  else if (!blocked(chapter, x, oldY, 5)) unit.x = x
  else if (!blocked(chapter, oldX, y, 5)) unit.y = y
  if (!turn) return
  if (Math.hypot(unit.x - oldX, unit.y - oldY) > .03) {
    unit.direction = directionFor(unit.x - oldX, unit.y - oldY)
    setAction(unit, 'move')
  } else setAction(unit, 'idle')
}

function steer(unit, target, speed, dt, chapter) {
  if (unit.slowedUntil > (run?.time ?? 0)) speed *= unit.slowFactor
  if (unit.celestialShockUntil > (run?.time ?? 0)) speed *= .8
  let x = target.x, y = target.y
  if (chapter.river && Math.sign(unit.x) !== Math.sign(x)) {
    const nearest = bridges.reduce((a, b) => Math.abs(unit.y - a) < Math.abs(unit.y - b) ? a : b)
    if (Math.abs(unit.y - nearest) > 21 && Math.abs(unit.x) > 105) x = Math.sign(unit.x) * 111
    y = nearest
  }
  const wall = chapter.wall
  if (wall && Math.sign(unit.y - wall.y) !== Math.sign(y - wall.y)) {
    const cost = gate => Math.abs(unit.x - gate) + Math.abs(target.x - gate)
    const gate = wall.gates.reduce((a, b) => cost(a) <= cost(b) ? a : b)
    const side = Math.sign(unit.y - wall.y) || -Math.sign(y - wall.y)
    const approaching = Math.abs(unit.x - gate) > wall.gateHalf - 23 && Math.abs(unit.y - wall.y) > wall.half + 5
    y = wall.y + side * (approaching ? wall.half + 10 : -wall.half - 19)
    x = gate
  }
  const direction = Math.atan2(y - unit.y, x - unit.x)
  const step = Math.min(Math.hypot(x - unit.x, y - unit.y), speed * dt * (muddy(chapter, unit.x, unit.y) ? .62 : 1))
  const alternatives = [0, .58, -.58, 1.13, -1.13]
  for (const correction of alternatives) {
    const dx = Math.cos(direction + correction) * step, dy = Math.sin(direction + correction) * step
    if (!blocked(chapter, unit.x + dx, unit.y + dy, 5)) return shift(unit, dx, dy, chapter)
  }
  setAction(unit, 'idle')
}

function moveAlly(ally, player, chapter, dt) {
  const mobility = (ally.mobility ?? 1) * (twinBladeFrenzy(ally) ? 2 : 1)
  const threat = closest(ally, run.enemies, ally.reach + 70,
    enemy => canBasicAttack(ally, enemy) && distance(enemy, player) < patrolDistance - 10)
  if (threat) {
    ally.patrolGoal = null
    steer(ally, threat, (ally.attackType === 'melee' ? 143 : 111) * mobility + (ally.gearSpeed ?? 0), dt, chapter)
    return
  }
  const goal = ally.patrolGoal
  if (goal && distance(goal, player) <= patrolDistance && distance(ally, goal) > 7) {
    steer(ally, goal, 79 * mobility + (ally.gearSpeed ?? 0), dt, chapter)
    return
  }
  ally.patrolGoal = null
  if (run.time >= ally.patrolAt) {
    ally.patrolAt = run.time + 1.8 + Math.abs(Math.sin(ally.patrolAngle)) * 1.3
    for (let i = 0; i < 4; i++) {
      ally.patrolAngle += 1.94
      const x = ally.x + Math.cos(ally.patrolAngle) * 51
      const y = ally.y + Math.sin(ally.patrolAngle) * 42
      if (Math.abs(x) > bounds.x || Math.abs(y) > bounds.y ||
          Math.hypot(x - player.x, y - player.y) > patrolDistance || blocked(chapter, x, y, 8)) continue
      ally.patrolGoal = {x, y}
      break
    }
  }
  setAction(ally, 'idle')
}

function closest(from, entities, radius, accepts) {
  let selected = null
  for (const target of entities) {
    if (target.hp <= 0 || (accepts && !accepts(target))) continue
    const dist = distance(from, target)
    if (dist < radius) { selected = target; radius = dist }
  }
  return selected
}

// CharInfo: Nightmare 2F A1 duration, marked impact frame and direction frame count.
// Both monsters carry ATB_ATTACKAIR. Their distinct scripted specials are not emulated here.
// CharInfo A1 attack timing (seconds, hit frame, frames per direction). Attack-air verified separately.
const originalFieldBasic = Object.freeze({
  M90:[.720,5,8],
  D09:[.840,6,10],D10:[.720,6,8],M89:[.600,5,6],M47:[.960,6,8],
  D14:[.720,6,10],D15:[.960,6,12],D18:[.900,6,11],D19:[.900,6,11],
  J129:[1.620,5,12],J134:[.840,7,10],I38:[.840,6,10],I45:[.840,6,10],
  I35:[.960,6,12],I36:[.960,9,12],
  D176:[1.200,5,8],D178:[.840,5,10],
  I99:[.780,8,9],I100:[.960,11,12],
  // Native Map49 A1 basic only; no change to the adapted captain, skills, resistance or loot.
  M131:[2.160,8,9],M132:[1.860,11,14],
  // Map304 source A1 contact, both explicitly allowed to target airborne units.
  J138:[1.500,5,11],J139:[1.260,2,9]
})
const originalFieldBasicAir = new Set(['J129','J134','I38','I36','I99','I100','J138','J139'])
// Native Map202 hunts only: the story examiner and demonstration retain their scripted timing.
const sumi202Basic = Object.freeze({G42:[1.320,4,8],G77:[1.140,2,8]})
function sumiHuntBasic(unit) { return freeField?.map === 202 && unit.enemy && Object.hasOwn(sumi202Basic,unit.monsterCode) ? sumi202Basic[unit.monsterCode] : null }
const swordSoul23Basic=Object.freeze({M40:[1.680,9,10],D63:[.840,9,10]});
function swordSoulHuntBasic(unit){return freeField?.map===23&&!freeField.variant&&!freeField.coast&&unit.enemy&&Object.hasOwn(swordSoul23Basic,unit.monsterCode)?swordSoul23Basic[unit.monsterCode]:null;}
const earlyCoastGroundHunts=Object.freeze({M13:[1,1.140,3,8],M43:[22,1.380,3,10],M30:[13,1.380,3,10],M33:[19,.720,4,8],M41:[19,1.560,7,8],M85:[31,1.320,5,12],M79:[31,1.200,7,10],M29:[47,1.740,12,13],M134:[47,.720,5,8],M135:[47,.720,5,8],M136:[47,.720,5,8],M128:[52,1.560,4,8],M130:[52,1.320,7,10],M69:[32,1.080,7,10],M68:[32,.720,8,10],M66:[30,.720,6,8],M87:[42,1.080,7,10],M57:[45,.720,4,8],M63:[45,.960,11,12],M26:[366,.720,4,8],M08:[366,.960,7,12]});
function earlyCoastHuntBasic(unit){const row=unit.enemy&&!unit.boss&&freeField&&!freeField.variant&&!freeField.coast&&Object.hasOwn(earlyCoastGroundHunts,unit.monsterCode)?earlyCoastGroundHunts[unit.monsterCode]:null;return row&&(row[0]===freeField.map || freeField.map===5&&unit.monsterCode==='M33')?[row[1],row[2],row[3]]:null;}
// CharInfo Map170 ordinary hunt A1 only: duration, contact frame, frame count, attack-air.
const imjin170Basic=Object.freeze({D191:[.960,5,12,false],D192:[1.080,7,12,true],D193:[1.080,8,12,false]})
function imjinHuntBasic(unit) {
  return unit.enemy&&!unit.boss&&freeField?.map===170&&!freeField.variant&&!freeField.coast&&
    Object.hasOwn(imjin170Basic,unit.monsterCode) ? imjin170Basic[unit.monsterCode] : null
}
// Source basic attack damage channels for ordinary Map171/306 and existing erosion hunts.
// D178: CharInfo ATTACKATB_POISON uses magic; no duration/debuff is inferred.
// Map95 E94: CharInfo THROWSPEAR attack-air; no minimum-range or special emulation.
function blackThrowerHuntBasic(unit) { return unit.enemy&&!unit.boss&&unit.monsterCode==='E94'&&freeField?.map===95&&!freeField.variant&&!freeField.coast }
// Map94 E87: CharInfo WIDOW, AttackAtbInfo magic on ordinary contacts only; no native mana or poison emulation.
// Map93 ordinary E99: CharInfo ATB_ATTACKAIR on its physical cactus basic; no poison or scripted recall change.
function kaemaTreeHuntBasic(unit) { return unit.enemy&&!unit.boss&&unit.monsterCode==='E99'&&freeField?.map===93&&!freeField.variant&&!freeField.coast&&!freeField.zone }
const nativeHuntBasicDamage = Object.freeze({"D178":[171,"magic"],"I10":[306,"magic"],"E91":[97,"magic"],"E87":[94,"magic"],"P97":[395,"magic"],"P98":[396,"magic"],"P99":[397,"magic"],"P100":[398,"magic"],"P101":[399,"physical"],"P102":[399,"physical"],"P103":[399,"physical"],"P104":[399,"magic"]})
function huntNativeBasicKind(code,field,ordinary=true) {
  // Map7 E56: MonsterBook row 79; CharInfo TOTEM, AttackAtbInfo MAGIC. Existing named hunt only; no totem, effect or mana inference.
  if(code==='E56')return ordinary&&field?.map===7&&field.variant==='creekSnake'&&!field.coast?'magic':undefined
  if (!ordinary&&(code==='D178'||code==='I10'||code==='E91'||code==='E87')) return undefined
  if (!field || field.coast || field.variant || !Object.hasOwn(nativeHuntBasicDamage,code)) return undefined
  const [map,kind]=nativeHuntBasicDamage[code]
  return field.map===map ? kind : undefined
}
function nativeAbyssTiger(unit) { return unit.enemy && unit.monsterCode === 'P99' }
// CharInfo Map399 ANI_ATTACK1 [seconds, contact frame, frames per direction].
// Original A1 sprites are already in the private pack; A2 and map skills are not simulated.
const abyssNightmareBasic = Object.freeze({
  P101:[.875,8,10], P102:[.875,8,12], P103:[1.05,9,12], P104:[1.05,7,10]
})
function nativeAbyssNightmare(unit) {
  return unit.enemy && Object.hasOwn(abyssNightmareBasic, unit.monsterCode)
}
function nativeAbyssOrochi(unit) { return unit.enemy && unit.monsterCode === 'P97' }
function nativeAbyssSavageforest(unit) { return unit.enemy && unit.monsterCode === 'P100' }
function nativeAbyssIce(unit) { return unit.enemy && unit.monsterCode === 'P98' }
// Map311 CharInfo I38/I45: ATB_INEFFECTIVELY_PULL; ordinary movement and pulse damage remain.
// Native CharInfo Map202 G42/G77 also resist forced pull; do not alter storm damage or authored encounters.
function nativeWindPullImmune(unit) {
  return !!(unit.enemy && ((unit.monsterCode==='I38'||unit.monsterCode==='I45') ||
    // CharInfo #12244 / #18664 / #18660: preserve A1, immunity applies to wind displacement only.
    (freeField?.map===170 && !freeField.variant && !freeField.coast && unit.monsterCode==='D191') ||
    (freeField?.map===304 && !freeField.variant && !freeField.coast && (unit.monsterCode==='J138'||unit.monsterCode==='J139')) ||
    (freeField?.map===122 && !freeField.variant && !freeField.coast && (unit.monsterCode==='D61')) ||
    (freeField?.map===316 && !freeField.variant && !freeField.coast && (unit.monsterCode==='I100'||unit.monsterCode==='I99')) ||
    (freeField?.map===306 && !freeField.variant && !freeField.coast && (unit.monsterCode==='I09'||unit.monsterCode==='I10')) ||
    (freeField?.map===312 && !freeField.variant && !freeField.coast && (unit.monsterCode==='I35'||unit.monsterCode==='I36')) ||
    (freeField?.map===202 && !freeField.variant && !freeField.coast && (unit.monsterCode==='G42'||unit.monsterCode==='G77'))))
}
function nativeTauntImmune(unit) { return nativeAbyssTiger(unit) || nativeAbyssNightmare(unit) || nativeAbyssIce(unit) || nativeAbyssOrochi(unit) || nativeAbyssSavageforest(unit) }
// Map123 hunting only; the original A1 bank does not change any scripted story encounter.
// Map122 Ghost Hideout A1 timing: both CharInfo rows specify ATB_ATTACKAIR.
const ghost122Basic = Object.freeze({D61:[1.200,2,8],G194:[.720,5,8]})
function ghostHuntBasic(unit) { return freeField?.map === 122 && unit.enemy && Object.hasOwn(ghost122Basic,unit.monsterCode) ? ghost122Basic[unit.monsterCode] : null }
const daidun123Basic = Object.freeze({D52:[.960,7,12],D65:[.960,9,11]})
function daidunHuntBasic(unit) { return freeField?.map === 123 && unit.enemy && Object.hasOwn(daidun123Basic,unit.monsterCode) ? daidun123Basic[unit.monsterCode] : null }
function daidunGroundBasic(unit) { return unit.monsterCode === 'D65' && !!daidunHuntBasic(unit) }
// Map56 Ghost Castle 3F and the Map7 creek-snake variant only. Both source A1s are ground-only.
function forestGroundHuntBasic(unit) {
  if (!unit.enemy) return null
  if (freeField?.map === 56 && unit.monsterCode === 'M81') return [1.080,3,12]
  if (freeField?.map === 7 && freeField.variant === 'creekSnake' && unit.monsterCode === 'E56') return [1.620,3,8]
  return null
}
// Scope this targeting correction to the actual Map61 wild hunt, not recruit or story actors.
function northWildAirFlag(unit) {
 if(freeField?.map!==61||freeField.variant||!unit.enemy)return undefined
 const source=huntResistanceSources[unit.monsterCode]
 return source?.wild===true?source.air:undefined
}
// CharInfo: all six native Ryungsan A1s are ground-only; free hunts only.
const ryungsanGroundHuntMap = Object.freeze({D09:58,D10:58,D14:59,D15:59,D18:60,D19:60})
function ryungsanGroundHuntBasic(unit) {
  return unit.enemy && !!freeField && !freeField.variant && ryungsanGroundHuntMap[unit.monsterCode] === freeField.map
}
// The original smallpox spirit and lava crab target only ground during these free hunts.
const villageRootGroundHuntMaps=Object.freeze({M47:55,I45:311,M89:6,M33:6})
function villageRootGroundHuntBasic(unit) {
  return !!(unit.enemy&&freeField&&!freeField.coast&&!freeField.variant&&villageRootGroundHuntMaps[unit.monsterCode]===freeField.map)
}
// Map95 ordinary E92: CharInfo BIGSWORD/ground-only; author-controlled captain and other maps keep existing AI.
function northIceHydraGroundBasic(unit) { return unit.enemy&&!unit.boss&&unit.monsterCode==='E92'&&freeField?.map===95&&!freeField.variant&&!freeField.coast&&!freeField.zone }
function nativeGroundOnlyBasic(unit) {
  if (northIceHydraGroundBasic(unit)) return true
  return imjinHuntBasic(unit)?.[3]===false || !!earlyCoastHuntBasic(unit) || !!swordSoulHuntBasic(unit) || villageRootGroundHuntBasic(unit) || ryungsanGroundHuntBasic(unit) || northWildAirFlag(unit)===false || !!forestGroundHuntBasic(unit) || daidunGroundBasic(unit) || unit.enemy && (unit.monsterCode === 'M90' || unit.monsterCode === 'I09' || unit.monsterCode === 'I35' || unit.monsterCode === 'D176' || unit.monsterCode === 'D178' ||
    unit.monsterCode === 'M131' || unit.monsterCode === 'M132' || nativeAbyssTiger(unit) || nativeAbyssSavageforest(unit) || nativeAbyssOrochi(unit) ||
    (nativeAbyssNightmare(unit) && unit.monsterCode !== 'P102'))
}


// T37/T82 native DOUBLESHOT_CANNON does not include ATB_ATTACKAIR.
// Playable H47 CharInfo A1 also lacks ATB_ATTACKAIR; skill checks remain separate.
function nativeMercGroundBasic(unit){return !unit.enemy&&(unit.battleId==='T37'||unit.battleId==='T82'||unit.battleId==='H47'||unit.battleId==='H45'||unit.battleId==='T7')}
function canBasicAttack(unit, target) {
  if (target.airHeight && unit.nativeDochulSpearContact) return false
  if(target.airHeight&&nativeMercGroundBasic(unit))return false
  // CharInfo: only awakened Keurasumi (T55), not T7, carries ATB_ATTACKAIR.
  if(target.airHeight&&!unit.enemy&&unit.battleId==='T55')return true
  if (target.airHeight) { const source = northWildAirFlag(unit); if(source!==undefined)return source }
  if (target.airHeight && (earlyCoastHuntBasic(unit) || swordSoulHuntBasic(unit) || forestGroundHuntBasic(unit))) return false
  if (target.airHeight) {
    const imjin = imjinHuntBasic(unit)
    if (imjin) return imjin[3]
  }
  if (target.airHeight && kaemaTreeHuntBasic(unit)) return true
  if (target.airHeight && blackThrowerHuntBasic(unit)) return true
  if (target.airHeight && ghostHuntBasic(unit)) return true
  if (target.airHeight && daidunHuntBasic(unit)) return !daidunGroundBasic(unit) // D52 includes ATB_ATTACKAIR; D65 does not.
  if (target.airHeight && sumiHuntBasic(unit)) return true // Both CharInfo rows specify ATB_ATTACKAIR.
  if (unit.enemy && target.airHeight && Object.hasOwn(originalFieldBasic,unit.monsterCode)) return originalFieldBasicAir.has(unit.monsterCode)
  if (nativeAbyssNightmare(unit)) return !target.airHeight || unit.monsterCode === 'P102' // Only the native Goongi A1 includes ATB_ATTACKAIR.
  if (nativeAbyssIce(unit)) return true
  return !target.airHeight || (unit.enemy && unit.monsterCode==='I10') || unit.battleId==='T87' || unit.nativeBasicAir || unit.dochulAvatar || unit.nativePrimalFire || unit.frostTiger || unit.sprite === 'hero' || normalProjectiles[unit.attackType]?.air
}

function aimHeight(target) {
  return target.y - 24 - (target.airHeight ?? 0)
}

function chooseMonsterDrop(rates) {
  if (!rates) return null
  let roll = Math.floor(Math.random() * 100_000)
  for (const [item, rate] of Object.entries(rates)) {
    if (roll < rate) return Number(item)
    roll -= rate
  }
  return null
}

// MonsterBook: audited native physical/magic columns for these specific expedition opponents.
const scaledOriginalExpeditionResistances = Object.freeze({
  P97:Object.freeze({physical:445,magic:435}),
  P98:Object.freeze({physical:450,magic:440}),
  P99:Object.freeze({physical:445,magic:435}),
  P100:Object.freeze({physical:425,magic:435}),
  P101:Object.freeze({physical:470,magic:460}),
  P102:Object.freeze({physical:470,magic:460}),
  P103:Object.freeze({physical:460,magic:470}),
  P104:Object.freeze({physical:470,magic:460}),
  G194:Object.freeze({physical:290,magic:285}),
  G42:Object.freeze({physical:255,magic:260}),
  G77:Object.freeze({physical:250,magic:265}),
  I45:Object.freeze({physical:295,magic:295}),
  I38:Object.freeze({physical:285,magic:285}),
  I35:Object.freeze({physical:300,magic:300}),
  I36:Object.freeze({physical:290,magic:290}),
  I99:Object.freeze({physical:350,magic:340}),
  I100:Object.freeze({physical:360,magic:350}),
  J129:Object.freeze({physical:290,magic:290}),
  J138:Object.freeze({physical:295,magic:295}),
  J139:Object.freeze({physical:295,magic:295}),
  J134:Object.freeze({physical:295,magic:290}),
  I09:Object.freeze({physical:360,magic:340}),
  I10:Object.freeze({physical:350,magic:360}),
  D09:Object.freeze({physical:0,magic:0}),
  D10:Object.freeze({physical:0,magic:0}),
  D14:Object.freeze({physical:0,magic:0}),
  D15:Object.freeze({physical:0,magic:0}),
  D176:Object.freeze({physical:230,magic:240}),
  D178:Object.freeze({physical:275,magic:275}),
  D18:Object.freeze({physical:80,magic:60}),
  D19:Object.freeze({physical:70,magic:90}),
  D52:Object.freeze({physical:255,magic:255}),
  D61:Object.freeze({physical:230,magic:235}),
  D65:Object.freeze({physical:230,magic:220}),
  E56:Object.freeze({physical:220,magic:240}),
  M131:Object.freeze({physical:140,magic:160}),
  M132:Object.freeze({physical:150,magic:140}),
  M47:Object.freeze({physical:220,magic:180}),
  M81:Object.freeze({physical:220,magic:190}),
  M89:Object.freeze({physical:0,magic:0})
})
function originalExpeditionResistance(code) {
  return Object.hasOwn(scaledOriginalExpeditionResistances,code) ? scaledOriginalExpeditionResistances[code] : undefined
}
function bestiaryOriginalResistance(code) {
  return originalExpeditionResistance(code) ?? (Object.hasOwn(growth.monsterResists, code) ? growth.monsterResists[code] : undefined)
}
function originalExpeditionResistanceText(code) {
  const scaled = originalExpeditionResistance(code)
  const stats = bestiaryOriginalResistance(code)
  if (!stats) return '未有可核對的原作抗性數值。'
  const rules = scaled ? '本作先扣除減抗，再將淨抗性除以 8 計算傷害。' : '本作沿用既有戰鬥換算，不等同原作減傷率。'
  return '原作抗性：物理 ' + stats.physical + '／法術 ' + stats.magic + '。' + rules
}
function monsterDamageMultiplier(target, kind) {
  const original=originalExpeditionResistance(target.monsterCode)
  const usesScaledOriginal=original&&Object.hasOwn(original,kind)
  const base = usesScaledOriginal ? original[kind] : (growth.monsterResists[target.monsterCode]?.[kind] ?? 0)
  let reduction = 0
  const effects = target.resistanceShreds?.[kind]
  if (effects) {
    for (const effect of Object.values(effects)) {
      if (effect.until > run.time) reduction += effect.points
    }
  }
  // Use the R50 expedition conversion for these audited fields, preserving the other legacy rows.
  // Converting after shred keeps the differences above the legacy cap and avoids sudden difficulty spikes.
  const resistance = (base - reduction) / (usesScaledOriginal ? 8 : 1)
  // Normalize the original resistance curve against a zero-resistance target.
  // Battle damage already uses a smaller scale than the original attack power.
  return (215 - Math.min(260, resistance) * .8) / 215
}

function applyResistanceShred(target, kind, group, points, seconds, source = group) {
  if (!points) return
  const shreds = target.resistanceShreds ??= {}
  const effects = shreds[kind] ??= {}
  const current = effects[group]
  if (group === 'legendarySupport' && current?.until > run.time && current.source !== source) return
  effects[group] = {points, until: run.time + seconds, source}
}

let linkSpreading = false
function attackElement(unit) {
  return unit.element ?? (unit.battleId ? unitElement(unit.battleId) : '')
}

function markEarthVulnerability(target, percent) {
  if (!percent || (target.earthExposure?.until > run.time && target.earthExposure.percent > percent)) return
  target.earthExposure = {percent, until: run.time + 10}
}

function earthVulnerability(target, element) {
  return element === '地' && target.enemy && target.earthExposure?.until > run.time ? target.earthExposure.percent / 100 : 0
}

// 萬里商途暫未模擬怪物整套五行面板：沙風每一點屬性削弱換算成 +1% 受屬性傷害。
function markSandExposure(target, points) {
  if (!points || (target.sandExposure?.until > run.time && target.sandExposure.points > points)) return
  target.sandExposure = {points, until: run.time + 1.25}
}

function sandExposure(target, element) {
  return element && target.enemy && target.sandExposure?.until > run.time ? target.sandExposure.points / 100 : 0
}

function isShadowWallTeammate(target) {
  return !target.enemy && (target === run.player || run.allies.includes(target))
}

function shadowWallReduction(target) {
  if (!isShadowWallTeammate(target)) return 0
  let best = 0
  for (const keeper of run.allies) {
    if (keeper.hp > 0 && keeper.downedAt == null) {
      best = Math.max(best, keeper.nativeTraits?.AT_GS_YACHA_WALL_ALL_DAMAGED_DOWN_UP ?? 0)
    }
  }
  return best / 100
}

function shadowWallRecovery(unit) {
  return (unit.nativeTraits?.AT_GS_YACHA_WALL_MANA_UP ?? 0) / 500
}

function afterShadowWallDamage(target, dealt, instantDeath = false) {
  const next = target.hp - dealt
  if (next > 0 || instantDeath || !isShadowWallTeammate(target)) return next
  const now = run.time
  if (target.shadowWallProtectedUntil > now) return 1
  const keeper = run.allies.find(friend =>
    friend.hp > 0 && friend.downedAt == null && (friend.shadowWallReadyAt ?? 0) <= now &&
    (friend.nativeTraits?.AT_GS_YACHA_WALL_GUARDIAN_CONNECTION ?? 0) > 0)
  if (!keeper) return next
  const traits = keeper.nativeTraits
  const seconds = traits.AT_GS_YACHA_WALL_GUARDIAN_CONNECTION / 1000
  keeper.shadowWallReadyAt = now + traits.AT_GS_YACHA_WALL_GUARDIAN_CONNECTION_COOLTIME / 1000
  for (const friend of keeper === target ? [target] : [keeper, target]) {
    friend.shadowWallProtectedUntil = Math.max(now + seconds, friend.shadowWallProtectedUntil ?? 0)
    run.skillBursts.push({x: friend.x, y: friend.y, attach: friend, kind: 'bindSeal',
      start: now, duration: seconds, lift: 15})
  }
  showBattleToast('守護連結', seconds + ' 秒內保住最後 1 點體力')
  return 1
}

function damage(target, amount, critical = false, label = '', effect = 'hit', damageKind = 'physical', element = '', instantDeath = false, fixed = 0) {
  if (target.hp <= 0 || target.sultanaClone === true || (target.storySealGuard && !run.lureSeal?.broken)) return
  if (run?.riftCoil && target === run.storyBoss && !run.riftCoil.sealed.every(Boolean)) return
  if (run?.wards && target === run.storyBoss && run.wards.some(ward => !ward.spent)) return
  if (target.invulnerableUntil > run.time) return
  if (target.mystery && Math.random() < .15) return
  const armor = run?.reactiveArmor
  if (armor && armor.guard === target && (damageKind === 'magic' || damageKind === 'physical') && (amount > 0 || fixed > 0)) {
    if (armor.lastKind === damageKind) {
      const rate = activeChapter().reactiveArmor.repeatRate
      amount *= rate
      fixed *= rate
    }
    armor.lastKind=damageKind
  }
  if (run?.storyBoss === target && (amount>0 || fixed>0)) {
    const chapter=activeChapter()
    const index=activeContractLantern(chapter,target)
    if (index>=0 && !insideContractLantern(chapter,index)) {
      amount*=chapter.contractLanterns.guardRate
      fixed*=chapter.contractLanterns.guardRate
    }
  }
  if (target.fireBeads) amount = absorbFireBeadDamage(target, amount)
  if (target.damageTaken && run.time < target.damageTaken.until) amount *= target.damageTaken.rate
  amount *= 1 - (target.summonGuard ?? 0)
  amount *= 1 - shadowWallReduction(target)
  amount *= 1 - (target.nativeTraits?.AT_GS_YACHA_PROTECT_DAMAGED_DOWN_UP ?? 0) / 100
  amount *= 1 - (target.nativeTraits?.AT_GS_GWANGMOK_DAMAGED_DOWN_UP ?? 0) / 100
  if (!critical && target.enemy && target.criticalMark?.until > run.time) {
    critical = Math.random() * 100 < target.criticalMark.chance
  }
  if (target.guardian && target.guardian.hp > 0 && run.summons.includes(target.guardian)) {
    // 火武神代主人承受一半傷害
    damage(target.guardian, amount * .5, critical, label, effect, damageKind)
    amount *= .5
  }
  const weakness = target.rush?.phase === 'recovery' || target.sweep?.phase === 'recovery' ? 1.35 : 1
  const resistance = damageKind === 'magic' ? 'magicGuard' : 'physicalGuard'
  const guards = target.enemy ? [] : run.allies.filter(ally => ally[resistance] && ally.hp > 0 && distance(ally, target) <= 160)
  const trait = damageKind === 'magic' ? 'AT_JM_RESIST' : 'AT_ENCOURAGE'
  const auraResist = Math.max(0, ...guards.map(ally => ally.nativeTraits?.[trait] ?? 0))
  const membraneResist = target.membrane?.until > run.time ? target.membrane.resist : 0
  const gearResist = damageKind === 'magic' ? target.equipmentMagicResist : target.equipmentPhysicalResist
  const ember = target.emberExposure?.until > run.time ? target.emberExposure : null
  const frost = target.frostExposure?.until > run.time ? target.frostExposure.rate : 0
  const multiplier = (typeof critical === 'number' ? critical : critical ? 1.6 : 1) *
    (1 + (target.vulnerableUntil > run.time ? target.vulnerable : 0) + (ember ? ember.stacks * ember.rate : 0) + frost + earthVulnerability(target, element) + sandExposure(target, element))
  const damageCap = target.nativeTraits?.AT_YEOPO_MAX_DMG
  const dealt = Math.max(1, Math.round(Math.min(damageCap ? target.maxHp * damageCap / 100 : Infinity, amount * multiplier * weakness *
    (target.enemy ? monsterDamageMultiplier(target, damageKind) : run.guard * (target.gearGuard ?? 1) * (target.talentGuard ?? 1) * (1 - (gearResist ?? 0) - membraneResist) *
      (guards.length ? .82 - auraResist / 100 : 1)) + fixed)))
  if (target.nativeTraits?.AT_GS_YACHA_ANGER_HIT_MAXSTACK) {
    const traits = target.nativeTraits
    target.angerHits = Math.min((target.angerHits ?? 0) + 1,
      Math.ceil(traits.AT_GS_YACHA_ANGER_ABILITY_MAXSTACK / traits.AT_GS_YACHA_ANGER_DAMAGE_UP) * traits.AT_GS_YACHA_ANGER_HIT_MAXSTACK)
  }
  if (target.practiceDummy) recordPracticeDamage(target,label,Math.min(target.hp,dealt))
  const beforeGhostHp = target.iceGhost ? target.hp : 0
  if (!target.enemy && target.shield && run.time < target.shield.until && target.shield.amount > 0) {
    // 護盾先食傷害
    const soaked = Math.min(target.shield.amount, dealt)
    target.shield.amount -= soaked
    if (target.shield.amount <= 0) target.shield = null
    if (soaked >= dealt) return
    target.hp = afterShadowWallDamage(target, dealt - soaked, instantDeath)
  } else target.hp = afterShadowWallDamage(target, dealt, instantDeath)
  if (beforeGhostHp) chargeIceGhost(target,Math.max(0,beforeGhostHp-Math.max(0,target.hp)))
  if (target.practiceDummy && target.hp <= 0) target.hp = target.maxHp
  if (target.enemy && target.link && run.time < target.link.until && !linkSpreading) {
    // 生死界：連住嘅怪一齊受傷
    linkSpreading = true
    for (const other of target.link.members) {
      if (other !== target && other.hp > 0 && run.enemies.includes(other)) damage(other, dealt * .35, false, '生死界', 'hit', damageKind)
    }
    linkSpreading = false
  }
  if (!target.enemy && target.hp <= 0 && target.talentRevive && !target.revived && run.allies.includes(target)) {
    // 天賦不屈：第一次倒低即刻復活
    target.revived = true
    target.hp = Math.round(target.maxHp * .5)
    run.skillBursts.push({x: target.x, y: target.y, radius: 56, kind: 'promotion', start: run.time, duration: .8})
    showBattleToast('不屈', growth.units[target.battleId].name + ' 重新企返起身')
  }
  if (target.enemy && run.survival) {
    // 記低隊伍輸出（每秒一格），計首領體力用
    const bucket = Math.floor(run.time)
    const log = run.recentDamage ??= []
    if (log.at(-1)?.[0] === bucket) log.at(-1)[1] += dealt
    else { log.push([bucket, dealt]); if (log.length > 70) log.shift() }
  }
  if (!target.enemy && target.ironwall) ironwallCounter(target)
  if (!target.enemy) sound('bladeHit', .7)
  else if (target.hp <= 0) sound(['dieBandit', 'diePirate', 'dieTiger', 'dieDeer'][(target.monsterCode ?? 'x').charCodeAt(1) % 4], .5)
  // 同一目標、同一招喺 0.4 秒內嘅傷害字合併成一個，唔會一堆重複數字遮住隊伍
  const merged = run.damageNumbers.find(number => number.target === target && number.label === label &&
    damageNumberLifetime - number.time < .4)
  if (merged) {
    merged.value += dealt
    merged.hits = (merged.hits ?? 1) + 1
    if (critical) merged.kind = 'critical'
  }
  const slot = target.damageSlot ?? 0
  if (!merged) target.damageSlot = (slot + 1) % 3
  if (!merged) run.damageNumbers.push({target, value: dealt, x: target.x + (slot - 1) * 10,
    y: aimHeight(target) - (target.boss ? 84 : 37) - slot * 6,
    kind: !target.enemy ? 'player' : critical ? 'critical' : 'hit', label, time: damageNumberLifetime})
  if (run.damageNumbers.length > 80) run.damageNumbers.shift()
  if (effect) {
    const duration = effect === 'stabImpact' ? .52 : .26
    run.hits.push({x: target.x, y: aimHeight(target), time: duration, duration, sprite: effect,
      scale: effect === 'stabImpact' ? .71 : critical ? .35 : .29})
  }
  if (target.hp <= 0 && target.enemy) {
    run.kills += 1
    const actions = art[target.sprite].actions
    const animation = actions.death ?? [[actions.idle[0][packedDirection[target.direction]]], 1, 0, 420]
    const [frames, count, , milliseconds] = animation
    const length = milliseconds / 1000
    run.fallen.push({sprite: target.sprite, monsterCode: target.monsterCode, x: target.x, y: target.y, airHeight: target.airHeight,
      scale: target.scale ?? 1,
      death: {first: frames[0], count, length, remaining: length + .3}})
    const item = run.isolated ? null : chooseMonsterDrop(growth.dropRates[target.monsterCode])
    if (item !== null) {
      profile.loot[item] = (profile.loot[item] ?? 0) + 1
      run.loot[item] = (run.loot[item] ?? 0) + 1
      run.lootVisuals.push({id: item, x: target.x, y: target.y, until: run.time + lootVisualLifetime})
      announcePickup(item)
      save()
    }
    if (run.hunt && profile.acceptedQuest === run.hunt.id && huntFieldFits(run.hunt,freeField)) {
      const objective = huntTargets(run.hunt).find(mob => mob.code === target.monsterCode)
      const done = profile.huntCounts[target.monsterCode] ?? 0
      if (objective && done < objective.quantity && (run.hunt.id!==50010||run.wokouTrail?.step===2&&target===run.finalBoss) &&
          (run.hunt.id!==50013||run.shoreCaptain?.engaged===true&&target===run.finalBoss)) {
        profile.huntCounts[target.monsterCode] = done + 1
        save()
        if (huntTargets(run.hunt).every(mob => (profile.huntCounts[mob.code] ?? 0) >= mob.quantity)) {
          showBattleToast('任務目標完成', '撳上面「覆命」結算，或者繼續打')
          run.questReady = true
        }
      }
    }
    if (!run.isolated) countBoardKill(target.monsterCode)
    countSealKill(target.monsterCode)
    if (run.sideHunt && profile.sideState === 'accepted') {
      const objective = growth.sideQuest.monsters.find(mob => mob.code === target.monsterCode)
      const done = profile.sideCounts[target.monsterCode] ?? 0
      if (objective && done < objective.quantity) {
        profile.sideCounts[target.monsterCode] = done + 1
        save()
        if (tombQuestDone()) showBattleToast('委託完成', '撳暫停結算並覆命')
      }
    }
    if (!run.isolated) trainDeployedTroops()
    if (target.boss) run.bossBeaten = true
    if (target.finalBoss) {
      recordDivineVictory(target)
      // 有原作掉率嘅改編首領只用上面一個判定；其他首領保留本作額外抽獎。
      const rates = (['D52','M132','M47','M81','D178','D18','G194','G77','J139','J134','I10','I38','I36','D15','D10','I99','P100','P98','P99','P101','P102','P103','P104'].includes(target.monsterCode)) ? undefined : growth.dropRates[target.monsterCode]
      let got = 0
      for (let roll = 0; roll < 6 || (!got && roll < 40); roll++) {
        const bonus = chooseMonsterDrop(rates)
        if (bonus === null) continue
        got += 1
        profile.loot[bonus] = (profile.loot[bonus] ?? 0) + 1
        run.loot[bonus] = (run.loot[bonus] ?? 0) + 1
        announcePickup(bonus)
      }
      save()
      showBattleToast('擊敗首領', target.name ?? '')
      run.finalBossDown = true
    }
    if (target===run.dispatch?.runner && !run.dispatch.outcome) {
      run.dispatch.outcome='intercepted'
      showBattleToast('截停報信斥候','突襲桂林內城頭目')
    }
    if (run.twinGate?.guards.includes(target)) {
      run.twinGate.defeated++
      const survivor=run.twinGate.guards.find(guard=>guard.hp>0)
      if (survivor && !survivor.twinGateEmpowered) {
        survivor.twinGateEmpowered=true
        survivor.damage=Math.round(survivor.damage*1.45)
        survivor.speed*=1.30
        showBattleToast('剩低嘅守衛已強化','守衛 1 / 2')
      } else if (run.twinGate.defeated===2) {
        showBattleToast('雙守衛已倒下','擊退空中海馬人')
      }
    }
    if (target === run.reactiveArmor?.guard) {
      run.reactiveArmor.done=true
      showBattleToast('轉甲守衛已倒下','擊退空中首領')
    }
    if (target === run.lureSeal?.guard) {
      run.lureSeal.done=true
      showBattleToast('熔岩蟹已倒下','擊退堵住出口嘅溺死鬼')
    }
    if (target.sentry) run.sentriesDefeated += 1
    if (target === run.cargo?.carrier && run.cargo.phase === 'chase') {
      run.cargo.phase = 'dropped'
      run.cargo.drop = {x:target.x, y:target.y}
      showBattleToast('貨袋跌低咗', '走近貨袋拾取')
    }
    if (target.elite) run.survival.elites += 1
    const heal = run.survival && (target.boss || target.elite) ? Math.round(run.player.maxHp * .2) : 0
    run.gems.push({x: target.x, y: target.y, amount: target.boss && run.survival ? 8 : target.boss || target.elite ? 5 : 1, heal})
    if (run.survival && run.gems.length > 120) {
      const older = run.gems.shift()
      const nearby = closest(older, run.gems, Infinity)
      nearby.amount += older.amount
      nearby.heal += older.heal
    }
  }
}

// Verified decoded A1/A2: [seconds, contact frame, frames per direction].
const awakenedDevaTiming = {
  V06:[[1.10,6,12],[.73,2,10]],
  V07:[[.90,3,12],[.73,1,10]],
  V08:[[1.00,1,5],[.43,3,5]],
  V09:[[.80,7,8],[.62,1,8]]
}
// Original CharInfo: [duration seconds, contact frame, directional frames].
// E39 uses the dedicated native ANI_HEAL bank, not its coincident A1 / MAGIC1 bank.
const tribalElderHealClip=Object.freeze([40,10,3,.745])
const guardianBodyTiming=Object.freeze({
 // CharInfo #100282 ANI_HEAL=22 shares the A1 image strip but uses its own duration and hit marker.
 U73:{ORDER_HEAL:[.620,4,8]},
 // Native CharInfo #100225/#100233 ANI_HEAL bank 22 shares the MAGIC1 strip but has its own contact marker.
 U35:{ORDER_HEAL:[.620,4,8]},
 U43:{ORDER_HEAL:[.620,4,8]},
 // Native CharInfo #8079/#15420 ANI_HEAL bank 22 shares the MAGIC1 strip but has its own contact marker.
 T19:{ORDER_HEAL:[.620,3,8]},
 T58:{ORDER_HEAL:[.620,2,8]},
 E39:{ORDER_HEAL:[tribalElderHealClip[3],tribalElderHealClip[2],tribalElderHealClip[1]]},
 // Akbar uses distinct native A2 launch timing for the sand soldier; its ten pulses are independent.
 T123:{basic:[1.080,8,11],ORDER_SAND_SOLDIER:[.780,2,11]},
 // Lasya MAGIC1 casts hit on marker 1; basic attacks retain their original A1 bank and timing.
 T27:{ORDER_NOVA_BULLET:[.557,1,7],ORDER_SHIELD_RANGE:[.557,1,7]},
 T99:{ORDER_NOVA_BULLET:[.745,1,10],ORDER_PROTECTIVE_MEMBRANE:[.745,1,10]},
 // Arjuna shares the A1 artwork for MAGIC1, but the native summon deploys at frame 1, not 3.
 T38:{ORDER_CATAPULT_RECALL:[.745,1,10]},
 T76:{ORDER_STRONGER_CATAPULT_RECALL:[.870,1,12]},
 E42:{basic:[.620,4,8],ORDER_MONSTER_CHEONGDONGSAJA:[1.120,2,16]},
 E44:{basic:[.807,4,11],ORDER_MONSTER_NAHANDONGIN:[.682,2,9]},
  // T30 CharInfo ANI_MAGIC1 launches Frozen Orb at frame 1 of 12 over 870ms.
 T30:{ORDER_FROZEN_ORB:[.870,1,12]},
 T115:{ORDER_THUNDER_EXPLOSION:[.660,7,12]}, // Native MULAN MAGIC1.
 // Native YOUMIN/awakened MAGIC1; the promoted form releases one marker later.
 T21:{ORDER_BLUEDRAGON_CUT:[.745,3,10]},
 T59:{ORDER_AROUSAL_BLUEDRAGON_CUT:[.745,4,10]},
 T6:{ORDER_EAGLE_ANGER:[2.620,2,8]}, // Native OHAENGGI MAGIC1; separate from A1 and the MAGIC2 link.
 T56:{ORDER_AROUSAL_OHENGI_EAGLE_ANGER:[1.620,2,8]}, // Awakened OHAENGGI MAGIC1; MAGIC2 link and basics unchanged.
 T2:{ORDER_IMAGINATION:[1.120,3,8]}, // Native SIHO MAGIC2 mana drain; Many Arrow keeps MAGIC1 marker 2.
 T54:{ORDER_RECALL_AROUSAL_ARCHER:[1.120,2,8]}, // Native GAKSIHO A3 summon; lightning remains on A2.
 T60:{ORDER_HIGH_TAEGEUK:[.557,4,7]}, // Native EUNA_UP skill bank 25; the existing basic bank is independent.
 T68:{ORDER_THUNDER_BALL:[.870,1,12]}, // Native GENERAL3T skill bank 25; the A1 basic stays independent.
 T78:{ORDER_BULLS_RUSH:[.620,1,8]}, // Native NARAYANA_UP rush uses the same marker before and after transformation.
 // T62 original CharInfo and synced atlas agree on both A1 and MAGIC1.
 T62:{basic:[1.200,2,8],ORDER_HIGH_THORNPAIN:[.600,1,8]},
 // Original Kundari-family animation markers, independent of private bitmap availability.
 T86:{basic:[.850,4,10],ORDER_DARKKING_SPEAR_RAIN:[.600,3,10]},
 H47:{basic:[.960,5,11],ORDER_GUJIMODARKFIRE:[.720,1,11]},
 // Original Jungjang basic attack and 雷龍擊. 閃電箭 remains a basic-attack passive.
 T51:{basic:[.840,4,7],ORDER_NOERYONG:[.540,1,7]},
 // Original Jiguk basic attack and 炎龍殺陣. Burn creation and refresh remain in celestialMoves.
 T49:{basic:[.960,4,7],ORDER_YEOMRYONG:[.540,1,7]},
 // Original Gwangmok basic attack and 風龍扇. Wind pulse timing and armor shred remain in celestialMoves.
 T52:{basic:[.840,3,7],ORDER_BREATH_OF_WIND_DRAGON:[.540,1,7]},
 // Original Damun basic attack and 雪崩 and 召喚黑鬼 share the exact A2 bank.
 T50:{basic:[1.100,6,8],ORDER_AVALANCHE:[.240,1,2],ORDER_RECALL_HEUKGWI:[.240,1,2]}
})
function startAttack(unit, target, skill = null) {
  if (!skill && (earlyCoastHuntBasic(unit) || swordSoulHuntBasic(unit) || unit.enemy && (unit.monsterCode === "M90" || unit.monsterCode === "I35" || unit.monsterCode === "D176" || unit.monsterCode === "D178" || unit.monsterCode === "M131" || unit.monsterCode === "M132") || nativeAbyssNightmare(unit) || nativeAbyssOrochi(unit) || nativeAbyssSavageforest(unit)) && !canBasicAttack(unit,target)) return
  if (!skill && (!unit.enemy || unit.boss)) sound(unit.sprite === 'hero' ? 'stone' : attackSounds[unit.attackType], unit.enemy ? .8 : .55)
  const angle = Math.atan2(target.y - unit.y, target.x - unit.x)
  const actions = unit.sprite === 'hero' ? null : art[unit.sprite].actions
  const ranged = !skill && normalProjectiles[unit.attackType]
  const alternate = ranged?.attack2 && actions?.attack2 && distance(unit, target) > 82
  const action = skill && actions?.cast ? 'cast' : alternate ? 'attack2' : 'attack'
  const data = actions?.[action]
  const attackRate = skill ? 1 : rateOf(unit)
  // V25 native clone A1: 870 ms, contact frame 5 of 12. The 速射 attack-rate bonus still applies.
  const nativeGuardianTiming=unit.sultanaClone===true&&!skill ? [.870,5,12] : guardianBodyTiming[unit.battleId]?.[skill?.order ?? 'basic']
  const nativeAwakenedDeva = awakenedDevaTiming[unit.battleId]?.[skill ? 1 : 0]
  const windBeeBasic = !skill && unit.battleId === 'H44'
  // H44 CharInfo cast: 620ms with launch at frame 1 of 8. This does not
  // change the flight time or cadence of individual rain packets.
  const nativeWindBeeRain = unit.battleId==='H44' && skill?.order==='ORDER_FLOWER_NEEDLE_RAIN'
  const nativeHangsam=unit.battleId==='T89'
  const nativeWaterHunter=unit.battleId==='H46'
  const nativeFireLizard=unit.battleId==='H45'
  const awakenedDochul=unit.battleId==='T64'
  const nativeDochul=unit.battleId==='D56'
  const nativeFireDragon=unit.battleId==='T121'
  const nativeAwakenedKundari = unit.battleId === 'V29'
  const nativeAwakenedYacha = unit.battleId === 'V28'
  const nativeBaseYacha = unit.battleId === 'T87'
  const nativeIceGunggi = unit.battleId === 'T65'
  const nativeGunggi = unit.battleId === 'D57'
  const nativeTwinBlade = unit.battleId === 'E37'
  const nativeSnowSpirit = unit.battleId === 'E38'
  const nativeDokjo = unit.battleId === 'E36'
  const tauNative = unit.battleId === 'E40'
  const gapmaNative = unit.battleId === 'E41' || unit.battleId === 'E39'
  const iceGolemBasic = !skill && unit.battleId === 'E43'
  const dollNativeBasic = !skill && (unit.battleId === 'D55' || unit.battleId === 'T66')
  // D55 CharInfo ANI_MAGIC1: 180ms, contact frame 1 of 2. Only the cast
  // precedes the existing three breath travel and impact packets.
  const nativeDollDeathbreath = unit.battleId==='D55' && skill?.order==='ORDER_DEATHBREATH'
  // T66 CharInfo cast: 240ms; launch at frame 1 of 2. The three
  // existing wind packets keep their own independent impact delays.
  const nativeAwakenedDollBreath = unit.battleId==='T66' && skill?.order==='ORDER_WIND_DRAGON_BREATH'
  const awakeYamantaka=unit.battleId==='V27'
  const yamantaka = unit.battleId==='T88'
  const duration = nativeAwakenedDollBreath ? .240 : nativeWindBeeRain ? .620 : nativeDollDeathbreath ? .180 : nativeGuardianTiming ? nativeGuardianTiming[0]/attackRate : nativeAwakenedDeva ? nativeAwakenedDeva[0]/attackRate : nativeAwakenedKundari ? (skill ? .7 : .85/attackRate) : nativeAwakenedYacha ? (skill ? .8 : .8/attackRate) : nativeBaseYacha ? (skill ? 1.4 : .72/attackRate) : nativeIceGunggi ? (skill ? .66 : 1.2/attackRate) : nativeGunggi ? (skill ? .54 : 1.2/attackRate) : nativeTwinBlade ? (skill ? .62 : .62/attackRate) : nativeSnowSpirit ? (skill ? .87 : .87/attackRate) : nativeDokjo ? (skill ? 1.12 : 1.12/attackRate) : nativeWaterHunter ? (skill?.order==='ORDER_ICE_SPEAR'?.995:1.2/attackRate) : nativeHangsam ? (skill?.order==='ORDER_DARKKING_GOD_OF_FIRE_RECALL'?.54:.8/attackRate) : unit.nativePrimalFire ? .682/attackRate : nativeFireLizard ? (skill?.order==='ORDER_FIRERAIN_OF_GOD'?.62:1.14 / attackRate) : awakenedDochul ? 1.02/attackRate : unit.dochulAvatar ? .96/attackRate : nativeDochul ? (skill?.order==='ORDER_GHOSTLANGE'?.77:1.02/attackRate) : nativeFireDragon ? (skill?(skill.order==='ORDER_MANAHEAL_DRAGON'?.807:.84):1.08/attackRate) : tauNative ? .745 / attackRate : gapmaNative ? .62 / attackRate : awakeYamantaka ? (skill ? 1.3/(1+(unit.nativeTraits?.AT_GS_DAEWHUI_CASTING_SPD??0)/100) : .8 / attackRate) : yamantaka ? (skill ? .6 : .85 / attackRate) : windBeeBasic ? 1.2 / attackRate : iceGolemBasic ? .620 / attackRate : dollNativeBasic ? 1.680 / attackRate : data ? data[3] / 1000 / attackRate : .54 / run.haste
  const contact = nativeAwakenedDollBreath ? duration/2 : nativeWindBeeRain ? duration/8 : nativeDollDeathbreath ? duration/2 : nativeGuardianTiming ? duration*nativeGuardianTiming[1]/nativeGuardianTiming[2] : nativeAwakenedDeva ? duration*nativeAwakenedDeva[1]/nativeAwakenedDeva[2] : nativeAwakenedKundari ? duration*(skill?3/10:4/13) : nativeAwakenedYacha ? duration*(skill?2/14:2/10) : nativeBaseYacha ? duration*(skill?6/12:6/8) : nativeIceGunggi ? duration*(skill?1:2)/8 : nativeGunggi ? duration*(skill?1:2)/8 : nativeTwinBlade ? duration*(skill?1:2)/8 : nativeSnowSpirit ? duration*(skill?2:4)/12 : nativeDokjo ? 0 : nativeWaterHunter ? duration*(skill?1/14:6/14) : nativeHangsam ? duration*(skill?.order==='ORDER_DARKKING_GOD_OF_FIRE_RECALL'?3/10:4/10) : unit.nativePrimalFire ? duration*5/9 : nativeFireLizard ? duration*(skill?1/8:4/8) : awakenedDochul ? duration*(skill?2/12:9/12) : unit.dochulAvatar ? duration*.5 : nativeDochul ? duration*((skill?2:7)/12) : nativeFireDragon ? duration*((skill?.order==='ORDER_MANAHEAL_DRAGON'?6:7)/11) : tauNative ? duration*3/10 : gapmaNative ? duration*3/8 : awakeYamantaka ? duration*(skill?10/15:4/11) : yamantaka ? duration * (skill ? 1/9 : 8/10) : windBeeBasic ? duration * 3 / 8 : iceGolemBasic ? duration * 3 / 8 : dollNativeBasic ? duration * 2 / 12 : data ? duration * data[2] / data[1] : duration * .48
  // I09/I10 ANI_ATTACK1 is 8 frames over 1200ms; the decoded contact frames are 0 and 6.
  const nightmareBasic = !skill && unit.enemy && (unit.monsterCode === 'I09' || unit.monsterCode === 'I10')
  // P99 ANI_ATTACK1: 11 frames, contact frame 8, 962ms. The existing original A1 art is reused.
  const abyssTigerBasic = !skill && nativeAbyssTiger(unit)
  const nativeMonsterBasicTiming = !skill ? (earlyCoastHuntBasic(unit) ?? swordSoulHuntBasic(unit) ?? forestGroundHuntBasic(unit) ?? ghostHuntBasic(unit) ?? daidunHuntBasic(unit) ?? imjinHuntBasic(unit) ?? sumiHuntBasic(unit) ?? (unit.enemy && Object.hasOwn(originalFieldBasic,unit.monsterCode) ? originalFieldBasic[unit.monsterCode] : null) ?? (nativeAbyssNightmare(unit) ? abyssNightmareBasic[unit.monsterCode] : nativeAbyssIce(unit) ? [.875,8,10] : nativeAbyssOrochi(unit) ? [.787,5,9] : nativeAbyssSavageforest(unit) ? [.962,8,11] : null)) : null
  const attackDuration = nativeMonsterBasicTiming ? nativeMonsterBasicTiming[0] / attackRate : abyssTigerBasic ? .962 / attackRate : nightmareBasic ? 1.2 / attackRate : duration
  const attackContact = nativeMonsterBasicTiming ? attackDuration * nativeMonsterBasicTiming[1] / nativeMonsterBasicTiming[2] : abyssTigerBasic ? attackDuration * 8/11 : nightmareBasic ? attackDuration * (unit.monsterCode === 'I10' ? 6/8 : 0) : contact
  unit.direction = directionFor(target.x - unit.x, target.y - unit.y)
  unit.attack = {target, angle, duration:attackDuration, contact:attackContact, elapsed: 0, hit: false, skill,
    projectile: ranged && (!ranged.attack2 || alternate) ? ranged : null}
  setAction(unit, action)
}

function chiyomeKaiRadius(unit) {
  return (23 + (unit.nativeTraits?.AT_CHIYOME_ACTIVE_AREA ?? 0)) * 32
}

function nativeGroundContactSkill(unit, order) {
  return order === 'ORDER_IMAGINATION' || (order === 'ORDER_ICE_SPEAR' && unit.battleId === 'H46') ||
    (order === 'ORDER_FLOWER_NEEDLE_RAIN' && unit.battleId === 'H44') ||
    (order === 'ORDER_STONE_MAGIC' && unit.battleId === 'U99') ||
    (order === 'ORDER_GRIDING_WIND' && unit.battleId === 'T67') ||
    (order === 'ORDER_FROZEN_ORB' && unit.battleId === 'T30') ||
    (order === 'ORDER_BLUEDRAGON_CUT' && unit.battleId === 'T21') ||
    (order === 'ORDER_AROUSAL_BLUEDRAGON_CUT' && unit.battleId === 'T59')
}

function nativeGroundContactTarget(unit, ability, enemy) {
  return enemy && enemy.hp > 0 && !enemy.airHeight &&
    distance(unit, enemy) <= ability.range &&
    (ability.order !== 'ORDER_IMAGINATION' || (enemy.mana ?? growth.monsterMana[enemy.monsterCode] ?? 0) > 0)
}

// SkillInfo gives both Yacha Provocations 10,000 ms and four tiles. OpenRoad maps one tile to 32.
const yachaProvocation=order=>order==='ORDER_DARKKING_PROVOCATION'||order==='ORDER_GS_YACHA_PROVOCATION'

const yachaTransferOrder = 'ORDER_GS_YACHA_TRANSFER'
function yachaTransferLanding(target) {
  return !!target && Number.isFinite(target.x) && Number.isFinite(target.y) &&
    !blocked(activeChapter(), target.x, target.y + 10, 8)
}
function troopSkillTarget(unit, ability) {
  if (ability.order === yachaTransferOrder) {
    return closest(unit, run.enemies, ability.range, enemy => !enemy.airHeight && yachaTransferLanding(enemy))
  }
  if (yachaProvocation(ability.order)) {
    return run.enemies.some(enemy=>enemy.hp>0 && (ability.taunt.airborne||!enemy.airHeight) &&
      !nativeTauntImmune(enemy) && distance(unit,enemy)<=ability.taunt.radius) ? unit : null
  }
  if (nativeGroundContactSkill(unit, ability.order)) {
    return closest(unit, run.enemies, ability.range, enemy => nativeGroundContactTarget(unit, ability, enemy))
  }
  if (ability.taunt?.airborne) {
    return closest(unit, run.enemies, ability.taunt.radius, enemy => !nativeTauntImmune(enemy)) ? unit : null
  }
  if (ability.order === 'ORDER_CHIYOME_KAI_MAGICRES_DOWN') {
    return closest(unit, run.enemies, chiyomeKaiRadius(unit)) ? unit : null
  }
  if (ability.order === 'ORDER_GS_HANGSAM_HWAMUSIN_RECALL' && activeFireGuardian(unit)) {
    if (!unit.nativeTraits?.AT_GS_HANGSAM_HWAMUSIN_RE_RECALL || run.time < unit.guardian.recallAt) return null
    return closest(unit, run.enemies, ability.range, enemy => !enemy.airHeight &&
      distance(unit.guardian, enemy) > 160 && !blocked(activeChapter(), enemy.x, enemy.y, 8))
  }
  if (ability.order === 'ORDER_MONSTER_SSANGKALJAPI') {
    return !twinBladeFrenzy(unit) && closest(unit,run.enemies,ability.range,e=>!e.airHeight) ? unit : null
  }
  if (ability.order === 'ORDER_MONSTER_GAPMA') {
    return !(unit.gapmaSoulUntil>run.time) && closest(unit,run.enemies,ability.range,e=>!e.airHeight) ? unit : null
  }
  if (ability.order === frostTigerOrder && activeFrostTiger(unit)) return null
  if (ability.order === 'ORDER_RECALL_HEUKGWI' && run.summons.some(ghost=>ghost.iceGhost && ghost.summoner===unit && ghost.hp>0 && ghost.until>run.time)) return null
  if (ability.pick && ability.pick !== 'spot') return pickSkillTarget(unit, ability)
  if (ability.extinguish) {
    return run.hostileFires.find(fire => !fire.extinguished && distance(unit, fire) <= ability.range) ?? null
  }
  if (ability.supply) {
    // 補給術：揀技能冷卻剩最耐嘅隊友
    let best = null, most = 1
    for (const friend of [run.player, ...run.allies]) {
      if (friend === unit || friend.hp <= 0 || distance(unit, friend) > ability.range) continue
      const left = Math.max(0, ...Object.values(friend.skillReadyAt ?? {}).map(at => at - run.time))
      if (left > most) { best = friend; most = left }
    }
    return best
  }
  if (ability.heal) {
    const friends = [run.player, ...run.allies].filter(friend => friend.hp > 0 && friend.hp <= friend.maxHp * .8 &&
      distance(unit, friend) <= ability.range)
    return friends.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null
  }
  if (ability.order !== 'ORDER_MAGIC4C') {
    const eligible = enemy =>
      (ability.anyTarget || Boolean(enemy.airHeight) === Boolean(ability.airOnly))
    if (ability.highestHp) return strongestEnemy(unit, ability.range, eligible)
    return closest(unit, run.enemies, ability.range, eligible)
  }
  let target = null, farthest = 0
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || enemy.airHeight) continue
    const range = distance(unit, enemy)
    if (range <= ability.range && range > farthest) { target = enemy; farthest = range }
  }
  return target
}

function strongestEnemy(origin, range, eligible) {
  let strongest = null
  for (const enemy of run.enemies) {
    if (enemy.hp > (strongest?.hp ?? 0) && eligible(enemy) && distance(origin, enemy) <= range) strongest = enemy
  }
  return strongest
}

function borrowedAttribute(unit, stat) {
  const transfer = unit.borrowedAttributes?.[stat]
  return (unit.passiveAttributes?.[stat] ?? 0) + (transfer?.until > run?.time ? transfer.points : 0)
}

function transferNativeAttribute(unit, target, stat, rankEffect) {
  const points = Math.floor((unit.skillInputs?.[stat] ?? 0) * (unit.nativeTraits?.[rankEffect] ?? 0) / 100)
  if (!points) return
  const transfers = target.borrowedAttributes ??= {}
  const previous = transfers[stat]
  if (!(previous?.until > run.time) || points >= previous.points) transfers[stat] = {points, until: run.time + 12}
}

function jigukStrengthBonus(unit) {
  return unit.jigukStrengthUntil > run?.time ? (unit.skillInputs?.Strength ?? 0)*.2 : 0
}

function twinBladeFrenzy(unit) {
  return unit.battleId==='E37' && unit.twinBladeUntil > run?.time
}

function battleAttributes(unit) {
  const base = unit.skillInputs ?? {}
  const jigukBonus=jigukStrengthBonus(unit), beast=unit.gapmaSoulUntil>run?.time || twinBladeFrenzy(unit)
  if (!unit.borrowedAttributes && !unit.passiveAttributes && !jigukBonus && !beast) return base
  const strength = borrowedAttribute(unit, 'Strength')+jigukBonus+(beast?(base.Strength??0):0)
  return {...base, Strength: (base.Strength ?? 0) + strength,
    Vital: (base.Vital ?? 0) + borrowedAttribute(unit, 'Vital'),
    Dexterity: (base.Dexterity ?? 0)*(beast?2:1) + borrowedAttribute(unit, 'Dexterity'),
    Intelligence: (base.Intelligence ?? 0) + borrowedAttribute(unit, 'Intelligence'),
    AttackPower: (base.AttackPower ?? 0) + strength * .4}
}

function nativeDamageMultiplier(unit) {
  const traits = unit.nativeTraits
  const anger = traits?.AT_GS_YACHA_ANGER_HIT_MAXSTACK ?
    Math.min(traits.AT_GS_YACHA_ANGER_ABILITY_MAXSTACK,
      Math.floor((unit.angerHits ?? 0) / traits.AT_GS_YACHA_ANGER_HIT_MAXSTACK) * traits.AT_GS_YACHA_ANGER_DAMAGE_UP) : 0
  return 1 + (anger + (traits?.AT_YEOPO_DAMAGE ?? 0)) / 100
}

function attackPower(unit, normal = false) {
  const orders = inspiresNearby(unit)
  const bonus = Math.max(0, ...orders.map(ally => ally.nativeTraits?.AT_RAGE ?? 0))
  // 天賦必殺：普攻 12% 機會 3 倍
  const crit = normal && unit.talentCrit && Math.random() < .12 ? 3 : 1
  const stealth = normal && unit.stealthUntil > run?.time ? 1.3 : 1
  const trained = normal ? 1 + (unit.nativeTraits?.AT_GS_YACHA_PROTECT_ATK_DAMAGE_UP ?? 0) / 100 : 1
  const base = unit.damage + (borrowedAttribute(unit, 'Strength')+jigukStrengthBonus(unit)+(twinBladeFrenzy(unit)?(unit.skillInputs?.Strength??0):0)) * .4 + borrowedAttribute(unit, 'Intelligence') * .2
  return (base * (orders.length ? 1.18 : 1) + bonus / 5) * crit * auraMultiplier(unit) * boostOf(unit) * stealth * trained *
    nativeDamageMultiplier(unit)
}

// 智慧（原作全員回法力）：遊戲改為全隊技能冷卻加快
function wisdomBonus() {
  const bonuses = (run?.allies ?? []).filter(ally => ally.hp > 0 && ally.rosterLevel >= 100 &&
    growth.units[ally.battleId]?.skills.includes('ORDER_MANA_UP')).map(ally =>
    10 + Math.floor((ally.rosterLevel - 100) / 2) + (ally.nativeTraits?.AT_CS_INT ?? 0) / 5)
  return 1 + Math.max(0, ...bonuses) / 100
}

function inspiresNearby(unit) {
  return !unit.enemy && run ? run.allies.filter(ally => ally !== unit && ally.hp > 0 && ally.inspires &&
    distance(ally, unit) <= 160) : []
}

function skillDamage(unit, order, extra = {}, phase = 'damage') {
  const formula = growth.damageFormulas[order]
  const inputs = unit.skillInputs ? battleAttributes(unit) : {AttackPower: attackPower(unit), Level: unit.rosterLevel ?? 1,
    Strength: 0, Dexterity: 0, Vital: 0, Intelligence: 0}
  const expression = phase === 'damage' && inputs.Level >= 100 && formula?.damageAt100 ? formula.damageAt100 : formula?.[phase]
  const command = unit.skillInputs ? Math.max(0, ...inspiresNearby(unit).map(ally => ally.nativeTraits?.AT_RAGE ?? 0)) : 0
  const amount = expression ? formulaValue(expression, {...inputs, AttackPower: inputs.AttackPower + command, ...extra}) : attackPower(unit)
  const accuracy = formula?.usesMagicRate ? (unit.magicApplyRate ?? 70) / 70 : 1
  const trait = {ORDER_JUMONG_LIGHTSHOT: 'AT_JM_POWER', ORDER_SNOWFLOWER: 'AT_CS_POWER',
    ORDER_BEASTRUSH: 'AT_DASH', ORDER_DRAWINGSWORD1: 'AT_AMBUSH_DAMAGE', ORDER_LIGHTNING_STRIKE: 'AT_BOMBSHELL_POWER_UP',
    ORDER_THUNDER_EXPLOSION: 'AT_MULAN_POWER_UP', ORDER_MAJO_PALGWAJIN: 'AT_MAJO_POWER_UP',
    ORDER_BOKUTEN_SWORD: 'AT_BOKUTEN_POWER_UP', ORDER_GHOSTLANGE: 'AT_IMPACT'}[order]
  const aura = unit.skillInputs ? auraMultiplier(unit) * boostOf(unit) *
    (unit.focus && run && run.time < unit.focus.until ? unit.focus.power : 1) : 1
  const nativeDamage = expression && unit.skillInputs ? nativeDamageMultiplier(unit) : 1
  return Math.trunc(amount * accuracy * aura * nativeDamage * (unit.skillPower ?? 1) * (1 + (unit.nativeTraits?.[trait] ?? 0) / 100))
}

// Equivalent hits on one target, including overlaps where projectiles spread out.
// A hit budget changes the damage scale and leaves each hit and collision intact.
Object.assign(growth.skillDamageKinds,{ORDER_MONSTER_SEOLRYEONG:'magic',ORDER_MONSTER_DOKJO:'magic',ORDER_MAGIC_ICE_ARROW:'magic',ORDER_DARKNESSDOG:'physical',ORDER_GHOSTLANGE:'physical',ORDER_FIREDRAGON_CALL:'magic',ORDER_MONSTER_TAU:'physical',ORDER_GOD_SPEAR:'physical',ORDER_GS_DAEWHUI_ABSORBWIND:'physical',ORDER_DARKKING_WINDSTORM:'physical',ORDER_WIND_DRAGON_BREATH:'physical',ORDER_DEATHBREATH:'magic',ORDER_MONSTER_NAHANDONGIN:'magic',ORDER_MONSTER_CHEONGDONGSAJA:'magic',ORDER_GS_GUNDARI_THOUSAND_FLASH:'magic',ORDER_DARKKING_SPEAR_RAIN:'magic',ORDER_HIGH_THORNPAIN:'magic',[awakenedJungjangOrder]:'magic',[awakenedDamunOrder]:'magic',[awakenedGwangmokOrder]:'physical',[awakenedJigukOrder]:'magic',ORDER_PHOENIXMETEOR:'magic',ORDER_WHIRLPOOL:'magic',ORDER_YEOMRYONG:'magic',ORDER_AVALANCHE:'magic',ORDER_ICEABSORPTION:'magic',ORDER_WRATH:'magic',ORDER_NOERYONG:'magic',ORDER_LIGHTNING_ARROW:'magic',ORDER_WINDKICK:'physical',ORDER_BREATH_OF_WIND_DRAGON:'physical'})
Object.assign(growth.damageFormulas,{
  ORDER_PERFECT_DEFENSE:{damage:['*','AttackPower',['*',['+',['/','Level',40],1],1.25]],implemented:true},
  ORDER_DARKKING_PROTECT:{damage:['+',['*','AttackPower',20],['*','Intelligence',20]],implemented:true},
  ORDER_FREEZE_RAIN:{damage:['+',['+',['*','AttackPower',10],['*','Intelligence',18]],['*','Level',15]],implemented:true},
  ORDER_FEATHERSRAIN_SKILL:{damage:['*',['+',['+',['*','AttackPower',5],['*','Intelligence',5]],['*','Level',5]],2.8],implemented:true},
  ORDER_MONSTER_SEOLRYEONG:{damage:['+',['*','AttackPower',40],['*','Level',35]],implemented:true},
  ORDER_MONSTER_DOKJO:{damage:['+',['*','AttackPower',8],['*','Level',8]],implemented:true},
  ORDER_MAGIC_ICE_ARROW:{damage:['+',['+',['*','AttackPower',5],['*','Dexterity',10]],['*','Level',5]],implemented:true},
  ORDER_DARKNESSDOG:{damage:['+',['+',['*','AttackPower',15],['*','Strength',18]],['*','Level',15]],implemented:true},
  ORDER_GHOSTLANGE:{damage:['*',['+',['+',['*','AttackPower',12],['*','Strength',12]],['*','Level',10]],1.5],implemented:true},
  ORDER_FIREDRAGON_CALL:{damage:['+',['+',['*','AttackPower',25],['*','Strength',30]],['+',['*','Intelligence',32],['*','Level',30]]],
    secondary:['+',['+',['*','AttackPower',30],['*','Strength',30]],['+',['*','Intelligence',35],['*','Level',30]]],implemented:true},
  ORDER_MONSTER_TAU:{damage:['+',['*','AttackPower',35],['*','Level',25]],side:['+',['*','AttackPower',70],['*','Level',50]],implemented:true},
  ORDER_GOD_SPEAR:{damage:['+',['+',['*','AttackPower',35],['*','Strength',35]],['*','Level',15]],usesMagicRate:true,implemented:true},
  ORDER_GS_DAEWHUI_ABSORBWIND:{damage:['+',['+',['*','AttackPower',20],['*','Vital',25]],['*','Level',20]],implemented:true},
  ORDER_DARKKING_WINDSTORM:{damage:['+',['+',['*','AttackPower',10],['*','Vital',22]],['*','Level',15]],implemented:true},
  ORDER_WIND_DRAGON_BREATH:{damage:['+',['+',['*','AttackPower',10],['*','Vital',25]],['*','Level',15]],implemented:true},
  ORDER_DEATHBREATH:{damage:['*',1.2,['+',['+',['*','AttackPower',10],['*','Vital',15]],['*','Level',10]]],implemented:true},
  ORDER_WRATH:{damage:['*',3,['+',['+',['*','AttackPower',10],['*','Level',5]],['*','Strength',10]]],implemented:true},
  ORDER_NOERYONG:{damage:['+',['+',['*','AttackPower',7],['*','Dexterity',13]],['*','Level',10]],implemented:true},
  ORDER_LIGHTNING_ARROW:{damage:['+',['+',['*','AttackPower',3],['*','Dexterity',6]],['*','Level',8]],usesMagicRate:true,implemented:true},
  ORDER_ICEABSORPTION:{damage:['+',['+',['*','AttackPower',10],['*','Level',20]],['*','Vital',30]],implemented:true},
  ORDER_AVALANCHE:{damage:['*',1.5,['+',['+',['*','AttackPower',15],['*','Intelligence',28]],['*','Level',15]]],implemented:true},
  ORDER_PHOENIXMETEOR:{damage:['*',3,['+',['*','AttackPower',6],['*','Strength',7]]],implemented:true},
  ORDER_WHIRLPOOL:{damage:['*',3,['+',['*','AttackPower',2.5],['*','Vital',4.5]]],implemented:true},
  // 回合技能數值：本作平衡，按力量同武器攻擊成長。
  ORDER_GS_GUNDARI_THOUSAND_FLASH:{damage:['+',['+',['*','AttackPower',7],['*','Dexterity',18]],['*','Level',10]],implemented:true},
  ORDER_MONSTER_NAHANDONGIN:{damage:['+',['*','AttackPower',5],['*','Level',3]],damageAt100:['+',['*','AttackPower',8],['*','Level',8]],implemented:true},
  ORDER_MONSTER_CHEONGDONGSAJA:{damage:['+',['*','AttackPower',40],['*','Level',35]],implemented:true},
  ORDER_DARKKING_SPEAR_RAIN:{damage:['+',['+',['*','AttackPower',7],['*','Dexterity',21]],['*','Level',10]],implemented:true},
  ORDER_HIGH_THORNPAIN:{damage:['+',['+',['*','AttackPower',8],['*','Dexterity',15]],['*','Level',15]],implemented:true},
  [awakenedJungjangOrder]:{damage:['+',['+',['*','AttackPower',15],['*','Dexterity',28]],['*','Level',15]],implemented:true},
  [awakenedDamunOrder]:{damage:['+',['+',['*','AttackPower',15],['*','Intelligence',28]],['*','Level',17]],implemented:true},
  [awakenedGwangmokOrder]:{damage:['+',['+',['*','AttackPower',25],['*','Vital',47]],['*','Level',17]],implemented:true},
  [awakenedJigukOrder]:{damage:['+',['+',['*','AttackPower',20],['*','Strength',20]],['*','Level',17]],
    burn:['+',['+',['*','AttackPower',10],['*','Strength',9]],['*','Level',10]],implemented:true},
  ORDER_YEOMRYONG:{damage:['+',['*','AttackPower',12],['*','Strength',20]],implemented:true}
})
const skillOverlap = {
  ORDER_MONSTER_NAHANDONGIN:22, ORDER_MONSTER_CHEONGDONGSAJA:17, ORDER_HIGH_THORNPAIN:4, ORDER_DARKKING_SPEAR_RAIN:5, ORDER_GS_GUNDARI_THOUSAND_FLASH:5,
  [awakenedJungjangOrder]:2, [awakenedDamunOrder]:4, [awakenedGwangmokOrder]:3, [awakenedJigukOrder]:2, ORDER_PHOENIXMETEOR:3, ORDER_WHIRLPOOL:7, ORDER_YEOMRYONG:5, ORDER_AVALANCHE:2, ORDER_WRATH:4, ORDER_NOERYONG:3, ORDER_WINDKICK:3, ORDER_BREATH_OF_WIND_DRAGON:3,
  ORDER_MAGIC6C: 2,
  ORDER_JUMONG_LIGHTSHOT: 3, ORDER_RECALL_AROUSAL_ARCHER: 10,
  ORDER_NOVA: 12, ORDER_MECHANIC_NOVA: 60, ORDER_FURY_OF_VOLCANO: 6,
  VOLCANO_PROJECTILE: 6, ORDER_AROUSAL_SUSAN_LIGHTNING: 3,
  ORDER_FIRE_SPEAR: 4, ORDER_MECHANIC_QUAKE_VEHICLE: 3,
  ORDER_MECHANIC_ONSLAUGHT_FIREBALL: 3, ORDER_FIRERAIN_OF_GOD: 5,
  ORDER_MAGIC2T: 5, ORDER_FLOWER_NEEDLE_RAIN: 25, ORDER_MAGIC4T: 12, ORDER_DOUBLE_SWORD: 40, ORDER_MAGIC5J: 3,
  // 第二批：按原作 SkillInfo 嘅次數（炮彈數、持續時間 ÷ 間隔）
  ORDER_SHUKRA_SHELLING: 4, ORDER_SAWTOOTH: 4, ORDER_TAEGEUKMUN: 3, ORDER_BUCKSHOT_BULLETS: 5,
  ORDER_ANIMAL_RUSH: 4, ORDER_THROW_SWORD: 10, ORDER_FROZEN_ORB: 7,
  ORDER_SNAKE_BARRIER: 10, ORDER_MAJO_PALGWAJIN: 3, ORDER_BOKUTEN_SWORD: 3, ORDER_THUNDER_EXPLOSION: 3,
  ORDER_HIGH_TAEGEUK: 4, ORDER_GRIDING_WIND: 4, ORDER_HONG_CYCLONE: 8, ORDER_MANSEONYA_DRAGON_RAGE: 6,
  ORDER_SPECIAL_TORNADO2: 3, ORDER_SPECIAL_AROUSAL_KURA_SPECIAL_TORNADO2: 6, ORDER_AROUSAL_BLUEDRAGON_CUT: 3,
  ORDER_AROUSAL_OHENGI_EAGLE_ANGER: 3, ORDER_SNAKE_TRAP: 10, ORDER_GUJIMODARKFIRE: 5, ORDER_BULLS_RUSH: 2,
  ORDER_HANUMAN_TORNADO: 12, ORDER_AWAKENING_TORNADO: 12,
  // 第七批
  ORDER_DARKKING_PROTECT: 8, ORDER_GHOSTLANGE: 12, ORDER_FEATHERSRAIN_SKILL: 20, ORDER_FREEZE_RAIN: 3, ORDER_ICE_SPEAR: 6, ORDER_MONSTER_DOKJO: 6,
  // 第五批
  ORDER_MADNESS_BLADE: 3, ORDER_SHOGUN_ANGRY: 2, ORDER_SHOGUN_ANGRY_LV1: 2, ORDER_SHOGUN_ANGRY_LV2: 2, ORDER_SHOGUN_ANGRY_LV3: 2,
  ORDER_AROUSAL_SEONMU_METEOR: 6, ORDER_YEOPO_FLAME_FURY: 3, ORDER_YEOPO_FLAME_FURY_ZONE: 3,
  ORDER_SULTANA_RECALL: 10, ORDER_SAND_SOLDIER: 10, ORDER_MECHANIC_SIEGE_MODE: 12,
  ORDER_GS_HANGSAM_HWAMUSIN_FLAME_WAVE: 3
}

// 第五批原作傷害公式（SkillDamgeFormula.lua）：progression 未收錄嘅喺度補返
Object.assign(growth.damageFormulas, {
  ORDER_MADNESS_BLADE: {damage: ['+', ['+', ['*', 'AttackPower', 30], ['*', 'Vital', 25]], ['*', 40, 'Level']]},
  ORDER_SHOGUN_ANGRY_LV1: {damage: ['+', ['+', ['*', 'AttackPower', 8], ['*', 'Strength', 11]], ['*', 8, 'Level']]},
  ORDER_SHOGUN_ANGRY_LV2: {damage: ['+', ['+', ['*', 'AttackPower', 9], ['*', 'Strength', 12]], ['*', 9, 'Level']]},
  ORDER_SHOGUN_ANGRY_LV3: {damage: ['+', ['+', ['*', 'AttackPower', 12], ['*', 'Strength', 18]], ['*', 10, 'Level']]},
  ORDER_AROUSAL_SEONMU_METEOR: {damage: ['+', ['+', ['*', 'AttackPower', 15], ['*', 15, 'Level']], ['*', 'Strength', 10]]},
  ORDER_YEOPO_FLAME_FURY: {damage: ['*', ['+', ['+', 'AttackPower', 'Vital'], 'Strength'], 12]},
  ORDER_YEOPO_FLAME_FURY_ZONE: {damage: ['*', ['+', ['+', 'AttackPower', 'Vital'], 'Strength'], 30]},
  ORDER_GS_HANGSAM_HWAMUSIN_FLAME_WAVE: {damage: ['+', ['+', ['*', 'AttackPower', 35], ['*', 'Strength', 36]], ['*', 'Level', 32]]},
  ORDER_GODOFFIRE_ANGER: {damage: ['+', ['*', 'AttackPower', 20], ['*', 'Vital', 10]]},
  ORDER_SULTANA_RECALL: {damage: ['+', ['+', ['*', 'AttackPower', 30], ['*', 'Intelligence', 25]], ['*', 'Level', 30]]},
  ORDER_ATB5_MPHPBURN: {damage: ['*', ['+', 400, 'Intelligence'], 3]}  // 法力當 100：(100 × 4 + 智力) × 3
}, ...['ORDER_THUNDERSHOT', 'ORDER_FIREENERGYPA', 'ORDER_SAND_SOLDIER', 'ORDER_RUSH', 'ORDER_MECHANIC_SIEGE_MODE', 'ORDER_THUNDER_WHEEL', 'ORDER_TELEPORT']
  .filter(order => growth.damageFormulas[order]).map(order => ({[order]: {...growth.damageFormulas[order], implemented: true}})))

function battleSkillDamage(unit, order, extra = {}, phase = 'damage') {
  const raw = skillDamage(unit, order, extra, phase)
  if (raw <= 0) return raw
  const domain = order === 'ORDER_LIGHTNING_ARROW' ? 1 : elementalSkillDomain(unit,attackElement(unit))
  if (!growth.damageFormulas[order]?.damage) return raw * domain
  const timing = growth.skillTimings[order]
  const timedHits = timing?.durationMs && timing.intervalMs ? Math.ceil(timing.durationMs / timing.intervalMs) : 1
  // Player Water Hunter: three contacts at 0/.4/.8, not the six of the monster Ice Spear.
  const overlap = order === 'ORDER_ICE_SPEAR' && unit.battleId === 'H46' ? 3 : skillOverlap[order] ?? timedHits
  const spread = Math.sqrt(overlap)
  const rawPrimary = phase === 'damage' ? raw : skillDamage(unit, order, extra)
  const converted = rawPrimary / (12 * spread)
  const normal = Math.max(1, attackPower(unit))
  const threshold = normal * (order === 'ORDER_MAGIC8K' ? 1.8 : 2.6) / spread
  // A soft threshold compresses late-game extremes while still rewarding stronger builds.
  const adjusted = converted <= threshold ? converted :
    threshold * (1 + .35 * Math.log1p((converted - threshold) / threshold))
  // All 60 rays can hit a target at the impact point. Use one fixed scale for every ray.
  const skillScale = order === 'ORDER_MECHANIC_NOVA' ? .6 : 1
  return adjusted * skillScale * (raw / Math.max(1, rawPrimary)) * domain
}

const dragonCycle = 1.438
// Head centers measured on the original frames at half size.
const dragonHeadOffsets = [[10,37],[-16,37],[-28,37],[-47,29],[-53,23],[-62,10],[-64,-3],[-59,-10],
  [-40,-20],[-26,-23],[-11,-29],[4,-29],[28,-21],[40,-21],[50,-3],[53,0],[56,3],[54,18],[39,29],[28,36]]

function dragonFrames(elapsed) {
  const front = Math.floor(elapsed % dragonCycle / dragonCycle * dragonHeadOffsets.length)
  return [front, (front + 10) % dragonHeadOffsets.length]
}

function launchArc(sprite, origin, target, damage, label, damageKind, delay = 0) {
  const distanceToTarget = distance(origin, target)
  const travel = clamp(.26 + distanceToTarget / 460, .35, .95)
  run.shots.push({sprite, x: origin.x, y: origin.y, arc: {origin, target, start: run.time + delay, travel,
    height: 70 + distanceToTarget * .16}, damage, label, damageKind, life: 1})
}

function castElementalSkill(unit, ability, center, power, damageKind) {
  const label = ability.name
  switch (ability.order) {
    case 'ORDER_FIRE_ROUND_DANCE': {
      const {duration, interval} = skillTiming(ability.order)
      run.skillBursts.push({...center, kind: 'dragonDance', start: run.time, duration})
      run.troopEffects.push({kind: 'dragonDance', start: run.time,
        pulses: repeatedPulses(center, duration, interval),
        next: 0, at: run.time, interval, damage: power, damageKind, label})
      return true
    }
    case 'ORDER_FURY_OF_VOLCANO': {
      const {radius, interval} = skillTiming(ability.order)
      run.skillBursts.push({...center, kind: 'volcano', start: run.time, duration: 3.594})
      run.skillBursts.push({...center, kind: 'volcanoDust', start: run.time + .18, duration: 3.45})
      run.troopEffects.push({kind: 'volcano', pulses: Array(4).fill(center), next: 0,
        at: run.time + .52, interval, radius, damage: power, damageKind, projectileDamage: battleSkillDamage(unit, 'VOLCANO_PROJECTILE'), label})
      return true
    }
    case 'ORDER_MECHANIC_QUAKE_VEHICLE':
      for (let i = 0; i < 3; i++) {
        launchArc('quakeShell', {x: unit.x, y: unit.y - 26},
          {x: center.x + (i - 1) * 29, y: center.y}, power, label, damageKind, i * .17)
      }
      return true
    case 'ORDER_LIGHTNING_FIELD': {
      // 原作雷陣圖：地上光環約 475 像素闊，傷害範圍跟返光環（原作 1:1 比例）
      const {duration, interval} = skillTiming(ability.order), radius = 200
      run.skillBursts.push({...center, kind: 'susanField', start: run.time, duration})
      run.troopEffects.push({kind: 'susanField', pulses: repeatedPulses(center, duration, interval), next: 0,
        at: run.time + .09, interval, radius, damage: power, damageKind, label})
      return true
    }
    case 'ORDER_AROUSAL_SUSAN_LIGHTNING': {
      // 原作連雷擊：先 X 字、再十字輪換兩次落雷，每 0.5 秒一輪，唔打空中
      const waves = [[[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]], [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]]]
      waves.forEach((wave, i) => run.troopEffects.push({kind: 'susanStrike', next: 0, interval: 0,
        pulses: wave.map(([dx, dy]) => ({x: center.x + dx * 80, y: center.y + dy * 58})),
        at: run.time + .25 + i * .5, radius: 64, damage: power, damageKind, label}))
      return true
    }
    case 'ORDER_FIRE_SPEAR': {
      const positions = [[0,0],[-42,-25],[42,-25],[-42,25],[42,25]]
        .map(([x,y]) => ({x: center.x + x, y: center.y + y}))
      for (const [index, position] of positions.entries()) {
        run.skillBursts.push({...position, kind: 'fireSpear', start: run.time + index * .07, duration: 1.438})
      }
      run.troopEffects.push({kind: 'fireSpear', pulses: positions, next: 0,
        at: run.time + .38, interval: .07, radius: 39, damage: power, damageKind, label})
      return true
    }
    case 'ORDER_AIR_BULLET': {
      const {radius, duration, interval} = skillTiming(ability.order)
      const pulses = repeatedPulses(center, duration, interval).map((point, i) => ({...point, variant: i}))
      for (const pulse of pulses) {
        run.skillBursts.push({...pulse, y: pulse.y - 52, kind: 'airMissile' + (pulse.variant + 1),
          start: run.time + pulse.variant * interval, duration: 1.294})
      }
      run.troopEffects.push({kind: 'airBullet', pulses, next: 0, at: run.time + .32,
        interval, radius, damage: power, damageKind, label})
      return true
    }
    case 'ORDER_ONSLAUGHT_FIREBALL':
    case 'ORDER_MECHANIC_ONSLAUGHT_FIREBALL':
    case 'ORDER_GARUDA': {
      const garuda = ability.order === 'ORDER_GARUDA'
      const advanced = ability.order === 'ORDER_MECHANIC_ONSLAUGHT_FIREBALL'
      const angle = Math.atan2(center.y - unit.y, center.x - unit.x)
      const lanes = advanced ? [-.24, 0, .24] : [0]
      for (const lane of lanes) {
        const heading = angle + lane
        run.shots.push({sprite: garuda ? 'garudaFlight' : 'fireDragonFlight',
          x: unit.x + Math.cos(angle) * 23, y: unit.y + Math.sin(angle) * 23,
          angle: heading, born: run.time, life: Infinity, label, damage: power, damageKind,
          line: {distance: garuda ? 420 : advanced ? 465 : 380, radius: garuda ? 48 : 37, hit: new Set()}})
      }
      return true
    }
    case 'ORDER_FIRERAIN_OF_GOD': {
      const pulses = [[0,0],[-53,-40],[53,-40],[-53,40],[53,40]].map(([x,y]) => ({x: center.x + x, y: center.y + y}))
      for (const [index, pulse] of pulses.entries()) {
        run.skillBursts.push({...pulse, kind: 'phoenixFireRain', start: run.time + index * .14, duration: 1.869})
      }
      run.troopEffects.push({kind: 'fireRain', pulses, next: 0, at: run.time + .41,
        interval: .14, radius: 53, damage: power, damageKind, label})
      return true
    }
    default: return false
  }
}

function castTroopSkill(unit, target, ability) {
  if (unit.enemy || attackElement(unit) !== '地') return performTroopSkill(unit,target,ability)
  const fields = run.troopEffects.length, shots = run.shots.length, summons = run.summons.length
  performTroopSkill(unit,target,ability)
  for (let i=fields; i<run.troopEffects.length; i++) run.troopEffects[i].earthDomainSource ??= unit
  for (let i=shots; i<run.shots.length; i++) run.shots[i].earthDomainSource ??= unit
  for (let i=summons; i<run.summons.length; i++) run.summons[i].element ??= '地'
}

function performTroopSkill(unit, target, ability) {
  if (!ability) return
  if (ability.order === 'ORDER_CHIYOME_KAI_MAGICRES_DOWN' || yachaProvocation(ability.order) || ability.taunt?.airborne) target = troopSkillTarget(unit, ability)
  if (nativeGroundContactSkill(unit, ability.order) && (!run.enemies.includes(target) || !nativeGroundContactTarget(unit, ability, target))) {
    target = troopSkillTarget(unit, ability)
    if (!target) return
  }
  if (!target || target.hp <= 0 || (ability.order === 'ORDER_SAND_SOLDIER' && (target.airHeight || !run.enemies.includes(target))) || (ability.airOnly && (!target.airHeight || !run.enemies.includes(target))) || distance(unit, target) > ability.range || ((ability.order === awakenedJigukOrder || ability.order === awakenedGwangmokOrder || ability.order === awakenedDamunOrder || ability.order === frostTigerOrder || ability.order === 'ORDER_HIGH_THORNPAIN' || ability.order === 'ORDER_MONSTER_CHEONGDONGSAJA' || ability.order === 'ORDER_MONSTER_NAHANDONGIN' || ability.order === 'ORDER_SULTANA_RECALL' || ability.order === 'ORDER_DEATHBREATH') && target.airHeight) || ability.heal || ability.supply || ability.extinguish ||
      (ability.pick && ability.pick !== 'spot')) {
    target = troopSkillTarget(unit, ability)
  }
  if (!target || (ability.order === yachaTransferOrder && !yachaTransferLanding(target)) || (ability.order === frostTigerOrder && activeFrostTiger(unit))) return
  const recalling = ability.order === 'ORDER_GS_HANGSAM_HWAMUSIN_RECALL' && activeFireGuardian(unit)
  if (recalling && (!unit.nativeTraits?.AT_GS_HANGSAM_HWAMUSIN_RE_RECALL || run.time < unit.guardian.recallAt)) return
  if (!recalling) {
    const recovery = wisdomBonus() + (unit.passiveAttributes?.MysteryRecovery ?? 0) / 100 + shadowWallRecovery(unit)
    unit.skillReadyAt[ability.order] = run.time + ability.cooldown * (unit.skillRecovery ?? 1) / recovery
  }
  const power = battleSkillDamage(unit, ability.order)
  const damageKind = growth.skillDamageKinds[ability.order] ?? 'magic'
  const center = {x: target.x, y: target.y}
  unit.abilityBanner = {name: ability.name, until: run.time + 1.15}
  sound(skillSound(ability.order))
  if (ability.extinguish) {
    for (const fire of run.hostileFires) {
      if (fire.extinguished || distance(unit, fire) > ability.range) continue
      fire.extinguished = true
      run.skillBursts.push({x: fire.x, y: fire.y, kind: 'extinguish', start: run.time, duration: 1.438})
    }
    return
  }
  if (castBatchSix(unit, ability, target, center, power, damageKind)) return
  if (castBatchSeven(unit, ability, target, center, power, damageKind)) return
  if (castElementalSkill(unit, ability, center, power, damageKind)) return
  if (ability.order === 'ORDER_MANY_ARROW' || ability.order === 'ORDER_AROUSAL_SIHO_LIGHTNING') {
    const lightning = ability.order === 'ORDER_AROUSAL_SIHO_LIGHTNING'
    const level = unit.skillInputs?.Level ?? unit.rosterLevel ?? 1
    // Awakened 雷電矢 uses the decoded fixed AoE; basic 百萬視 keeps its level-scaled area.
    const kind = lightning ? 'sihoLightning' : 'sihoArrowRain'
    const timing = lightning ? skillTiming(ability.order) : {duration: 1, interval: 0}
    const radius = lightning ? timing.radius : (2 + Math.floor(level / 20)) * 32
    const pulses = lightning ? repeatedPulses(center, timing.duration, timing.interval) : [center]
    run.skillBursts.push({...center, radius, kind, start: run.time, duration: lightning ? .863 : .575})
    run.troopEffects.push({pulses, next: 0, at: run.time + .35, interval: timing.interval,
      radius, damage: power, damageKind, airborne: true, kind, label: ability.name,
      freezePercent: growth.skillTimings[ability.order]?.freezePercent})
    return
  }
  if (ability.order === 'ORDER_IMAGINATION') {
    const mana = target.mana ?? growth.monsterMana[target.monsterCode] ?? 0
    if (!mana) return
    // The original damage function receives the amount drained from the target.
    const drained = Math.min(mana, 300)
    target.mana = mana - drained
    run.skillBursts.push({...center, kind: 'sihoSpirit', start: run.time, duration: .575})
    damage(target, battleSkillDamage(unit, ability.order, {siSnatchedMP: drained}), false, ability.name, 'hit', damageKind, attackElement(unit))
    return
  }
  if (ability.order === 'ORDER_RECALL_AROUSAL_ARCHER') {
    const level = unit.skillInputs?.Level ?? unit.rosterLevel ?? 1
    for (const [index, id] of (level >= 150 ? ['U44', 'U45'] : ['U44']).entries()) {
      const form = growth.units[id]
      loadMercenaryArt(form.sprite)
      run.summons.push(makeActor(form.sprite, unit.x + (index ? 18 : -18), unit.y + 16,
        {battleId: id, attackType: form.attack, damage: power, damageKind, reach: form.reach, scale: form.scale,
          until: run.time + 8, patrolAt: run.time + 1, patrolAngle: index * Math.PI}))
    }
    run.skillBursts.push({x: unit.x, y: unit.y, kind: 'cloneAppear', start: run.time, duration: .58})
    return
  }
  if (ability.order === 'ORDER_RECALL_HEUKGWI') {
    if (target.airHeight || run.summons.some(ghost=>ghost.iceGhost && ghost.summoner===unit && ghost.hp>0 && ghost.until>run.time)) return
    const strength = 1 + (unit.nativeTraits?.AT_HEUKGWI_STRENGTHENING ?? 0) / 100
    const ghostPower = attackPower(unit) * strength
    const ghost=callSummon(unit,'merc-D57',center,{hp:Math.round(unit.maxHp*1.05*strength),damage:Math.round(ghostPower*.35),
      damageKind:'magic',reach:43,mobility:.9,iceGhost:{charged:0,power:Math.max(1,ghostPower*1.35)}})
    tauntAround(ghost,135,4.5)
    return
  }
  if (ability.order === awakenedJigukOrder) {
    if (target.airHeight) return
    const stats=unit.nativeTraits ?? {}
    const hitBefore=new WeakMap()
    const burnPower=battleSkillDamage(unit,awakenedJigukOrder,{},'burn')*(1+(stats.AT_GS_JIGUK_BURN_DAMAGE??0)/100)
    unit.jigukStrengthUntil=run.time+5
    run.skillBursts.push({...center,kind:'celestialRing',original:'jigukAwakenedFire',color:ability.color,radius:ability.radius,
      start:run.time,duration:1.438})
    run.troopEffects.push({pulses:[center,center], next:0, at:run.time+.2, interval:1, radius:ability.radius, damage:power, damageKind,
      label:ability.name, element:'火', airborne:false, stunPercent:stats.AT_GS_JIGUK_BOUNDARY_STUN??0,
      amountFor:enemy=>{
        if (!hitBefore.has(enemy)) {
          const burn=enemy.awakenedJigukBurn
          hitBefore.set(enemy,burn?.until>run.time?burn.stacks:0)
        }
        const extra=Math.min(stats.AT_GS_JIGUK_BOUNDARY_DAMAGE_MAX??0,hitBefore.get(enemy)*(stats.AT_GS_JIGUK_BOUNDARY_DAMAGE??0))
        return power*(1+(stats.AT_GS_JIGUK_DAMAGE??0)/100)*(1+extra/100)
      },
      afterHit:enemy=>{
        const burn=enemy.awakenedJigukBurn
        if(burn?.casts.has(hitBefore)) return
        applyAwakenedJigukBurn(enemy,burnPower,stats,hitBefore)
      }})
    return
  }
  if (ability.order === awakenedJungjangOrder) {
    const t=unit.nativeTraits??{}
    const raw=power*(1+(t.AT_GS_JUNGJANG_ELECTRIC_SHOCK??0)/100)
    run.skillBursts.push({...center,kind:'jungjangStrike',radius:ability.radius,color:ability.color,start:run.time,duration:1.438})
    run.troopEffects.push({pulses:[center,center],next:0,at:run.time+.25,interval:.5,radius:ability.radius,damage:raw,damageKind,
      airborne:'both',label:ability.name,element:'雷',stunPercent:10,stunDuration:.65,
      criticalFor:()=>Math.random()*100<(t.AT_GS_JUNGJANG_SHOCK_DAMAGE??0) ? 3*(1+(t.AT_GS_JUNGJANG_REMOTE_CRITICAL_DMG??0)/100) : false,
      amountFor:enemy=>raw*(enemy.airHeight?(t.AT_GS_JUNGJANG_REMOTE_AIR_DMG??1):1),
      afterHit:enemy=>{
        const shred=t.AT_GS_JUNGJANG_SHOCK_MAGICRESIST??0
        const active=enemy.resistanceShreds?.magic?.jungjangAwakened
        if (enemy.airHeight&&shred&&(!(active?.until>run.time)||active.points<=shred))
          applyResistanceShred(enemy,'magic','jungjangAwakened',shred,15)
        if(Math.random()*100 < (t.AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RATE??0)) jungjangCharge(unit,enemy,power,t)
      }})
    return
  }
  if (ability.order === frostTigerOrder) {
    summonFrostTiger(unit,center)
    return
  }
  if (ability.order === awakenedDamunOrder) {
    const t=unit.nativeTraits ?? {}
    const angle=Math.atan2(center.y-unit.y,center.x-unit.x)
    const effect={pulses:[center,center,center,center],next:0,at:run.time+.26,interval:.5,radius:ability.radius,damage:power,
      damageKind,label:ability.name,element:'水',airborne:false,freezePercent:5,freezeDuration:.7,
      onPulse:()=>{
        const count=Math.max(1,run.enemies.filter(e=>e.hp>0&&!e.airHeight&&distance(e,center)<=ability.radius).length)
        const low=t.AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE??0, high=t.AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE_MAX??0
        const focus=low+(high-low)/count
        const rest=activeFrostTiger(unit) ? t.AT_AWAKE_DAMUN_REST_ADD_WATERFALL_DAMAGE??0 : 0
        effect.damage=power*(1+((t.AT_AWAKE_DAMUN_CONCENTRATE_DAMAGE??0)+focus+rest)/100)
      },
      afterHit:enemy=>{
        const points=t.AT_AWAKE_DAMUN_STRENGTHENING_MAGICRESIST??0
        const previous=enemy.resistanceShreds?.magic?.damunIce
        if (points && (!(previous?.until>run.time)||points>=previous.points)) applyResistanceShred(enemy,'magic','damunIce',points,10)
      }}
    run.skillBursts.push({...center,kind:'damunWaterfall',angle,radius:ability.radius,color:ability.color,start:run.time,duration:2})
    run.troopEffects.push(effect)
    return
  }
  if (ability.order === awakenedGwangmokOrder) {
    if (target.airHeight) return
    const traits = unit.nativeTraits ?? {}
    const stack = traits.AT_GS_GWANGMOK_INCREASE_DAMAGE ?? 0
    const phase = stack ? 1 + (unit.gwangmokWindPhase ?? 0) % 3 : 0
    if (stack) unit.gwangmokWindPhase = phase
    const combo = phase === 3 ? traits.AT_GS_GWANGMOK_COMBO_ADD_DAMAGE : 0
    const bonus = (traits.AT_GS_GWANGMOK_WINDSPEAR_DAMAGE_UP ?? 0) + phase * stack + (combo ?? 0)
    // 本作：成功施放按 1→2→3 循環；固定傷害按最大體力換算，不吃怪物打抗。
    const fixed = unit.maxHp*(traits.AT_GS_GWANGMOK_CONTINUE_ADD_DAMAGE??0)/1000 +
      (traits.AT_GS_GWANGMOK_INCREASE_FIXED_DAMAGE??0)/12
    const impact = traits.AT_GS_GWANGMOK_WIND_PHYSICSRESIST ?? 0
    const angle=Math.atan2(center.y-unit.y,center.x-unit.x)
    run.skillBursts.push({...center,kind:'celestialWind',original:'gwangmokWind',angle,color:ability.color,
      radius:ability.radius,start:run.time,duration:1.5})
    run.troopEffects.push({pulses:[center,center,center],next:0,at:run.time+.25,interval:.5,radius:ability.radius,
      damage:power*(1+bonus/100),fixedDamage:fixed,damageKind,label:ability.name,element:'風',airborne:false,
      onHit:impact ? enemy => {
        const current=enemy.resistanceShreds?.physical?.windDragon
        if (!(current?.until > run.time) || current.points <= impact)
          applyResistanceShred(enemy,'physical','windDragon',impact,10,'gwangmokAwakened')
      } : null})
    return
  }
  const celestial = celestialMoves[ability.order]
  if (celestial) {
    if (target.airHeight && !celestial.anyTarget) return
    const element = unitElement(unit.battleId)
    const origin = celestial.wind === 'kick' ? {x:unit.x,y:unit.y} : center
    const angle = Math.atan2(center.y-unit.y,center.x-unit.x)
    const dragonWind = ability.order === 'ORDER_BREATH_OF_WIND_DRAGON'
    const thunderDragon = ability.order === 'ORDER_NOERYONG'
    const windBonus = dragonWind ? (unit.nativeTraits?.AT_GALE ?? 0) : 0
    const thunderBonus = thunderDragon ? (unit.nativeTraits?.AT_ELECTRIC_SHOCK ?? 0) : 0
    const snowBonus = ability.order === 'ORDER_AVALANCHE' ? (unit.nativeTraits?.AT_HEUKGWI_CONCENTRATE ?? 0) : 0
    const jigukFire = ability.order === 'ORDER_YEOMRYONG' && unit.battleId === 'T49'
    const fireBonus = jigukFire ? (unit.nativeTraits?.AT_YEOMRYONG_DAMAGE_UP ?? 0) : 0
    // 原作有獨立灼傷；本作用未計火劫嘅直接傷害 20% 作每秒基礎傷害。
    const burnPower = jigukFire ? power * .2 * (1 + (unit.nativeTraits?.AT_BURN_DAMAGE ?? 0) / 100) : 0
    const burnShred = jigukFire ? (unit.nativeTraits?.AT_BURN_MAGICRESIST ?? 0) : 0
    const impact = dragonWind ? (unit.nativeTraits?.AT_WINDDRAGON_IMPACT ?? 0) : 0
    run.skillBursts.push({...origin,kind:celestial.wind ? 'celestialWind' : 'celestialRing',color:celestial.color,radius:celestial.radius,
      wind:celestial.wind,angle,
      start:run.time,duration:.37+celestial.interval*(celestial.hits-1),style:ability.order})
    run.troopEffects.push({pulses:Array(celestial.hits).fill(origin),next:0,at:run.time+.3,
      interval:celestial.interval,radius:celestial.radius,
      damage:power*(1+(windBonus+thunderBonus+snowBonus+fireBonus)/100),damageKind,label:ability.name,element,stunPercent:celestial.stunPercent,
      tripleChance:thunderDragon ? (unit.nativeTraits?.AT_SHOCK ?? 0) : 0,
      onHit: impact ? enemy => {
        const current = enemy.resistanceShreds?.physical?.windDragon
        if (!(current?.until > run.time) || current.points <= impact)
          applyResistanceShred(enemy,'physical','windDragon',impact,10)
      } : null,
      afterHit:jigukFire ? enemy => applyJigukBurn(enemy,burnPower,burnShred) : null,
      onPulse:celestial.lightning ? (_effect,at)=>{
        run.skillBursts.push({x:at.x,y:at.y,kind:'celestialSpark',color:celestial.color,start:run.time,duration:.34})
      } : null,
      airborne:celestial.anyTarget ? 'both' : false,
      drainTo:celestial.drain ? unit : null, drainRate:celestial.drain})
    return
  }
  const legendaryField = {
    ORDER_SNOWFLOWER: 'snowFlower', ORDER_BEASTRUSH: 'beastRush',
    ORDER_DRAWINGSWORD1: 'drawingSword', ORDER_LIGHTNING_STRIKE: 'moosunBlast'
  }[ability.order]
  if (legendaryField) {
    const spec = growth.skillTimings[ability.order]
    const {duration, interval, radius} = skillTiming(ability.order)
    const delay = legendaryField === 'moosunBlast' ? .719 : .22
    const direction = directionFor(center.x - unit.x, center.y - unit.y)
    if (legendaryField === 'beastRush') {
      const side = Math.atan2(center.y - unit.y, center.x - unit.x) + Math.PI / 2
      for (const [i, kind] of ['beastBison', 'beastLeopard', 'beastBear'].entries()) {
        const offset = (i - 1) * 35
        run.skillBursts.push({x: unit.x + Math.cos(side) * offset, y: unit.y + Math.sin(side) * offset,
          kind, to: center, start: run.time + i * .12, duration: .83, direction})
      }
    } else if (legendaryField === 'drawingSword') {
      run.skillBursts.push({...center, kind: 'drawSword' + packedDirection[direction], start: run.time,
        duration, flip: direction > 4})
    } else {
      if (legendaryField === 'moosunBlast') run.skillBursts.push({...center, kind: 'moosunBomb', start: run.time, duration: delay})
      run.skillBursts.push({...center, kind: legendaryField, start: run.time + delay, duration})
    }
    run.troopEffects.push({kind: legendaryField, pulses: repeatedPulses(center, duration, interval),
      next: 0, at: run.time + delay, interval, radius, damage: power, damageKind, label: ability.name,
      freezePercent: spec.freezePercent, freezeDuration: legendaryField === 'snowFlower' ? 3 : undefined,
      stunPercent: legendaryField === 'moosunBlast' ? 20 : spec.stunPercent,
      magicShred: legendaryField === 'moosunBlast' ? unit.nativeTraits?.AT_BOMBSHELL_MAGIC_RESIST_DOWN : 0,
      shredGroup: 'legendaryGround',
      tripleChance: legendaryField === 'drawingSword' ? unit.nativeTraits?.AT_AMBUSH_CRITICAL : 0})
    return
  }
  const newField = {
    ORDER_SWORD_DANCE: 'swordDance', ORDER_SNOWSTORM: 'snowstorm', ORDER_SNOW_BLIZZARD: 'snowBlizzard',
    ORDER_MECHANIC_ICE_POISON: 'icePoison', ORDER_MAGICBOMB: 'magicBomb'
  }[ability.order]
  if (newField) {
    const timing = growth.skillTimings[ability.order]
    const duration = (timing.durationMs ?? 2156) / 1000
    const interval = (timing.intervalMs ?? 0) / 1000
    const radius = timing.radius * 32
    if (newField === 'snowBlizzard') run.skillBursts.push({...center, radius, kind: 'snowBlizzardGround', start: run.time, duration})
    if (newField === 'icePoison') run.skillBursts.push({...center, radius, kind: 'poisonExplosion', start: run.time + .2, duration})
    run.skillBursts.push({...center, radius, kind: newField, start: run.time, duration})
    run.troopEffects.push({pulses: interval ? repeatedPulses(center, duration, interval) : [center],
      next: 0, at: run.time + .25, interval, radius, damage: power, damageKind, kind: newField, label: ability.name,
      freezePercent: timing.freezePercent, slowPercent: timing.slowPercent,
      expires: run.time + duration, manaDrain: timing.manaDrain})
    return
  }
  if (ability.supply) {
    // 原作補給比例：道術 1:1.2、舜飛燕／投石車 1:2 → 遊戲換算成即時減冷卻 2.4 秒／4 秒
    const cut = ability.order==='ORDER_MANAHEAL_DRAGON' ? 5 : ['U91', 'U106', 'T53'].includes(unit.battleId) ? 4 : 2.4
    for (const [order, at] of Object.entries(target.skillReadyAt ?? {})) target.skillReadyAt[order] = Math.max(run.time, at - cut)
    run.skillBursts.push({...center, attach: target, kind: 'healSpell', start: run.time, duration: .7})
    return
  }
  if (ability.heal) {
    const amount=unit.battleId==='E39'
      ? Math.min(72,Math.round(16+(battleAttributes(unit).Intelligence??0)*.28))
      : Math.min(46,12+power*.44)
    target.hp = Math.min(target.maxHp,target.hp+amount)
    run.skillBursts.push({...center, attach: target, kind: 'healSpell', start: run.time, duration: .7})
    return
  }
  if (ability.order === 'ORDER_CLON') {
    const nearby = !blocked(activeChapter(), unit.x + 22, unit.y + 13, 6)
    const clone = makeActor(unit.sprite, unit.x + (nearby ? 22 : 0), unit.y + (nearby ? 13 : 0), {
      direction: unit.direction, scale: unit.scale, reach: unit.reach, damage: Math.round(.52 * power),
      attackRate: unit.attackRate, mobility: unit.mobility, gearSpeed: unit.gearSpeed, gearGuard: unit.gearGuard,
      until: run.time + 8, damageKind: unit.damageKind, attackType: unit.attackType, patrolAt: run.time + 1.3, patrolAngle: 1
    })
    run.summons.push(clone)
    run.skillBursts.push({x: clone.x, y: clone.y, kind: 'cloneAppear', start: run.time, duration: .58})
    return
  }
  if (ability.order === 'ORDER_GS_GUNDARI_THOUSAND_FLASH') {
    const t=unit.nativeTraits ?? {}, radius=6*16, duration=2.01, interval=.5
    const bands=Math.floor(distance(unit,center)/80) // OpenRoad tile scale: 16 px.
    const harm=power*(1+(t.AT_GS_GUNDARI_FLASH_DAMAGE??0)/100)*(1+bands*(t.AT_GS_GUNDARI_STIGMA_FLASH_DAMAGE??0)/100)
    const every=t.AT_GS_GUNDARI_BURST_MOVE_STOP
    unit.kundariFlashCasts=(unit.kundariFlashCasts??0)+1
    const root=every>0 && unit.kundariFlashCasts%every===0
    const rooted=new Set()
    run.skillBursts.push({...center,kind:'kundariAwakenedFlash',start:run.time,duration,radius})
    run.troopEffects.push({pulses:repeatedPulses(center,duration,interval),next:0,at:run.time,interval,radius,airborne:'both',
      damage:harm,damageKind,element:'雷',kind:'kundariAwakenedFlash',label:ability.name,
      onHit:enemy=>{
        if (enemy.airHeight) applyResistanceShred(enemy,'magic','kundariAwakenedFlash',10,10+(t.AT_GS_GUNDARI_MAGIC_RESIST_TIME??0))
        // OpenRoad uses boss/control immunity instead of the original enemy-grade gate.
        if (enemy.boss || enemy.controlImmune) return
        if (root && !rooted.has(enemy)) { rooted.add(enemy); stopEnemy(enemy,t.AT_GS_GUNDARI_BURST_MOVE_STOP_TIME) }
        if (Math.random() < .15) stopEnemy(enemy,1)
      },
      criticalFor:()=>{
        // OpenRoad adapts critical hits to its usual 1.6× scale and 12% baseline.
        if (Math.random() >= .12) return false
        if (unit.hp>0 && t.AT_GS_GUNDARI_BURST_DAMAGE_UP>0) {
          unit.kundariBattleCry={until:run.time+t.AT_GS_GUNDARI_BURST_TIME,points:t.AT_GS_GUNDARI_BURST_DAMAGE_UP}
        }
        return 1.6*(1+bands*(t.AT_GS_GUNDARI_STIGMA_CRITICAL_DAMAGE??0)/100)
      }})
    return
  }
  if (ability.order === 'ORDER_FIREDRAGON_CALL') {
    const follow=battleSkillDamage(unit,ability.order,{},'secondary')
    run.skillBursts.push({...center,kind:'fireDragonNativeRecall',start:run.time,duration:4.313})
    run.troopEffects.push({kind:'fireDragonNativeRecall',pulses:[center,center],next:0,at:run.time+.3,interval:.5,
      radius:128,damage:power,secondary:follow,damageKind,element:'火',airborne:false,label:ability.name})
    return
  }
  if (ability.order === 'ORDER_MONSTER_SSANGKALJAPI') {
    if (unit.battleId!=='E37' || target!==unit || twinBladeFrenzy(unit)) return
    unit.twinBladeUntil=run.time+8
    run.skillBursts.push({x:unit.x,y:unit.y,attach:unit,kind:'statusRing',
      color:'#f8c886',radius:35,start:run.time,duration:8})
    return
  }
  if (ability.order === 'ORDER_MONSTER_GAPMA') {
    unit.gapmaSoulUntil=run.time+8
    run.skillBursts.push({x:unit.x,y:unit.y,attach:unit,kind:'gapmaSoul',start:run.time,duration:8})
    return
  }
  if (ability.order === 'ORDER_GOD_SPEAR') {
    if (!target.airHeight && target.hp>0) {
      const angle=Math.atan2(target.y-unit.y,target.x-unit.x)
      run.skillBursts.push({...center,kind:'gapmaGodSpear',angle,start:run.time,duration:1.294})
      damage(target,power,false,ability.name,'hit',damageKind,attackElement(unit))
    }
    return
  }
  if (ability.order === 'ORDER_GS_DAEWHUI_ABSORBWIND') {
    const t=unit.nativeTraits??{}, rapid=(t.AT_GS_DAEWHUI_CASTING_SPD??0)>0
    const radius=132+(t.AT_GS_DAEWHUI_ABSORB_WIND_RANGE??0)*16
    const duration=rapid?1.6:7, amount=power*(1+(t.AT_GS_DAEWHUI_ABSORB_WIND_DAMAGE??0)/100)
    const burst={...center,start:run.time,duration,kind:'yamantakaAwakeWind',rapid,radius}
    const detonation=rapid?{...center,start:run.time+.6,duration:1.156,kind:'yamantakaAwakeExplode',radius}:null
    run.skillBursts.push(burst)
    if (detonation) run.skillBursts.push(detonation)
    const placements=(unit.awakeWinds??[]).filter(e=>e.next<e.pulses.length)
    if (placements.length>=2) {
      const previous=placements.shift()
      previous.next=previous.pulses.length
      previous.burst.duration=0
      if (previous.detonation) previous.detonation.duration=0
    }
    const n=rapid?3:9, step=rapid?.3:.75
    const field={kind:'yamantakaAwakeWind',burst,detonation,pulses:Array(n).fill(center),next:0,at:run.time+step,interval:step,
      radius,airborne:'both',damage:amount/n,secondary:null,damageKind,element:'風',label:ability.name,
      onPulse:effect=>{
        if (rapid) {
          effect.damage=effect.next===n-1?amount*(1+(t.AT_GS_DAEWHUI_BOMB_DAMAGE??0)/100)/3:amount/3
          return
        }
        // Alternating pull/release windows mimic native grouping. Preserve boss and terrain safety.
        if (effect.next%3===2) return
        for (const foe of run.enemies) {
          if (foe.hp<=0 || foe.boss || foe.finalBoss || foe.practiceDummy || nativeWindPullImmune(foe)) continue
          const d=distance(foe,center)
          if (d<=8 || d>radius) continue
          const q=Math.min(24,d-8)/d, x=foe.x+(center.x-foe.x)*q, y=foe.y+(center.y-foe.y)*q
          if (foe.airHeight || !blocked(activeChapter(),x,y,8)) {foe.x=x;foe.y=y}
        }
      },
      afterHit:enemy=>{
        applyResistanceShred(enemy,'physical','yamantakaAwakeWind',10+(t.AT_GS_DAEWHUI_PHYSICS_RESIST??0),10)
        if (t.AT_GS_DAEWHUI_DECREASE_ATT_SPD) {
          const slow=1-t.AT_GS_DAEWHUI_DECREASE_MOVE_SPD/100
          if (!(enemy.slowedUntil>run.time) || enemy.slowFactor>=slow) {
            enemy.slowFactor=slow;enemy.slowedUntil=run.time+2
          }
          const rate=1-t.AT_GS_DAEWHUI_DECREASE_ATT_SPD/100
          if (!(enemy.awakeWindAttackSlow?.until>run.time) || enemy.awakeWindAttackSlow.rate>=rate) {
            enemy.awakeWindAttackSlow={rate,until:run.time+2}
          }
        }
        markSandExposure(enemy,t.AT_GS_DAEWHUI_DECREASE_ELEMENT??0)
      }}
    placements.push(field);unit.awakeWinds=placements
    run.troopEffects.push(field)
    return
  }
  if (ability.order === 'ORDER_DARKKING_WINDSTORM') {
    // Original field lasts 7s and is limited to one per caster; space/force converted to arena units.
    if (unit.windstorm) {
      unit.windstorm.next=unit.windstorm.pulses.length
      unit.windstorm.burst.duration=0
    }
    // SkillInfo stores a 10-unit pull radius independently of the damage area.
    // Use the same OpenRoad scale as the existing pull-range trait; do not enlarge damage.
    const radius=96, dragRadius=(10+(unit.nativeTraits?.AT_DARKKING_STORM_DRAG ?? 0))*16
    const burst={...center,kind:'yamantakaTornado',start:run.time,duration:7}
    run.skillBursts.push(burst)
    const storm={kind:'yamantakaTornado',burst,pulses:Array(7).fill(center),next:0,at:run.time+.5,interval:1,
      radius,airborne:'both',airborneBonus:-28,damage:power*(1+(unit.nativeTraits?.AT_DARKKING_STORM_DAMAGE ?? 0)/100)/7,
      damageKind,element:'風',label:ability.name,
      onPulse:()=>{
        for (const foe of run.enemies) {
          if (foe.hp<=0 || foe.boss || foe.finalBoss || foe.practiceDummy || nativeWindPullImmune(foe)) continue
          const d=distance(foe,center)
          if (d<=8 || d>dragRadius) continue
          const t=Math.min(18,d-8)/d, x=foe.x+(center.x-foe.x)*t, y=foe.y+(center.y-foe.y)*t
          if (foe.airHeight || !blocked(activeChapter(),x,y,8)) { foe.x=x; foe.y=y }
        }
      },
      afterHit:enemy=>{
        applyResistanceShred(enemy,'physical','yamantakaTornado',10,15)
        if (!(enemy.slowedUntil>run.time) || enemy.slowFactor>=.75) {
          enemy.slowFactor=.75
          enemy.slowedUntil=run.time+1
        }
      }}
    unit.windstorm=storm
    run.troopEffects.push(storm)
    return
  }
  if (ability.order === 'ORDER_WIND_DRAGON_BREATH') {
    const angle=Math.atan2(center.y-unit.y,center.x-unit.x), length=ability.range, halfWidth=48
    const dx=Math.cos(angle),dy=Math.sin(angle),from={x:unit.x,y:unit.y},to={x:from.x+dx*length,y:from.y+dy*length}
    const ray={from,dx,dy,length,halfWidth}
    const amount=power*(1+(unit.nativeTraits?.AT_WIND_BREATH??0)/100)/3
    for(let i=0;i<3;i++) {
      const start=run.time+i*.18
      run.skillBursts.push({...from,to,angle,start,duration:.9,kind:'dollWindSweep',key:dollWindArt[i]})
      run.troopEffects.push({kind:'dollWindSweep',ray,pulses:[from],next:0,at:start+.16,interval:.18,
        radius:length+halfWidth,airborne:'both',airborneBonus:-50,damage:amount,damageKind,element:'風',label:ability.name,
        afterHit:enemy=>{
          applyResistanceShred(enemy,'physical','dollWind',10,15)
          if (!(enemy.slowedUntil > run.time) || enemy.slowFactor >= .75) {
            enemy.slowFactor=.75; enemy.slowedUntil=run.time+15
          }
          if(enemy.dollWindVisualUntil>run.time)return
          enemy.dollWindVisualUntil=run.time+.719
          run.skillBursts.push({x:enemy.x,y:enemy.y,attach:enemy,lift:enemy.airHeight??0,
            start:run.time,duration:.719,kind:'dollWindImpact',key:dollWindArt[3]})
        }})
    }
    return
  }
  if (ability.order === 'ORDER_DEATHBREATH') {
    const angle = Math.atan2(center.y-unit.y,center.x-unit.x)
    const dx=Math.cos(angle), dy=Math.sin(angle), length=ability.range, halfWidth=36
    const from={x:unit.x,y:unit.y}, to={x:from.x+dx*length,y:from.y+dy*length}
    const ray={from,dx,dy,length,halfWidth}
    const at=run.time
    for (const [i,key] of dollBreathArt.entries()) {
      const start=at+i*.13
      run.skillBursts.push({...from,to,angle,start,duration:.46,kind:'dollDeathbreath',key,variant:i})
      const packet={kind:'dollDeathbreath',ray,pulses:[from],next:0,at:start+.28,interval:.35,
        radius:length+halfWidth,airborne:false,damageKind,label:ability.name,damage:power/3}
      if (i===1) {
        packet.afterHit=enemy=>{
          run.troopEffects.push({kind:'dollPoison',pulses:[enemy],attach:enemy,next:0,at:run.time+.55,interval:.55,
            radius:1,airborne:false,damage:power/6,damageKind,label:ability.name,amountFor:other=>other===enemy?power/6:0,
            exclusiveTarget:enemy})
        }
        packet.damage=power/6
      }
      if(i===2){packet.freezePercent=100;packet.freezeDuration=.55}
      run.troopEffects.push(packet)
    }
    return
  }
  if (ability.order === 'ORDER_MONSTER_NAHANDONGIN') {
    const trained=battleAttributes(unit).Level>=100, duration=trained?11:10, interval=.5
    const halfWidth=trained?90:70, halfDepth=23, radius=Math.hypot(halfWidth,halfDepth),kind='nahanFirewall'
    run.skillBursts.push({...center,kind,radius,halfWidth,halfDepth,start:run.time,duration})
    run.troopEffects.push({pulses:repeatedPulses(center,duration,interval),next:0,at:run.time,interval,
      radius,halfWidth,halfDepth,airborne:false,damage:power,damageKind,kind,label:ability.name})
    return
  }
  if (ability.order === 'ORDER_MONSTER_CHEONGDONGSAJA') {
    const radius=4*16,duration=5,interval=.3,kind='haetaeSplash'
    run.skillBursts.push({...center,kind,radius,start:run.time,duration})
    run.troopEffects.push({pulses:repeatedPulses(center,duration,interval),next:0,at:run.time,interval,
      radius,airborne:false,damage:power,damageKind,kind,label:ability.name})
    return
  }
  if (ability.order === 'ORDER_DARKKING_SPEAR_RAIN') {
    const duration=4.1, interval=1, radius=7*16, traits=unit.nativeTraits
    run.skillBursts.push({...center,kind:'kundariSpear',start:run.time,duration,radius})
    run.troopEffects.push({pulses:repeatedPulses(center,duration,interval),next:0,at:run.time,interval,radius,airborne:'both',airborneBonus:-50,
      damage:power*(1+(traits?.AT_DARKKING_SPEAR_RAIN??0)/100),damageKind,element:'雷',kind:'kundariSpear',label:ability.name,
      onHit:enemy=>{
        if (!enemy.airHeight) return
        // 原作基本減 10 點魔抗、維持 10 秒；特性只延長減抗。
        applyResistanceShred(enemy,'magic','kundariSpear',10,10+(traits?.AT_DARKKING_MAGIC_RESIST_DOWN??0))
      }})
    return
  }
  if (ability.order === 'ORDER_HIGH_THORNPAIN') {
    const duration = 2, interval = .6, radius = 5 * 16
    const traits = unit.nativeTraits
    run.skillBursts.push({...center, kind:'chaosAwakenedThorn',direction:packedDirection[unit.direction],
      radius, start:run.time,duration})
    run.troopEffects.push({pulses:repeatedPulses(center,duration,interval),next:0,at:run.time,interval,radius,
      damage:power * (1 + (traits?.AT_HIGH_THORNPAIN_DAM ?? 0) / 100),damageKind,element:'雷',
      kind:'chaosAwakenedThorn',label:ability.name,stunPercent:15,tripleChance:traits?.AT_HIGH_THORNPAIN_THREE ?? 0})
    return
  }
  if (ability.order === 'ORDER_THORNPAIN') {
    const {radius, duration, interval} = skillTiming(ability.order)
    run.skillBursts.push({...center, kind: 'thorn', radius, start: run.time, duration})
    run.troopEffects.push({pulses: repeatedPulses(center, duration, interval), next: 0, at: run.time, interval,
      radius, damage: power, damageKind, kind: 'thorn', label: ability.name, tripleChance: unit.nativeTraits?.AT_BOMBING})
    return
  }
  if (ability.order === 'ORDER_TORNADO_SPEAR') {
    const duration = spearSpin.visualMs / 1000
    const interval = spearSpin.intervalMs / 1000
    const radius = spearSpin.rangeUnits * 32
    run.skillBursts.push({...center, kind: 'spearSpin', radius, start: run.time, duration})
    run.troopEffects.push({pulses: Array(Math.ceil(duration / interval)).fill(center), next: 0,
      at: run.time, interval, radius, damage: power, damageKind, kind: 'spearSpin', label: ability.name})
    return
  }
  if (ability.order === 'ORDER_JUMONG_LIGHTSHOT') {
    const [gripX, gripY] = jumongBowGrip[packedDirection[unit.direction]]
    const x = unit.x + gripX * (unit.direction > 4 ? -1 : 1)
    const y = unit.y + gripY
    const angle = Math.atan2(target.y - 24 - y, target.x - x)
    run.shots.push({sprite: 'thunderMissile', x, y, target, angle, damage: power, damageKind,
      secondary: battleSkillDamage(unit, ability.order, {}, 'secondary'), life: 1.2})
    return
  }
  if (ability.order === 'ORDER_GROUNDEXP') {
    run.skillBursts.push({...center, kind: 'fire', radius: purgatory.radius, start: run.time, duration: purgatory.duration})
    run.troopEffects.push({pulses: Array(Math.ceil(purgatory.duration / purgatory.interval)).fill(center),
      next: 0, at: run.time, interval: purgatory.interval, radius: purgatory.radius,
      damage: power, damageKind, kind: 'fire', label: ability.name})
    return
  }
  if (ability.order === 'ORDER_NOVA' || ability.order === 'ORDER_MECHANIC_NOVA') {
    const improved = ability.order === 'ORDER_MECHANIC_NOVA'
    const origin = improved ? center : {x: unit.x, y: unit.y}
    const waves = improved ? growth.nova.waves : 1
    run.skillBursts.push({...origin, kind: 'lightningStrike', start: run.time, duration: 1.006})
    run.troopEffects.push({pulses: Array(waves).fill(origin), next: 0, at: run.time + .23,
      interval: growth.nova.intervalMs / 1000, damage: power, damageKind, rays: improved ? 20 : 16,
      kind: 'nova', label: ability.name})
    return
  }
  if (ability.order === 'ORDER_MAGIC6C') {
    // 捕縛術：先拋一粒去目標，落地後好似暴雷擊咁一圈圈向外擴散；每粒獨立判定命中（原作範圍 8）
    const travel = clamp(distance(unit, center) / 480, .15, .5)
    run.skillBursts.push({x: unit.x, y: unit.y - 28, to: {x: center.x, y: center.y}, kind: 'bindBall', start: run.time, duration: travel})
    const reach = 128, step = 24, ringDelay = .075
    for (let r = 0, ring = 0; r <= reach; r += step, ring++) {
      const count = r ? Math.max(5, Math.round(2 * Math.PI * r / 34)) : 1
      const twist = Math.random() * Math.PI * 2
      const points = Array.from({length: count}, (_, i) => ({x: center.x + r * Math.cos(twist + i * Math.PI * 2 / count),
        y: center.y + r * Math.sin(twist + i * Math.PI * 2 / count) * .62}))
      const at = run.time + travel + ring * ringDelay
      for (const point of points) run.skillBursts.push({...point, kind: 'bindPop', start: at + Math.random() * .03, duration: .55})
      run.troopEffects.push({pulses: points, next: 0, at, interval: 0, radius: 22, damage: power, damageKind,
        kind: 'bindBall', label: ability.name, onHit: enemy => {
          if (enemy.boss || enemy.boundUntil > run.time) return
          enemy.boundUntil = run.time + 2.5
          stopEnemy(enemy, 2.5)
          run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'bindSeal', start: run.time, duration: 2.5})
        }})
    }
    return
  }
  if (ability.order === 'ORDER_KIMBOMB') {
    // 原作：KIND_SMOKE_KIMBOMB1~3 由施法者腳底開始，一圈一圈向外爆到技能範圍邊
    const center = {x: unit.x, y: unit.y}
    const reach = 145, step = 24, ringDelay = .075
    const radii = []
    for (let r = 0; r < reach; r += step) radii.push(r)
    radii.push(reach)
    radii.forEach((r, ring) => {
      const count = r ? Math.max(5, Math.round(2 * Math.PI * r / 34)) : 1
      const twist = Math.random() * Math.PI * 2
      for (let i = 0; i < count; i++) {
        const angle = twist + i * Math.PI * 2 / count
        run.skillBursts.push({x: center.x + r * Math.cos(angle), y: center.y + r * Math.sin(angle) * .62,
          kind: 'thunderCrush', start: run.time + ring * ringDelay + Math.random() * .03, duration: .9,
          variant: Math.floor(Math.random() * 3)})
      }
    })
    run.troopEffects.push({pulses: radii.map(() => center), radii: radii.map(r => r + step / 2), next: 0,
      at: run.time, interval: ringDelay, hit: new Set(), damage: power, damageKind, kind: 'thunderCrush',
      label: ability.name})
    return
  }
  if (ability.order === 'ORDER_MAGIC2T') {
    run.skillBursts.push({...center, kind: 'poisonMist', start: run.time, duration: 2.3})
    run.troopEffects.push({pulses: Array(5).fill(center), next: 0, at: run.time, interval: .5,
      radius: 96, damage: power, damageKind, kind: 'poisonMist', label: ability.name})
    return
  }
  if (ability.order === 'ORDER_LIGHTNING') {
    // 原作雷電：light.AGF 一條雷由天劈落地面，落點爆出 lightexp 地面雷閃，被劈中嘅敵人身上再閃雷花
    // 原作：天上只劈落一條主雷，落點地面爆出方形地面雷（20 級前 2×2、20 級後 3×3 格）；落雷時畫面閃爍
    const size = (unit.rosterLevel ?? 1) >= 20 ? 3 : 2
    run.skillBursts.push({...center, kind: 'lightningStrike', start: run.time, duration: 1.006})
    lightningGrid(center, size, .2)
    const radius = size === 3 ? 72 : 48
    run.flashAt = run.time + .2
    run.troopEffects.push({pulses: [center], next: 0, at: run.time + .2, interval: 0,
      radius, damage: power, damageKind, kind: 'lightningStrike', label: ability.name})
    return
  }
  const area = {
    ORDER_EARTHQUAKE: {kind: 'earthquake', radius: 96, duration: 2.3, delay: .24},
    ORDER_ICE_BARRIER: {kind: 'iceBarrier', radius: 58, duration: 2.7, delay: .3},
    ORDER_STONE_MAGIC: {kind: 'stoneFall', radius: 64, duration: 4.456, impactVfxDuration: 4.456, delay: .42},
    ORDER_MONSTER_GEOSAN: {kind: 'stoneFall', radius: 64, duration: 1.8, delay: .42}
  }[ability.order]
  if (ability.order === 'ORDER_ICE_BARRIER') {
    // 原作：一條線冰牆，阻礙敵人 15 秒，可連續釋放
    const dx = target.x - unit.x, dy = target.y - unit.y, length = Math.hypot(dx, dy) || 1
    const nx = -dy / length, ny = dx / length
    const pulses = Array.from({length: 7}, (_, i) => ({x: target.x + nx * (i - 3) * 30, y: target.y + ny * (i - 3) * 30}))
    pulses.forEach((point, i) => {
      run.skillBursts.push({...point, kind: 'iceBarrier', start: run.time + i * .04, duration: 15})
      run.iceWalls.push({...point, radius: 24, until: run.time + 15})
    })
    run.troopEffects.push({pulses, next: 0, at: run.time + .3, interval: 0, radius: 28, damage: power, damageKind,
      hit: new Set(), kind: 'iceBarrier', label: ability.name})
    return
  }
  if (area) {
    run.skillBursts.push({...center, kind: area.kind, start: run.time, duration: area.duration})
    run.troopEffects.push({pulses: [center], next: 0, at: run.time + area.delay, interval: 0,
      radius: area.radius, damage: power, damageKind, kind: area.kind, label: ability.name, impactVfxDuration: area.impactVfxDuration})
    if (area.kind === 'earthquake') run.shake = {at: run.time + area.delay, until: run.time + area.duration, power: 7}
    if (area.kind === 'iceBarrier') run.iceWalls.push({...center, radius: area.radius, until: run.time + area.duration})
    return
  }
  if (ability.order === 'ORDER_FLOWER_NEEDLE_RAIN') {
    // 原作：飛針不規則飛落，維持 10 秒，可重疊使用
    const pulses = Array.from({length: 25}, (_, i) => {
      const angle = Math.random() * Math.PI * 2, reach = Math.sqrt(Math.random()) * 80
      return {x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach * .7, variant: i % 5}
    })
    run.troopEffects.push({pulses, next: 0, at: run.time + .24, interval: .4, radius: 48,
      damage: power, damageKind, kind: 'needleRain', label: ability.name})
    return
  }
  if (castBatchTwo(unit, ability, target, center, power, damageKind)) return
  if (castBatchThree(unit, ability, target, center, power, damageKind)) return
  if (castBatchFour(unit, ability, target, center, power, damageKind)) return
  if (castBatchFive(unit, ability, target, center, power, damageKind)) return
  if (ability.taunt) {
    const {radius, duration, airborne} = ability.taunt
    run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'tauntShout', start: run.time, duration})
    tauntAround(unit, radius, duration, false, airborne)
    return
  }
  if (ability.order === 'ORDER_MAGIC5J') {
    // 滿月舞：斧頭直線飛出（magic5j.spr 旋轉），沿途每隻敵人只中一次
    const dx = target.x - unit.x, dy = target.y - unit.y, length = Math.hypot(dx, dy) || 1
    const reach = Math.max(length, 240)
    const end = {x: unit.x + dx / length * reach, y: unit.y + dy / length * reach}
    const count = Math.ceil(reach / 30), interval = .045
    const pulses = Array.from({length: count}, (_, i) => ({x: unit.x + (end.x - unit.x) * (i + 1) / count,
      y: unit.y + (end.y - unit.y) * (i + 1) / count}))
    run.skillBursts.push({x: unit.x, y: unit.y - 30, to: {x: end.x, y: end.y - 30}, kind: 'magicAxe', start: run.time, duration: count * interval})
    run.troopEffects.push({pulses, next: 0, at: run.time, interval, radius: 34, damage: power, damageKind,
      hit: new Set(), kind: 'magicAxe', label: ability.name})
    return
  }
  if (ability.order === 'ORDER_DOUBLE_SWORD') {
    // 雙劍亂舞：光劍喺施法者身邊旋轉 20 秒，可重疊
    run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'doubleSword', start: run.time, duration: 20})
    run.troopEffects.push({pulses: Array(40).fill(unit), attach: unit, next: 0, at: run.time + .2, interval: .5, radius: 88,
      damage: power, damageKind, kind: 'doubleSword', label: ability.name})
    return
  }
  if (ability.order === 'ORDER_TORNADO' || ability.order === 'ORDER_MAGIC4C' || ability.order === 'ORDER_MAGIC4T') {
    const wind = ability.order === 'ORDER_TORNADO'
    const wheel = ability.order === 'ORDER_MAGIC4T'
    const count = Math.max(1, Math.ceil(distance(unit, target) / 39))
    if (wheel) {
      // 原作黑龍大車輪：持續 8 秒，車輪喺施法者同目標之間來回扣血
      const start = {x: unit.x, y: unit.y}, end = {x: target.x, y: target.y}
      const period = Math.max(.5, count * .085), interval = .17
      const pulses = Array.from({length: Math.round(8 / interval)}, (_, i) => {
        const t = (i * interval / period) % 2, k = t < 1 ? t : 2 - t
        return {x: start.x + (end.x - start.x) * k, y: start.y + (end.y - start.y) * k}
      })
      run.skillBursts.push({...start, to: end, pingpong: period, kind: 'blackDragonWheel', start: run.time, duration: 8})
      run.troopEffects.push({pulses, next: 0, at: run.time, interval, radius: 42, damage: power, damageKind,
        kind: 'blackDragonWheel', label: ability.name})
      return
    }
    const length = wind ? 1.4 : 1
    const interval = wind ? .12 : .085
    const pulses = Array.from({length: count}, (_, i) => {
      const step = (i + 1) / count * length
      return {x: unit.x + (target.x - unit.x) * step, y: unit.y + (target.y - unit.y) * step}
    })
    if (wind || wheel) run.skillBursts.push({x: unit.x, y: unit.y, to: pulses.at(-1), kind: wind ? 'windBlade' : 'blackDragonWheel',
      start: run.time, duration: count * interval})
    run.troopEffects.push({pulses, next: 0, at: run.time, interval, radius: wind ? 56 : 42,
      damage: power, damageKind, hit: new Set(), kind: wind ? 'windBlade' : wheel ? 'blackDragonWheel' : 'cannon', label: ability.name})
    // 氣功神砲：擊中後有濺射傷害
    if (!wind && !wheel) run.troopEffects.push({pulses: [pulses.at(-1)], next: 0, at: run.time + count * interval, interval: 0,
      radius: 72, damage: power * .5, damageKind, kind: 'cannon', label: ability.name})
  }
}

function landThunderArrow(shot) {
  const center = {x: shot.target.x, y: shot.target.y}
  const duration = thunderArrow.durationMs / 1000
  const interval = thunderArrow.intervalMs / 1000
  const radius = thunderArrow.rangeUnits * 32
  run.troopEffects.push({pulses: Array(Math.ceil(duration / interval)).fill(center), next: 0,
    at: run.time, interval, radius, damage: shot.damage, damageKind: shot.damageKind, secondary: shot.secondary, kind: 'thunder', label: '雷電彈', stunned: new Set()})
}

// 原作 9 方向特效（0 = 向下，8 = 向上，右邊用左邊鏡像）
// 原作雷擊術嘅地面雷：n×n 格排成菱形，每格一個 lightexp（主雷只得中間一條）
function lightningGrid(center, size, delay) {
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      // 原作係斜角地圖格，所以排成菱形；每格相隔一個雷光大細（斜向 52×30），點同點唔會疊埋
      // lightexp 雷光中心喺錨點上面約 30px，所以向下補返，令菱形中心對準落雷點
      const point = {x: center.x + (i - j) * 52, y: center.y + 30 + (i + j - (size - 1)) * 30}
      const lag = delay + Math.random() * .08
      run.skillBursts.push({...point, kind: 'lightningSpark', start: run.time + lag, duration: .72,
        variant: Math.floor(Math.random() * 3)})
    }
  }
}

// 火焰刺擊術：原作 lua_SPECIAL_FLAME_STING = 攻擊力×20，按魔法比率
growth.damageFormulas.ORDER_FLAME_STING ??= {damage: ['*', 'AttackPower', 20], implemented: true, usesMagicRate: true}
growth.skillDamageKinds.ORDER_FLAME_STING ??= 'magic'

function nineDirection(dx, dy) {
  return {group: Math.round(Math.atan2(Math.abs(dx), dy) / (Math.PI / 8)), flip: dx > 0}
}

function castBatchTwo(unit, ability, target, center, power, damageKind) {
  const label = ability.name, airborne = Boolean(target.airHeight)
  const pulse = extra => run.troopEffects.push({next: 0, interval: 0, damage: power, damageKind, label, ...extra})
  switch (ability.order) {
    case 'ORDER_BLUEDRAGON_CUT': {
      // InfoSmoke down groups 0..144 (18/1294ms each); ground 0..64 (8/575ms each). Damage delay remains OpenRoad tuning.
      // 原作 SkillInfo：範圍 3 格；青龍按施法方向撲落
      const {group, flip} = nineDirection(center.x - unit.x, center.y - unit.y)
      run.skillBursts.push({...center, kind: 'blueDragonCut', variant: group, flip, start: run.time, duration: 1.294})
      run.skillBursts.push({...center, kind: 'blueDragonGround', variant: group, flip, start: run.time + .5, duration: .575})
      pulse({pulses: [center], at: run.time + .55, radius: 96, kind: 'blueDragon'})
      return true
    }
    case 'ORDER_SHUKRA_SHELLING': {
      // 原作：4 發炮彈、間隔 0.3 秒、擊暈率 15%
      const pulses = Array.from({length: 4}, () => {
        const angle = Math.random() * Math.PI * 2, reach = Math.sqrt(Math.random()) * 64
        return {x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach * .7}
      })
      pulses.forEach((point, i) => run.skillBursts.push({...point, kind: 'shukraShell', start: run.time + i * .3, duration: .4}))
      pulse({pulses, at: run.time + .4, interval: .3, radius: 64, kind: 'shukraShell', stunPercent: 15, stunDuration: 1.5})
      return true
    }
    case 'ORDER_NOVA_BULLET':
    case 'ORDER_MAGIC_BULLET': {
      const nova = ability.order === 'ORDER_NOVA_BULLET'
      const travel = clamp(distance(unit, center) / (nova ? 560 : 380), .15, .8)
      const lift = airborne ? target.airHeight : 0
      run.skillBursts.push({x: unit.x, y: unit.y - 34, to: {x: center.x, y: center.y - 20 - lift},
        kind: nova ? 'novaBullet' : 'magicOrbFlight', start: run.time, duration: travel})
      run.skillBursts.push({x: center.x, y: center.y - lift, kind: nova ? 'fireAttack' : 'magicOrb',
        start: run.time + travel, duration: nova ? .9 : .45})
      // 原作 SkillInfo：神聖彈範圍 2 格、魔力彈目標範圍 3 格
      pulse({pulses: [center], at: run.time + travel, radius: nova ? 64 : 96, airborne, kind: 'bullet'})
      return true
    }
    case 'ORDER_SAWTOOTH': {
      // X 字四方向：每把鋸刃沿途每隻怪中一次，交叉點會被四把同時打中
      for (const [dx, dy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
        const end = {x: center.x + dx * 118, y: center.y + dy * 84}
        const {group, flip} = nineDirection(dx, dy)
        run.skillBursts.push({...center, to: end, kind: 'sawBlade', variant: group, flip, start: run.time, duration: .72})
        const pulses = Array.from({length: 7}, (_, i) => ({x: center.x + (end.x - center.x) * i / 6,
          y: center.y + (end.y - center.y) * i / 6}))
        pulse({pulses, at: run.time, interval: .12, radius: 34, hit: new Set(), kind: 'sawBlade'})
      }
      return true
    }
    case 'ORDER_TAEGEUKMUN': {
      const level = unit.skillInputs?.Level ?? unit.rosterLevel ?? 1
      const hits = level >= 150 ? 3 : level >= 100 ? 2 : 1
      run.skillBursts.push({...center, kind: 'taegeukMark', start: run.time, duration: .5 + hits * .5})
      pulse({pulses: Array(hits).fill(center), at: run.time + .45, interval: .5, radius: 96, coreRadius: 30, kind: 'taegeuk'})
      return true
    }
    case 'ORDER_BUCKSHOT_BULLETS': {
      // 原作 SkillInfo：範圍 3 格、1.4 秒、每 0.3 秒、擊暈 5%（3 秒）
      pulse({pulses: repeatedPulses(center, 1.4, .3), at: run.time + .1, interval: .3, radius: 96,
        stunPercent: 5, stunDuration: 3, kind: 'buckshot'})
      return true
    }
    case 'ORDER_ANIMAL_RUSH': {
      // 原作 SkillInfo：範圍 4 格、每 0.5 秒、維持 2 秒；五隻猛獸沿施法方向衝過
      const dx = center.x - unit.x, dy = center.y - unit.y, length = Math.hypot(dx, dy) || 1
      const {group, flip} = nineDirection(dx, dy)
      const side = {x: -dy / length, y: dx / length}
      ;['rushTiger', 'rushLeopard', 'rushBear', 'rushLeopard', 'rushTiger'].forEach((kind, i) => {
        const offset = (i - 2) * 30
        run.skillBursts.push({x: center.x + side.x * offset, y: center.y + side.y * offset * .7, kind,
          variant: Math.round(group / 2), flip, start: run.time + Math.abs(i - 2) * .14, duration: 1})
      })
      pulse({pulses: repeatedPulses(center, 2, .5), at: run.time + .25, interval: .5, radius: 128, kind: 'animalRush'})
      return true
    }
    case 'ORDER_THROW_SWORD': {
      // 原作 SkillInfo：範圍 4 格、維持 3 秒、每 0.3 秒、擊暈 70%
      run.skillBursts.push({...center, kind: 'throwSword', start: run.time, duration: .55})
      run.skillBursts.push({...center, kind: 'swordImpact', start: run.time + .55, duration: 3})
      pulse({pulses: [center], at: run.time + .55, radius: 128, stunPercent: 70, stunDuration: 1.5, kind: 'throwSword'})
      pulse({pulses: repeatedPulses(center, 2.7, .3), at: run.time + .85, interval: .3, radius: 128, kind: 'throwSword'})
      return true
    }
    case 'ORDER_FROZEN_ORB': {
      // 原作 SkillInfo：範圍 5 格、每 0.4 秒、維持 2.8 秒、冰凍 5%
      run.skillBursts.push({...center, kind: 'frozenOrb', start: run.time, duration: 2.8})
      pulse({pulses: repeatedPulses(center, 2.8, .4), at: run.time + .2, interval: .4, radius: 160,
        freezePercent: 5, freezeDuration: 2, kind: 'frozenOrb'})
      return true
    }
  }
  return false
}

function castBatchThree(unit, ability, target, center, power, damageKind) {
  const label = ability.name
  const pulse = extra => run.troopEffects.push({next: 0, interval: 0, damage: power, damageKind, label, ...extra})
  switch (ability.order) {
    case 'ORDER_SNAKE_BARRIER': {
      // 原作 SkillInfo：範圍 4、每 1 秒咬一次；蛇牆維持 10 秒擋住地面怪
      const dx = target.x - unit.x, dy = target.y - unit.y, length = Math.hypot(dx, dy) || 1
      const nx = -dy / length, ny = dx / length
      const points = Array.from({length: 5}, (_, i) => ({x: center.x + nx * (i - 2) * 38, y: center.y + ny * (i - 2) * 38}))
      points.forEach((point, i) => {
        run.skillBursts.push({...point, kind: 'snakeGrow', start: run.time + i * .05, duration: .55})
        run.skillBursts.push({...point, kind: 'snakeBite', start: run.time + .55 + i * .05, duration: 9.4})
        run.iceWalls.push({...point, radius: 26, until: run.time + 10})
      })
      pulse({pulses: repeatedPulses(center, 10, 1), at: run.time + .6, interval: 1, radius: 110, kind: 'snakeBite'})
      return true
    }
    case 'ORDER_MAJO_PALGWAJIN': {
      // 原作 SkillInfo：範圍 5、1.5 秒、每 0.5 秒；被困嘅普通怪動唔到
      run.skillBursts.push({...center, kind: 'baguaGround', start: run.time, duration: 1.6})
      run.skillBursts.push({...center, kind: 'baguaCircle', start: run.time, duration: 1.6})
      run.skillBursts.push({...center, kind: 'baguaUpper', start: run.time + .1, duration: 1.5})
      pulse({pulses: repeatedPulses(center, 1.5, .5), at: run.time + .3, interval: .5, radius: 160, kind: 'bagua',
        magicShred: unit.nativeTraits?.AT_MAJO_MAGIC_RESIST_DOWN, shredGroup: 'legendaryGround'})
      return true
    }
    case 'ORDER_BOKUTEN_SWORD': {
      // 原作 SkillInfo：範圍 5、1.5 秒、每 0.5 秒
      run.skillBursts.push({...center, kind: 'bokutenStart', start: run.time, duration: .5})
      run.skillBursts.push({...center, kind: 'bokutenMain', start: run.time + .35, duration: 1.5})
      pulse({pulses: repeatedPulses(center, 1.5, .5), at: run.time + .45, interval: .5, radius: 160, kind: 'bokuten',
        criticalMark: unit.nativeTraits?.AT_BOKUTEN_CRITICAL_UP})
      return true
    }
    case 'ORDER_THUNDER_EXPLOSION': {
      // 原作：判定只限空中；範圍 7、1.5 秒、每 0.5 秒
      run.skillBursts.push({x: center.x, y: center.y - (target.airHeight ?? 0), kind: 'thunderExplosion', targetAltitude: target.airHeight ?? 0, start: run.time, duration: 1.94})
      pulse({pulses: repeatedPulses(center, 1.5, .5), at: run.time + .3, interval: .5, radius: 224, airborne: true, kind: 'thunderExplosion',
        magicShred: unit.nativeTraits?.AT_MULAN_MAGIC_RESIST_DOWN})
      return true
    }
    case 'ORDER_HIGH_TAEGEUK': {
      // 原作 SkillInfo：範圍 4、2 秒、每 0.6 秒、冰凍 5%
      run.skillBursts.push({...center, kind: 'highTaegeuk', start: run.time, duration: 2})
      pulse({pulses: repeatedPulses(center, 2, .6), at: run.time + .4, interval: .6, radius: 128,
        freezePercent: 5, freezeDuration: 2, kind: 'highTaegeuk'})
      return true
    }
    case 'ORDER_GRIDING_WIND': {
      // 原作 SkillInfo：範圍 4、每 0.4 秒加一團風劍、傷害維持 2 秒、每 0.5 秒
      // InfoSmoke 2156 ms / 30 frames, and the side clip 1078 ms / 15. Combat pulses are separate.
      run.skillBursts.push({...center, kind: 'windBreakMain', start: run.time, duration: 2.156})
      for (let i = 1; i < 5; i++) {
        const angle = Math.random() * Math.PI * 2
        run.skillBursts.push({x: center.x + Math.cos(angle) * 50, y: center.y + Math.sin(angle) * 34,
          kind: 'windBreakSide', start: run.time + i * .4, duration: 1.078})
      }
      pulse({pulses: repeatedPulses(center, 2, .5), at: run.time + .2, interval: .5, radius: 128, kind: 'windBreak'})
      return true
    }
    case 'ORDER_HONG_CYCLONE': {
      // 台韓實際更新公告係地面、打擊系；用固定 4 秒代替法力維持。
      if (target.airHeight) return true
      const count = 1 + (unit.nativeTraits?.AT_HONG_CY_COUNT_UP ?? 0)
      const radius = 160 + (unit.nativeTraits?.AT_HONG_CY_RANGE_UP ?? 0) * 32
      const harm = power * (1 + (unit.nativeTraits?.AT_HONG_CY_DMG_UP ?? 0)/100)
      const shred = unit.nativeTraits?.AT_HONG_PHYS_VALUE ?? 0
      const across = Math.atan2(center.y-unit.y,center.x-unit.x) + Math.PI/2
      for(let i=0;i<count;i++) {
        const spread = (i-(count-1)/2)*66
        const vortex = {x:center.x+Math.cos(across)*spread,y:center.y+Math.sin(across)*spread}
        run.skillBursts.push({...vortex,kind:'hongCyclone',start:run.time,duration:4})
        pulse({pulses:repeatedPulses(vortex,4,.5),at:run.time+.3,interval:.5,radius,damage:harm,damageKind:'physical',element:'風',
          slowPercent:30,expires:run.time+4.5,kind:'hongCyclone',
          afterHit:shred ? enemy => applyResistanceShred(enemy,'physical','legendarySupport',shred,10,'hongCyclone') : null})
      }
      return true
    }
    case 'ORDER_MANSEONYA_DRAGON_RAGE': {
      // 正式版追住體力最高嘅飛行怪；第二段起用原作副公式。
      const prey = strongestEnemy(unit, ability.range, enemy => Boolean(enemy.airHeight))
      if (!prey) return true
      const burst = {x: prey.x, y: prey.y, attach: prey, lift: prey.airHeight, kind: 'dragonRage', start: run.time, duration: 3}
      run.skillBursts.push(burst)
      const fury = 1 + (unit.nativeTraits?.AT_MANSEONYA_DRAGON_RAGE_DAMAGE ?? 0) / 100
      const shred = unit.nativeTraits?.AT_MANSEONYA_MAGICRES_DOWN ?? 0
      pulse({pulses: Array(6).fill(prey), attach: prey, retarget: true, burst, at: run.time + .3, interval: .5, radius: 160,
        airborne: true, stunPercent: 20, stunDuration: 1.5, damage: power * fury,
        secondary: battleSkillDamage(unit, ability.order, {}, 'secondary') * fury, kind: 'dragonRage',
        afterHit: shred ? enemy => applyResistanceShred(enemy,'magic','legendarySupport',shred,10,'manseonya') : null})
      return true
    }
  }
  return false
}

function castBatchFour(unit, ability, target, center, power, damageKind) {
  const label = ability.name
  const pulse = extra => run.troopEffects.push({next: 0, interval: 0, damage: power, damageKind, label, ...extra})
  const scatter = (reach, squash = .7) => {
    const angle = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * reach
    return {x: center.x + Math.cos(angle) * r, y: center.y + Math.sin(angle) * r * squash}
  }
  switch (ability.order) {
    case 'ORDER_SPECIAL_TORNADO2': {
      run.skillBursts.push({...center, kind: 'keuraTornado', start: run.time, duration: 1.2})
      pulse({pulses: repeatedPulses(center, 1.2, .4), at: run.time + .15, interval: .4, radius: 56, coreRadius: 22, kind: 'keuraTornado'})
      return true
    }
    case 'ORDER_SPECIAL_AROUSAL_KURA_SPECIAL_TORNADO2': {
      // 原作 SkillInfo：第一個陣風出咗之後等 1 秒，再喺 4 格內散出小陣風，最多 7 個
      run.skillBursts.push({...center, kind: 'keuraTornado', start: run.time, duration: 2})
      pulse({pulses: repeatedPulses(center, 2, .5), at: run.time + .15, interval: .5, radius: 64, coreRadius: 24, kind: 'keuraTornado'})
      const smalls = Array.from({length: 6}, () => scatter(128))
      smalls.forEach((point, i) => run.skillBursts.push({...point, kind: 'keuraSmall', start: run.time + 1 + i * .08, duration: 1.2}))
      pulse({pulses: smalls, at: run.time + 1.1, interval: .08, radius: 40, kind: 'keuraSmall'})
      return true
    }
    case 'ORDER_AROUSAL_BLUEDRAGON_CUT': {
      // Original clip lengths 1221/1150 ms. Decoded AGFs provide 16 images per direction/land.
      // 原作 SkillInfo：1.5 秒、每 0.5 秒、範圍 4；四個方向嘅黑龍圖
      const {group, flip} = nineDirection(center.x - unit.x, center.y - unit.y)
      run.skillBursts.push({...center, kind: 'fierceDragon' + Math.min(3, Math.floor(group / 2)), flip, start: run.time, duration: 1.221})
      run.skillBursts.push({...center, kind: 'fierceLand', start: run.time + .45, duration: 1.150})
      pulse({pulses: repeatedPulses(center, 1.5, .5), at: run.time + .5, interval: .5, radius: 128,
        stunPercent: 30, stunDuration: 1.5, kind: 'fierceDragon'})
      return true
    }
    case 'ORDER_EAGLE_ANGER':
    case 'ORDER_AROUSAL_OHENGI_EAGLE_ANGER': {
      // 原作吸全隊法力；遊戲冇法力，當每個隊友交 50 點（原作 SkillInfo 嘅吸收量）
      const snatched = 50 * run.allies.filter(ally => ally.hp > 0).length
      const amount = battleSkillDamage(unit, ability.order, {siSnatchedMP: snatched})
      if (ability.order === 'ORDER_EAGLE_ANGER') {
        run.skillBursts.push({...center, kind: 'eagleAnger', start: run.time, duration: .9})
        pulse({pulses: [center], at: run.time + .35, radius: 128, damage: amount, kind: 'eagleAnger'})
        run.shake = {at: run.time + .35, until: run.time + .8, power: 6}
      } else {
        // 原作 SkillInfo：範圍 6、持續 1.5 秒、分 3 下
        run.skillBursts.push({...center, kind: 'ohengiCircle', start: run.time, duration: 1.9})
        for (let i = 0; i < 3; i++) run.skillBursts.push({...center, kind: 'ohengiBlast', start: run.time + .3 + i * .5, duration: .7})
        pulse({pulses: repeatedPulses(center, 1.5, .5), at: run.time + .45, interval: .5, radius: 192, damage: amount, kind: 'ohengiBlast'})
      }
      return true
    }
    case 'ORDER_FIREATTACK': {
      launchArc('quakeShell', {x: unit.x, y: unit.y - 26}, center, 0, label, damageKind)
      run.shots.at(-1).visualOnly = true
      const travel = clamp(.26 + distance(unit, center) / 460, .35, .95)
      run.skillBursts.push({...center, kind: 'fireAttack', start: run.time + travel, duration: .9})
      pulse({pulses: [center], at: run.time + travel, radius: 64, coreRadius: 24, kind: 'fireAttackBlast'})
      return true
    }
    case 'ORDER_SNAKE_TRAP': {
      // 原作 SkillInfo：範圍 4、4.1 秒、每 0.4 秒；紅雷隨機落
      run.skillBursts.push({...center, kind: 'snakeTrap', start: run.time, duration: 4.1})
      pulse({pulses: repeatedPulses(center, 4.1, .4), at: run.time + .3, interval: .4, radius: 128, kind: 'snakeTrap', scatter: 110})
      return true
    }
    case 'ORDER_GUJIMODARKFIRE': {
      run.skillBursts.push({...center, kind: 'gujimoFire', start: run.time, duration: 2.5})
      pulse({pulses: repeatedPulses(center, 2.5, .5), at: run.time + .2, interval: .5, radius: 128, kind: 'gujimoFire'})
      return true
    }
    case 'ORDER_BULLS_RUSH': {
      // 原作 SkillInfo：範圍 5、每 0.7 秒、維持 1.4 秒；五個方向嘅火牛圖
      const {group, flip} = nineDirection(center.x - unit.x, center.y - unit.y)
      const dx = center.x - unit.x, dy = center.y - unit.y, length = Math.hypot(dx, dy) || 1
      for (let i = -1; i <= 1; i++) {
        run.skillBursts.push({x: center.x - dy / length * i * 48, y: center.y + dx / length * i * 34,
          kind: 'bullRush' + Math.round(group / 2), flip, start: run.time + Math.abs(i) * .12, duration: 1.4})
      }
      pulse({pulses: repeatedPulses(center, 1.4, .7), at: run.time + .3, interval: .7, radius: 160, kind: 'bullRush'})
      return true
    }
    case 'ORDER_POISONING_HEAVENS': {
      // 原作 SkillInfo：範圍 5，一次過；寒氣同毒霧
      for (let i = 0; i < 9; i++) {
        run.skillBursts.push({...scatter(120), kind: i % 2 ? 'fogPoison' : 'fogIce', start: run.time + i * .05, duration: .9})
      }
      pulse({pulses: [center], at: run.time + .2, radius: 160, freezePercent: 15, freezeDuration: 2, kind: 'poisonHeaven'})
      return true
    }
    case 'ORDER_BOMB_OF_HEAVEN': {
      launchArc('catapultStone', {x: unit.x, y: unit.y - 26}, center, 0, label, damageKind)
      run.shots.at(-1).visualOnly = true
      const travel = clamp(.26 + distance(unit, center) / 460, .35, .95)
      run.skillBursts.push({...center, kind: 'mushroomCloud', start: run.time + travel, duration: 1.2})
      for (let i = 0; i < 6; i++) run.skillBursts.push({...scatter(110), kind: 'bombSmoke', variant: i % 3, start: run.time + travel + .1 + i * .06, duration: .6})
      pulse({pulses: [center], at: run.time + travel, radius: 160, kind: 'bombHeaven'})
      run.shake = {at: run.time + travel, until: run.time + travel + .5, power: 5}
      return true
    }
    case 'ORDER_DARKFIRE': {
      run.skillBursts.push({...center, kind: 'darkFireStorm', start: run.time, duration: .9})
      pulse({pulses: [center], at: run.time + .3, radius: 64, kind: 'darkFireStorm'})
      return true
    }
    case 'ORDER_LONG_SPEAR': {
      // 原作：天上跌落一把長槍，插落地面先爆出一排槍陣（longspearhit），範圍 3×3，地面震動
      run.skillBursts.push({...center, kind: 'longSpear', start: run.time, duration: .5})
      run.skillBursts.push({...center, kind: 'swordImpact', start: run.time + .45, duration: 1.2})
      pulse({pulses: [center], at: run.time + .45, radius: 64, kind: 'longSpear'})
      run.shake = {at: run.time + .45, until: run.time + .9, power: 4}
      return true
    }
    case 'ORDER_HANUMAN_TORNADO':
    case 'ORDER_AWAKENING_TORNADO': {
      // 原作 SkillInfo：以自己為中心範圍 3；鋼鐵颶風減移動 30%
      const storm = ability.order === 'ORDER_AWAKENING_TORNADO'
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: storm ? 'hanumanStorm' : 'hanumanRing', start: run.time, duration: 6})
      pulse({pulses: Array(12).fill(unit), attach: unit, at: run.time + .2, interval: .5, radius: 96,
        slowPercent: storm ? 30 : 0, expires: run.time + 6.5, kind: 'hanuman'})
      return true
    }
  }
  return false
}

// 第五批武將技能：按原作 SkillInfo 範圍／次數／時間；原作用法力或者冇數值嘅位標明遊戲設定
function castBatchFive(unit, ability, target, center, power, damageKind) {
  const label = ability.name
  const pulse = extra => {
    const effect = {next: 0, interval: 0, damage: power, damageKind, label, ...extra}
    run.troopEffects.push(effect)
    return effect
  }
  const level = unit.skillInputs?.Level ?? unit.rosterLevel ?? 1
  const self = {x: unit.x, y: unit.y}
  // 按敵人體力百分比扣血嘅技能：遊戲設定，每下最多 = 普通攻擊 × 上限倍數（防止秒殺首領）
  const percentOf = (percent, capTimes) => enemy => Math.min(enemy.maxHp * percent / 100,
    Math.max(1, attackPower(unit)) * capTimes * (enemy.boss ? .5 : 1))
  const mark = (kind, duration, lift = 0) => enemy =>
    run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind, start: run.time, duration, lift})
  const nearestEnemy = (point, reach) => closest(point, run.enemies, reach, enemy => !enemy.airHeight)
  switch (ability.order) {
    case 'ORDER_MADNESS_BLADE': {
      // 原作 SubData：3 下、擊暈 5%、減益 10 秒
      run.skillBursts.push({...center, kind: 'madnessBlade', start: run.time, duration: 1.45})
      pulse({pulses: repeatedPulses(center, 1.2, .4), at: run.time + .2, interval: .4, radius: 112,
        damage: power * (1 + (unit.nativeTraits?.AT_MADNESS_POWER_UP ?? 0) / 100),
        stunPercent: 5, stunDuration: 1, vulnerable: .1, vulnerableFor: 10, onHit: enemy => {
          markEarthVulnerability(enemy, unit.nativeTraits?.AT_MADNESS_DEBUFF)
          if (!(enemy.madnessUntil > run.time)) mark('madnessDebuff', 10)(enemy)
          enemy.madnessUntil = run.time + 10
        }, kind: 'madnessBlade'})
      return true
    }
    case 'ORDER_THUNDERSHOT': {
      // 原作：範圍 1、地空全打、擊暈 30% 3 秒
      const travel = clamp(distance(unit, center) / 620, .12, .6)
      run.skillBursts.push({x: unit.x, y: unit.y - 30, to: {x: center.x, y: center.y - 30 - (target.airHeight ?? 0)}, kind: 'thunderBall', start: run.time, duration: travel})
      run.skillBursts.push({x: center.x, y: center.y - (target.airHeight ?? 0), kind: 'lightningSpark', variant: 1, start: run.time + travel, duration: .6})
      pulse({pulses: [center], at: run.time + travel, radius: 48, airborne: 'both', stunPercent: 30, stunDuration: 3, kind: 'thunderShot'})
      return true
    }
    case 'ORDER_FIREENERGYPA': {
      // 原作：範圍 2 濺射（原作冇掌風彈道圖，用火焰刺擊術嘅火球同火爆）
      const travel = clamp(distance(unit, center) / 520, .15, .5)
      run.skillBursts.push({x: unit.x, y: unit.y - 30, to: {x: center.x, y: center.y - 30}, kind: 'energyFire', start: run.time, duration: travel})
      run.skillBursts.push({...center, kind: 'flameHit', start: run.time + travel, duration: .5})
      // 原作公式 ≈ 普通攻擊一半，遊戲設定：最少 = 普通攻擊 1.3 倍，唔係就冇用
      pulse({pulses: [center], at: run.time + travel, radius: 80, kind: 'fireEnergy',
        damage: Math.max(power, attackPower(unit) * 1.3)})
      return true
    }
    case 'ORDER_SHOGUN_ANGRY': {
      // 原作：範圍 5、每 0.8 秒、維持 1.6 秒（siKeepTime）、減抗 10% 20 秒；公式按等級分三段
      const order = level >= 201 ? 'ORDER_SHOGUN_ANGRY_LV3' : level >= 101 ? 'ORDER_SHOGUN_ANGRY_LV2' : 'ORDER_SHOGUN_ANGRY_LV1'
      const amount = battleSkillDamage(unit, order)
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'shogunCast', start: run.time, duration: .9})
      run.skillBursts.push({...center, kind: 'shogunSpread', start: run.time + .3, duration: 1.6})
      run.skillBursts.push({...center, kind: 'shogunPillar', start: run.time + .5, duration: 1.9})
      pulse({pulses: repeatedPulses(center, 1.6, .8), at: run.time + .6, interval: .8, radius: 160, damage: amount,
        vulnerable: .1, vulnerableFor: 20, kind: 'shogunAngry'})
      run.shake = {at: run.time + .6, until: run.time + 1.2, power: 4}
      return true
    }
    case 'ORDER_THUNDER_BALL': {
      // 原作：每下 = 目標體力 5%，維持 5 秒
      run.skillBursts.push({x: target.x, y: target.y, attach: target, kind: 'thunderBall', start: run.time, duration: 5, lift: 60})
      pulse({pulses: Array(5).fill(target), attach: target, at: run.time + .6, interval: 1, radius: 30, airborne: 'both',
        amountFor: percentOf(5, 2), kind: 'thunderBallTick', onHit: enemy =>
          run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'lightningSpark', variant: 2, start: run.time, duration: .5})})
      return true
    }
    case 'ORDER_DEATH_VIRUS': {
      // 原作：範圍 3，每隻扣目標體力 15%
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5
        run.skillBursts.push({x: center.x + Math.cos(angle) * (i ? 56 : 0), y: center.y + Math.sin(angle) * (i ? 40 : 0),
          kind: 'deathVirus', start: run.time + i * .07, duration: .8})
      }
      pulse({pulses: [center], at: run.time + .3, radius: 112, amountFor: percentOf(15, 4), kind: 'deathVirus'})
      return true
    }
    case 'ORDER_DEATH_CHAIN': {
      // 原作：先打 (目標體力 × 等級 ÷ 50) ÷ 30，之後每 1 秒持續傷害 = 攻擊力，共 6 秒；範圍 5（原作冇圖，借飛蝶爆）
      run.skillBursts.push({...center, kind: 'deathVirus', start: run.time, duration: .8})
      pulse({pulses: [center], at: run.time + .25, radius: 176, amountFor: percentOf(level / 15, 3), kind: 'deathChain',
        onHit: enemy => {
          run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'deathVirus', start: run.time + 1, duration: 6, loop: .8})
          pulse({pulses: Array(6).fill(enemy), attach: enemy, at: run.time + 1, interval: 1, radius: 20, airborne: 'both',
            damage: Math.max(1, attackPower(unit) * .5), kind: 'deathChainTick'})
        }})
      return true
    }
    case 'ORDER_SNAKESTONE_BARRIER': {
      // 原作：範圍 6、減抗 10%、減速 20%、10 秒；四座蛇石先升起再企住
      const corners = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([x, y]) => ({x: center.x + x * 150, y: center.y + y * 100}))
      corners.forEach((point, i) => {
        run.skillBursts.push({...point, kind: 'snakeStoneBegin', start: run.time + i * .08, duration: 1.3})
        run.skillBursts.push({...point, kind: 'snakeStoneLoop', start: run.time + 1.3 + i * .08, duration: 8.7})
      })
      pulse({pulses: repeatedPulses(center, 10, 1), at: run.time + .8, interval: 1, radius: 192, noDamage: true,
        slowPercent: 20, expires: run.time + 11, vulnerable: .1, vulnerableFor: 1.5, onHit: enemy => {
          if (!(enemy.snakeStoneUntil > run.time)) mark('snakeStoneDebuff', 1.5)(enemy)
          enemy.snakeStoneUntil = run.time + 1.5
        }, kind: 'snakeStone'})
      return true
    }
    case 'ORDER_AROUSAL_SEONMU_IRONWALL': {
      // 原作：範圍 5、維持 20 秒、每 1 秒；周邊敵人 20% 沉默 3 秒（遊戲當定身）；
      // 宣武功臣被攻擊時，周圍掉火球（隕石延遲 0.3 秒，每秒最多一粒）；火牆跟住佢行
      // InfoSmoke: 13-frame preparation; mapped upper/lower atlases are the 11-frame loop, not the distinct start/end assets.
      const wallReady=.934, wallDuration=20
      run.skillBursts.push({...self, attach: unit, kind: 'ironwallReady', start: run.time, duration: wallReady})
      run.skillBursts.push({...self, attach: unit, kind: 'ironwallBottom', start: run.time + wallReady, duration: wallDuration-wallReady})
      run.skillBursts.push({...self, attach: unit, kind: 'ironwallUpper', start: run.time + wallReady, duration: wallDuration-wallReady})
      unit.ironwall = {until: run.time + 20, nextMeteor: run.time + .8,
        damage: battleSkillDamage(unit, 'ORDER_AROUSAL_SEONMU_METEOR'), damageKind, label}
      pulse({pulses: Array(20).fill(unit), attach: unit, at: run.time + 1, interval: 1, radius: 160, noDamage: true,
        kind: 'ironwallSilence', onHit: enemy => {
          if (!enemy.boss && Math.random() < .2) stopEnemy(enemy, 3)
        }})
      return true
    }
    case 'ORDER_YEOPO_MILITARY_ZONE': {
      // 原作：範圍 7，每層減防 3% 最多 30%；遊戲設定：地帶維持 15 秒，每秒加一層
      run.yeopoZone = {...center, radius: 224, until: run.time + 15}
      run.skillBursts.push({...center, kind: 'yeopoZone', start: run.time, duration: 15})
      pulse({pulses: repeatedPulses(center, 15, 1), at: run.time + .5, interval: 1, radius: 224, noDamage: true, kind: 'yeopoZone',
        onHit: enemy => {
          enemy.yeopoStacks = enemy.yeopoStacksUntil > run.time ? Math.min(10, enemy.yeopoStacks + 1) : 1
          enemy.yeopoStacksUntil = run.time + 1.5
          enemy.vulnerable = Math.max(enemy.vulnerableUntil > run.time ? enemy.vulnerable : 0, enemy.yeopoStacks * .03)
          enemy.vulnerableUntil = run.time + 1.5
          applyResistanceShred(enemy, 'magic', 'legendarySupport', unit.nativeTraits?.AT_YEOPO_RESIST, 1.5, 'yeopoZone')
        }})
      return true
    }
    case 'ORDER_YEOPO_FLAME_FURY': {
      // 原作：範圍 4、1 秒、3 下；喺武力地帶入面用 30 倍公式
      const zone = run.yeopoZone && run.yeopoZone.until > run.time && distance(run.yeopoZone, center) <= run.yeopoZone.radius
      const amount = battleSkillDamage(unit, zone ? 'ORDER_YEOPO_FLAME_FURY_ZONE' : 'ORDER_YEOPO_FLAME_FURY')
      run.skillBursts.push({...center, kind: 'yeopoFloor', start: run.time, duration: 1.2})
      run.skillBursts.push({...center, kind: 'yeopoFury', start: run.time, duration: 1})
      pulse({pulses: repeatedPulses(center, 1, 1 / 3), at: run.time + .2, interval: 1 / 3, radius: 128, damage: amount, kind: 'yeopoFury'})
      return true
    }
    case 'ORDER_SULTANA_RECALL': {
      // 原作 ORDER_SULTANACLON_FLOORING 判定 0（地面），每 500ms 命中，移速 -10%。
      // OpenRoad 採 5 秒固定時間；未模擬原作魔力維持。分身同地刺沿用原圖。
      if (unit.sultanaClone) unit.sultanaClone.until = run.time
      const clone = callSummon(unit,unit.sprite,center,{sultanaClone:true,fixed:true,until:run.time+5.35,
        scale:(unit.scale ?? 1)*.86,attackType:unit.attackType,reach:unit.reach,attackRate:unit.attackRate,
        damage:attackPower(unit),damageKind:unit.damageKind,element:'地',nativeTraits:unit.nativeTraits})
      unit.sultanaClone = clone
      const floor = {x:clone.x,y:clone.y}
      run.skillBursts.push({...floor, kind: art.sultanaOriginalFloor ? 'sultanaOriginalFloor' : 'sandStorm', start: run.time, duration: 5})
      pulse({pulses: repeatedPulses(floor, 5, .5), at: run.time + .3, interval: .5, radius: 160, kind: 'sultanaFloor',
        element:'地',airborne:false,slowPercent:10,expires:run.time+5,
        damage:power*(1+(unit.nativeTraits?.AT_SULTANA_FLOORING_DAMAGE ?? 0)/100),
        activeSource:clone})
      return true
    }
    case 'ORDER_CHIYOME_KAI_MAGICRES_DOWN': {
      // 原作 SkillInfo 8246：以自己為中心 23 格；遊戲設定：魔抗下降 30 點、10 秒。
      run.skillBursts.push({...self, attach: unit, kind: 'chiyomeKai', start: run.time, duration: 1.2})
      const radius = chiyomeKaiRadius(unit)
      pulse({pulses: [self], at: run.time + .4, radius, airborne: 'both', noDamage: true, kind: 'chiyomeKai', onHit: enemy => {
        applyResistanceShred(enemy, 'magic', 'legendarySupport', 30 + (unit.nativeTraits?.AT_CHIYOME_MAGICRES_DOWN ?? 0), 10, 'chiyomeKai')
        mark('kaiDown', 1.4)(enemy)
      }})
      return true
    }
    case 'ORDER_SAND_SOLDIER': {
      // 原作：只打地面，範圍 5，每 1 秒一跳、減速 10%。試玩版維持現有 10 秒。
      run.skillBursts.push({...center, kind: 'sandAppear', start: run.time, duration: 1.3})
      run.skillBursts.push({...center, kind: 'sandStand', start: run.time + 1.3, duration: 8.7})
      run.skillBursts.push({...center, kind: 'sandStorm', start: run.time + .8, duration: 9.2})
      pulse({pulses: repeatedPulses(center, 10, 1), at: run.time + 1, interval: 1, radius: 160,
        element: attackElement(unit), airborne: false,
        damage: power * (1 + (unit.nativeTraits?.AT_AKBAR_SAND_DAMAGE ?? 0) / 100),
        slowPercent: 10, expires: run.time + 11, kind: 'sandSoldier',
        onHit: enemy => markSandExposure(enemy, unit.nativeTraits?.AT_AKBAR_SAND_DEBUFF)})
      return true
    }
    case 'ORDER_RUSH': {
      // 突擊：衝去目標身邊，沿途斬（原作冇特效圖，用劍光）
      const dx = center.x - unit.x, dy = center.y - unit.y, length = Math.hypot(dx, dy) || 1
      const end = {x: center.x - dx / length * 26, y: center.y - dy / length * 26}
      const steps = Math.max(1, Math.ceil(length / 40))
      const path = Array.from({length: steps}, (_, i) => ({x: unit.x + (end.x - unit.x) * (i + 1) / steps,
        y: unit.y + (end.y - unit.y) * (i + 1) / steps}))
      pulse({pulses: path, at: run.time, interval: .03, radius: 44, hit: new Set(), kind: 'rush'})
      unit.x = end.x
      unit.y = end.y
      run.skillBursts.push({...center, kind: 'swordImpact', start: run.time + .1, duration: .8})
      return true
    }
    case 'ORDER_MECHANIC_SIEGE_MODE': {
      // 昂天大笑：原作切換炮車模式；子彈範圍 3、爆炸範圍 3。遊戲設定：維持 6 秒、每 0.5 秒一炮
      pulse({pulses: repeatedPulses(self, 6, .5), at: run.time + .3, interval: .5, radius: 112, kind: 'siege', onPulse: () => {
        const foe = closest(unit, run.enemies, 320, enemy => !enemy.airHeight)
        if (!foe || unit.hp <= 0) return false
        launchArc('quakeShell', {x: unit.x, y: unit.y - 26}, foe, 0, label, damageKind)
        run.shots.at(-1).visualOnly = true
        run.skillBursts.push({x: foe.x, y: foe.y, kind: 'siegeHit', start: run.time + .3, duration: .9})
        return {x: foe.x, y: foe.y}
      }})
      return true
    }
    case 'ORDER_ATB5_MPHPBURN': {
      // 原作：((法力 × 4) + 智力) × 3；遊戲冇法力，當 100 點
      const amount = Math.max(power, attackPower(unit) * 1.5)  // 遊戲設定：最少普通攻擊 1.5 倍
      run.skillBursts.push({...center, kind: 'mpBurn', start: run.time, duration: .9})
      pulse({pulses: [center], at: run.time + .35, radius: 80, damage: amount, kind: 'mpBurn', onHit: enemy =>
        run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'mpBurnHit', start: run.time, duration: .6, lift: 30})})
      return true
    }
    case 'ORDER_THUNDER_WHEEL': {
      // 原作：範圍 2（原作冇電輪圖，用雷珠飛過去再電擊）
      const travel = clamp(distance(unit, center) / 480, .15, .5)
      run.skillBursts.push({x: unit.x, y: unit.y - 24, to: {x: center.x, y: center.y - 24}, kind: 'thunderBall', start: run.time, duration: travel})
      for (let i = 0; i < 3; i++) run.skillBursts.push({x: center.x + (i - 1) * 30, y: center.y + (i % 2) * 14, kind: 'lightningSpark',
        variant: i, start: run.time + travel + i * .05, duration: .6})
      pulse({pulses: [center], at: run.time + travel, radius: 80, kind: 'thunderWheel'})
      return true
    }
  }
  return false
}

// ===== 第六批技能：召喚、護盾、控制、自身強化、治療 =====
// 全隊被動光環（勇猛、精密、主人的領域）：每秒重算一次
function squadAuras() {
  if (!run) return {global: 1, domains: [], fortune: [], awakenedKings: []}
  if (run.auraCache && run.time - run.auraCache.at < 1) return run.auraCache
  let global = 1
  const domains = [], fortune = [], awakenedKings = []
  for (const ally of run.allies) {
    // 保留光環來源；每次出手檢查存活狀態，倒下/復起唔需要等下一次快取。
    if (ally.nativeTraits?.[awakenedKingCommonTrait] > 0) awakenedKings.push(ally)
    if (ally.hp <= 0 || ally.downedAt != null) continue
    const skills = growth.units[ally.battleId]?.skills ?? []
    const level = ally.rosterLevel ?? 1
    if (ally.nativeTraits?.AT_AKBAR_SAND_BUFF > 0) {
      fortune.push({ally, points: ally.nativeTraits.AT_AKBAR_SAND_BUFF})
    }
    if (skills.includes('ORDER_COURAGE') && level >= 100) global *= 1 + Math.min(16, 8 + Math.floor((level - 100) / 10)) / 100
    if (skills.includes('ORDER_AROUSAL') && level >= 100) {
      global *= 1 + (5 + Math.floor((level - 100) / 10) * .5 + (ally.nativeTraits?.AT_AROUSAL_POWER_UP ?? 0)) / 100
    }
    for (const order of skills) {
      const element = domainSkills[order]
      if (!element) continue
      if (order === 'ORDER_SULTANA_PASSIVE') {
        const ground = ally.nativeTraits?.AT_SULTANA_LAND_DAMAGE ?? 0
        if (ground > 0) domains.push({ally,element,range:(10 + (ally.nativeTraits?.AT_SULTANA_PASSIVE_AREA ?? 0))*32,
          earthDomain:true,ground,sky:ally.nativeTraits?.AT_SULTANA_SKY_DAMAGE ?? 0})
        continue
      }
      if (order === 'ORDER_WIND_BLESS_BUF') {
        const damage = ally.nativeTraits?.AT_HONG_BLESS_WIND_PROPERTY_UP ?? 0
        if (damage > 0) domains.push({ally,element,range:(15 + (ally.nativeTraits?.AT_HONG_BLESS_WIND_RANGE_UP ?? 0))*32,damage,skillOnly:true})
        continue
      }
      if (order === 'ORDER_MANSEONYA_DRAGON_RALLY') {
        const skillBonus = ally.nativeTraits?.AT_MANSEONYA_DAMANGE ?? 0
        if (skillBonus > 0) domains.push({ally,element,range:(7 + (ally.nativeTraits?.AT_MANSEONYA_AREA ?? 0)) * 32,damage:skillBonus,skillOnly:true})
        continue
      }
      let range = Infinity, damage = 20
      if (order === 'ORDER_CHIYOME_PASSIVE') {
        range = (10 + (ally.nativeTraits?.AT_CHIYOME_PASSIVE_AREA ?? 0)) * 32
        damage += ally.nativeTraits?.AT_CHIYOME_DAMAGE ?? 0
      }
      if (order === 'ORDER_YEOPO_HWAJU_PASSIVE') {
        range = (25 + (ally.nativeTraits?.AT_YEOPO_AREA ?? 0)) * 32
        damage += ally.nativeTraits?.AT_YEOPO_SKILL ?? 0
      }
      domains.push({ally, element, range, damage})
    }
  }
  run.auraCache = {at: run.time, global, domains, fortune, awakenedKings}
  return run.auraCache
}

function earthDomainSource(unit) {
  return !unit.enemy && attackElement(unit) === '地' ? unit : undefined
}

function earthDomainDamage(source,target) {
  if (!source || !target.enemy) return 1
  let max = 0
  for (const entry of squadAuras().domains) {
    if (entry.earthDomain && entry.ally.hp > 0 && entry.ally.downedAt == null &&
      distance(source,entry.ally) <= entry.range) max = Math.max(max,target.airHeight ? entry.sky : entry.ground)
  }
  return 1 + max/100
}

function thunderSkillDomain(unit) { return attackElement(unit) === '雷' ? elementalSkillDomain(unit,'雷') : 1 }

function elementalSkillDomain(unit,element) {
  if (!run || unit.enemy || (element !== '雷' && element !== '風')) return 1
  let max = 0
  for (const entry of squadAuras().domains) {
    if (entry.skillOnly && entry.element === element && entry.ally.hp > 0 && entry.ally.downedAt == null &&
      distance(unit,entry.ally) <= entry.range) max = Math.max(max,entry.damage)
  }
  return 1 + max / 100
}

function auraMultiplier(unit) {
  if (unit.enemy || !run) return 1
  const {global, domains, fortune, awakenedKings} = squadAuras()
  const element = unit.battleId ? unitElement(unit.battleId) : ''
  const damage = Math.max(0, ...domains.filter(domain => !domain.skillOnly && !domain.earthDomain && domain.element === element && domain.ally.hp > 0 &&
    distance(unit, domain.ally) <= domain.range).map(domain => domain.damage))
  // 富豪由阿克巴本人發出；活動位置每次判定，唔會黐住沙兵或疊加。
  let extra = 0
  if (attackElement(unit)) for (const entry of fortune) {
    if (entry.ally.hp > 0 && entry.ally.downedAt == null && distance(unit, entry.ally) <= 25 * 32) {
      extra = Math.max(extra, entry.points)
    }
  }
  // +15 係修得共同特性嘅明王自身加成，唔係第二個隊伍光環。
  // 地屬性只攞 +2，冇屬性唔攞；兩個來源取最高。召喚物以主人施法傷害計，避免雙重加成。
  const own = (element && unit.nativeTraits?.[awakenedKingCommonTrait] > 0 ? 15 : 0) + (awakenedCelestialAffinity.has(unit.battleId)?20:0)
  let common = 0
  if (element && awakenedKings.length && run.allies.includes(unit)) {
    for (const king of awakenedKings) {
      const points = king.nativeTraits?.[awakenedKingCommonTrait] ?? 0
      if (points > 0 && king.hp > 0 && king.downedAt == null) common = Math.max(common, element === '地' ? 2 : points)
    }
  }
  let kundari = 0
  for (const ally of run.allies) {
    if (ally.hp>0 && ally.kundariBattleCry?.until>run.time) kundari=Math.max(kundari,ally.kundariBattleCry.points)
  }
  return global * (1 + (damage + extra + own + common + kundari) / 100)
}

function boostOf(unit) {
  return unit.boost && run && run.time < unit.boost.until ? unit.boost.damage : 1
}

function rateOf(unit) {
  const rate = ((unit.attackRate ?? 1) + borrowedAttribute(unit, 'Dexterity') * .004) *
    (1 + ((unit.nativeTraits?.AT_GS_YACHA_ANGER_ATTACK_SPEED_UP ?? 0) + (unit.nativeTraits?.AT_SULTANA_ATK_SPEED ?? 0)) / 100)
  const wildRate=rate*(unit.gapmaSoulUntil>run?.time || twinBladeFrenzy(unit) ? 1.1 : 1)
  const slowed = unit.awakeWindAttackSlow?.until>run?.time ? wildRate*unit.awakeWindAttackSlow.rate : wildRate
  return unit.haste && run && run.time < unit.haste.until ? slowed * unit.haste.rate : slowed
}

function pickSkillTarget(unit, ability) {
  const range = ability.order === 'ORDER_CHIYOME_ZAI_HEAL' ? chiyomeHealRadius(unit) : ability.range
  const friends = [run.player, ...run.allies].filter(friend => friend.hp > 0 && friend.downedAt == null)
  const enemyNear = (point, reach) => closest(point, run.enemies, reach, enemy => enemy.hp > 0)
  switch (ability.pick) {
    case 'self':
      return enemyNear(unit, range) ? unit : null
    case 'hurt':
      return unit.hp < unit.maxHp * (ability.hurtAt ?? .6) && enemyNear(unit, range) ? unit : null
    case 'healCleanse': {
      const near = friends.filter(friend => distance(unit, friend) <= range)
      const hurt = near.filter(friend => friend.hp < friend.maxHp * .75)
      if (hurt.length) return hurt.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
      // The existing cleanse now fires even when no ally needs emergency healing.
      const affected = friend => Math.max(friend.stunnedUntil ?? 0, friend.slowedUntil ?? 0)
      return near.filter(friend => affected(friend) > run.time)
        .sort((a, b) => affected(b) - affected(a) || a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null
    }
    case 'heal': {
      const hurt = friends.filter(friend => friend.hp < friend.maxHp * .75 && distance(unit, friend) <= range)
      return hurt.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null
    }
    case 'shieldMembrane':
      return friends.some(friend => distance(unit, friend) <= range &&
        !(friend.membrane?.until > run.time) && enemyNear(friend, 120)) ? unit : null
    case 'shield': {
      // 揀身邊有怪、又未有護盾嘅隊友，體力比例最低優先
      const exposed = friends.filter(friend => distance(unit, friend) <= range && !friend.shield &&
        enemyNear(friend, 120))
      return exposed.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null
    }
    case 'ally': {
      if (!enemyNear(unit, 320)) return null
      const options = run.allies.filter(friend => friend !== unit && friend.hp > 0 && friend.downedAt == null &&
        distance(unit, friend) <= range && !(friend.haste && run.time < friend.haste.until))
      return options.sort((a, b) => b.damage - a.damage)[0] ?? null
    }
    case 'allyBoost':
    case 'allyFocus': {
      if (!enemyNear(unit, 320)) return null
      const field = ability.pick === 'allyBoost' ? 'boost' : 'focus'
      const options = run.allies.filter(friend => friend !== unit && friend.hp > 0 && friend.downedAt == null &&
        distance(unit, friend) <= range && !(friend[field] && run.time < friend[field].until))
      return options.sort((a, b) => b.damage - a.damage)[0] ?? null
    }
    case 'rally':
      // 主角被圍（身邊 90 內有 3 隻或以上）或者有隊友行散咗
      return run.enemies.filter(enemy => enemy.hp > 0 && distance(enemy, run.player) <= 90).length >= 3 ||
        (run.allies.some(friend => friend.hp > 0 && friend.downedAt == null && distance(friend, run.player) > 150) &&
          enemyNear(run.player, 260)) ? run.player : null
    case 'strong': {
      const inRange = run.enemies.filter(enemy => enemy.hp > 0 && !enemy.airHeight && distance(unit, enemy) <= range &&
        !(enemy.invulnerableUntil > run.time) && !(enemy.silencedUntil > run.time))
      return inRange.find(enemy => enemy.boss) ?? inRange.sort((a, b) => b.maxHp - a.maxHp)[0] ?? null
    }
    case 'crowd': {
      // 揀附近怪最密嘅一隻
      let best = null, most = 1
      for (const enemy of run.enemies) {
        if (enemy.hp <= 0 || enemy.airHeight || distance(unit, enemy) > range) continue
        const count = run.enemies.filter(other => other.hp > 0 && distance(other, enemy) <= 110).length
        if (count > most || (!best && count >= 1)) { best = enemy; most = count }
      }
      return best
    }
    case 'charm': {
      if (ability.order === 'ORDER_TEMPTATION_MEESIL' &&
        run.summons.some(other => other.charmedBy === unit && other.hp > 0)) return null
      const prey = run.enemies.filter(enemy => canCharmEnemy(enemy) && distance(unit, enemy) <= range)
      return prey.sort((a, b) => b.hp - a.hp)[0] ?? null
    }
  }
  return null
}

function callSummon(owner, sprite, at, props = {}) {
  loadMercenaryArt(sprite)
  const chapter = activeChapter()
  const spot = blocked(chapter, at.x, at.y, 8) ? {x: owner.x, y: owner.y + 12} : at
  const summon = makeActor(sprite, spot.x, spot.y, {direction: owner.direction ?? 0, scale: 1, reach: 40,
    attackType: 'melee', damageKind: 'physical', attackRate: 1, mobility: 1, until: run.time + 12,
    patrolAt: run.time + 1, patrolAngle: Math.random() * 6, summoner: owner, ...props})
  if (summon.hp) summon.maxHp = summon.hp
  run.summons.push(summon)
  run.skillBursts.push({x: summon.x, y: summon.y, kind: 'cloneAppear', start: run.time, duration: .58})
  return summon
}

function jungjangCharge(unit,target,power,t) {
  const marks=target.jungjangMarks??=new WeakMap()
  if ((marks.get(unit)??0)<=run.time) {
    marks.set(unit,run.time+10)
    run.skillBursts.push({x:target.x,y:target.y,attach:target,lift:target.airHeight??0,kind:'jungjangMark',start:run.time,duration:1.078})
    return
  }
  marks.delete(unit)
  run.skillBursts.push({x:target.x,y:target.y,kind:'jungjangBlast',radius:44,start:run.time,duration:1.078})
  const primary=(t.AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_TARGET_DMG??0)/100
  const splash=(t.AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_SPLASH_DMG??0)/100
  damage(target,power*primary,false,'連爆','hit','magic','雷')
  for(const nearby of run.enemies){
    if(nearby===target||nearby.hp<=0||distance(nearby,target)>44)continue
    damage(nearby,power*splash,false,'連爆','hit','magic','雷')
  }
}
function activeFrostTiger(owner) {
  return run?.summons.find(s=>s.frostTiger && s.summoner===owner && s.hp>0 && s.until>run.time)
}
function summonFrostTiger(owner,center) {
  const t=owner.nativeTraits ?? {}, stats=battleAttributes(owner), factor=1+(t.AT_AWAKE_DAMUN_STRENGTHENING_STAT??0)/100
  const str=stats.Strength*3*factor, dex=stats.Dexterity*3*factor, vit=stats.Vital*25*factor, intel=stats.Intelligence*2*factor
  // Source summon multipliers, then scale the panel for this battlefield's smaller HP and damage pools.
  const power=stats.AttackPower*factor + str*.12
  return callSummon(owner,'whiteTiger',center,{originalBody:'FrostTiger',frostTiger:true,element:'水',reach:62,mobility:1.32,
    hp:Math.round(200+vit*.035),damage:Math.max(1,(power*10+intel*10+stats.Level*10)/165),damageKind:'magic',
    attackRate:1+dex/8500,until:run.time+15,
    shockDamage:Math.max(1,(power*15+intel*30+stats.Level*50)/220),
    shockChance:(t.AT_AWAKE_DAMUN_REST_SHOCK_PERCENT??0)||35,shockExposure:t.AT_AWAKE_DAMUN_REST_SHOCK_WATERFALL_DAMAGE??0,
    shockTime:t.AT_AWAKE_DAMUN_REST_SHOCK_TIME??0})
}
function frostTigerHit(unit,target) {
  if (Math.random()*100 >= unit.shockChance) {
    damage(target,attackPower(unit,true),false,'瑞虎','hit','magic','水')
    return
  }
  const center={x:target.x,y:target.y}
  run.skillBursts.push({...center,kind:'damunFrostShock',radius:80,color:'#bde7ff',start:run.time,duration:2.156})
  // SkillInfo specifies a centered 11x11 grid, not a circular blast.
  // Keep the existing five-cell axial span; the enclosing circle only serves the prefilter.
  const half=80
  run.troopEffects.push({kind:'damunFrostShock',pulses:[center],next:0,at:run.time+.18,interval:0,
    radius:Math.hypot(half,half),halfWidth:half,halfDepth:half,damage:unit.shockDamage,
    damageKind:'magic',label:'寒霜衝擊',element:'水',airborne:'both',freezePercent:30,freezeDuration:.85,
    afterHit:enemy=>{
      const current=enemy.frostExposure
      if(unit.shockExposure&&(!(current?.until>run.time)||current.rate<=unit.shockExposure/100))
        enemy.frostExposure={rate:unit.shockExposure/100,until:run.time+unit.shockTime}
    }})
}
function chargeIceGhost(ghost,lost) {
  const ice=ghost.iceGhost
  ice.charged+=lost
  const threshold=ghost.maxHp*.5
  if(ice.charged < threshold || run.time < (ice.readyAt ?? 0)) return
  ice.charged=Math.min(threshold,ice.charged-threshold)
  ice.readyAt=run.time+.8
  const center={x:ghost.x,y:ghost.y}
  run.skillBursts.push({...center,kind:'celestialRing',radius:115,color:'#a2e6ff',start:run.time,duration:.55})
  run.troopEffects.push({pulses:[center],next:0,at:run.time+.15,interval:0,radius:115,
    damage:ice.power,damageKind:'magic',element:'水',label:'黑鬼・冰爆'})
}
function tauntAround(unit, radius, duration, basicOnly = false, airborne = false) {
  unit.tauntUntil = run.time + duration
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || (!airborne && enemy.airHeight) || nativeTauntImmune(enemy) || distance(enemy, unit) > radius) continue
    enemy.taunter = unit
    enemy.tauntUntil = run.time + duration * (enemy.finalBoss ? .7 : 1)
    enemy.tauntBasicUntil = basicOnly ? enemy.tauntUntil : 0
  }
  run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'tauntRing', radius, start: run.time, duration: .5})
}

// 熊貓被打死會分裂：最多分 3 代、同時最多 8 隻
function splitPanda(panda) {
  const alive = run.summons.filter(other => other.splits && other.hp > 0).length
  if (panda.generation >= 3 || alive >= 7) return []
  return [-1, 1].slice(0, Math.min(2, 8 - alive)).map(side => {
    const child = makeActor(panda.sprite, panda.x + side * 16, panda.y + 6, {...panda,
      hp: Math.max(20, Math.round(panda.maxHp * .5)), maxHp: Math.max(20, Math.round(panda.maxHp * .5)),
      scale: panda.scale * .85, generation: panda.generation + 1, attack: null, action: 'idle', clock: 0,
      cooldown: .4, until: Math.max(panda.until, run.time + 5)})
    run.skillBursts.push({x: child.x, y: child.y, kind: 'cloneAppear', start: run.time, duration: .58})
    return child
  })
}

function activeContractLantern(chapter,boss) {
  return chapter.contractLanterns && boss && boss.hp>0 ? (boss.hp>boss.maxHp*.5 ? 0 : 1) : -1
}

function insideContractLantern(chapter,index) {
  if (index<0 || !run.player || run.player.hp<=0) return false
  const [x,y]=chapter.contractLanterns.posts[index]
  return Math.hypot(run.player.x-x,run.player.y-y)<=chapter.contractLanterns.radius
}

function canCharmEnemy(enemy) {
  // Charm removes the hostile actor without a defeat event. Keep scripted
  // objective actors on the field so their normal defeat can advance the quest.
  return !!enemy && enemy.hp > 0 && !enemy.boss && !enemy.finalBoss && !enemy.practiceDummy &&
    !enemy.sentry && !enemy.cargoCarrier && !enemy.bridgeShooter && !run.twinGate?.guards.includes(enemy) &&
    enemy !== run.dispatch?.runner && enemy !== run.reactiveArmor?.guard && enemy !== run.lureSeal?.guard && enemy !== run.diversion?.keeper
}

function charmEnemy(unit, enemy, duration, label, lasting = false) {
  if (!canCharmEnemy(enemy) || !run.enemies.includes(enemy)) return
  run.enemies = run.enemies.filter(other => other !== enemy)
  for (const other of run.enemies) if (other.taunter === enemy) other.taunter = null
  const thrall = callSummon(unit, enemy.sprite, {x: enemy.x, y: enemy.y}, {
    scale: enemy.scale ?? 1, reach: Math.max(34, enemy.reach ?? 34), attackType: enemy.attackType,
    damage: Math.max(enemy.damage ?? 6, attackPower(unit) * .8), damageKind: enemy.damageKind ?? 'physical',
    hp: Math.max(30, enemy.hp) + (lasting ? Math.round(unit.maxHp * 1.2) : 0), airHeight: enemy.airHeight,
    until: lasting ? Infinity : run.time + duration, charmed: true, charmedBy: lasting ? unit : null,
    mobility: (enemy.speed ?? 70) / 140})
  if (lasting) thrall.damage = Math.max(thrall.damage, attackPower(unit) * 1.1)
  run.skillBursts.push({x: thrall.x, y: thrall.y, attach: thrall, kind: 'statusRing', color: '#ff7ad9', radius: 30,
    start: run.time, duration: lasting ? 3600 : duration})
  showBattleToast(label, '控制咗一隻怪幫手打')
}

function shieldFriend(friend, amount, duration, effect = true) {
  const shield = {amount: Math.round(amount), until: run.time + duration}
  friend.shield = shield
  if (effect) run.skillBursts.push({x: friend.x, y: friend.y, attach: friend, shield, kind: 'shieldBubble', start: run.time, duration})
}

function castBatchSix(unit, ability, target, center, power, damageKind) {
  const label = ability.name
  const level = unit.skillInputs?.Level ?? unit.rosterLevel ?? 1
  const inputs = battleAttributes(unit)
  const normal = Math.max(1, attackPower(unit))
  const around = (point, count, spread = 22) => Array.from({length: count}, (_, i) => {
    const angle = i * Math.PI * 2 / Math.max(1, count) + Math.random() * .4
    return {x: point.x + Math.cos(angle) * spread * (count > 1 ? 1 : 0), y: point.y + Math.sin(angle) * spread * .7 * (count > 1 ? 1 : 0)}
  })
  switch (ability.order) {
    case 'ORDER_FILING_OFF': {
      // 一次一隻；覺醒吉祥天 100 級起有機會出超級熊貓（大隻、挑撥範圍大啲）
      const old = run.summons.filter(other => other.summoner === unit && other.splits)
      for (const panda of old) panda.until = run.time
      const awakened = unit.battleId === 'T55'
      const superPanda = awakened && level >= 100 && Math.random() < (level >= 150 ? .5 : .2)
      const panda = callSummon(unit, 'summonPanda', center, {hp: Math.round(unit.maxHp * (superPanda ? 2.2 : 1.5)),
        damage: Math.round(normal * (superPanda ? 1.8 : 1.2)), scale: superPanda ? 1.35 : 1.05, reach: 42,
        until: run.time + 15, splits: true, generation: 0, mobility: 1.1})
      tauntAround(panda, superPanda ? 150 : 110, 4)
      run.skillBursts.push({x: panda.x, y: panda.y - 40, attach: panda, kind: 'tauntShout', start: run.time, duration: .8})
      if (superPanda) showBattleToast('超級熊貓', '大隻熊貓出場挑撥附近嘅怪')
      return true
    }
    case 'ORDER_NINJARECALL': {
      const count = level >= 150 ? 3 : level >= 100 ? 2 : 1
      const awakened = unit.battleId === 'T69'
      const near = {x: unit.x + (center.x - unit.x) * .4, y: unit.y + (center.y - unit.y) * .4}
      for (const spot of around(near, awakened ? 3 : count)) {
        callSummon(unit, 'summonKunoichi', spot, {attackType: 'arrow', reach: 210, damage: Math.round(normal * .9),
          damageKind: 'physical', hp: Math.round(unit.maxHp * .6), until: run.time + 12, attackRate: 1.2,
          onShotHit: enemy => {
            for (const other of run.enemies) {
              if (other !== enemy && other.hp > 0 && distance(other, enemy) < 44) damage(other, normal * .4, false, '', 'hit', 'physical')
            }
            if (awakened) { enemy.vulnerable = .1; enemy.vulnerableUntil = run.time + 5 }
          }})
      }
      return true
    }
    case 'ORDER_CATAPULT_RECALL':
    case 'ORDER_STRONGER_CATAPULT_RECALL': {
      const stronger = ability.order === 'ORDER_STRONGER_CATAPULT_RECALL'
      for (const old of run.summons) if (old.summoner === unit && old.fixed) old.until = run.time
      const venom = Math.floor(level / 10)
      const near = {x: unit.x + (center.x - unit.x) * .25, y: unit.y + (center.y - unit.y) * .25 + 14}
      callSummon(unit, stronger ? 'summonBallistaUp' : 'summonBallista', near, {fixed: true, attackType: 'arrow',
        reach: 300, damage: Math.round(normal * (stronger ? 1.3 : 1.5)), hp: Math.round(unit.maxHp * 1.2),
        until: run.time + 15, multiShot: stronger ? 3 : 1, attackRate: .9, scale: 1,
        onShotHit: enemy => applyResistanceShred(enemy, 'physical', 'ballistaVenom', venom, 5)})
      return true
    }
    case 'ORDER_SUMMONS': {
      const [left, right] = around(center, 2, 26)
      callSummon(unit, 'summonAshigaru', left, {reach: 40, damage: Math.round(normal * 1.1), hp: Math.round(unit.maxHp * .8),
        until: run.time + 12, mobility: 1.1})
      callSummon(unit, 'summonGunner', right, {attackType: 'shot', reach: 200, damage: Math.round(normal * 1.1),
        hp: Math.round(unit.maxHp * .5), until: run.time + 12})
      return true
    }
    case 'ORDER_CONDUCTING': {
      const hub = run.player
      const squad = run.allies.filter(friend => friend.hp > 0 && friend.downedAt == null)
      squad.forEach((friend, i) => {
        const angle = i * Math.PI * 2 / Math.max(1, squad.length)
        run.skillBursts.push({x: friend.x, y: friend.y, kind: 'cloneVanish', start: run.time, duration: .48})
        const x = hub.x + Math.cos(angle) * 46, y = hub.y + Math.sin(angle) * 32
        if (!blocked(activeChapter(), x, y, 8)) { friend.x = x; friend.y = y }
        friend.returning = false
        friend.attack = null
        friend.haste = {rate: 1.2, until: run.time + 8}
        run.skillBursts.push({x: friend.x, y: friend.y, kind: 'cloneAppear', start: run.time, duration: .58})
      })
      showBattleToast(label, '全隊集合，攻速 +20%')
      return true
    }
    case 'ORDER_SUMMON_DOLL': {
      callSummon(unit, 'summonIceDoll', center, {reach: 40, damage: Math.round(normal * 1.1), damageKind: 'magic',
        hp: Math.round(unit.maxHp * 1.4), reflect: .3, until: run.time + 14, mobility: .9})
      if (level >= 100) {
        const bird = around(center, 2, 30)[1]
        callSummon(unit, 'summonIceBird', bird, {scale: .55, attackType: 'paralysis', reach: 190, damage: Math.round(normal * .9),
          damageKind: 'magic', hp: Math.round(unit.maxHp * .5), until: run.time + 14, onShotHit: enemy => {
            if (!enemy.boss && Math.random() < .25) stopEnemy(enemy, 1)
          }})
      }
      return true
    }
    case 'ORDER_SHIELD_DAMAGE': {
      shieldFriend(target, unit.maxHp * .6, 15)
      return true
    }
    case 'ORDER_SHIELD_RANGE': {
      // Decoded SkillInfo: five tiles and 15000 ms. Field tiles map to 32 world units.
      const radius = 5 * 32
      for (const friend of [run.player, ...run.allies]) {
        if (friend.hp <= 0 || friend.downedAt != null || (distance(friend, target) > radius && friend !== unit)) continue
        shieldFriend(friend, unit.maxHp * .4, 15)
      }
      run.skillBursts.push({x: target.x, y: target.y, kind: 'statusRing', color: '#8fd8ff', radius, start: run.time, duration: .6})
      return true
    }
    case 'ORDER_PROTECTIVE_MEMBRANE': {
      // Decoded SkillInfo: radius 6 tiles, 20000 ms, physical/magic resistance 5 each.
      const radius = ability.range, duration = 20
      for (const friend of [run.player, ...run.allies]) {
        if (friend.hp <= 0 || friend.downedAt != null || distance(friend, unit) > radius) continue
        const membrane = {until: run.time + duration, resist: .05}
        friend.membrane = membrane
        const amount = unit.maxHp * .5
        if (!(friend.shield?.until > run.time && friend.shield.amount >= Math.round(amount))) shieldFriend(friend, amount, 15, false)
        run.skillBursts.push({x: friend.x, y: friend.y, attach: friend, membrane, kind: 'shieldBubble', start: run.time, duration})
      }
      run.skillBursts.push({x: unit.x, y: unit.y, kind: 'statusRing', color: '#8fd8ff', radius, start: run.time, duration: .6})
      return true
    }
    case 'ORDER_PERFECT_DEFENSE': {
      unit.invulnerableUntil = run.time + 4
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'shieldBubble', gold: true, start: run.time, duration: 4})
      // Native counter raw: AttackPower * (Level/40 + 1) * 1.25. Keep this pulse's
      // existing OpenRoad calibration: (Level*2+80)/130 = (Level/40+1)*1.25*(32/65).
      const blast = Math.round(skillDamage(unit, 'ORDER_PERFECT_DEFENSE') * 32 / 65)
      run.troopEffects.push({pulses: Array(8).fill(unit), attach: unit, next: 0, at: run.time + .2, interval: .5,
        radius: 96, damage: blast, damageKind: 'physical', label, kind: 'perfectDefense', onPulse: () => {
          for (let i = 0; i < 5; i++) {
            const angle = Math.random() * Math.PI * 2, reach = 20 + Math.random() * 70
            run.skillBursts.push({x: unit.x + Math.cos(angle) * reach, y: unit.y + Math.sin(angle) * reach * .62,
              kind: 'thunderCrush', start: run.time + Math.random() * .1, duration: .9, variant: i % 3})
          }
        }})
      return true
    }
    case 'ORDER_STEALTH_ON': {
      unit.stealthUntil = run.time + 6
      for (const enemy of run.enemies) {
        if (enemy.taunter === unit) enemy.taunter = null
        if (enemy.attack?.target === unit && !enemy.attack.skill) { enemy.attack = null; setAction(enemy, 'idle') }
      }
      run.skillBursts.push({x: unit.x, y: unit.y, kind: 'cloneVanish', start: run.time, duration: .48})
      return true
    }
    case 'ORDER_MADNESS_BEAST':
    case 'ORDER_UPGRADE_MADNESS_BEAST': {
      const upgraded = ability.order === 'ORDER_UPGRADE_MADNESS_BEAST'
      const duration = upgraded ? 18 : 15
      unit.boost = {damage: upgraded ? 1.4 : 1.3, until: run.time + duration}
      if (!unit.hpBoost) {
        unit.hpBoost = {factor: 1.5, until: run.time + duration}
        unit.maxHp = Math.round(unit.maxHp * 1.5)
        unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp / 3)
      } else unit.hpBoost.until = run.time + duration
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'statusRing', color: '#ff5a3a', radius: 46, start: run.time, duration})
      return true
    }
    case 'ORDER_SOUL': {
      const duration = 15 + Math.floor(level / 20)
      unit.boost = {damage: 1.4, until: run.time + duration}
      unit.haste = {rate: 1.4, until: run.time + duration}
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'statusRing', color: '#ffb347', radius: 46, start: run.time, duration})
      return true
    }
    case 'ORDER_CHAOS_MADNESS': {
      target.haste = {rate: 1.25, until: run.time + 12}
      transferNativeAttribute(unit, target, 'Dexterity', 'AT_MADNESS')
      run.skillBursts.push({x: target.x, y: target.y, attach: target, kind: 'statusRing', color: '#c77dff', radius: 40, start: run.time, duration: 12})
      return true
    }
    case 'ORDER_PERCENT_HEAL': {
      const amount = target.maxHp * Math.min(.9, (level / 2.5 + 10) / 100)
      target.hp = Math.min(target.maxHp, target.hp + amount)
      cleanse(target)
      run.skillBursts.push({x: target.x, y: target.y, attach: target, kind: 'healSpell', start: run.time, duration: .7})
      return true
    }
    case 'ORDER_CHIYOME_ZAI_HEAL': {
      // Decoded Zai order: radius 8, 1000 ms cadence, 10000 ms lifetime.
      const tick = Math.max(0, formulaValue(growth.damageFormulas.ORDER_CHIYOME_ZAI_HEAL.damage, inputs))
      const radius = chiyomeHealRadius(unit)
      const healing = 1 + (unit.nativeTraits?.AT_CHIYOME_HEAL ?? 0) / 100
      const origin = {x: unit.x, y: unit.y}
      const burst = {...origin, kind: 'statusRing', color: '#7dffb0', radius, start: run.time, duration: 10}
      run.skillBursts.push(burst)
      const channel = {origin, unit, burst, until: run.time + 10}
      unit.zaiChannel = channel
      run.troopEffects.push({pulses: Array(10).fill(origin), attach: unit, next: 0, at: run.time + .2, interval: 1, radius: 0,
        damage: 0, noDamage: true, label, kind: 'zaiHeal', zaiChannel: channel, onPulse: () => {
          for (const friend of [run.player, ...run.allies]) {
            if (friend.hp <= 0 || friend.downedAt != null || distance(friend, origin) > radius) continue
            friend.hp = Math.min(friend.maxHp, friend.hp + Math.min(friend.maxHp * .08, tick) * healing)
          }
        }})
      return true
    }
    case 'ORDER_REMOVE_MEESIL': {
      const amount = Math.max(0, inputs.Intelligence ?? 0)
      for (const friend of [run.player, ...run.allies]) {
        if (friend.hp <= 0 || friend.downedAt != null || distance(friend, unit) > ability.range) continue
        friend.hp = Math.min(friend.maxHp, friend.hp + Math.min(friend.maxHp * .35, amount))
        cleanse(friend)
        run.skillBursts.push({x: friend.x, y: friend.y, attach: friend, kind: 'healSpell', start: run.time, duration: .7})
      }
      return true
    }
    case 'ORDER_SILENCE':
    case 'ORDER_PEACE': {
      const peace = ability.order === 'ORDER_PEACE'
      const radius = peace ? 160 : 64, duration = peace ? 3 : 4
      for (const enemy of run.enemies) {
        if (enemy.hp <= 0 || distance(enemy, center) > radius) continue
        enemy.silencedUntil = Math.max(enemy.silencedUntil ?? 0, run.time + duration * (enemy.boss ? .5 : 1))
        if (enemy.attack && !enemy.rush) { enemy.attack = null; setAction(enemy, 'idle') }
        run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'statusRing', color: peace ? '#fff2a8' : '#9aa7ff',
          radius: 22, start: run.time, duration: duration * (enemy.boss ? .5 : 1)})
      }
      run.skillBursts.push({...center, kind: 'statusRing', color: peace ? '#fff2a8' : '#9aa7ff', radius, start: run.time, duration: .6})
      return true
    }
    case 'ORDER_FASTEN': {
      // Decoded lua_SPECIAL_FASTEN returns 2000 ms before the target effect.
      unit.fastenPending = {target, at: run.time + 2, range: ability.range}
      return true
    }
    case 'ORDER_DAMAGE_PUBLIC': {
      const members = run.enemies.filter(enemy => enemy.hp > 0 && distance(enemy, center) <= 120)
        .sort((a, b) => distance(a, center) - distance(b, center)).slice(0, 6)
      const link = {members, until: run.time + 8}
      for (const enemy of members) {
        enemy.link = link
        run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'statusRing', color: '#d44', radius: 20, start: run.time, duration: 8})
      }
      damage(target, Math.max(power, normal * 1.5), false, label, 'hit', damageKind)
      return true
    }
    case 'ORDER_TEMPTATION_MEESIL': {
      // 同一時間得一隻：上一隻死咗先可以再魅惑
      charmEnemy(unit, target, 0, label, true)
      return true
    }
    case 'ORDER_SOUL_CHANGE': {
      if (Math.random() < .5 * ((unit.magicApplyRate ?? 70) / 70)) charmEnemy(unit, target, 10, label)
      else run.skillBursts.push({x: target.x, y: target.y, kind: 'statusRing', color: '#777', radius: 26, start: run.time, duration: .5})
      return true
    }
    case 'ORDER_TELEPORT': {
      run.skillBursts.push({x: unit.x, y: unit.y, kind: 'cloneVanish', start: run.time, duration: .48})
      const spots = [[-40, 28], [40, 28], [0, 40], [-46, -10], [46, -10]].map(([dx, dy]) => ({x: run.player.x + dx, y: run.player.y + dy}))
      const spot = spots.find(point => !blocked(activeChapter(), point.x, point.y, 8)) ?? run.player
      unit.x = spot.x
      unit.y = spot.y
      unit.attack = null
      for (const enemy of run.enemies) if (enemy.attack?.target === unit) { enemy.attack = null; setAction(enemy, 'idle') }
      // The decoded order stores its heal expression in the generic damage slot.
      const heal = formulaValue(growth.damageFormulas.ORDER_TELEPORT.damage, inputs)
      unit.hp = Math.min(unit.maxHp, unit.hp + Math.max(0, Math.trunc(heal)))
      requestSkillArt('bontenTeleportOriginal')
      run.skillBursts.push({x: unit.x, y: unit.y, kind: 'bontenTeleport', start: run.time, duration: .58})
      return true
    }
  }
  return false
}

// 解除負面狀態：遊戲入面隊友會受嘅只有被定身同減速
function cleanse(friend) {
  friend.stunnedUntil = 0
  friend.slowedUntil = 0
}

function chiyomeHealRadius(unit) {
  return (8 + (unit.nativeTraits?.AT_CHIYOME_ACTIVE_AREA ?? 0)) * 32
}

function chiyomeChannelActive(channel) {
  const {origin, unit, burst, until} = channel
  if (unit.zaiChannel === channel && run.time < until && unit.hp > 0 && unit.downedAt == null &&
      !unit.returning && distance(unit, origin) < 1) return true
  if (unit.zaiChannel === channel) unit.zaiChannel = null
  burst.duration = Math.min(burst.duration, Math.max(0, run.time - burst.start))
  return false
}

function tickTraitPurification(unit) {
  const interval = unit.nativeTraits?.AT_CHIYOME_PURIFICATION
  if (!interval) return
  unit.nextPurification ??= run.time + interval
  if (run.time < unit.nextPurification) return
  unit.nextPurification = run.time + interval
  const radius = 180 + (unit.nativeTraits?.AT_CHIYOME_ACTIVE_AREA ?? 0) * 32
  for (const friend of [run.player, ...run.allies]) {
    if (friend.hp <= 0 || distance(unit, friend) > radius) continue
    if (!(friend.stunnedUntil > run.time || friend.slowedUntil > run.time)) continue
    cleanse(friend)
    run.skillBursts.push({x: friend.x, y: friend.y, attach: friend, kind: 'healSpell', start: run.time, duration: .7})
  }
}

// ===== 第七批：凶獸、明王路線技能 =====
function castBatchSeven(unit, ability, target, center, power, damageKind) {
  const label = ability.name
  const level = unit.skillInputs?.Level ?? unit.rosterLevel ?? 1
  const normal = Math.max(1, attackPower(unit))
  const pulse = extra => {
    const effect = {next: 0, interval: 0, damage: power, damageKind, label, ...extra}
    run.troopEffects.push(effect)
    return effect
  }
  const freezeChance = (chance, duration) => enemy => {
    if (!enemy.boss && Math.random() < chance) {
      stopEnemy(enemy, duration)
      run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'statusRing', color: '#9fe6ff', radius: 18, start: run.time, duration})
    }
  }
  switch (ability.order) {
    case 'ORDER_MONSTER_TAU': {
      if (unit.battleId==='E40') {
        const side=battleSkillDamage(unit,ability.order,{},'side')
        const core=26,radius=96
        run.skillBursts.push({...center,kind:'tauNativeShock',start:run.time,duration:.863})
        pulse({pulses:[center],at:run.time+.2,radius,airborne:false,damage:power,damageKind:'physical',
          kind:'tauNativeShock',amountFor:enemy=>distance(center,enemy)<=core?power:side})
        return true
      }
      // 牛魔王衝擊波：原作旁邊濺射範圍 3；遊戲設定：傷害 = 普攻 2.2 倍
      run.skillBursts.push({...center, kind: 'tauWave', start: run.time, duration: .7})
      pulse({pulses: [center], at: run.time + .2, radius: 96, damage: normal * 2.2, damageKind: 'physical', kind: 'tauWave'})
      return true
    }
    case 'ORDER_MONSTER_SEOLRYEONG': {
      if (unit.battleId==='E38') {
        run.skillBursts.push({...center,kind:'snowSpiritNativeIce',start:run.time,duration:.87})
        pulse({pulses:[center],at:run.time+.3,radius:96,airborne:false,kind:'snowSpiritNativeIce',
          onHit:freezeChance(.3,1.5)})
        return true
      }
      // 雪姬凍氣波：範圍 3；遊戲設定：30% 凍住普通怪 1.5 秒
      run.skillBursts.push({...center, kind: 'snowstorm', start: run.time, duration: 1.1})
      pulse({pulses: [center], at: run.time + .3, radius: 96, kind: 'seolryeong', onHit: freezeChance(.3, 1.5)})
      return true
    }
    case 'ORDER_MONSTER_DOKJO': {
      if (unit.battleId==='E36') {
        run.skillBursts.push({...center, kind:'dokjoNativePoison', start:run.time, duration:6})
        pulse({pulses:repeatedPulses(center,6,1), at:run.time+.3, interval:1, radius:96,
          airborne:false,kind:'dokjoNativePoison'})
        return true
      }
      // 毒鳥毒霧：原作維持 6 秒、每 1 秒
      run.skillBursts.push({...center, kind: 'dokjoMist', loop: .9, start: run.time, duration: 6})
      pulse({pulses: repeatedPulses(center, 6, 1), at: run.time + .3, interval: 1, radius: 96, kind: 'dokjo'})
      return true
    }
    case 'ORDER_DOCHEOL_DESTRUCTION':
    case 'ORDER_GUNGGI_GUILE': {
      const destruction = ability.order === 'ORDER_DOCHEOL_DESTRUCTION'
      if (destruction) target.boost = {damage: 1.2, until: run.time + 12}
      else target.focus = {power: 1.25, until: run.time + 12}
      transferNativeAttribute(unit, target, destruction ? 'Strength' : 'Intelligence',
        destruction ? 'AT_DESTRUCTION' : 'AT_GUILE')
      run.skillBursts.push({x: target.x, y: target.y, attach: target, kind: 'statusRing',
        color: destruction ? '#ff7a3a' : '#7ad0ff', radius: 40, start: run.time, duration: 12})
      return true
    }
    case 'ORDER_GHOSTLANGE': {
      if (unit.battleId==='D56') {
        // One target field, four volleys, three independently resolved ground spears per volley.
        const amount=battleSkillDamage(unit,'ORDER_GHOSTLANGE')
        const stunPercent=unit.nativeTraits?.AT_IMPACT ?? 0
        for(let wave=0;wave<4;wave++) for(let i=0;i<3;i++) {
          const a=Math.random()*Math.PI*2, reach=Math.random()*56
          const spot={x:center.x+Math.cos(a)*reach,y:center.y+Math.sin(a)*reach*.6}
          // D56 secondary Ghost Spear source interval is 500ms; retain OpenRoad volley count and contact offset.
          const start=run.time+wave*.5
          run.skillBursts.push({...spot,kind:'dochulGhostSpear',start,duration:.5})
          pulse({pulses:[spot],at:start+.45,radius:48,damage:amount,damageKind:'physical',airborne:false,
            kind:'dochulGhostSpear',stunPercent,afterHit:enemy=>run.hits.push({x:enemy.x,y:enemy.y,sprite:'stabImpact',time:.52,duration:.52,scale:.71})})
        }
        return true
      }
      // 鬼槍：一次 3 支槍矛，連續 4 次
      for (let wave = 0; wave < 4; wave++) {
        const spots = Array.from({length: 3}, () => {
          const angle = Math.random() * Math.PI * 2, reach = Math.random() * 56
          return {x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach * .6}
        })
        for (const spot of spots) run.skillBursts.push({...spot, kind: 'longSpear', start: run.time + wave * .35, duration: .5})
        pulse({pulses: spots, at: run.time + .45 + wave * .35, radius: 48, kind: 'ghostLance',
          stunPercent: unit.nativeTraits?.AT_IMPACT})
      }
      return true
    }
    case 'ORDER_FEATHERSRAIN_SKILL': {
      // 天羽時：範圍 4、每 0.5 秒、維持 10 秒
      run.skillBursts.push({...center, kind: unit.battleId==='D57'?'gunggiFeathers':'feathersRain',
        loop: 1.05, start: run.time, duration: 10})
      pulse({pulses: repeatedPulses(center, 10, .5), at: run.time + .3, interval: .5, radius: 128, airborne: 'both', kind: 'feathersRain',
        airborneBonus: unit.nativeTraits?.AT_AIRBULLET})
      return true
    }
    case 'ORDER_FREEZE_RAIN': {
      // 冰羽：範圍 8、維持 1.2 秒、每 0.4 秒、冰結 6%
      for (let i = 0; i < 8; i++) {
        const angle = Math.random() * Math.PI * 2, reach = Math.sqrt(Math.random()) * 200
        run.skillBursts.push({x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach * .6,
          kind:i % 2 ? 'iceFeather' : 'iceFeatherR', start:run.time+Math.random()*.3,
          ...(unit.battleId==='T65'?{nativeIceFeather:iceGunggiRainArt[i%iceGunggiRainArt.length],duration:1.438}:{duration:1})})
      }
      pulse({pulses: repeatedPulses(center, 1.2, .4), at: run.time + .5, interval: .4, radius: 256, kind: 'freezeRain',
        airborne: 'both', airborneBonus: unit.nativeTraits?.AT_AERIAL_SHOT,
        onHit: freezeChance(.06, 2)})
      return true
    }
    case 'ORDER_ICE_SPEAR': {
      if (unit.battleId==='H46') {
        const radius=96
        for(let i=0;i<3;i++) run.skillBursts.push({x:center.x+(i-1)*22,y:center.y+(i%2)*14,kind:'iceSpearFall',start:run.time+i*.25,duration:.9})
        pulse({pulses:repeatedPulses(center,1,.4),at:run.time+.2,interval:.4,radius,damage:power,damageKind:'magic',
          airborne:false,element:'水',kind:'iceSpear'})
        return true
      }
      // 冰之槍：範圍 3、維持 2.2 秒、每 0.4 秒
      for (let i = 0; i < 4; i++) run.skillBursts.push({x: center.x + (i - 1.5) * 22, y: center.y + (i % 2) * 14,
        kind: 'iceSpearFall', start: run.time + i * .3, duration: .9})
      pulse({pulses: repeatedPulses(center, 2.2, .4), at: run.time + .5, interval: .4, radius: 96, kind: 'iceSpear'})
      return true
    }
    case 'ORDER_RECALL_HWASIN': {
      if (unit.battleId==='T64') {
        for (const old of run.summons) if (old.summoner===unit && old.dochulAvatar) old.until=run.time
        const near={x:(unit.x+center.x)/2,y:(unit.y+center.y)/2}
        const boost=1+(unit.nativeTraits?.AT_BERSERKER_IMPACT??0)/100
        // Native summon AP derives from the summoner's DEX ×100; convert to OpenRoad's stat scale.
        const ap=Math.max(1,Math.round((battleAttributes(unit).Dexterity??0)*100/80*boost))
        const beast=callSummon(unit,'merc-T89',near,{dochulAvatar:true,originalBody:'G193',reach:58,
          damage:ap,damageKind:'physical',hp:Math.round(unit.maxHp*1.5*boost),
          spiritVital:Math.round(1000*boost),until:run.time+15,nextVortex:run.time+1,element:'火',mobility:1.3})
        beast.onShotHit=()=>{if(Math.random()<.2)tauntAround(beast,100,3)}
        tauntAround(beast,110,3)
        return true
      }
      // 召喚火神（火焰饕餮）：近身火焰鈎，有機會挑撥
      for (const old of run.summons) if (old.summoner === unit && old.sprite === 'summonFireTaotie') old.until = run.time
      const near = {x: unit.x + (center.x - unit.x) * .5, y: unit.y + (center.y - unit.y) * .5}
      // The summon uses damage and HP directly, so its original Strength bonus scales its attack here.
      const growthFactor = 1 + (unit.nativeTraits?.AT_BERSERKER_IMPACT ?? 0) / 100
      const beast = callSummon(unit, 'summonFireTaotie', near, {reach: 52, damage: Math.round(normal * 1.4 * growthFactor),
        damageKind: 'magic', hp: Math.round(unit.maxHp * 1.5 * growthFactor), until: run.time + 15, attackRate: 1.4, mobility: 1.4, scale: .9})
      beast.onShotHit = () => { if (Math.random() < .2) tauntAround(beast, 100, 3) }
      tauntAround(beast, 110, 3)
      return true
    }
    case 'ORDER_DARKKING_GOD_OF_FIRE_RECALL': {
      for (const old of run.summons) if (old.summoner === unit && old.nativePrimalFire) old.until = run.time
      const factor = 1 + (unit.nativeTraits?.AT_DARKKING_GODFIRE_HP ?? 0) / 100
      const hp = Math.round((unit.maxHp * 2.5 + (battleAttributes(unit).Strength ?? 0) * 5 / 16) * factor)
      const fireBeads = {charge: 0, count: 0, threshold: hp / 8,
        absorption: .3 + (unit.nativeTraits?.AT_DARKKING_GODFIRE_BEAD ?? 0) / 100}
      const god = callSummon(unit,'merc-T89',center,{nativePrimalFire:true,originalBody:'I12',reach:60,damage:Math.round(normal*1.6*factor),
        primalVital:Math.round(1000*factor),primalLevel:unit.rosterLevel??1,damageKind:'physical',hp,fireBeads,element:'火',
        until:run.time+18,nextPrimalRing:run.time+.5,scale:.85,mobility:1})
      tauntAround(god, 160, 4)
      run.skillBursts.push({x: god.x, y: god.y - 40, attach: god, kind: 'tauntShout', start: run.time, duration: .8})
      return true
    }
    case 'ORDER_GS_HANGSAM_HWAMUSIN_RECALL': {
      // 火武神降臨：原作火武神代主人承受 50% 傷害
      if (activeFireGuardian(unit)) {
        if (!unit.nativeTraits?.AT_GS_HANGSAM_HWAMUSIN_RE_RECALL || run.time < unit.guardian.recallAt ||
            blocked(activeChapter(), center.x, center.y, 8)) return true
        const god = unit.guardian
        Object.assign(god, {x: center.x, y: center.y, attack: null, returning: false, patrolGoal: null, recallAt: run.time + 2})
        run.skillBursts.push({...center, kind: 'cloneAppear', start: run.time, duration: .58})
        strengthenFireTaunt(god)
        return true
      }
      for (const old of run.summons) if (old.summoner === unit && old.sprite === 'summonHwamusin') old.until = run.time
      const vitality = 1 + (unit.nativeTraits?.AT_GS_HANGSAM_HWAMUSIN_VIT ?? 0) / 100
      const god = callSummon(unit, 'summonHwamusin', center, {reach: 58, damage: Math.round(normal * 1.8),
        damageKind: 'magic', hp: Math.round((unit.maxHp * 3 + (battleAttributes(unit).Strength ?? 0) * .1) * vitality),
        summonGuard: (unit.nativeTraits?.AT_GS_HANGSAM_HWAMUSIN_DAMAGED_DOWN_UP ?? 0) / 100,
        nextFlame: run.time, recallAt: run.time + 2, until: run.time + 20, scale: .85, mobility: 1.1})
      unit.guardian = god
      god.onShotHit = () => { if (Math.random() < .25) strengthenFireTaunt(god) }
      strengthenFireTaunt(god)
      return true
    }
    case 'ORDER_DARKKING_PROTECT': {
      // 保佑：遊戲設定：8 秒內自己受傷減半，身邊暴雪每秒傷害範圍 3 嘅怪，5% 冰結
      const absorption = (unit.nativeTraits?.AT_DARKKING_PROTECT ?? 0) / 100
      unit.damageTaken = {rate: .5 * (1 - absorption), until: run.time + 8}
      const nativeBase=unit.battleId==='T87'
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'darkkingProtect', loop: 1, start: run.time, duration: 8,
        nativeBaseYacha:nativeBase?'baseYachaShield':null})
      run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'kumkangBlizzard', loop: 2, start: run.time, duration: 8,
        nativeBaseYacha:nativeBase?'baseYachaBlizzard':null})
      pulse({pulses: Array(8).fill(unit), attach: unit, at: run.time + .5, interval: 1, radius: nativeBase ? 3*32 : 110,
        damage: (nativeBase?power:normal*1.2) * (1 + (unit.nativeTraits?.AT_DARKKING_PROTECT_DAMAGE ?? 0) / 100),
        damageKind: 'magic', kind: 'darkProtect', onHit: freezeChance(.05, 1.5)})
      return true
    }
    case 'ORDER_GS_YACHA_TRANSFER': {
      // Official 67992: arrival provokes and cleanses; decoded SkillInfo 9354: 3 tiles, 20% freeze, 1s.
      const radius = 3 * 32
      run.skillBursts.push({x: unit.x, y: unit.y, kind: 'cloneVanish', start: run.time, duration: .48})
      unit.x = center.x; unit.y = center.y + 10
      unit.attack = null
      cleanse(unit)
      tauntAround(unit, radius, 10, false, true)
      run.skillBursts.push({x: unit.x, y: unit.y, kind: 'thunderExplosion', start: run.time, duration: .8})
      pulse({pulses: [{x: unit.x, y: unit.y}], at: run.time + .1, radius, airborne: 'both', kind: 'yachaStep', onHit: freezeChance(.2, 1)})
      return true
    }
  }
  return false
}

function activeFireGuardian(unit) {
  const god = unit.guardian
  return god && god.hp > 0 && god.until > run.time && run.summons.includes(god)
}

function strengthenFireTaunt(god) {
  if (run.time < (god.nextEnhancedTaunt ?? 0)) return
  god.nextEnhancedTaunt = run.time + 5
  tauntAround(god, (25 + (god.summoner.nativeTraits?.AT_GS_HANGSAM_PROVOCATION_RANGE ?? 0)) * 16, 4, true)
}

function absorbFireBeadDamage(god, amount) {
  const beads = god.fireBeads
  const absorbed = amount * beads.absorption
  beads.charge += absorbed
  // Use the original 1:5:10 thresholds, scaled to the summon HP in this build.
  const count = beads.charge >= beads.threshold ? 3 : beads.charge >= beads.threshold / 2 ? 2 : beads.charge >= beads.threshold / 10 ? 1 : 0
  if (count > beads.count) {
    run.skillBursts.push({x: god.x, y: god.y, attach: god, kind: 'statusRing', color: '#ff884b',
      radius: 20 + count * 8, start: run.time, duration: .5})
  }
  beads.count = count
  if (count === 3) {
    const center = {x: god.x, y: god.y}
    const power = god.nativePrimalFire ? (god.damage*20+god.primalVital*10)/32 : battleSkillDamage(god.summoner,'ORDER_GODOFFIRE_ANGER')
    if (god.nativePrimalFire) {
      run.skillBursts.push({...center,kind:'t89BeadMerge',start:run.time,duration:1.796})
      run.skillBursts.push({...center,kind:'t89BeadBlast',start:run.time+.15,duration:.719})
    } else run.skillBursts.push({...center,kind:'flameHit',start:run.time,duration:.55})
    run.troopEffects.push({pulses: [center], next: 0, at: run.time + .15, interval: 0, radius: 224,
      airborne: 'both', label: '火神之怒', damageKind: 'magic', element:'火',damage: power,
      amountFor: enemy => power * (enemy.airHeight ? .5 : 1)})
    beads.charge = 0
    beads.count = 0
  }
  return amount - absorbed
}

function tickHangsamRing(god) {
  if (!god.nativePrimalFire || god.hp<=0 || god.until<=run.time || god.summoner.hp<=0 ||
      god.nextPrimalRing>run.time || !closest(god,run.enemies,128)) return
  god.nextPrimalRing=run.time+.7
  if ((god.primalRingArtUntil??0)<=run.time) {
    run.skillBursts.push({x:god.x,y:god.y,attach:god,kind:'t89FireRing',start:run.time,duration:1.15})
    god.primalRingArtUntil=run.time+1.15
  }
  const power=(god.damage*20+god.primalVital*5+god.primalLevel*10)/32
  run.troopEffects.push({kind:'t89FireRing',attach:god,activeSource:god,pulses:[{x:god.x,y:god.y}],next:0,at:run.time+.12,
    interval:0,radius:128,damage:power,damageKind:'physical',element:'火',airborne:'both',label:'火焰之環'})
}
function tickDochulVortex(avatar) {
  if (!avatar.dochulAvatar || avatar.hp<=0 || avatar.until<=run.time || avatar.nextVortex>run.time ||
      !closest(avatar,run.enemies,96)) return
  avatar.nextVortex=run.time+5
  const at={x:avatar.x,y:avatar.y}
  const burst={...at,kind:'dochulAvatarVortex',attach:avatar,start:run.time,duration:2.156}
  run.skillBursts.push(burst)
  run.troopEffects.push({kind:'dochulAvatarVortex',pulses:[at],next:0,at:run.time+.5,interval:0,radius:96,
    damage:(avatar.damage*20+avatar.spiritVital*5)/32,damageKind:'physical',element:'火',airborne:'both',label:'火旋風'})
}
function tickFireWolf(god) {
  if (god.nextFlame == null || god.nextFlame > run.time) return
  // Original SkillInfo ORDER_GS_HANGSAM_HWAMUSIN_FLAME_WAVE: 2 (both), 1 (stacked air targets).
  const target = closest(god, run.enemies, 320)
  if (!target) return
  const center = {x: target.x, y: target.y}
  const traits = god.summoner.nativeTraits
  const power = battleSkillDamage(god.summoner, 'ORDER_GS_HANGSAM_HWAMUSIN_FLAME_WAVE') *
    (1 + (traits?.AT_GS_HANGSAM_HWAMUSIN_DAMAGE_UP ?? 0) / 100)
  const rate = (traits?.AT_GS_HANGSAM_FLAME_WAVE_ADD_DAMAGE ?? 0) / 100
  god.nextFlame = run.time + 1
  run.skillBursts.push({...center, kind: 'flameHit', start: run.time, duration: .55})
  run.troopEffects.push({pulses: repeatedPulses(center, 1, .4), next: 0, at: run.time, interval: .4, radius: 160,
    label: '炎狼', damageKind: 'magic', damage: power, airborne: 'both', afterHit: rate ? enemy => {
      const previous = enemy.emberExposure?.until > run.time ? enemy.emberExposure.stacks : 0
      enemy.emberExposure = {rate, stacks: Math.min(Math.max(1, traits.AT_GS_HANGSAM_ADD_DAMAGE_OVERLAP), previous + 1),
        until: run.time + 5}
    } : null})
}

// 明王被動：噩夢（普攻令怪受傷 +10%）、天結、破壞
function myeongwangHit(unit, enemy) {
  enemy.vulnerable = Math.max(enemy.vulnerableUntil > run.time ? enemy.vulnerable : 0, .1)
  enemy.vulnerableUntil = run.time + 3
  if (unit.weaponBuff && Math.random() < .2) {
    unit.boost = {damage: 1.2, until: run.time + 4}
  }
  if (unit.destroyBlast && Math.random() < .2) {
    run.skillBursts.push({x: enemy.x, y: enemy.y, kind: 'flameHit', start: run.time, duration: .5})
    for (const other of run.enemies) {
      if (other.hp > 0 && !other.airHeight && distance(other, enemy) <= 64) damage(other, attackPower(unit) * .8, false, '破壞', 'hit', 'magic')
    }
  }
}

// 暴流鐵壁：宣武功臣受傷時喺附近敵人頭上掉火球
function ironwallCounter(unit) {
  const wall = unit.ironwall
  if (!wall || run.time >= wall.until || run.time < wall.nextMeteor || unit.hp <= 0) return
  const foe = closest(unit, run.enemies, 200, enemy => !enemy.airHeight)
  if (!foe) return
  wall.nextMeteor = run.time + 1
  const spot = {x: foe.x, y: foe.y}
  run.skillBursts.push({...spot, kind: 'seonmuMeteor', start: run.time, duration: .45})
  run.skillBursts.push({...spot, kind: 'seonmuBlast', start: run.time + .3, duration: .9})
  run.troopEffects.push({pulses: [spot], next: 0, at: run.time + .3, interval: 0, radius: 72, damage: wall.damage,
    damageKind: wall.damageKind, label: wall.label, kind: 'seonmuMeteor'})
}

function tickMyeongwangShares() {
  if (run.time < (run.nextMyeongwangShare ?? 0)) return
  run.nextMyeongwangShare = run.time + .25
  for (const ally of run.allies) ally.passiveAttributes = null
  for (const king of run.allies) {
    const baseFire = king.battleId === 'T89', baseWater = king.battleId === 'T87', baseThunder = king.battleId === 'T86'
    const baseWind = king.battleId === 'T88', awakeWind = king.battleId==='V27'
    const awakenedThunder = king.battleId === 'V29'
    if (king.hp <= 0 || (!awakenedThunder && !king.destroyBlast && !king.mystery && !baseFire && !baseWater && !baseThunder && !baseWind && !awakeWind)) continue
    const fire = king.destroyBlast || baseFire
    const stat = (baseWind || awakeWind) ? 'Vital' : baseThunder || awakenedThunder ? 'Dexterity' : fire ? 'Strength' : 'Intelligence'
    const devaForms = awakeWind ? ['T52','V07'] : baseWind ? ['T49','T50','T51','T52','V06','V07','V08','V09'] : awakenedThunder ? ['T51','V09'] : baseFire || baseWater || baseThunder ? [] : fire ? ['T49', 'V06'] : ['T50', 'V08']
    const effect = awakeWind ? 'AT_GS_DAEWHUI_PATIENCE' : baseWind ? 'AT_DARKKING_PATIENCE' : awakenedThunder ? 'AT_GS_GUNDARI_HASTE' : baseThunder ? 'AT_DARKKING_HASTE' : baseFire ? 'AT_DARKKING_DESTROY' : baseWater ? 'AT_DARKKING_MYSTERY' :
      fire ? 'AT_GS_HANGSAM_DESTROY' : 'AT_GS_YACHA_MYSTERY'
    const rank = king.nativeTraits?.[effect] ?? 0
    const points = Math.floor((king.skillInputs?.[stat] ?? 0) * ((awakeWind ? 0 : baseWater || baseWind ? 5 : 10) + rank) / 100)
    if (!points) continue
    let target = null, best = -Infinity
    for (const ally of run.allies) {
      if (ally === king || ally.hp <= 0 || !ally.skillInputs) continue
      const preferred = devaForms.includes(ally.battleId)
      const score = ally.skillInputs[stat] ?? 0
      if (!target || (preferred && !devaForms.includes(target.battleId)) ||
          (preferred === devaForms.includes(target.battleId) && score > best)) {
        target = ally
        best = score
      }
    }
    if (!target) continue
    const attributes = target.passiveAttributes ??= {}
    attributes[stat] = Math.max(attributes[stat] ?? 0, points)
    if (baseWater) attributes.MysteryRecovery = Math.max(attributes.MysteryRecovery ?? 0, rank / 5)
  }
  for (const ally of run.allies) {
    const hp = Math.round((ally.passiveAttributes?.Vital ?? 0)*4)
    const delta = hp - (ally.patienceHp ?? 0)
    if (!delta) continue
    ally.patienceHp = hp
    ally.maxHp += delta
    if (ally.hp > 0) ally.hp = Math.max(1,Math.min(ally.maxHp,ally.hp+delta))
  }
}

function applyJigukBurn(enemy, power, shred) {
  const seconds = 7
  let burn = enemy.jigukBurn
  if (!burn || burn.next || burn.until <= run.time) {
    burn = {kind:'jigukBurn',attach:enemy,pulses:[null],next:0,at:run.time+1,until:run.time+seconds,damage:power,shred,visualStart:run.time}
    enemy.jigukBurn = burn
    run.troopEffects.push(burn)
  } else {
    burn.damage = Math.max(burn.damage, power)
    burn.shred = Math.max(burn.shred, shred)
    burn.until = run.time + seconds
  }
  applyResistanceShred(enemy,'magic','jigukBurn',burn.shred,seconds)
}

function applyAwakenedJigukBurn(enemy,power,stats,cast) {
  if (enemy.hp <= 0 || enemy.airHeight) return
  let burn=enemy.awakenedJigukBurn
  const duration=5+(stats.AT_GS_JIGUK_BURN_ITER_DURATION??0)
  if (!burn || burn.next || burn.until<=run.time) {
    burn={kind:'awakenedJigukBurn',attach:enemy,pulses:[null],next:0,stacks:0,at:run.time+1,
      visualStart:run.time,damage:power,shred:0,stepBonus:0,casts:new WeakSet()}
    enemy.awakenedJigukBurn=burn
    run.troopEffects.push(burn)
  }
  burn.casts.add(cast)
  burn.stacks=Math.min(10,burn.stacks+Math.max(1,stats.AT_GS_JIGUK_BURN_ITER_UP??0))
  burn.until=run.time+duration
  burn.damage=Math.max(burn.damage,power)
  burn.stepBonus=Math.max(burn.stepBonus,.1*(1+(stats.AT_GS_JIGUK_BURN_ITER_DAMAGE??0)/100))
  burn.shred=Math.max(burn.shred,stats.AT_GS_JIGUK_BURN_MAGICRESIST??0)
  applyResistanceShred(enemy,'magic','jigukBurn',burn.shred,duration)
}

function tickTroopEffects() {
  for (const effect of run.troopEffects) {
    if (effect.next >= effect.pulses.length) continue
    if (effect.zaiChannel && !chiyomeChannelActive(effect.zaiChannel)) { effect.next = effect.pulses.length; continue }
    if (effect.activeSource && (effect.activeSource.until <= run.time || effect.activeSource.summoner?.hp <= 0)) { effect.next = effect.pulses.length; continue }
    if (effect.kind === 'jigukBurn' || effect.kind === 'awakenedJigukBurn') {
      const enemy = effect.attach, awake=effect.kind==='awakenedJigukBurn'
      if (enemy.hp <= 0 || enemy.airHeight || enemy[effect.kind] !== effect || effect.at > effect.until + 1e-6) {
        effect.next = 1
        continue
      }
      if (run.time < effect.at) continue
      damage(enemy,effect.damage*(awake ? 1+(effect.stacks-1)*effect.stepBonus : 1),false,awake ? '焰火無極陣・灼傷' : '炎龍殺陣・灼傷','hit','magic','火')
      effect.at += 1
      continue
    }
    if (run.time < effect.at) continue
    if (effect.retarget && effect.attach.hp <= 0) {
      // 龍之憤怒：目標死咗就轉追附近體力最高嘅敵人
      const next = strongestEnemy(effect.attach, 320, enemy =>
        effect.airborne === 'both' || Boolean(enemy.airHeight) === (effect.airborne === true))
      if (next) {
        effect.attach = next
        if (effect.burst) {
          effect.burst.attach = next
          effect.burst.lift = next.airHeight ?? 0
        }
      }
    }
    if (effect.attach && effect.attach.hp <= 0) { effect.next = effect.pulses.length; continue }
    let center = effect.attach ? {x: effect.attach.x, y: effect.attach.y} : effect.pulses[effect.next]
    if (effect.onPulse) {
      // 第五批：每下自己揀落點（例如隕石、炮車子彈），冇目標就跳過呢下
      const picked = effect.onPulse(effect, center)
      if (picked === false) { effect.next += 1; effect.at += effect.interval; continue }
      if (picked) center = picked
    }
    if (effect.kind === 'dragonDance') {
      for (const index of dragonFrames(effect.at - effect.start)) {
        const [x, y] = dragonHeadOffsets[index]
        const head = {x: center.x + x * 1.28, y: center.y + y * 1.28}
        for (const enemy of run.enemies) {
          if (enemy.hp > 0 && !enemy.airHeight && distance(enemy, head) <= 42) damage(enemy, effect.damage, false, effect.label, 'hit', effect.damageKind, effect.element)
        }
      }
    }
    if (effect.kind === 'volcano' && effect.next < 3) {
      for (let i = 0; i < 5; i++) {
        const angle = (i + effect.next * .57) * Math.PI * 2 / 5
        const length = 107 + i * 12
        launchArc('volcanoRock', center, {x: center.x + Math.cos(angle) * length,
          y: center.y + Math.sin(angle) * length}, effect.projectileDamage, effect.label, growth.skillDamageKinds.VOLCANO_PROJECTILE, i * .065)
      }
    }
    if (effect.kind === 'susanStrike') {
      run.skillBursts.push({...center, kind: 'susanStrike', start: run.time, duration: 1.006})
      run.skillBursts.push({...center, kind: 'susanGround', start: run.time, duration: .65})
      lightningGrid(center, 3, .12)  // 每條主雷配一個 3×3 地面雷
    }
    if (effect.kind === 'fireSpear') {
      run.skillBursts.push({...center, kind: 'fireSpearImpact', start: run.time, duration: .79})
    }
    if (effect.kind === 'nova') {
      if (effect.next) run.skillBursts.push({...center, kind: 'lightningStrike', start: run.time, duration: .65})
      for (let i = 0; i < effect.rays; i++) {
        const angle = (i + effect.next / 3) * Math.PI * 2 / effect.rays
        run.shots.push({sprite: 'novaBolt', ...center, angle, damage: effect.damage,
          label: effect.label, damageKind: effect.damageKind, element: effect.element, life: Infinity, born: run.time})
      }
      effect.next++
      effect.at += effect.interval
      continue
    }
    if (effect.kind === 'cannon') run.skillBursts.push({...center, radius: effect.radius, kind: effect.kind,
      start: run.time, duration: .34})
    if (effect.kind === 'thunder') run.skillBursts.push({...center, radius: effect.radius, kind: 'thunder',
      start: run.time, duration: .934})
    if (effect.kind === 'needleRain') {
      // Player SetImageData binds native groups 1-5; InfoSmoke starts 0/11/22/33/44, 11 frames at 790 ms.
      run.skillBursts.push({...center, kind: 'needleRain', start: run.time, duration: .79,
        variant: center.variant ?? 0})
    }
    if (effect.kind === 'stoneFall') {
      // Player StoneMagic1/2 each use the original 31-frame 4.456 s VFX. Impact/stun remain OpenRoad combat tuning.
      run.skillBursts.push({...center, kind: 'stoneDust', start: run.time, duration: effect.impactVfxDuration ?? 1.5})
    }
    if (effect.kind === 'snakeTrap') {
      const angle = Math.random() * Math.PI * 2, r = Math.random() * effect.scatter
      run.skillBursts.push({x: center.x + Math.cos(angle) * r, y: center.y + Math.sin(angle) * r * .7,
        kind: 'redBolt', start: run.time, duration: .6})
    }
    // 鳳凰火雨落地後留低地面火
    if (effect.kind === 'fireRain') leaveGroundFire(center, effect.damage * .12, effect.label, effect.damageKind, effect.element)
    if (effect.kind === 'shukraShell') run.skillBursts.push({...center, kind: 'fireAttack', start: run.time, duration: .9})
    if (effect.kind === 'taegeuk') run.skillBursts.push({...center, kind: 'taegeukBurst', start: run.time, duration: .5})
    if (effect.kind === 'throwSword' && effect.next % 3 === 0) run.skillBursts.push({...center, kind: 'throwSwordRing', start: run.time, duration: .5})
    if (effect.kind === 'buckshot') {
      for (let i = 0; i < 3; i++) {
        const angle = Math.random() * Math.PI * 2, reach = Math.random() * 70
        run.skillBursts.push({x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * reach * .7,
          kind: 'buckshotHit', start: run.time + i * .06, duration: .42})
      }
    }
    const pulseRadius = effect.radii ? effect.radii[effect.next] : effect.radius
    for (const enemy of run.enemies) {
      if(effect.exclusiveTarget && effect.exclusiveTarget!==enemy) continue
      if(effect.ray){
        const {from,dx,dy,length,halfWidth}=effect.ray, ex=enemy.x-from.x, ey=enemy.y-from.y
        const along=ex*dx+ey*dy
        if(along<0||along>length||Math.abs(ex*dy-ey*dx)>halfWidth) continue
      }
      if (enemy.hp <= 0 || pulseRadius === undefined || effect.hit?.has(enemy) ||
        (effect.airborne !== 'both' && Boolean(enemy.airHeight) !== (effect.airborne === true || effect.kind === 'airBullet')) ||
        distance(enemy, center) > pulseRadius ||
        ((effect.kind==='nahanFirewall'||effect.kind==='damunFrostShock') && (Math.abs(enemy.x-center.x)>effect.halfWidth ||
          Math.abs(enemy.y-center.y)>effect.halfDepth))) continue
      effect.hit?.add(enemy)
      effect.onHit?.(enemy)
      if (effect.vulnerable) {
        enemy.vulnerable = Math.max(enemy.vulnerableUntil > run.time ? enemy.vulnerable : 0, effect.vulnerable)
        enemy.vulnerableUntil = Math.max(enemy.vulnerableUntil ?? 0, run.time + effect.vulnerableFor)
      }
      if (effect.noDamage) {
        if (effect.slowPercent) { enemy.slowFactor = 1 - effect.slowPercent / 100; enemy.slowedUntil = effect.expires }
        continue
      }
      if (effect.kind === 'bind' && !enemy.boss) {
        stopEnemy(enemy, 2.5)
        run.skillBursts.push({x: enemy.x, y: enemy.y, attach: enemy, kind: 'bindSeal',
          start: run.time, duration: 2.5})
      }
      if (effect.kind === 'susanStrike' && !enemy.boss) stopEnemy(enemy, .8)
      if (effect.kind === 'stoneFall') stopEnemy(enemy, enemy.boss ? 2 : 8)
      if (effect.kind === 'bagua' && !enemy.boss) stopEnemy(enemy, .6)
      if (effect.kind === 'lightningStrike' && distance(enemy, center) > 12) run.skillBursts.push({x: enemy.x, y: enemy.y,
        kind: 'lightningSpark', start: run.time + Math.random() * .08, duration: .6, variant: Math.floor(Math.random() * 3)})
      if (effect.kind === 'thunder' && !enemy.boss && !effect.stunned.has(enemy)) {
        effect.stunned.add(enemy)
        if (Math.random() < thunderArrow.stunPercent / 100) {
          stopEnemy(enemy, 3)
        }
      }
      if (effect.kind === 'sihoLightning' || effect.kind === 'sihoArrowRain') {
        run.skillBursts.push({x: enemy.x, y: enemy.y - enemy.airHeight,
          kind: effect.kind === 'sihoLightning' ? 'sihoLightningImpact' : 'sihoArrowHit',
          start: run.time, duration: effect.kind === 'sihoLightning' ? .863 : .575})
      }
      if (!enemy.boss && effect.freezePercent && Math.random() * 100 < effect.freezePercent) {
        stopEnemy(enemy, effect.freezeDuration ?? .7)
      }
      if (!enemy.boss && effect.stunPercent && Math.random() * 100 < effect.stunPercent) stopEnemy(enemy, effect.stunDuration ?? .7)
      if (effect.slowPercent) {
        enemy.slowFactor = 1 - effect.slowPercent / 100
        enemy.slowedUntil = effect.expires
      }
      if (effect.manaDrain) {
        const mana = enemy.mana ?? growth.monsterMana[enemy.monsterCode] ?? 0
        enemy.mana = Math.max(0, mana - effect.manaDrain)
      }
      const amount = effect.amountFor ? effect.amountFor(enemy) : effect.next > 0 ? effect.secondary ?? effect.damage : effect.damage
      const critical = effect.criticalFor ? effect.criticalFor(enemy) : effect.tripleChance > 0 && Math.random() * 100 < effect.tripleChance ? 3 : false
      const core = effect.coreRadius && distance(enemy, center) <= effect.coreRadius ? 2 : 1
      const airborneFactor = enemy.airHeight ? 1 + (effect.airborneBonus ?? 0) / 100 : 1
      const hpBefore=effect.drainTo ? enemy.hp : 0
      const practiceBefore=hpBefore && enemy.practiceDummy ? run.practice?.damage : null
      damage(enemy, amount * core * airborneFactor * earthDomainDamage(effect.earthDomainSource,enemy), critical, effect.label, 'hit', effect.damageKind, effect.element, false, effect.fixedDamage ?? 0)
      if (hpBefore && effect.drainTo.hp > 0) {
        const source=effect.drainTo
        const dealt=practiceBefore == null ? hpBefore-Math.max(0,enemy.hp) : run.practice.damage-practiceBefore
        source.hp=Math.min(source.maxHp,source.hp+Math.round(Math.max(0,dealt)*effect.drainRate))
      }
      if (enemy.hp > 0) effect.afterHit?.(enemy)
      if (enemy.hp > 0 && effect.magicShred) {
        applyResistanceShred(enemy, 'magic', effect.shredGroup ?? effect.kind, effect.magicShred, 10)
      }
      if (enemy.hp > 0 && effect.criticalMark) {
        enemy.criticalMark = {chance: effect.criticalMark, until: run.time + 10}
      }
    }
    effect.next += 1
    effect.at += effect.interval
  }
  run.troopEffects = run.troopEffects.filter(effect => effect.next < effect.pulses.length)
}

function stopEnemy(enemy, duration) {
  enemy.stunnedUntil = Math.max(enemy.stunnedUntil ?? 0, run.time + duration)
  enemy.attack = null
  setAction(enemy, 'idle')
}

function flyNovaBolt(shot, step) {
  const dx = Math.cos(shot.angle), dy = Math.sin(shot.angle)
  let impact = null
  let travel = step
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || enemy.airHeight) continue
    const x = enemy.x - shot.x, y = enemy.y - shot.y
    const along = x * dx + y * dy
    const across = x * dy - y * dx
    const radius = enemy.boss ? 48 : 22
    if (Math.abs(across) > radius) continue
    const reach = Math.sqrt(radius ** 2 - across ** 2)
    if (along + reach < 0 || along - reach > travel) continue
    travel = Math.max(0, along - reach)
    impact = enemy
  }
  shot.x += dx * travel
  shot.y += dy * travel
  if (impact) {
    damage(impact, shot.damage * earthDomainDamage(shot.earthDomainSource,impact), false, shot.label, 'hit', shot.damageKind, shot.element)
    run.skillBursts.push({x: shot.x, y: shot.y, kind: 'novaHit', start: run.time, duration: .28})
  }
  if (impact || Math.abs(shot.x) > bounds.x + 40 || Math.abs(shot.y) > bounds.y + 40) shot.life = 0
}

function flySkillLine(shot, step) {
  const line = shot.line
  const distanceToMove = Math.min(step, line.distance)
  const dx = Math.cos(shot.angle), dy = Math.sin(shot.angle)
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || enemy.airHeight || line.hit.has(enemy)) continue
    const x = enemy.x - shot.x, y = enemy.y - shot.y
    const along = clamp(x * dx + y * dy, 0, distanceToMove)
    if (Math.hypot(x - dx * along, y - dy * along) > line.radius) continue
    line.hit.add(enemy)
    damage(enemy, shot.damage * earthDomainDamage(shot.earthDomainSource,enemy), false, shot.label, 'hit', shot.damageKind, shot.element)
  }
  shot.x += dx * distanceToMove
  shot.y += dy * distanceToMove
  line.distance -= distanceToMove
  // 火龍、火鳥飛過嘅路會燒起地面火
  line.burnGap = (line.burnGap ?? 0) - distanceToMove
  if (line.burnGap <= 0) {
    line.burnGap = 44
    leaveGroundFire({x: shot.x, y: shot.y}, shot.damage * .12, shot.label, shot.damageKind, shot.element)
  }
  if (line.distance <= 0) shot.life = 0
}

// 地面火：維持 3 秒，每 0.5 秒燒附近地面敵人（遊戲設定：每下 = 技能傷害 12%）
const groundBursts = new Set(['groundFire','chaosAwakenedThorn', 'baguaGround', 'snakeTrap', 'gujimoFire',
  'sandStorm', 'yeopoZone', 'yeopoFloor', 'ironwallBottom', 'shogunSpread', 'snakeStoneDebuff', 'madnessDebuff', 'divineTrapFire', 'sultanaOriginalFloor'])

function leaveGroundFire(point, amount, label, damageKind, element) {
  // 減 lag：同一時間最多 30 團地面火，太近嘅唔再加
  const fires = run.skillBursts.filter(burst => burst.kind === 'groundFire' && run.time < burst.start + burst.duration)
  if (fires.length >= 30 || fires.some(fire => Math.abs(fire.x - point.x) < 20 && Math.abs(fire.y - point.y) < 14)) return
  run.skillBursts.push({...point, kind: 'groundFire', lag: Math.random() * 1.2, start: run.time, duration: 3})
  run.troopEffects.push({kind: 'groundFire', pulses: repeatedPulses(point, 3, .5), next: 0, at: run.time + .5,
    interval: .5, radius: 34, damage: amount, damageKind, element, label: label + '・灼燒'})
}

function flyArc(shot) {
  const {origin, target, start, travel, height} = shot.arc
  if (run.time < start) return
  const progress = clamp((run.time - start) / travel, 0, 1)
  shot.x = origin.x + (target.x - origin.x) * progress
  shot.y = origin.y + (target.y - origin.y) * progress - 4 * height * progress * (1 - progress)
  if (progress < 1) return
  if (shot.visualOnly) { shot.life = 0; return }
  const shell = shot.sprite === 'quakeShell'
  const radius = shell ? 47 : 39
  run.skillBursts.push({...target, kind: shell ? 'cannon' : 'volcanoHit', radius, start: run.time, duration: .575})
  for (const enemy of run.enemies) {
    if (enemy.hp > 0 && !enemy.airHeight && distance(enemy, target) <= radius) damage(enemy, shot.damage * earthDomainDamage(shot.earthDomainSource,enemy), false, shot.label, 'hit', shot.damageKind, shot.element)
  }
  shot.life = 0
}

// 原作陷阱：地面、網縛 1 秒、火場 6 秒；試玩版用自動施放同現有傷害比例。
function tickHunterTrap(unit) {
  if (!unit.hunter || unit.hp <= 0 || run.time < unit.hunterTrapReadyAt) return false
  const target = closest(unit, run.enemies, unit.divineArcher ? 265 : 235, foe => !foe.airHeight)
  if (!target) return false
  const point = {x: target.x, y: target.y}
  const caught = new Set()
  const divine = unit.divineArcher
  const buffs = divine ? unit.archerTraits : null
  const duration = 6 + (buffs?.time ?? 0)
  unit.hunterTrapReadyAt = run.time + (divine ? 8 : 10) * (unit.heroSkillCooldown ?? 1)
  run.skillBursts.push({...point, kind: divine ? 'divineTrapNet' : 'bindSeal', start: run.time, duration: 1})
  run.skillBursts.push({...point, kind: divine ? 'divineTrapFire' : 'groundFire', lag: 0, start: run.time, duration})
  run.troopEffects.push({kind: 'hunterTrap', pulses: Array.from({length: duration}, () => point), next: 0,
    at: run.time + .25, interval: 1, radius: divine ? 140 : 120, damage: attackPower(unit) * (divine ? .8 * (1 + (buffs?.damage ?? 0) / 100) : .52), damageKind: 'magic',
    element: divine ? '火' : '', airborne: false, label: divine ? '設伏' : '設置陷阱', onHit: foe => {
      if (!caught.has(foe)) {
        caught.add(foe)
        if (!foe.boss) stopEnemy(foe, 1)
        else if (divine && !foe.rush && !foe.sweep && Math.random() < (.05 + (buffs?.impact ?? 0) / 100)) {
          stopEnemy(foe, 1 + (buffs?.stun ?? 0))
        }
      }
    }, afterHit: divine ? foe => { if (!(foe.invulnerableUntil > run.time)) foe.divineTrapUntil = run.time + 1.05 } : undefined})
  return true
}

// 原作 TRIPLEARROW 三連箭；萬里商途保留三支、可對空，冷卻同傷害用本作平衡。
const hunterArrowTrails = ['#9bedce', '#9dd9ff', '#ffb46e']
function launchHunterVolley(unit, target, x, y, angle) {
  if (unit.divineBowEquipped) {
    if (run.time < unit.hunterVolleyReadyAt) return false
    unit.hunterVolleyReadyAt = run.time + 6 * (unit.heroSkillCooldown ?? 1)
    const {explosion, precision} = unit.archerTraits
    for (const [i, [element, color]] of [['火','#ff9858'], ['水','#6fd5ff'], ['雷','#fce587'], ['風','#a6f5bc']].entries()) {
      const spread = (i - 1.5) * 8
      run.shots.push({sprite: 'arrow', x: x - Math.sin(angle) * spread, y: y + Math.cos(angle) * spread,
        angle, target, damage: attackPower(unit) * .56, damageKind: 'magic', element, skillLabel: '連射',
        hunterTrail: color, hunterSpeed: 510 + i * 35, life: .65, trapDamageBonus: explosion,
        onHit: precision ? foe => {
          if (foe.invulnerableUntil > run.time) return
          const points = foe.boss ? precision / 2 : precision
          for (const kind of ['physical','magic']) applyResistanceShred(foe, kind, 'heroResistance', points, 2)
        } : undefined})
    }
    showBattleToast('連射', '神弓之弓')
    return true
  }
  if (!unit.hunterBowEquipped || run.time < unit.hunterVolleyReadyAt) return false
  unit.hunterVolleyReadyAt = run.time + 4 * (unit.heroSkillCooldown ?? 1)
  const power = attackPower(unit) * .48
  for (let i = 0; i < 3; i++) {
    const spread = (i - 1) * 8
    run.shots.push({sprite:'arrow', x:x - Math.sin(angle) * spread, y:y + Math.cos(angle) * spread,
      angle, target, damage:power, hunterTrail:hunterArrowTrails[i], hunterSpeed:510 + i * 35, life:.58})
  }
  showBattleToast('三連箭', '青鹿角弓')
  return true
}

function tickAttack(unit, dt) {
  const swing = unit.attack
  if (!swing) return false
  swing.elapsed += dt
  if (!swing.hit && swing.elapsed >= swing.contact) {
    swing.hit = true
    if (unit.sprite === 'hero') {
      const target = swing.target.hp > 0 ? swing.target : closest(unit, run.enemies, unit.reach)
      if (target) {
        const {pose, index, flip} = heroFrame(unit)
        const atlas = art[pose.parts.rh]
        const [, , , w, h, x, y] = atlas.frames[index]
        const offsetX = (x + w / 2 - atlas.anchor[0]) * (flip ? -1 : 1) * 1.08
        const offsetY = (y + h / 2 - atlas.anchor[1]) * 1.08
        const others = run.enemies.filter(enemy => enemy !== target && enemy.hp > 0 && distance(unit, enemy) < unit.reach)
          .sort((a, b) => distance(unit, a) - distance(unit, b)).slice(0, run.split)
        const volley = launchHunterVolley(unit, target, unit.x + offsetX, unit.y + offsetY, swing.angle)
        for (const enemy of volley ? others : [target, ...others]) {
          run.shots.push({sprite: unit.hunter ? 'arrow' : 'stone', x: unit.x + offsetX, y: unit.y + offsetY,
            angle: swing.angle, target: enemy, damage: attackPower(unit) * (enemy === target ? 1 : .55), element: unit.element, life: .58})
        }
      }
    } else if (swing.skill) {
      const element = attackElement(unit)
      const pulseStart = run.troopEffects.length, shotStart = run.shots.length, summonStart = run.summons.length
      castTroopSkill(unit, swing.target, swing.skill)
      if (element) {
        for (let i = pulseStart; i < run.troopEffects.length; i++) run.troopEffects[i].element ??= element
        for (let i = shotStart; i < run.shots.length; i++) run.shots[i].element ??= element
        for (let i = summonStart; i < run.summons.length; i++) run.summons[i].element ??= element
      }
    } else if (unit.enemy && swing.target.stealthUntil > run.time) {
      // This is an ordinary attack. Keep its recovery, but do not hit a unit now hidden.
    } else if (unit.attackType === 'stab' && !unit.nativeDochulSpearContact) {
      const target = swing.target.hp > 0 && !swing.target.airHeight && distance(unit, swing.target) <= unit.reach + 13
        ? swing.target : closest(unit, run.enemies, unit.reach, enemy => !enemy.airHeight)
      if (target) {
        const origin = {x: unit.x, y: unit.y - 31}
        const dx = target.x - origin.x
        const dy = target.y - 24 - origin.y
        const angle = Math.atan2(dy, dx)
        const offset = Math.min(27, Math.hypot(dx, dy) / 2)
        // 金庾信原作係 ATB11_FLAME_STING（火焰刺擊術：攻擊力×20、魔法、有濺射），其他刺擊兵用刺擊術
        const flame = growth.units[unit.battleId]?.skills.includes('ATTACKATB_FLAME_STING')
        const order = flame ? 'ORDER_FLAME_STING' : 'ORDER_MAGIC8K'
        run.shots.push({sprite: flame ? 'flameSting' : 'stabFlight', x: origin.x + Math.cos(angle) * offset,
          y: origin.y + Math.sin(angle) * offset, target, angle, damage: battleSkillDamage(unit, order),
          damageKind: growth.skillDamageKinds[order], element: attackElement(unit), earthDomainSource:earthDomainSource(unit), life: .65})
      }
    } else if (swing.projectile) {
      // D65 can lose its ground target between windup and the arrow launch.
      if ((!daidunGroundBasic(unit) && !nativeAbyssNightmare(unit)) || canBasicAttack(unit,swing.target)) launchRangedAttack(unit, swing)
    } else if (canBasicAttack(unit, swing.target) && distance(unit, swing.target) <= unit.reach + 13) {
      const before = swing.target.hp
      if(unit.frostTiger) frostTigerHit(unit,swing.target)
      else damage(swing.target, attackPower(unit, true)*earthDomainDamage(earthDomainSource(unit),swing.target), false, '', 'hit', nativeAbyssTiger(unit) ? 'magic' : unit.basicDamageKind ?? unit.damageKind, attackElement(unit))
      // 冰娃娃：反彈近身傷害
      if (unit.enemy && swing.target.reflect && before > swing.target.hp) {
        damage(unit, (before - swing.target.hp) * swing.target.reflect, false, '反射', 'hit', 'magic')
      }
      unit.onShotHit?.(swing.target)
      const extra = run.upgrades.cleave ?? 0
      if (extra && !unit.enemy && !unit.frostTiger && unit.attackType === 'melee') {
        const nearby = run.enemies.filter(enemy => enemy !== swing.target && enemy.hp > 0 && !enemy.airHeight &&
          distance(enemy, swing.target) <= 51)
          .sort((a, b) => distance(a, swing.target) - distance(b, swing.target)).slice(0, extra)
        for (const enemy of nearby) damage(enemy, attackPower(unit) * .5*earthDomainDamage(earthDomainSource(unit),enemy), false, '橫掃', 'hit', unit.basicDamageKind ?? unit.damageKind, attackElement(unit))
      }
    }
  }
  if (swing.elapsed >= swing.duration) {
    unit.attack = null
    unit.cooldown = unit.enemy ? .52 : unit.sprite === 'hero' ? .23 / run.haste : .25 / rateOf(unit)
    // 天賦連擊：機會即刻再出一擊
    if (unit.talentCombo && Math.random() < unit.talentCombo) unit.cooldown *= .15
    setAction(unit, 'idle')
  }
  return true
}

function spawn(chapter, boss = false, formation = null) {
  const center = run.player
  for (let attempts = 0; attempts < 16; attempts++) {
    const angle = formation && attempts < 8 ? formation.heading + (Math.random() - .5) * 1.05 : Math.random() * Math.PI * 2
    const radius = 265 + Math.random() * 125
    const at=formation?.residentAt ?? formation?.questCaptainAt
    const x = at?.[0]??clamp(center.x + Math.cos(angle) * radius, -bounds.x + 12, bounds.x - 12)
    const y = at?.[1]??clamp(center.y + Math.sin(angle) * radius, -bounds.y + 12, bounds.y - 12)
    if (blocked(chapter, x, y, 12) || (!at&&Math.hypot(x - center.x, y - center.y) < 210)) {
      if(at)return false
      continue
    }
    const candidates = chapter.monsters ?? chapter.mobs
    const selected = formation?.code ?? (freeField && run.survival ? weightedFieldMonster(chapter) :
      candidates[run.survival ? run.survival.spawnCursor++ % candidates.length : Math.floor(Math.random() * candidates.length)])
    const sprite = boss ? 'chief' : expeditionMonsters[selected] ?? selected
    loadMercenaryArt(sprite)
    const wave = formation?.wave
    const elite = formation?.elite ?? false
    const hardy = /^E(8\d|9\d|100)$/.test(selected) ? 28 : selected === 'E56' ? 42 : selected === 'D54' ? 62 : selected === 'D63' ? 25 : selected === 'E34' ? 40 : selected === 'E33' ? 30 : sprite === 'boar' ? 9 : 0
    const baseHp = run.coastMission ? 56 + profile.coast.step * 12 : boss ? 215 + stageIndex * 60 : 38 + stageIndex * 11 + hardy
    // 強怪（地圖入面等級高嘅）血同攻擊多少少
    const [lowLevel, highLevel] = freeField ? fieldLevel({monsters: fieldStrengthOrder(chapter)}) : [1, 1]
    const strength = freeField ? 1 + .5 * clamp(((monsterLevels[selected] ?? 1) - lowLevel) / Math.max(1, highLevel - lowLevel), 0, 1) : 1
    const hp = formation?.finalBoss ? formation.finalBoss.hp : Math.round(baseHp * (wave?.health ?? 1) * (elite ? 3 : 1) * strength)
    const trialMonster = {raccoon: 'M25', bandit: 'M06', boar: 'M41', chief: 'M18'}[sprite]
    const finalBoss = formation?.finalBoss
    // D192's original basic is a physical arrow; use the shared gameplay ranged reach, not a claimed native distance.
    const imjinArcher = selected === 'D192' && !boss && !finalBoss && freeField?.map === 170 && !freeField.variant && !freeField.coast
    const nativeFlyerHere=!!freeField&&!freeField.variant&&Object.hasOwn(nativeHuntFlyerMaps,selected)&&nativeHuntFlyerMaps[selected]===freeField.map
    run.enemies.push(makeActor(sprite, x, y, {enemy: true, boss: boss || Boolean(finalBoss), finalBoss: Boolean(finalBoss), elite,
      monsterCode: chapter.monsters ? selected : trialMonster, hp, maxHp: hp,
      scale: finalBoss ? 1.9 : undefined, rushAt: finalBoss ? run.time + 3 : run.time + 1.9,
      damageKind: selected === 'D63' ? 'magic' : 'physical',
      basicDamageKind: huntNativeBasicKind(selected,freeField,!boss&&!finalBoss),
      airHeight: huntMonsterFlies(selected) && (!Object.hasOwn(nativeHuntFlyerMaps,selected)||nativeFlyerHere) ? 52 : 0,
      nativeBasicAir: nativeFlyerHere || (selected === 'M20' && freeField?.map === 1 && !freeField.variant) || (!freeField?.variant && ((selected === 'D54' && freeField?.map === 121) || (selected === 'D62' && freeField?.map === 23))) || (!freeField?.variant && ((selected === 'D192' && freeField?.map === 170) || (selected === 'E96' && freeField?.map === 96))),
      canRush: (boss && !!chapter.wall) || Boolean(finalBoss),
      attackType: imjinArcher ? 'arrow' : ({chief: 'arrow', gunPirate: 'shot'})[sprite],
      damage: finalBoss ? finalBoss.damage : (run.coastMission ? 8 + profile.coast.step * 2 : boss ? 14 : 7 + stageIndex) * (wave?.damage ?? 1) * (elite ? 1.4 : 1) * Math.sqrt(strength),
      reach: boss || selected === 'D54' ? 51 : (imjinArcher || sprite === 'gunPirate' || sprite === 'chief') ? 104 : 34,
      speed: finalBoss ? 78 + stageIndex * 6 : (boss ? 85 : 65 + stageIndex * 9) * (wave?.speed ?? 1) * (elite ? 1.08 : 1)}))
    if (finalBoss) run.finalBoss = run.enemies.at(-1)
    return true
  }
  return false
}

// 地圖怪物按強度出：開頭多數係弱怪，愈打到後面強怪比例愈高；首領原形（最強嗰隻）後半段都會零星出現
function fieldStrengthOrder(chapter) {
  return chapter.strengthOrder ??= [...new Set([...chapter.monsters, ...(chapter.captain ? [chapter.captain.code] : [])])]
    .sort((a, b) => (monsterLevels[a] ?? 1) - (monsterLevels[b] ?? 1))
}

function weightedFieldMonster(chapter) {
  const exclude=run.wokouTrail?'N42':(run.shoreCaptain||shoreCrewPhase())?'N43':null
  const order = exclude?fieldStrengthOrder(chapter).filter(code=>code!==exclude):fieldStrengthOrder(chapter)
  const captain = chapter.captain?.code
  const progress = clamp(run.time / chapter.duration, 0, 1)
  const weights = order.map((code, i) => {
    if (code === captain && !chapter.monsters.includes(code)) return progress < .4 ? 0 : .25 + progress * .6
    const weak = order.length - i, strong = (i + 1) ** 2
    return (1 - progress) * weak + progress * strong
  })
  let roll = Math.random() * weights.reduce((sum, w) => sum + w, 0)
  for (let i = 0; i < order.length; i++) {
    roll -= weights[i]
    if (roll <= 0) return order[i]
  }
  return order.at(-1)
}

// 最後首領：用地圖最強嗰隻怪做原形，放大、長血條、更硬更痛
// 遊戲設定：首領體力 = 隊伍最高每秒輸出 × 5（最高每秒輸出包埋範圍技能打中一大堆怪，實際落到首領身上大約十分之一），大約要打半分鐘
function spawnFinalBoss(chapter, wave, questCaptainAt = null) {
  const order = fieldStrengthOrder(chapter)
  const code = chapter.captain?.code ?? order.at(-1)
  // 隊伍輸出用最近 70 秒入面最高嗰 5 秒嘅平均（小怪唔夠打時實際輸出會被低估）
  const peaks = (run.recentDamage ?? []).map(([, amount]) => amount).sort((a, b) => b - a).slice(0, 5)
  const peak = peaks.length ? peaks.reduce((sum, amount) => sum + amount, 0) / peaks.length : 0
  const floor = (900 + stageIndex * 900) * (wave?.health ?? 1)
  const hp = Math.round(Math.max(floor, peak * 5))
  const damage = (12 + stageIndex * 4) * (wave?.damage ?? 1) * 1.3
  for (let tries = 0; tries < 4 && !run.finalBoss; tries++) {
    spawn(chapter, false, {heading: Math.random() * Math.PI * 2, wave, code, finalBoss: {hp, damage},questCaptainAt})
  }
  if (!run.finalBoss) return
  run.finalBoss.name = growth.expeditionMonsterNames[code] ?? '首領'
  if (chapter.coast && code === 'N43') {
    run.finalBoss.canRush = false
    run.finalBoss.sweepAt = run.time + 1.5
  }
  run.bossSpawned = true
  showBattleToast('首領出現', run.finalBoss.name + ' · 打低佢就過關')
  run.shake = {at: run.time, until: run.time + .6, power: 6}
}

// The hills and lookout staging are this game's existing Map366 battlefield coordinates.
const wokouApproach={x:-214,y:65,r:26}
const wokouLookout={x:-188,y:-4,r:30}
function tickWokouTrail(chapter,wave){
 const route=run.wokouTrail
 if(!route||route.step>=2||!wokouField(freeField)||chapter.captain?.code!=='N42')return
 const next=route.step===0?wokouApproach:wokouLookout
 const gap=distance(run.player,next)
 if(route.step===1&&!route.scouted){
   const [mx,my]=movement()
   if(gap>=35&&gap<=54&&Math.hypot(mx,my)<.08){
     route.watchAt??=run.time
     if(run.time-route.watchAt>=.75){
       route.scouted=true
       showBattleToast('望哨外 · 看清位置','已標出頭目所在。仍須親自走入望哨，才會交戰。')
     }
   }else route.watchAt=null
 }
 if(gap>next.r)return
 if(route.step===0){
   route.step=1
   if(activeHunt()?.id===50010&&!profile.wokouTrailSeen){profile.wokouTrailSeen=true;save()}
   showBattleToast('辨認山徑','可直往望哨；或在外圈站定片刻，先看清頭目所在。即使回營，山徑記錄仍保留。')
   return
 }
 if(distance(run.player,{x:chapter.captain.at[0],y:chapter.captain.at[1]})<38)return
 spawnFinalBoss(chapter,wave,chapter.captain.at)
 if(run.finalBoss?.monsterCode==='N42')route.step=2
}
function wokouTrailHint(){
 const n=run.wokouTrail.step
 if(n===2)return run.finalBoss?.hp>0?'望哨 · 擊退倭寇頭目':'倭寇頭目已敗 · 回軍營向盧恩覆命'
 const q=n===0?wokouApproach:wokouLookout
 const dx=q.x-run.player.x,dy=q.y-run.player.y
 const dir=(Math.abs(dy)>24?(dy<0?'北':'南'):'')+(Math.abs(dx)>24?(dx<0?'西':'東'):'')
 const trail=run.wokouTrail,gap=distance(run.player,q)
 return (n===0?'循西岸山徑':trail.scouted?'已看清頭目所在 · 步入望哨':gap>=35&&gap<=54?'望哨外 · 可停步觀察，或繼續前進':'山徑已確認 · 前往望哨')+(dir?' · 向'+dir:' · 繼續靠近')
}
function drawWokouTrail(){
 if(!run.wokouTrail||run.wokouTrail.step>=2)return
 const q=run.wokouTrail.step===0?wokouApproach:wokouLookout,x=q.x-camera.x,y=q.y-camera.y
 ctx.save();ctx.strokeStyle='#ffe5a0';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,q.r,0,Math.PI*2);ctx.stroke()
 ctx.fillStyle='#ffe5a0';ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText(run.wokouTrail.step===0?'西岸山徑':'望哨',x,y-q.r-7);
 if(run.wokouTrail.step===1){
   if(!run.wokouTrail.scouted){ctx.setLineDash([5,8]);ctx.lineWidth=1.7;ctx.globalAlpha=.6;ctx.beginPath();ctx.arc(x,y,49,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1}
   else if(freeField?.captain?.code==='N42'){const [bx,by]=freeField.captain.at;ctx.strokeStyle='#ffd18f';ctx.beginPath();ctx.arc(bx-camera.x,by-camera.y,14,0,Math.PI*2);ctx.stroke();ctx.fillText('頭目所在',bx-camera.x,by-camera.y-21)}
 }
 ctx.restore()
}
// #50013: captain surveying losses on shore, not an elapsed-time encounter.
// Beach survey post is an OpenRoad waypoint; the original quest verifies the shore/losses, not these coordinates.
const shoreCrewLedger=Object.freeze({x:294,y:-115,r:20})
const captainBeach=Object.freeze({x:273,y:-14,r:66}) // Clear beach beside this battlefield's original integration marker.
function tickShoreCaptain(chapter,wave){
 const task=run.shoreCaptain
 if(!task||task.engaged||!westShoreField(freeField))return
 if(!task.readLedger&&distance(run.player,shoreCrewLedger)<=shoreCrewLedger.r){task.readLedger=true;showBattleToast('岸上清點處','循標線沿沙灘接近船長。')}
 if(distance(run.player,captainBeach)>captainBeach.r)return
 spawnFinalBoss(chapter,wave,[captainBeach.x,captainBeach.y])
 if(run.finalBoss?.monsterCode==='N43')task.engaged=true
}
function shoreCaptainHint(){
 if(run.shoreCaptain.engaged)return run.finalBoss?.hp>0?'岩灘 · 擊退海賊船長':'海賊船長已敗 · 回軍營找盧恩'
 const dx=captainBeach.x-run.player.x,dy=captainBeach.y-run.player.y
 if(run.shoreCaptain.readLedger)return '沿沙灘前往船長清點處 · 相距 '+Math.ceil(Math.max(0,Math.hypot(dx,dy)-captainBeach.r)/32)+' 步'
 const dir=(Math.abs(dy)>42?(dy<0?'北':'南'):'')+(Math.abs(dx)>42?(dx<0?'西':'東'):'')
 return '沿西岸走向岩灘'+(dir?' · 向'+dir:' · 靠近查點戰損的船長')
}
function drawShoreCaptain(){
 if(!run.shoreCaptain||run.shoreCaptain.engaged)return
 const x=captainBeach.x-camera.x,y=captainBeach.y-camera.y
 ctx.save();ctx.strokeStyle='#aef2df';ctx.fillStyle='#aef2df';ctx.lineWidth=3;ctx.beginPath()
 ctx.arc(x,y,captainBeach.r,0,Math.PI*2);ctx.stroke();ctx.font='bold 14px sans-serif';ctx.textAlign='center'
 ctx.fillText('岩灘 · 船長在岸上',x,y-captainBeach.r-6);
 const q=shoreCrewLedger,sx=q.x-camera.x,sy=q.y-camera.y
 if(!run.shoreCaptain.readLedger){ctx.setLineDash([4,6]);ctx.beginPath();ctx.arc(sx,sy,q.r,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillText('岸上清點處 · 可略',sx,sy-q.r-6)}
 else {ctx.setLineDash([3,9]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(x,y);ctx.stroke();ctx.setLineDash([])}
 ctx.restore()
}
function valleyNativeResident() {
  return freeField?.map === 5 && !freeField.variant && !freeField.coast && run && !run.practice
    ? freeField.wildResident : null
}
function tickValleyNativeResident(chapter, wave) {
  const resident = valleyNativeResident()
  if (!resident || run.nativeResidentSpawned || run.player.hp<=0 ||
      (run.player.x-resident.at[0])**2 + (run.player.y-resident.at[1])**2 > resident.trigger**2) return
  if (spawn(chapter,false,{code:resident.code,residentAt:resident.at,wave})) run.nativeResidentSpawned=true
}
function updateSurvivalWaves(chapter) {
  const pressure = run.survival
  const phase = survivalWaves.findLastIndex(wave => run.time >= chapter.duration * wave.at)
  const wave = survivalWaves[phase]
  if (phase !== pressure.wave) {
    pressure.wave = phase
    if (phase > 0) showBattleToast(wave.label, '第 ' + (phase + 1) + ' 波')
  }
  if(run.wokouTrail)tickWokouTrail(chapter,wave)
  else if(run.shoreCaptain)tickShoreCaptain(chapter,wave)
  else if (freeField && !run.finalBoss && !shoreCrewPhase() && run.time >= chapter.duration * .85) spawnFinalBoss(chapter, wave)
  tickValleyNativeResident(chapter, wave)
  if (run.time < run.nextWave) return
  const rotation = Math.random() * Math.PI * 2
  let eliteDue = wave.eliteEvery && run.time >= pressure.nextElite && !run.enemies.some(enemy => enemy.elite)
  // 首領出咗場：小怪少啲，等玩家專心打首領
  const cap = run.finalBoss?.hp > 0 ? Math.round(wave.cap * .6) : wave.cap
  for (let n = 0; n < wave.count + stageIndex && run.enemies.length < cap; n++) {
    const heading = rotation + (n % wave.fronts) * 2 * Math.PI / wave.fronts
    const code=phase===0&&!eliteDue&&run.westRoadChoice&&westRoadChoicePending(activeHunt(),run.westRoadChoice)?run.westRoadChoice:undefined
    const crew=phase===0&&!eliteDue&&run.wokouCrewChoice&&wokouCrewPending(activeHunt(),run.wokouCrewChoice)?run.wokouCrewChoice:undefined
    if (spawn(chapter, false, {heading, elite: Boolean(eliteDue), wave, code:code??crew})) {
      if(crew)run.wokouCrewChoice=null
      if(code)run.westRoadChoice=null
      if(eliteDue){
        pressure.nextElite = run.time + wave.eliteEvery
        eliteDue = false
      }
    }
  }
  if(run.banditCharmPack&&phase===0&&run.time<=15){
    run.banditCharmPack=false
    let dispatched=0
    for(let n=0;n<3&&run.enemies.length<cap;n++)if(spawn(chapter,false,{code:'M07',heading:rotation+Math.PI+(.18*n),wave}))dispatched++
    if(dispatched)showBattleToast('挑釁符 · 山賊接戰','北郊額外一隊')
  }
  run.nextWave = run.time + wave.interval
}

function tickEscort(player, dt) {
  const cart = run.escort
  if (!cart || cart.arrived || cart.hp <= 0) return
  const radius = 83
  let attackers = 0
  for (const enemy of run.enemies) {
    if (enemy.hp > 0 && !enemy.airHeight && !((enemy.stunnedUntil ?? 0) > run.time) &&
        distance(cart, enemy) <= radius && ++attackers >= 4) break
  }
  if (attackers) {
    cart.hp = Math.max(0, cart.hp - attackers * 3 * dt)
    cart.situation = '敵人攔車'
    return
  }
  if (distance(cart, player) > 155) {
    cart.situation = '走近' + cart.label
    return
  }
  cart.situation = '護送前進'
  const [tx,ty] = cart.waypoints[cart.index]
  const step = dt * 65
  const dist = Math.hypot(tx - cart.x, ty - cart.y)
  if (dist <= step) {
    cart.x = tx; cart.y = ty
    cart.index += 1
    if (cart.index === cart.waypoints.length) {
      cart.arrived = true
      cart.situation = cart.arrival
      showBattleToast(cart.arrival, '守住貨物，打低頭目')
    }
  } else {
    cart.x += (tx - cart.x) * step / dist
    cart.y += (ty - cart.y) * step / dist
  }
}

function riftPulseHint() {
  const a=run.riftPulse.active
  if (!a) return '追查蝕界 · 擊敗蝕風猛虎'
  return run.time<a.release ? '蝕風儲力 · 入藍圈／退到外圈以外' : '蝕風擴散 · 避開移動風圈'
}
function riftPulseRadius(task,a) {
  return task.start+(task.end-task.start)*clamp((run.time-a.release)/task.duration,0,1)
}
function tickRiftPulse(chapter) {
  const r=run.riftPulse,task=chapter.riftPulse,boss=run.storyBoss
  if (!r||!boss) return
  if (boss.hp<=0) {r.active=null;return}
  if (!r.active) {
    if (run.time>=r.next && !boss.attack && run.time>=(boss.stunnedUntil??0)) {
      r.active={x:boss.x,y:boss.y,release:run.time+task.windup,hit:false,previous:task.start}
      setAction(boss,'cast')
    }
    return
  }
  const a=r.active
  if (run.time<a.release) return
  const radius=riftPulseRadius(task,a), d=Math.hypot(run.player.x-a.x,run.player.y-a.y)
  if (!a.hit && d>=a.previous-task.halfWidth && d<=radius+task.halfWidth) {
    a.hit=true
    damage(run.player,task.damage,false,'蝕風','hit','magic')
  }
  a.previous=radius
  if (run.time>=a.release+task.duration) {
    r.active=null;r.next=run.time+task.repeat
    setAction(boss,'idle')
  }
}
function riftCoilHint(chapter) {
 const s=run.riftCoil,n=s.sealed.filter(Boolean).length
 if(n===2)return '回流已截斷 · 混沌護罩解除'
 if(s.active)return '紅圈已鎖定 · 離開紅圈 · 導柱 '+n+'/2'
 return '向'+chapter.riftCoil.sites.filter((_,i)=>!s.sealed[i]).map(q=>q.name).join('、')+'引雷 · '+n+'/2'
}
function tickRiftCoil(chapter) {
 const s=run.riftCoil,b=run.storyBoss
 if(!s||!b||b.hp<=0||s.sealed.every(Boolean))return
 const cfg=chapter.riftCoil,p=run.player
 if(!s.active){
  if(run.time>=s.next){
   s.active={x:p.x,y:p.y,release:run.time+cfg.windup};setAction(b,'cast')
   showBattleToast('混沌鎖定紅圈','離開紅圈 · 雷可以封住旁邊導柱')
  }
  return
 }
 if(run.time<s.active.release)return
 const point=s.active
 s.active=null;s.next=run.time+cfg.repeat
 let i=cfg.sites.findIndex((q,n)=>!s.sealed[n]&&distance(point,q)<=cfg.contact)
 if(i>=0){
  s.sealed[i]=true
  showBattleToast(cfg.sites[i].name+'已封',s.sealed.every(Boolean)?'混沌護罩解除':'企近餘下導柱引雷')
 }
 if(distance(p,point)<=cfg.radius)damage(p,cfg.damage,false,'蝕雷','hit','magic')
 setAction(b,'idle')
}
function riftSampleHint(chapter) {
 const s=run.riftSample
 if(s.stage===0)return '去北崖取樣 · 沿路留意紫池'
 if(s.stage===1)return s.exposure>0?'帶住乾淨蝕樣 · 離開紫池':'蝕樣完好 · 帶到南岸封樣'
 if(s.stage===2)return '蝕樣已污染 · 到西台淨化 '+Math.min(99,Math.floor(s.clean/chapter.riftSample.cleanTime*100))+'%'
 return '樣本已封存 · 擊退崩岸檮杌'
}
function tickRiftSample(chapter,dt) {
 const s=run.riftSample
 if(!s||s.stage===3)return
 const {source,kit,bank,pools,radius,threshold,cleanTime}=chapter.riftSample,p=run.player
 const near=site=>distance(p,site)<=radius
 if(s.stage===0){
  if(near(source)){s.stage=1;showBattleToast('已取得蝕樣','行紫池旁邊，可以保持樣本完好')}
  return
 }
 if(s.stage===2){
  s.clean=near(kit)?s.clean+dt:0
  if(s.clean>=cleanTime){s.stage=1;s.clean=0;s.exposure=0;showBattleToast('蝕樣已淨化','帶到南岸封樣')}
  return
 }
 s.exposure=pools.some(q=>distance(p,q)<=q.r)?s.exposure+dt:0
 if(s.exposure>=threshold){
  s.stage=2;s.exposure=0;showBattleToast('蝕樣受污染','到西台停留就可淨化，唔使重新開戰')
 }else if(near(bank)){
  s.stage=3;showBattleToast('南岸已封樣','崩岸檮杌現身')
 }
}
function riftWindPhase(chapter,site) {
  const {cycle,warning,burst}=chapter.riftWind
  const age=run.time+site.offset,phase=age%cycle,direction=Math.floor(age/cycle)%2?-1:1
  return {active:phase>=warning&&phase<warning+burst,warning:phase<warning,direction}
}
function riftWindHint(chapter) {
  const used=run.riftWind.used
  if (used.every(Boolean)) return '兩段風已停 · 擊敗裂口饕餮'
  const remaining=chapter.riftWind.sites.filter((_,i)=>!used[i]).map(s=>s.name).join('、')
  return '鎮風石 '+used.filter(Boolean).length+'/2 · 靠近'+remaining+' · 橫風只推唔扣血'
}
function tickRiftWind(chapter,dt) {
  const wind=run.riftWind
  if (!wind) return
  const p=run.player
  chapter.riftWind.sites.forEach((site,i)=>{
    if (wind.used[i]) return
    if (distance(p,site)<=chapter.riftWind.radius) {
      wind.used[i]=true
      showBattleToast(site.name+'已鎮風',wind.used.every(Boolean)?'裂口饕餮現身':'另一段風仲未停')
      return
    }
    const phase=riftWindPhase(chapter,site)
    if(phase.active&&p.y>=site.low&&p.y<=site.high)
      shift(p,chapter.riftWind.force*phase.direction*dt,0,chapter,false)
  })
}
function riftEchoPoints(chapter) {
  const task=chapter.riftEcho,r=run.riftEcho,row=task.rows[r.found]
  if (!row) return []
  const age=Math.max(0,run.time-r.roundAt)
  return task.lanes.map((x,i)=>({x:x+Math.sin(age*task.speed+i*2.1)*task.amplitude,y:row.y,real:i===row.real}))
}
function riftEchoHint(chapter) {
  const {found,held}=run.riftEcho
  if (found>=chapter.riftEcho.rows.length) return '真印齊全 · 擊敗守印猛虎'
  const direction=found===0?'南院':'北院'
  return '真印 '+found+'/'+chapter.riftEcho.rows.length+' · '+direction+'跟住菱形影 '+Math.floor(Math.min(1,held/chapter.riftEcho.hold)*100)+'%'
}
function tickRiftEcho(chapter,dt) {
  const r=run.riftEcho
  if (!r || r.found>=chapter.riftEcho.rows.length) return
  const real=riftEchoPoints(chapter).find(p=>p.real)
  if (distance(run.player,real)>chapter.riftEcho.radius) {r.held=0;return}
  r.held+=dt
  if (r.held+1e-9<chapter.riftEcho.hold) return
  r.found++
  r.held=0;r.roundAt=run.time
  showBattleToast('已認出真印',r.found===chapter.riftEcho.rows.length?'守印猛虎現身':'追去北院，跟住下一道菱印')
}
function riftBeamHint() {
  const b=run.riftBeam
  if (b.active) return '蝕流已鎖方向 · 側閃或走到斷碑後'
  if (b.recoverUntil>run.time) return '斷碑截流 · 趁猛虎硬直進攻'
  const left=activeChapter().riftBeam.pillars.length-b.used.size
  return left ? '擊敗蝕流猛虎 · 尚有 '+left+' 塊斷碑可截流' : '斷碑已碎 · 側閃蝕流再進攻'
}
function riftBeamAxis(a,x,y) {
  const dx=x-a.x,dy=y-a.y
  return {along:dx*a.dx+dy*a.dy,side:Math.abs(dx*a.dy-dy*a.dx)}
}
function riftBeamStop(task,b,a) {
  let stop={distance:task.length,index:-1}
  task.pillars.forEach(([x,y],i)=>{
    if (b.used.has(i)) return
    const {along,side}=riftBeamAxis(a,x,y)
    if (along>task.pillarRadius && side<=task.pillarRadius && along<stop.distance) stop={distance:along,index:i}
  })
  return stop
}
function tickRiftBeam(chapter) {
  const b=run.riftBeam,task=chapter.riftBeam,boss=run.storyBoss
  if (!b||!boss) return
  if (boss.hp<=0) {b.active=null;b.flash=null;return}
  if (b.flash&&run.time>=b.flash.until) b.flash=null
  const a=b.active
  if (!a) {
    if (run.time>=b.next && !boss.attack && run.time>=(boss.stunnedUntil??0)) {
      const dx=run.player.x-boss.x,dy=run.player.y-boss.y,length=Math.hypot(dx,dy)
      b.active={x:boss.x,y:boss.y,dx:length?dx/length:1,dy:length?dy/length:0,at:run.time+task.lead}
      setAction(boss,'cast')
    }
    return
  }
  if (run.time<a.at) return
  const stop=riftBeamStop(task,b,a), p=riftBeamAxis(a,run.player.x,run.player.y)
  b.active=null;b.next=run.time+task.repeat;b.flash={...a,length:stop.distance,until:run.time+.28}
  if (p.along>=0 && p.along<=stop.distance && p.side<=task.halfWidth) damage(run.player,task.damage,false,'蝕流','hit','magic')
  if (stop.index>=0) {
    b.used.add(stop.index);b.recoverUntil=run.time+task.recover
    showBattleToast('斷碑截流','猛虎硬直')
  }
  setAction(boss,'idle')
}
function treatyChargeHint(chapter) {
  const r=run.treatyCharge,boss=run.storyBoss
  if (!r.active) return r.recoverUntil>run.time?'震地已打斷 · 隊伍有空檔進攻':'守住盟契 · 擊退奪印頭目'
  const left=Math.max(0,Math.ceil(r.active.hp-boss.hp)) // total real damage during this windup
  return '頭目儲力 · 打斷 '+Math.min(left,r.active.need)+'／'+r.active.need+' 或避紅圈'
}
function tickTreatyCharge(chapter) {
  const r=run.treatyCharge,task=chapter.treatyCharge,boss=run.storyBoss
  if (!r||!boss) return
  if (boss.hp<=0) {r.active=null;return}
  if (!r.active) {
    if (run.time>=r.next) {
      r.active={x:boss.x,y:boss.y,hp:boss.hp,need:Math.ceil(boss.maxHp*task.breakRate),at:run.time+task.windup}
      boss.attack=null
      setAction(boss,'cast')
    }
    return
  }
  const a=r.active
  if (a.hp-boss.hp>=a.need) {
    r.active=null;r.recoverUntil=run.time+task.recovery;r.next=r.recoverUntil+task.repeat
    showBattleToast('打斷震地','頭目露出破綻')
    return
  }
  if (run.time<a.at) return
  r.active=null;r.next=run.time+task.repeat
  run.hits.push({x:a.x,y:a.y,sprite:'hit',time:.42,duration:.42,scale:2.2})
  if (Math.hypot(run.player.x-a.x,run.player.y-a.y)<task.radius) damage(run.player,task.damage,false,'奪印震地','hit','physical')
}
function rockfallSurveyHint(chapter) {
  const r=run.rockfallSurvey,task=chapter.rockfallSurvey
  if(r.dodged>=task.required)return '路圖已標好 · 擊退火羅漢'
  return '避落石 '+r.dodged+'／'+task.required+(r.warning?' · 離開紅圈！':' · 留意紅圈')
}
function tickRockfallSurvey(chapter) {
  const r=run.rockfallSurvey,task=chapter.rockfallSurvey
  if(!r||r.dodged>=task.required)return
  if(!r.warning){
    if(run.time>=r.next) r.warning={x:run.player.x,y:run.player.y,impact:run.time+task.warning}
    return
  }
  const w=r.warning
  if(run.time<w.impact)return
  r.warning=null
  r.next=run.time+task.gap
  run.hits.push({x:w.x,y:w.y,sprite:'hit',time:.42,duration:.42,scale:1.6})
  if(Math.hypot(run.player.x-w.x,run.player.y-w.y)<task.radius){
    damage(run.player,task.damage,false,'落石','hit','physical')
    showBattleToast('落石命中','已勘察嘅路段保留')
    return
  }
  r.dodged++
  showBattleToast('成功避過落石',r.dodged>=task.required?'火羅漢現身':'已標記安全路段')
}
function northPassLevelReady() { return grade(growth.experience,profile.heroExperience)>=50 }
function yardAuditSites(p) {
  return [yardAuditDesk,yardAuditRoutes[p.policy].check,yardAuditLatch,yardAuditStation]
}
function tickYardAudit(p,u,dt) {
  const sites=yardAuditSites(p), target=sites[p.auditStep]
  if(!target||Math.hypot(u.x-target[0],u.y-target[1])>30||(target===yardAuditStation&&u.y>=yardAuditGateY-35)){
    if(p.auditHold)p.auditHold=0
    return
  }
  if(p.auditStep===1){
    p.auditHold+=dt
    if(p.auditHold<.9)return
    p.auditHold=0
  }
  p.auditStep++
  if(p.auditStep===1)showBattleToast('棧吏許舟交付勘驗簿',yardAuditRoutes[p.policy].detail)
  if(p.auditStep===2)showBattleToast('已抄錄查驗結果',yardAuditRoutes[p.policy].found)
  if(p.auditStep===3)showBattleToast('已轉動手輪','請穿過北柵，向北棧交付勘驗簿')
  if(p.auditStep===4){p.delivered=true;complete(true)}
}
function drawYardAudit(p) {
  const gy=yardAuditGateY-camera.y, gx=-camera.x, open=p.auditStep>=3
  ctx.save()
  ctx.strokeStyle=open?'#a5efad':'#e6a079';ctx.lineWidth=3
  ctx.beginPath()
  if(open){ctx.moveTo(0,gy);ctx.lineTo(gx-27,gy);ctx.moveTo(gx+27,gy);ctx.lineTo(canvas.width,gy)}
  else {ctx.moveTo(0,gy);ctx.lineTo(canvas.width,gy)}
  ctx.stroke()
  yardAuditSites(p).forEach(([x,y,name],i)=>{
    ctx.strokeStyle=ctx.fillStyle=i<p.auditStep?'#a3bbb7':i===p.auditStep?'#a5efad':'#ebcc8c'
    ctx.lineWidth=i===p.auditStep?4:2;ctx.beginPath();ctx.arc(x-camera.x,y-camera.y,30,0,Math.PI*2);ctx.stroke()
    ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText(name+(i<p.auditStep?' ✓':''),x-camera.x,y-camera.y-40)
  })
  ctx.restore()
}
function sumiLevelReady(){return grade(growth.experience,profile.heroExperience)>=150}
function sumiCrossSites(p){
  if(run.coastMission?.sumiInk){
    if(p.floor===202)return sumiInkHigh
    return sumiLevelReady()?[sumiCrossStart,sumiCrossPortal]:[sumiCrossStart,...sumiInkLow]
  }
  if(run.coastMission?.sumiWind){
    if(p.floor===202)return sumiWindHigh
    return sumiLevelReady()?[sumiCrossStart,sumiCrossPortal]:[sumiCrossStart,...sumiWindLow]
  }
  if(run.coastMission?.sumiLamp){
    if(p.floor===202)return sumiLampHigh
    return sumiLevelReady()?[sumiCrossStart,sumiCrossPortal]:[sumiCrossStart,...sumiLampLow]
  }
  if(run.coastMission?.sumiWitness){
    if(p.floor===202)return [sumiWitnessMile,sumiWitnessSign,sumiWitnessCabinet]
    return sumiLevelReady()?[sumiCrossStart,sumiCrossPortal]:[sumiCrossStart,sumiWitnessReconcile,sumiWitnessYardProof,sumiWitnessDesk]
  }
  if(p.floor===202)return [sumiCrossStamp,sumiCrossDesk]
  return sumiLevelReady()?[sumiCrossStart,sumiCrossPortal]:[sumiCrossStart,sumiCrossCarrier,sumiCrossPost]
}
function sumiCrossTarget(p){
  if(run.coastMission?.sumiEscort&&(p.floor===202||(!sumiLevelReady()&&p.crossStep>0)))return sumiEscortTarget(p)
const sites=sumiCrossSites(p);return sites[Math.min(sites.length-1,p.crossStep)]}
function tickSumiCross(p,u,dt){
  if(run.coastMission?.sumiInk&&(p.floor===202||(!sumiLevelReady()&&p.crossStep>0)))return tickSumiInk(p,u)
  if(run.coastMission?.sumiWind&&(p.floor===202||(!sumiLevelReady()&&p.crossStep>0)))return tickSumiWind(p,u,dt)
  if(run.coastMission?.sumiEscort&&(p.floor===202||(!sumiLevelReady()&&p.crossStep>0)))return tickSumiEscort(p,u,dt)
  if(run.coastMission?.sumiLamp&&(p.floor===202||(!sumiLevelReady()&&p.crossStep>0))){
    return tickSumiLamp(p,u,dt)
  }
  const site=sumiCrossTarget(p)
  if(Math.hypot(u.x-site[0],u.y-site[1])>25)return
  if(p.floor===61&&p.crossStep===1&&site===sumiCrossPortal){
    if(!sumiLevelReady())return
    p.floor=202;p.crossStep=0
    ;[u.x,u.y]=sumiCrossFloor.spawn
    run.allies.forEach((a,i)=>{a.x=u.x+((i%3)-1)*24;a.y=u.y+24+Math.floor(i/3)*17})
    camera.x=u.x-canvas.width/2;camera.y=u.y-canvas.height/2
    get('routeName').textContent=(run.coastMission.sumiInk?sumiInkFloor.name:run.coastMission.sumiWind?sumiWindFloor.name:run.coastMission.sumiEscort?sumiEscortFloor.name:run.coastMission.sumiLamp?sumiLampFloor.name:run.coastMission.sumiWitness?sumiWitnessFloor.name:sumiCrossFloor.name)+' · '+(run.coastMission.sumiInk?sumiInkFloor.title:run.coastMission.sumiWind?sumiWindFloor.title:run.coastMission.sumiEscort?sumiEscortFloor.title:run.coastMission.sumiLamp?sumiLampFloor.title:run.coastMission.sumiWitness?sumiWitnessFloor.title:sumiCrossFloor.title)
    if(run.coastMission.sumiInk){showBattleToast('已進入須彌山','先向橋匠唐霖領取乾拓紙。');return}
    if(run.coastMission.sumiWind){showBattleToast('已進入須彌山','請先安排橋匠駐守西桿。');return}
    if(run.coastMission.sumiEscort){showBattleToast('已進入須彌山','前往下站會合圈，伴隨商隊前進。');return}
    if(run.coastMission.sumiLamp){showBattleToast('已進入須彌山','先點亮下站燈盤。');return}
    if(run.coastMission.sumiWitness){showBattleToast('已進入須彌山','先行到山腳路碑，再上掌管臺核對分箱印。');return}
    showBattleToast('已進入須彌山','在界碑校印後，將關牒交予接牒臺')
    return
  }
  if(site===sumiCrossDesk||site===sumiCrossPost||site===sumiWitnessDesk||site===sumiWitnessCabinet){p.delivered=true;complete(true);return}
  p.crossStep++
  if(site===sumiWitnessMile||site===sumiWitnessReconcile)showBattleToast('過路記錄：六箱','第七站之後先出現七條記錄，睇埋分箱印。')
  else if(site===sumiWitnessSign||site===sumiWitnessYardProof)showBattleToast('同印分箱：六變七','唔係失貨，係一箱拆成兩箱；行去案臺交結果。')
  else if(run.coastMission.sumiInk)showBattleToast('已帶備封筒','請向橋匠唐霖領乾拓紙。')
  else if(run.coastMission.sumiWind)showBattleToast('已領取木楔',sumiLevelReady()?'循山徑前往風口木橋。':'請先安排橋匠駐守西桿。')
  else if(run.coastMission.sumiEscort)showBattleToast('已領取護送旗',sumiLevelReady()?'循山徑前往下站。':'前往北院會合圈。')
  else if(run.coastMission.sumiWitness)showBattleToast('登記簿已封存',sumiLevelReady()?'行原路上須彌山。':'先去北院書吏核對過路簿。')
  else if(site===sumiCrossCarrier)showBattleToast('行腳使已接收副本','返回北棧，將收條記入收發簿')
  else if(site===sumiCrossStamp)showBattleToast('已校驗界碑印記','前往接牒臺交付關牒')
  else showBattleToast('關牒已裝封',sumiLevelReady()?'沿山徑進入須彌山':'未達 150 級，請將副本交予行腳使')
}
function tickSumiLamp(p,u,dt){
  const local=p.floor!==202, offset=local?1:0, sites=local?sumiLampLow:sumiLampHigh
  const hit=sites.findIndex(site=>Math.hypot(u.x-site[0],u.y-site[1])<=25)
  const step=p.crossStep-offset
  if(hit!==2)p.lampHold=0
  if(hit!==p.lampLast){
    p.lampLast=hit
    if(hit===step&&hit<2){p.crossStep++;showBattleToast('引路燈已亮',sites[hit+1][2])}
    else if(hit===1&&step===0){p.crossStep=offset;showBattleToast('點燈次序不符','請先點亮下站，再前往上站。')}
  }
  if(hit===2&&step===2){
    p.lampHold=(p.lampHold??0)+dt
    if(p.lampHold>=1){p.delivered=true;complete(true)}
  }
}
function sumiEscortRoute(p){return p.floor===202?sumiEscortHigh:sumiEscortLow}
function sumiEscortTarget(p){
  const e=p.escort, [x,y]=sumiEscortRoute(p)[0]
  return e?[e.x,e.y,e.next>=sumiEscortRoute(p).length?'靠近商隊交接':'陪同商隊前進']:[x,y,'會合圈：接引商隊']
}
function tickSumiEscort(p,u,dt){
  const route=sumiEscortRoute(p), [x,y]=route[0]
  if(!p.escort){
    if(Math.hypot(u.x-x,u.y-y)<=24){p.escort={x,y,next:1};showBattleToast('商隊已出發','留在商隊附近；離開護送圈時，商隊會等候。')}
    return
  }
  const e=p.escort,d=Math.hypot(u.x-e.x,u.y-e.y)
  if(e.next>=route.length){if(d<=24){p.delivered=true;complete(true)};return}
  if(d>60)return
  const [nx,ny]=route[e.next], dx=nx-e.x,dy=ny-e.y, remaining=Math.hypot(dx,dy), stride=42*dt
  if(remaining<=stride){e.x=nx;e.y=ny;e.next++}
  else{e.x+=dx/remaining*stride;e.y+=dy/remaining*stride}
}
function drawSumiEscort(p){
  const route=sumiEscortRoute(p),[x,y]=sumiEscortTarget(p),e=p.escort
  ctx.save();ctx.lineWidth=2;ctx.strokeStyle='#e6bf83';ctx.setLineDash([4,6]);ctx.beginPath()
  route.forEach(([a,b],i)=>i?ctx.lineTo(a-camera.x,b-camera.y):ctx.moveTo(a-camera.x,b-camera.y));ctx.stroke()
  ctx.setLineDash([]);ctx.strokeStyle='#a5efad';ctx.beginPath();ctx.arc(x-camera.x,y-camera.y,e&&e.next<route.length?60:24,0,Math.PI*2);ctx.stroke()
  if(e){ctx.fillStyle='#e6bf83';ctx.fillRect(x-camera.x-7,y-camera.y-3,14,7)}
  ctx.fillStyle='#fff0c6';ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText(e?'商隊':'會合圈',x-camera.x,y-camera.y-22);ctx.restore()
}
function tickSumiWind(p,u,dt){
  const local=p.floor!==202, offset=local?1:0, sites=local?sumiWindLow:sumiWindHigh
  const step=p.crossStep-offset, target=sites[Math.min(2,step)]
  const near=Math.hypot(u.x-target[0],u.y-target[1])<=25
  if(!near){if(step===1)p.windHold=0;return}
  if(step===0){p.crossStep++;showBattleToast('橋匠已就位','前往東側壓桿，持續按壓兩秒。');return}
  if(step===1){
    p.windHold=(p.windHold??0)+dt
    if(p.windHold>=2){p.crossStep++;showBattleToast('橋面已平穩','請走到驗收點。')}
    return
  }
  p.delivered=true;complete(true)
}
const sumiInkSplashHigh=[-41,53],sumiInkSplashLow=[0,104],sumiInkSplashRadius=14
function tickSumiInk(p,u){
  const local=p.floor!==202,offset=local?1:0,sites=local?sumiInkLow:sumiInkHigh,splash=local?sumiInkSplashLow:sumiInkSplashHigh
  const step=p.crossStep-offset,target=sites[step]
  if(!target)return
  if(step===1&&Math.hypot(u.x-splash[0],u.y-splash[1])<sumiInkSplashRadius){
    p.crossStep=offset;showBattleToast('拓紙打濕了','返回唐霖補領，今次經石棚封筒。');return
  }
  if(Math.hypot(u.x-target[0],u.y-target[1])>22)return
  if(step===2){p.delivered=true;complete(true);return}
  p.crossStep++;showBattleToast(step===0?'乾拓紙已領取':'紙筒已封好',step===0?'留意紅色濺水區，先經石棚。':'走到驛簿臺。')
}
function drawSumiCross(p){
  if(run.coastMission?.sumiInk&&p.crossStep===(p.floor===202?1:2)&&(p.floor===202||!sumiLevelReady())){
    const splash=p.floor===202?sumiInkSplashHigh:sumiInkSplashLow
    ctx.save();ctx.beginPath();ctx.arc(splash[0]-camera.x,splash[1]-camera.y,sumiInkSplashRadius,0,Math.PI*2);
    ctx.fillStyle='#cc414e80';ctx.strokeStyle='#ff9199';ctx.lineWidth=2;ctx.fill();ctx.stroke();ctx.restore()
  }
  if(run.coastMission?.sumiEscort&&(p.floor===202||(!sumiLevelReady()&&p.crossStep>0)))return drawSumiEscort(p)
  const active=sumiCrossTarget(p)
  const sites=sumiCrossSites(p), displayed=p.floor===61&&!sumiLevelReady()?[...sites,sumiCrossPortal]:sites
  ctx.save();ctx.font='bold 15px sans-serif';ctx.textAlign='center'
  for(const site of displayed){
    const [x,y,label]=site, locked=site===sumiCrossPortal&&(!sumiLevelReady()||p.crossStep!==1)
    const done=sites.indexOf(site)>=0&&sites.indexOf(site)<p.crossStep
    ctx.strokeStyle=ctx.fillStyle=locked?'#e6a079':done?'#a3bbb7':site===active?'#a5efad':'#ebcc8c'
    ctx.lineWidth=site===active?4:2;ctx.beginPath();ctx.arc(x-camera.x,y-camera.y,25,0,Math.PI*2);ctx.stroke()
    ctx.fillText(label+(locked?'（未開放）':done?' ✓':''),x-camera.x,y-camera.y-36)
  }
  ctx.restore()
}
function northPassTarget(p) {
  if(run.coastMission?.sumiCross)return sumiCrossTarget(p)
  if(run.coastMission?.yardAudit)return yardAuditSites(p)[Math.min(3,p.auditStep)]
  if(p.floor===60) return p.seal?northPassPortal:northPassTraffic[p.policy].seal
  if(p.books===3)return northPassDesk
  const options=northPassChecks.filter((_,i)=>!(p.books&(1<<i)))
  return options.reduce((a,b)=> Math.hypot(a[0]-run.player.x,a[1]-run.player.y)<=Math.hypot(b[0]-run.player.x,b[1]-run.player.y)?a:b)
}
function northPassHint() {
  const p=run.northPass,target=northPassTarget(p)
  const dx=target[0]-run.player.x,dy=target[1]-run.player.y
  const arrow=Math.hypot(dx,dy)<=36?'':' · '+['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8]
  if(run.coastMission?.sumiWind&&p.crossStep===(p.floor===202?1:2)&& (p.floor===202||!sumiLevelReady()))return target[2]+' · '+Math.min(2,p.windHold??0).toFixed(1)+'/2 秒'+arrow
  if(run.coastMission?.sumiCross)return (p.floor===202?'須彌山':'隆山四層')+' · '+target[2]+arrow
  if(run.coastMission?.yardAudit){
    const hold=p.auditStep===1&&p.auditHold>0?' · 勘驗 '+Math.floor(p.auditHold/.9*100)+'%':''
    return '隆山四層 · '+target[2]+hold+arrow
  }
  const text=p.floor===60&&p.seal&&!northPassLevelReady()?'主角須達 Lv.50 才能通過':p.floor===61&&p.books!==3?'查核簿冊 '+(p.books?1:0)+'/2':''
  return (p.floor===60?'隆山三層':'隆山四層')+' · '+target[2]+(text?' · '+text:'')+arrow
}
function tickNorthPass(dt) {
  const p=run.northPass,u=run.player
  if(run.coastMission?.sumiCross)return tickSumiCross(p,u,dt)
  if(run.coastMission?.yardAudit)return tickYardAudit(p,u,dt)
  const near=site=>Math.hypot(u.x-site[0],u.y-site[1])<=35
  if(p.floor===60){
    const seal=northPassTraffic[p.policy].seal
    if(!p.seal&&near(seal)){p.seal=true;showBattleToast('已領取'+seal[2],'前往北側通道')}
    if(!p.seal||!northPassLevelReady()||!near(northPassPortal))return
    p.floor=61
    ;[u.x,u.y]=northPassFloor.spawn
    run.allies.forEach((a,i)=>{a.x=u.x+((i%3)-1)*24;a.y=u.y+24+Math.floor(i/3)*17})
    camera.x=u.x-canvas.width/2;camera.y=u.y-canvas.height/2
    get('routeName').textContent=northPassFloor.name+' · '+northPassFloor.title
    showBattleToast('已進入隆山四層','查核車重簿與出入簿')
    return
  }
  northPassChecks.forEach((site,i)=>{
    if(!(p.books&(1<<i))&&near(site)){p.books|=1<<i;showBattleToast('已查核'+site[2],p.books===3?'前往山口貨棧交貨':'查核另一本簿冊')}
  })
  if(p.books===3&&near(northPassDesk)){p.delivered=true;complete(true)}
}
function drawNorthPass() {
  const p=run.northPass,target=northPassTarget(p)
  if(run.coastMission?.sumiCross)return drawSumiCross(p)
  if(run.coastMission?.yardAudit)return drawYardAudit(p)
  const sites=p.floor===60?[northPassTraffic[p.policy].seal,northPassPortal]:[...northPassChecks,northPassDesk]
  ctx.save()
  sites.forEach((site,i)=>{
    const [x,y]=[site[0]-camera.x,site[1]-camera.y]
    const locked=site===northPassPortal&&(!p.seal||!northPassLevelReady())
    const done=site!==northPassPortal&&site!==northPassDesk&&(p.floor===60?p.seal:Boolean(p.books&(1<<i)))
    ctx.strokeStyle=ctx.fillStyle=done?'#a3bbb7':locked?'#e6a079':site===target?'#a5efad':'#ebcc8c'
    ctx.lineWidth=site===target?4:2;ctx.beginPath();ctx.arc(x,y,35,0,Math.PI*2);ctx.stroke()
    ctx.font='bold 15px sans-serif';ctx.textAlign='center'
    ctx.fillText(site[2]+(done?' ✓':locked?'（未開放）':''),x,y-45)
  })
  ctx.restore()
}
function trafficGateClosed(route) { return route.policy==='close'||route.step<2 }
function hearingTrafficHint() {
  const route=run.hearingTraffic,desc=hearingTraffic[route.policy],site=desc.stations[route.step]
  const hold=site?.[3]&&route.held>0?' · 對票 '+Math.floor(route.held/site[3]*100)+'%':''
  let direction=''
  if(site&&Math.hypot(site[0]-run.player.x,site[1]-run.player.y)>36){
    const a=Math.atan2(site[1]-run.player.y,site[0]-run.player.x)
    direction=' · '+['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(a/(Math.PI/4))+8)%8]
  }
  return desc.label+' · '+(site?(route.step+1)+'/3 '+site[2]+hold+direction:'交收完成')
}
function tickHearingTraffic(dt) {
  const route=run.hearingTraffic,p=run.player,sites=hearingTraffic[route.policy].stations,site=sites[route.step]
  if (!site) return complete(true)
  if (Math.hypot(p.x-site[0],p.y-site[1])>36) {route.held=0;return}
  route.held+=dt
  if (route.held<site[3]) return
  route.step++;route.held=0
  if (route.step===sites.length) return complete(true)
  showBattleToast('已記錄 · '+site[2], '下一站：'+sites[route.step][2])
}
function drawHearingTraffic() {
  const route=run.hearingTraffic,sites=hearingTraffic[route.policy].stations
  ctx.save()
  if (trafficGateClosed(route)) {
    const y=24-camera.y,x=Math.max(0,100-camera.x)
    if(y>-18&&y<canvas.height+18&&x<canvas.width){
      ctx.fillStyle='#73514c';ctx.fillRect(x,y-8,canvas.width-x,16)
      ctx.strokeStyle='#ffd899';ctx.lineWidth=2;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(canvas.width,y);ctx.stroke();ctx.setLineDash([])
      ctx.fillStyle='#fff3d1';ctx.textAlign='left';ctx.font='bold 14px sans-serif';ctx.fillText(route.policy==='close'?'東堤暫封・由西岸繞行':'東堤未放行・先核票',x+8,y-13)
    }
  }
  sites.forEach(([x,y,label],i)=>{
    x-=camera.x;y-=camera.y
    const current=i===route.step,done=i<route.step
    ctx.strokeStyle=ctx.fillStyle=done?'#b7b8a9':current?'#a5efad':'#ebcc8c'
    ctx.lineWidth=current?4:2;ctx.beginPath();ctx.arc(x,y,36,0,Math.PI*2);ctx.stroke()
    ctx.font='bold 15px sans-serif';ctx.textAlign='center'
    ctx.fillText((i+1)+' · '+label+(done?' ✓':''),x,y-45)
  })
  ctx.restore()
}
function signalCrossingGreen(task) {
  return Math.floor(Math.max(0,run.time)/task.half)%2
}
function signalCrossingHint(chapter) {
  const task=chapter.signalCrossing, step=run.signalCrossing.step
  if (step>=task.sites.length) return '雙燈已過 · 擊退截商水羅漢'
  const green=signalCrossingGreen(task)===step
  return step+'／'+task.sites.length+' · '+task.sites[step][2]+(green?'綠燈 · 可通行':'紅燈 · 等轉綠')
}
function tickSignalCrossing(chapter) {
  const r=run.signalCrossing,task=chapter.signalCrossing
  if (!r||r.step>=task.sites.length||signalCrossingGreen(task)!==r.step) return
  const [x,y,label]=task.sites[r.step]
  if (Math.hypot(run.player.x-x,run.player.y-y)>=task.radius) return
  r.step++
  showBattleToast(label+'已通行',r.step===task.sites.length?'截商水羅漢現身':'前往下一盞燈')
}
function supplyChoiceHint(chapter) {
  const r=run.supplyChoice,task=chapter.supplyChoice
  if (r.picked>=0) return task.sites[r.picked][2]+' · 擊退守路刺蝟'
  return r.hover<0?'揀一個準備點企定2秒 · 斷糧 或 設擋板':task.sites[r.hover][2]+' · 準備 '+Math.min(99,Math.floor(100*r.elapsed/task.seconds))+'%'
}
function tickSupplyChoice(chapter,dt) {
  const r=run.supplyChoice,task=chapter.supplyChoice
  if (!r||r.picked>=0) return
  const i=task.sites.findIndex(([x,y])=>Math.hypot(run.player.x-x,run.player.y-y)<task.radius)
  if (r.hover!==i) { r.hover=i;r.elapsed=0 }
  if (i<0) return
  r.elapsed=Math.min(task.seconds,r.elapsed+dt)
  if (r.elapsed+1e-6>=task.seconds) {
    r.picked=i
    showBattleToast(task.sites[i][2],'準備完成 · 守路刺蝟現身')
  }
}
function cargoSortHint(chapter) {
  const r=run.cargoSort,task=chapter.cargoSort
  return r.done?'兩箱已入棧 · 擊退守路敵人':r.carry>=0?task.loads[r.carry][2]+(r.stamped[r.carry]?' · 送去'+task.docks[r.carry][2]:' · 去'+task.inspect[r.carry][2]):'已送 '+r.loaded.filter(Boolean).length+'／'+r.loaded.length+' 箱 · 去未搬嘅貨箱'
}
function tickCargoSort(chapter) {
  const r=run.cargoSort,task=chapter.cargoSort
  if (!r||r.done) return
  const pts=[...task.loads,...task.docks,...(task.inspect??[])]
  const i=pts.findIndex(([x,y])=>Math.hypot(run.player.x-x,run.player.y-y)<34)
  if (i>=0&&i!==r.inside) {
    if (i<task.loads.length&&!r.loaded[i]) {
      if (r.carry<0) {
        r.carry=i
        showBattleToast('拎起'+task.loads[i][2],r.stamped[i]?'送去'+task.docks[i][2]:'先去'+task.inspect[i][2])
      } else if (r.carry!==i) showBattleToast('一次只可搬一箱','先送手上呢箱')
    } else if (i>=task.loads.length+task.docks.length&&r.carry>=0) {
      const desk=i-task.loads.length-task.docks.length
      if(desk===r.carry&&!r.stamped[desk]) {
        r.stamped[desk]=true
        showBattleToast(task.loads[desk][2]+'已驗封','送去'+task.docks[desk][2])
      } else if(desk!==r.carry) showBattleToast('呢度唔係相符驗封台','貨箱仍然喺你手上')
    } else if (i>=task.loads.length&&r.carry>=0) {
      const dock=i-task.loads.length
      if (dock===r.carry&&!r.stamped[dock]) showBattleToast('呢箱未驗封','先去'+task.inspect[dock][2])
      else if (dock===r.carry) {
        r.loaded[dock]=true
        r.carry=-1
        r.done=r.loaded.every(Boolean)
        showBattleToast(task.loads[dock][2]+'已入棧',r.done?'擊退守路敵人':'返去搬另一箱')
      } else showBattleToast('呢度唔係相符貨棧','貨箱仍然喺你手上')
    }
  }
  r.inside=i
}
function compassPostsHint() {
  const r=run.compassPosts
  return r.done?'路標已就位 · 擊退冷酷的窮奇':'由箭尾方向入圈 · 路標 '+r.hit.filter(Boolean).length+'／'+r.hit.length
}
function tickCompassPosts(chapter) {
  const r=run.compassPosts,task=chapter.compassPosts
  if (!r||r.done) return
  const i=task.sites.findIndex(([x,y])=>Math.hypot(run.player.x-x,run.player.y-y)<30)
  if (i>=0&&i!==r.inside&&!r.hit[i]) {
    const [x,y,sx,sy,name]=task.sites[i]
    const dx=run.player.x-x,dy=run.player.y-y
    if (dx*sx+dy*sy>=Math.max(10,Math.abs(dx*sy-dy*sx))) {
      r.hit[i]=true
      r.done=r.hit.every(Boolean)
      showBattleToast(name,'路標已立好')
    } else showBattleToast(name,'入向唔啱，退出再由箭尾入')
  }
  r.inside=i
}
const sealRelayNames=['入口拎印','西面穩印台','北面穩印台','東面石座']
function sealRelayHint() {
  const r=run.sealRelay
  return r.done?'鎮印已就位 · 擊退太初之混沌':r.next ? sealRelayNames[r.next]+' · 剩 '+r.left.toFixed(1)+' 秒' : sealRelayNames[0]
}
function tickSealRelay(chapter,dt) {
  const r=run.sealRelay,task=chapter.sealRelay
  if (!r||r.done) return
  if (r.next) {
    r.left=Math.max(0,r.left-dt)
    if (!r.left) {r.next=0;showBattleToast('鎮印失效','返入口再拎')}
  }
  const gate=task.sites.findIndex(([x,y])=>Math.hypot(run.player.x-x,run.player.y-y)<34)
  if (gate===r.next&&gate!==r.inside) {
    ++r.next
    r.done=r.next===task.sites.length
    r.left=r.done?0:task.window
    showBattleToast(r.done?'鎮印已就位':sealRelayNames[gate],r.done?'擊退太初之混沌':'下一站：'+sealRelayNames[r.next])
  }
  r.inside=gate
}
const sluicePositions=['關','半開','全開']
function sluiceGaugeHint() {
  const r=run.sluiceGauge
  if (r.done) return '水位已確認 · 擊退鐵鎚山賊'
  return '西閘 '+sluicePositions[r.levels[0]]+' · 東閘 '+sluicePositions[r.levels[1]]+' · 水尺 '+r.read.toFixed(1)+'/3 秒'
}
function tickSluiceGauge(chapter,dt) {
  const r=run.sluiceGauge,task=chapter.sluiceGauge
  if (!r||r.done) return
  const near=([x,y],radius)=>Math.hypot(run.player.x-x,run.player.y-y)<radius
  const gate=task.controls.findIndex(point=>near(point,34))
  if (gate>=0&&r.inside!==gate) {
    r.levels[gate]=(r.levels[gate]+1)%3
    showBattleToast((gate?'東閘：':'西閘：')+sluicePositions[r.levels[gate]],'兩閘都要校到半開')
  }
  r.inside=gate
  r.read=r.levels.every(n=>n===1)&&near(task.gauge,43)?Math.min(task.hold,r.read+dt):0
  if (r.read>=task.hold) {
    r.done=true
    showBattleToast('水位確認','擊退鐵鎚山賊')
  }
}
function echoSurveyHint() {
  const r=run.echoSurvey
  if (r.taken) return '已抄封記 · 擊退守護龍'
  const real=r.echoes.find(stamps=>stamps.every(stamp=>stamp>run.time))
  return real ? '真封記亮咗 · 剩 '+Math.ceil(Math.min(...real)-run.time)+' 秒'
    : '南鐘、東鐘都要敲 · 搵雙回聲'
}

function tickEchoSurvey(chapter) {
  const r=run.echoSurvey,task=chapter.echoSurvey
  if (!r || r.taken) return
  const near=([x,y],radius)=>Math.hypot(run.player.x-x,run.player.y-y)<radius
  const bell=task.bells.findIndex(point=>near(point,34))
  if (bell>=0 && bell!==r.inside && !r.waves[bell]) {
    r.waves[bell]={started:run.time,visited:new Set()}
    showBattleToast(bell?'東鐘聲波傳開':'南鐘聲波傳開','等兩邊聲波都撞到先確認')
  }
  r.inside=bell
  for (let i=0;i<r.waves.length;i++) {
    const wave=r.waves[i]
    if (!wave) continue
    const [bx,by]=task.bells[i],radius=Math.min(task.reach,(run.time-wave.started)*task.speed)
    task.signals.forEach(([x,y,mask],j)=>{
      if ((mask & (1<<i)) && !wave.visited.has(j) && Math.hypot(x-bx,y-by)<=radius) {
        wave.visited.add(j)
        r.echoes[j][i]=run.time+task.echoTime
      }
    })
    if (radius>=task.reach) r.waves[i]=null
  }
  if (task.signals.some((site,i)=>near(site,39)&&r.echoes[i].every(stamp=>stamp>run.time))) {
    r.taken=true
    showBattleToast('已抄真封記','擊退污染嘅守護龍')
  }
}
function realmPuzzleHint() {
  const r=run.realmPuzzle
  if (r.ink.every(Boolean)) return '兩碑已記 · 擊退噩夢武士'
  return (r.side?'影境 · 東門開':'明境 · 西門開')+' · 路碑 '+r.ink.filter(Boolean).length+'/2'
}

function tickRealmPuzzle(chapter) {
  const r=run.realmPuzzle,task=chapter.realmPuzzle
  if (!r) return
  const near=([x,y],radius)=>Math.hypot(run.player.x-x,run.player.y-y)<radius
  const mirror=task.mirrors.findIndex(point=>near(point,34))
  if (mirror>=0 && mirror!==r.mirror) {
    r.side=1-r.side
    showBattleToast('切換到'+(r.side?'影境':'明境'),realmPuzzleHint())
  }
  r.mirror=mirror
  if (!r.ink[r.side] && near(task.seals[r.side],39)) {
    r.ink[r.side]=true
    showBattleToast('已抄低'+(r.side?'影境':'明境')+'路碑',realmPuzzleHint())
  }
}
function studyDrillHint() {
  const d=run.studyDrill
  if (d.seen.near&&d.seen.far) return '兩招已記低 · 擊退闖陣窮奇'
  const guide=d.cast ? (d.cast.kind==='near'?'退出細圈':'側身避直線')
    : d.seen.near ? '拉開距離引直線' : d.seen.far ? '行近金剛引震圈' : '行近引震圈，拉遠引直線'
  return guide+' · 震圈 '+(d.seen.near?'已記':'未記')+' · 直線 '+(d.seen.far?'已記':'未記')
}

function tickStudyDrill(chapter,dt) {
  const d=run.studyDrill,task=chapter.studyDrill
  if (!d || (d.seen.near&&d.seen.far)) return
  const [x,y]=task.site
  const dx=run.player.x-x,dy=run.player.y-y,dist=Math.hypot(dx,dy)
  d.examiner.clock+=dt
  if (d.cast) {
    const cast=d.cast
    if (run.time<cast.until) return
    d.cast=null
    d.nextAt=run.time+1.2
    const along=dx*Math.cos(cast.angle)+dy*Math.sin(cast.angle)
    const side=Math.abs(-dx*Math.sin(cast.angle)+dy*Math.cos(cast.angle))
    const hit=cast.kind==='near' ? dist<=task.radius : along>=0&&along<=task.length&&side<=task.half
    if (hit) {
      damage(run.player,19,false,'示範招式','hit','magic')
      showBattleToast('今次受擊，未記低','睇紅色預警再試一次')
    } else if (dist<=task.outer) {
      d.seen[cast.kind]=true
      showBattleToast('已記低'+(cast.kind==='near'?'震圈':'直線'),studyDrillHint())
    } else showBattleToast('離得太遠，未記低','避招之後要留喺大藍圈內')
    return
  }
  if (dist>task.outer || run.time<d.nextAt) return
  const kind=dist<task.near?'near':'far'
  if (!d.seen[kind]) {
    d.cast={kind,angle:Math.atan2(dy,dx),until:run.time+1.05}
    showBattleToast(kind==='near'?'金剛準備震圈':'金剛準備直線',studyDrillHint())
  }
}
function surveyRopeHint(chapter) {
  const rope=run.surveyRope
  if (rope.phase==='done') return '繩路已接通 · 擊退瘟神'
  if (rope.phase==='broken') return '繩用晒 · 返南樁重領'
  if (rope.phase==='idle') return '由南樁領繩'
  return '沿路拖繩去北樁 · 剩 '+Math.ceil(rope.remaining/chapter.surveyRope.length*100)+'%'
}

function tickSurveyRope(chapter) {
  const rope=run.surveyRope,task=chapter.surveyRope
  if (!rope || rope.phase==='done') return
  const {x,y}=run.player
  const near=([a,b],r)=>Math.hypot(x-a,y-b)<r
  if (rope.phase!=='drawing') {
    if (!near(task.start,31)) return
    rope.phase='drawing'
    rope.remaining=task.length
    rope.line=[[x,y]]
    rope.last=[x,y]
    showBattleToast('已領繩','繞開紅圈瓦礫先去北樁')
    return
  }
  const moved=Math.hypot(x-rope.last[0],y-rope.last[1])
  rope.last=[x,y]
  rope.remaining=Math.max(0,rope.remaining-moved*(near(task.rubble,task.rubble[2]) ? 3 : 1))
  const last=rope.line[rope.line.length-1]
  if (Math.hypot(x-last[0],y-last[1])>=13) rope.line.push([x,y])
  if (!rope.remaining) {
    rope.phase='broken'
    rope.line=[]
    showBattleToast('繩已用晒','返南樁重新領繩，試繞過瓦礫')
  } else if (near(task.end,34)) {
    rope.phase='done'
    rope.line.push([x,y])
    showBattleToast('村路已接通','擊退瘟神，等補給車入村')
  }
}
function bridgeRepairHint(chapter) {
  const repair=run.bridgeRepair
  if (repair.done) return '橋已修好 · 擊退帶隊羅漢'
  if (repair.started === null) return '走近木橋開工'
  const left=Math.max(0,Math.ceil(chapter.bridgeRepair.seconds-(run.time-repair.started)))
  return (repair.volley ? '火線將至 · 走入中段擋火' : '護住橋架')
    + ' · 橋 '+repair.hp+'% · '+left+' 秒'
}

function blocksBridgeVolley(player,shot,site) {
  const [x,y]=site
  const dx=x-shot.x,dy=y-shot.y,d2=dx*dx+dy*dy
  if (!d2) return false
  const n=((player.x-shot.x)*dx+(player.y-shot.y)*dy)/d2
  return n>.16&&n<.84&&Math.hypot(player.x-shot.x-n*dx,player.y-shot.y-n*dy)<33
}

function tickBridgeRepair(chapter) {
  const r=run.bridgeRepair, task=chapter.bridgeRepair
  if (!r || r.done || r.hp<=0) return
  const [x,y]=task.site
  if (r.started===null) {
    if (Math.hypot(run.player.x-x,run.player.y-y)>=62) return
    r.started=run.time
    r.nextAt=run.time+.65
    showBattleToast('木橋開工','紅線一出，走入中段幫手擋火')
  }
  if (r.volley && (run.time>=r.volley.until || r.volley.shooter.hp<=0)) {
    const shot=r.volley
    r.volley=null
    r.nextAt=run.time+2.15
    if (shot.shooter.hp<=0) {
      showBattleToast('射手已倒','呢道火線已取消')
    } else if (blocksBridgeVolley(run.player,shot,task.site)) {
      damage(run.player,13,false,'擋火','hit','magic')
      showBattleToast('成功替木橋擋火','橋架完好')
    } else {
      r.hp=Math.max(0,r.hp-24)
      showBattleToast(r.hp?'橋架受損':'橋架被毀','下次喺火線中段截住攻擊')
    }
  }
  if (r.hp>0 && run.time-r.started>=task.seconds) {
    r.done=true
    r.volley=null
    showBattleToast('木橋修好','擊退帶隊羅漢，恢復通行')
    return
  }
  if (!r.volley && run.time>=r.nextAt) {
    const shooters=r.shooters
    const shooter=[shooters[r.index%2],shooters[(r.index+1)%2]].find(unit=>unit.hp>0)
    if (shooter) {
      r.index=shooters.indexOf(shooter)+1
      r.volley={x:shooter.x,y:shooter.y,until:run.time+.9,shooter}
    }
  }
}
function pushCounterweight(chapter,dx,dy) {
  const weight = run.counterweight
  if (!weight || weight.seated) return true
  const player=run.player
  const old=Math.hypot(player.x-weight.x,player.y-weight.y)
  const next=Math.hypot(player.x+dx-weight.x,player.y+dy-weight.y)
  if (next>=old || next>=35) return true
  if (blocked(chapter,player.x+dx,player.y+dy,5)) return false
  const x=weight.x+dx,y=weight.y+dy
  if (Math.abs(x)>bounds.x-21 || Math.abs(y)>bounds.y-21 || blocked(chapter,x,y,21)) return false
  weight.x=x
  weight.y=y
  return true
}

function tickCounterweight(chapter) {
  const weight=run.counterweight, task=chapter.counterweight
  if (!weight || weight.seated) return
  const onReset=Math.hypot(run.player.x-task.reset[0],run.player.y-task.reset[1])<28
  if (onReset && !weight.resetInside && Math.hypot(weight.x-task.origin[0],weight.y-task.origin[1])>4) {
    ;[weight.x,weight.y]=task.origin
    showBattleToast('配重已復位','行到石配重後面再推')
  }
  weight.resetInside=onReset
  if (Math.hypot(weight.x-task.plate[0],weight.y-task.plate[1])<17) {
    ;[weight.x,weight.y]=task.plate
    weight.seated=true
    showBattleToast('配重已到位','城門開咗 · 擊退守門首領')
  }
}
function watchfieldHint() {
  const watch=run.watchfield
  if (watch.taken) return '糧庫證據已取 · 擊退黑魂魔'
  return (watch.hidden ? '陰影掩護' : watch.alarmed ? '警報響起 · 入陰影避開' : '靠掩護去糧庫') + ' · 警戒 '+Math.ceil(watch.alert)+'%'
}

function tickWatchfield(chapter,dt) {
  const watch=run.watchfield, task=chapter.watchfield
  if (!watch || watch.taken) return
  const near=([x,y],r)=>Math.hypot(run.player.x-x,run.player.y-y)<r
  watch.hidden=task.cover.some(cover=>near(cover,cover[2]))
  const exposed=near(task.watch,task.watch[2]) && !watch.hidden
  watch.alert=clamp(watch.alert + dt*(watch.hidden ? -58 : exposed ? 29 : -18),0,100)
  if (watch.alert===100 && !watch.alarmed) {
    watch.alarmed=true
    if (watch.reinforcements<2) {
      const guard=makeActor(expeditionMonsters.E100,...task.backup,{
        enemy:true,monsterCode:'E100',hp:580,maxHp:580,damage:19,reach:50,speed:94
      })
      run.enemies.push(guard)
      watch.reinforcements++
      showBattleToast('監哨警報 · 斧兵增援','退入藍圈陰影降警戒')
    } else {
      showBattleToast('監哨警報','退入藍圈陰影降警戒')
    }
  }
  if (watch.alarmed && watch.alert < 40) watch.alarmed=false
  if (watch.alert < 40 && near(task.store,38)) {
    watch.taken=true
    showBattleToast('打開糧庫','已取得證據 · 擊退黑魂魔')
  }
}
function ventControlHint(chapter) {
  const vents = chapter.ventControl.vents
  return run.vents.mask === 0 ? '火閘已關 · 打敗狂魔紅雀'
    : '噴火中 ' + vents.filter((_,i)=>run.vents.mask & (1<<i)).map(v=>v[2]).join('、') + ' · 踩踏板反轉'
}

function tickVentControl(chapter) {
  const state=run.vents, task=chapter.ventControl
  if (!state || state.mask === 0) return
  const near=([x,y],radius)=>Math.hypot(run.player.x-x,run.player.y-y)<radius
  const valve=task.valves.findIndex(site=>near(site,29))
  if (valve >= 0 && valve !== state.lastValve) {
    state.mask ^= task.valves[valve][2]
    showBattleToast('已反轉：'+task.valves[valve][3],ventControlHint(chapter))
  }
  state.lastValve=valve
  if (state.mask && state.nextHeat<=run.time && task.vents.some((vent,i)=>(state.mask & (1<<i))&&near(vent,43))) {
    state.nextHeat=run.time+.75
    damage(run.player,10,false,'火喉灼燒','hit','magic')
  }
}
function ledgerGuarded(chapter) {
  const task = chapter.ledgerDiversion, guard=run.diversion.keeper
  return guard.hp>0 && Math.hypot(guard.x-task.ledger[0],guard.y-task.ledger[1]) < task.guardRange
}

function diversionHint(chapter) {
  const diversion=run.diversion
  if (diversion.taken) return '交收簿已取 · 擊退狂虎'
  const left=Math.max(0,Math.ceil(diversion.until-run.time))
  if (!ledgerGuarded(chapter)) return '守衛已離位 · 去攞簿' + (left ? ' · ' + left + ' 秒' : '')
  return left ? '守衛正行向空籠 · ' + left + ' 秒' : '敲南面空籠調開守衛'
}

function tickDiversion(chapter) {
  const diversion=run.diversion,task=chapter.ledgerDiversion
  if (!diversion || diversion.taken) return
  const near=([x,y],r)=>Math.hypot(run.player.x-x,run.player.y-y)<r
  const ringing=near(task.bell,37)
  if (ringing && !diversion.insideBell && diversion.until <= run.time && diversion.keeper.hp > 0) {
    diversion.until=run.time+task.duration
    showBattleToast('空籠聲引開守衛','趁守衛離開北面綠圈去攞簿')
  }
  diversion.insideBell=ringing
  if (near(task.ledger,37) && !ledgerGuarded(chapter)) {
    diversion.taken=true
    showBattleToast('已取得交收簿','守住證據，擊退狂虎')
  }
}
function surgeHint() {
  const surge = run.surge
  if (surge.active) return surge.active.axis === 'x' ? '縱向斷流 · 左右走出紅帶' : '橫向斷流 · 前後走出紅帶'
  return surge.opening > run.time ? '惡龍露出破綻 · 趁機攻擊' : '小心惡龍下一道斷流'
}

function tickSurgeEncounter() {
  const surge = run.surge, boss = run.storyBoss
  if (!surge || !boss || boss.hp <= 0) return
  if (surge.nextAt === null) surge.nextAt = run.time + .85
  const active = surge.active
  if (!active && run.time >= surge.nextAt) {
    const axis = surge.index % 2 === 0 ? 'x' : 'y'
    surge.index++
    surge.active = {axis, center:run.player[axis], half:43, until:run.time+1.45}
    boss.attack = null
    setAction(boss,'idle')
    showBattleToast('惡龍蓄力', surgeHint())
  } else if (active && run.time >= active.until) {
    surge.active = null
    surge.nextAt = run.time + 4.1
    if (Math.abs(run.player[active.axis]-active.center) <= active.half) {
      damage(run.player, 32, false, '斷流', 'hit', 'magic')
      showBattleToast('中咗斷流', active.axis === 'x' ? '下次見到直紅帶，左右走避' : '下次見到橫紅帶，前後走避')
    } else {
      surge.opening = run.time + 2.4
      boss.damageTaken = {until:surge.opening, rate:1.5}
      showBattleToast('避開斷流', '惡龍露出破綻 2.4 秒')
    }
  }
}
function coldRescueHint(chapter) {
  const heat = run.coldRescue
  if (heat.saved.length === chapter.coldRescue.people.length) return '信使已救 · 擊退狂魔邪武'
  const state = heat.warm < 30 ? '暖火不足 · 返橙圈' : heat.coldZone ? '寒流加速降溫' : '照顧失溫信使'
  return state + ' · 暖火 ' + Math.ceil(heat.warm) + '% · ' + heat.saved.length + '/' + chapter.coldRescue.people.length
}

function tickColdRescue(chapter, dt) {
  const heat = run.coldRescue, task = chapter.coldRescue
  if (!heat || heat.saved.length === task.people.length) return
  const near = ([x,y], radius) => Math.hypot(run.player.x-x,run.player.y-y) < radius
  const heating = task.heaters.some(site=>near(site,40))
  heat.coldZone = !heating && task.chill.some(site=>near(site,site[2]))
  heat.warm = heating ? 100 : Math.max(0,heat.warm - dt*(heat.coldZone ? 24 : 10))
  const rescue = task.people.findIndex((site,i)=>!heat.saved.includes(i)&&near(site,42))
  if (rescue < 0) { heat.tooCold = false; return }
  if (heat.warm < 30) {
    if (!heat.tooCold) showBattleToast('暖火低過三成', '去最近嘅橙圈暖爐補滿再返嚟')
    heat.tooCold = true
    return
  }
  heat.saved.push(rescue)
  heat.warm = Math.max(0,heat.warm - 25)
  showBattleToast(task.people[rescue][2] + '已救', coldRescueHint(chapter))
}
function wardHint() {
  const remaining = run.wards.filter(ward => !ward.spent).length
  if (!remaining) return '護印已破 · 攻擊巫女'
  const action = run.wards.some(ward => ward.lit && !ward.spent) ? '引巫女入燈圈' : '行近下一盞燈點亮'
  return action + ' · 護印剩 ' + remaining
}

function tickWardLanterns() {
  if (!run.wards) return
  const boss = run.storyBoss
  for (const ward of run.wards) {
    if (ward.spent) continue
    if (!ward.lit && distance(run.player,ward) < 25) {
      ward.lit = true
      showBattleToast('破印燈已亮', '退到燈後，引巫女行入圈')
    }
    if (ward.lit && boss?.hp > 0 && distance(boss,ward) < 78) {
      ward.spent = true
      run.skillBursts.push({x:ward.x,y:ward.y,radius:78,kind:'promotion',start:run.time,duration:.6})
      showBattleToast('擊破一道護印', wardHint())
    }
  }
}
function gateMarks(chapter) {
  const gate = chapter.gates?.[run.gatePuzzle?.index]
  return gate ? gate.answers.map((text, i) => ({x: i ? 55 : -55, y: gate.y, text, correct: i === gate.valid})) : []
}

function gateHint(chapter) {
  const index = run.gatePuzzle.index
  const gate = chapter.gates[index]
  return gate ? '門印 ' + (index+1) + '/' + chapter.gates.length + ' · 搵「' + gate.answers[gate.valid] + '」'
    : '三道門印已解'
}

function tickGatePuzzle(chapter) {
  const puzzle = run.gatePuzzle
  if (!puzzle) return
  const mark = gateMarks(chapter).find(point => distance(run.player, point) < 36)
  if (!mark) { puzzle.lock = false; return }
  if (puzzle.lock) return
  puzzle.lock = true
  if (mark.correct) {
    puzzle.index++
    showBattleToast('門印正確', gateHint(chapter))
  } else {
    damage(run.player, 12, false, '假印反震')
    showBattleToast('揀咗假印', '退出圈，再跟提示揀門印')
  }
}
function testimonyHint(chapter) {
  const {status, elapsed} = run.testimony
  if (status === 'finished') return '證詞已封存'
  const hint = {approach:'返去交證圈',contested:'有敵人入圈 · 進度暫停',writing:'護住交證點'}[status]
  return hint + ' · ' + Math.floor(elapsed) + '/' + chapter.testimony.seconds + ' 秒'
}

function tickTestimony(chapter, dt) {
  const record = run.testimony, post = chapter.testimony
  if (!record || record.status === 'finished') return
  if (distance(run.player, post) >= post.radius) {
    record.status = 'approach'
  } else if (run.enemies.some(enemy => enemy.hp > 0 && distance(enemy,post) < post.radius)) {
    record.status = 'contested'
  } else {
    record.status = 'writing'
    record.elapsed = Math.min(post.seconds, record.elapsed + dt)
    if (record.elapsed >= post.seconds) {
      record.status = 'finished'
      showBattleToast('證詞已封存', '擊退堵住出口嘅首領')
    }
  }
}
function objectiveMet(chapter) {
  return (!run.escort || (run.escort.hp > 0 && run.escort.arrived)) && run.kills >= chapter.goal && run.marks.every(mark => mark.active) &&
    run.sentriesDefeated >= (chapter.sentries?.length ?? 0) && (!chapter.cargo || run.cargo?.phase === 'returned') && (!chapter.testimony || run.testimony?.status === 'finished') && (!chapter.gates || run.gatePuzzle?.index === chapter.gates.length) && (!chapter.coldRescue || run.coldRescue?.saved.length === chapter.coldRescue.people.length) && (!chapter.ledgerDiversion || run.diversion?.taken) && (!chapter.ventControl || run.vents?.mask === 0) && (!chapter.watchfield || run.watchfield?.taken) && (!chapter.counterweight || run.counterweight?.seated) && (!chapter.bridgeRepair || run.bridgeRepair?.done) && (!chapter.surveyRope || run.surveyRope?.phase==='done') && (!chapter.studyDrill || (run.studyDrill?.seen.near && run.studyDrill?.seen.far)) && (!chapter.realmPuzzle || run.realmPuzzle?.ink.every(Boolean)) && (!chapter.echoSurvey || run.echoSurvey?.taken) && (!chapter.sluiceGauge || run.sluiceGauge?.done) && (!chapter.sealRelay || run.sealRelay?.done) && (!chapter.compassPosts || run.compassPosts?.done) && (!chapter.cargoSort || run.cargoSort?.done) && (!chapter.lureSeal || run.lureSeal?.done) && (!chapter.reactiveArmor || run.reactiveArmor?.done) && (!chapter.twinGate || run.twinGate?.defeated===2) && (!chapter.dispatch || Boolean(run.dispatch?.outcome)) && (!chapter.supplyChoice || run.supplyChoice?.picked>=0) && (!chapter.signalCrossing || run.signalCrossing?.step===chapter.signalCrossing.sites.length) && (!chapter.rockfallSurvey || run.rockfallSurvey?.dodged>=chapter.rockfallSurvey.required) && (!chapter.riftEcho || run.riftEcho?.found===chapter.riftEcho.rows.length) && (!chapter.riftWind || run.riftWind?.used.every(Boolean)) && (!chapter.riftSample || run.riftSample?.stage===3) && (!chapter.riftCoil || run.riftCoil?.sealed.every(Boolean))
}

function finishRush(boss) {
  boss.rush = {phase: 'recovery', until: run.time + 1.25}
  boss.rushAt = run.time + 4.65
  setAction(boss, 'idle')
}

function tickCaptainSweep(boss, player) {
  if (boss.sweepAt === null || boss.sweepAt === undefined) return false
  const sweep = boss.sweep
  if (sweep?.phase === 'windup') {
    if (run.time < sweep.until) return true
    if (distance(boss, player) <= sweep.radius) damage(player, 28)
    run.skillBursts.push({x: boss.x, y: boss.y, kind: 'sweep', radius: sweep.radius, start: run.time, duration: .24})
    boss.sweep = {phase: 'recovery', until: run.time + 1.2}
    boss.sweepAt = run.time + 3.9
    setAction(boss, 'idle')
    return true
  }
  if (sweep?.phase === 'recovery') {
    if (run.time < sweep.until) return true
    boss.sweep = null
  }
  const enraged = boss.hp <= boss.maxHp / 2
  const radius = enraged ? 156 : 122
  if (boss.attack || run.time < boss.sweepAt || distance(boss, player) > radius + 36) return false
  const windup = enraged ? .85 : 1.1
  boss.sweep = {phase: 'windup', radius, started: run.time, until: run.time + windup}
  boss.direction = directionFor(player.x - boss.x, player.y - boss.y)
  setAction(boss, 'cast')
  return true
}

function tickBossRush(boss, player, chapter, dt) {
  if (!boss.canRush) return false
  const rush = boss.rush
  if (rush?.phase === 'recovery') {
    if (run.time < rush.until) return true
    boss.rush = null
    return false
  }
  if (rush?.phase === 'windup') {
    if (run.time >= rush.until) {
      rush.phase = 'charge'
      setAction(boss, 'move')
    }
    return true
  }
  if (rush?.phase === 'charge') {
    const moved = Math.min(440 * dt, rush.remaining)
    boss.x += rush.dx * moved
    boss.y += rush.dy * moved
    rush.remaining -= moved
    if (!rush.hit && distance(boss, player) < 40) {
      rush.hit = true
      damage(player, 29)
    }
    if (rush.remaining <= .01) finishRush(boss)
    return true
  }
  const range = distance(boss, player)
  if (boss.attack || run.time < boss.rushAt || range < 92 || range > 284) return false
  const dx = (player.x - boss.x) / range, dy = (player.y - boss.y) / range
  const maximum = Math.min(range + 73, 338)
  let length = 0
  for (let step = 12; step <= maximum; step += 12) {
    const x = boss.x + dx * step, y = boss.y + dy * step
    if (Math.abs(x) > bounds.x || Math.abs(y) > bounds.y || blocked(chapter, x, y, 9)) break
    length = step
  }
  if (length < range - 15) return false
  boss.rush = {phase: 'windup', dx, dy, length, remaining: length, until: run.time + .83, hit: false}
  boss.direction = directionFor(dx, dy)
  setAction(boss, art[boss.sprite].actions.cast ? 'cast' : 'idle')
  return true
}

function launchRangedAttack(unit, swing) {
  // The target may have left the ground since this wind-up selected it.
  if(swing.target.airHeight&&nativeMercGroundBasic(unit))return
  const target = swing.target.hp > 0 ? swing.target : unit.enemy ? null :
    closest(unit, run.enemies, unit.reach, enemy => canBasicAttack(unit, enemy))
  if (!target) return
  let basic = swing.projectile
  if (unit.battleId==='T65' && art.iceGunggiBasicOriginal && !profile.reducedVfx) {
    const key='iceGunggiBasicOriginal'
    skillArtUsed.add(key)
    if (art[key].bitmaps) basic={...basic,sprite:key,directional:true,frames:1,scale:.58}
    else requestSkillArt(key)
  }
  if (unit.battleId==='D57' && art.gunggiBasicOriginal && !profile.reducedVfx) {
    const key='gunggiBasicOriginal'
    skillArtUsed.add(key)
    if (art[key].bitmaps) basic={...basic,sprite:key,directional:true,frames:1,scale:.58}
    else requestSkillArt(key)
  }
  if (unit.battleId==='D56' && art.dochulBasicOriginal && !profile.reducedVfx) {
    const key='dochulBasicOriginal'
    skillArtUsed.add(key)
    if (art[key].bitmaps) basic={...basic,sprite:key,fullDirection:true,frames:1,directional:false,impact:'stabImpact',impactTime:.52}
    else requestSkillArt(key)
  }
  if (unit.battleId==='E38' && art.snowSpiritOriginalIce && !profile.reducedVfx) {
    const key='snowSpiritOriginalIce'
    skillArtUsed.add(key)
    if (art[key].bitmaps) basic={...basic,sprite:key,frames:9,scale:.65}
    else requestSkillArt(key)
  }
  if (unit.battleId==='E39' && art.tribalElderCactus && !profile.reducedVfx) {
    const key='tribalElderCactus'
    skillArtUsed.add(key)
    if (art[key].bitmaps) basic={...basic,sprite:key,fullDirection:true,frames:1,directional:false}
    else requestSkillArt(key)
  }
  if (unit.battleId==='E43' && art.iceGolemOriginalBasic && !profile.reducedVfx) {
    const key='iceGolemOriginalBasic'
    skillArtUsed.add(key)
    if (art[key].bitmaps) basic={...basic,sprite:key,fullDirection:true,frames:1,scale:.8}
    else requestSkillArt(key)
  }
  if(unit.battleId==='V09'&&art.jungjangAwakenedBullet&&!profile.reducedVfx){
    const key='jungjangAwakenedBullet'
    skillArtUsed.add(key)
    if(art[key].bitmaps) basic={...basic,sprite:key,frames:15,directional:true,scale:.53}
    else requestSkillArt(key)
  }
  const origin = unit.attackType === 'arrow' && art[unit.sprite].arrowOrigins?.[unit.direction]
  const x = unit.x + (origin ? origin[0] * unit.scale : Math.cos(swing.angle) * 15)
  const y = unit.y + (origin ? origin[1] * unit.scale : -34 + Math.sin(swing.angle) * 12)
  const aimX = target.x - x, aimY = aimHeight(target) - y
  const angle = Math.atan2(aimY, aimX)
  const sprite = basic.sprite ?? 'arrow'
  const shot = {sprite, basic, enemyBasic: unit.enemy === true, x, y, target, angle, damage: attackPower(unit, true), damageKind: unit.basicDamageKind ?? unit.damageKind,
    element: attackElement(unit), earthDomainSource:earthDomainSource(unit), life: Math.max(.6, Math.hypot(aimX, aimY) / (basic.speed ?? 505) + .25), born: run.time, onHit: unit.onShotHit}
  if (unit.battleId==='H46' && !target.airHeight && (unit.waterHunterArrowAt??0)<=run.time) {
    unit.waterHunterArrowAt=run.time+6
    shot.damage=battleSkillDamage(unit,'ORDER_MAGIC_ICE_ARROW')
    shot.skillLabel='冰箭'
    shot.damageKind='magic'
    if (!profile.reducedVfx && art.waterHunterIceArrow?.bitmaps) {
      shot.sprite='waterHunterIceArrow'
      shot.basic={...basic,sprite:shot.sprite,fullDirection:true,frames:4}
      shot.waterIceTrailAt=run.time
    } else if (!profile.reducedVfx && art.waterHunterIceArrow) requestSkillArt('waterHunterIceArrow')
  }
  if (unit.battleId==='H45' && !target.airHeight && (unit.fireLizardStrikeAt??0)<=run.time) {
    unit.fireLizardStrikeAt=run.time+7
    shot.damage=Math.max(shot.damage,battleSkillDamage(unit,'ORDER_DARKNESSDOG'))
    shot.skillLabel='一擊必殺'
  }
  if (unit.sultanaClone === true) shot.skillLabel = '蘇丹娜分身'
  if (unit.lightningArrows) {
    shot.damage = Math.max(shot.damage,battleSkillDamage(unit,'ORDER_LIGHTNING_ARROW'))
    shot.damageKind = 'magic'
    shot.skillLabel = '閃電箭'
  }
  if (unit.multiShot > 1) {
    // 強化弩車：一次射多隻
    const others = run.enemies.filter(enemy => enemy !== target && enemy.hp > 0 && canBasicAttack(unit, enemy) &&
      distance(unit, enemy) <= unit.reach).sort((a, b) => distance(unit, a) - distance(unit, b)).slice(0, unit.multiShot - 1)
    for (const enemy of others) run.shots.push({...shot, target: enemy,
      angle: Math.atan2(aimHeight(enemy) - y, enemy.x - x)})
  }
  if (sprite === 'arrow' && run.pierce && !unit.enemy) {
    shot.flight = {
      dx: Math.cos(angle), dy: Math.sin(angle), travel: 0,
      left: Math.min(unit.reach + 185, Math.hypot(aimX, aimY) + 185),
      maxHits: run.pierce + 1, hit: new Set()
    }
  }
  run.shots.push(shot)
}

function flyPiercingArrow(shot, step) {
  const line = shot.flight
  const advance = Math.min(step, line.left)
  const impacts = []
  for (const enemy of run.enemies) {
    if (enemy.hp <= 0 || line.hit.has(enemy)) continue
    const x = enemy.x - shot.x, y = aimHeight(enemy) - shot.y
    const along = x * line.dx + y * line.dy
    const side = x * line.dy - y * line.dx
    const radius = enemy.boss ? 42 : 25
    if (Math.abs(side) > radius) continue
    const half = Math.sqrt(radius ** 2 - side ** 2)
    if (along + half < 0 || along - half > advance) continue
    impacts.push({enemy, at: Math.max(0, along - half)})
  }
  let travelled = advance
  for (const impact of impacts.sort((a, b) => a.at - b.at)) {
    const prior = line.hit.size
    damage(impact.enemy, shot.damage * .76 ** prior * earthDomainDamage(shot.earthDomainSource,impact.enemy), false, prior ? '穿透' : shot.skillLabel ?? '', shot.basic?.impact, shot.damageKind, shot.element)
    if (impact.enemy.hp > 0) shot.onHit?.(impact.enemy, shot)
    line.hit.add(impact.enemy)
    if (line.hit.size === line.maxHits) {
      travelled = impact.at
      shot.life = 0
      break
    }
  }
  shot.x += line.dx * travelled
  shot.y += line.dy * travelled
  line.travel += travelled
  line.left -= travelled
  if (line.left <= .01) shot.life = 0
}

function announcePickup(id) {
  sound('item')
  const existing = run.pickups.find(entry => entry.id === id && entry.until > run.time)
  run.pickups = [{id, count: (existing?.count ?? 0) + 1, until: run.time + 3},
    ...run.pickups.filter(entry => entry.id !== id && entry.until > run.time)].slice(0, 3)
}

function updatePickupNotices() {
  const notices = get('lootToast')
  if (run.pickups.some(entry => entry.until <= run.time)) {
    run.pickups = run.pickups.filter(entry => entry.until > run.time)
  }
  setHudHidden(notices, mode !== 'play' || !run.pickups.length)
  if (notices.pickups === run.pickups) return
  notices.pickups = run.pickups
  // Retain each icon and live-region row until its pickup really leaves the queue.
  const active = new Set(run.pickups.map(({id}) => String(id)))
  const rows = new Map()
  for (const row of notices.children) rows.set(row.dataset.pickup, row)
  for (const [id, row] of rows) if (!active.has(id)) row.remove()
  run.pickups.forEach(({id, count}, index) => {
    const key = String(id)
    let row = rows.get(key)
    if (!row) {
      row = document.createElement('li')
      row.dataset.pickup = key
      row.append(itemIcon(id), document.createElement('span'))
    }
    const label = row.lastElementChild
    const text = '已入背包 · ' + growth.dropNames[id] + ' ×' + count
    if (label.textContent !== text) label.textContent = text
    const anchor = notices.children[index] ?? null
    if (row !== anchor) notices.insertBefore(row, anchor)
  })
}

function setHudHidden(element, hidden) {
  if (element.hidden !== hidden) element.hidden = hidden
}

function setHudText(id, value) {
  const element = get(id)
  if (element.textContent !== value) element.textContent = value
}

// These four permanent HUD nodes are not rebuilt when battle panels open.
let heroVitalHud
function setHudProgress(meter, max, value) {
  if (meter.max !== max) meter.max = max
  if (meter.value !== value) meter.value = value
}
function updateHeroVitals() {
  if (!heroVitalHud) {
    const readout = get('healthReadout')
    const experience = get('experience')
    const experienceRow = document.createElement('div'), xpReadout = document.createElement('span')
    experienceRow.style.cssText = 'display:grid;grid-template-columns:minmax(0,1fr) 4ch;align-items:center;gap:4px'
    xpReadout.id = 'experienceReadout'
    xpReadout.setAttribute('aria-hidden', 'true')
    xpReadout.style.cssText = 'font:700 10px/1 system-ui,sans-serif;color:#ead7a0;text-align:right;font-variant-numeric:tabular-nums'
    experience.before(experienceRow);experienceRow.append(experience, xpReadout)
    heroVitalHud = {health: get('health'), readout, heading: readout.parentElement,
      experience, xpReadout, levelLabel: get('level')}
  }
  const h = heroVitalHud, maxHp = run.player.maxHp, hp = Math.max(0, Math.min(run.player.hp, maxHp))
  if (h.hp !== hp || h.maxHp !== maxHp) {
    h.hp = hp; h.maxHp = maxHp
    setHudProgress(h.health, maxHp, hp)
    const text = Math.ceil(hp) + ' / ' + Math.ceil(maxHp)
    const low = String(maxHp > 0 && hp / maxHp <= .3)
    if (h.readout.textContent !== text) h.readout.textContent = text
    const spoken = text + (hp <= 0 ? ' · 已倒下' : low === 'true' ? ' · 體力偏低' : '')
    if (h.health.getAttribute('aria-description') !== spoken) h.health.setAttribute('aria-description', spoken)
    if (h.health.dataset.low !== low) h.health.dataset.low = low
    if (h.heading.dataset.low !== low) h.heading.dataset.low = low
  }
  const next = run.nextLevel, xp = Math.max(0, Math.min(run.xp, next))
  if (h.xp !== xp || h.next !== next) {
    h.xp = xp; h.next = next
    setHudProgress(h.experience, next, xp)
    const percent = (next > 0 ? Math.floor(100 * xp / next) : 0) + '%'
    if (h.xpReadout.textContent !== percent) h.xpReadout.textContent = percent
    const spoken = Math.floor(xp) + ' / ' + Math.ceil(next) + ' · ' + percent
    if (h.experience.getAttribute('aria-description') !== spoken) h.experience.setAttribute('aria-description', spoken)
  }
  const level = run.level, career = run.player.divineArcher ? 2 : run.player.hunter ? 1 : 0
  if (h.level !== level || h.career !== career) {
    h.level = level; h.career = career
    const text = (run.player.divineArcher ? '神弓 · ' : run.player.hunter ? '獵人 · ' : '') + 'Lv. ' + level
    if (h.levelLabel.textContent !== text) h.levelLabel.textContent = text
  }
}

const offscreenBossArrows = ['↖', '↑', '↗', '←', '', '→', '↙', '↓', '↘']
function offscreenBossArrow(boss) {
  if (!Number.isFinite(boss.x) || !Number.isFinite(boss.y)) return ''
  const x = boss.x - camera.x, y = boss.y - camera.y - (boss.airHeight ?? 0)
  const column = x < 0 ? 0 : x > canvas.width ? 2 : 1
  const row = y < 0 ? 0 : y > canvas.height ? 2 : 1
  return offscreenBossArrows[row * 3 + column]
}

const bossHudParts = new WeakMap()
const bossDirectionWords = {'↖':'左上','↑':'上','↗':'右上','←':'左','→':'右','↙':'左下','↓':'下','↘':'右下'}
let battleClockSecond, battleClockCaption
function battleClockText(second) {
  if (second !== battleClockSecond) {battleClockSecond = second; battleClockCaption = clockText(second)}
  return battleClockCaption
}
function updateHud() {
  const chapter = activeChapter()
  updateHeroVitals()
  const report=get('reportNow'), training=levelLessonBattle(), trainingReady=training&&canSettleTraining()
  setHudHidden(report, mode !== 'play' || (!run.questReady&&!trainingReady))
  const reportLabel=trainingReady?'結算練習':'覆命'
  if(report.textContent!==reportLabel)report.textContent=reportLabel
  const boss = run.finalBoss ?? run.storyBoss, bossBar = get('bossBar')
  setHudHidden(bossBar, mode !== 'play' || !boss || boss.hp <= 0)
  if (!bossBar.hidden) {
    const ratio = clamp(boss.hp / boss.maxHp, 0, 1)
    // Keep real, surviving slivers visible to players: don't report 0% until defeated.
    const percent = Math.ceil(ratio * 100)
    let parts = bossHudParts.get(bossBar)
    if (!parts) {
      const meter = bossBar.querySelector('b')
      parts = {caption: bossBar.querySelector('span'), meter, fill: meter.firstElementChild, ratio: undefined}
      bossHudParts.set(bossBar, parts)
    }
    const {caption, meter, fill} = parts
    const name = '首領 · ' + boss.name
    const arrow = offscreenBossArrow(boss)
    const direction = bossDirectionWords[arrow] || ''
    const description = direction ? '首領在畫面外，方向：' + direction : ''
    if (meter.getAttribute('aria-description') !== description) meter.setAttribute('aria-description', description)
    const text = name + ' · ' + percent + '%' + (arrow ? ' · 畫面外 ' + arrow + ' ' + direction : '')
    if (caption.textContent !== text) caption.textContent = text
    if (meter.getAttribute('aria-label') !== name) {
      meter.setAttribute('role', 'progressbar')
      meter.setAttribute('aria-label', name)
      meter.setAttribute('aria-valuemin', '0')
      meter.setAttribute('aria-valuemax', '100')
    }
    if (meter.getAttribute('aria-valuenow') !== String(percent)) meter.setAttribute('aria-valuenow', String(percent))
    if (parts.ratio !== ratio) {
      parts.ratio = ratio
      const width = (ratio * 100).toFixed(1) + '%'
      if (fill.style.width !== width) fill.style.width = width
    }
  }
  const pendingButton = get('upgradeNow'), pending = run.pendingUpgrades ?? 0
  setHudHidden(pendingButton, !pending)
  if (pending && pendingButton.textContent !== '強化 ×' + pending) pendingButton.textContent = '強化 ×' + pending
  const sec = run.practice ? Math.max(0,Math.ceil(practiceSeconds-run.time)) : freeField ? Math.max(0, Math.ceil(chapter.duration - run.time)) : Math.floor(run.time)
  setHudText('clock', freeField && run.time >= chapter.duration
    ? run.finalBoss?.hp > 0 ? '首領戰' : chapter.coast ? '等候船長' : battleClockText(sec)
    : battleClockText(sec))
  let marks = 0
  for (const mark of run.marks) if (mark.active) marks++
  const cart = run.escort
  const contractIndex=activeContractLantern(chapter,run.storyBoss)
  const objective = cart ? cart.situation + ' · 車身 ' + Math.ceil(100 * cart.hp / cart.maxHp) + '%' + (chapter.goal ? ' · 擊倒 ' + Math.min(chapter.goal, run.kills) + '/' + chapter.goal : '')
    : contractIndex>=0 ? ((contractIndex===0 ? '西' : '東')+'燈已亮 · '+(insideContractLantern(chapter,contractIndex) ? '護契頭目已失去護罩' : '企入光圈，回復全隊輸出'))
    : run.dispatch ? (run.dispatch.outcome==='escaped' ? '斥候已報信 · 擊退備戰頭目' : run.dispatch.outcome==='intercepted' ? '已截停斥候 · 突襲內城頭目' : '追截報信斥候 · 唔好俾佢跑到出口')
    : run.twinGate && run.twinGate.defeated<2 ? (run.twinGate.defeated===1 ? '雙守衛 1 / 2 · 剩低嘅守衛已強化' : '雙守衛 0 / 2 · 先削弱兩隻再收尾')
    : run.reactiveArmor && !run.reactiveArmor.done ? (run.reactiveArmor.lastKind === 'physical' ? '轉甲守衛 · 而家抗物理，試用法術' : run.reactiveArmor.lastKind === 'magic' ? '轉甲守衛 · 而家抗法術，試用物理' : '擊倒轉甲守衛 · 交替用物理同法術')
    : run.lureSeal && !run.lureSeal.done ? (run.lureSeal.broken ? '熔殼已破 · 擊倒熔岩蟹' : run.lureSeal.tracking ? '熔岩蟹追緊你 · 引佢踩入鎮印' : '走近熔岩蟹 · 引佢追你')
    : shoreCrewPhase() ? (questStatus(run.hunt).done?'船員討伐已達標 · 回營向盧恩覆命':'西海岸 · '+huntSummary(run.hunt)+' · 船長屬下一課')
    : run.shoreCaptain ? shoreCaptainHint()
    : run.wokouTrail ? wokouTrailHint()
    : run.northPass ? northPassHint()
    : run.hearingTraffic ? hearingTrafficHint()
    : run.riftCoil ? riftCoilHint(chapter)
    : run.riftSample ? riftSampleHint(chapter)
    : run.riftWind ? riftWindHint(chapter)
    : run.riftEcho ? riftEchoHint(chapter)
    : run.riftBeam ? riftBeamHint()
    : run.riftPulse ? riftPulseHint()
    : run.treatyCharge ? treatyChargeHint(chapter)
    : run.rockfallSurvey ? rockfallSurveyHint(chapter)
    : run.signalCrossing ? signalCrossingHint(chapter)
    : run.supplyChoice ? supplyChoiceHint(chapter)
    : run.cargoSort ? cargoSortHint(chapter)
    : run.compassPosts ? compassPostsHint()
    : run.sealRelay ? sealRelayHint()
    : run.sluiceGauge ? sluiceGaugeHint()
    : run.echoSurvey ? echoSurveyHint()
    : run.realmPuzzle ? realmPuzzleHint()
    : run.studyDrill ? studyDrillHint()
    : run.surveyRope ? surveyRopeHint(chapter)
    : run.bridgeRepair ? bridgeRepairHint(chapter)
    : run.counterweight ? (run.counterweight.seated ? "地台已落鎖 · 擊退首領" : "行近石配重，推去綠圈地台")
    : run.watchfield ? watchfieldHint()
    : run.vents ? ventControlHint(chapter)
    : run.diversion ? diversionHint(chapter)
    : run.surge ? surgeHint()
    : run.coldRescue ? coldRescueHint(chapter)
    : run.wards ? wardHint()
    : run.gatePuzzle ? gateHint(chapter)
    : run.testimony ? testimonyHint(chapter)
    : run.cargo ? ({chase:'截住運貨天狗',dropped:'拾起跌低嘅貨袋',carried:'帶貨袋返南面交收點',returned:'貨袋已交還'})[run.cargo.phase]
    : run.coastMission ? chapter.objective + ' ' + marks + '/' + run.marks.length +
    (chapter.goal ? ' · 擊倒 ' + Math.min(chapter.goal, run.kills) + '/' + chapter.goal : '')
    : chapter.sentries ? '守關精英 ' + run.sentriesDefeated + '/' + chapter.sentries.length
    : chapter.goal ? '擊倒 ' + Math.min(chapter.goal, run.kills) + '/' + chapter.goal
      : (chapter.river ? '點亮烽火 ' : '調查哨塔 ') + run.marks.filter(m => m.active).length + '/' + run.marks.length
  const state = run.bossSpawned ? (run.bossBeaten ? '首領已擊敗' : '首領已出場')
    : (run.coastMission || run.secondTrial) && !objectiveMet(chapter) ? (run.secondTrial ? '擊倒敵人引出狂虎' : cart ? (chapter.escortLabel ? '護送到路站引出首領' : '護送入倉引出頭目') : chapter.sourceMap ? '完成目標引出首領' : '完成目標引出船長')
      : '首領倒數 ' + Math.max(0, Math.ceil(chapter.wait - run.time)) + ' 秒'
  const huntWave = freeField ? Math.max(0, run.survival.wave) : 0
  const huntBoss = freeField && run.finalBoss?.hp > 0
  let warning = false, sweepWarning = false, huntElite = false
  // One pass: charge outranks sweep, and practice uses neither warning nor the elite status.
  if (!run.practice) for (const enemy of run.enemies) {
    if (enemy.rush?.phase === 'windup') { warning = true; break }
    if (!sweepWarning && enemy.sweep?.phase === 'windup') sweepWarning = true
    if (freeField && !huntBoss && !sweepWarning && !huntElite && enemy.elite && enemy.hp > 0) huntElite = true
  }
  const huntThreat = freeField && (huntBoss ? '首領在場' : huntElite ? '精英在場' : survivalWaves[huntWave].label)
  // Resolve the priority before touching the visible HUD; the door prompt otherwise replaced the wave text every frame.
  const nearbyGate = !warning && !sweepWarning ? nightmarePass() : null
  const gateInRange = nearbyGate && Math.hypot(run.player.x-nearbyGate.x,run.player.y-nearbyGate.y) <= 79
  const gateLocked = gateInRange && (nearbyGate.hideout || nearbyGate.ryungsan || nearbyGate.underworld) && nearbyGate.minLevel > grade(growth.experience,profile.heroExperience)
  const doorHint = gateLocked ? (nearbyGate.underworld ? '幽冥界石門' : nearbyGate.ryungsan ? '隆山石門' : '藏身處石門') + ' · 主角需 Lv.' + nearbyGate.minLevel : gateInRange ?
    (run.nightPassLatch ? '石門 · 先走出圓圈再返回' : '石門 · 踏入標記片刻，再確認是否換層') : ''
  setHudText('hint', doorHint || (run.practice ? (run.practice.type==='air'?'對空靶':'地面靶') + ' · 累積傷害 ' + run.practice.damage.toLocaleString('zh-HK') : freeField
    ? (warning ? '頭目準備衝鋒' : sweepWarning ? '離開船長紅圈' :
      (run.wokouTrail||run.shoreCaptain||shoreCrewPhase() ? objective : '第 ' + (huntWave + 1) + '/' + survivalWaves.length + ' 波 · ' + huntThreat + ' · 擊倒 ' + run.kills) +
      (training ? ' · 結算可達 Lv. '+Math.min(5,levelLessonAfterRetreat())+'／5'+(trainingReady?' · 可結算回營':'') : '')+
      (run.sideHunt ? ' · ' + huntSummary(growth.sideQuest, profile.sideCounts) :
        run.hunt ? ' · ' + huntSummary(run.hunt) : ''))
    : warning ? '督守準備衝鋒 · ' + objective : sweepWarning ? '離開船長紅圈 · ' + objective : objective + ' · ' + state))
  const toast = get('battleToast')
  setHudHidden(toast, mode !== 'play' || !run.toast || run.time >= run.toast.until)
  if (!toast.hidden && toast.textContent !== run.toast.line) toast.textContent = run.toast.line
  updatePickupNotices()
  updateFieldSquad()
}

function movement() {
  const x = +(keys.has('d') || keys.has('arrowright')) - +(keys.has('a') || keys.has('arrowleft'))
  const y = +(keys.has('s') || keys.has('arrowdown')) - +(keys.has('w') || keys.has('arrowup'))
  // Normalize first so holding two directions cannot make precision movement faster.
  if(mode==='play' && keys.has('shift') && !pointer && (x || y)){
    const pace=.55/Math.hypot(x,y)
    return [x*pace,y*pace]
  }
  return [x+(pointer?.dx??0),y+(pointer?.dy??0)]
}

function stepBattleFrame(elapsed) {
  // Process foreground stalls in bounded slices without dropping time or speeding up individual physics steps.
  // Visibility changes pause battle separately. Very long stalls are not played back in a single frame.
  if (!Number.isFinite(elapsed) || elapsed <= 0 || elapsed > .5) return
  let remaining = elapsed
  for (let step = 0; step < 12 && remaining > 1e-9 && mode === 'play'; step++) {
    const slice = Math.min(.045, remaining)
    update(slice)
    remaining -= slice
  }
  // This is presentation only; don't repeat DOM work for each simulation substep.
  if (mode === 'play' && run) updateHud()
}

function tickFasten(unit) {
  const cast = unit.fastenPending
  if (!cast) return
  const {target} = cast
  if (unit.hp <= 0 || unit.downedAt != null || !run.enemies.includes(target) ||
      target.hp <= 0 || target.airHeight || distance(unit,target) > cast.range) {
    delete unit.fastenPending
    return
  }
  if (run.time < cast.at) return
  delete unit.fastenPending
  if (target.invulnerableUntil > run.time) return
  const duration = target.boss ? 3 : 5
  stopEnemy(target, duration)
  target.invulnerableUntil = run.time + duration
  unit.lockedUntil = run.time + duration
  unit.lockAction = 'idle'
  unit.attack = null
  run.skillBursts.push({x: target.x, y: target.y, attach: target, kind: 'statusRing', color: '#ff9ad5', radius: 34, start: run.time, duration})
  run.skillBursts.push({x: unit.x, y: unit.y, attach: unit, kind: 'statusRing', color: '#ff9ad5', radius: 26, start: run.time, duration})
}

function update(dt) {
  if (run.practice) dt = Math.min(dt, Math.max(0,practiceSeconds - run.time))
  const chapter = activeChapter()
  const {player, allies} = run
  run.time += dt
  tickMyeongwangShares()
  for (const ally of allies) if (ally.fastenPending) tickFasten(ally)
  for (const ally of allies) if (ally.talentRegen && ally.hp > 0 && ally.hp < ally.maxHp) {
    ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * ally.talentRegen * dt)
  }
  const born = []
  run.summons = run.summons.filter(clone => {
    const slain = clone.hp != null && clone.hp <= 0
    if (run.time < clone.until && !slain && ((clone.sultanaClone !== true && !clone.nativePrimalFire) || clone.summoner.hp > 0)) return true
    if (slain && clone.splits) born.push(...splitPanda(clone))
    if (clone.charmedBy?.skillReadyAt) clone.charmedBy.skillReadyAt.ORDER_TEMPTATION_MEESIL = run.time + 20 * (clone.charmedBy.skillRecovery ?? 1)
    run.skillBursts.push(slain&&clone.frostTiger
      ? {x:clone.x,y:clone.y,kind:'damunTigerDown',start:run.time,duration:1.995}
      : {x:clone.x,y:clone.y,kind:'cloneVanish',start:run.time,duration:.48})
    return false
  })
  run.summons.push(...born)
  for (const unit of [player, ...allies]) {
    if (unit.hpBoost && run.time >= unit.hpBoost.until) {
      unit.maxHp = Math.round(unit.maxHp / unit.hpBoost.factor)
      unit.hp = Math.min(unit.hp, unit.maxHp)
      unit.hpBoost = null
    }
    if (unit.shield && run.time >= unit.shield.until) unit.shield = null
  }
  const [dx, dy] = movement()
  const step = run.speed * dt * (run.coldRescue?.warm <= 0 && !run.bossSpawned ? .72 : 1) * (muddy(chapter, player.x, player.y) ? .59 : 1) / Math.max(1, Math.hypot(dx, dy))
  if (pushCounterweight(chapter,dx*step,dy*step)) shift(player, dx * step, dy * step, chapter, !player.attack)
  if(tickNightmarePass(dt))return
  if(run.hearingTraffic||run.northPass){
    camera.x += (player.x-canvas.width/2-camera.x)*Math.min(1,dt*7)
    camera.y += (player.y-canvas.height/2-camera.y)*Math.min(1,dt*7)
    if(run.northPass)tickNorthPass(dt);else tickHearingTraffic(dt)
    return
  }
  for (const fire of run.hostileFires) {
    if (fire.extinguished || run.time < fire.at || distance(player, fire) > fire.radius) continue
    damage(player, 7, false, '灼燒', 'hit', 'magic')
    fire.at = run.time + .9
  }
  tickHunterTrap(player)
  if (!tickAttack(player, dt) && player.cooldown <= 0) {
    const target = closest(player, run.enemies, player.reach)
    if (target) startAttack(player, target)
  }
  for (const ally of allies) {
    if (ally.hp > 0 || ally.downedAt != null) continue
    ally.downedAt = run.time
    ally.attack = null
    setAction(ally, 'idle')
    showBattleToast(growth.units[ally.battleId].name + ' 倒下', '12 秒後歸隊')
  }
  for (const ally of allies) {
    if (ally.downedAt == null || run.time < ally.downedAt + 12) continue
    ally.downedAt = null
    ally.hp = Math.round(ally.maxHp * .6)
    ally.x = player.x + (Math.random() - .5) * 60
    ally.y = player.y + (Math.random() - .5) * 40
    run.skillBursts.push({x: ally.x, y: ally.y, radius: 40, kind: 'promotion', start: run.time, duration: .6})
  }
  for (const ally of [...allies.filter(unit => unit.downedAt == null), ...run.summons]) {
    if (ally.hp <= 0) continue
    tickTraitPurification(ally)
    if (ally.lockedUntil > run.time) { setAction(ally, ally.lockAction ?? 'idle'); continue }
    tickFireWolf(ally)
    tickDochulVortex(ally)
    tickHangsamRing(ally)
    if (ally.fixed) {
      // 弩車：原地唔郁，射程內有怪就射
      if (tickAttack(ally, dt)) continue
      const aim = closest(ally, run.enemies, ally.reach, enemy => canBasicAttack(ally, enemy))
      if (aim && ally.cooldown <= 0) startAttack(ally, aim)
      else setAction(ally, 'idle')
      continue
    }
    const separation = distance(ally, player)
    if (separation > regroupDistance) ally.returning = true
    if (ally.returning && separation <= stopRegroupDistance) {
      ally.returning = false
      ally.patrolAt = run.time + .75
    }
    if (ally.zaiChannel && chiyomeChannelActive(ally.zaiChannel)) { setAction(ally, 'idle'); continue }
    if (ally.returning) {
      ally.attack = null
      ally.patrolGoal = null
      steer(ally, player, 219 * (ally.mobility ?? 1) * (twinBladeFrenzy(ally) ? 2 : 1) + (ally.gearSpeed ?? 0), dt, chapter)
      continue
    }
    if (tickAttack(ally, dt)) continue
    if (ally.cooldown <= 0) {
      for (const ability of ally.abilities ?? []) {
        const recalling = ability.order === 'ORDER_GS_HANGSAM_HWAMUSIN_RECALL' && activeFireGuardian(ally)
        if (!recalling && run.time < (ally.skillReadyAt[ability.order] ?? 0)) continue
        const target = troopSkillTarget(ally, ability)
        if (!target) continue
        startAttack(ally, target, ability)
        break
      }
      if (ally.attack) continue
    }
    const target = closest(ally, run.enemies, ally.reach, enemy => canBasicAttack(ally, enemy))
    if (target) {
      if (ally.cooldown <= 0) startAttack(ally, target)
      else setAction(ally, 'idle')
    } else moveAlly(ally, player, chapter, dt)
  }
  if (freeField) updateSurvivalWaves(chapter)
  else if (run.time >= run.nextWave) {
    const count = run.coastMission ? (run.bossSpawned ? 1 : 2) : 2 + (run.time > 28 ? 1 : 0) + (stageIndex === 2 ? 1 : 0)
    for (let n = 0; n < count && run.enemies.length < (run.coastMission ? 18 : 38); n++) spawn(chapter)
    run.nextWave = run.time + (run.coastMission ? 3.0 : Math.max(1.65, 2.7 - run.time * .008 - stageIndex * .19))
  }
  tickEscort(player, dt)
  tickRiftEcho(chapter,dt)
  tickRiftWind(chapter,dt)
  tickRiftSample(chapter,dt)
  if (!freeField && !run.bossSpawned && run.time >= chapter.wait) {
    if (!run.coastMission && !run.secondTrial) run.bossSpawned = spawn(chapter, true)
    else if (chapter.riftCoil || objectiveMet(chapter)) {
      const sprite = expeditionMonsters[chapter.bossCode]
      loadMercenaryArt(sprite)
      const rushBoss = run.secondTrial || Boolean(chapter.escort)
      const alerted = run.dispatch?.outcome==='escaped'
      const supplyCut = run.supplyChoice?.picked===0, barricaded = run.supplyChoice?.picked===1
      const health = Math.round(chapter.bossHealth*(alerted ? 1.25 : supplyCut ? chapter.supplyChoice.hpRate : 1))
      run.storyBoss = makeActor(sprite, ...chapter.bossAt, {enemy: true, boss: true, monsterCode: chapter.bossCode,
        name: chapter.bossName, airHeight: chapter.bossAirHeight ?? 0, hp: health, maxHp: health, damage: chapter.bossDamage,
        reach: 59, speed: 88, canRush: rushBoss, rushAt: run.time + 2,
        sweepAt: rushBoss || chapter.surgeEncounter || chapter.treatyCharge || chapter.riftPulse || chapter.riftBeam || chapter.riftEcho || chapter.riftWind || chapter.riftSample || chapter.riftCoil || barricaded ? null : run.time + 1.5, scale: 1.3})
      run.enemies.push(run.storyBoss)
      run.bossSpawned = true
      showBattleToast(run.secondTrial ? '試煉首領現身' : chapter.sourceMap ? '首領現身' : chapter.escort ? '倭寇頭目現身' : '船長現身', chapter.bossName)
    }
  }
  tickTreatyCharge(chapter)
  tickRiftPulse(chapter)
  tickRiftBeam(chapter)
  tickRiftCoil(chapter)
  run.iceWalls = run.iceWalls.filter(wall => run.time < wall.until)
  for (const enemy of run.enemies) {
    if (enemy===run.storyBoss && (run.riftBeam?.active || run.riftBeam?.recoverUntil>run.time)) continue
    if (enemy===run.storyBoss && (run.riftPulse?.active || run.riftCoil?.active)) continue
    if (enemy===run.storyBoss && run.treatyCharge && (run.treatyCharge.active || run.treatyCharge.recoverUntil>run.time)) continue
    const basicOnly = enemy.taunter?.hp > 0 && run.time < enemy.tauntBasicUntil
    if (enemy.practiceDummy || enemy.hp <= 0 || run.time < (enemy.stunnedUntil ?? 0) ||
        (!basicOnly && (tickBossRush(enemy, player, chapter, dt) || tickCaptainSweep(enemy, player))) ||
        tickAttack(enemy, dt)) continue
    if (enemy === run.dispatch?.runner) {
      if (run.dispatch.outcome) continue
      const [x,y]=chapter.dispatch.exit
      steer(enemy,{x,y},enemy.speed,dt,chapter)
      if (Math.hypot(enemy.x-x,enemy.y-y)<=chapter.dispatch.radius) {
        run.dispatch.outcome='escaped'
        // Leaving combat is not a kill and yields no XP/loot.
        enemy.hp=0
        showBattleToast('斥候走甩咗','頭目體力增加 25%')
      }
      continue
    }
    if (enemy === run.lureSeal?.guard && !run.lureSeal.broken) {
      const task=chapter.lureSeal,r=run.lureSeal
      const near=distance(enemy,player)
      if (near<=task.lureRange) r.tracking=true
      if (!r.tracking) setAction(enemy,'idle')
      else if (near>enemy.reach) steer(enemy,player,enemy.speed,dt,chapter)
      else if (enemy.cooldown<=0) startAttack(enemy,player)
      else setAction(enemy,'idle')
      if (Math.hypot(enemy.x-task.at[0],enemy.y-task.at[1])<=task.radius) {
        r.broken=true
        showBattleToast('鎮印破開熔殼','而家可以攻擊熔岩蟹')
      }
      continue
    }
    if (enemy.bridgeShooter) { setAction(enemy,"idle"); continue }
    if (enemy === run.diversion?.keeper && !run.diversion.taken) {
      const task = chapter.ledgerDiversion
      const [x,y] = run.diversion.until > run.time ? task.bell : task.post
      const point = {x,y}
      if (distance(enemy,point) > 11) steer(enemy,point,enemy.speed,dt,chapter)
      else if (distance(enemy,player) <= enemy.reach && enemy.cooldown <= 0) startAttack(enemy,player)
      else setAction(enemy,'idle')
      continue
    }
    if (enemy === run.storyBoss && run.surge?.active) continue
    if (enemy.cargoCarrier) {
      const route = chapter.cargo.route
      const [x,y] = route[enemy.cargoLeg]
      if (Math.hypot(enemy.x-x,enemy.y-y) < 9) enemy.cargoLeg = (enemy.cargoLeg+1) % route.length
      const [tx,ty] = route[enemy.cargoLeg]
      steer(enemy,{x:tx,y:ty},enemy.speed,dt,chapter)
      continue
    }
    if (enemy.sentry && distance(enemy, player) > 255) { setAction(enemy, 'idle'); continue }
    // 近身嘅傭兵會被纏住；首領照追主角
    let prey = player
    // ATB_ATTACKAIR is retained for I10 and P102; their ground-only neighbors skip flying targets.
    const nativeGroundBasic = nativeGroundOnlyBasic(enemy)
    const taunted = !nativeTauntImmune(enemy) && enemy.taunter && enemy.taunter.hp > 0 && run.time < enemy.tauntUntil && (!nativeGroundBasic || !enemy.taunter.airHeight)
    if (taunted) prey = enemy.taunter
    else if (!enemy.boss) {
      const guard = closest(enemy, [...run.allies, ...run.summons], Math.min(distance(enemy, player), enemy.reach + 70),
        ally => ally.hp > 0 && ally.downedAt == null && !(ally.stealthUntil > run.time) && (!nativeGroundBasic || !ally.airHeight))
      if (guard) prey = guard
    }
    if ((nativeGroundBasic && prey.airHeight) || run.iceWalls.some(wall => distance(enemy, wall) <= wall.radius && distance(prey, wall) > wall.radius)) {
      setAction(enemy, 'idle')
    } else if (distance(enemy, prey) > enemy.reach) steer(enemy, prey, enemy.speed, dt, chapter)
    else if (enemy.cooldown <= 0 && !(enemy.silencedUntil > run.time)) startAttack(enemy, prey)
    else setAction(enemy, 'idle')
  }
  for (const shot of run.shots) {
    if (shot.line) {
      flySkillLine(shot, (shot.sprite === 'garudaFlight' ? 395 : 445) * dt)
      continue
    }
    if (shot.arc) {
      flyArc(shot)
      continue
    }
    if (shot.sprite === 'novaBolt' && !shot.basic) {
      flyNovaBolt(shot, 385 * dt)
      continue
    }
    if (shot.flight) {
      flyPiercingArrow(shot, 520 * dt)
      continue
    }
    const aim = {x: shot.target.x, y: aimHeight(shot.target)}
    const speed = shot.hunterSpeed ?? shot.basic?.speed ?? (shot.sprite === 'thunderMissile' ? 690 : 505)
    if (shot.waterIceTrailAt!=null && shot.waterIceTrailAt<=run.time && !profile.reducedVfx) {
      shot.waterIceTrailAt=run.time+.06
      if (art.waterHunterIceTail?.bitmaps) run.skillBursts.push({x:shot.x,y:shot.y,kind:'waterHunterIceTail',start:run.time,duration:.28})
      else if (art.waterHunterIceTail) requestSkillArt('waterHunterIceTail')
    }
    const length = distance(shot, aim), step = speed * dt
    if (length > .01) shot.angle = Math.atan2(aim.y - shot.y, aim.x - shot.x)
    if (length < step) {
      if (shot.enemyBasic && shot.target.stealthUntil > run.time) { shot.life = 0; continue }
      const critical = shot.sprite === 'stone' && run.critChance > 0 && Math.random() < run.critChance
      const stab = shot.sprite === 'stabFlight', flame = shot.sprite === 'flameSting'
      if (shot.sprite === 'thunderMissile' && !shot.basic) landThunderArrow(shot)
      else {
        const {impact, impactTime, impactFrames} = shot.basic ?? {}
        if (impact && shot.target.hp > 0) {
          run.hits.push({x: aim.x, y: aim.y, sprite: impact, frames: impactFrames,
            time: impactTime, duration: impactTime, scale: 1})
        }
        const damageAmount = shot.damage * (shot.target.divineTrapUntil > run.time ? 1 + (shot.trapDamageBonus ?? 0) / 100 : 1)
        damage(shot.target, damageAmount * earthDomainDamage(shot.earthDomainSource,shot.target), critical, shot.skillLabel ?? (shot.hunterTrail ? '三連箭' : stab ? '刺擊術' : flame ? '火焰刺擊術' : ''),
          stab ? 'stabImpact' : impact === undefined ? 'hit' : null, shot.damageKind, shot.element)
        if (shot.onHit && shot.target.hp > 0) shot.onHit(shot.target, shot)
        if (flame) {
          // 原作：命中後目標身上爆火（KIND_SMOKE_FIRE，0-5 格，加亮混色）
          run.skillBursts.push({x: aim.x, y: aim.y + 10, kind: 'flameHit', start: run.time, duration: .55})
          for (const enemy of run.enemies) {
            if (enemy !== shot.target && enemy.hp > 0 && !enemy.airHeight && distance(enemy, shot.target) < 48) {
              damage(enemy, shot.damage * .5 * earthDomainDamage(shot.earthDomainSource,enemy), false, '', 'hit', shot.damageKind, shot.element)
            }
          }
        }
      }
      if (shot.basic?.halt && shot.target.hp > 0 && !shot.target.boss) stopEnemy(shot.target, .45)
      if (shot.sprite === 'stone') {
        for (const enemy of run.enemies) {
          if (enemy !== shot.target && Boolean(enemy.airHeight) === Boolean(shot.target.airHeight) &&
            distance(enemy, shot.target) < run.splash) damage(enemy, shot.damage * .82, false, '', 'hit', shot.damageKind, shot.element)
        }
      }
      shot.life = 0
    }
    else { shot.x += Math.cos(shot.angle) * step; shot.y += Math.sin(shot.angle) * step; shot.life -= dt }
  }
  tickTroopEffects()
  run.shots = run.shots.filter(shot => shot.life > 0)
  run.enemies = run.enemies.filter(enemy => enemy.hp > 0)
  for (const unit of [player, ...allies, ...run.summons, ...run.enemies]) { unit.clock += dt; unit.cooldown -= dt }
  animateHitsAndDeaths(dt)
  run.skillBursts = run.skillBursts.filter(burst => run.time - burst.start < burst.duration)
  for (const number of run.damageNumbers) number.time -= dt
  run.damageNumbers = run.damageNumbers.filter(number => number.time > 0)
  run.gems = run.gems.filter(gem => {
    const range = distance(player, gem)
    if (range <= 16) {
      run.xp += gem.amount
      if (gem.heal && player.hp > 0) player.hp = Math.min(player.maxHp, player.hp + gem.heal)
      return false
    }
    if (range <= run.gather) {
      gem.x += (player.x - gem.x) / range * 238 * dt
      gem.y += (player.y - gem.y) / range * 238 * dt
    }
    return true
  })
  run.lootVisuals = run.lootVisuals.filter(item => run.time < item.until)
  tickEchoSurvey(chapter)
  tickSluiceGauge(chapter,dt)
  tickSealRelay(chapter,dt)
  tickCompassPosts(chapter)
  tickCargoSort(chapter)
  tickSignalCrossing(chapter)
  tickRockfallSurvey(chapter)
  tickSupplyChoice(chapter,dt)
  tickRealmPuzzle(chapter)
  tickStudyDrill(chapter,dt)
  tickSurveyRope(chapter)
  tickBridgeRepair(chapter)
  tickCounterweight(chapter)
  tickWatchfield(chapter, dt)
  tickVentControl(chapter)
  tickDiversion(chapter)
  tickSurgeEncounter()
  tickColdRescue(chapter, dt)
  tickWardLanterns()
  tickGatePuzzle(chapter)
  tickTestimony(chapter, dt)
  if (run.cargo?.phase === 'dropped' && distance(player,run.cargo.drop) < 42) {
    run.cargo.phase = 'carried'
    showBattleToast('已拾取貨袋', '帶去南面交收點')
  } else if (run.cargo?.phase === 'carried' && Math.hypot(player.x-chapter.cargo.exit[0],player.y-chapter.cargo.exit[1]) < 46) {
    run.cargo.phase = 'returned'
    showBattleToast('貨袋已交還', '小心攔路首領')
  }
  if (chapter.waterHold) {
    for (const [i, mark] of run.marks.entries()) {
      const fire = run.hostileFires[i]
      if (fire.extinguished) {
        mark.active = true
        continue
      }
      mark.waterTime = distance(player, mark) < 48 ? (mark.waterTime ?? 0) + dt : 0
      if (mark.waterTime >= chapter.waterHold) {
        mark.active = true
        fire.extinguished = true
        run.skillBursts.push({x:fire.x,y:fire.y,kind:'extinguish',start:run.time,duration:1.438})
        showBattleToast('火場已熄滅', chapter.objective)
      }
    }
  } else if (chapter.orderedMarks) {
    const next = run.marks.find(mark => !mark.active)
    if (next && distance(player, next) < 48) {
      next.active = true
      showBattleToast('已核對暗號 ' + (run.marks.indexOf(next) + 1), chapter.objective)
    }
  } else {
    for (const mark of run.marks) if (distance(player, mark) < 48) mark.active = true
  }
  camera.x += (player.x - canvas.width / 2 - camera.x) * Math.min(1, dt * 7)
  camera.y += (player.y - canvas.height / 2 - camera.y) * Math.min(1, dt * 7)
  if (!run.isolated && player.hp <= 0 && profile.mall.phoenix > 0) {
    profile.mall.phoenix -= 1
    player.hp = player.maxHp
    save()
    showBattleToast('不死鳥羽毛', '主角原地復活 · 剩餘 ' + profile.mall.phoenix)
  }
  if (run.practice && run.time >= practiceSeconds) complete(true)
  else if (player.hp <= 0 || run.escort?.hp <= 0 || run.bridgeRepair?.hp <= 0) complete(false)
  else if (freeField ? run.finalBossDown || (!chapter.coast && run.time >= chapter.duration && !run.finalBoss) : run.bossBeaten && objectiveMet(chapter)) complete(true)
  else if (run.xp >= run.nextLevel) levelUp()
}

function animateHitsAndDeaths(dt) {
  for (const hit of run.hits) hit.time -= dt
  run.hits = run.hits.filter(hit => hit.time > 0)
  for (const fallen of run.fallen) fallen.death.remaining -= dt
  run.fallen = run.fallen.filter(fallen => fallen.death.remaining > 0)
}

function frame(name, index, x, y, scale = 1, flip = false, surface = ctx) {
  const atlas = art[name], crop = atlas.frames[index]
  if (!crop) return
  if (atlas.lazy && !atlas.bitmaps) {
    frame('mercenaryPreview', name, x, y - 35, scale * 1.3, flip, surface)
    return
  }
  if (atlas.skillLazy) {
    skillArtUsed.add(name)
    if (!atlas.bitmaps) { requestSkillArt(name); return }
  }
  const [page, sx, sy, w, h, fx, fy] = crop
  if (!w || !h || !atlas.bitmaps?.[page]) return
  const [ax, ay] = atlas.anchor
  // 畫面外嘅唔畫（只限主畫布）
  if (surface === ctx && (x || y)) {
    const left = flip ? x - (fx - ax + w) * scale : x + (fx - ax) * scale, top = y + (fy - ay) * scale
    if (left > canvas.width + 40 || top > canvas.height + 40 || left + w * scale < -40 || top + h * scale < -40) return
  }
  if (!flip) {
    // 唔使反轉就直接計位置畫，慳返 save/translate/restore
    surface.drawImage(atlas.bitmaps[page], sx, sy, w, h, x + (fx - ax) * scale, y + (fy - ay) * scale, w * scale, h * scale)
    return
  }
  if (surface === ctx && (x || y)) {
    // 主畫布平時冇變形，反轉用 setTransform 直接畫，慳返 save/restore
    surface.setTransform(-scale, 0, 0, scale, x, y)
    surface.drawImage(atlas.bitmaps[page], sx, sy, w, h, fx - ax, fy - ay, w, h)
    surface.setTransform(1, 0, 0, 1, 0, 0)
    return
  }
  surface.save()
  surface.translate(x, y)
  surface.scale(-scale, scale)
  surface.drawImage(atlas.bitmaps[page], sx, sy, w, h, fx - ax, fy - ay, w, h)
  surface.restore()
}

function drawTroopForm(id, sprite, index, x, y, scale, flip, pose, surface = ctx) {
  const look = promotionLooks[id]
  const preview = look && growth.units[id].visualPreview
  if (!preview) { frame(sprite, index, x, y, scale, flip, surface); return }

  const atlas = art[sprite], crop = atlas.frames[index]
  if (!crop) return
  const size = scale * look.scale
  const shoulder = clamp(crop[6] - atlas.anchor[1] + crop[4] * .32, -64, -38)
  const tail = Math.min(-14, shoulder + look.length)
  const sway = Math.sin(pose * .76) * 3
  const half = look.width / 2
  surface.save()
  surface.translate(x, y)
  surface.scale(flip ? -size : size, size)
  surface.fillStyle = look.cloth
  surface.strokeStyle = look.color
  surface.lineWidth = 2
  surface.lineJoin = 'round'
  surface.beginPath()
  surface.moveTo(-half + 5, shoulder)
  surface.quadraticCurveTo(0, shoulder - 8, half - 5, shoulder)
  surface.lineTo(half + 6 + sway, tail - 3)
  surface.lineTo(sway, tail - (id === 'U30' ? 10 : 2))
  surface.lineTo(-half - 6 + sway, tail)
  surface.closePath()
  surface.fill()
  surface.stroke()
  surface.restore()
  surface.save()
  surface.filter = look.filter
  frame(sprite, index, x, y, size, flip, surface)
  surface.restore()
}

function heroFrame(unit) {
  const pose = heroArt[unit.action] || heroArt.idle
  const {group, flip} = viewFor(unit.direction)
  const progress = unit.attack ? Math.min(.999, unit.attack.elapsed / unit.attack.duration)
    : (unit.clock / (unit.action === 'move' ? .67 : 1.32)) % 1
  const index = group * pose.frames + pose.playback[Math.floor(progress * pose.playback.length)]
  return {pose, index, group, flip}
}

function drawLocalPromotedHero(unit, job, x, y, scale, surface, group, flip) {
  const action = unit.action === 'move' ? 'move' : unit.attack ? 'attack' : 'idle'
  const key = 'localHero-' + job + '-' + action
  const atlas = art[key]
  if (!atlas) return false
  if (!atlas.bitmaps) { requestSkillArt(key); return false }
  const phase = action === 'attack'
    ? clamp(unit.attack.elapsed / Math.max(.001, unit.attack.duration), 0, .999)
    : (Math.max(0, unit.clock) / atlas.heroCycle) % 1
  const idx = group * atlas.heroFrames + atlas.heroPlayback[Math.floor(phase * atlas.heroPlayback.length)]
  frame(key, idx, x, y, scale, flip, surface)
  return true
}

function drawHero(unit, x, y, scale = 1, surface = ctx) {
  const job=heroLookJob(unit),look=heroLooks[job]
  const {group, flip} = viewFor(unit.direction)
  if (job !== 'starter' && drawLocalPromotedHero(unit, job, x, y, scale, surface, group, flip)) return
  const {pose, index} = heroFrame(unit)
  if (job!=='starter') drawPromotedHeroKit(unit,x,y,scale,flip,look,job,surface,false)
  for (const part of pose.order[group]) frame(pose.parts[part], index, x, y, scale, flip, surface)
  if (job!=='starter') drawPromotedHeroKit(unit,x,y,scale,flip,look,job,surface,true)
}

// An original fallback outfit, not the publisher's job sprite. Keeps direction and action timing.
function drawPromotedHeroKit(unit,x,y,scale,flip,look,job,surface,front) {
  const sway=unit.action==='move'?Math.sin(unit.clock*16)*2:0
  surface.save()
  surface.translate(x,y+sway)
  surface.scale(flip?-scale:scale,scale)
  if(!front) {
    surface.fillStyle=look.cloth
    surface.strokeStyle='#292324'
    surface.lineWidth=1.7
    surface.beginPath()
    surface.moveTo(-11,-26); surface.lineTo(10,-26); surface.lineTo(19+sway,-4)
    surface.lineTo(4,0); surface.lineTo(-15+sway,-6); surface.closePath()
    surface.fill(); surface.stroke()
  } else {
    const side=job==='hunter'?15:17, curve=job==='hunter'?8:11
    surface.strokeStyle='#27221f'; surface.lineWidth=3.8
    const stave=()=>{surface.beginPath();surface.moveTo(side-3,-33);surface.quadraticCurveTo(side+curve,-19,side-3,-6);surface.stroke()}
    stave()
    surface.strokeStyle=look.bow; surface.lineWidth=2.2; stave()
    surface.strokeStyle=look.tone; surface.lineWidth=.85
    surface.beginPath();surface.moveTo(side-3,-33);surface.lineTo(side-3-(unit.action==='attack'?5:0),-19);surface.lineTo(side-3,-6);surface.stroke()
    surface.fillStyle=look.tone
    surface.fillRect(side-1,-20,4,3)
    if(job==='divineArcher') {
      surface.fillRect(-12,-24,7,3);surface.fillRect(-13,-21,5,2)
      surface.fillRect(side-4,-36,2,4);surface.fillRect(side-4,-7,2,4)
    }
  }
  surface.restore()
}

function hash(x, y) {
  return ((Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)) >>> 0) % 36
}

// 減 lag：地面每格都係固定圖，砌成 512×512 嘅區塊快取，每幀只貼幾塊，唔使每幀畫一千幾格
const groundChunkSize = 512
let groundChunks = {chapter: null, map: new Map()}

function drawGround(chapter) {
  if (groundChunks.chapter !== chapter) groundChunks = {chapter, map: new Map()}
  const size = groundChunkSize
  const shakeX = camera.x, shakeY = camera.y
  for (let cy = Math.floor(shakeY / size); cy * size < shakeY + canvas.height; cy++) {
    for (let cx = Math.floor(shakeX / size); cx * size < shakeX + canvas.width; cx++) {
      const key = cx + ',' + cy
      let chunk = groundChunks.map.get(key)
      if (!chunk) {
        chunk = document.createElement('canvas')
        chunk.width = chunk.height = size
        const surface = chunk.getContext('2d')
        surface.imageSmoothingEnabled = ctx.imageSmoothingEnabled
        chunk.complete = paintGround(chapter, surface, cx * size, cy * size, size, size)
        groundChunks.map.set(key, chunk)
        if (groundChunks.map.size > 24) groundChunks.map.delete(groundChunks.map.keys().next().value)
      } else if (!chunk.complete) {
        // 地面圖未載完嗰陣畫嘅區塊：圖到咗就重畫（之前會一直留住冇地板）
        const surface = chunk.getContext('2d')
        chunk.complete = paintGround(chapter, surface, cx * size, cy * size, size, size)
      } else {
        groundChunks.map.delete(key)
        groundChunks.map.set(key, chunk)
      }
      ctx.drawImage(chunk, Math.round(cx * size - shakeX), Math.round(cy * size - shakeY))
    }
  }
}

function paintGround(chapter, paint, originX, originY, width, height) {
  const camera = {x: originX, y: originY}
  const ctx = paint
  const canvas = {width, height}
  let complete = true
  const ready = key => { if (!art[key]?.bitmaps) complete = false; return key }
  ctx.fillStyle = '#3d4c33'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const left = Math.floor((camera.x - 64) / 32), top = Math.floor((camera.y - 32) / 16)
  const right = Math.ceil((camera.x + canvas.width + 64) / 32)
  const bottom = Math.ceil((camera.y + canvas.height + 32) / 16)
  for (let r = top; r <= bottom; r++) {
    for (let c = left; c <= right; c++) {
      if ((r + c) % 2) continue
      const x = c * 32, y = r * 16
      const seed = hash(c, r)
      if (chapter.town) {
        const surface = townSurface(x, y)
        const name = surface === 'grass' && seed < 5 ? 'lightGrass' : surface
        const atlas = art[name] ?? art.road
        frame(ready(art[name] ? name : 'road'), atlas.frameCount === 108 ? 72 + seed : seed % atlas.frameCount,
          x - camera.x, y - camera.y, 1, false, paint)
        continue
      }
      if (chapter.palette) {
        const name = chapter.palette[Number(Boolean(muddy(chapter, x, y)))]
        frame(ready(name), 72 + seed, x - camera.x, y - camera.y, 1, false, paint)
        continue
      }
      const water = chapter.river && Math.abs(x) <= 98
      const bridge = water && bridges.some(center => Math.abs(y - center) <= 54)
      const pass = chapter.wall && chapter.wall.gates.some(gate => Math.abs(x - gate) < 43) &&
        Math.abs(y - chapter.wall.y) < 207
      const road = !water && (chapter.wall ? pass : Math.abs(y) < 31 || Math.abs(x + 167) < 27)
      const name = bridge ? 'bridge' : water ? 'water' : muddy(chapter, x, y) ? 'swamp'
        : road ? 'road' : seed < 5 ? 'lightGrass' : 'grass'
      const count = art[name].frameCount
      frame(ready(name), count === 108 ? 72 + seed : seed % count, x - camera.x, y - camera.y, 1, false, paint)
    }
  }
  return complete
}

function drawCelestialPiece(id,x,y,scale=1,surface=ctx) {
  const {color,mark}=id === 'T121' ? {color:'#f58d5e',mark:'火龍'} : id === 'iceGhost' ? {color:'#8cace2',mark:'鬼'} : celestialForms[id]
  surface.save()
  surface.translate(x,y)
  surface.scale(scale,scale)
  surface.fillStyle='#261b16'
  surface.strokeStyle=color
  surface.lineWidth=2.8
  surface.beginPath()
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4-Math.PI/2,r=i%2?18:24
    surface.lineTo(Math.cos(angle)*r,Math.sin(angle)*r)
  }
  surface.closePath()
  surface.fill()
  surface.stroke()
  surface.fillStyle='#ffe5b0'
  surface.font='bold 21px system-ui, sans-serif'
  surface.textAlign='center'
  surface.textBaseline='middle'
  surface.fillText(mark,0,0)
  surface.restore()
}
// The original clone has a distinct fixed plant body, not a copy of Sultana's main pose.
function drawSultanaOriginalClone(unit, x, y, group, flip) {
  const swing = unit.action === 'attack' ? unit.attack : null
  const key = swing ? 'sultanaOriginalAttack' : 'sultanaOriginalIdle'
  const atlas = art[key]
  if (!atlas) return false
  skillArtUsed.add(key)
  if (!atlas.bitmaps) { requestSkillArt(key); return false }
  const step = swing ? (swing.elapsed < swing.contact
    ? Math.floor(5 * swing.elapsed / Math.max(.01, swing.contact))
    : 5 + Math.floor(7 * (swing.elapsed - swing.contact) / Math.max(.01, swing.duration - swing.contact)))
    : Math.floor(unit.clock / 1.6 * 12) % 12
  frame(key, group * 12 + clamp(step, 0, 11), x, y, .43 * (unit.scale ?? .86) / .86, flip)
  return true
}

function drawOriginalKingBody(unit, x, y) {
  const swing = unit.attack
  const pose = unit.downedAt != null ? 'down' : swing?.skill ? 'cast' : swing ? 'attack' : unit.action === 'move' ? 'move' : 'idle'
  const base = 'kingBody' + (unit.originalBody ?? unit.battleId)
  const key = art[base + '-' + pose] ? base + '-' + pose : base
  const atlas = art[key], clip = base === 'kingBodyE39' && swing?.skill?.order === 'ORDER_HEAL' && pose === 'cast' && atlas?.frames[40]
    ? tribalElderHealClip : atlas?.kingPoses[pose]
  if (!clip) return false
  skillArtUsed.add(key)
  if (!atlas.bitmaps) {
    requestSkillArt(key)
    // Keep the already decoded exact body while one of this unit's other pose pages loads.
    const liveExactIdle = (base === 'kingBodyT87' || base === 'kingBodyV28' || base === 'kingBodyV29' ||
      base === 'kingBodyT89' || base === 'kingBodyT121') &&
      (pose === 'move' || pose === 'attack' || pose === 'cast')
    if (liveExactIdle || ((base === 'kingBodyT86' || base === 'kingBodyT50' || base === 'kingBodyT52' || base === 'kingBodyT88' || base === 'kingBodyV27') && pose !== 'idle')) {
      const idleKey = base + '-idle', idleAtlas = art[idleKey], idle = idleAtlas?.kingPoses?.idle
      if (idle && idleAtlas.bitmaps) {
        const [first, count, , length] = idle
        const group = packedDirection[unit.direction]
        const step = Math.floor((Math.max(0, unit.clock / length) % 1) * count)
        frame(idleKey, first + group * count + step, x, y, base === 'kingBodyV28' ? .64 : idleAtlas.kingScale, unit.direction > 4)
        return true
      }
    }
    return false
  }
  const [first, count, contact, length] = clip
  let progress
  if (pose === 'down') progress = clamp((run.time - unit.downedAt) / length, 0, .999)
  else if (swing) {
    const marker = contact / count
    progress = swing.elapsed < swing.contact ? marker * swing.elapsed / Math.max(.001, swing.contact)
      : marker + (1 - marker) * (swing.elapsed - swing.contact) / Math.max(.001, swing.duration - swing.contact)
  } else progress = Math.max(0, unit.clock / length) % 1
  const group = pose === 'down' ? 0 : packedDirection[unit.direction]
  // A single uniform presentation scale keeps the awakened silhouette and ground pivot intact.
  const battleScale = unit.battleId === 'V28' && base === 'kingBodyV28' ? .64 : atlas.kingScale
  frame(key, first + group * count + Math.floor(clamp(progress, 0, .999) * count + 1e-8),
    x, y, battleScale, unit.direction > 4 && pose !== 'down')
  return true
}

function drawOriginalExpeditionBody(unit, x, y) {
  const key = expeditionOriginalBodies[unit.monsterCode]
  const atlas = art[key]
  if (!atlas?.bitmaps) { requestSkillArt(key); return false }
  const swing = unit.attack
  const pose = swing ? 'attack' : unit.action === 'move' ? 'move' : 'idle'
  const [first, count, contact, length] = atlas.kingPoses[pose]
  let progress = Math.max(0, unit.clock / length) % 1
  if (swing) {
    const marker = contact / count
    progress = swing.elapsed < swing.contact ? marker * swing.elapsed / Math.max(.001, swing.contact)
      : marker + (1 - marker) * (swing.elapsed - swing.contact) / Math.max(.001, swing.duration - swing.contact)
  }
  const index = first + packedDirection[unit.direction] * count + Math.floor(clamp(progress, 0, .999) * count + 1e-8)
  frame(key, index, x, y, atlas.kingScale * (unit.scale ?? 1), unit.direction > 4)
  return true
}

function drawActor(unit) {
  const x = unit.x - camera.x, groundY = unit.y - camera.y
  const altitude = unit.airHeight ?? 0
  const y = groundY - altitude
  if (unit.death) {
    const {first, count, length, remaining} = unit.death
    const animation = clamp((length + .3 - remaining) / length, 0, .999)
    ctx.globalAlpha = Math.min(1, remaining / .3)
    const originalKey = expeditionOriginalBodies[unit.monsterCode]
    const original = art[originalKey]
    if (original?.bitmaps) {
      const [start, length] = original.kingPoses.down
      frame(originalKey, start + Math.floor(animation * length), x, y, original.kingScale)
    } else frame(unit.sprite, first + Math.floor(animation * count), x, y + altitude * Math.min(1, animation * 2.3), unit.scale)
    ctx.globalAlpha = 1
    return
  }
  if (altitude) {
    ctx.fillStyle = '#160f1296'
    ctx.beginPath()
    ctx.ellipse(x, groundY, 15, 5, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const worldNpc = unit.worldSprite && art[unit.worldSprite]
  if (worldNpc) {
    const frameIndex = worldNpc.idleFrames[Math.floor(unit.clock * 8) % worldNpc.idleFrames.length]
    frame(unit.worldSprite, frameIndex, x, y)
    return
  }
  if (unit.portrait && art.beginnerNpcPortraits) {
    ctx.fillStyle = '#22342a'
    ctx.fillRect(x - 29, y - 60, 58, 58)
    ctx.strokeStyle = '#a58a57'
    ctx.strokeRect(x - 29, y - 60, 58, 58)
    frame('beginnerNpcPortraits', unit.portrait, x, y - 3, .7)
    return
  }
  if (unit.sprite === 'hero') {
    ctx.fillStyle = '#ffdf84'
    ctx.beginPath()
    ctx.moveTo(x, y + 10)
    ctx.lineTo(x + 5, y + 14)
    ctx.lineTo(x, y + 18)
    ctx.lineTo(x - 5, y + 14)
    ctx.fill()
    drawHero(unit, x, y)
    return
  }
  if (unit.static) {
    const player = run?.player
    const obscuring = unit.sprite === 'tree' && player && Math.abs(unit.x - player.x) < 66 &&
      unit.y >= player.y && unit.y - player.y < 124
    const hidesTownPlayer = mode === 'town' && (unit.sprite === 'townPavilion' || unit.sprite === 'townTavern') &&
      Math.abs(unit.x - town.player.x) < 94 && unit.y >= town.player.y && unit.y - town.player.y < 181
    if (hidesTownPlayer) ctx.globalAlpha = .4
    else if (obscuring) ctx.globalAlpha = .35
    frame(unit.sprite, unit.frame ?? 0, x, y, unit.scale ?? 1)
    ctx.globalAlpha = 1
    return
  }
  const actions = art[unit.sprite].actions
  const [starts, count, , milliseconds] = actions[unit.action] ?? (unit.action === 'cast' ? actions.attack : null) ?? actions.idle
  const group = packedDirection[unit.direction]
  const flip = unit.direction > 4
  const windup = unit.sweep?.phase === 'windup' ? unit.sweep : null
  const duration = windup ? windup.until - windup.started : unit.attack?.duration ?? milliseconds / 1000
  const elapsed = windup ? run.time - windup.started : unit.attack?.elapsed ?? unit.clock
  const step = Math.floor(elapsed * count / duration)
  const pose = windup ? clamp(step, 0, count - 1) : step % count
  const index = starts[group] + pose
  const look = promotionLooks[unit.battleId]
  if (look) {
    ctx.save()
    ctx.strokeStyle = look.color
    ctx.lineWidth = look.rank === 2 ? 2.4 : 1.4
    ctx.beginPath()
    ctx.ellipse(x, y + 2, 22, 8, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = look.color
    for (let i = 0; i < look.rank; i++) ctx.fillRect(x - 7 + i * 9, y + 11, 5, 4)
    ctx.restore()
  }
  if (unit.elite) {
    ctx.strokeStyle = '#ecc181'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(x, y + 1, 23, 8, 0, 0, 2 * Math.PI)
    ctx.stroke()
  }
  if (unit.frostTiger) { if(!drawOriginalKingBody(unit,x,y)) frame(unit.sprite,index,x,y,.8,flip) }
  else if (unit.dochulAvatar || unit.nativePrimalFire) { if(!drawOriginalKingBody(unit,x,y)) frame(unit.sprite,index,x,y,.86,flip) }
  else if (unit.iceGhost) drawCelestialPiece('iceGhost',x,y-22,.8)
  else if (unit.battleId==='T121' || celestialForms[unit.battleId]) {
    if (!drawOriginalKingBody(unit, x, y)) drawCelestialPiece(unit.battleId,x,y-25+Math.sin(unit.clock*6)*2)
  }
  else if (expeditionOriginalBodies[unit.monsterCode] && drawOriginalExpeditionBody(unit, x, y)) {}
  else if (!((awakenedDevaTiming[unit.battleId] || ['T62','T86','H47','V29','E36','E37','E38','E39','E40','E41','E42','E44','E43','D55','D56','D57','T64','T65','T66','H44','H45','H46','T87','T88','V27','V28','T89'].includes(unit.battleId)) && drawOriginalKingBody(unit,x,y)) &&
    (unit.sultanaClone !== true || !drawSultanaOriginalClone(unit, x, y, group, flip))) {
    drawTroopForm(unit.battleId, unit.sprite, index, x, y, unit.scale ?? 1, flip, pose)
  }
  if (unit.airHeight && unit.resistanceShreds?.magic?.kundariSpear?.until > run.time && !profile.reducedVfx) {
    const key='kundariShred'
    if (art[key]?.bitmaps) frame(key,Math.floor((run.time%.719)/.719*10),x,y-23,.65)
    else requestSkillArt(key)
  }
  if (unit.nativePrimalFire && unit.fireBeads.count && !profile.reducedVfx) {
    const k='t89Bead'+unit.fireBeads.count
    if (art[k]?.bitmaps) frame(k,Math.floor((run.time/1.796%1)*25),x,y-10,.7)
    else if (art[k]) requestSkillArt(k)
  }
  const visualBurn=unit.awakenedJigukBurn?.until>run?.time ? unit.awakenedJigukBurn : unit.jigukBurn
  if (unit.enemy && unit.hp > 0 && visualBurn?.until > run?.time && !profile.reducedVfx) {
    const atlas = art.jigukOriginalBurn
    if (atlas?.bitmaps) {
      const step = Math.floor(Math.max(0, run.time - visualBurn.visualStart) / .719 * 10) % 10
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      frame('jigukOriginalBurn', step, x, y - (unit.boss ? 30 : 16), .9)
      ctx.restore()
    } else if (atlas) {
      skillArtUsed.add('jigukOriginalBurn')
      requestSkillArt('jigukOriginalBurn')
    }
  }
  if (unit.cargoCarrier && unit.hp > 0) {
    ctx.save()
    ctx.fillStyle = '#ffe19d'
    ctx.textAlign = 'center'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText('貨袋',x,y-78)
    ctx.restore()
  }
  if (unit.boss || unit.sentry || unit.elite || unit.cargoCarrier) {
    const top = y - (unit.boss ? 96 : 80)
    ctx.fillStyle = '#39241e'
    ctx.fillRect(x - 27, top, 54, 5)
    ctx.fillStyle = unit.sentry || unit.elite ? '#e7c86c' : '#e99059'
    ctx.fillRect(x - 27, top, 54 * clamp(unit.hp / unit.maxHp, 0, 1), 5)
    if (unit.rush?.phase === 'recovery' || unit.sweep?.phase === 'recovery') {
      ctx.save()
      ctx.font = '700 16px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.strokeStyle = '#201c14'
      ctx.lineWidth = 3
      ctx.strokeText('破綻', x, top - 7)
      ctx.fillStyle = '#f9dd8e'
      ctx.fillText('破綻', x, top - 7)
      ctx.restore()
    }
  }
  if (unit.abilityBanner?.until > run?.time) {
    ctx.save()
    ctx.font = '700 16px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 3
    ctx.strokeStyle = '#181710'
    ctx.fillStyle = '#f5d394'
    ctx.strokeText(unit.abilityBanner.name, x, y + 21)
    ctx.fillText(unit.abilityBanner.name, x, y + 21)
    ctx.restore()
  }
}

function drawHeroMarker(player) {
  if (player.hp <= 0) return
  const x = player.x - camera.x, y = player.y - camera.y
  const pulse = .8 + Math.sin(run.time * 6) * .2
  ctx.save()
  ctx.lineWidth = 4.5
  ctx.strokeStyle = '#141008'
  ctx.beginPath()
  ctx.ellipse(x, y + 2, 25, 10, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.lineWidth = 2.6
  ctx.strokeStyle = 'rgba(255, 223, 132, ' + pulse.toFixed(2) + ')'
  ctx.stroke()
  // 頭頂小箭咀，同腳下圈一齊指出主角
  ctx.fillStyle = '#ffdf84'
  ctx.strokeStyle = '#141008'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(x, y - 78)
  ctx.lineTo(x - 7, y - 90)
  ctx.lineTo(x + 7, y - 90)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}

const reducedBurstKeep = new Set(['sweep', 'extinguish', 'promotion', 'windBreakMain', 'frozenOrb', 'thunderExplosion', 'ironwallReady', 'ironwallUpper'])
function drawReducedGroundEffects() {
  // 指示友方技能位置，唔代表精確傷害範圍；冰牆照實際半徑畫。
  const cols = Math.ceil((canvas.width + 40) / 44) + 2
  let seen, opened = false
  const open = color => {ctx.save();ctx.lineWidth = 2;ctx.strokeStyle = color;ctx.globalAlpha = .7;opened = true}
  for (const b of run.skillBursts) {
    if (b.kind==='ironwallBottom' || !groundBursts.has(b.kind) || run.time < b.start || run.time >= b.start + b.duration || b.attach?.hp <= 0) continue
    const x = (b.attach ? b.attach.x + (b.ox ?? 0) : b.x) - camera.x
    const y = (b.attach ? b.attach.y + (b.oy ?? 0) : b.y) - camera.y
    if (x < -20 || x > canvas.width + 20 || y < -12 || y > canvas.height + 12) continue
    const cell = Math.floor(x / 44) + Math.floor(y / 29) * cols
    if (!seen) {seen = new Set();open('#e7aa70')}
    if (seen.has(cell)) continue
    seen.add(cell)
    ctx.beginPath(); ctx.ellipse(x, y, 17, 8, 0, 0, Math.PI * 2); ctx.stroke()
    if (seen.size >= 24) break
  }
  let walls = false
  for (const wall of run.iceWalls) {
    const x = wall.x - camera.x, y = wall.y - camera.y, r = wall.radius
    if (wall.until <= run.time || x < -r || x > canvas.width + r || y < -r || y > canvas.height + r) continue
    if (!walls) {
      if (opened) ctx.strokeStyle = '#a7ddeb'
      else open('#a7ddeb')
      walls = true
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  }
  if (opened) ctx.restore()
}

function drawGroundFires() {
  const emberCells = new Map()
  // Pad the row stride so cells at the culled left and right edges cannot alias.
  const emberStride = Math.ceil((canvas.width + 160) / 40) + 4
  let open = false
  for (const burst of run.skillBursts) {
    if (burst.kind !== 'groundFire' || run.time < burst.start || run.time >= burst.start + burst.duration) continue
    const x = burst.x - camera.x, y = burst.y - camera.y
    if (x < -80 || x > canvas.width + 80 || y < -80 || y > canvas.height + 80) continue
    if (!open) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; open = true }
    ctx.globalAlpha = clamp((burst.start + burst.duration - run.time) / .4, 0, 1)
    const age = run.time - burst.start + burst.lag
    frame('groundFire', Math.floor(age / 1.2 * 30) % 30, x, y, 1)
    // 餘燼：附近 40px 已經有一撮就唔再畫
    const cell = Math.floor(x / 40) + Math.floor(y / 28) * emberStride
    // A cell fits one ember. Only its eight adjacent cells can cross the strict overlap bounds.
    let overlaps = emberCells.has(cell)
    for (let dy = -1; dy <= 1 && !overlaps; dy++) {
      for (let dx = -1; dx <= 1 && !overlaps; dx++) {
        if (!dx && !dy) continue
        const e = emberCells.get(cell + dx + dy * emberStride)
        overlaps = !!e && Math.abs(e.x - x) < 40 && Math.abs(e.y - y) < 28
      }
    }
    if (!overlaps) {
      emberCells.set(cell, {x, y})
      frame('manFire', Math.floor(age / 1.44 * 24) % 24, x + 22, y + 16, 1)
    }
  }
  if (open) ctx.restore()
}

// 減 lag：131 項特效設定只建立一次，唔再每格每個特效重新砌
const burstEffects = {
  // 第七批
  feathersRain: {scale: 1}, iceFeather: {scale: 1}, iceFeatherR: {scale: 1}, iceSpearFall: {scale: 1},
  dokjoMist: {scale: 1}, tauWave: {scale: 1}, darkkingProtect: {scale: 1}, kumkangBlizzard: {scale: 1},
  snowFlower: {scale: 1, loop: 1.36},
  moosunBomb: {scale: 1},
  moosunBlast: {scale: 1},
  sihoArrowRain: {scale: 1, lift: 40},
  sihoArrowHit: {scale: 1},
  sihoLightning: {scale: 1},
  sihoLightningImpact: {scale: 1},
  sihoSpirit: {scale: 1},
  swordDance: {scale: 1, loop: 1.15, frames: 16},
  snowstorm: {scale: 1, loop: 1.078, frames: 15},
  snowBlizzard: {scale: 1, loop: .719},
  snowBlizzardGround: {scale: 1, loop: .719},
  icePoison: {scale: 1},
  poisonExplosion: {scale: 1},
  magicBomb: {scale: 1},
  healSpell: {scale: 1, lift: 34},
  bindSeal: {scale: 1, lift: 14},
  lightningStrike: {scale: 1, frames: 7},
  lightningSpark: {scale: 1, frames: 10},
  novaHit: {scale: 1},
  earthquake: {scale: 1, frames: 16},
  iceBarrier: {scale: 1},
  windBlade: {scale: 1},
  needleRain: {scale: 1, frames: 11},
  stoneFall: {scale: 1},
  stoneDust: {scale: 1},
  thunderCrush: {scale: 1, frames: 16},
  blackDragonWheel: {scale: 1},
  magicAxe: {scale: 1, loop: .32, frames: 16},
  doubleSword: {scale: 1, loop: .9, frames: 11},
  poisonMist: {scale: 1},
  extinguish: {scale: 1},
  susanField: {scale: 1, loop: 1.653},
  susanStrike: {scale: 1, frames: 7},
  susanGround: {scale: 1, frames: 9},
  volcano: {scale: 1},
  volcanoDust: {scale: 1},
  volcanoHit: {scale: 1},
  fireSpear: {scale: 1},
  fireSpearImpact: {scale: 1},
  phoenixFireRain: {scale: 1, frames: 13},
  airMissile1: {scale: 1},
  airMissile2: {scale: 1},
  airMissile3: {scale: 1},
  airMissile4: {scale: 1},
  blueDragonCut: {scale: 1, frames: 18},
  blueDragonGround: {scale: 1, frames: 8},
  shukraShell: {scale: 1},
  fireAttack: {scale: 1},
  novaBullet: {scale: .8, loop: .5},
  magicOrbFlight: {scale: .8, loop: .3, frames: 4, sprite: 'magicOrb'},
  magicOrb: {scale: 1.3},
  taegeukMark: {scale: 1, frames: 12},
  taegeukBurst: {scale: 1},
  sawBlade: {scale: 1, loop: .3, frames: 6},
  buckshotHit: {scale: 1},
  rushTiger: {scale: 1, frames: 16},
  rushBear: {scale: 1, frames: 16},
  rushLeopard: {scale: 1, frames: 16},
  throwSword: {scale: 1},
  throwSwordRing: {scale: 1},
  swordImpact: {scale: 1, loop: 1.2},
  // InfoSmoke: use the 22 configured frames, not the spare atlas entry.
  frozenOrb: {scale: 1, frames: 22, loop: 1.581},
  snakeGrow: {scale: 1, frames: 11, sprite: 'snakeBush'},
  snakeBite: {scale: 1, loop: .8, frames: 8, offset: 11, sprite: 'snakeBush'},
  baguaGround: {scale: 1},
  baguaCircle: {scale: 1, loop: .9},
  baguaUpper: {scale: 1},
  bokutenStart: {scale: 1},
  bokutenMain: {scale: 1, loop: .75},
  thunderExplosion: {scale: 1, frames: 27},
  highTaegeuk: {scale: 1},
  windBreakMain: {scale: 1, frames: 30},
  windBreakSide: {scale: 1, frames: 15},
  hongCyclone: {scale: 1, loop: 1.2},
  dragonRage: {scale: 1, loop: 1.5},
  keuraTornado: {scale: 1, loop: .6},
  keuraSmall: {scale: 1, loop: .6},
  fierceDragon0: {scale: 1},
  fierceDragon1: {scale: 1},
  fierceDragon2: {scale: 1},
  fierceDragon3: {scale: 1},
  fierceLand: {scale: 1},
  ohengiCircle: {scale: 1, loop: .9},
  ohengiBlast: {scale: 1},
  eagleAnger: {scale: 1},
  snakeTrap: {scale: 1},
  redBolt: {scale: 1},
  gujimoFire: {scale: 1, loop: .9},
  bullRush0: {scale: 1},
  bullRush1: {scale: 1},
  bullRush2: {scale: 1},
  bullRush3: {scale: 1},
  bullRush4: {scale: 1},
  fogIce: {scale: 1},
  fogPoison: {scale: 1},
  bombSmoke: {scale: 1, frames: 16},
  mushroomCloud: {scale: 1},
  longSpear: {scale: 1},
  hanumanRing: {scale: 1, loop: .45},
  hanumanStorm: {scale: 1, loop: 1},
  darkFireStorm: {scale: 1},
  madnessBlade: {scale: 1},
  madnessDebuff: {scale: 1, loop: .6},
  shogunCast: {scale: 1},
  shogunSpread: {scale: 1},
  shogunPillar: {scale: 1},
  snakeStoneBegin: {scale: 1, frames: 40},
  snakeStoneLoop: {scale: 1, loop: 1.2, frames: 30},
  snakeStoneDebuff: {scale: 1, loop: 1, frames: 60},
  ironwallReady: {scale: 1, frames: 13},
  ironwallBottom: {scale: 1, frames: 11, loop: .790},
  ironwallUpper: {scale: 1, frames: 11, loop: .790},
  seonmuMeteor: {scale: 1},
  seonmuBlast: {scale: 1},
  yeopoZone: {scale: 1, loop: 2},
  yeopoFury: {scale: 1},
  yeopoFloor: {scale: 1},
  chiyomeKai: {scale: 1},
  kaiDown: {scale: 1},
  sandAppear: {scale: 1},
  sandStand: {scale: 1, loop: 2},
  sandStorm: {scale: 1, loop: 2},
  mpBurn: {scale: 1},
  mpBurnHit: {scale: 1},
  siegeHit: {scale: 1},
  thunderBall: {scale: 1, loop: 1},
  energyFire: {scale: .8, sprite: 'flameHit', loop: .3, frames: 6},
  deathVirus: {scale: 1},
  tauntShout: {scale: 1, loop: .9, lift: 72},
  bindBall: {scale: .7, sprite: 'bindSeal', loop: .3},
  bindPop: {scale: .8, sprite: 'bindSeal'}
}

function burstOutsideView(x, y, to = null) {
  // Cull only if both ends are beyond the same edge; opposite ends can cross the field.
  const endX = to ? to.x - camera.x : x, endY = to ? to.y - camera.y : y
  return Math.max(x, endX) < -420 || Math.min(x, endX) > canvas.width + 420 ||
    Math.max(y, endY) < -520 || Math.min(y, endY) > canvas.height + 420
}

function drawSkillBurst(burst) {
  if (run.time < burst.start) return
  if (burst.attach?.hp <= 0) return
  const progress = clamp((run.time - burst.start) / burst.duration, 0, .999)
  const fade = 1 - progress
  const x = (burst.attach ? burst.attach.x + (burst.ox ?? 0) : burst.x) - camera.x,
    y = (burst.attach ? burst.attach.y + (burst.oy ?? 0) : burst.y) - camera.y
  // 畫面外嘅特效直接略過（會移動嘅特效睇埋終點）
  if (burstOutsideView(x, y, burst.to)) return
  if (/^ironwall(?:Ready|Bottom|Upper)$/.test(burst.kind)) {
    if (run.time >= burst.start + burst.duration) return
    const keys=burst.kind==='ironwallReady'?['ironwallReady']:['ironwallBottom','ironwallUpper']
    if (profile.reducedVfx || !keys.every(key=>art[key]?.bitmaps)) {
      if (!profile.reducedVfx) for (const key of keys) if (art[key]) requestSkillArt(key)
      if (burst.kind==='ironwallBottom') return
      ctx.save();ctx.globalAlpha=.72;ctx.strokeStyle='#f5bd82';ctx.lineWidth=2
      if (burst.kind==='ironwallReady') ctx.setLineDash([8,7])
      ctx.beginPath();ctx.arc(x,y,160,0,Math.PI*2);ctx.stroke();ctx.restore()
      return
    }
  }
  if (burst.kind==='waterHunterIceTail') {
    const k='waterHunterIceTail'
    if (art[k]?.bitmaps && !profile.reducedVfx) frame(k,Math.min(4,Math.floor(progress*5)),x,y,1)
    return
  }
  if (burst.kind==='t89FireRing' || burst.kind==='t89BeadMerge' || burst.kind==='t89BeadBlast') {
    const k=burst.kind,n=k==='t89FireRing'?16:k==='t89BeadBlast'?10:25
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,Math.min(n-1,Math.floor(progress*n)),x,y,.72)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      ctx.save();ctx.strokeStyle='#f59152';ctx.lineWidth=4;ctx.globalAlpha=.7*fade
      ctx.beginPath();ctx.ellipse(x,y-12,25+47*progress,14+27*progress,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'dochulAvatarVortex') {
    const k='dochulAvatarVortex'
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,Math.min(29,Math.floor(progress*30)),x,y,.8)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      ctx.save();ctx.strokeStyle='#f08d4a';ctx.globalAlpha=.7*fade;ctx.lineWidth=4
      ctx.beginPath();ctx.ellipse(x,y-18,21+progress*58,15+progress*19,0,progress*4,progress*4+5);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'dochulGhostSpear') {
    const k='dochulGhostSpear'
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,Math.min(8,Math.floor(progress*9)),x,y,.75)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      if (art.longSpear?.bitmaps && !profile.reducedVfx) frame('longSpear',Math.floor(progress*18),x,y,.8)
      else {
        ctx.save();ctx.strokeStyle='#e4a075';ctx.lineWidth=4;ctx.globalAlpha=.8*fade
        ctx.beginPath();ctx.moveTo(x+22,y-92*(1-progress));ctx.lineTo(x,y);ctx.stroke();ctx.restore()
      }
    }
    return
  }
  if (burst.kind === 'fireDragonNativeRecall') {
    const k='fireDragonNativeRecall'
    if (!profile.reducedVfx && art[k]?.bitmaps) {
      frame(k,Math.min(59,Math.floor(progress*60)),x,y,.68)
    } else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      ctx.save();ctx.lineWidth=4;ctx.strokeStyle='#f58139';ctx.globalAlpha=.8*fade
      ctx.beginPath();ctx.ellipse(x,y,40+86*progress,18+28*progress,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.nativeBaseYacha && !profile.reducedVfx) {
    const k=burst.nativeBaseYacha,shield=k==='baseYachaShield'
    if (art[k]?.bitmaps) {
      const dur=shield?4:4.313,count=shield?30:60
      const i=Math.min(count-1,Math.floor(((run.time-burst.start)%dur)/dur*count))
      frame(k,i,x,y,1)
      return
    }
    if (art[k]) requestSkillArt(k)
  }
  if (burst.nativeIceFeather && !profile.reducedVfx) {
    const k=burst.nativeIceFeather
    if (art[k]?.bitmaps) {
      frame(k,Math.min(19,Math.floor(progress*20)),x,y,.8)
      return
    }
    if (art[k]) requestSkillArt(k)
  }
  if (burst.kind === 'gunggiFeathers') {
    const k='gunggiNativeFeathers',i=Math.min(20,Math.floor(((run.time-burst.start)%1.509)/1.509*21))
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,i,x,y,.74)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      if (!profile.reducedVfx && art.feathersRain?.bitmaps) frame('feathersRain',i,x,y,1)
      else {
        ctx.save();ctx.globalAlpha=.54*fade;ctx.strokeStyle='#d2bdf6';ctx.lineWidth=3
        ctx.beginPath();ctx.ellipse(x,y,84+i*2,30+i*.7,0,0,Math.PI*2);ctx.stroke();ctx.restore()
      }
    }
    return
  }
  if (burst.kind === 'snowSpiritNativeIce') {
    const k='snowSpiritOriginalIce',i=Math.min(8,Math.floor(progress*9))
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,i,x,y,1.15)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      ctx.save();ctx.strokeStyle='#9fe6ff';ctx.globalAlpha=.65*fade;ctx.lineWidth=3
      ctx.beginPath();ctx.ellipse(x,y,30+65*progress,12+33*progress,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'dokjoNativePoison') {
    const k='dokjoOriginalPoison',i=Math.min(11,Math.floor(((run.time-burst.start)%1)*12))
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,i,x,y,.62)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      ctx.save();ctx.strokeStyle='#9cc778';ctx.globalAlpha=.65*fade;ctx.lineWidth=3
      ctx.beginPath();ctx.ellipse(x,y,70+i*2,25+i*.6,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'tauNativeShock') {
    const i=Math.min(5,Math.floor(progress*6)),k='tauNativeShock'
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,i,x,y,.85)
    else {
      if (!profile.reducedVfx && art[k]) requestSkillArt(k)
      if (!profile.reducedVfx && art.tauWave?.bitmaps) frame('tauWave',i,x,y,.85)
      else {
        ctx.save();ctx.strokeStyle='#dfa16b';ctx.globalAlpha=.74*fade;ctx.lineWidth=4
        ctx.beginPath();ctx.ellipse(x,y,24+72*progress,12+26*progress,0,0,Math.PI*2);ctx.stroke();ctx.restore()
      }
    }
    return
  }
  if (burst.kind === 'gapmaSoul') {
    ctx.save();ctx.strokeStyle='#ffcd84';ctx.lineWidth=2;ctx.globalAlpha=.38+Math.sin(run.time*5)*.16
    ctx.beginPath();ctx.ellipse(x,y-10,31,14,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    return
  }
  if (burst.kind === 'gapmaGodSpear') {
    if (!profile.reducedVfx && art.gapmaGodSpear?.bitmaps) {
      const dir=(Math.round((burst.angle/(Math.PI*2)+1)*8)%8)%7
      frame('gapmaGodSpear',dir*18+Math.min(17,Math.floor(progress*18)),x,y,.8)
    } else {
      if (!profile.reducedVfx) requestSkillArt('gapmaGodSpear')
      ctx.save();ctx.strokeStyle='#ffe3a2';ctx.globalAlpha=.7*fade;ctx.lineWidth=4
      ctx.beginPath();ctx.moveTo(x-Math.cos(burst.angle)*50,y-Math.sin(burst.angle)*50);ctx.lineTo(x,y);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'yamantakaAwakeWind' || burst.kind === 'yamantakaAwakeExplode') {
    if (burst.duration<=0) return
    const boom=burst.kind==='yamantakaAwakeExplode',k=burst.kind,count=boom?13:12
    const elapsed=run.time-burst.start
    const f=boom?progress:(elapsed/(burst.rapid?.5:1.3))%1
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,Math.min(count-1,Math.floor(f*count)),x,y,.34)
    else {
      if (!profile.reducedVfx) requestSkillArt(k)
      ctx.save();ctx.globalAlpha=.65;ctx.strokeStyle='#c6e6b9';ctx.lineWidth=4
      ctx.beginPath();ctx.ellipse(x,y,boom?20+progress*burst.radius:burst.radius*.6,34,0,elapsed*4,elapsed*4+5);ctx.stroke()
      ctx.restore()
    }
    return
  }
  if (burst.kind === 'yamantakaTornado') {
    const k='yamantakaTornado'
    if (!profile.reducedVfx && art[k]?.bitmaps) frame(k,Math.floor((Math.max(0,run.time-burst.start)/1.078%1)*15),x,y,.85)
    else {
      if (!profile.reducedVfx) requestSkillArt(k)
      ctx.save();ctx.globalAlpha=.65*fade;ctx.strokeStyle='#bfe7b7';ctx.lineWidth=4
      for (let j=0;j<3;j++){const a=run.time*3+j*Math.PI*2/3;ctx.beginPath();ctx.ellipse(x,y-9*j,55-8*j,18-2*j,0,a,a+4);ctx.stroke()}
      ctx.restore()
    }
    return
  }
  if (burst.kind === 'dollWindSweep' || burst.kind === 'dollWindImpact') {
    const sweep=burst.kind==='dollWindSweep'
    const px=sweep?x+(burst.to.x-burst.x)*progress:x
    const py=sweep?y+(burst.to.y-burst.y)*progress:y
    if(!profile.reducedVfx && art[burst.key]?.bitmaps){
      const dir=sweep?(Math.round((burst.angle/Math.PI/2+1)*8)%8)%7:0
      const n=sweep?9:5
      frame(burst.key,dir*n+Math.min(n-1,Math.floor(progress*n)),px,py,sweep?.62:.9)
    }else{
      if(!profile.reducedVfx)requestSkillArt(burst.key)
      ctx.save();ctx.strokeStyle='#b2e7ce';ctx.globalAlpha=.68*fade;ctx.lineWidth=5;ctx.beginPath()
      if(sweep){ctx.moveTo(x,y);ctx.lineTo(px,py)}else{ctx.arc(px,py,18+22*progress,0,Math.PI*2)}
      ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'dollDeathbreath') {
    const dx=Math.cos(burst.angle),dy=Math.sin(burst.angle),length=Math.hypot(burst.to.x-burst.x,burst.to.y-burst.y)
    const px=x+dx*length*progress,py=y+dy*length*progress
    if(!profile.reducedVfx && art[burst.key]?.bitmaps){
      const dir=Math.round((burst.angle/Math.PI/2+1)*8)%8
      frame(burst.key,dir*11+Math.floor(progress*11),px,py,.58)
    } else {
      if(!profile.reducedVfx) requestSkillArt(burst.key)
      ctx.save(); ctx.strokeStyle=['#ff8b58','#a5d86b','#94e4ff'][burst.variant]
      ctx.globalAlpha=.7*fade; ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(px,py);ctx.stroke();ctx.restore()
    }
    return
  }
  if (burst.kind === 'nahanFirewall') {
    const age=run.time-burst.start, key='nahanOriginalFirewall'
    // Render the actual footprint even with reduced effects or unavailable original art.
    ctx.save()
    ctx.globalAlpha=.74
    ctx.fillStyle='#a34324'
    ctx.fillRect(x-burst.halfWidth,y-burst.halfDepth,burst.halfWidth*2,burst.halfDepth*2)
    ctx.strokeStyle='#ffc789'
    ctx.strokeRect(x-burst.halfWidth,y-burst.halfDepth,burst.halfWidth*2,burst.halfDepth*2)
    ctx.restore()
    if (!profile.reducedVfx && art[key]?.bitmaps) {
      for (const side of [-1,0,1]) frame(key,Math.floor(((age+(side+1)*.33)%2.946)/2.946*41),x+side*burst.halfWidth*.64,y,.45)
    } else if (!profile.reducedVfx) requestSkillArt(key)
    return
  }
  if (burst.kind === 'haetaeSplash') {
    const key='haetaeOriginalSplash'
    if (!profile.reducedVfx && art[key]?.bitmaps) {
      frame(key,Math.floor(((run.time-burst.start)%1.94)/1.94*27),x,y,.95)
    } else {
      if(!profile.reducedVfx) requestSkillArt(key)
      drawSkillBurst({...burst,kind:'statusRing',color:'#8ee0ff'})
    }
    return
  }
  if (burst.kind === 'kundariAwakenedFlash') {
    const key='kundariAwakenedFlash', spark='kundariAwakenedSpark', age=run.time-burst.start
    if (art[key]?.bitmaps) {
      frame(key,Math.min(16,Math.floor(age/burst.duration*17)),x,y,.44)
      if (art[spark]?.bitmaps && !profile.reducedVfx) {
        const step=Math.floor((age%.5)*10)
        frame(spark,step,x-burst.radius*.46,y,.47)
        frame(spark,step,x+burst.radius*.46,y,.47,true)
      } else if(!profile.reducedVfx) requestSkillArt(spark)
    } else {
      requestSkillArt(key)
      drawSkillBurst({...burst,kind:'statusRing',color:'#d8b1ff'})
    }
    return
  }
  if (burst.kind === 'kundariSpear') {
    const key='kundariSpearRain'
    if (art[key]?.bitmaps) {
      const age=run.time-burst.start, step=Math.floor((age%2.156)/2.156*30)
      frame(key,step,x,y,.41)
      for(let i=0;i<4;i++) {
        const angle=i*Math.PI*.5
        frame(key,step,x+Math.cos(angle)*burst.radius*.67,y+Math.sin(angle)*burst.radius*.39,.35)
      }
    } else {
      requestSkillArt(key)
      drawSkillBurst({...burst,kind:'statusRing',color:'#dfc4ff'})
    }
    return
  }
  if (burst.kind === 'chaosAwakenedThorn') {
    if (chaosThornKeys.every(key => art[key]?.bitmaps)) {
      const step = Math.min(21, Math.floor(progress * 22))
      for (const key of chaosThornKeys) frame(key, (burst.direction ?? 0)*22+step, x, y, .52)
    } else {
      for (const key of chaosThornKeys) requestSkillArt(key)
      drawSkillBurst({...burst,kind:'thorn'})
    }
    return
  }
  if (burst.kind === 'sultanaOriginalFloor') {
    const key = burst.kind, atlas = art[key]
    if (atlas?.bitmaps) {
      const age = run.time - burst.start, left = burst.duration - age
      const step = age < 1.056 ? Math.floor(age / 1.056 * 8)
        : left <= .366 ? 18 + Math.min(6, Math.floor((1 - left / .366) * 7))
        : 9 + Math.floor(((age - 1.056) / .566 % 1) * 9)
      frame(key, step, x, y, .55)
    } else {
      if (atlas) { skillArtUsed.add(key); requestSkillArt(key) }
      drawSkillBurst({...burst, kind: 'sandStorm'})
    }
    return
  }
  if (burst.kind === 'divineTrapFire' || burst.kind === 'divineTrapNet') {
    const fire = burst.kind === 'divineTrapFire'
    const atlas = art[burst.kind]
    if (atlas?.bitmaps) {
      const age = run.time - burst.start
      const phase = fire ? (age / 1.078) % 1 : progress
      ctx.save()
      if (fire) ctx.globalAlpha = clamp((burst.start + burst.duration - run.time) / .4, 0, 1)
      frame(burst.kind, Math.floor(phase * atlas.frameCount), x, y, fire ? .62 : .53)
      ctx.restore()
      return
    }
    if (atlas) { skillArtUsed.add(burst.kind); requestSkillArt(burst.kind) }
    // Public/older packs retain the same effects and indicators without the private art.
    drawSkillBurst({...burst, kind: fire ? 'groundFire' : 'bindSeal'})
    return
  }
  if (burst.kind === 'celestialSpark') {
    ctx.save()
    ctx.globalAlpha=fade
    ctx.strokeStyle=burst.color
    ctx.lineWidth=2.6
    ctx.beginPath()
    ctx.moveTo(x+20,y-82)
    ctx.lineTo(x+5,y-47)
    ctx.lineTo(x+17,y-48)
    ctx.lineTo(x,y-10)
    ctx.stroke()
    ctx.restore()
    return
  }
  if (burst.kind==='jungjangStrike'||burst.kind==='jungjangMark'||burst.kind==='jungjangBlast') {
    const strike=burst.kind==='jungjangStrike'
    const keys=strike?['jungjangAwakenedStrikeBottom','jungjangAwakenedStrikeTop']:['jungjangAwakenedShock']
    if(!profile.reducedVfx&&keys.every(key=>art[key])){
      for(const key of keys){skillArtUsed.add(key);if(!art[key].bitmaps)requestSkillArt(key)}
      if(keys.every(key=>art[key].bitmaps)){
        for(const key of keys) frame(key,Math.floor(progress*(strike?20:15)),x,y,strike?.44:burst.kind==='jungjangBlast'?.85:.58)
        return
      }
    }
    drawSkillBurst({...burst,kind:strike?'celestialRing':'celestialSpark',radius:burst.radius??44,color:burst.color??'#dabdff'})
    return
  }
  if (['damunWaterfall','damunFrostShock','damunTigerDown'].includes(burst.kind)) {
    const waterfall=burst.kind==='damunWaterfall', down=burst.kind==='damunTigerDown'
    const degrees=waterfall ? (burst.angle*180/Math.PI+450)%360 : 0
    const angle=degrees<=15||degrees>=345 ? 12 : degrees<105 ? 1 : degrees<180 ? 5 : degrees<260 ? 7 : 11
    const keys=down ? ['kingBodyFrostTiger-down'] : waterfall ? ['damunIceBottom'+angle,'damunIceUp'+angle] : ['damunShockBottom','damunShockTop']
    if (!profile.reducedVfx&&keys.every(k=>art[k])) {
      for (const k of keys) {skillArtUsed.add(k);if(!art[k].bitmaps)requestSkillArt(k)}
      if (keys.every(k=>art[k].bitmaps)) {
        const i=down ? Math.floor(progress*15) : waterfall ? Math.min(19,Math.floor((run.time-burst.start)/1.438*20)) : Math.floor(progress*30)
        for(const key of keys) frame(key,i,x,y,down?.49:waterfall?.37:.46)
        return
      }
    }
    drawSkillBurst({...burst,kind:down?'cloneVanish':'celestialRing',radius:burst.radius??42,color:burst.color??'#bde7ff'})
    return
  }
  if (burst.kind === 'celestialWind') {
    if (burst.original === 'gwangmokWind' && !profile.reducedVfx) {
      const degrees=burst.angle*180/Math.PI
      // Original top-view overlays point down-left (07), left (09), or up (12).
      const upper=degrees < -55 && degrees > -125 ? '12' : Math.abs(degrees) > 155 || Math.abs(degrees) < 25 ? '09' : '07'
      const keys=['gwangmokAwakenedWindBottom','gwangmokAwakenedWind'+upper]
      if (keys.every(key=>art[key])) {
        for (const key of keys) { skillArtUsed.add(key); if (!art[key].bitmaps) requestSkillArt(key) }
        if (keys.every(key=>art[key].bitmaps)) {
          const i=Math.min(16,Math.floor((run.time-burst.start)/1.221*17))
          frame(keys[0],i,x,y,.42)
          frame(keys[1],i,x,y,.42,upper!=='12'&&Math.cos(burst.angle)>0)
          return
        }
      }
    }
    ctx.save()
    ctx.translate(x,y)
    const kick=burst.wind==='kick', r=burst.radius
    if (!kick) ctx.rotate(burst.angle)
    ctx.strokeStyle=burst.color
    ctx.lineCap='round'
    ctx.globalAlpha=.58*fade+.08
    for (let i=0;i<3;i++) {
      ctx.lineWidth=4-i*.8
      ctx.beginPath()
      if (kick) {
        const phase=progress*9+i*2.09
        const radius=r*(.50+.42*((progress*2+.22*i)%1))
        ctx.ellipse(0,0,radius,radius*.73,0,phase,phase+1.65)
      } else {
        const shift=(progress*3+i*.32)%1, dx=(shift-.5)*r*1.1, dy=(i-1)*r*.34
        ctx.moveTo(dx-r*.65,dy-r*.13)
        ctx.bezierCurveTo(dx-r*.26,dy+r*.38,dx+r*.26,dy-r*.38,dx+r*.65,dy+r*.13)
      }
      ctx.stroke()
    }
    ctx.restore()
    return
  }
  if (burst.kind === 'celestialRing') {
    if (burst.original && !profile.reducedVfx && art[burst.original]) {
      const key=burst.original
      skillArtUsed.add(key)
      if (art[key].bitmaps) { frame(key,Math.floor(progress*20),x,y,.54); return }
      requestSkillArt(key)
    }
    ctx.save()
    ctx.globalAlpha=.30+fade*.48
    ctx.strokeStyle=burst.color
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.ellipse(x,y,burst.radius,burst.radius*.74,0,0,2*Math.PI)
    ctx.stroke()
    for (let i=0;i<5;i++) {
      const a=i*Math.PI*2/5+progress*Math.PI*2
      const r=burst.radius*(.74-(progress*4%1)*.54)
      const dx=Math.cos(a)*r,dy=Math.sin(a)*r*.74
      ctx.beginPath()
      ctx.moveTo(x+dx,y+dy)
      ctx.lineTo(x+dx-20*Math.cos(a+.6),y+dy-18)
      ctx.stroke()
    }
    ctx.restore()
    return
  }
  if (burst.kind === 'flameHit') {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    frame('flameHit', Math.min(5, Math.floor(progress * 6)), x, y, 1)
    ctx.restore()
    return
  }
  if (burst.kind === 'groundFire') {
    // 對照 ref 火箭圖：一片火苗（火鳥燒地圖）加右下一撮餘燼（manfire），用加亮混色（原作 smoke 混色 2）
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = clamp((burst.start + burst.duration - run.time) / .4, 0, 1)
    const age = run.time - burst.start + burst.lag
    frame('groundFire', Math.floor(age / 1.2 * 30) % 30, x, y, 1)
    frame('manFire', Math.floor(age / 1.44 * 24) % 24, x + 22, y + 16, 1)
    ctx.restore()
    return
  }
  if (['beastBison', 'beastLeopard', 'beastBear'].includes(burst.kind)) {
    const group = Math.min(3, packedDirection[burst.direction])
    const pose = Math.floor((run.time - burst.start) * 14) % 8
    frame(burst.kind, group * 8 + pose, x + (burst.to.x - burst.x) * progress,
      y + (burst.to.y - burst.y) * progress, 1, burst.direction > 4)
    return
  }
  if (burst.kind.startsWith('drawSword')) {
    frame(burst.kind, Math.floor(progress * art[burst.kind].frameCount), x, y, 1, burst.flip)
    return
  }
  const effect = burstEffects[burst.kind]
  if ((burst.kind === 'frozenOrb' || burst.kind === 'thunderExplosion') &&
    (profile.reducedVfx || !art[burst.kind]?.bitmaps)) {
    if (!profile.reducedVfx && art[burst.kind]) requestSkillArt(burst.kind)
    const aerial=burst.kind==='thunderExplosion', r=aerial?224:160
    ctx.save();ctx.globalAlpha=.76*fade;ctx.strokeStyle=aerial?'#e2c0ff':'#b9fbff';ctx.lineWidth=3
    if(aerial)ctx.setLineDash([11,7])
    ctx.beginPath();ctx.ellipse(x,y+(burst.targetAltitude??0),r,r,0,0,2*Math.PI);ctx.stroke();ctx.restore()
    return
  }
  if ((burst.kind === 'windBreakMain' || burst.kind === 'windBreakSide') &&
    (profile.reducedVfx || !art[burst.kind]?.bitmaps)) {
    if (!profile.reducedVfx && art[burst.kind]) requestSkillArt(burst.kind)
    if (burst.kind === 'windBreakMain') {
      ctx.save();ctx.globalAlpha=.74*fade;ctx.strokeStyle='#c1f5a6';ctx.lineWidth=3
      ctx.beginPath();ctx.ellipse(x,y,128,128,0,0,2*Math.PI);ctx.stroke();ctx.restore()
    }
    return
  }
  if (effect && /^(?:blueDragon(?:Cut|Ground)|fierce(?:Dragon[0-3]|Land))$/.test(burst.kind) &&
    (profile.reducedVfx || !art[burst.kind]?.bitmaps)) {
    if (!profile.reducedVfx && art[burst.kind]) requestSkillArt(burst.kind)
    const fierce = burst.kind.startsWith('fierce'), ground = /Ground|Land/.test(burst.kind)
    const radius = fierce ? 128 : 96
    ctx.save();ctx.globalAlpha = .85 * fade;ctx.strokeStyle = fierce ? '#ffd78f' : '#97f4d8';ctx.lineWidth = ground ? 4 : 2
    ctx.beginPath();ctx.ellipse(x,y,radius,(ground ? .67 : .50)*radius,0,0,2*Math.PI);ctx.stroke();ctx.restore()
    return
  }
  if (effect) {
    const spriteKey = effect.sprite ?? burst.kind
    const sprites = art[spriteKey]
    const count = effect.frames ?? sprites.frameCount
    const loop = burst.loop ?? effect.loop
    const phase = loop ? ((run.time - burst.start) / loop) % 1
      : burst.kind === 'blackDragonWheel' ? ((run.time - burst.start) / .288) % 1
      : burst.kind === 'bindSeal' ? ((run.time - burst.start) / 1.581) % 1
      : burst.kind === 'iceBarrier' ? Math.min(.999, (run.time - burst.start) / 1.3)
      : burst.kind === 'taegeukMark' ? Math.min(.999, (run.time - burst.start) / .45) : progress
    const index = Math.floor(phase * count) + (burst.variant ?? 0) * count + (effect.offset ?? 0)
    const travel = burst.pingpong ? (t => t < 1 ? t : 2 - t)(((run.time - burst.start) / burst.pingpong) % 2) : progress
    const px = burst.to ? x + (burst.to.x - burst.x) * travel : x
    const py = burst.to ? y + (burst.to.y - burst.y) * travel : y
    if (burst.kind === 'poisonMist') {
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7
        frame(burst.kind, index, px + Math.cos(angle) * 57, py + Math.sin(angle) * 48, effect.scale)
      }
    }
    frame(spriteKey, index, px, py - (burst.lift ?? effect.lift ?? 0), effect.scale, burst.flip)
    return
  }
  if (burst.kind === 'spearSpin' || burst.kind === 'thunder') {
    const key = burst.kind === 'spearSpin' ? 'spearSpin' : 'thunderImpact'
    const scale = burst.kind === 'spearSpin' ? burst.radius / 218 : burst.radius / 144
    frame(key, Math.floor(progress * art[key].frameCount), x, y, scale)
    return
  }
  if (burst.kind === 'bontenTeleport') {
    if (!profile.reducedVfx && art.bontenTeleportOriginal?.bitmaps) {
      frame('bontenTeleportOriginal', Math.min(8, Math.floor(progress*9)), x, y-18, .92)
      return
    }
    drawSkillBurst({...burst,kind:'cloneAppear'})
    return
  }
  if (burst.kind === 'cloneAppear' || burst.kind === 'cloneVanish' || burst.kind === 'thorn') {
    const thorn = burst.kind === 'thorn'
    const key = thorn ? 'thornImpact' : burst.kind
    const phase = thorn ? (run.time - burst.start) % 1 : progress
    frame(key, Math.floor(phase * art[key].frameCount), x, y)
    return
  }
  if (burst.kind === 'statusRing') {
    // 第六批狀態圈：短嘅（< 1 秒）係擴散圈，長嘅係持續嘅腳底圈
    ctx.save()
    ctx.strokeStyle = burst.color ?? '#fff'
    ctx.lineWidth = 2.5
    const pulsing = burst.duration <= 1
    ctx.globalAlpha = pulsing ? fade : .55 + .25 * Math.sin(run.time * 6)
    const r = pulsing ? burst.radius * progress : burst.radius
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * .55, 0, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.restore()
    return
  }
  if (burst.kind === 'shieldBubble') {
    // 護盾：盾破咗就唔畫
    if (burst.membrane) {
      if (burst.attach?.membrane !== burst.membrane || burst.membrane.until <= run.time) return
    } else if (!burst.gold && (!burst.attach?.shield || burst.shield !== burst.attach.shield || burst.shield.until <= run.time)) return
    if (burst.membrane && !profile.reducedVfx && art.lasyaMembraneOriginal?.bitmaps) {
      frame('lasyaMembraneOriginal', Math.floor(((run.time-burst.start)*12)%10), x, y, .38)
      return
    }
    if (burst.gold && !(burst.attach?.invulnerableUntil > run.time)) return
    ctx.save()
    ctx.globalAlpha = .28 + .1 * Math.sin(run.time * 5)
    ctx.fillStyle = burst.gold ? '#ffd76a' : '#8fd8ff'
    ctx.strokeStyle = burst.gold ? '#fff0b0' : '#d8f4ff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(x, y - 26, 24, 34, 0, 0, 2 * Math.PI)
    ctx.fill()
    ctx.globalAlpha = .7
    ctx.stroke()
    ctx.restore()
    return
  }
  if (burst.kind === 'tauntRing') {
    // 挑撥：紅圈由身邊擴散到挑撥範圍
    ctx.save()
    ctx.globalAlpha = fade
    ctx.strokeStyle = '#ff6a4a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(x, y, burst.radius * progress, burst.radius * progress * .55, 0, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.restore()
    return
  }
  if (burst.kind === 'sweep') {
    ctx.save()
    ctx.globalAlpha = fade
    ctx.strokeStyle = '#ffd4ab'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(x, y, burst.radius, 0, 2 * Math.PI)
    ctx.stroke()
    ctx.restore()
    return
  }
  const fire = burst.kind === 'fire', cannon = burst.kind === 'cannon'
  const name = fire ? 'purgatoryImpact' : cannon ? 'qiImpact' : null
  const source = name && art[name]
  if (source) {
    frame(name, Math.floor(progress * source.frameCount), x, y, fire ? 2 * burst.radius / 558 : 1)
    return
  }
  const rgb = fire ? '255,124,41' : cannon ? '124,220,255' : '254,218,140'
  const radius = fire ? burst.radius : burst.radius * (.35 + progress * .65)
  ctx.save()
  ctx.translate(x, y)
  if (!fire) ctx.scale(1, .56)
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, radius)
  glow.addColorStop(0, 'rgba(' + rgb + ',' + fade * .8 + ')')
  glow.addColorStop(.65, 'rgba(' + rgb + ',' + fade * .37 + ')')
  glow.addColorStop(1, 'rgba(' + rgb + ',0)')
  ctx.fillStyle = glow
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
  ctx.strokeStyle = 'rgba(' + rgb + ',' + fade * .9 + ')'
  ctx.lineWidth = cannon ? 3.5 : 2
  ctx.beginPath()
  ctx.ellipse(0, 0, radius * .86, radius * .86, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  if (!fire && !cannon) return

  ctx.save()
  ctx.translate(x, y)
  ctx.globalAlpha = fade * .95
  ctx.lineCap = 'round'
  const count = fire ? 7 : 5
  for (let i = 0; i < count; i++) {
    const spacing = (i - (count - 1) / 2) / count
    const sway = Math.sin(i * 3.2 + progress * 4)
    const offset = spacing * radius * 1.55
    const height = (cannon ? 52 : 73) * (.65 + Math.sin(i * 2.3) * .22) * (1 - progress * .44)
    ctx.strokeStyle = fire ? (i % 2 ? '#ffd07c' : '#ff7135') : (i % 2 ? '#ecfbff' : '#74d9ff')
    ctx.lineWidth = fire ? 11 * fade + 2 : 6 * fade + 1
    ctx.beginPath()
    ctx.moveTo(offset, 1)
    ctx.quadraticCurveTo(offset - sway * 12, -height * .64, offset + sway * 11, -height)
    ctx.stroke()
  }
  ctx.restore()
}

function drawDragonDance(burst, behind) {
  const elapsed = run.time - burst.start
  const x = burst.x - camera.x, y = burst.y - camera.y
  if (elapsed < 0 || burstOutsideView(x, y)) return
  if (behind) frame('dragonFloor', Math.floor(elapsed % 1.509 / 1.509 * 21), x, y)
  for (const index of dragonFrames(elapsed)) {
    if ((dragonHeadOffsets[index][1] < 0) === behind) frame('dragonOrbit', index, x, y)
  }
}

function drawRushWarning(boss) {
  const rush = boss.rush
  if (rush?.phase !== 'windup') return
  const x = boss.x - camera.x, y = boss.y - camera.y
  const angle = Math.atan2(rush.dy, rush.dx)
  const endX = x + Math.cos(angle) * rush.length, endY = y + Math.sin(angle) * rush.length
  // Test the whole lane, not the attacker: the 40px pad includes width, outline and edge AA.
  if (Math.max(x, endX) < -40 || Math.min(x, endX) > canvas.width + 40 ||
      Math.max(y, endY) < -40 || Math.min(y, endY) > canvas.height + 40) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = '#c9353d68'
  ctx.fillRect(0, -35, rush.length, 70)
  ctx.strokeStyle = '#fbc4a7'
  ctx.lineWidth = 2
  ctx.strokeRect(0, -35, rush.length, 70)
  ctx.fillStyle = '#ffddba'
  for (let x = 26; x < rush.length; x += 40) {
    ctx.beginPath()
    ctx.moveTo(x + 7, 0)
    ctx.lineTo(x - 6, -7)
    ctx.lineTo(x - 2, 0)
    ctx.lineTo(x - 6, 7)
    ctx.fill()
  }
  ctx.restore()
}

function drawSweepWarning(boss) {
  const sweep = boss.sweep
  if (sweep?.phase !== 'windup') return
  const x = boss.x - camera.x, y = boss.y - camera.y
  const pad = sweep.radius + 4
  if (x < -pad || x > canvas.width + pad || y < -pad || y > canvas.height + pad) return
  const progress = clamp((run.time - sweep.started) / (sweep.until - sweep.started), 0, 1)
  ctx.save()
  ctx.fillStyle = 'rgba(162,49,35,.28)'
  ctx.strokeStyle = '#ffd089'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(x, y, sweep.radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgba(220,79,53,.34)'
  ctx.beginPath()
  ctx.arc(x, y, sweep.radius * progress, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function updateTown(dt) {
  if (marketWalk) {updateMarketWalk(dt);return}
  const {player} = town
  const [dx, dy] = movement()
  const speed = 223 + gearBonuses(profile).speed
  if (dx || dy) {
    if (town.goal) stopTownRoute('stopped')
    const scale = speed * dt / Math.max(1, Math.hypot(dx, dy))
    shift(player, dx * scale, dy * scale, townGround)
  } else if (town.goal) {
    const waypoint = town.route[0]
    if (waypoint) {
      steer(player, waypoint, speed, dt, townGround)
      if (distance(player, waypoint) < 2) town.route.shift()
    }
    if (distance(player, town.goal) <= 39) {
      setAction(player, 'idle')
      visitStation(town.goal)
    } else if (!town.route.length) {
      stopTownRoute('blocked')
      setAction(player, 'idle')
    }
  } else setAction(player, 'idle')
  camera.x += (player.x - canvas.width / 2 - camera.x) * Math.min(1, dt * 6)
  camera.y += (player.y - canvas.height / 2 - camera.y) * Math.min(1, dt * 6)
  town.time += dt
  player.clock += dt
}

function drawTownRoute() {
  if (mode !== 'town' || !town.goal || !town.route.length) return
  // Paint the existing nav waypoints on the ground, not a straight line through buildings.
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([3, 11])
  ctx.beginPath()
  ctx.moveTo(town.player.x - camera.x, town.player.y - camera.y)
  for (const point of town.route) ctx.lineTo(point.x - camera.x, point.y - camera.y)
  ctx.strokeStyle = '#241e24'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.strokeStyle = '#ffdf9a'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()
}

const townLabelPosition = new WeakMap()
function drawTown() {
  if (marketWalk) {drawMarketWalk();return}
  drawGround(townGround)
  drawTownRoute()
  const scenery = townProps.filter(object => art[object.sprite]).map(object => ({...object, static: true}))
  const labels = mode === 'town' ? get('townSpots').children : null
  const nearby = labels ? nearbyCampStation() : null
  const facilities = townStops.map((station, index) => {
    const label = labels?.[index]
    if (label) {
      const left = (station.x - camera.x) / canvas.width * 100
      const lift = art[station.worldSprite]?.labelLift ?? 65
      const top = (station.y - camera.y - lift) / canvas.height * 100
      const hidden = left < 6 || left > 94 || top < 16 || top > 91
      if (label.hidden !== hidden) label.hidden = hidden
      const canInteract = !hidden && nearby === station
      if (canInteract && !label.hasAttribute('aria-keyshortcuts')) {
        label.setAttribute('aria-keyshortcuts', 'E');label.title = station.label + ' · 按 E 互動'
      } else if (!canInteract && label.hasAttribute('aria-keyshortcuts')) {
        label.removeAttribute('aria-keyshortcuts');label.removeAttribute('title')
      }
      if (!hidden) {
        const last = townLabelPosition.get(label)
        if (!last || last.left !== left) label.style.left = left + '%'
        if (!last || last.top !== top) label.style.top = top + '%'
        if (!last || last.left !== left || last.top !== top) townLabelPosition.set(label, {left, top})
      }
      const going = String(town.goal === station)
      if (label.dataset.going !== going) label.dataset.going = going
    }
    return makeActor(station.sprite, station.x, station.y, {clock: town.time + index * .21, direction: 0,
      portrait: station.portrait, worldSprite: station.worldSprite})
  })
  for (const actor of [...scenery, ...facilities, town.player].sort((a, b) => a.y - b.y)) drawActor(actor)
}

function drawEscort(cart) {
  const x = cart.x - camera.x, y = cart.y - camera.y
  const goal = cart.waypoints.at(-1)
  ctx.save()
  if (!cart.arrived) {
    ctx.strokeStyle = cart.situation === '敵人攔車' ? '#ec7360' : '#9cdaa1'
    ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.arc(x, y, cart.situation === '敵人攔車' ? 83 : 155, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = '#d9c485'
    ctx.strokeRect(goal[0] - camera.x - 28, goal[1] - camera.y - 14, 56, 28)
  }
  ctx.fillStyle = '#35271a'; ctx.fillRect(x - 17, y - 5, 7, 10); ctx.fillRect(x + 10, y - 5, 7, 10)
  ctx.fillStyle = '#8d6740'; ctx.fillRect(x - 23, y - 17, 46, 15)
  ctx.fillStyle = '#d0b17c'; ctx.fillRect(x - 20, y - 19, 40, 10)
  ctx.fillStyle = '#f2dfb5'; ctx.fillRect(x - 13, y - 27, 11, 10); ctx.fillRect(x + 1, y - 29, 11, 12)
  ctx.fillStyle = '#211e1c'; ctx.fillRect(x - 25, y - 39, 50, 6)
  ctx.fillStyle = cart.hp < cart.maxHp * .35 ? '#ef866a' : '#a7e6aa'
  ctx.fillRect(x - 24, y - 38, 48 * Math.max(0,cart.hp) / cart.maxHp, 4)
  ctx.restore()
}

function drawBattleGems(camera) {
  // Render the same pickups over ground effects; readability does not change pickup range.
  if (!run?.gems.length) return
  let saved = false, fillStyle = '', outlined = false
  for (const gem of run.gems) {
    const x = gem.x - camera.x, y = gem.y - camera.y
    if (x < -12 || y < -12 || x > canvas.width + 12 || y > canvas.height + 12) continue
    if (!saved) { ctx.save(); saved = true }
    if (gem.heal) {
      if (fillStyle !== '#17232d') ctx.fillStyle = fillStyle = '#17232d'
      ctx.fillRect(x - 3, y - 9, 6, 18)
      ctx.fillRect(x - 9, y - 3, 18, 6)
      if (fillStyle !== '#ffe3ae') ctx.fillStyle = fillStyle = '#ffe3ae'
      ctx.fillRect(x - 1, y - 7, 2, 14)
      ctx.fillRect(x - 7, y - 1, 14, 2)
      continue
    }
    const large = gem.amount >= 5
    const halfW = large ? 8 : 6, halfH = large ? 10 : 8
    ctx.beginPath()
    ctx.moveTo(x, y - halfH)
    ctx.lineTo(x + halfW, y)
    ctx.lineTo(x, y + halfH)
    ctx.lineTo(x - halfW, y)
    ctx.closePath()
    const color = large ? '#83eeff' : '#74e5c3'
    if (fillStyle !== color) ctx.fillStyle = fillStyle = color
    ctx.fill()
    if (!outlined) { ctx.lineWidth = 2; ctx.strokeStyle = '#17232d'; outlined = true }
    ctx.stroke()
    if (large) {
      ctx.fillStyle = fillStyle = '#edffff'
      ctx.fillRect(x - 2, y - 2, 4, 4)
    }
  }
  if (saved) ctx.restore()
}

function draw() {
  if (!run) { drawTown(); return }
  const shaking = run.shake && run.time >= run.shake.at && run.time < run.shake.until
  const sx = shaking ? (Math.random() - .5) * 2 * run.shake.power : 0, sy = shaking ? (Math.random() - .5) * 2 * run.shake.power : 0
  const shakeX = profile.reducedVfx ? 0 : sx, shakeY = profile.reducedVfx ? 0 : sy
  camera.x += shakeX; camera.y += shakeY
  try { drawScene() } finally { camera.x -= shakeX; camera.y -= shakeY }
  // 雷擊術：閃爍效果
  const flash = run.flashAt ? run.time - run.flashAt : -1
  if (!profile.reducedVfx && flash >= 0 && flash < .22) {
    ctx.save()
    ctx.fillStyle = 'rgba(235, 240, 255, ' + (.42 * (1 - flash / .22)).toFixed(3) + ')'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }
}

const battleScenery = new WeakMap()
function staticBattleScenery(chapter) {
  let cached = battleScenery.get(chapter)
  if (cached) return cached
  const objects = chapter.rocks.map(([x, y, r]) => ({sprite: 'rock', x, y: y + 18, static: true, scale: r / 94}))
  if (chapter.wall) {
    const wall = chapter.wall
    for (let x = -901; x < 914; x += 91) {
      if (wall.gates.some(gate => Math.abs(x - gate) <= wall.gateHalf + 27)) continue
      objects.push({sprite: 'rock', x, y: wall.y + 19, static: true, scale: .58})
    }
    for (const gate of wall.rockOnly ? [] : wall.gates) {
      objects.push({sprite: 'outpost', x: gate - 91, y: wall.y + 9, static: true, scale: .78})
      objects.push({sprite: 'outpost', x: gate + 91, y: wall.y + 9, static: true, scale: .78})
    }
  }
  for (let x = -832; x < 900; x += 144) {
    if (chapter.river && Math.abs(x) < 150) continue
    for (const side of [-1, 1]) {
      const seed = hash(x, side)
      objects.push({sprite: 'tree', x: x + seed, y: side * (455 + seed), static: true, frame: seed % 8})
    }
  }
  objects.sort((a, b) => a.y - b.y)
  battleScenery.set(chapter, objects)
  return objects
}

function drawBattleLoot(camera) {
  const items = run?.lootVisuals, atlas = art.lootArt
  if (!items?.length || !atlas?.bitmaps) return
  const [ax, ay] = atlas.anchor, scale = 1.25, W = canvas.width, H = canvas.height
  let saved = false, prevAlpha = -1
  // The non-flipped loot atlas blit only changes alpha. Keep source order, fade and crop.
  for (const item of items) {
    const crop = atlas.frames['ground-' + item.id]
    if (!crop) continue
    const [page, sx, sy, w, h, fx, fy] = crop, image = atlas.bitmaps[page]
    if (!w || !h || !image) continue
    const x = item.x - camera.x, y = item.y - camera.y - 10
    const left = x + (fx - ax) * scale, top = y + (fy - ay) * scale
    if ((x || y) && (left > W + 40 || top > H + 40 || left + w * scale < -40 || top + h * scale < -40)) continue
    if (!saved) { ctx.save(); saved = true }
    const alpha = clamp((item.until - run.time) / .3, 0, 1)
    if (alpha !== prevAlpha) { ctx.globalAlpha = alpha; prevAlpha = alpha }
    ctx.drawImage(image, sx, sy, w, h, left, top, w * scale, h * scale)
  }
  if (saved) ctx.restore()
}

function drawScene() {
  const chapter = activeChapter()
  drawGround(chapter)
  const valleyResident = valleyNativeResident()
  if (valleyResident && !run.nativeResidentSpawned) {
    const x=valleyResident.at[0]-camera.x,y=valleyResident.at[1]-camera.y
    if (x>=-42&&y>=-42&&x<=canvas.width+42&&y<=canvas.height+42) {
      ctx.save();ctx.strokeStyle='#d8c49e';ctx.lineWidth=2
      ctx.beginPath();ctx.ellipse(x,y,24,10,0,0,Math.PI*2);ctx.stroke()
      ctx.fillStyle='#f3e3c1';ctx.font='bold 14px sans-serif';ctx.textAlign='center'
      ctx.fillText(valleyResident.label,x,y-22);ctx.restore()
    }
  }
  drawNightmarePass()
  drawWokouTrail()
  drawShoreCaptain()
  if(freeField?.nativePirateNotice){
    const {x,y,radius}=pirateNoticeSite;ctx.save();ctx.strokeStyle='#ffd487';ctx.fillStyle='#ffd487';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x-camera.x,y-camera.y,radius,0,Math.PI*2);ctx.stroke();ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText('洞窟告示板 · E／暫停',x-camera.x,y-camera.y-48);ctx.restore()
  }
  // Mission markers and examiners are per-run; never append them to shared scenery.
  const scenery = staticBattleScenery(chapter), objects = []
  if (run.escort) drawEscort(run.escort)
  if (chapter.contractLanterns) {
    const {posts,radius}=chapter.contractLanterns
    const active=activeContractLantern(chapter,run.storyBoss)
    ctx.save()
    ctx.font='bold 14px sans-serif';ctx.textAlign='center'
    posts.forEach(([x,y],i)=>{
      const hot=i===active
      ctx.strokeStyle=hot?'#ffe689':'#85857f';ctx.fillStyle=hot?'rgba(255,230,137,.16)':'rgba(119,119,110,.08)'
      ctx.lineWidth=hot?3:1.5
      ctx.beginPath();ctx.arc(x-camera.x,y-camera.y,radius,0,Math.PI*2);ctx.fill();ctx.stroke()
      ctx.fillStyle=ctx.strokeStyle;ctx.fillText((i===0?'西':'東')+(hot?'燈・亮':'燈'),x-camera.x,y-camera.y-radius-7)
    })
    ctx.restore()
  }
  if (run.dispatch && !run.dispatch.outcome) {
    const [x,y]=chapter.dispatch.exit
    const guard=run.dispatch.runner
    ctx.save()
    ctx.strokeStyle='#ffd487';ctx.lineWidth=3
    ctx.beginPath();ctx.arc(x-camera.x,y-camera.y,chapter.dispatch.radius,0,Math.PI*2);ctx.stroke()
    ctx.fillStyle='#ffd487';ctx.font='bold 14px sans-serif';ctx.textAlign='center'
    ctx.fillText('報信出口',x-camera.x,y-camera.y-31)
    ctx.fillText('報信斥候',guard.x-camera.x,guard.y-camera.y-59)
    ctx.restore()
  }
  if (run.reactiveArmor&&!run.reactiveArmor.done) {
    const {guard,lastKind}=run.reactiveArmor
    ctx.save()
    ctx.fillStyle=lastKind==='physical'?'#ffd487':lastKind==='magic'?'#b8d7ff':'#ffffff'
    ctx.font='bold 14px sans-serif';ctx.textAlign='center'
    ctx.fillText(lastKind==='physical'?'轉甲 · 抗物理':lastKind==='magic'?'轉甲 · 抗法術':'轉甲守衛',guard.x-camera.x,guard.y-camera.y-64)
    ctx.restore()
  }
  if (run.lureSeal&&!run.lureSeal.done) {
    const task=chapter.lureSeal,r=run.lureSeal
    const x=task.at[0]-camera.x,y=task.at[1]-camera.y,g=r.guard
    ctx.save()
    ctx.strokeStyle=ctx.fillStyle=r.broken?'#97e3af':'#ffd487';ctx.lineWidth=3
    ctx.beginPath();ctx.arc(x,y,task.radius,0,Math.PI*2);ctx.stroke()
    ctx.font='bold 14px sans-serif';ctx.textAlign='center'
    ctx.fillText(r.broken?'鎮印・已破殼':'鎮印・引蟹入圈',x,y-task.radius-8)
    if (!r.broken) {
      ctx.fillStyle='#ffd487';ctx.fillText('熔殼・打唔穿',g.x-camera.x,g.y-camera.y-64)
    }
    ctx.restore()
  }
  if(run.riftCoil){
    const cfg=chapter.riftCoil,s=run.riftCoil
    ctx.save()
    if(s.active){
      ctx.beginPath();ctx.arc(s.active.x-camera.x,s.active.y-camera.y,cfg.radius,0,Math.PI*2)
      ctx.fillStyle='rgba(243,75,85,.32)';ctx.fill()
      ctx.strokeStyle='#ff8b86';ctx.lineWidth=3;ctx.stroke()
    }
    cfg.sites.forEach((q,i)=>{
      const x=q.x-camera.x,y=q.y-camera.y,done=s.sealed[i]
      ctx.beginPath();ctx.arc(x,y,cfg.contact,0,Math.PI*2)
      ctx.strokeStyle=done?'#8cf1bb':'#f5ce85';ctx.lineWidth=2;ctx.stroke()
      ctx.fillStyle=done?'#8cf1bb':'#f5ce85';ctx.fillRect(x-5,y-19,10,25)
      ctx.textAlign='center';ctx.font='bold 12px sans-serif';ctx.fillStyle='#fff2d8'
      ctx.fillText(q.name+(done?' · 已封':''),x,y+34)
    })
    ctx.restore()
  }
  if(run.riftSample){
    const m=chapter.riftSample,s=run.riftSample
    ctx.save()
    if(s.stage!==3)for(const q of m.pools){
      const x=q.x-camera.x,y=q.y-camera.y
      ctx.beginPath();ctx.arc(x,y,q.r,0,Math.PI*2)
      ctx.fillStyle='rgba(118,68,145,.37)';ctx.fill()
      ctx.setLineDash([6,5]);ctx.strokeStyle='#d3a7ef';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])
      ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fbe6ff';ctx.fillText('污染池',x,y+4)
    }
    const target=s.stage===0?m.source:s.stage===2?m.kit:m.bank
    for(const q of [m.source,m.kit,m.bank]){
      const x=q.x-camera.x,y=q.y-camera.y,active=q===target&&s.stage!==3
      ctx.beginPath();ctx.arc(x,y,m.radius,0,Math.PI*2)
      ctx.strokeStyle=active?'#ffdc86':'#9e9fa9';ctx.lineWidth=active?3:1;ctx.stroke()
      ctx.fillStyle=active?'#ffe197':'#e2e1df';ctx.textAlign='center';ctx.font='bold 12px sans-serif'
      ctx.fillText(q.name,x,y+40);ctx.fillRect(x-5,y-10,10,12)
      if(q===m.kit&&s.stage===2&&s.clean>0){ctx.fillStyle='#a7ffcc';ctx.fillRect(x-20,y+13,40*Math.min(1,s.clean/m.cleanTime),4)}
    }
    if(s.stage===1||s.stage===2){
      ctx.fillStyle=s.stage===1?'#b9ffdc':'#edb3fb';ctx.fillRect(run.player.x-camera.x+14,run.player.y-camera.y-22,8,12)
    }
    ctx.restore()
  }
  if (run.riftWind) {
    ctx.save()
    chapter.riftWind.sites.forEach((site,i)=>{
      const used=run.riftWind.used[i],phase=riftWindPhase(chapter,site)
      const x=site.x-camera.x,y=site.y-camera.y
      if(!used&&(phase.active||phase.warning)){
        ctx.fillStyle=phase.active?'rgba(115,193,243,.21)':'rgba(115,193,243,.09)'
        ctx.fillRect(0,site.low-camera.y,canvas.width,site.high-site.low)
        ctx.strokeStyle=phase.active?'#a4e4ff':'#6f93b0';ctx.lineWidth=2
        for(let xx=25;xx<canvas.width;xx+=79){
          const yy=(site.low+site.high)/2-camera.y, end=xx+phase.direction*13
          ctx.beginPath();ctx.moveTo(xx-phase.direction*12,yy);ctx.lineTo(end,yy)
          ctx.lineTo(end-phase.direction*7,yy-6);ctx.moveTo(end,yy);ctx.lineTo(end-phase.direction*7,yy+6);ctx.stroke()
        }
      }
      ctx.fillStyle=used?'#64baad':'#324964';ctx.strokeStyle=used?'#b8fff0':'#b6e4ff';ctx.lineWidth=2
      ctx.fillRect(x-11,y-16,22,25);ctx.strokeRect(x-11,y-16,22,25)
      ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#e8faff'
      ctx.fillText(site.name+(used?' · 已止風':''),x,y+25)
    })
    ctx.restore()
  }
  if (run.riftEcho) {
    ctx.save()
    for (const p of riftEchoPoints(chapter)) {
      const x=p.x-camera.x,y=p.y-camera.y
      ctx.fillStyle=p.real?'#163e44':'#3b4354';ctx.strokeStyle=p.real?'#a8ffe7':'#a1acbf';ctx.lineWidth=3
      ctx.beginPath()
      if (p.real) {ctx.moveTo(x,y-20);ctx.lineTo(x+18,y);ctx.lineTo(x,y+20);ctx.lineTo(x-18,y);ctx.closePath()}
      else ctx.arc(x,y,14,0,Math.PI*2)
      ctx.fill();ctx.stroke()
      ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle=p.real?'#d0fff1':'#b8bdc9'
      ctx.fillText(p.real?'真印':'假影',x,y+32)
      if (p.real&&run.riftEcho.held>0) {
        ctx.strokeStyle='#c9ffe9';ctx.lineWidth=4
        ctx.beginPath();ctx.arc(x,y,25,-Math.PI/2,-Math.PI/2+2*Math.PI*Math.min(1,run.riftEcho.held/chapter.riftEcho.hold));ctx.stroke()
      }
    }
    ctx.restore()
  }
  if (run.riftBeam) {
    const b=run.riftBeam,task=chapter.riftBeam
    ctx.save()
    for (const [i,[x,y]] of task.pillars.entries()) {
      const px=x-camera.x,py=y-camera.y,used=b.used.has(i)
      ctx.fillStyle=used?'#534d58':'#5d8293';ctx.strokeStyle=used?'#8b7d80':'#c1f4ff';ctx.lineWidth=2
      ctx.beginPath();ctx.moveTo(px-16,py+13);ctx.lineTo(px-12,py-(used?6:25));ctx.lineTo(px+11,py-(used?4:25));ctx.lineTo(px+16,py+13);ctx.closePath();ctx.fill();ctx.stroke()
      if (!used) { ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#dffaff';ctx.fillText('斷碑',px,py+29) }
    }
    const a=b.active??b.flash
    if (a) {
      const x=a.x-camera.x,y=a.y-camera.y,length=b.active?riftBeamStop(task,b,a).distance:a.length
      ctx.translate(x,y);ctx.rotate(Math.atan2(a.dy,a.dx))
      ctx.fillStyle=b.active?'rgba(255,98,88,.22)':'rgba(255,199,115,.68)'
      ctx.strokeStyle=b.active?'#ff9a88':'#fff0ad';ctx.lineWidth=2
      ctx.fillRect(0,-task.halfWidth,length,2*task.halfWidth);ctx.strokeRect(0,-task.halfWidth,length,2*task.halfWidth)
      if (b.active) {ctx.beginPath();ctx.setLineDash([8,7]);ctx.moveTo(0,0);ctx.lineTo(length,0);ctx.stroke()}
    }
    ctx.restore()
  }
  if (run.riftPulse?.active) {
    const a=run.riftPulse.active,task=chapter.riftPulse,x=a.x-camera.x,y=a.y-camera.y
    const charging=run.time<a.release
    ctx.save()
    ctx.lineWidth=3
    ctx.strokeStyle='#8cefff';ctx.fillStyle='rgba(36,177,230,.16)'
    ctx.beginPath();ctx.arc(x,y,task.start-task.halfWidth,0,Math.PI*2);ctx.fill();ctx.stroke()
    if (charging) {
      ctx.strokeStyle='#ffd9a6';ctx.setLineDash([8,8])
      ctx.beginPath();ctx.arc(x,y,task.end+task.halfWidth,0,Math.PI*2);ctx.stroke()
      ctx.setLineDash([]);ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillStyle='#e2fbff'
      ctx.fillText('內圈避風 · '+(a.release-run.time).toFixed(1)+' 秒',x,y-task.start+8)
    } else {
      const radius=riftPulseRadius(task,a)
      ctx.lineWidth=task.halfWidth*2;ctx.strokeStyle='rgba(165,84,42,.54)'
      ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke()
      ctx.lineWidth=4;ctx.strokeStyle='#ffe0a0'
      ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke()
    }
    ctx.restore()
  }
  if (run.treatyCharge?.active) {
    const a=run.treatyCharge.active,x=a.x-camera.x,y=a.y-camera.y
    ctx.save()
    ctx.strokeStyle='#ffa9a2';ctx.fillStyle='rgba(150,18,8,.28)';ctx.lineWidth=4
    ctx.beginPath();ctx.arc(x,y,chapter.treatyCharge.radius,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.font='bold 14px sans-serif';ctx.fillStyle='#ffccc2';ctx.textAlign='center'
    ctx.fillText('震地 '+Math.max(0,a.at-run.time).toFixed(1)+' 秒',x,y-chapter.treatyCharge.radius-8)
    ctx.restore()
  }
  if(run.rockfallSurvey?.warning){
    const w=run.rockfallSurvey.warning,task=chapter.rockfallSurvey,x=w.x-camera.x,y=w.y-camera.y
    const time=Math.max(0,w.impact-run.time),pct=clamp(1-time/task.warning,0,1)
    ctx.save()
    ctx.strokeStyle='#ff9f99';ctx.fillStyle='rgba(153,26,16,.24)';ctx.lineWidth=4
    ctx.beginPath();ctx.arc(x,y,task.radius,0,Math.PI*2);ctx.fill();ctx.stroke()
    ctx.beginPath();ctx.arc(x,y,task.radius-9,-Math.PI/2,-Math.PI/2+pct*Math.PI*2);ctx.stroke()
    ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffccc2'
    ctx.fillText('落石 '+time.toFixed(1)+' 秒',x,y-task.radius-8)
    ctx.restore()
  }
  if(run.northPass)drawNorthPass()
  if(run.hearingTraffic)drawHearingTraffic()
  if (run.signalCrossing && run.signalCrossing.step<chapter.signalCrossing.sites.length) {
    const task=chapter.signalCrossing,step=run.signalCrossing.step,green=signalCrossingGreen(task)
    ctx.save()
    task.sites.forEach(([x,y,label],i)=>{
      const done=i<step, active=i===step, open=active&&i===green
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=done?'#a0b7b5':!active?'#dab995':open?'#9ce7a4':'#ff9f99'
      ctx.lineWidth=active?4:2;ctx.beginPath();ctx.arc(x,y,task.radius,0,Math.PI*2);ctx.stroke()
      ctx.font='bold 14px sans-serif';ctx.textAlign='center'
      ctx.fillText(label+(done?'・已過':!active?'・下一站':open?'・可通行':'・等綠燈'),x,y-task.radius-8)
    })
    ctx.restore()
  }
  if (run.supplyChoice&&run.supplyChoice.picked<0) {
    const r=run.supplyChoice,task=chapter.supplyChoice
    ctx.save()
    task.sites.forEach(([x,y,label],i)=>{
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=i===0?'#ffd489':'#9be9e0'
      ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,task.radius,0,Math.PI*2);ctx.stroke()
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText(label,x,y-task.radius-8)
      if (r.hover===i&&r.elapsed>0) {
        ctx.lineWidth=5;ctx.beginPath();ctx.arc(x,y,task.radius,-Math.PI/2,(-.5+2*r.elapsed/task.seconds)*Math.PI);ctx.stroke()
      }
    })
    ctx.restore()
  }
  if (run.cargoSort&&!run.cargoSort.done) {
    const task=chapter.cargoSort,r=run.cargoSort
    ctx.save()
    const mark=([a,b,label],color,loaded)=>{
      const x=a-camera.x,y=b-camera.y
      ctx.strokeStyle=ctx.fillStyle=color;ctx.lineWidth=2
      ctx.beginPath();ctx.arc(x,y,34,0,Math.PI*2);ctx.stroke()
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText(label+(loaded?' ✓':''),x,y-39)
    }
    task.loads.forEach((p,i)=>{if(!r.loaded[i]&&r.carry!==i)mark(p,p[3],false)})
    task.docks.forEach((p,i)=>mark(p,task.loads[i][3],r.loaded[i]))
    task.inspect?.forEach((p,i)=>{if(!r.stamped[i])mark(p,task.loads[i][3],false)})
    if(r.carry>=0) {
      ctx.fillStyle=task.loads[r.carry][3];ctx.font='bold 13px sans-serif';ctx.textAlign='center'
      ctx.fillText(task.loads[r.carry][2],run.player.x-camera.x,run.player.y-camera.y-66)
    }
    ctx.restore()
  }
  if (run.compassPosts&&!run.compassPosts.done) {
    ctx.save()
    chapter.compassPosts.sites.forEach(([x,y,sx,sy,name],i)=>{
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=run.compassPosts.hit[i]?'#83edab':'#ffe189'
      ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,30,0,Math.PI*2);ctx.stroke()
      const tx=x+sx*38,ty=y+sy*38
      ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(x,y)
      ctx.lineTo(x+sx*9+sy*6,y+sy*9-sx*6)
      ctx.moveTo(x,y);ctx.lineTo(x+sx*9-sy*6,y+sy*9+sx*6);ctx.stroke()
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText(name,x,y-42)
    })
    ctx.restore()
  }
  if (run.sealRelay&&!run.sealRelay.done) {
    const r=run.sealRelay
    ctx.save()
    chapter.sealRelay.sites.forEach(([x,y],i)=>{
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=i===r.next?'#7cf2bb':i<r.next?'#9eb3b6':'#ffcf7c'
      ctx.lineWidth=i===r.next?3:1.5
      ctx.beginPath();ctx.arc(x,y,34,0,Math.PI*2);ctx.stroke()
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText(sealRelayNames[i],x,y-8)
    })
    ctx.restore()
  }
  if (run.sluiceGauge&&!run.sluiceGauge.done) {
    const r=run.sluiceGauge,task=chapter.sluiceGauge
    ctx.save()
    const ring=([x,y],radius,ready,label)=>{
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=ready?'#72e4aa':'#ffd27c'
      ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke()
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillText(label,x,y-8)
    }
    task.controls.forEach((site,i)=>ring(site,34,r.levels[i]===1,(i?'東閘 ':'西閘 ')+sluicePositions[r.levels[i]]))
    ring(task.gauge,43,r.levels.every(n=>n===1),'水尺 '+r.read.toFixed(1)+' 秒')
    ctx.restore()
  }
  if (run.echoSurvey && !run.echoSurvey.taken) {
    const r=run.echoSurvey,task=chapter.echoSurvey
    ctx.save()
    const mark=([x,y],radius,color,label)=>{
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.arc(x,y,radius,0,Math.PI*2)
      ctx.stroke()
      if (label) {
        ctx.textAlign='center'
        ctx.font='bold 14px sans-serif'
        ctx.fillText(label,x,y-9)
      }
    }
    task.bells.forEach((point,i)=>{
      const wave=r.waves[i],color=i?'#c6abff':'#8cd5fd'
      mark(point,34,color,i?'東鐘':'南鐘')
      if (wave) {
        ctx.globalAlpha=.45
        mark(point,Math.min(task.reach,(run.time-wave.started)*task.speed),color,'')
        ctx.globalAlpha=1
      }
    })
    task.signals.forEach((point,i)=>{
      const count=r.echoes[i].filter(stamp=>stamp>run.time).length
      if (count) mark(point,39,count===2?'#a8efb0':'#a6a8ba',count===2?'真封記 · 可以抄':'單邊回聲')
    })
    ctx.restore()
  }
  if (run.realmPuzzle) {
    const task=chapter.realmPuzzle,r=run.realmPuzzle
    const gy=task.wallY-camera.y,gx=task.gate[r.side]-camera.x,w=task.gateWidth
    ctx.save()
    ctx.fillStyle=r.side?'rgba(140,107,204,.32)':'rgba(224,193,111,.30)'
    ctx.fillRect(-1800,gy-15,gx-w+1800,30)
    ctx.fillRect(gx+w,gy-15,2200,30)
    ctx.strokeStyle=r.side?'#b9a1ed':'#ecd195'
    ctx.lineWidth=3
    ctx.strokeRect(gx-w,gy-15,w*2,30)
    const mark=([x,y],radius,color,label)=>{
      x-=camera.x;y-=camera.y
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.beginPath()
      ctx.arc(x,y,radius,0,Math.PI*2)
      ctx.stroke()
      ctx.textAlign='center'
      ctx.font='bold 14px sans-serif'
      ctx.fillText(label,x,y-9)
    }
    for (const mirror of task.mirrors) mark(mirror,34,'#a8d7ee','鏡 · 切換明暗')
    task.seals.forEach((point,i)=>mark(point,39,r.ink[i]?'#aae5be':i===r.side?'#ffe19e':'#9e9ea9',
      (i?'影碑':'明碑')+(r.ink[i]?' · 已記':i===r.side?' · 可抄':' · 未顯')))
    ctx.restore()
  }
  if (run.studyDrill && !(run.studyDrill.seen.near && run.studyDrill.seen.far)) {
    const d=run.studyDrill,task=chapter.studyDrill
    const x=task.site[0]-camera.x,y=task.site[1]-camera.y
    ctx.save()
    ctx.strokeStyle='#9ccff1'
    ctx.lineWidth=2
    ctx.setLineDash([9,6])
    ctx.beginPath()
    ctx.arc(x,y,task.outer,0,Math.PI*2)
    ctx.stroke()
    ctx.strokeStyle='#ebcf96'
    ctx.beginPath()
    ctx.arc(x,y,task.near,0,Math.PI*2)
    ctx.stroke()
    ctx.setLineDash([])
    if (d.cast) {
      ctx.strokeStyle='#ff8b85'
      ctx.fillStyle='rgba(220,70,69,.34)'
      ctx.lineWidth=3
      if (d.cast.kind==='near') {
        ctx.beginPath()
        ctx.arc(x,y,task.radius,0,Math.PI*2)
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.translate(x,y)
        ctx.rotate(d.cast.angle)
        ctx.fillRect(0,-task.half,task.length,task.half*2)
        ctx.strokeRect(0,-task.half,task.length,task.half*2)
      }
    }
    ctx.restore()
    objects.push(d.examiner)
  }
  if (run.surveyRope) {
    const task=chapter.surveyRope,rope=run.surveyRope
    ctx.save()
    for (const [site,r,color,label] of [[task.start,31,'#f4c890','南樁 · 領繩'],[task.end,34,'#ade6b6','北樁 · 接繩'],[task.rubble,task.rubble[2],'#ffa29a','瓦礫 · 三倍耗繩']]) {
      const x=site[0]-camera.x,y=site[1]-camera.y
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.stroke()
      ctx.textAlign='center'
      ctx.font='bold 15px sans-serif'
      ctx.fillText(label,x,y-9)
    }
    if (rope.line.length) {
      ctx.strokeStyle=rope.phase==='done'?'#b8f2c5':'#ffd9aa'
      ctx.lineWidth=3
      ctx.beginPath()
      ctx.moveTo(rope.line[0][0]-camera.x,rope.line[0][1]-camera.y)
      for (const [x,y] of rope.line.slice(1)) ctx.lineTo(x-camera.x,y-camera.y)
      if (rope.phase==='drawing') ctx.lineTo(run.player.x-camera.x,run.player.y-camera.y)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (run.bridgeRepair) {
    const r=run.bridgeRepair, [bx,by]=chapter.bridgeRepair.site
    const x=bx-camera.x,y=by-camera.y
    ctx.save()
    ctx.strokeStyle=r.done?'#a6edbd':'#dfb985'
    ctx.fillStyle='#886342'
    ctx.lineWidth=2
    ctx.fillRect(x-31,y-12,62,24)
    ctx.strokeRect(x-31,y-12,62,24)
    ctx.fillStyle=ctx.strokeStyle
    ctx.textAlign='center'
    ctx.font='bold 15px sans-serif'
    ctx.fillText(r.done?'木橋已修好':r.started===null?'走近開工':'木橋 '+r.hp+'%',x,y-21)
    if (r.volley) {
      ctx.strokeStyle='rgba(255,95,83,.70)'
      ctx.lineWidth=9
      ctx.setLineDash([12,5])
      ctx.beginPath()
      ctx.moveTo(r.volley.x-camera.x,r.volley.y-camera.y)
      ctx.lineTo(x,y)
      ctx.stroke()
    }
    ctx.restore()
  }
  if (run.counterweight) {
    const {reset,plate}=chapter.counterweight, weight=run.counterweight
    for (const [site,color,label] of [[plate,'#9ce4b5',weight.seated ? '配重已到位' : '配重地台'],[reset,'#ffd281','重置配重']]) {
      if (site===reset && weight.seated) continue
      const x=site[0]-camera.x,y=site[1]-camera.y
      ctx.save()
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.ellipse(x,y,29,17,0,0,Math.PI*2)
      ctx.stroke()
      ctx.textAlign='center'
      ctx.font='bold 14px sans-serif'
      ctx.fillText(label,x,y-25)
      ctx.restore()
    }
    const x=weight.x-camera.x,y=weight.y-camera.y
    ctx.save()
    ctx.fillStyle=weight.seated?'#7eb69b':'#a9adb8'
    ctx.fillRect(x-14,y-11,28,21)
    ctx.strokeStyle='#e0e2ea'
    ctx.strokeRect(x-14,y-11,28,21)
    if (!weight.seated) {
      ctx.fillStyle='#ede8d9'
      ctx.textAlign='center'
      ctx.font='bold 14px sans-serif'
      ctx.fillText('推石配重',x,y-18)
    }
    ctx.restore()
  }
  if (run.watchfield && !run.watchfield.taken) {
    const task=chapter.watchfield, visible=run.watchfield.alert<40
    const showWatchMark=([worldX,worldY,r],color,label,dashed=false)=>{
      const x=worldX-camera.x,y=worldY-camera.y
      ctx.save()
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=dashed ? 2 : 3
      if (dashed) ctx.setLineDash([10,6])
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.stroke()
      if (!dashed) {
        ctx.globalAlpha=.15
        ctx.fill()
      }
      ctx.globalAlpha=1
      ctx.textAlign='center'
      ctx.font='bold 15px sans-serif'
      ctx.fillText(label,x,y-(dashed?r-18:10))
      ctx.restore()
    }
    showWatchMark(task.watch,'#ed9b92','監哨範圍',true)
    for (const cover of task.cover) showWatchMark(cover,'#8dcafa','陰影')
    showWatchMark([...task.store,38],visible?'#cbe3aa':'#edb38f',visible?'糧庫':'警戒高 · 未能開庫')
  }
  if (run.vents) {
    const drawVentMark = (worldX,worldY,r,color,label,hot=false) => {
      const x=worldX-camera.x,y=worldY-camera.y
      ctx.save()
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=hot ? 3 : 1.5
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      if (hot) {
        ctx.globalAlpha=.25 + .1*Math.sin(run.time*7)
        ctx.fill()
        ctx.globalAlpha=1
      }
      ctx.stroke()
      ctx.textAlign='center'
      ctx.font='bold 15px sans-serif'
      ctx.fillText(label,x,y-9)
      ctx.restore()
    }
    chapter.ventControl.vents.forEach(([x,y,label],i)=>{
      const on=!!(run.vents.mask & (1<<i))
      drawVentMark(x,y,43,on?'#ff8280':'#a8daad',label+(on?'喉 · 噴火':'喉 · 已關'),on)
    })
    if (run.vents.mask) for (const [x,y,,label] of chapter.ventControl.valves) drawVentMark(x,y,29,'#f7d58f',label)
  }
  if (run.diversion && !run.diversion.taken) {
    const task=chapter.ledgerDiversion, guarded=ledgerGuarded(chapter)
    for (const [site,color,label] of [[task.ledger, guarded ? '#b8c9b9' : '#a7efc1',guarded ? '交收簿 · 守衛在位' : '拾取交收簿'],[task.bell,'#ffd180','敲空籠']]) {
      const [x,y]=[site[0]-camera.x,site[1]-camera.y]
      ctx.save()
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.arc(x,y,37,0,Math.PI*2)
      ctx.stroke()
      ctx.textAlign='center'
      ctx.font='bold 15px sans-serif'
      ctx.fillText(label,x,y-9)
      ctx.restore()
    }
  }
  if (run.surge?.active) {
    const {axis,center,half} = run.surge.active
    const vertical = axis === 'x'
    const x = vertical ? center-half-camera.x : 0
    const y = vertical ? 0 : center-half-camera.y
    const width = vertical ? half*2 : canvas.width
    const height = vertical ? canvas.height : half*2
    ctx.save()
    ctx.fillStyle='rgba(237,64,67,.34)'
    ctx.strokeStyle='#ff9898'
    ctx.lineWidth=3
    ctx.fillRect(x,y,width,height)
    ctx.strokeRect(x,y,width,height)
    ctx.restore()
  }
  if (run.coldRescue) {
    const task = chapter.coldRescue
    const drawColdZone = (x,y,r,color,label) => {
      x-=camera.x; y-=camera.y
      ctx.save()
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.arc(x,y,r,0,Math.PI*2)
      ctx.globalAlpha=.16
      ctx.fill()
      ctx.globalAlpha=1
      ctx.stroke()
      ctx.textAlign='center'
      ctx.font='bold 15px sans-serif'
      ctx.fillText(label,x,y-9)
      ctx.restore()
    }
    for (const [x,y,r] of task.chill) drawColdZone(x,y,r,'#90d9ff','寒流')
    for (const [x,y] of task.heaters) drawColdZone(x,y,40,'#ffd180','暖爐')
    task.people.forEach(([x,y,label],i)=>{
      if (!run.coldRescue.saved.includes(i)) drawColdZone(x,y,42,'#caefaf',label)
    })
  }
  if (run.wards) for (const ward of run.wards) {
    const x=ward.x-camera.x,y=ward.y-camera.y
    ctx.save()
    ctx.strokeStyle=ctx.fillStyle=ward.spent ? '#b0cfbc' : ward.lit ? '#fbde82' : '#a8bfdc'
    ctx.lineWidth=ward.lit && !ward.spent ? 3 : 1.5
    ctx.beginPath()
    ctx.arc(x,y,ward.lit ? 78 : 25,0,Math.PI*2)
    ctx.stroke()
    ctx.textAlign='center'
    ctx.font='bold 15px sans-serif'
    ctx.fillText(ward.spent ? '護印已破' : ward.lit ? '引巫女入圈' : '點燈',x,y-9)
    ctx.restore()
  }
  if (run.gatePuzzle) {
    for (const mark of gateMarks(chapter)) {
      const x=mark.x-camera.x, y=mark.y-camera.y
      ctx.save()
      ctx.strokeStyle='#fadd8c'
      ctx.fillStyle='#ffecbe'
      ctx.lineWidth=2
      ctx.beginPath()
      ctx.arc(x,y,36,0,Math.PI*2)
      ctx.stroke()
      ctx.textAlign='center'
      ctx.textBaseline='middle'
      ctx.font='bold 24px sans-serif'
      ctx.fillText(mark.text,x,y)
      ctx.restore()
    }
  }
  if (run.testimony) {
    const post = chapter.testimony, record = run.testimony
    const x=post.x-camera.x, y=post.y-camera.y
    ctx.save()
    ctx.strokeStyle = record.status === 'contested' ? '#ff9898' : '#a1e6b4'
    ctx.fillStyle = ctx.strokeStyle
    ctx.globalAlpha = .62
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(x,y,post.radius,0,Math.PI*2)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(x,y,post.radius,-Math.PI/2,-Math.PI/2+Math.PI*2*record.elapsed/post.seconds)
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText(record.status === 'finished' ? '證詞已封存' : '交證點',x,y-13)
    ctx.restore()
  }
  if (run.cargo?.phase === 'dropped' || run.cargo?.phase === 'carried') {
    const dropped = run.cargo.phase === 'dropped'
    const [cx,cy] = dropped ? [run.cargo.drop.x,run.cargo.drop.y] : chapter.cargo.exit
    const x = cx - camera.x, y = cy - camera.y
    ctx.save()
    ctx.strokeStyle = dropped ? '#fde095' : '#a1e6b4'
    ctx.fillStyle = ctx.strokeStyle
    ctx.beginPath()
    ctx.ellipse(x,y,26,13,0,0,Math.PI*2)
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText(dropped ? '拾起貨袋' : '交收點',x,y-20)
    ctx.restore()
  }
  for (const marker of run?.marks ?? []) {
    objects.push({sprite: 'outpost', x: marker.x, y: marker.y, static: true, frame: marker.active ? 1 : 0, scale: .64})
    ctx.strokeStyle = marker.active ? '#a4ab78' : '#fadd8c'
    ctx.beginPath()
    ctx.ellipse(marker.x - camera.x, marker.y - camera.y, 28, 14, 0, 0, Math.PI * 2)
    if (chapter.waterHold && !marker.active) {
      const progress = Math.min(1, (marker.waterTime ?? 0) / chapter.waterHold)
      if (progress > 0) {
        ctx.stroke()
        ctx.strokeStyle = '#9fe0ff'
        ctx.beginPath()
        ctx.ellipse(marker.x - camera.x, marker.y - camera.y, 28, 14, 0, 0, Math.PI * 2 * progress)
      } else ctx.strokeStyle = '#9fe0ff'
    }
    ctx.stroke()
    if (chapter.orderedMarks && !marker.active) {
      ctx.save()
      ctx.fillStyle = '#f9da90'
      ctx.textAlign = 'center'
      ctx.font = 'bold 15px sans-serif'
      ctx.fillText(String(run.marks.indexOf(marker) + 1), marker.x - camera.x, marker.y - camera.y - 28)
      ctx.restore()
    }
  }
  for (const fire of run?.hostileFires ?? []) {
    if (fire.extinguished) continue
    const effect = art.purgatoryImpact
    frame('purgatoryImpact', Math.floor(run.time * 15) % effect.frameCount,
      fire.x - camera.x, fire.y - camera.y, fire.radius * 2 / 558)
  }
  // 貼地嘅特效（地面火、法陣）畫喺人物下面；地面火一次過畫，重疊嘅餘燼同光效合併
  if (profile.reducedVfx) drawReducedGroundEffects()
  else {
    drawGroundFires()
    for (const burst of run.skillBursts) {
      if (burst.kind === 'dragonDance') drawDragonDance(burst, true)
      else if (groundBursts.has(burst.kind) && burst.kind !== 'groundFire') drawSkillBurst(burst)
    }
  }
  drawBattleGems(camera)
  const actors = run ? [run.player, ...run.allies, ...run.summons, ...run.fallen, ...run.enemies]
    : [makeActor('hero', 173, 38, {direction: 1})]
  for (const actor of actors) objects.push(actor)
  objects.sort((a, b) => a.y - b.y)
  // Merge the two ordered streams in painter order. Cached scenery wins depth ties, as before.
  for (let ground = 0, live = 0; ground < scenery.length || live < objects.length;) {
    const useScenery = live >= objects.length || (ground < scenery.length && scenery[ground].y <= objects[live].y)
    const unit = useScenery ? scenery[ground++] : objects[live++]
    if (unit.stealthUntil > run?.time) {
      ctx.save()
      ctx.globalAlpha = .38
      drawActor(unit)
      ctx.restore()
      continue
    }
    if (unit.downedAt == null) { drawActor(unit); continue }
    ctx.save()
    ctx.globalAlpha = .32
    drawActor(unit)
    ctx.restore()
  }
  drawBattleLoot(camera)
  for (const burst of run.skillBursts) {
    if (profile.reducedVfx) {
      if (reducedBurstKeep.has(burst.kind)) drawSkillBurst(burst)
    } else if (burst.kind === 'dragonDance') drawDragonDance(burst, false)
    else if (!groundBursts.has(burst.kind)) drawSkillBurst(burst)
  }
  for (const shot of run?.shots ?? []) {
    if (shot.basic?.sprite) {
      const {frames = 1, first = 0, directional, fullDirection, scale = 1} = shot.basic
      let direction = 0
      if (directional || fullDirection) {
        const angle = shot.angle - Math.PI / 2
        direction = Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) / (Math.PI / 8))
      }
      const group = fullDirection ? (direction+16)%16 : Math.abs(direction)
      const index = first + group * frames + Math.floor((run.time - shot.born) * 20) % frames
      frame(shot.sprite, index, shot.x - camera.x, shot.y - camera.y, scale, !fullDirection && direction < 0)
      continue
    }
    if (shot.line) {
      const garuda = shot.sprite === 'garudaFlight'
      const offset = Math.PI / 2  // 火龍同火鳥原圖：第 0 組向下、第 4 組向左、第 8 組向上，向右用鏡像
      const angle = shot.angle - offset
      const direction = Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) / (Math.PI / 8))
      const count = garuda ? 16 : 12
      const animation = Math.floor((run.time - shot.born) * 18) % count
      frame(shot.sprite, Math.abs(direction) * count + animation, shot.x - camera.x,
        shot.y - camera.y - 29, 1, direction < 0)
      continue
    }
    if (shot.arc) {
      if (run.time >= shot.arc.start) {
        const count = shot.sprite === 'quakeShell' ? 2 : 6
        frame(shot.sprite, Math.floor((run.time - shot.arc.start) * 18) % count,
          shot.x - camera.x, shot.y - camera.y)
      }
      continue
    }
    if (shot.sprite === 'thunderMissile' || shot.sprite === 'novaBolt') {
      const nova = shot.sprite === 'novaBolt'
      const angle = shot.angle - Math.PI / 2
      const direction = Math.round(Math.atan2(Math.sin(angle), Math.cos(angle)) / (Math.PI / 8))
      const group = Math.abs(direction)
      const count = nova ? 11 : 15
      const animation = Math.floor((nova ? run.time - shot.born : 1.2 - shot.life) * 32) % count
      frame(shot.sprite, group * count + animation, shot.x - camera.x, shot.y - camera.y, nova ? .64 : .76, direction < 0)
      continue
    }
    if (shot.sprite === 'flameSting') {
      // 原圖 16 個方向：0 向上，順時針每格 22.5°
      const index = (Math.round((shot.angle + Math.PI / 2) / (Math.PI / 8)) % 16 + 16) % 16
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'  // 原圖外圈係發光，要加亮混色先唔會變黑邊
      frame('flameSting', index, shot.x - camera.x, shot.y - camera.y)
      ctx.restore()
      continue
    }
    if (shot.sprite === 'stabFlight') {
      ctx.save()
      ctx.translate(shot.x - camera.x, shot.y - camera.y)
      ctx.rotate(shot.angle)
      frame('stabFlight', 4, 0, 0)
      ctx.restore()
      continue
    }
    if (shot.sprite === 'stone') {
      frame('stone', Math.floor((.58 - shot.life) * 30) % 15, shot.x - camera.x, shot.y - camera.y)
      continue
    }
    const [page, sx, sy, w, h] = art.arrow.frames[4]
    ctx.save()
    ctx.translate(shot.x - camera.x, shot.y - camera.y)
    ctx.rotate(shot.angle)
    if (shot.flight) {
      const length = Math.min(shot.flight.travel, 46)
      const glow = ctx.createLinearGradient(-Math.max(1, length), 0, 8, 0)
      glow.addColorStop(0, '#ffd07900')
      glow.addColorStop(.7, '#ffd0799c')
      glow.addColorStop(1, '#fff5ca')
      ctx.strokeStyle = glow
      ctx.lineWidth = 3.5
      ctx.beginPath()
      ctx.moveTo(-length, 0)
      ctx.lineTo(9, 0)
      ctx.stroke()
    }
    if (shot.hunterTrail) {
      ctx.strokeStyle = shot.hunterTrail
      ctx.lineWidth = 2
      ctx.beginPath(); ctx.moveTo(-23, 0); ctx.lineTo(6, 0); ctx.stroke()
    }
    ctx.drawImage(art.arrow.bitmaps[page], sx, sy, w, h, -w / 2, -h / 2, w, h)
    ctx.restore()
  }
  // 敵方危險提示畫喺友方特效上面；主角腳下標記永遠睇得到
  for (const enemy of run?.enemies ?? []) drawRushWarning(enemy)
  for (const enemy of run?.enemies ?? []) drawSweepWarning(enemy)
  if (run) drawHeroMarker(run.player)
  if (run?.finalBoss?.hp > 0) {
    // 首領腳下紅圈，喺一堆特效入面都搵到佢
    const boss = run.finalBoss, x = boss.x - camera.x, y = boss.y - camera.y
    ctx.save()
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgba(235, 70, 50, ' + (.6 + Math.sin(run.time * 5) * .3).toFixed(2) + ')'
    ctx.beginPath()
    ctx.ellipse(x, y + 4, 46, 18, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  for (const hit of run?.hits ?? []) {
    const x = hit.x - camera.x, y = hit.y - camera.y
    if (burstOutsideView(x, y) || (profile.reducedVfx && hit.scale > .8)) continue
    const sprite = hit.sprite ?? 'hit', atlas = art[sprite]
    const fraction = clamp(1 - hit.time / (hit.duration ?? .21), 0, .999)
    frame(sprite, Math.floor(fraction * (hit.frames ?? atlas.frameCount)),
      x, y, hit.scale ?? .29)
  }
  if (run?.damageNumbers.length) {
    let fontSize, fillColor
    const heroX = run.player.x - camera.x, heroY = run.player.y - camera.y
    for (const number of run.damageNumbers) {

      const x = number.x - camera.x
      const y = number.y - camera.y - (damageNumberLifetime - number.time) * 44
      if (x < -120 || x > canvas.width + 120 || y < -32 || y > canvas.height + 32) continue
      // Begin the text pass only for a drawable number. Reuse its paint state across adjacent numbers.
      if (fontSize === undefined) {
        ctx.save()
        ctx.textAlign = 'center'
        ctx.lineJoin = 'round'
        ctx.lineWidth = 4
        ctx.strokeStyle = '#181710'
      }
      const size = number.kind === 'critical' ? 28 : 22
      const color = number.kind === 'player' ? '#ff8b78' : number.kind === 'critical' || number.label ? '#ffca62' : '#fff1d8'
      if (fontSize !== size) { ctx.font = size === 28 ? '800 28px system-ui, sans-serif' : '800 22px system-ui, sans-serif'; fontSize = size }
      if (fillColor !== color) { ctx.fillStyle = color; fillColor = color }
      // 喺主角身上嘅字變淡，唔好遮住主角
      const overHero = Math.abs(x - heroX) < 70 && y > heroY - 100 && y < heroY + 20
      ctx.globalAlpha = Math.min(1, number.time / .23) * (overHero && number.kind !== 'player' ? .3 : 1)
      const text = (number.label ? number.label + ' ' : '') + number.value + (number.hits > 1 ? ' ×' + number.hits : '')
      ctx.strokeText(text, x, y)
      ctx.fillText(text, x, y)
    }
    if (fontSize !== undefined) ctx.restore()
  }
}

let fittedSize = ''
function fit(recenter = true) {
  const {clientWidth: width, clientHeight: height} = canvas.parentElement
  fittedSize = width + 'x' + height
  const backingWidth = width < 620 ? 520 : 1050
  const backingHeight = Math.max(200, Math.floor((height || 560) * backingWidth / (width || 1000)))
  const previousWidth = canvas.width, previousHeight = canvas.height
  // Even assigning the same canvas dimension discards its backing buffer and drawing state.
  if (backingWidth !== previousWidth) canvas.width = backingWidth
  if (backingHeight !== previousHeight) canvas.height = backingHeight
  if (!recenter) {
    // Keep the same world point at screen centre during browser chrome and orientation changes.
    camera.x += (previousWidth - backingWidth) / 2
    camera.y += (previousHeight - backingHeight) / 2
    return
  }
  if (run) {
    camera.x = run.player.x - canvas.width / 2
    camera.y = run.player.y - canvas.height / 2
  } else {
    camera.x = town.player.x - canvas.width / 2
    camera.y = town.player.y - canvas.height / 2
  }
}
const fitViewport = () => {
  // A held touch is anchored in client coordinates. Never keep walking from a stale surface.
  const anchor = pointer?.touchBounds
  if (anchor) {
    const next = canvas.getBoundingClientRect()
    if (['left','top','width','height'].some(key => Math.abs(next[key] - anchor[key]) > 2))
      clearPointerInput()
  }
  fit(false)
}
window.addEventListener('resize', fitViewport)
// 手機轉橫／轉直：iOS 轉向時 resize 會早過版面更新，所以每幀檢查畫布外框有冇變，變咗就重新計，唔會變扁
window.addEventListener('orientationchange', () => { clearMovementInput(); setTimeout(fitViewport, 250) })
window.visualViewport?.addEventListener('resize', fitViewport)
// 用 ResizeObserver 睇住畫布外框，唔使每幀讀 clientWidth（會逼瀏覽器重排）
let refitPending = false
if (window.ResizeObserver) new ResizeObserver(() => { refitPending = true }).observe(canvas.parentElement)
function refitIfResized() {
  if (!refitPending) return
  refitPending = false
  const parent = canvas.parentElement
  if (parent.clientWidth + 'x' + parent.clientHeight !== fittedSize) fitViewport()
}
window.addEventListener('keydown', event => {
  // Leave browser shortcuts and IME/text entry to the focused control; never arm movement from them.
  if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.isComposing||event.keyCode===229||event.key==='Process') return
  if(event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return
  const key = event.key.toLowerCase()
  if(key==='x' && !event.repeat && !event.defaultPrevented && !event.shiftKey && mode==='town' && (marketWalk ? marketWalk.goal : town.goal)){
    event.preventDefault();get('stopTownRoute').click();return
  }
  if (key==='shift' && mode==='play' && !event.repeat) keys.add(key)
  if (controlKeys.has(key) && (mode === 'play' || mode === 'town')) {
    event.preventDefault()
    // A modal, focus loss or rotation may clear a held key. Require a fresh press to move again.
    if (!event.repeat) keys.add(key)
  }
  if(key==='e'&&!event.repeat&&!event.defaultPrevented&&!event.shiftKey&&mode==='town'){
    const station=marketWalk?nearbyMarketStation():nearbyCampStation()
    if(station){event.preventDefault();panelKeyboardNavigation=true;if(marketWalk)marketInteract(station);else visitStation(station);return}
  }
  if(key==='e'&&!event.repeat&&!event.shiftKey&&mode==='play'&&atPirateNotice()){event.preventDefault();panelKeyboardNavigation=true;pirateNoticeDesk();return}
  if (key === 'escape' && !event.repeat) {
    if (mode === 'confirmFieldReport') cancelFieldReport()
    else if (mode === 'confirmAbandon') cancelAbandonBattle()
    else if (mode === 'confirmPracticeRestart') cancelPracticeRestart()
    else if (mode === 'troop') closeTroop()
    else if (mode === 'townGuide') closeTownGuide()
    else if (mode === 'marketGuide') {
      event.preventDefault();resumeMarketWalk()
      get('townGuide').focus({preventScroll:true})
    }
    else if (mode === 'upgrade') deferUpgrade()
    else if (mode === 'paused') resume()
    else if (mode === 'play') pause()
    else if (!run && mode !== 'town' && mode !== 'loading') enterTown()
  }
})
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()))
function clearPointerInput() {
  const id = pointer?.id
  pointer = null
  if (id === undefined) return
  if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  const joystick = get('joystick')
  if (!joystick.hidden) joystick.hidden = true
  const knob = joystick.firstElementChild.style
  if (knob.transform) knob.transform = ''
}
function clearMovementInput() {
  keys.clear()
  clearPointerInput()
}
window.addEventListener('blur', () => {
  clearMovementInput()
  // A visible game can still lose focus (e.g. app switching or a second window).
  if (mode === 'play') pause()
})
// A hidden phone tab can skip the usual blur or pointerup before suspending.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return
  clearMovementInput()
  if (mode === 'play') pause()
})
// Suppress native menus during a live battle or an active city touch drag.
canvas.addEventListener('contextmenu', event => {
  if (get('scrim').hidden&&(mode === 'play' || mode === 'town' && pointer?.touchBounds)) event.preventDefault()
})
canvas.addEventListener('pointerdown', event => {
  if ((mode !== 'play' && mode !== 'town') || pointer || event.button !== 0) return
  // Touch and pen take over the town route before the player starts dragging.
  const directPointer = event.pointerType === 'touch' || event.pointerType === 'pen'
  // While a HUD finger owns the gesture, do not let a second phone touch cancel the town route.
  if (mode==='town' && event.pointerType==='touch' && event.isPrimary===false) return
  if (mode === 'town' && directPointer && (marketWalk?.goal || !marketWalk && town.goal)) {
    if (marketWalk) {marketWalk.goal = null; syncTownRouteControl()}
    else stopTownRoute('stopped')
    setAction(town.player, 'idle')
  }
  canvas.setPointerCapture(event.pointerId)
  pointer = {id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0}
  if (event.pointerType !== 'mouse') {
    const joystick = get('joystick')
    const bounds = canvas.getBoundingClientRect()
    if (directPointer) pointer.touchBounds = {left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height}
    joystick.hidden = false
    // Inset only the visual guide. Movement still starts at the actual finger position.
    const guide = (point, extent, half) => extent <= 2 * half ? extent / 2 : Math.max(half, Math.min(extent - half, point))
    joystick.style.left = guide(event.clientX - bounds.left, bounds.width, joystick.offsetWidth / 2 + 2) + 'px'
    joystick.style.top = guide(event.clientY - bounds.top, bounds.height, joystick.offsetHeight / 2 + 2) + 'px'
  }
})
canvas.addEventListener('pointermove', event => {
  if (pointer?.id !== event.pointerId) return
  const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y
  // Ignore tiny touch drift while resting, then smoothly reach full throw at 33 CSS px.
  // Preserve desktop mouse precision and the intended direction past the ring.
  const distance = Math.hypot(dx, dy)
  const deadzone = event.pointerType === 'touch' || event.pointerType === 'pen' ? 4 : 0
  const fullThrow = mode==='play' && event.pointerType==='touch' && wideBattleStick ? 54 : 33
  const strength = Math.min(1, Math.max(0, (distance - deadzone) / (fullThrow - deadzone)))
  pointer.dx = distance && strength ? dx / distance * strength : 0
  pointer.dy = distance && strength ? dy / distance * strength : 0
  if (event.pointerType === 'mouse') return
  // Snap the visual knob, not the movement vector, to half CSS pixels.
  // This avoids repeated styling during tiny drift and a steady full throw.
  const x = Math.round(36 * pointer.dx) / 2
  const y = Math.round(36 * pointer.dy) / 2
  const transform = x || y ? 'translate(' + x + 'px, ' + y + 'px)' : ''
  const knob = get('joystick').firstElementChild.style
  if (knob.transform !== transform) knob.transform = transform
})
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(type, event => {
    if (pointer?.id !== event.pointerId) return
    clearPointerInput()
  })
}

let promotionImportStatus = ''
const promotionUnits = ['U47', 'U44', 'U33', 'U30']
const needsPromotionArt = () => document.documentElement.dataset.artSource === 'site' &&
  promotionUnits.some(id => growth.units[id].visualPreview)

function promotionStorage(action, value) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open('gersang-openroad-art', 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore('packs')
    opening.onerror = () => reject(opening.error)
    opening.onsuccess = () => {
      const db = opening.result
      const tx = db.transaction('packs', action === 'get' ? 'readonly' : 'readwrite')
      const store = tx.objectStore('packs')
      const request = action === 'get' ? store.get('promotions') : store.put(value, 'promotions')
      tx.oncomplete = () => { db.close(); resolve(request.result) }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  })
}

// 手機版：原圖由私人雲端讀取；本機版直接用相對路徑
const artUrl = path => window.CloudArt?.enabled ? window.CloudArt.url(path) : Promise.resolve(path)

async function loadAtlas(atlas, loaded, allowMissingPages = false) {
  atlas.bitmaps = await Promise.all(atlas.pages.map(src => {
    if (!loaded.has(src)) loaded.set(src, artUrl(src).then(url => new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = url
    })))
    const page = loaded.get(src)
    return allowMissingPages ? page.catch(() => null) : page
  }))
  atlas.frameCount = Object.keys(atlas.frames).length
}

function loadMercenaryArt(sprite) {
  const atlas = art[sprite]
  if (!atlas?.lazy || atlas.bitmaps || atlas.pending) return
  atlas.pending = loadAtlas(atlas, new Map()).catch(() => {
    atlas.pending = null
  })
}

async function installPromotionArt(pack) {
  if (pack?.format !== 'gersang-promotion-art-1') throw new Error('Unknown art pack')
  const loaded = new Map()
  const updates = await Promise.all(promotionUnits.map(async id => {
    const spec = growth.units[id]
    const key = spec.originalSprite
    const atlas = pack.atlases?.[key]
    if (!Array.isArray(atlas?.pages) || !atlas.pages.length || !atlas.frames ||
      !Array.isArray(atlas.anchor) || atlas.anchor.length !== 2 || !atlas.anchor.every(Number.isFinite) ||
      !atlas.pages.every(src => typeof src === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src))) {
      throw new Error('Invalid atlas')
    }
    for (const action of ['idle', 'move', 'attack']) {
      const [starts, count, , duration] = atlas.actions?.[action] ?? []
      if (!Array.isArray(starts) || starts.length < 5 || !starts.every(Number.isInteger) ||
        !Number.isInteger(count) || count < 1 || count > 64 || !Number.isFinite(duration) || duration <= 0) {
        throw new Error('Invalid animation')
      }
      for (const start of starts) {
        for (let i = start; i < start + count; i++) {
          const frame = atlas.frames[i]
          if (!Array.isArray(frame) || frame.length !== 7 || !frame.every(Number.isFinite) ||
            !Number.isInteger(frame[0]) || !atlas.pages[frame[0]]) throw new Error('Invalid frame')
        }
      }
    }
    const decoded = {...atlas}
    await loadAtlas(decoded, loaded)
    return {spec, key, atlas: decoded}
  }))
  for (const {spec, key, atlas} of updates) {
    art[key] = atlas
    Object.assign(spec, {sprite: key, scale: spec.originalScale, visualPreview: false})
  }
}

get('promotionArtFile').addEventListener('change', async event => {
  const input = event.currentTarget
  const file = input.files[0]
  input.value = ''
  if (!file) return
  try {
    if (file.size > 10_000_000) throw new Error('File too large')
    const pack = JSON.parse(await file.text())
    await installPromotionArt(pack)
    try {
      await promotionStorage('put', pack)
      promotionImportStatus = '已儲存 · 四種轉職造型'
    } catch { promotionImportStatus = '已載入 · 重新開啟後需要再匯入' }
  } catch { promotionImportStatus = '讀唔到素材包，請揀「萬里商途-手機轉職原圖.json」' }
  if (mode === 'roster') barracks()
})

async function ready() {
  try {
    if (window.CloudArt?.enabled) {
      await window.CloudArt.ready()
      for (const [key, atlas] of Object.entries(window.CloudArt.originals || {})) {
        if (Object.hasOwn(art,key)) continue
        art[key] = {...atlas, optional:true, skillLazy:true, frameCount:Object.keys(atlas.frames).length}
        skillArtKeys.push(key)
      }
      if (new URLSearchParams(location.search).get("view") !== "originals") await syncCloudSave()
    }
    if (window.CloudArt?.enabled && new URLSearchParams(location.search).get("view") === "originals") {
      window.CloudArt.hide()
      const list = Object.keys(window.CloudArt.originals || {})
      const checks = ["localHero-hunter-idle","localHero-divineArcher-idle","localKingPortraits"]
      if (list.includes("kingBodyV06-idle")) checks.push("kingBodyV06-idle","localAwakenedKingPortraits","jigukAwakenedFire")
      const hasGwangmok = list.includes("kingBodyV07-idle")
      if (hasGwangmok) checks.push("kingBodyV07-idle","localAwakenedKingPortraits","gwangmokAwakenedWindBottom","gwangmokAwakenedWind07")
      const hasDamun=list.includes("kingBodyV08-idle")
      if(hasDamun) checks.push("kingBodyV08-idle","localAwakenedKingPortraits","kingBodyFrostTiger-idle","damunIceUp5","damunShockTop")
      const hasJungjang=list.includes("kingBodyV09-idle")
      if(hasJungjang)checks.push("kingBodyV09-idle","localAwakenedKingPortraits","jungjangAwakenedStrikeTop","jungjangAwakenedShock","jungjangAwakenedBullet")
      const sultana = [["sultanaOriginalIdle",0,3,8,53],["sultanaOriginalAttack",5,74,0,61],["sultanaOriginalFloor",12,151,26,47]]
      const availableSultana = sultana.filter(([key]) => list.includes(key))
      const menuKey = 'localOriginalMenuFaces'
      const menuFaces = list.includes(menuKey) ? Object.keys(art[menuKey].frames) : []
      const kundariChecks=[['localHookPirateFace','M63'],['abyssSavageforestMapOriginal',0],['abyssSavageforestBodyP100Original',12],['abyssSavageforestFacesOriginal','P100'],['abyssSavageforestDropsOriginal','13236'],['abyssSavageforestDropsOriginal','13235'],['abyssSavageforestDropsOriginal','8836'],['abyssOrochiMapOriginal',0],['abyssOrochiBodyP97Original',12],['abyssOrochiFacesOriginal','P97'],['abyssOrochiDropsOriginal','13230'],['abyssOrochiDropsOriginal','13229'],['abyssOrochiDropsOriginal','8833'],['abyssIceMapOriginal',0],['abyssIceBodyP98Original',12],['abyssIceFacesOriginal','P98'],['abyssIceDropsOriginal','13232'],['abyssIceDropsOriginal','13231'],['abyssIceDropsOriginal','8835'],['abyssNightmareMapOriginal',0],['abyssNightmareBodyP101Original',12],['abyssNightmareBodyP102Original',12],['abyssNightmareBodyP103Original',12],['abyssNightmareBodyP104Original',12],['abyssNightmareFacesOriginal','P101'],['abyssNightmareFacesOriginal','P102'],['abyssNightmareFacesOriginal','P103'],['abyssNightmareFacesOriginal','P104'],['abyssGuilinMapOriginal',0],['abyssGuilinBodyP99Original',12],['abyssGuilinFacesOriginal','P99'],['nightmareAltarMapOriginal',0],['nightmareAltarBodyI99Original',12],['nightmareAltarBodyI100Original',12],['nightmareAltarFacesOriginal','I99'],['nightmareAltarFacesOriginal','I100'],['ryungsanFirstMapOriginal',0],['ryungsanFirstBodyD09Original',12],['ryungsanFirstBodyD10Original',12],['ryungsanFirstFacesOriginal','D09'],['ryungsanFirstFacesOriginal','D10'],['ryungsanSecondMapOriginal',0],['ryungsanSecondBodyD14Original',12],['ryungsanSecondBodyD15Original',12],['ryungsanSecondFacesOriginal','D14'],['ryungsanSecondFacesOriginal','D15'],['nightmareRootSecondMapOriginal',0],['nightmareRootSecondBodyI35Original',12],['nightmareRootSecondBodyI36Original',12],['nightmareRootSecondFacesOriginal','I35'],['nightmareRootSecondFacesOriginal','I36'],['bontenTeleportOriginal',6],['lasyaMembraneOriginal',4],['nightmareRootFirstMapOriginal',0],['nightmareRootFirstBodyI45Original',2],['nightmareRootFirstBodyI38Original',2],['nightmareRootFirstFacesOriginal','I45'],['nightmareRootFirstFacesOriginal','I38'],...awakenedYachaBodies.map(k=>[k,2]),['nightmareRoomMapOriginal',0],['nightmareRoomBodyI09Original',1],['nightmareRoomBodyI10Original',1],['nightmareRoomFacesOriginal','I09'],['nightmareRoomFacesOriginal','I10'],['localBaseYachaFace','T87'],...baseYachaBodies.map(k=>[k,2]),['baseYachaShield',15],['baseYachaBlizzard',20],['kingBodyT65',47],['localIceGunggiFace','T65'],['iceGunggiBasicOriginal',4],...iceGunggiRainArt.map(k=>[k,10]),['nightmareSecondMapOriginal',0],['nightmareSecondBodyJ129Original',73],['nightmareSecondBodyJ134Original',0],['nightmareSecondFacesOriginal','J129'],['nightmareSecondFacesOriginal','J134'],['kingBodyD57',51],['localGunggiFace','D57'],['gunggiBasicOriginal',4],['gunggiNativeFeathers',4],['nightmareFirstMapOriginal',0],['nightmareFirstBodyJ138Original',66],['nightmareFirstBodyJ139Original',0],['nightmareFirstFacesOriginal','J138'],['nightmareFirstFacesOriginal','J139'],['kingBodyE37',90],['localTwinBladeFace','E37'],['kingBodyE38',134],['localSnowSpiritFace','E38'],['snowSpiritOriginalIce',4],['sumiMountainMapOriginal',0],['sumiMountainBodyG42Original',80],['sumiMountainBodyG77Original',50],['sumiMountainFacesOriginal','G42'],['sumiMountainFacesOriginal','G77'],['kingBodyE36',52],['localDokjoFace','E36'],['dokjoOriginalPoison',4],['ghostHideoutMapOriginal',0],['ghostHideoutBodyD61Original',51],['ghostHideoutBodyG194Original',0],['ghostHideoutFacesOriginal','D61'],['ghostHideoutFacesOriginal','G194'],['kingBodyH46',87],['localWaterHunterFace','H46'],['waterHunterIceArrow',6],['waterHunterIceTail',2],...hangsammBodies.map(k=>[k,2]),['kingBodyI12',57],['localHangsammFace','T89'],...hangsammSkillArt.map(k=>[k,3]),['ryungsanThirdMapOriginal',0],['ryungsanThirdBodyD18Original',112],['ryungsanThirdBodyD19Original',143],['ryungsanThirdFacesOriginal','D18'],['ryungsanThirdFacesOriginal','D19'],['kingBodyH45',48],['localFireLizardFace','H45'],['kingBodyT64',100],['kingBodyG193',100],['localAwakenedDochulFace','T64'],['dochulAvatarVortex',12],['guilinInnerMapOriginal',0],['guilinInnerBodyD176Original',80],['guilinInnerBodyD178Original',65],['guilinInnerFacesOriginal','D176'],['guilinInnerFacesOriginal','D178'],['kingBodyD56',100],['localDochulFace','D56'],['dochulBasicOriginal',4],['dochulGhostSpear',4],...fireDragonNativeBodies.map(k=>[k,2]),['localFireDragonFace','T121'],['fireDragonNativeRecall',20],['ghostCastleThirdMapOriginal',0],['ghostCastleThirdBodyM81Original',160],['ghostCastleThirdFaceOriginal','M81'],['kingBodyE40',61],['localTauFace','E40'],['tauNativeShock',4],['kingBodyE39',98],['localTribalElderFace','E39'],['tribalElderCactus',4],['kingBodyE41',50],['localGapmaFace','E41'],['gapmaGodSpear',9],['daeguanVillageMapOriginal',0],['daeguanVillageBodyM47Original',88],['daeguanVillageFaceOriginal','M47'],...awakenedYamantakaBodies.map(k=>[k,2]),['localAwakenedYamantakaFace','V27'],['yamantakaAwakeWind',5],['yamantakaAwakeExplode',7],...yamantakaBodies.map(k=>[k,2]),['localYamantakaFace','T88'],['yamantakaTornado',6],['underworldSecondMapOriginal',0],['underworldBodyM131Original',100],['underworldBodyM132Original',0],['underworldSecondFacesOriginal','M131'],['underworldSecondFacesOriginal','M132'],['kingBodyH44',80],['localWindBeeFace','H44'],['daidunHideoutOriginal',0],['daidunBodyD52Original',100],['daidunBodyD65Original',63],['daidunHideoutFacesOriginal','D52'],['daidunHideoutFacesOriginal','D65'],['kingBodyT66',100],['localAwakenedDollFace','T66'],['dollWindBreath1',6],['dollWindBreath2',6],['dollWindBreath3',6],['dollWindBreath4',2],['kingBodyD55',100],['localDollFace','D55'],['dollDeathbreathFire',6],['dollDeathbreathPoison',6],['dollDeathbreathIce',6],['creekSnakeBodyOriginal',89],['creekSnakeFaceOriginal','E56'],['kingBodyE43',54],['localIceGolemFace','E43'],['iceGolemOriginalBasic',4],['kingBodyE44',114],['localNahanFace','E44'],['nahanOriginalFirewall',15],['kingBodyE42',133],['localHaetaeFace','E42'],['haetaeOriginalSplash',13],['kingBodyV29-idle',0],['localAwakenedKundariFace','V29'],['kundariAwakenedFlash',10],['kundariAwakenedSpark',4],['kingBodyH47',69],['kingBodyT86-idle',0],['localKundariFamilyFaces','H47'],['localKundariFamilyFaces','T86'],['kundariSpearRain',10],['kundariShred',4]].filter(([key])=>list.includes(key))
      const chaos = ['kingBodyT62','localAwakenedBeastPortraits','chaosAwakenedThorn0','chaosAwakenedThorn1','chaosAwakenedThorn2'].filter(key=>list.includes(key))
      const ridgeProbe = [[ridgeMapArt,0,0,0,52],[creekMapArt,0,120,0,52],[ridgeMonsterArt,84,105,53,37]].filter(([key]) => list.includes(key))
      await Promise.all([...checks, ...new Set(kundariChecks.map(([key])=>key)), ...chaos, ...ridgeProbe.map(([key])=>key), ...availableSultana.map(([key]) => key), ...(menuFaces.length ? [menuKey] : [])].map(requestSkillArt))
      const sample = document.createElement("canvas")
      const baseHeight=hasJungjang?720:hasDamun?610:hasGwangmok?420:checks.length>3?280:140
      const menuTop = baseHeight + (availableSultana.length ? 86 : 0)
      const chaosTop=menuTop+Math.ceil(menuFaces.length/6)*40
      const ridgeTop=chaosTop+(chaos.length?94:0)
      const kundariTop=ridgeTop+(ridgeProbe.length?92:0)
      const ringTop=kundariTop+Math.ceil(kundariChecks.length/5)*42
      const hasJigukRing=list.includes("jigukRingOriginal")
      if (hasJigukRing) await requestSkillArt("jigukRingOriginal")
      const ridgeDropsTop=ringTop+(hasJigukRing?55:0)
      const hasRidgeDrops=list.includes("ridgeDropsOriginal")
      if (hasRidgeDrops) await requestSkillArt("ridgeDropsOriginal")
      const damunRingTop = ridgeDropsTop+(hasRidgeDrops?55:0)
      const hasDamunRing=list.includes('damunRingOriginal')
      if(hasDamunRing) await requestSkillArt('damunRingOriginal')
      const jungjangRingTop=damunRingTop+(hasDamunRing?55:0)
      const hasJungjangRing=list.includes('jungjangRingOriginal')
      if(hasJungjangRing) await requestSkillArt('jungjangRingOriginal')
      const gwangmokRingTop=jungjangRingTop+(hasJungjangRing?55:0)
      const hasGwangmokRing=list.includes('gwangmokRingOriginal')
      if(hasGwangmokRing) await requestSkillArt('gwangmokRingOriginal')
      const creekDropsTop=gwangmokRingTop+(hasGwangmokRing?55:0)
      const creekDropIds=Object.keys(art.creekDropsOriginal?.frames ?? {})
      if(creekDropIds.length) await requestSkillArt('creekDropsOriginal')
      const seaKingArmorTop=creekDropsTop+Math.ceil(creekDropIds.length/6)*42
      const hasSeaKingArmor=list.includes('seaKingArmorOriginal')
      if(hasSeaKingArmor) await requestSkillArt('seaKingArmorOriginal')
      const seaKingHelmTop=seaKingArmorTop+(hasSeaKingArmor?55:0)
      const hasSeaKingHelm=list.includes('seaKingHelmOriginal')
      if(hasSeaKingHelm) await requestSkillArt('seaKingHelmOriginal')
      const snakeDropsTop=seaKingHelmTop+(hasSeaKingHelm?55:0)
      const snakeDropIds=Object.keys(art.creekSnakeDropsOriginal?.frames ?? {})
      if(snakeDropIds.length) await requestSkillArt('creekSnakeDropsOriginal')
      const evilSpiritBootsTop=snakeDropsTop+Math.ceil(snakeDropIds.length/6)*42
      const hasEvilSpiritBoots=list.includes('evilSpiritBootsOriginal')
      if(hasEvilSpiritBoots) await requestSkillArt('evilSpiritBootsOriginal')
      const evilSpiritBeltTop=evilSpiritBootsTop+(hasEvilSpiritBoots?55:0)
      const hasEvilSpiritBelt=list.includes('evilSpiritBeltOriginal')
      if(hasEvilSpiritBelt) await requestSkillArt('evilSpiritBeltOriginal')
      const daidunDropsTop=evilSpiritBeltTop+(hasEvilSpiritBelt?55:0)
      const daidunDropIds=Object.keys(art.daidunHideoutDropsOriginal?.frames ?? {})
      if(daidunDropIds.length) await requestSkillArt('daidunHideoutDropsOriginal')
      const soulGlovesTop=daidunDropsTop+Math.ceil(daidunDropIds.length/6)*42
      const hasSoulGloves=list.includes('soulGlovesOriginal')
      if(hasSoulGloves) await requestSkillArt('soulGlovesOriginal')
      const underworldSecondDropsTop=soulGlovesTop+(hasSoulGloves?55:0)
      const underworldSecondDropIds=Object.keys(art.underworldSecondDropsOriginal?.frames ?? {})
      if(underworldSecondDropIds.length) await requestSkillArt('underworldSecondDropsOriginal')
      const villageDropsTop=underworldSecondDropsTop+Math.ceil(underworldSecondDropIds.length/6)*42
      const villageDropIds=Object.keys(art.daeguanVillageDropsOriginal?.frames ?? {})
      if(villageDropIds.length) await requestSkillArt('daeguanVillageDropsOriginal')
      const ghostCastleDropsTop=villageDropsTop+Math.ceil(villageDropIds.length/6)*42
      const ghostCastleDropIds=Object.keys(art.ghostCastleThirdDropsOriginal?.frames ?? {})
      if(ghostCastleDropIds.length) await requestSkillArt('ghostCastleThirdDropsOriginal')
      const oldCatDollTop=ghostCastleDropsTop+Math.ceil(ghostCastleDropIds.length/6)*42
      const hasOldCatDoll=list.includes('oldCatDollOriginal')
      if(hasOldCatDoll) await requestSkillArt('oldCatDollOriginal')
      const guilinDropsTop=oldCatDollTop+(hasOldCatDoll?55:0)
      const guilinDropIds=Object.keys(art.guilinInnerDropsOriginal?.frames ?? {})
      if(guilinDropIds.length) await requestSkillArt('guilinInnerDropsOriginal')
      const evilSpiritMaskTop=guilinDropsTop+Math.ceil(guilinDropIds.length/6)*42
      const hasEvilSpiritMask=list.includes('evilSpiritMaskOriginal')
      if(hasEvilSpiritMask) await requestSkillArt('evilSpiritMaskOriginal')
      const ryungsanDropsTop=evilSpiritMaskTop+(hasEvilSpiritMask?55:0)
      const ryungsanDropIds=Object.keys(art.ryungsanThirdDropsOriginal?.frames ?? {})
      if(ryungsanDropIds.length) await requestSkillArt('ryungsanThirdDropsOriginal')
      const ghostHideoutDropsTop=ryungsanDropsTop+Math.ceil(ryungsanDropIds.length/6)*42
      const ghostHideoutDropIds=Object.keys(art.ghostHideoutDropsOriginal?.frames ?? {})
      if(ghostHideoutDropIds.length) await requestSkillArt('ghostHideoutDropsOriginal')
      const sumiDropsTop=ghostHideoutDropsTop+Math.ceil(ghostHideoutDropIds.length/6)*42
      const sumiDropIds=Object.keys(art.sumiMountainDropsOriginal?.frames ?? {})
      if(sumiDropIds.length) await requestSkillArt('sumiMountainDropsOriginal')
      const nightmareFirstDropsTop=sumiDropsTop+Math.ceil(sumiDropIds.length/6)*42
      const nightmareFirstDropIds=Object.keys(art.nightmareFirstDropsOriginal?.frames ?? {})
      if(nightmareFirstDropIds.length) await requestSkillArt('nightmareFirstDropsOriginal')
      const evilSpiritArmorTop=nightmareFirstDropsTop+Math.ceil(nightmareFirstDropIds.length/6)*42
      const hasEvilSpiritArmor=list.includes('evilSpiritArmorOriginal')
      if(hasEvilSpiritArmor) await requestSkillArt('evilSpiritArmorOriginal')
      const nightmareSecondDropsTop=evilSpiritArmorTop+(hasEvilSpiritArmor?55:0)
      const nightmareSecondDropIds=Object.keys(art.nightmareSecondDropsOriginal?.frames ?? {})
      if(nightmareSecondDropIds.length) await requestSkillArt('nightmareSecondDropsOriginal')
      const nightmareRoomDropsTop=nightmareSecondDropsTop+Math.ceil(nightmareSecondDropIds.length/6)*42
      const nightmareRoomDropIds=Object.keys(art.nightmareRoomDropsOriginal?.frames ?? {})
      if(nightmareRoomDropIds.length) await requestSkillArt('nightmareRoomDropsOriginal')
      const nightmareRootFirstDropsTop=nightmareRoomDropsTop+Math.ceil(nightmareRoomDropIds.length/6)*42
      const nightmareRootFirstDropIds=Object.keys(art.nightmareRootFirstDropsOriginal?.frames ?? {})
      if(nightmareRootFirstDropIds.length) await requestSkillArt('nightmareRootFirstDropsOriginal')
      const nightmareRootSecondDropsTop=nightmareRootFirstDropsTop+Math.ceil(nightmareRootFirstDropIds.length/6)*42
      const nightmareRootSecondDropIds=Object.keys(art.nightmareRootSecondDropsOriginal?.frames ?? {})
      if(nightmareRootSecondDropIds.length) await requestSkillArt('nightmareRootSecondDropsOriginal')
      const ryungsanSecondDropsTop=nightmareRootSecondDropsTop+Math.ceil(nightmareRootSecondDropIds.length/6)*42
      const ryungsanSecondDropIds=Object.keys(art.ryungsanSecondDropsOriginal?.frames ?? {})
      if(ryungsanSecondDropIds.length) await requestSkillArt('ryungsanSecondDropsOriginal')
      const supportWeaponsTop=ryungsanSecondDropsTop+Math.ceil(ryungsanSecondDropIds.length/6)*42
      const supportWeaponsIds=Object.keys(art.nativeSupportWeaponIconsOriginal?.frames ?? {})
      if(supportWeaponsIds.length) await requestSkillArt('nativeSupportWeaponIconsOriginal')
      const ryungsanFirstDropsTop=supportWeaponsTop+Math.ceil(supportWeaponsIds.length/6)*42
      const ryungsanFirstDropIds=Object.keys(art.ryungsanFirstDropsOriginal?.frames ?? {})
      if(ryungsanFirstDropIds.length) await requestSkillArt('ryungsanFirstDropsOriginal')
      const nightmareAltarDropsTop=ryungsanFirstDropsTop+Math.ceil(ryungsanFirstDropIds.length/6)*42
      const nightmareAltarDropIds=Object.keys(art.nightmareAltarDropsOriginal?.frames ?? {})
      if(nightmareAltarDropIds.length) await requestSkillArt('nightmareAltarDropsOriginal')
      const abyssGuilinDropsTop=nightmareAltarDropsTop+Math.ceil(nightmareAltarDropIds.length/6)*42
      const abyssGuilinDropIds=Object.keys(art.abyssGuilinDropsOriginal?.frames ?? {})
      if(abyssGuilinDropIds.length) await requestSkillArt('abyssGuilinDropsOriginal')
      const abyssNightmareDropsTop=abyssGuilinDropsTop+Math.ceil(abyssGuilinDropIds.length/6)*42
      const abyssNightmareDropIds=Object.keys(art.abyssNightmareDropsOriginal?.frames ?? {})
      if(abyssNightmareDropIds.length) await requestSkillArt('abyssNightmareDropsOriginal')
      sample.width=240; sample.height=abyssNightmareDropsTop+Math.ceil(abyssNightmareDropIds.length/6)*42
      const surface=sample.getContext("2d")
      const display = (key, i, left, top, h) => {
        const atlas=art[key], spec=atlas?.frames[i], image=atlas?.bitmaps?.[spec?.[0]]
        if (!image || !spec) return false
        const [,x,y,w,height]=spec
        surface.drawImage(image,x,y,w,height,left,top,w*h/height,h)
        return true
      }
      const drawn=[display(checks[0],0,0,0,120),display(checks[1],0,75,0,120),display(checks[2],"T49",158,20,70)]
      if(list.includes("kingBodyV06-idle")) drawn.push(display(checks[3],0,0,148,110),display(checks[4],"V06",88,155,70),display(checks[5],6,154,200,45))
      if(hasGwangmok) drawn.push(display("kingBodyV07-idle",0,0,282,110),display("localAwakenedKingPortraits","V07",90,282,64),display("gwangmokAwakenedWindBottom",8,108,370,24),display("gwangmokAwakenedWind07",7,144,346,60))
      if(hasDamun) drawn.push(display("kingBodyV08-idle",0,0,420,110),display("localAwakenedKingPortraits","V08",82,443,64),
        display("kingBodyFrostTiger-idle",0,160,452,70),display("damunIceUp5",9,25,537,55),display("damunShockTop",10,142,542,55))
      if(hasJungjang)drawn.push(display("kingBodyV09-idle",0,0,610,90),display("localAwakenedKingPortraits","V09",62,632,55),
        display("jungjangAwakenedStrikeTop",8,118,628,75),display("jungjangAwakenedShock",7,184,658,42),display("jungjangAwakenedBullet",65,173,619,33))
      drawn.push(...availableSultana.map(([key,i,x,y,h]) => display(key,i,x,baseHeight+y,h)))
      drawn.push(...menuFaces.map((unit,i) => display(menuKey,unit,i%6*40,menuTop+Math.floor(i/6)*40,38)))
      const chaosFrames={kingBodyT62:52,localAwakenedBeastPortraits:'T62',chaosAwakenedThorn0:10,chaosAwakenedThorn1:10,chaosAwakenedThorn2:10}
      drawn.push(...chaos.map((key,i)=>display(key,chaosFrames[key],i*47,chaosTop+10,36)))
      drawn.push(...ridgeProbe.map(([key,i,x,y,h]) => display(key,i,x,ridgeTop+y,h)))
      drawn.push(...kundariChecks.map(([key,step],i)=>display(key,step,i%5*46,kundariTop+Math.floor(i/5)*42,35)))
      if (hasJigukRing) drawn.push(display("jigukRingOriginal","12564",8,ringTop+4,40))
      if (hasRidgeDrops) drawn.push(...[33,1109,2541].map((id,i)=>display("ridgeDropsOriginal",id,8+i*73,ridgeDropsTop+4,40)))
      if(hasDamunRing) drawn.push(display('damunRingOriginal','12562',8,damunRingTop+4,40))
      if(hasJungjangRing) drawn.push(display('jungjangRingOriginal','12563',8,jungjangRingTop+4,40))
      if(hasGwangmokRing) drawn.push(display('gwangmokRingOriginal','12561',8,gwangmokRingTop+4,40))
      drawn.push(...creekDropIds.map((id,i)=>display('creekDropsOriginal',id,i%6*40,creekDropsTop+Math.floor(i/6)*42,33)))
      if(hasSeaKingArmor) drawn.push(display('seaKingArmorOriginal',seaKingArmorId,8,seaKingArmorTop+4,40))
      if(hasSeaKingHelm) drawn.push(display('seaKingHelmOriginal',seaKingHelmId,8,seaKingHelmTop+4,40))
      drawn.push(...snakeDropIds.map((id,i)=>display('creekSnakeDropsOriginal',id,i%6*40,snakeDropsTop+Math.floor(i/6)*42,33)))
      if(hasEvilSpiritBoots) drawn.push(display('evilSpiritBootsOriginal',evilSpiritBootsId,8,evilSpiritBootsTop+4,40))
      if(hasEvilSpiritBelt) drawn.push(display('evilSpiritBeltOriginal',evilSpiritBeltId,8,evilSpiritBeltTop+4,40))
      drawn.push(...daidunDropIds.map((id,i)=>display('daidunHideoutDropsOriginal',id,i%6*40,daidunDropsTop+Math.floor(i/6)*42,33)))
      if(hasSoulGloves) drawn.push(display('soulGlovesOriginal',soulGlovesId,8,soulGlovesTop+4,40))
      drawn.push(...underworldSecondDropIds.map((id,i)=>display('underworldSecondDropsOriginal',id,i%6*40,underworldSecondDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...villageDropIds.map((id,i)=>display('daeguanVillageDropsOriginal',id,i%6*40,villageDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...ghostCastleDropIds.map((id,i)=>display('ghostCastleThirdDropsOriginal',id,i%6*40,ghostCastleDropsTop+Math.floor(i/6)*42,33)))
      if(hasOldCatDoll) drawn.push(display('oldCatDollOriginal',oldCatDollId,8,oldCatDollTop+4,40))
      drawn.push(...guilinDropIds.map((id,i)=>display('guilinInnerDropsOriginal',id,i%6*40,guilinDropsTop+Math.floor(i/6)*42,33)))
      if(hasEvilSpiritMask) drawn.push(display('evilSpiritMaskOriginal',evilSpiritMaskId,8,evilSpiritMaskTop+4,40))
      drawn.push(...ryungsanDropIds.map((id,i)=>display('ryungsanThirdDropsOriginal',id,i%6*40,ryungsanDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...ghostHideoutDropIds.map((id,i)=>display('ghostHideoutDropsOriginal',id,i%6*40,ghostHideoutDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...sumiDropIds.map((id,i)=>display('sumiMountainDropsOriginal',id,i%6*40,sumiDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...nightmareFirstDropIds.map((id,i)=>display('nightmareFirstDropsOriginal',id,i%6*40,nightmareFirstDropsTop+Math.floor(i/6)*42,33)))
      if(hasEvilSpiritArmor) drawn.push(display('evilSpiritArmorOriginal',evilSpiritArmorId,8,evilSpiritArmorTop+4,40))
      drawn.push(...nightmareSecondDropIds.map((id,i)=>display('nightmareSecondDropsOriginal',id,i%6*40,nightmareSecondDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...nightmareRoomDropIds.map((id,i)=>display('nightmareRoomDropsOriginal',id,i%6*40,nightmareRoomDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...nightmareRootFirstDropIds.map((id,i)=>display('nightmareRootFirstDropsOriginal',id,i%6*40,nightmareRootFirstDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...nightmareRootSecondDropIds.map((id,i)=>display('nightmareRootSecondDropsOriginal',id,i%6*40,nightmareRootSecondDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...ryungsanSecondDropIds.map((id,i)=>display('ryungsanSecondDropsOriginal',id,i%6*40,ryungsanSecondDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...supportWeaponsIds.map((id,i)=>display('nativeSupportWeaponIconsOriginal',id,i%6*40,supportWeaponsTop+Math.floor(i/6)*42,33)))
      drawn.push(...ryungsanFirstDropIds.map((id,i)=>display('ryungsanFirstDropsOriginal',id,i%6*40,ryungsanFirstDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...nightmareAltarDropIds.map((id,i)=>display('nightmareAltarDropsOriginal',id,i%6*40,nightmareAltarDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...abyssGuilinDropIds.map((id,i)=>display('abyssGuilinDropsOriginal',id,i%6*40,abyssGuilinDropsTop+Math.floor(i/6)*42,33)))
      drawn.push(...abyssNightmareDropIds.map((id,i)=>display('abyssNightmareDropsOriginal',id,i%6*40,abyssNightmareDropsTop+Math.floor(i/6)*42,33)))
      const verified=drawn.filter(Boolean).length
      const panel=document.createElement("section"),label=document.createElement("p")
      label.textContent="私人原圖測試：已讀到 "+list.length+" 組；已繪製 "+verified+" / "+drawn.length+" 項。冇讀寫遊戲存檔。"
      panel.style.cssText="position:fixed;inset:1em;background:#18252c;color:#eee;z-index:10000;padding:1em;overflow:auto"
      panel.append(label,sample); document.body.append(panel); return
    }
    const loaded = new Map()
    await Promise.all(Object.values(art).filter(atlas => !atlas.lazy && !atlas.skillLazy).map(atlas =>
      loadAtlas(atlas, loaded, atlas === art.lootArt)))
    if (faceSheet && window.CloudArt?.enabled) artUrl(faceSheet.src).then(url => { faceSheet.image.src = url }).catch(() => {})
    window.CloudArt?.hide()
    if (needsPromotionArt()) {
      try {
        const pack = await promotionStorage('get')
        if (pack) {
          await installPromotionArt(pack)
          promotionImportStatus = '已儲存 · 四種轉職造型'
        }
      } catch {}
    }
    loadHeroPortraits()
    fit()
    enterTown()
    let previous = performance.now()
    const tick = now => {
      const elapsed = (now - previous) / 1000
      const dt = Math.min(.045, elapsed)
      refitIfResized()
      previous = now
      if (mode === 'play') stepBattleFrame(elapsed)
      else if (mode === 'result' && run) animateHitsAndDeaths(dt)
      else if (mode === 'town') updateTown(dt)
      draw()
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  } catch {
    window.CloudArt?.hide()
    panel('讀唔到原圖', ['site', 'cloud'].includes(document.documentElement.dataset.artSource)
      ? '請確認網絡連線，再重新整理頁面。' : '請將 Gersang-Original-Art 同遊戲資料夾放埋一齊。')
  }
}
ready()

// iOS Safari 唔理 user-scalable=no：連續撳或者雙指會令成個畫面放大，打鬥中誤觸好難縮返
for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(type, event => event.preventDefault(), {passive: false})
}
document.addEventListener('touchmove', event => { if (event.touches.length > 1) event.preventDefault() }, {passive: false})
