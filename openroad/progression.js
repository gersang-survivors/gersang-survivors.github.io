'use strict'

const growth = window.PROGRESSION_DATA
// Source: Online/Quest/quest.txt #50014 and ChineseT.gts/QuestText.dat 24293–24306.
const guildLessonId = 50014
const terrainLessonId = 50015
// Native #50008 Book condition and all four reward columns are covered.
const marketTownIds = new Set(['KY000001','KY000002','KY000003','KY000004','KY000005'])
const restoredBeginnerHuntIds = new Set([50002,50007,50009,50010,50011,50012,50013])
function restoredBeginnerHunt(q){return restoredBeginnerHuntIds.has(q?.id)}
for(const [id,item,coins=5] of [[50000,4905,2],[50003,8758,2],[50004,8727,2],[50001,8762,2],[50005,8728,2],[50006,8729,2],[50002,8761,2],[50007,8777,2],[50008,8760,2],[50009,7730],[50010,8759],[50011,8763],[50012,8775],[50013,8774]]){
  const quest=growth.quests.find(q=>q.id===id)
  if(quest)quest.rewards.Items={[item]:1,11385:coins}
}
const guildLessonRewards = Object.freeze({8776:1,11385:5})
const guildLessonItemNames = Object.freeze({
  7730:'訓練生的雷擊槍－15日（不可交易）',
  8759:'訓練生的日積月累5日（不可交易）',
  4905:'縮地法－1日（不可交易；本作僅登記原作獎勵）',
  8758:'訓練生的日就月將－5日（不可交易）',
  8729:'訓練生的鬥耳戰靴（不可交易）',
  8727:'訓練生的斗耳手套（不可交易）',
  8762:'訓練生的一瀉千里－5日（不可交易）',
  8728:'訓練生的斗耳腰帶（不可交易）',
  8760:'訓練生的自我陶醉5日（不可交易）',
  8761:'訓練生的神仙丹藥－5日（不可交易）',
  8763:'訓練生的天使之翼5日（不可交易）',
  8774:'訓練生的屠羿盔甲（不可交易）',
  8775:'訓練生的屠羿頭盔（不可交易）',
  8777:'訓練生的挑釁符－3日（不可交易）',
  8776:'訓練生的屠羿戒指（不可交易）',
  11385:'[新手] 兌換銅錢（不可交易）',
  11476:'傳送符（妙賢）・教學存錄'
})
for (const [id,name] of Object.entries(guildLessonItemNames)) growth.dropNames[id] ??= name
if (growth.quests.at(-1)?.id === 50013 && !growth.quests.some(q=>q.id===guildLessonId)) {
  growth.quests.push({id:guildLessonId,title:'創立並加入商團',npc:growth.beginnerNpcs.MAPNPC1198.name,
    map:growth.quests.at(-1).map,quantity:0,target:'與盧恩繼續對話',
    rewards:{Exp:50000,Credit:100,Items:guildLessonRewards},monsters:[]})
}
// Native quest #50015, QuestText 24307–24319. The reward record is not a usable teleport.
if (growth.quests.at(-1)?.id === guildLessonId && !growth.quests.some(q=>q.id===terrainLessonId)) {
  growth.quests.push({id:terrainLessonId,title:'探查特殊地形',npc:growth.beginnerNpcs.MAPNPC1198.name,
    map:growth.quests.at(-1).map,quantity:0,target:'與盧恩繼續對話',
    rewards:{Exp:50000,Credit:100,Items:{...guildLessonRewards,11476:1}},monsters:[]})
}
// Original MonsterUpperGeneralList D55, with the same credit and roster migration as the other beasts.
// Original Taiwanese beast: do not substitute the field D52 monster, or consume the T121 dragon.
growth.units.D56 = {name:'饕餮',sprite:'merc-T89',attributes:[500,150,300,100],attack:'dochulBasic',
  damageKind:'physical',weaponType:'horn',weaponDamage:140,reach:230,damage:129,skills:['ORDER_GHOSTLANGE']}
growth.recipes.push({result:'D56',units:['E39','E40','E41'],section:'monster',credit:95,
  items:[{id:'3506',name:'封印書',quantity:3},{id:'4533',name:'兇獸之魂',quantity:10}],
  source:{file:'Online/CharInfo/MonsterUpperGeneralList.txt.txt',line:16}})
// Taiwan T121 native hall recipe; existing OpenRoad supply order makes the four materials obtainable.
growth.units.T121 = {name:'幻獸火龍',sprite:'merc-T89',attributes:[150,50,450,600],attack:'arrow',
  damageKind:'physical',weaponType:'0',weaponDamage:130,reach:235,damage:154,skills:['ORDER_FIREDRAGON_CALL','ORDER_MANAHEAL_DRAGON']}
growth.recipes.push({result:'T121',units:['E39','E40','E41'],section:'monster',credit:111,
  items:[[3506,'封印書',3],[1082,'靈魂結晶',30],[6403,'火之精靈石',20],[7341,'永劫的鬍鬚',15],[6330,'精氣之珠（火）',20]]
    .map(([id,name,quantity])=>({id:String(id),name,quantity})),
  source:{file:'Online/CharInfo/UpgradeToVillain.txt.txt',line:17}})
// E36 already has its source recipe and stats in progression-data.js. Its native basic is physical and can hit flying targets.
growth.units.E36.attack = 'arrow'
// E38 already has the source roster and recipe. Correct its basic target flags without adjusting base numeric balance.
growth.units.E38.attack = 'snowSpiritBasic'
// E37's existing recipe/stats stay unchanged; original ATB7_MONSTER_MANGLE unlocks its self order.
growth.units.E37.skills = ['ORDER_MONSTER_SSANGKALJAPI']
// D57's existing fusion and stats remain. Its original ATTACKATB_GUNGGI uses a physical projectile and can hit air.
growth.units.D57.attack = 'gunggiBasic'
// T65's existing D57 awakening remains unchanged. Native ATTACKATB_GUNGGI_ATT is physical ranged anti-air.
growth.units.T65.attack = 'iceGunggiBasic'
// T87 existing fusion/attributes remain. Its source ATTACKATB_SPECIALATTACK_MANA is a magic melee attack.
growth.units.T87.damageKind = 'magic'
// Taiwan E40 source fusion: M59/M62/M72 and 1 Seal Book.
growth.units.E40 = {name:'怪物牛魔王',sprite:'merc-M72',attributes:[170,130,150,50],attack:'melee',
  damageKind:'physical',weaponType:'stick',weaponDamage:65,reach:89,damage:63,skills:['ORDER_MONSTER_TAU']}
growth.recipes.push({result:'E40',units:['M59','M62','M72'],section:'monster',credit:0,
  items:[{id:'3506',name:'封印書',quantity:1}],
  source:{file:'Online/CharInfo/MonsterGeneralList.txt.txt',line:22}})
// Taiwan E39 source fusion: M59/M56/M55 and 1 Seal Book.
growth.units.E39 = {name:'原住民長老',sprite:'merc-M56',attributes:[80,100,120,100],attack:'elderCactus',
  damageKind:'physical',weaponType:'needle',weaponDamage:50,reach:206,damage:57,skills:['ORDER_HEAL']}
growth.recipes.push({result:'E39',units:['M59','M56','M55'],section:'monster',credit:0,
  items:[{id:'3506',name:'封印書',quantity:1}],
  source:{file:'Online/CharInfo/MonsterGeneralList.txt.txt',line:21}})
// Taiwan E41 source fusion: M64/M51/M55 and 1 Seal Book.
growth.units.E41 = {name:'甲馬',sprite:'seaPirate',attributes:[180,150,160,10],attack:'stab',
  damageKind:'physical',weaponType:'spear',weaponDamage:77.5,reach:92,damage:60,skills:['ORDER_MONSTER_GAPMA','ORDER_GOD_SPEAR']}
growth.recipes.push({result:'E41',units:['M64','M51','M55'],section:'monster',credit:0,
  items:[{id:'3506',name:'封印書',quantity:1}],
  source:{file:'Online/CharInfo/MonsterGeneralList.txt.txt'}})
growth.units.D55 = {name:'檮杌',sprite:'seaPirate',attributes:[200,150,400,100],attack:'dollBasic',
  damageKind:'magic',weaponType:'fang',weaponDamage:100,reach:176,damage:124,scale:1.12,skills:['ORDER_DEATHBREATH']}
growth.recipes.push({result:'D55',units:['E42','E43','E44'],section:'monster',credit:95,
  items:[{id:'3506',name:'封印書',quantity:3},{id:'4533',name:'兇獸之魂',quantity:10}],
  source:{file:'Online/CharInfo/MonsterUpperGeneralList.txt.txt',line:14}})
// E43 冰魔: ATTACKATB_ICETREE is magic with an ice halt; ATB_ATTACKAIR enables airborne targeting.
growth.units.E43 = {name:'冰魔',sprite:'seaPirate',attributes:[100,80,150,10],attack:'iceGolem',
  damageKind:'magic',weaponType:'0',weaponDamage:40,reach:144,damage:53,skills:[]}
// E44 羅漢銅人, a source prerequisite for D55. Basic reach/damage use OpenRoad scales.
growth.units.E44 = {name:'羅漢銅人',sprite:'seaPirate',attributes:[130,100,120,50],attack:'arrow',
  damageKind:'magic',weaponType:'bracelet',weaponDamage:62,reach:104,damage:56,skills:['ORDER_MONSTER_NAHANDONGIN']}
// E42 (獬豸) is one of source MonsterUpperGeneralList's three ingredients for future D55.
growth.units.E42 = {name:'獬豸',sprite:'seaPirate',attributes:[90,110,100,50],attack:'arrow',
  damageKind:'magic',weaponType:'0',weaponDamage:43,reach:112,damage:52,skills:['ORDER_MONSTER_CHEONGDONGSAJA']}
// 原作 M63 KIND_ON_HOOK，地面單體打擊；沿用鐵鉤海賊影格，面板數值係本作平衡。
growth.units.M63 = {name:'鐵鉤海賊', sprite:'hookPirate', attack:'melee', damageKind:'physical', weaponType:'sword',
  weaponDamage:7, reach:67, damage:38, attributes:[30,10,17,0], skills:[]}
// 神獸與持國：部份原作素材未放入私人包，公開版用原創棋子圖記。
// 神獸石像門檻為本作採用等級、材料依原作分類；朱雀選定三款不同幻獸石像。
const celestialForms = {
  E74: {name:'神獸白虎',mark:'白',color:'#b7dcce',sprite:'merc-D55',reach:103,damage:148,stats:[250,150,300,100],element:'風',skills:['ORDER_WINDKICK']},
  E75: {name:'神獸朱雀',mark:'朱',color:'#e36444',sprite:'merc-H45',reach:211,damage:138,stats:[250,150,200,200],element:'火',skill:'ORDER_PHOENIXMETEOR'},
  E76: {name:'神獸青龍',mark:'青',color:'#78d59a',sprite:'merc-D57',reach:218,damage:152,stats:[300,170,180,200],element:'雷',skills:['ORDER_WRATH']},
  E77: {name:'神獸玄武',mark:'玄',color:'#68bad3',sprite:'merc-D57',reach:118,damage:143,stats:[300,100,350,50],element:'水',skills:['ORDER_ICEABSORPTION']},
  E85: {name:'神獸麒麟',mark:'麟',color:'#d6b659',sprite:'merc-D56',reach:209,damage:155,stats:[400,200,400,200],element:'地',skill:'ORDER_WHIRLPOOL'},
  T49: {name:'持國天王',mark:'持',color:'#f3853e',sprite:'merc-T89',reach:243,damage:195,stats:[600,150,500,250],element:'火',skill:'ORDER_YEOMRYONG'},
  V06: {name:'覺醒持國天王',mark:'覺持',color:'#ff8d47',sprite:'merc-T89',reach:243,damage:207,stats:[650,170,560,270],element:'火',skill:'ORDER_GS_JIGUK_YEOMHWA'},
  T50: {name:'多聞天王',mark:'聞',color:'#7dd5ee',sprite:'merc-T87',reach:241,damage:169,stats:[300,100,450,650],element:'水',skills:['ORDER_AVALANCHE','ORDER_RECALL_HEUKGWI']},
  T51: {name:'增長天王',mark:'增',color:'#c1a8fa',sprite:'merc-T89',reach:274,damage:189,stats:[300,750,450,200],element:'雷',skills:['ORDER_NOERYONG','ORDER_LIGHTNING_ARROW']},
  V09: {name:'覺醒增長天王',mark:'覺增',color:'#d6b6ff',sprite:'merc-T89',reach:293,damage:206,stats:[315,835,480,220],
    element:'雷',skill:'ORDER_GS_JUNGJANG_LIGHTNING_STRIKE'},
  V08: {name:'覺醒多聞天王',mark:'覺聞',color:'#a3e3ff',sprite:'merc-T87',reach:245,damage:184,stats:[320,110,490,740],element:'水',
    skills:['ORDER_ICE_WATERFALL','ORDER_RECALL_FROST_TIGER']},
  V07: {name:'覺醒廣目天王',mark:'覺廣',color:'#acf6bd',sprite:'merc-T89',reach:221,damage:193,stats:[420,55,900,275],element:'風',skill:'ORDER_GS_GWANGMOK_WINDSPEAR'},
  T52: {name:'廣目天王',mark:'廣',color:'#a7edc2',sprite:'merc-T89',reach:205,damage:180,stats:[400,50,800,250],element:'風',skills:['ORDER_BREATH_OF_WIND_DRAGON']}
}
for (const [id, form] of Object.entries(celestialForms)) {
  growth.units[id] = {name:form.name,sprite:form.sprite,reach:form.reach,damage:form.damage,
    attributes:form.stats, weaponType:({T49:'JKsword',V06:'JKsword',T50:'DMsitar',V08:'DMsitar',T51:'JJbead',V09:'JJbead',T52:'KMspear',V07:'KMspear'})[id] ?? '0',
    weaponDamage:form.damage, attack:'arrow',damageKind:'physical',skills:form.skills ?? [form.skill]}
}
// 廣目天王（未覺醒）原作十級特性；覺醒用獨立配點。
growth.nativeTraits.T52 = {
  AT_GALE:{name:'狂風',detail:'風龍扇傷害 +%d%%。',maxRank:10,
    effects:{AT_GALE:[10,20,30,40,50,60,70,80,90,100]}},
  AT_WINDDRAGON_IMPACT:{name:'衝突',detail:'風龍扇命中降低敵人打抗 %d 點，維持 10 秒。同款效果取最高，唔疊加。',maxRank:10,
    effects:{AT_WINDDRAGON_IMPACT:[1,2,3,4,5,6,8,10,12,15]}}
}
// 增長天王（未覺醒）原作十級特性；普通閃電箭同雷龍擊各自處理。
growth.nativeTraits.T51 = {
  AT_ELECTRIC_SHOCK:{name:'觸電',detail:'雷龍擊傷害 +%d%%；唔影響普通閃電箭。',maxRank:10,
    effects:{AT_ELECTRIC_SHOCK:[10,20,30,40,50,60,75,90,120,150]}},
  AT_SHOCK:{name:'衝擊波',detail:'雷龍擊每次命中有 %d%% 機會造成 3 倍傷害；地面同飛行敵人分開判定。',maxRank:10,
    effects:{AT_SHOCK:[4,8,12,16,20,25,32,40,55,70]}}
}
// 多聞天王（未覺醒）原作兩項十級特性；強化換算到本作黑鬼嘅血量同攻擊。
growth.nativeTraits.T50 = {
  AT_HEUKGWI_STRENGTHENING:{name:'強化',detail:'黑鬼血量上限、普攻同冰爆傷害 +%d%%（本作將原作四圍屬性換算為以上數值）。',maxRank:10,
    effects:{AT_HEUKGWI_STRENGTHENING:[10,20,30,40,50,60,75,90,120,150]}},
  AT_HEUKGWI_CONCENTRATE:{name:'集中',detail:'雪崩傷害 +%d%%；唔影響黑鬼冰爆。',maxRank:10,
    effects:{AT_HEUKGWI_CONCENTRATE:[10,20,30,40,50,60,75,90,120,150]}}
}
// 持國天王（未覺醒）：火劫同灼傷係兩個獨立十級特性。
growth.nativeTraits.T49 = {
  AT_YEOMRYONG_DAMAGE_UP:{name:'火劫',detail:'炎龍殺陣直接傷害 +%d%%；唔增加灼傷基礎傷害。',maxRank:10,
    effects:{AT_YEOMRYONG_DAMAGE_UP:[10,20,30,40,50,60,75,90,120,150]}},
  AT_BURN_DAMAGE:{name:'灼傷',detail:'灼傷持續傷害 +%d%%，並降低受灼傷地面敵人魔抗 %d 點；同款灼傷唔疊加。',maxRank:10,
    effects:{AT_BURN_DAMAGE:[20,40,60,80,100,120,140,160,180,200],AT_BURN_MAGICRESIST:[1,2,3,4,5,6,8,10,12,15]}}
}
// 仙人萬善爺：舊客戶端嘅龍之鼓舞對應台版正式公告嘅雷主。
// V15 CharInfo: ATB_ATTACKAIR; AttackAtbInfo explicitly marks the basic attack as magic.
Object.assign(growth.units.V15,{damageKind:'magic',nativeBasicAir:true})
// T115's ordinary ATTACKATB_THUNDERSHOT is magic; preserve existing ranged air targeting.
growth.units.T115.damageKind = 'magic'
growth.nativeTraits.V15 = {
  AT_MANSEONYA_DRAGON_RAGE_DAMAGE:{name:'憤怒',detail:'龍之憤怒傷害 +%d%%；命中飛行敵人降低魔抗 %d 點，維持 10 秒。',maxRank:10,
    effects:{AT_MANSEONYA_DRAGON_RAGE_DAMAGE:[10,20,30,40,50,60,75,90,120,150],AT_MANSEONYA_MAGICRES_DOWN:[1,2,3,4,5,6,8,10,12,15]}},
  AT_MANSEONYA_DAMANGE:{name:'雷主',detail:'解鎖主人的領域（雷）：範圍內雷屬性友軍技能傷害 +%d%%，以原有 7 格為基礎再擴闊 %d 格。唔加普攻。',maxRank:10,
    effects:{AT_MANSEONYA_DAMANGE:[1,1,2,2,3,3,4,5,6,7],AT_MANSEONYA_AREA:[1,2,3,4,5,6,7,8,9,10]}}
}
// V16 main and V25 clone both use the native magic ATTACKATB_SULTANA_ATK.
growth.units.V16.damageKind = 'magic'
// V17 native ATTACKATB_YEOPO_ATK is magic; ATB_ATTACKAIR is absent.
growth.units.V17.damageKind = 'magic'
// T38 native ATTACKATB_ARJUNA_DOUBLESHOT is magic and ATB_ATTACKAIR is explicit.
Object.assign(growth.units.T38,{damageKind:'magic',nativeBasicAir:true})
// T76 awakened ARJUNA_TRIPLESHOT explicitly retains ATB_ATTACKAIR.
growth.units.T76.nativeBasicAir=true
// T27/T99 native ONMYOJI01_NORMAL is MAGIC and both explicitly carry ATB_ATTACKAIR.
for(const id of ['T27','T99']) Object.assign(growth.units[id],{damageKind:'magic',nativeBasicAir:true})
// T19/T58 physical THUNDER_VEHICLE has ATB_ATTACKAIR on both source forms.
for(const id of ['T19','T58']) growth.units[id].nativeBasicAir=true
// T123 Akbar physical A1 has ATB_ATTACKAIR; its separate sand field remains ground-only.
growth.units.T123.nativeBasicAir=true
growth.nativeTraits.V16 = {
  AT_SULTANA_FLOORING_DAMAGE:{name:'速射',detail:'大地捕食傷害 +%d%%；本體同分身嘅普攻射程 +%d 格、攻速 +%d%%。',maxRank:10,
    effects:{AT_SULTANA_FLOORING_DAMAGE:[10,20,30,40,50,60,70,80,90,100],AT_SULTANA_ATK_RANGE:[1,1,2,2,3,3,4,4,5,5],AT_SULTANA_ATK_SPEED:[2,3,5,7,9,12,15,30,40,50]}},
  AT_SULTANA_LAND_DAMAGE:{name:'地主',detail:'解鎖主人的領域（地）：範圍內地屬性友軍對地 +%d%%、對空 +%d%%，以原有 10 格為基礎再擴闊 %d 格。',maxRank:10,
    effects:{AT_SULTANA_LAND_DAMAGE:[1,1,2,2,3,3,4,5,6,7],AT_SULTANA_SKY_DAMAGE:[1,2,3,4,5,6,7,8,9,10],AT_SULTANA_PASSIVE_AREA:[1,2,3,4,5,6,7,8,9,10]}}
}
growth.nativeTraits.V5 = {
  AT_HONG_CY_DMG_UP:{name:'龍捲風',detail:'召喚龍捲風傷害 +%d%%、額外龍捲風 %d 個、每個半徑 +%d 格；命中減敵人打抗 %d 點。',maxRank:10,
    effects:{AT_HONG_CY_DMG_UP:[10,20,30,40,50,60,70,80,90,100],AT_HONG_CY_COUNT_UP:[0,0,0,0,1,1,1,1,1,2],
      AT_HONG_CY_RANGE_UP:[0,0,0,0,1,1,1,1,1,2],AT_HONG_PHYS_VALUE:[1,1,2,2,3,3,5,5,7,10]}},
  AT_HONG_BLESS_WIND_PROPERTY_UP:{name:'風主',detail:'解鎖主人的領域（風）：範圍內風屬性友軍技能傷害 +%d%%，以原有 15 格為基礎再擴闊 %d 格。唔加普攻。',maxRank:10,
    effects:{AT_HONG_BLESS_WIND_PROPERTY_UP:[1,1,2,2,3,3,4,5,6,7],AT_HONG_BLESS_WIND_RANGE_UP:[1,2,3,4,5,6,7,8,9,10]}}
}
// 覺醒持國：基礎特性每級 1 點；進階每級 2 點並要相應基礎特性。
growth.nativeTraits.V06 = {
  AT_GS_JIGUK_DAMAGE:{name:'火劫',detail:'焰火無極陣直接傷害 +%d%%。',maxRank:5,
    effects:{AT_GS_JIGUK_DAMAGE:[20,40,70,100,150]}},
  AT_GS_JIGUK_BOUNDARY_DAMAGE:{name:'經眼',detail:'每已有一層灼傷，直擊再加 %d%%（上限 %d%%）；命中有 %d%% 機會暈眩；射程 +%d 格。',maxRank:5,
    effects:{AT_GS_JIGUK_BOUNDARY_DAMAGE:[5,10,15,20,40],AT_GS_JIGUK_BOUNDARY_DAMAGE_MAX:[50,100,150,200,400],
      AT_GS_JIGUK_BOUNDARY_STUN:[2,4,6,8,10],AT_GS_JIGUK_DISTANCE_UP:[0,0,0,0,2]}},
  AT_GS_JIGUK_BURN_DAMAGE:{name:'灼傷',detail:'灼傷傷害 +%d%%，受灼傷敵人魔抗 −%d 點。',maxRank:5,
    effects:{AT_GS_JIGUK_BURN_DAMAGE:[20,50,100,150,200],AT_GS_JIGUK_BURN_MAGICRESIST:[1,3,6,10,15]}},
  AT_GS_JIGUK_BURN_ITER_DAMAGE:{name:'層火',detail:'每層灼傷加成額外 +%d%%，持續時間 +%d 秒；滿級每次施法可加兩層，總上限仍係十層。',maxRank:5,
    effects:{AT_GS_JIGUK_BURN_ITER_DAMAGE:[2,5,20,50,100],AT_GS_JIGUK_BURN_ITER_DURATION:[2,3,5,7,10],AT_GS_JIGUK_BURN_ITER_UP:[0,0,0,0,2]}}
}
// 原作 V07 Ability.lua：基礎 1 點，進階 2 點。固定傷害換算比例見戰鬥程式。
growth.nativeTraits.V07 = {
  AT_GS_GWANGMOK_WINDSPEAR_DAMAGE_UP:{name:'狂風',detail:'風極盡滅傷害 +%d%%。',maxRank:5,
    effects:{AT_GS_GWANGMOK_WINDSPEAR_DAMAGE_UP:[20,40,70,100,150]}},
  AT_GS_GWANGMOK_MAXHP_UP:{name:'連破',detail:'體質同最大體力 +%d%%；每段風極盡滅額外造成最大體力 %d‰ 嘅固定傷害，另加滿級獎勵（原作數值 %d，本作換算）。',maxRank:5,
    effects:{AT_GS_GWANGMOK_MAXHP_UP:[2,5,10,15,30],AT_GS_GWANGMOK_CONTINUE_ADD_DAMAGE:[3,8,15,25,50],
      AT_GS_GWANGMOK_INCREASE_FIXED_DAMAGE:[0,0,0,0,250]}},
  AT_GS_GWANGMOK_WIND_PHYSICSRESIST:{name:'衝突',detail:'風極盡滅命中減打抗 %d 點，維持 10 秒；同風龍扇取最高，唔疊加。',maxRank:5,
    effects:{AT_GS_GWANGMOK_WIND_PHYSICSRESIST:[1,3,6,10,15]}},
  AT_GS_GWANGMOK_INCREASE_DAMAGE:{name:'神步',detail:'每次風極盡滅有效施法疊 +%d%% 傷害，第三次額外 +%d%% 後重新計；滿級射程同範圍 +1 格、受傷 −%d%%。',maxRank:5,
    effects:{AT_GS_GWANGMOK_INCREASE_DAMAGE:[2,5,10,20,40],AT_GS_GWANGMOK_COMBO_ADD_DAMAGE:[10,25,50,150,200],
      AT_GS_GWANGMOK_DAMAGED_DOWN_UP:[0,0,0,0,50]}}
}
growth.nativeTraits.V08 = {
  AT_AWAKE_DAMUN_STRENGTHENING_STAT:{name:'強化',detail:'瑞虎四圍 +%d%%；清冰激流減敵人魔抗 %d 點，維持 10 秒。',maxRank:5,
    effects:{AT_AWAKE_DAMUN_STRENGTHENING_STAT:[20,40,70,100,150],AT_AWAKE_DAMUN_STRENGTHENING_MAGICRESIST:[1,3,6,10,15]}},
  AT_AWAKE_DAMUN_REST_ADD_WATERFALL_DAMAGE:{name:'安息',detail:'瑞虎在場時清冰激流 +%d%%；寒霜衝擊令敵人 %d 秒內受傷 +%d%%。滿級衝擊機率 %d%%、清冰激流範圍 +%d 格。',maxRank:5,
    effects:{AT_AWAKE_DAMUN_REST_ADD_WATERFALL_DAMAGE:[2,3,5,30,80],AT_AWAKE_DAMUN_REST_SHOCK_TIME:[5,5,5,5,5],
      AT_AWAKE_DAMUN_REST_SHOCK_WATERFALL_DAMAGE:[1,2,3,7,10],AT_AWAKE_DAMUN_REST_SHOCK_PERCENT:[0,0,0,0,100],AT_AWAKE_DAMUN_REST_AREA:[0,0,0,0,2]}},
  AT_AWAKE_DAMUN_CONCENTRATE_DAMAGE:{name:'集中',detail:'清冰激流傷害 +%d%%。',maxRank:5,
    effects:{AT_AWAKE_DAMUN_CONCENTRATE_DAMAGE:[20,50,70,100,150]}},
  AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE:{name:'專心',detail:'清冰激流命中目標越少越強；多目標基本 +%d%%，單一目標最高 +%d%%；滿級射程獎勵原作值 %d，本作換算為射程、半徑各加一格。',maxRank:5,
    effects:{AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE:[2,3,5,10,25],AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE_MAX:[20,30,50,100,250],
      AT_AWAKE_DAMUN_WHOLEHEARTEDLY_RANGE:[0,0,0,0,2]}}
}
growth.nativeTraits.V09 = {
  AT_GS_JUNGJANG_ELECTRIC_SHOCK:{name:'觸電',detail:'天宮雷擊傷害 +%d%%。',maxRank:5,
    effects:{AT_GS_JUNGJANG_ELECTRIC_SHOCK:[20,50,70,100,150]}},
  AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RATE:{name:'連爆',detail:'天宮雷擊有 %d%% 機會附上 10 秒電印；再成功疊印就引爆。主目標受 %d%%、附近敵人受 %d%% 雷擊基礎傷害；滿級射程 +%d 格。',maxRank:5,
    effects:{AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RATE:[2,3,5,15,50],AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_TARGET_DMG:[100,150,200,300,400],
      AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_SPLASH_DMG:[50,75,100,150,200],AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RANGE:[0,0,0,0,2]}},
  AT_GS_JUNGJANG_SHOCK_DAMAGE:{name:'衝擊波',detail:'每段天宮雷擊有 %d%% 機會造成三倍傷害，飛行敵人魔抗 −%d 點，維持 15 秒。',maxRank:5,
    effects:{AT_GS_JUNGJANG_SHOCK_DAMAGE:[4,10,20,40,70],AT_GS_JUNGJANG_SHOCK_MAGICRESIST:[1,3,6,10,15]}},
  AT_GS_JUNGJANG_REMOTE_CRITICAL_DMG:{name:'遠距',detail:'天宮雷擊爆擊傷害 +%d%%；對空中敵人傷害為 %d 倍。',maxRank:5,
    effects:{AT_GS_JUNGJANG_REMOTE_CRITICAL_DMG:[2,3,5,20,50],AT_GS_JUNGJANG_REMOTE_AIR_DMG:[1,1,1,1,2]}}
}
const celestialMaterials = {
  6886:'武神的增長天王',6328:'精氣之珠（雷）',10878:'記憶的書板（雷）',
  6887:'武神的多聞天王',6329:'精氣之珠（水）',10877:'記憶的書板（水）',
  7357:'武神的廣目天王',6327:'精氣之珠（風）',10876:'記憶的書板（風）',
  7358:'武神的持國天王',5798:'力量的根源',5860:'覺醒石',6330:'精氣之珠（火）',10875:'記憶的書板（火）',10745:'[遺物] 法輪碎片',
  3817:'瘟神之石像（200級）',3828:'猿公之石像（200級）',3839:'雷獸之石像（200級）',
  3861:'白虎之石像（200級）',3872:'朱雀之石像（200級）',3883:'玄武之石像（200級）',3894:'青龍之石像（200級）',
  3896:'神獸之根源（朱雀）',3899:'神獸之根源（麒麟）',3506:'封印書',
  5789:'火焰石',5751:'梵字石板（抗）',4066:'神獸符朱雀（朱雀）',
  3897:'神獸之根源（玄武）',5788:'結冰石',5750:'梵字石板（貝伊）',4067:'神獸符玄武（玄武）',
  3898:'神獸之根源（青龍）',5855:'雷精石',5748:'梵字石板（馬）',4065:'神獸符青龍（青龍）',
  3895:'神獸之根源（白虎）',5902:'楓葉石',5749:'梵字石板（防）',4064:'神獸符白虎（白虎）'
}
for (const [result,units,unitLevel,materials] of [
  ['E74',[],0,[[3817,1],[3828,1],[3839,1],[3895,10],[3506,3]]],
  ['E75',[],0,[[3817,1],[3828,1],[3839,1],[3896,10],[3506,3]]],
  ['E76',[],0,[[3817,1],[3828,1],[3839,1],[3898,10],[3506,3]]],
  ['E77',[],0,[[3817,1],[3828,1],[3839,1],[3897,10],[3506,3]]],
  ['E85',[],0,[[3861,1],[3872,1],[3883,1],[3894,1],[3899,10],[3506,4]]],
  ['T49',['E85','E75'],200,[[5789,50],[5751,20],[4066,1],[3506,2]]],
  ['T50',['E85','E77'],200,[[5788,50],[5750,20],[4067,1],[3506,2]]],
  ['T51',['E85','E76'],200,[[5855,50],[5748,20],[4065,1],[3506,2]]],
  ['T52',['E85','E74'],200,[[5902,50],[5749,20],[4064,1],[3506,2]]]
]) {
  growth.recipes.push({result,units,unitLevel,section:'celestial',credit:0,
    items:materials.map(([id,quantity])=>({id:String(id),quantity,name:celestialMaterials[id]}))})
}
// 覺醒配方按原作 FourDevaList；軍需來源同保留等級係本作規則。
growth.recipes.push({result:'V06',units:['T49'],unitLevel:260,credit:130,section:'celestial',awakening:true,
  items:[[7358,1],[4066,1],[5798,10],[5860,5],[6330,30],[10875,20],[10745,8]]
    .map(([id,quantity])=>({id:String(id),quantity,name:celestialMaterials[id]}))})
growth.recipes.push({result:'V07',units:['T52'],unitLevel:260,credit:130,section:'celestial',awakening:true,
  items:[[7357,1],[4064,1],[5798,10],[5860,5],[6327,30],[10876,20],[10745,8]]
    .map(([id,quantity])=>({id:String(id),quantity,name:celestialMaterials[id]}))})
growth.recipes.push({result:'V08',units:['T50'],unitLevel:260,credit:130,section:'celestial',awakening:true,
  items:[[6887,1],[4067,1],[5798,10],[5860,5],[6329,30],[10877,20],[10745,8]]
    .map(([id,quantity])=>({id:String(id),quantity,name:celestialMaterials[id]}))})
growth.recipes.push({result:'V09',units:['T51'],unitLevel:260,credit:130,section:'celestial',awakening:true,
  items:[[6886,1],[4065,1],[5798,10],[5860,5],[6328,30],[10878,20],[10745,8]]
    .map(([id,quantity])=>({id:String(id),quantity,name:celestialMaterials[id]}))})
// 原作比例：所有角色同怪物都用原圖大小顯示，唔再個別放大縮細
for (const unit of Object.values(growth.units)) unit.scale = 1
// 原作 FourDevaList：混沌覺醒。沿用本作凶獸覺醒門檻，等級同編隊保留。
// Verified Wind beast awakening; use the existing OpenRoad beast awakening progression/level retention.
// T64 uses the existing beast awakening and does not consume the separate Fire Dragon unit.
growth.units.T64 = {...growth.units.D56,name:'覺醒饕餮',attributes:[800,100,500,100],attack:'arrow',damage:168,weaponDamage:180,
  skills:['ORDER_RECALL_HWASIN']}
growth.promotions.D56 = {target:'T64',kind:'awakening',credit:0,level:0,
  items:[[5789,'火焰石',50],[5751,'梵字石板（抗）',25],[6055,'燃燒的灰燼',50],[206,'火龍珠',100],[4533,'兇獸之魂',50],
    [5798,'力量的根源',2],[5860,'覺醒石',3]].map(([id,name,quantity])=>({id:String(id),name,quantity}))}
growth.nativeTraits.T64 = {
  AT_BERSERKER_IMPACT:{name:'強化',maxRank:10,detail:'火焰饕餮嘅力量同最大體力 +%d%%；本作力量加成換算成普攻同火旋風傷害。',
    effects:{AT_BERSERKER_IMPACT:[10,20,30,40,50,60,70,80,90,100]}},
  AT_DESTRUCTION:{name:'破壞（專武）',maxRank:10,detail:'原作專武轉移力量 +%d%%；本作未開放呢件專武。',
    effects:{AT_DESTRUCTION:[1,2,3,4,5,6,8,10,12,15]}}
}
growth.units.T66 = {...growth.units.D55,name:'覺醒檮杌',attributes:[200,100,800,250],damage:164,weaponDamage:150,
  skills:['ORDER_WIND_DRAGON_BREATH']}
growth.promotions.D55 = {target:'T66',kind:'awakening',credit:0,level:0,
  items:[[5902,'楓葉石',50],[5749,'梵字石板（防）',25],[5903,'染上楓紅的尾毛',50],[6281,'狂風花',25],
    [4533,'兇獸之魂',50],[5798,'力量的根源',2],[5860,'覺醒石',3]].map(([id,name,quantity])=>({id:String(id),name,quantity}))}
growth.nativeTraits.T66 = {
  AT_WIND_BREATH:{name:'充息',maxRank:10,detail:'風龍之息傷害 +%d%%。',
    effects:{AT_WIND_BREATH:[10,20,30,40,50,60,75,90,120,150]}},
  AT_TENACITY:{name:'韌勁（專武）',maxRank:10,detail:'原作專武技能轉移體力 +%d%%；本作未開放覺醒檮杌專武。',
    effects:{AT_TENACITY:[1,2,3,4,5,6,8,10,12,15]}}
}
growth.units.T62 = {...growth.units.D58,name:'覺醒混沌',attributes:[150,800,250,200],damage:164,weaponDamage:150,
  skills:['ORDER_HIGH_THORNPAIN']}
growth.promotions.D58 = {target:'T62',kind:'awakening',credit:0,level:0,
  items:[[5855,'雷精石',50],[5858,'附有雷電氣息的角',50],[5915,'附有閃電氣息的蛇皮',50],[5978,'附有雷電的如意珠',20],
    [4533,'兇獸之魂',50],[5798,'力量的根源',2],[5860,'覺醒石',3]].map(([id,name,quantity])=>({id:String(id),name,quantity}))}
growth.nativeTraits.T62 = {
  AT_HIGH_THORNPAIN_DAM:{name:'炮擊',maxRank:10,detail:'電擊之刺傷害 +%d%%；每一下有 %d%% 機會造成三倍傷害。',
    effects:{AT_HIGH_THORNPAIN_DAM:[10,20,30,40,50,60,70,80,90,100],AT_HIGH_THORNPAIN_THREE:[2,5,8,11,15,20,25,30,35,40]}},
  AT_MADNESS:{name:'狂氣（專武）',maxRank:10,detail:'裝備專武後，混沌的狂氣轉移敏捷 +%d%%；本作未開放覺醒混沌專武。',
    effects:{AT_MADNESS:[2,4,6,8,10,12,15,18,21,25]}}
}
// 原作 H47 雷三尾狐；本作跟其他小精靈喺訓練所招募，唔使用原作兌換證書。
// Original H44 certificate hire; OpenRoad uses the existing fixed-price elemental recruitment.
// Existing H45 recruitment is unchanged; its decoded ATB9 normal-attack proc now has a project implementation.
// H46 certificate recruit stays in the existing OpenRoad monster hall.
growth.units.H46.skills = [...growth.units.H46.skills,'ORDER_MAGIC_ICE_ARROW']
growth.units.H45.skills = [...growth.units.H45.skills,'ORDER_DARKNESSDOG']
growth.units.H44 = {name:'蜜蜂(風)',sprite:'seaPirate',attributes:[100,50,200,50],attack:'windBeeNeedle',
  damageKind:'physical',weaponType:'needle',weaponDamage:80,reach:210,damage:68,scale:1,skills:['ORDER_FLOWER_NEEDLE_RAIN']}
growth.units.H47 = {name:'三尾狐(雷)',sprite:'merc-H46',attributes:[50,50,100,200],attack:'arrow',
  damageKind:'magic',weaponType:'craw',weaponDamage:80,reach:186,damage:68,scale:1,skills:['ORDER_GUJIMODARKFIRE']}
// T88 uses the exact FourDevaList bill of materials; training hall rewards remain OpenRoad's acquisition path.
// T89 source basic may target air; retain existing native trait tables and fusion recipe.
growth.units.T89 = {...growth.units.T89,attack:'arrow',
  skills:['ORDER_DARKKING_GOD_OF_FIRE_RECALL','ORDER_DARKKING_DESTROY','ORDER_DARK_DEBUFF']}
growth.units.T88 = {name:'大威德明王',sprite:'merc-T89',attributes:[250,100,1000,300],attack:'melee',
  damageKind:'physical',weaponType:'HSsword',weaponDamage:180,reach:87,damage:184,scale:1,
  skills:['ORDER_DARKKING_WINDSTORM','ORDER_DARKKING_PATIENCE','ORDER_DARK_DEBUFF']}
growth.recipes.push({result:'T88',units:['T66','H44'],section:'myeongwang',credit:0,
  items:[[5322,'高級檮杌的尖牙',1],[5902,'楓葉石',50],[5749,'梵字石板（防）',50],[5903,'染上楓紅的尾毛',50],
    [6281,'狂風花',25],[4533,'兇獸之魂',60],[5798,'力量的根源',2],[5860,'覺醒石',3],[7063,'黑暗氣息結晶體',50]]
    .map(([id,name,quantity])=>({id:String(id),name,quantity}))})
growth.nativeTraits.T88 = {
  AT_DARKKING_PATIENCE:{name:'毅力',detail:'明王的毅力轉移自身體力嘅比例額外 +%d%%。',maxRank:10,
    effects:{AT_DARKKING_PATIENCE:[1,2,3,4,5,6,8,10,12,15]}},
  AT_DARKKING_STORM_DAMAGE:{name:'颶風',detail:'颶風傷害 +%d%%；拉扯範圍擴大 %d 格。',maxRank:10,
    effects:{AT_DARKKING_STORM_DAMAGE:[10,20,30,40,50,60,70,80,90,100],AT_DARKKING_STORM_DRAG:[1,1,1,2,2,3,3,4,4,5]}}
}
growth.units.T86 = {name:'軍茶利明王',sprite:'merc-T89',attributes:[200,1100,250,200],attack:'arrow',
  damageKind:'physical',weaponType:'gdbow',weaponDamage:170,reach:252,damage:185,scale:1,
  skills:['ORDER_DARKKING_HASTE','ORDER_DARKKING_SPEAR_RAIN','ORDER_DARK_DEBUFF']}
growth.recipes.push({result:'T86',units:['T62','H47'],section:'myeongwang',credit:0,
  items:[[5325,'高級混沌的刺',1],[5855,'雷精石',50],[5858,'附有雷電氣息的角',80],[5915,'附有閃電氣息的蛇皮',50],
    [5978,'附有雷電的如意珠',20],[4533,'兇獸之魂',60],[5798,'力量的根源',2],[5860,'覺醒石',3],[7063,'黑暗氣息結晶體',50]]
    .map(([id,name,quantity])=>({id:String(id),name,quantity}))})
growth.nativeTraits.T86 = {
  AT_DARKKING_HASTE:{name:'迅速',detail:'明王的迅速轉移自身敏捷嘅比例額外 +%d%%。',maxRank:10,
    effects:{AT_DARKKING_HASTE:[2,4,6,8,10,12,15,18,21,25]}},
  AT_DARKKING_SPEAR_RAIN:{name:'雷鳴',detail:'明王的雷鳴傷害 +%d%%；空中怪物魔抗降低延長 %d 秒。',maxRank:10,
    effects:{AT_DARKKING_SPEAR_RAIN:[10,20,30,40,50,60,70,80,90,100],AT_DARKKING_MAGIC_RESIST_DOWN:[1,2,3,4,5,6,7,8,9,10]}}
}
// V29: original unit and bill of materials. OpenRoad retains level and formation on awakening.
growth.units.V29 = {name:'覺醒軍茶利明王',sprite:'merc-T89',attributes:[200,1100,300,350],attack:'arrow',
  damageKind:'magic',weaponType:'gdbow',weaponDamage:184,reach:240,damage:192,scale:1,
  skills:['ORDER_GS_GUNDARI_HASTE','ORDER_GS_GUNDARI_THOUSAND_FLASH']}
growth.recipes.push({result:'V29',units:['T86'],unitLevel:260,credit:130,section:'myeongwang',awakening:true,
  items:[[12793,'明王的遺物(雷)',1],[7063,'黑暗氣息結晶體',200],[5860,'覺醒石',10],[10880,'力量的記憶',200]]
    .map(([id,name,quantity])=>({id:String(id),name,quantity}))})
growth.nativeTraits.V29 = {
  AT_GS_GUNDARI_HASTE:{name:'神速',maxRank:5,detail:'額外轉移自身敏捷 %d%%，增長天王優先。',
    effects:{AT_GS_GUNDARI_HASTE:[2,3,7,15,30]}},
  AT_GS_GUNDARI_BURST_DAMAGE_UP:{name:'蜂擁',maxRank:5,detail:'落天閃光爆擊後，%d 秒內隊伍傷害 +%d%%。滿級每 %d 次施放定身 %d 秒。',
    effects:{AT_GS_GUNDARI_BURST_TIME:[1,1,2,2,3],AT_GS_GUNDARI_BURST_DAMAGE_UP:[1,2,3,5,8],
      AT_GS_GUNDARI_BURST_MOVE_STOP:[0,0,0,0,5],AT_GS_GUNDARI_BURST_MOVE_STOP_TIME:[0,0,0,0,2]}},
  AT_GS_GUNDARI_FLASH_DAMAGE:{name:'雷鳴',maxRank:5,detail:'落天閃光傷害 +%d%%；飛行敵人魔抗降低多維持 %d 秒。',
    effects:{AT_GS_GUNDARI_FLASH_DAMAGE:[50,70,100,150,200],AT_GS_GUNDARI_MAGIC_RESIST_TIME:[1,2,3,4,5]}},
  AT_GS_GUNDARI_STIGMA_FLASH_DAMAGE:{name:'烙印',maxRank:5,detail:'施放距離每 %d 格，傷害 +%d%%、爆擊傷害 +%d%%。滿級施放射程翻倍。',
    effects:{AT_GS_GUNDARI_STIGMA_RANGE:[5,5,5,5,5],AT_GS_GUNDARI_STIGMA_FLASH_DAMAGE:[1,3,5,7,10],
      AT_GS_GUNDARI_STIGMA_CRITICAL_DAMAGE:[1,3,5,7,10],AT_GS_GUNDARI_THOUSAND_FLASH_REMOVE_RANGE:[0,0,0,0,5]}},
  AT_AWAKENING_VIDYARAJA_COMMON_ABILITY:{name:'覺醒',maxRank:1,detail:'自己屬性 +15，出戰時所有有屬性嘅隊員 +5（地 +2）。',
    effects:{AT_AWAKENING_VIDYARAJA_COMMON_ABILITY:[5]}}
}
// V27 original recipe and source-rank tables; OpenRoad retains the predecessor's XP.
growth.units.V27 = {name:'覺醒大威德明王',sprite:'merc-T89',attributes:[350,100,1100,400],attack:'melee',
  damageKind:'physical',weaponType:'HSsword',weaponDamage:250,reach:87,damage:195,scale:1,
  skills:['ORDER_GS_DAEWHUI_ABSORBWIND','ORDER_GS_DAEWHUI_PATIENCE','ORDER_DARK_DEBUFF']}
growth.recipes.push({result:'V27',units:['T88'],unitLevel:260,credit:130,section:'myeongwang',awakening:true,
  items:[[12570,'黎明的遺物(風)',1],[7063,'黑暗氣息結晶體',200],[5860,'覺醒石',10],[10880,'力量的記憶',200]]
    .map(([id,name,quantity])=>({id:String(id),name,quantity}))})
growth.nativeTraits.V27 = {
  AT_GS_DAEWHUI_PATIENCE:{name:'堅毅',maxRank:5,detail:'轉移自身體力 %d%%；優先風屬性嘅廣目天王。',
    effects:{AT_GS_DAEWHUI_PATIENCE:[2,3,7,10,30]}},
  AT_GS_DAEWHUI_PHYSICS_RESIST:{name:'永續',maxRank:5,detail:'命中後降低 %d%% 攻速、%d%% 移速、額外扣 %d 點打擊抗性；滿級射程 +%d 格。',
    effects:{AT_GS_DAEWHUI_DECREASE_ATT_SPD:[2,3,5,7,10],AT_GS_DAEWHUI_DECREASE_MOVE_SPD:[2,3,5,10,20],
      AT_GS_DAEWHUI_PHYSICS_RESIST:[1,2,3,4,5],AT_GS_DAEWHUI_SKILL_DISTANCE_UP:[0,0,0,0,2]}},
  AT_GS_DAEWHUI_ABSORB_WIND_DAMAGE:{name:'暴風',maxRank:5,detail:'旋風滅塵傷害 +%d%%，範圍 +%d 格。',
    effects:{AT_GS_DAEWHUI_ABSORB_WIND_DAMAGE:[50,70,100,150,200],AT_GS_DAEWHUI_ABSORB_WIND_RANGE:[0,1,1,2,2]}},
  AT_GS_DAEWHUI_CASTING_SPD:{name:'忿天',maxRank:5,detail:'由聚怪改成連射同爆炸；施法加快 %d%%，爆炸傷害 +%d%%，滿級削弱 %d 點屬性。',
    effects:{AT_GS_DAEWHUI_CASTING_SPD:[2,3,10,30,50],AT_GS_DAEWHUI_BOMB_DAMAGE:[10,30,50,70,150],
      AT_GS_DAEWHUI_DECREASE_ELEMENT:[0,0,0,0,5]}},
  AT_AWAKENING_VIDYARAJA_COMMON_ABILITY:{name:'覺醒',maxRank:1,detail:'自己屬性 +15，出戰時所有有屬性嘅隊員 +5（地 +2）。',
    effects:{AT_AWAKENING_VIDYARAJA_COMMON_ABILITY:[5]}}
}
const squadBase = 3
const squadMax = 12
// 出戰人數：基本 3 位；信用等級每 4 級 +1（最多 +4）；孫子兵法每本 +1（最多 3 本）；兵法二十四篇生效期間 +1
function squadLimitFor(profile, includeTactics = true) {
  const byCredit = Math.min(4, Math.floor((creditLevel(profile) - 1) / 4))
  const books = Math.min(3, profile.mall?.sunzi ?? 0)
  const tactics = includeTactics && (profile.mall?.tactics ?? 0) > 0 ? 1 : 0
  return Math.min(squadMax, squadBase + byCredit + books + tactics)
}
// 浩俊兌換：原作商城道具（價錢同場數係遊戲設定；效果說明來自客戶端文字）
const mallCatalog = [
  {id: '895', key: 'sunzi', name: '孫子兵法', price: 6000, max: 3, permanent: true,
    detail: '共 13 篇構成嘅孫子兵法，可提高 1 個出戰上限（最多 3 本）'},
  {id: '4005', key: 'tactics', name: '兵法二十四篇', price: 900, runs: 10,
    detail: '使用期間隊伍戰鬥可以多帶 1 位傭兵出戰 · 10 場'},
  {id: '3336', key: 'exp', name: '日積月累', price: 700, runs: 10, detail: '使用期間出戰經驗 +50% · 10 場'},
  {id: '4479', key: 'drop', name: '七福御膳', price: 700, runs: 10, detail: '使用期間出戰經驗 +50% · 10 場'},
  {id: '4750', key: 'credit', name: '一馳千里', price: 800, runs: 10, detail: '使用期間額外獲得 50% 信用度 · 10 場'},
  {id: '2266', key: 'might', name: '天下壯士-力', price: 600, runs: 5, detail: '使用期間力量提升，全隊傷害 +25% · 5 場'},
  {id: '840', key: 'phoenix', name: '不死鳥羽毛', price: 1200, stack: true, detail: '主角喺戰鬥倒下時自動原地復活，回復全部體力（每根一次）'},
  {id: '3506', key: 'seal', name: '封印書', price: 180, stack: true, item: true, detail: '合成怪物同轉職用嘅材料'}
]
const trainingRules = Object.fromEntries([
  ...Object.values(growth.promotions).map(route => [route.target, route]),
  ...growth.recipes.map(recipe => [recipe.result, recipe])
])
const fusionItems = Object.fromEntries(Object.values(trainingRules).flatMap(rule => rule.items).map(item => [item.id, item.name.trim()]))
const heroGear = [
  {id: 'cotton', slot: 'hands', name: '棉布手套', summary: '攻擊力 +8', cost: 22, stats: {damage: 8}},
  {id: 'leather', slot: 'hands', name: '皮手套', summary: '承受傷害減少 12%', cost: 32, stats: {guard: .88}},
  {id: 'hempBelt', slot: 'waist', name: '麻布腰帶', summary: '體力上限 +18', cost: 26, stats: {health: 18}},
  {id: 'hideBelt', slot: 'waist', name: '皮腰帶', summary: '體力上限 +30', cost: 53, stats: {health: 30}},
  {id: 'grassShoes', slot: 'feet', name: '草鞋', summary: '移動速度 +14', cost: 20, stats: {speed: 14}},
  {id: 'hempShoes', slot: 'feet', name: '麻鞋', summary: '移動速度 +24', cost: 46, stats: {speed: 24}}
].map(item => ({...item, id: String(growth.shopItems[item.id])}))
// Original Armor 82 is not class restricted. Use the same item and inventory for both roles.
const cowhideArmorId = '82'
const cowhideArmor = growth.equipment[cowhideArmorId]
heroGear.push({...cowhideArmor,id:cowhideArmorId})
// Original Accessary 4562; shared loot/inventory, no new hero merchant purchase.
const darkCrystalRingId = '4562'
const darkCrystalRing = growth.equipment[darkCrystalRingId]
// Original Accessary 655, Purple Striped Serpent loot. Preserve the existing merc copy pool.
const diamondRingId = '655'
const sharedHeroGearIds = new Set([cowhideArmorId,darkCrystalRingId,diamondRingId])
for (const id of [darkCrystalRingId,diamondRingId]) {
  const {name,slot,level,stats} = growth.equipment[id]
  heroGear.push({id,name,slot,level,stats})
}
function heroRingEffects(item) {
  const {strength=0,dexterity=0,vitality=0,intelligence=0} = item?.stats ?? {}
  return {damage:strength * .2, haste:dexterity * .004, health:vitality, cooldownReduction:intelligence * .002}
}
// Original Weapon 777, C_Doll = C_Main. Only the original weapon damage is modeled.
const oldCatDollId = '777'
const oldCatDoll = {id:oldCatDollId,name:'舊貓娃娃',slot:'weapon',weaponType:'doll',heroJob:'starter',level:22,
  stats:{damage:16.5},summary:'原作武器傷害 13–20 · 本作取平均 +16.5'}
heroGear.push(oldCatDoll)
growth.equipment[oldCatDollId] = oldCatDoll
// 原作 Item/weapon.txt，3689 屬於獵人 C02，武器技能 TRIPLEARROW。
const hunterBowId = '3689'
const hunterBow = {id: hunterBowId, slot: 'weapon', name: '青鹿角弓', weaponType: 'arrow', heroJob: 'hunter', level: 100,
  summary: '獵人專用 · 攻擊 +14 · 自動三連箭（4 秒冷卻）', stats: {damage: 14}}
heroGear.push(hunterBow)
growth.equipment[hunterBowId] = hunterBow
// Original C02-exclusive Hwarang pieces. Drops are defined by the Map171 encounter.
const hwarangGear = [
  {id:'3643',name:'花郎盔甲',slot:'body',heroJob:'hunter',level:100,
    stats:{strength:30,dexterity:100,vitality:30,armor:200,physical:40,magic:30}},
  {id:'3651',name:'花郎頭戴',slot:'head',heroJob:'hunter',level:100,
    stats:{dexterity:70,vitality:30,armor:50,physical:20,magic:20}}
]
const hwarangGearIds = new Set(hwarangGear.map(item => item.id))
for (const item of hwarangGear) {
  heroGear.push(item)
  growth.equipment[item.id] = item
}
// 原作二轉 B10；CharSecondImpact.txt、Item/weapon.txt 指向獎勵武器 7436。
const divineBowId = '7436'
const divineBow = {id: divineBowId, slot: 'weapon', name: '神弓之弓', weaponType: 'arrow', heroJob: 'divineArcher', level: 250,
  summary: '神弓專用 · 攻擊 +24 · 連射四支異元素箭（6 秒冷卻）', stats: {damage: 24}}
heroGear.push(divineBow)
growth.equipment[divineBowId] = divineBow
// 原作 Ability.lua JobAbility[32]；特性分兩條，每條第二項需要先投兩點。
const divineTraits = {
  diffusion: {name: '擴散', a: [10,20,30,40,50], b: [1,1,2,2,3]},
  impact: {name: '衝擊', pre: 'diffusion', a: [20,30,40,50,60], b: [1,1,2,2,3]},
  explosion: {name: '爆炸', weapon: true, a: [10,20,30,40,50]},
  precision: {name: '精密', pre: 'explosion', weapon: true, a: [2,4,6,8,10]}
}
function divineTraitLimit(job, exp) {
  if (job !== 'divineArcher') return 0
  const levels = Math.max(0, Math.min(260, grade(growth.experience, count(exp))) - 250)
  return 5 + levels + Math.floor(levels / 10)
}
function sanitizeDivineTraits(saved, job, exp) {
  let remaining = divineTraitLimit(job, exp)
  const traits = {}
  for (const [key, def] of Object.entries(divineTraits)) {
    if (def.pre && (traits[def.pre] ?? 0) < 2) continue
    const rank = Math.min(def.a.length, remaining, count(saved?.[key]))
    if (rank) traits[key] = rank
    remaining -= rank
  }
  return traits
}
function divineTraitSpent(traits) {
  return Object.values(traits).reduce((a,b) => a + b, 0)
}
function divineTraitBonuses(traits) {
  const at = (key, which = 'a') => divineTraits[key][which]?.[(traits[key] ?? 0) - 1] ?? 0
  return {damage:at('diffusion'), time:at('diffusion','b'), impact:at('impact'), stun:at('impact','b'),
    explosion:at('explosion'), precision:at('precision')}
}
// 原作 accessary 編號 12564；裝備限制同巡獵獎勵係《萬里商途》玩法。
const jigukRingId = '12564'
const jigukRingTier = 3
growth.equipment[jigukRingId] = {name:'持國天王的戒指（不可交易）',slot:'ring',level:210,
  stats:{strength:250,vitality:100,intelligence:100},units:['T49','V06'],nonTrade:true}
function jigukRingEligible(profile,id) {
  const item = growth.equipment[jigukRingId]
  return item.units.includes(id) && Object.hasOwn(profile.roster,id) && unitLevel(profile,id) >= item.level
}
function awardJigukRing(profile,run,field,won) {
  if (!won || !field || field.tier < jigukRingTier || run.isolated ||
      (profile.gearInventory[jigukRingId] ?? 0) + (profile.loot[jigukRingId] ?? 0) > 0 ||
      !run.deployedIds.some(id => jigukRingEligible(profile,id))) return false
  profile.gearInventory[jigukRingId] = 1
  return true
}
// 原作 accessary 編號 12562；神獸覆命嘅領取方式係本作設計。
const damunRingId = '12562'
growth.equipment[damunRingId] = {name:'多聞天王的戒指（不可交易）',slot:'ring',level:210,
  stats:{strength:50,vitality:100,intelligence:200},units:['T50','V08'],nonTrade:true}
function awardDamunRing(profile,day) {
  const ring = growth.equipment[damunRingId]
  if (!day.accepted || !day.cleared || count(profile.gearInventory[damunRingId]) + count(profile.loot[damunRingId]) > 0 ||
      !day.deployed.some(id => ring.units.includes(id) && Object.hasOwn(profile.roster,id) && unitLevel(profile,id) >= ring.level)) return false
  profile.gearInventory[damunRingId] = 1
  return true
}
// 原作 accessary 編號 12563；狂魔紅雀覆命嘅獎勵路線係本作設計。
const jungjangRingId = '12563'
growth.equipment[jungjangRingId] = {name:'增長天王的戒指（不可交易）',slot:'ring',level:210,
  stats:{dexterity:400,vitality:50,intelligence:50},units:['T51','V09'],nonTrade:true}
function awardJungjangRing(profile,day) {
  const ring = growth.equipment[jungjangRingId]
  if (!day.accepted || !day.cleared || divineTargets[day.step]?.code !== 'E81' ||
      count(profile.gearInventory[jungjangRingId]) + count(profile.loot[jungjangRingId]) > 0 ||
      !day.deployed.some(id => ring.units.includes(id) && Object.hasOwn(profile.roster,id) && unitLevel(profile,id) >= ring.level)) return false
  profile.gearInventory[jungjangRingId] = 1
  return true
}
// 原作 accessary 編號 12561；狂魔邪武覆命嘅獎勵路線係本作設計。
const gwangmokRingId = '12561'
growth.equipment[gwangmokRingId] = {name:'廣目天王指環（不可交易）',slot:'ring',level:210,
  stats:{strength:100,vitality:200,intelligence:100},units:['T52','V07'],nonTrade:true}
function awardGwangmokRing(profile,day) {
  const ring = growth.equipment[gwangmokRingId]
  if (!day.accepted || !day.cleared || divineTargets[day.step]?.code !== 'E82' ||
      count(profile.gearInventory[gwangmokRingId]) + count(profile.loot[gwangmokRingId]) > 0 ||
      !day.deployed.some(id => ring.units.includes(id) && Object.hasOwn(profile.roster,id) && unitLevel(profile,id) >= ring.level)) return false
  profile.gearInventory[gwangmokRingId] = 1
  return true
}
// 原作 Armor 866。元泰進貨同銀兩價錢係萬里商途改編。
const seaKingArmorId = '866'
const seaKingArmorCost = 2400
const seaKingArmorGateStep = 5 // Five completed coast missions = chapter 9 cleared.
growth.equipment[seaKingArmorId] = {name:'海王盔甲',slot:'body',level:140,
  stats:{intelligence:50,armor:100,physical:40,magic:40}}
// 原作 Armor 872。商店解鎖及售價為萬里商途設定。
const seaKingHelmId = '872'
const seaKingHelmCost = 1800
const seaKingHelmGateStep = 6 // Coast step 6 means chapter 10 claimed.
growth.equipment[seaKingHelmId] = {name:'海王頭盔',slot:'head',level:140,
  stats:{intelligence:30,armor:60,physical:10,magic:10}}
// 原作 Accessary 2274。商店解鎖及售價為萬里商途設定。
const evilSpiritBootsId = '2274'
const evilSpiritBootsCost = 2100
const evilSpiritBootsGateStep = 8 // Coast step 8 means chapter 12 claimed.
growth.equipment[evilSpiritBootsId] = {name:'惡靈靴',slot:'feet',level:150,
  stats:{strength:75,physical:10}}
// 原作 Accessary 2273。商店解鎖及售價為萬里商途設定。
const evilSpiritBeltId = '2273'
const evilSpiritBeltCost = 2300
const evilSpiritBeltGateStep = 10 // Coast step 10 means chapter 14 claimed.
growth.equipment[evilSpiritBeltId] = {name:'惡靈腰帶',slot:'waist',level:140,
  stats:{vitality:25,intelligence:25,armor:25,magic:30}}
// 原作 Armor 657。商店解鎖及售價為萬里商途設定。
const soulGlovesId = '657'
const soulGlovesCost = 850
const soulGlovesGateStep = 1 // Coast step 1 means chapter 5 claimed.
growth.equipment[soulGlovesId] = {name:'魂之手套',slot:'hands',level:70,
  stats:{intelligence:30,armor:15}}
// Original 女鬼 drop 2541: no merchant stock and no new inventory pool.
const oldStoneRodId = '2541'
growth.equipment[oldStoneRodId] = {name:'舊石咒棒',slot:'weapon',weaponType:'stick',level:22,
  units:['U59','U62','U71','E40','T21','F36','F37','T45','T59','T96'],
  stats:{damage:16.5},summary:'原作武器傷害 13–20 · 本作取平均 +16.5'}
// Original 變質的馬賊頭目 drop 427: no merchant stock and no new inventory pool.
const oldPunishmentAxeId = '427'
growth.equipment[oldPunishmentAxeId] = {name:'舊笞刑斧',slot:'weapon',weaponType:'axe',basicDamageKind:'physical',level:76,
  units:['U55','U64','U70','E115','T36'],
  stats:{damage:79.5},summary:'原作武器傷害 64–95 · 本作取平均 +79.5'}
// Original 幽靈海底王 loot 2479: source bracelet weapon (not an accessory), no merchant stock.
const oldBaekjeBraceletId = '2479'
growth.equipment[oldBaekjeBraceletId] = {name:'舊百濟手鐲',slot:'weapon',weaponType:'bracelet',basicDamageKind:'physical',level:76,
  units:['U66','U76','U82','E33','E44','T22','T60'],
  stats:{damage:51},summary:'原作武器傷害 41–61 · 本作取平均 +51'}
// Original Armor 1080; stats and drop remain in the existing catalog.
const phoenixHelmId = '1080'
// Original Armor 2269; Yuanta stock and price are OpenRoad progression, not native acquisition.
const evilSpiritMaskId = '2269'
const evilSpiritMaskCost = 2550
const evilSpiritMaskGateStep = 12 // Chapter 16 (4 early chapters + 12 later chapters).
growth.equipment[evilSpiritMaskId] = {name:'惡靈面具',slot:'head',level:160,
  stats:{strength:50,armor:100,physical:20,magic:20}}
// Original Armor 5298, collectible upgraded to a genuine mercenary hand slot. No merchant stock.
const emperorGlovesId = '5298'
growth.equipment[emperorGlovesId] = {name:'黃帝的手套',slot:'hands',level:225,
  stats:{strength:200,vitality:50,intelligence:25,armor:100,physical:10}}
// Native weapon 638: magic basic attacks for C_Beads, no additional item skill.
const heavenlyBeadsId = '638'
growth.equipment[heavenlyBeadsId] = {name:'天神佛珠',slot:'weapon',weaponType:'beads',basicDamageKind:'magic',level:79,
  units:['U12','U43','U52','U57','U61','U73','T8','T32','T68'],
  stats:{damage:40.5},summary:'原作武器傷害 32–49 · 本作取平均 +40.5'}
// Native item 247 arrows, C_Bow mercenaries only in this version; C_Main version not modeled.
const greatPowerBowId = '247'
growth.equipment[greatPowerBowId] = {name:'大力弓',slot:'weapon',weaponType:'arrow',basicDamageKind:'physical',level:70,
  units:['U2','U5','U102','U30','U32','U44','U45','T2','T40','T54','H46','M18'],
  stats:{damage:42},summary:'原作武器傷害 34–50 · 本作取平均 +42'}
// Original Armor 2270; merchant price and milestone are the OpenRoad acquisition.
const evilSpiritArmorId = '2270'
const evilSpiritArmorCost = 3100
const evilSpiritArmorGateStep = 14
growth.equipment[evilSpiritArmorId] = {name:'惡靈盔甲',slot:'body',level:160,
  stats:{strength:85,armor:200,physical:50}}
// Native weapon 2500. Native processing links 2499 to 2500; OpenRoad uses a fixed, non-breaking recipe.
const oldIltahongMirrorId = '2499'
growth.equipment[oldIltahongMirrorId] = {name:'舊一朵紅之鏡臺',slot:'weapon',weaponType:'mirror',basicDamageKind:'magic',level:67,
  units:['U109','U112','U98','U99','T47'],
  stats:{damage:30.5},summary:'原作武器傷害 25–36 · 本作取平均 +30.5'}
const iltahongMirrorId = '2500'
const iltahongMirrorCost = 450
const iltahongMirrorGate = 10 // Chapter 14.
growth.equipment[iltahongMirrorId] = {name:'一朵紅之鏡臺',slot:'weapon',weaponType:'mirror',basicDamageKind:'magic',level:70,
  units:['U109','U112','U98','U99','T47'],
  stats:{damage:32.5},summary:'原作武器傷害 26–39 · 本作取平均 +32.5'}
// Original Armor 5304: native Nightmare loot, no merchant or synthetic reward.
const amaterasuGlovesId = '5304'
growth.equipment[amaterasuGlovesId] = {name:'天照的手套',slot:'hands',level:225,
  stats:{strength:50,vitality:100,intelligence:100,armor:100,magic:10}}
// Native C_Axe weapon 424. OpenRoad does not model the original C_Main version here.
const greatMoonAxeId = '424'
growth.equipment[greatMoonAxeId] = {name:'巨月斧',slot:'weapon',weaponType:'axe',basicDamageKind:'physical',level:61,
  units:['U55','U64','U70','T36'],
  stats:{damage:64.5},summary:'原作武器傷害 52–77 · 本作取平均 +64.5'}
// Native 2496, an early mirror drop with no weapon skill.
const oldPrincessMirrorId = '2496'
growth.equipment[oldPrincessMirrorId] = {name:'舊善化公主之鏡',slot:'weapon',weaponType:'mirror',basicDamageKind:'magic',level:40,
  units:['U109','U112','U98','U99','T47'],
  stats:{damage:11.5},summary:'原作武器傷害 9–14 · 本作取平均 +11.5'}
// Native 957: C_Pole, physical basic attacks and no weapon skill.
// Native Weapon_process row 158: 2496 -> 2497 is the normal output. OpenRoad uses fixed, non-breaking repair.
const princessMirrorId = '2497', princessMirrorRepairCost = 120
growth.equipment[princessMirrorId] = {name:'善化公主之鏡',slot:'weapon',weaponType:'mirror',basicDamageKind:'magic',level:43,
  units:[...growth.equipment[oldPrincessMirrorId].units],stats:{damage:14},summary:'原作武器傷害 11–17 · 普攻平均 +14'}
const flyingSnowRodId = '957'
growth.equipment[flyingSnowRodId] = {name:'飛雪棒',slot:'weapon',weaponType:'stick',basicDamageKind:'physical',level:52,
  units:['U59','U62','U71','E40','T21','F36','F37','T45','T59','T96'],
  stats:{damage:39},summary:'原作武器傷害 31–47 · 本作取平均 +39'}
// Native 2473: preserve existing OpenRoad merchant/acquisition data; repair decoded class and basic hit type.
const oldHempBracerId = '2473'
Object.assign(growth.equipment[oldHempBracerId],{
  basicDamageKind:'physical',units:['U66','U76','U82','E33','E44','T22','T60'],
  summary:'原作武器傷害 22–32 · 本作取平均 +27'
})
// Native item 759: C_SpinStone. The OpenRoad protagonist has no spin-stone loadout.
const goldenHuntingSlingId = '759'
growth.equipment[goldenHuntingSlingId] = {name:'黃金投石索',slot:'weapon',weaponType:'spinstone',basicDamageKind:'physical',level:52,
  units:['U58','U63','U74','T7','T55'],
  stats:{damage:39},summary:'原作武器傷害 31–47 · 本作取平均 +39'}
// Restore the decoded damage channels for these existing creek drops and shop weapons.
const creekNativeWeapons = Object.freeze({
  '556': ['magic', '原作武器傷害 5–7 · 本作取平均 +6'],
  '393': ['physical', '原作武器傷害 5–6 · 本作取平均 +5.5'],
  '2539': ['physical', '原作武器傷害 3–5 · 本作取平均 +4']
})
for (const [id,[basicDamageKind,summary]] of Object.entries(creekNativeWeapons)) {
  Object.assign(growth.equipment[id],{basicDamageKind,summary})
}
// Decoded Item/weapon + AttackAtbInfo, basic channel only (no weapon skill).
const nativeSupportWeaponBasics = Object.freeze({"4818":"magic","4819":"magic","4820":"physical","4821":"magic","4822":"magic","639":"magic","2541":"physical"})
for (const [id,basicDamageKind] of Object.entries(nativeSupportWeaponBasics)) growth.equipment[id].basicDamageKind = basicDamageKind
// Native Black Lotus weapon family: correct basic damage channels, not active weapon skills.
const blackLotusBasics = Object.freeze({"7581":["magic",120,150],"7582":["physical",120,150],"7583":["magic",100,120],"7584":["magic",120,150],"7585":["physical",180,240],"7586":["physical",115,150]})
for (const [id,[basicDamageKind,low,high]] of Object.entries(blackLotusBasics)) {
  Object.assign(growth.equipment[id],{basicDamageKind,summary:`原作武器傷害 ${low}–${high} · 普攻平均值 +${(low+high)/2}`})
}
const advancedNativeWeaponBasics = Object.freeze({"2267":["magic",47,65],"3572":["magic",75,100],"3584":["magic",80,100],"4785":["magic",180,220],"4810":["magic",150,185],"5276":["physical",150,180]})
for (const [id,[basicDamageKind,low,high]] of Object.entries(advancedNativeWeaponBasics)) {
  Object.assign(growth.equipment[id],{basicDamageKind,summary:`原作武器傷害 ${low}–${high} · 普攻平均值 +${(low+high)/2}`})
}
const nativeEarlySupportBasics = Object.freeze({6131:["physical",150,200],4570:["physical",100,125],4571:["physical",160,195],4522:["physical",150,180],4727:["physical",130,175],3585:["physical",80,100],3586:["physical",100,120],4782:["magic",100,130],6130:["physical",90,120],463:["physical",37,56],"390":["physical",1,1],"4033":["physical",140,175],550:["magic",1,1],448:["physical",1,1],"397":["physical",16,24],"403":["physical",37,56],"409":["physical",55,82],"4127":["physical",170,205],"449":["physical",4,5],"249":["physical",16,25],"456":["physical",20,30],"551":["magic",1,1],"553":["magic",2,3],"562":["magic",11,16],"579":["magic",28,42],"5162":["physical",20,30],"5163":["physical",40,55],"5164":["physical",55,70],"6128":["physical",100,110],"6129":["physical",130,140],"4553":["magic",90,110],"5325":["magic",140,155],"2483":["physical",70,102],"560":["magic",9,13],"4524":["magic",160,205],"1096":["magic",30,50],"468":["physical",52,79],"1042":["physical",64,100],"3573":["physical",84,120],"4805":["magic",20,30],"4806":["magic",50,60],"4807":["magic",40,55],"4808":["magic",50,70],"4809":["magic",100,130],"5583":["physical",30,45],"5584":["physical",40,55],"5585":["physical",50,70],"5586":["physical",100,130],"5587":["physical",150,185],"411":["physical",59,89],"569":["magic",18,27],"2481":["physical",44,67],"2276":["physical",101,153],"557":["magic",6,8],"2476":["physical",32,47],"452":["physical",9,13],"395":["physical",10,14],"461":["physical",33,50],"76":["physical",6,8],"253":["physical",18,28],"611":["magic",1,2],"613":["magic",2,3],"617":["magic",7,10],"620":["magic",10,16],"629":["magic",21,32],"1125":["physical",30,50],"2489":["physical",9,14],"2493":["physical",26,39],"3583":["physical",80,100]})
for (const [id,[basicDamageKind,low,high]] of Object.entries(nativeEarlySupportBasics)) {
  Object.assign(growth.equipment[id],{basicDamageKind,summary:`原作武器傷害 ${low}–${high} · 普攻平均 +${(low+high)/2}`})
}
// Decoded Nightmare Altar drop weapons: native class, basic damage and existing inventory IDs.
const altarGunId = '464', altarSpearId = '406'
growth.equipment[altarGunId] = {name:'雙發鐵炮',slot:'weapon',weaponType:'bullet',basicDamageKind:'physical',level:61,
  units:[...growth.equipment['463'].units],stats:{damage:49.5},summary:'原作武器傷害 40–59 · 本作取平均 +49.5'}
growth.equipment[altarSpearId] = {name:'旗槍',slot:'weapon',weaponType:'spear',basicDamageKind:'physical',level:61,
  units:[...growth.equipment['405'].units],stats:{damage:55},summary:'原作武器傷害 44–66 · 本作取平均 +55'}
// Native Accessary 8834; the existing P99 single-roll drop is the only playable source.
const whiteTigerRingId = '8834'
growth.equipment[whiteTigerRingId] = {name:'白虎戒環',slot:'ring',level:215,
  stats:{strength:125,vitality:25,intelligence:25}}
// Native Accessary 8835, already dropped by P98; ordinary mercenary ring slot.
// Native Accessary 8833. P97 acquisition and owner-only icon were restored separately.
const vermilionBirdRingId = '8833'
growth.equipment[vermilionBirdRingId] = {name:'朱雀戒指',slot:'ring',level:220,
  stats:{strength:25,vitality:125,intelligence:50}}
// Native Accessary 8836, whose original P100 source and private icon are already restored.
const azureDragonRingId = '8836'
growth.equipment[azureDragonRingId] = {name:'青龍戒指',slot:'ring',level:215,
  stats:{strength:25,vitality:50,intelligence:80}}
const blackTortoiseRingId = '8835'
growth.equipment[blackTortoiseRingId] = {name:'玄武戒環',slot:'ring',level:220,
  stats:{strength:125,vitality:50,intelligence:50}}
// Decoded Accessary 9464–9467: ordinary Lv245 ring slots, Map399 drops sourced in game.js.
const abyssKingRings = Object.freeze({"9464":["降三世明王的戒指","P101","被蠶食的饕餮(火)",300,0,125,100],"9465":["金剛夜叉明王的戒指","P102","被蠶食的窮奇(水)",50,0,125,250],"9466":["大威德明王的戒指","P103","被蠶食的檮杌(風)",100,0,250,125],"9467":["軍茶利明王的戒指","P104","被蠶食的混沌(雷)",0,450,50,75]})
for (const [id,[name, , ,strength,dexterity,vitality,intelligence]] of Object.entries(abyssKingRings)) {
  const stats=Object.fromEntries(Object.entries({strength,dexterity,vitality,intelligence}).filter(([,v])=>v>0))
  growth.equipment[id]={name,slot:'ring',level:245,stats}
}
const gearStock = Object.entries(growth.equipment).map(([id, item]) => ({id, ...item}))
const gearSlots = {weapon: '武器', head: '頭盔', body: '盔甲', hands: '手套', waist: '腰帶', feet: '鞋', ring: '指環'}
const attributeNames = {strength: '力量', dexterity: '敏捷', vitality: '體質', intelligence: '智力',
  damage: '攻擊', health: '體力上限', mana: '法力上限', armor: '防禦', physical: '打擊抗性', magic: '法術抗性'}
// 天賦樹（遊戲設定）：三條樹枝，每條要由頭點起，前一格點滿先可以點下一格
// 每格「cost」係每級要用幾多點；三條全部點滿要 33 點，局外滿級 261 只得 26 點，一定要取捨
const troopTalents = {
  arms: {name: '武藝', branch: 'A', step: 1, max: 3, cost: 1, glyph: '武', detail: '每級傭兵攻擊力 +5%'},
  swift: {name: '迅捷', branch: 'A', step: 2, max: 3, cost: 1, glyph: '疾', detail: '每級普攻速度 +6%'},
  combo: {name: '連擊', branch: 'A', step: 3, max: 2, cost: 1, glyph: '連', detail: '每級普攻 10% 機會即刻再出一擊'},
  crit: {name: '必殺', branch: 'A', step: 4, max: 1, cost: 3, glyph: '殺', detail: '普攻 12% 機會造成 3 倍傷害'},
  stamina: {name: '體魄', branch: 'B', step: 1, max: 3, cost: 1, glyph: '體', detail: '每級戰鬥體力上限 +8%'},
  armor: {name: '鐵甲', branch: 'B', step: 2, max: 3, cost: 1, glyph: '甲', detail: '每級承受傷害 −5%'},
  regen: {name: '回春', branch: 'B', step: 3, max: 2, cost: 1, glyph: '春', detail: '每級每秒回復 1% 體力'},
  undying: {name: '不屈', branch: 'B', step: 4, max: 1, cost: 3, glyph: '魂', detail: '每局第一次倒低即刻以一半體力復活'},
  focus: {name: '專注', branch: 'C', step: 1, max: 3, cost: 1, glyph: '專', detail: '每級技能冷卻 −5%'},
  mastery: {name: '精通', branch: 'C', step: 2, max: 3, cost: 1, glyph: '精', detail: '每級技能傷害 +8%'},
  insight: {name: '悟性', branch: 'C', step: 3, max: 2, cost: 1, glyph: '悟', detail: '每級局內經驗 +25%（轉職更快）'},
  legacy: {name: '傳承', branch: 'C', step: 4, max: 1, cost: 3, glyph: '承', detail: '開局局內 Lv. +2，一開波就轉得職'}
}
const talentBranches = {A: '攻 · 武道', B: '守 · 金剛', C: '術 · 兵法'}
const awakenedKingCommonTrait = 'AT_AWAKENING_VIDYARAJA_COMMON_ABILITY'
const activeNativeTraits = new Set([
  awakenedKingCommonTrait,
  'AT_GS_DAEWHUI_PATIENCE','AT_GS_DAEWHUI_PHYSICS_RESIST','AT_GS_DAEWHUI_ABSORB_WIND_DAMAGE','AT_GS_DAEWHUI_CASTING_SPD',
  'AT_GS_GUNDARI_HASTE','AT_GS_GUNDARI_BURST_DAMAGE_UP','AT_GS_GUNDARI_FLASH_DAMAGE','AT_GS_GUNDARI_STIGMA_FLASH_DAMAGE',
  'AT_GS_JIGUK_DAMAGE','AT_GS_JIGUK_BOUNDARY_DAMAGE','AT_GS_JIGUK_BURN_DAMAGE','AT_GS_JIGUK_BURN_ITER_DAMAGE',
  'AT_GS_GWANGMOK_WINDSPEAR_DAMAGE_UP','AT_GS_GWANGMOK_MAXHP_UP','AT_GS_GWANGMOK_WIND_PHYSICSRESIST','AT_GS_GWANGMOK_INCREASE_DAMAGE',
  'AT_AWAKE_DAMUN_STRENGTHENING_STAT','AT_AWAKE_DAMUN_REST_ADD_WATERFALL_DAMAGE','AT_AWAKE_DAMUN_CONCENTRATE_DAMAGE','AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE',
  'AT_GS_JUNGJANG_ELECTRIC_SHOCK','AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RATE','AT_GS_JUNGJANG_SHOCK_DAMAGE','AT_GS_JUNGJANG_REMOTE_CRITICAL_DMG',
  'AT_JM_POWER', 'AT_JM_RESIST', 'AT_CS_POWER', 'AT_BOMBING', 'AT_HIGH_THORNPAIN_DAM','AT_WIND_BREATH','AT_DARKKING_PATIENCE','AT_DARKKING_STORM_DAMAGE','AT_DARKKING_HASTE','AT_DARKKING_SPEAR_RAIN',
  'AT_DASH', 'AT_ENCOURAGE', 'AT_AMBUSH_DAMAGE', 'AT_RAGE',
  'AT_BOMBSHELL_POWER_UP', 'AT_BOMBSHELL_MAGIC_RESIST_DOWN',
  'AT_MULAN_POWER_UP', 'AT_MULAN_MAGIC_RESIST_DOWN', 'AT_AKBAR_SAND_DAMAGE', 'AT_AKBAR_SAND_BUFF',
  'AT_MAJO_POWER_UP', 'AT_MAJO_MAGIC_RESIST_DOWN',
  'AT_BOKUTEN_POWER_UP', 'AT_BOKUTEN_CRITICAL_UP', 'AT_AROUSAL_POWER_UP',
  'AT_IMPACT', 'AT_AIRBULLET', 'AT_AERIAL_SHOT', 'AT_BERSERKER_IMPACT',
  'AT_DARKKING_PROTECT_DAMAGE', 'AT_DESTRUCTION', 'AT_GUILE', 'AT_MADNESS', 'AT_MADNESS_POWER_UP', 'AT_CS_INT',
  'AT_CHIYOME_HEAL', 'AT_CHIYOME_DAMAGE', 'AT_YEOPO_SKILL', 'AT_GS_YACHA_PROTECT_ATK_DAMAGE_UP',
  'AT_YEOPO_DAMAGE', 'AT_GS_YACHA_ANGER_RANGE_UP', 'AT_GS_YACHA_MYSTERY', 'AT_GS_YACHA_WALL_ALL_DAMAGED_DOWN_UP',
  'AT_GALE', 'AT_WINDDRAGON_IMPACT', 'AT_ELECTRIC_SHOCK', 'AT_SHOCK', 'AT_HEUKGWI_STRENGTHENING', 'AT_HEUKGWI_CONCENTRATE',
  'AT_YEOMRYONG_DAMAGE_UP', 'AT_BURN_DAMAGE', 'AT_MANSEONYA_DRAGON_RAGE_DAMAGE', 'AT_MANSEONYA_DAMANGE',
  'AT_SULTANA_FLOORING_DAMAGE', 'AT_SULTANA_LAND_DAMAGE', 'AT_HONG_CY_DMG_UP', 'AT_HONG_BLESS_WIND_PROPERTY_UP',
  'AT_GS_HANGSAM_DESTROY', 'AT_GS_HANGSAM_HWAMUSIN_VIT',
  'AT_DARKKING_MYSTERY', 'AT_DARKKING_DESTROY', 'AT_DARKKING_GODFIRE_HP',
  'AT_GS_HANGSAM_FLAME_WAVE_ADD_DAMAGE', 'AT_GS_HANGSAM_HWAMUSIN_DAMAGE_UP'
])
const storyRewards = [
  {experience: 52000, credit: 16000, unit: 'M30'},
  {experience: 100000, credit: 28000, unit: 'M13'},
  {experience: 180000, credit: 41000, unit: 'M24', item: '3506'},
  {experience: 225000, credit: 49500}
]

function count(value, fallback = 0) {
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback
}

const formationSlots = 3
function cleanSquad(roster, list) {
  return Array.isArray(list) ? [...new Set(list)].filter(id => typeof id === 'string' && Object.hasOwn(roster, id)).slice(0, squadMax) : []
}

function readFormations(roster, saved) {
  return Array.from({length: formationSlots}, (_, index) => cleanSquad(roster, saved?.[index]))
}

function saveFormation(profile, index) {
  if (!Number.isInteger(index) || index < 0 || index >= formationSlots) return false
  const squad = cleanSquad(profile.roster, profile.squad)
  if (!squad.length) return false
  profile.formations[index] = squad
  return true
}

function previewFormation(profile, index) {
  const available = cleanSquad(profile.roster, profile.formations[index])
  const limit = squadLimitFor(profile)
  return {available, deployed: available.slice(0, limit), overflow: Math.max(0, available.length - limit)}
}

function useFormation(profile, index) {
  const {deployed} = previewFormation(profile, index)
  if (!deployed.length) return false
  profile.squad = deployed
  return true
}

// 永久轉職／合成後，編隊唔會引用消耗咗嘅舊 ID；新成員接第一個原材料嘅位。
function replaceSquadMembers(list, removed, replacement) {
  const out = []
  let added = false
  for (const id of list) {
    if (!removed.includes(id)) { out.push(id); continue }
    if (!added) { out.push(replacement); added = true }
  }
  return out
}

function moveSquadMember(profile, id, offset) {
  if (offset !== 1 && offset !== -1) return false
  const index = profile.squad.indexOf(id), to = index + offset
  if (index < 0 || to < 0 || to >= profile.squad.length) return false
  ;[profile.squad[index], profile.squad[to]] = [profile.squad[to], profile.squad[index]]
  return true
}

function readGrowth(saved) {
  const roster = {}
  const entries = saved?.roster ?? {U1: 0, U2: 0}
  for (const id of Object.keys(growth.units)) {
    if (Object.hasOwn(entries, id)) roster[id] = count(entries[id])
  }
  if (!Object.keys(roster).length) Object.assign(roster, {U1: 0, U2: 0})
  const savedSquad = Array.isArray(saved?.squad) ? saved.squad : Object.keys(roster)
  const squad = cleanSquad(roster, savedSquad)
  const talents = Object.fromEntries(Object.keys(roster).filter(id => saved?.talents?.[id]).map(id => [id,
    cleanTalentChain(Object.fromEntries(Object.keys(troopTalents).map(key => [key, Math.min(troopTalents[key].max, count(saved.talents[id][key]))])))]))
  const nativeRanks = Object.fromEntries(Object.keys(roster).filter(id => saved?.nativeRanks?.[id]).map(id => [id,
    Object.fromEntries(Object.entries(growth.nativeTraits[id] ?? {}).filter(([key]) => nativeTraitImplemented(id,key))
      .map(([key, trait]) => [key, Math.min(trait.maxRank, count(saved.nativeRanks[id][key]))]))]))
  return {roster, squad, formations: readFormations(roster, saved?.formations), talents, nativeRanks, creditPoints: count(saved?.creditPoints, growth.credit[0]),
    trainingOrder: Object.hasOwn(trainingRules, saved?.trainingOrder) ? saved.trainingOrder : null,
    claimed: storyRewards.map((_, i) => saved?.claimed?.[i] === true),
    items: Object.fromEntries(Object.keys(fusionItems).map(id => [id, count(saved?.items?.[id])])),
    loot: Object.fromEntries(Object.keys(growth.dropNames)
      .filter(id => count(saved?.loot?.[id]) > 0).map(id => [id, count(saved.loot[id])]))}
}

function readEquipment(saved, roster) {
  const legacy = Array.isArray(saved?.ownedGear) ? saved.ownedGear : []
  const canonical = id => String(growth.shopItems[id] ?? id)
  const gearInventory = {}
  for (const id of legacy.map(canonical)) if (growth.equipment[id]) gearInventory[id] = 1
  for (const [key, amount] of Object.entries(saved?.gearInventory ?? {})) {
    const id = canonical(key)
    if (growth.equipment[id] && count(amount)) gearInventory[id] = [damunRingId,jungjangRingId,gwangmokRingId].includes(id) ? 1 : Math.max(gearInventory[id] ?? 0, amount)
  }
  const available = Object.fromEntries(gearStock.map(({id}) => [id, (gearInventory[id] ?? 0) + count(saved?.loot?.[id])]))
  const readLoadout = (loadout, unitId) => Object.fromEntries(Object.entries(loadout ?? {}).flatMap(([slot, key]) => {
    const id = canonical(key)
    const item = growth.equipment[id]
    if (!item || item.slot !== slot || !available[id] ||
        (unitId ? !gearFits(unitId, item) :
          !heroGear.some(entry => entry.id === id && heroGearFits(saved ?? {}, entry)))) return []
    available[id]--
    return [[slot, id]]
  }))
  const equippedGear = readLoadout(saved?.equippedGear)
  const troopGear = {}
  for (const id of Object.keys(roster)) {
    const loadout = readLoadout(saved?.troopGear?.[id], id)
    if (Object.keys(loadout).length) troopGear[id] = loadout
  }
  return {gearInventory, equippedGear, troopGear}
}

function equippedLoadout(profile, unitId) {
  return unitId ? profile.troopGear?.[unitId] : profile.equippedGear
}

function spareGear(profile, id) {
  const equipped = [profile.equippedGear, ...Object.values(profile.troopGear)]
    .filter(loadout => Object.values(loadout).includes(id)).length
  return (profile.gearInventory[id] ?? 0) + (profile.loot[id] ?? 0) - equipped
}

function heroGearFits(profile, item) {
  if (sharedHeroGearIds.has(item.id)) return grade(growth.experience, profile.heroExperience ?? 0) >= item.level
  return !item.heroJob || (((profile.heroJob ?? 'starter') === item.heroJob || profile.heroJob === 'divineArcher' && item === hunterBow) &&
    grade(growth.experience, profile.heroExperience ?? 0) >= item.level)
}

function gearFits(unitId, item) {
  return !item.heroJob && (!item.weaponType || item.weaponType === growth.units[unitId].weaponType) &&
    (!item.units || item.units.includes(unitId))
}

function equipItem(profile, id, unitId) {
  const item = unitId ? growth.equipment[id] : heroGear.find(entry => entry.id === id)
  if (!item || (unitId && !Object.hasOwn(profile.roster, unitId))) return false
  const loadout = equippedLoadout(profile, unitId) ?? {}
  if (loadout[item.slot] === id) delete loadout[item.slot]
  else {
    if (unitId ? !gearFits(unitId, item) || unitLevel(profile, unitId) < item.level : !heroGearFits(profile, item)) return false
    if (spareGear(profile, id) <= 0) {
      if (!item.cost || profile.silver < item.cost) return false
      profile.silver -= item.cost
      profile.gearInventory[id] = (profile.gearInventory[id] ?? 0) + 1
    }
    loadout[item.slot] = id
  }
  if (unitId) profile.troopGear[unitId] = loadout
  return true
}

const nativeArmoredLevelGate = new Set(['321','870','3591'])
function equipmentApplies(profile, item, id, unitId, battleId = unitId) {
  if (!item) return false
  if (!unitId) return heroGearFits(profile, item)
  return gearFits(battleId, item) && !((nativeArmoredLevelGate.has(id) || Object.hasOwn(nativeEarlySupportBasics,id) || Object.hasOwn(advancedNativeWeaponBasics,id) || Object.hasOwn(blackLotusBasics,id) || Object.hasOwn(creekNativeWeapons,id) || Object.hasOwn(nativeSupportWeaponBasics,id) || id === altarGunId || id === altarSpearId || id === whiteTigerRingId || id === blackTortoiseRingId || id === vermilionBirdRingId || id === azureDragonRingId || Object.hasOwn(abyssKingRings,id) || id === phoenixHelmId || id === seaKingHelmId || id === seaKingArmorId || id === diamondRingId || id === cowhideArmorId || id === darkCrystalRingId || id === jigukRingId || id === damunRingId || id === jungjangRingId || id === gwangmokRingId || id === evilSpiritMaskId || id === emperorGlovesId || id === heavenlyBeadsId || id === greatPowerBowId || id === evilSpiritArmorId || id === iltahongMirrorId || id === amaterasuGlovesId || id === soulGlovesId || id === evilSpiritBeltId || id === evilSpiritBootsId || id === greatMoonAxeId || id === oldPrincessMirrorId || id === princessMirrorId || id === goldenHuntingSlingId || id === flyingSnowRodId || id === oldIltahongMirrorId || id === oldHempBracerId || id === oldBaekjeBraceletId || id === oldPunishmentAxeId) && unitLevel(profile, unitId) < item.level)
}

function gearBonuses(profile, unitId, battleId = unitId) {
  const loadout = equippedLoadout(profile, unitId)
  const stats = {damage: 0, health: 0, speed: 0, guard: 1}
  for (const id of Object.values(loadout ?? {})) {
    const item = unitId ? growth.equipment[id] : heroGear.find(entry => entry.id === id)
    if (!equipmentApplies(profile, item, id, unitId, battleId)) continue
    if (item.slot === 'weapon') {
      stats.weaponDamage = item.stats.damage ?? 0
      if (item.basicDamageKind) stats.weaponBasicDamageKind = item.basicDamageKind
    }
    else stats.attackBonus = (stats.attackBonus ?? 0) + (item.stats.damage ?? 0)
    for (const [stat, value] of Object.entries(item.stats)) {
      if (stat === 'guard') stats.guard *= value
      else stats[stat] = (stats[stat] ?? 0) + value
    }
  }
  return stats
}

const combatAttributes = ['strength', 'dexterity', 'vitality', 'intelligence']
const formulaAttributes = ['Strength', 'Dexterity', 'Vital', 'Intelligence']
let cumulativeLevelPoints = 0
const levelPoints = growth.levelBonuses.map((bonus, index) => {
  if (index > 0) cumulativeLevelPoints += 4 + bonus
  return cumulativeLevelPoints
})

function formulaValue(expr, inputs) {
  if (typeof expr === 'number') return expr
  if (typeof expr === 'string') return inputs[expr]
  const [op, x, y] = expr
  const a = formulaValue(x, inputs), b = formulaValue(y, inputs)
  switch (op) {
    case '+': return a + b
    case '-': return a - b
    case '*': return a * b
    case '/': return a / b
    case 'min': return Math.min(a, b)
  }
}

function formDamageInputs(form, level, stats, gear = {}) {
  return {Level: level, Strength: stats.strength, Dexterity: stats.dexterity,
    Vital: stats.vitality, Intelligence: stats.intelligence, siSnatchedMP: 0,
    AttackPower: (gear.weaponDamage ?? form.weaponDamage) + (gear.attackBonus ?? 0) + level * .6 + stats.strength * .4}
}

function preferredAttribute(form) {
  const orders = [...form.skills, form.attack === 'stab' ? 'ORDER_MAGIC8K' : '']
    .sort((a, b) => Number(Boolean(growth.damageFormulas[b]?.implemented)) - Number(Boolean(growth.damageFormulas[a]?.implemented)))
  for (const order of orders) {
    const expression = growth.damageFormulas[order]?.damage
    if (!expression) continue
    const inputs = formDamageInputs(form, 100, Object.fromEntries(combatAttributes.map((key, i) => [key, form.attributes[i]])))
    const baseline = formulaValue(expression, inputs)
    const gains = formulaAttributes.map((key, i) => formulaValue(expression,
      {...inputs, [key]: inputs[key] + 1, AttackPower: inputs.AttackPower + (i === 0 ? .4 : 0)}) - baseline)
    const best = Math.max(...gains)
    if (best > 0) return combatAttributes[gains.indexOf(best)]
  }
  return form.skills.includes('ORDER_HEAL') ? 'intelligence' : 'strength'
}

Object.assign(growth.damageFormulas, {
  ORDER_WINDKICK:{damage:['*',2.8,['+',['*','AttackPower',10],['*','Vital',10]]],implemented:true},
  ORDER_BREATH_OF_WIND_DRAGON:{damage:['+',['+',['*','AttackPower',15],['*','Vital',28]],['*','Level',15]],implemented:true}
})
const formPrimaryAttributes = new Map(Object.values(growth.units).map(form => [form, preferredAttribute(form)]))

function troopAttributes(form, level, battleLevel = 1, gear = {}) {
  const gained = levelPoints[Math.min(level + battleLevel - 2, levelPoints.length - 1)]
  const primary = formPrimaryAttributes.get(form)
  return Object.fromEntries(combatAttributes.map((name, i) =>
    [name, form.attributes[i] + (name === primary ? gained : 0) + (gear[name] ?? 0)]))
}

// 舊存檔或者唔合規則嘅：前一格未滿，後面嘅就清走（點數自動退返）
function cleanTalentChain(ranks) {
  for (const [key, talent] of Object.entries(troopTalents)) {
    const before = Object.entries(troopTalents).find(([, t]) => t.branch === talent.branch && t.step === talent.step - 1)
    if (before && (ranks[before[0]] ?? 0) < before[1].max) ranks[key] = 0
  }
  return ranks
}

function talentSpent(profile, unitId) {
  return Object.entries(profile.talents[unitId] ?? {}).reduce((sum, [key, rank]) => sum + rank * (troopTalents[key]?.cost ?? 1), 0)
}

function talentPoints(profile, unitId) {
  const spent = talentSpent(profile, unitId)
  return Math.max(0, Math.floor(unitLevel(profile, unitId) / 10) - spent)
}

function talentUnlocked(profile, unitId, talent) {
  const {branch, step} = troopTalents[talent]
  const before = Object.entries(troopTalents).find(([, t]) => t.branch === branch && t.step === step - 1)
  return !before || (profile.talents[unitId]?.[before[0]] ?? 0) >= before[1].max
}

function trainTalent(profile, unitId, talent) {
  if (!Object.hasOwn(profile.roster, unitId) || !Object.hasOwn(troopTalents, talent) ||
    talentPoints(profile, unitId) < troopTalents[talent].cost) return false
  if (!talentUnlocked(profile, unitId, talent)) return false
  const ranks = profile.talents[unitId] ??= {}
  if ((ranks[talent] ?? 0) >= troopTalents[talent].max) return false
  ranks[talent] = (ranks[talent] ?? 0) + 1
  return true
}

function resetTalents(profile, unitId) {
  if (!profile.talents[unitId]) return false
  delete profile.talents[unitId]
  return true
}

// 原作 ExpForLevelUp：1 次特性（10 級制）Lv. 1、20、40…200、之後每 10 級 1 點；
// 2 次特性（覺醒 5 級制）Lv. 250 一次過 5 點、之後每級 1 點、Lv. 260 再多 1 點
function secondTierTraits(id) {
  return Object.values(growth.nativeTraits[id] ?? {}).some(trait => trait.maxRank <= 5)
}

function earnedTraitPoints(id, level) {
  const table = growth.traitPoints?.[secondTierTraits(id) ? 1 : 0] ?? []
  return table.slice(0, Math.max(0, level)).reduce((sum, value) => sum + value, 0)
}

function nativeTraitRule(id) {
  return secondTierTraits(id) ? '原作 2 次特性：Lv. 250 得 5 點，之後每級 1 點（Lv. 260 多 1 點）'
    : '原作：Lv. 1 得 1 點，之後每 20 級 1 點，Lv. 200 起每 10 級 1 點'
}

// 覺醒日明同台明嘅進階分支：原作每級兩點，基礎分支仍然一點。
const twoPointNativeTraits = new Set([
  'AT_GS_DAEWHUI_PHYSICS_RESIST','AT_GS_DAEWHUI_CASTING_SPD',
  'AT_GS_GUNDARI_BURST_DAMAGE_UP','AT_GS_GUNDARI_STIGMA_FLASH_DAMAGE',
  'AT_GS_JIGUK_BOUNDARY_DAMAGE','AT_GS_JIGUK_BURN_ITER_DAMAGE',
  'AT_GS_GWANGMOK_MAXHP_UP','AT_GS_GWANGMOK_INCREASE_DAMAGE',
  'AT_AWAKE_DAMUN_REST_ADD_WATERFALL_DAMAGE','AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE',
  'AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RATE','AT_GS_JUNGJANG_REMOTE_CRITICAL_DMG',
  'AT_GS_YACHA_WALL_ALL_DAMAGED_DOWN_UP', 'AT_GS_YACHA_ANGER_RANGE_UP',
  'AT_GS_HANGSAM_FLAME_WAVE_ADD_DAMAGE', 'AT_GS_HANGSAM_HWAMUSIN_DAMAGE_UP'
])
function nativeTraitCost(key) {
  return twoPointNativeTraits.has(key) ? 2 : 1
}

function spentNativeTraitPoints(profile, id) {
  return Object.entries(profile.nativeRanks?.[id] ?? {}).reduce((sum, [key, rank]) => sum + rank * nativeTraitCost(key), 0)
}

function nativeTraitBudget(profile, id) {
  return earnedTraitPoints(id, unitLevel(profile, id))
}

function nativeTraitPoints(profile, id) {
  return Math.max(0, nativeTraitBudget(profile, id) - spentNativeTraitPoints(profile, id))
}

function nativeTraitRefund(profile,id) {
  return Math.min(nativeTraitBudget(profile,id),spentNativeTraitPoints(profile,id))
}

function resetNativeTraits(profile, id) {
  if (!Object.hasOwn(profile.roster, id) || !growth.nativeTraits[id]) return 0
  const spent = spentNativeTraitPoints(profile, id)
  if (!spent) return 0
  const refunded = nativeTraitRefund(profile,id)
  // 舊配點照常生效；玩家主動重置先回到實際等級點數上限。
  delete profile.nativeRanks[id]
  return refunded
}

function nativeTraitImplemented(id,key) {
  return activeNativeTraits.has(key) && !(id === 'T62' && key === 'AT_MADNESS') && !(id === 'T64' && key === 'AT_DESTRUCTION')
}

function trainNativeTrait(profile, id, key) {
  const trait = growth.nativeTraits[id]?.[key]
  if (!Object.hasOwn(profile.roster, id) || !trait || !nativeTraitImplemented(id,key) || nativeTraitPoints(profile, id) < nativeTraitCost(key)) return false
  if (!nativeTraitPrerequisiteMet(profile, id, key)) return false
  const ranks = profile.nativeRanks[id] ??= {}
  if ((ranks[key] ?? 0) >= trait.maxRank) return false
  ranks[key] = (ranks[key] ?? 0) + 1
  return true
}

function nativeTraitPrerequisite(key) {
  return {
    AT_GS_DAEWHUI_PHYSICS_RESIST:'AT_GS_DAEWHUI_PATIENCE',
    AT_GS_DAEWHUI_CASTING_SPD:'AT_GS_DAEWHUI_ABSORB_WIND_DAMAGE',
    AT_GS_GUNDARI_BURST_DAMAGE_UP:'AT_GS_GUNDARI_HASTE',
    AT_GS_GUNDARI_STIGMA_FLASH_DAMAGE:'AT_GS_GUNDARI_FLASH_DAMAGE',
    AT_GS_YACHA_ANGER_RANGE_UP: 'AT_GS_YACHA_PROTECT_ATK_DAMAGE_UP',
    AT_GS_YACHA_WALL_ALL_DAMAGED_DOWN_UP: 'AT_GS_YACHA_MYSTERY',
    AT_GS_HANGSAM_FLAME_WAVE_ADD_DAMAGE: 'AT_GS_HANGSAM_DESTROY',
    AT_GS_HANGSAM_HWAMUSIN_DAMAGE_UP: 'AT_GS_HANGSAM_HWAMUSIN_VIT',
    AT_GS_JIGUK_BOUNDARY_DAMAGE: 'AT_GS_JIGUK_DAMAGE',
    AT_GS_JIGUK_BURN_ITER_DAMAGE: 'AT_GS_JIGUK_BURN_DAMAGE',
  AT_GS_GWANGMOK_MAXHP_UP:'AT_GS_GWANGMOK_WINDSPEAR_DAMAGE_UP',
  AT_GS_GWANGMOK_INCREASE_DAMAGE:'AT_GS_GWANGMOK_WIND_PHYSICSRESIST',
  AT_AWAKE_DAMUN_REST_ADD_WATERFALL_DAMAGE:'AT_AWAKE_DAMUN_STRENGTHENING_STAT',
  AT_AWAKE_DAMUN_WHOLEHEARTEDLY_DAMAGE:'AT_AWAKE_DAMUN_CONCENTRATE_DAMAGE',
  AT_GS_JUNGJANG_ELECTRIC_EXPLOSION_RATE:'AT_GS_JUNGJANG_ELECTRIC_SHOCK',
  AT_GS_JUNGJANG_REMOTE_CRITICAL_DMG:'AT_GS_JUNGJANG_SHOCK_DAMAGE'
  }[key]
}

function nativeTraitPrerequisiteMet(profile, id, key) {
  const prerequisite = nativeTraitPrerequisite(key)
  return !prerequisite || (profile.nativeRanks[id]?.[prerequisite] ?? 0) > 0
}

function nativeTraitEffects(profile, id) {
  const effects = {}
  for (const [key, rank] of Object.entries(profile.nativeRanks[id] ?? {})) {
    const trait = growth.nativeTraits[id]?.[key]
    if (!trait || !rank || !nativeTraitImplemented(id,key) || !nativeTraitPrerequisiteMet(profile, id, key)) continue
    for (const [effect, values] of Object.entries(trait.effects)) effects[effect] = values[rank - 1] ?? 0
  }
  return effects
}

function grade(table, points) {
  return Math.max(1, table.findLastIndex(value => value <= points) + 1)
}

function readJourney(saved) {
  const journeyStep = Math.min(count(saved?.journeyStep), growth.quests.length)
  const quest = growth.quests[journeyStep]
  const id = quest?.id
  const checkedOldMarket = Array.isArray(saved?.surveyedMarkets) && saved.surveyedMarkets.some(id => /^KY00000[1-5]$/.test(id))
  const acceptedQuest = id && saved?.acceptedQuest === id ? id : 0
  // A completed old 15+15 contract does not lose its receipt; a partial old save keeps the real count.
  const legacyBeginnerReady = (quest?.id===50011||quest?.id===50012)&&acceptedQuest&&saved?.nativeBeginnerHuntVersion!==2&&
    quest.monsters.every(target=>count(saved?.huntCounts?.[target.code])>=15)
  const marketVisits = acceptedQuest === 50008 && saved?.marketSurveyVersion === 2 && Array.isArray(saved.marketVisits)
    ? [...new Set(saved.marketVisits.filter(code=>marketTownIds.has(code)))] : []
  const marketArchives=journeyStep>growth.quests.findIndex(q=>q.id===50008)&&Array.isArray(saved?.marketArchives)
    ? [...new Set(saved.marketArchives.filter(code=>marketTownIds.has(code)))] : []
  const huntCounts = acceptedQuest ? Object.fromEntries(huntTargets(quest).map(target => [target.code,
    saved.clearedQuest === id || legacyBeginnerReady ? target.quantity : Math.min(target.quantity, count(saved.huntCounts?.[target.code]))])) : {}
  const sideState = ['accepted', 'complete'].includes(saved?.sideState) ? saved.sideState : ''
  const sideCounts = sideState ? Object.fromEntries(growth.sideQuest.monsters.map(target => [target.code,
    Math.min(target.quantity, count(saved.sideCounts?.[target.code]))])) : {}
  return {journeyStep, acceptedQuest, huntCounts, nativeBeginnerHuntVersion:2, heroExperience: count(saved?.heroExperience),
    sideState, sideCounts,
    marketPriceChecked: saved?.marketPriceChecked === true || (saved?.marketSurveyVersion !== 2 && checkedOldMarket),
    marketSurveyVersion: 2, marketVisits, marketArchives,
    marketSurveyReturned: marketVisits.length===marketTownIds.size&&saved?.marketSurveyReturned===true,
    marketSurveyAway: acceptedQuest===50008&&saved?.marketSurveyAway===true&&saved?.marketSurveyReturned!==true,
    wokouTrailSeen: acceptedQuest===50010&&!(huntCounts.N42>0)&&saved?.wokouTrailSeen===true,
    bambooMarketReturn: acceptedQuest===50005&&count(saved?.bamboo)>0&&saved?.bambooMarketReturn===true,
    chicken: count(saved?.chicken), bamboo: count(saved?.bamboo), soup: count(saved?.soup),
    banditCharmStarted: journeyStep>growth.quests.findIndex(q=>q.id===50007)&&Number.isSafeInteger(saved?.banditCharmStarted)&&saved.banditCharmStarted>0&&saved.banditCharmStarted<=Date.now()?saved.banditCharmStarted:0,
    banditCharmEnabled: saved?.banditCharmEnabled===true,
    foodLessonRelief: acceptedQuest===50003&&saved?.foodLessonRelief===true,
    satiety: Math.min(4000, count(saved?.satiety)) }
}

function huntTargets(quest) {
  return quest.monsters.map(target => ({...target,
    quantity: target.quantity}))
}

function unitLevel(profile, id) {
  return grade(growth.experience, profile.roster[id])
}

function creditLevel(profile) {
  return grade(growth.credit, profile.creditPoints)
}

function promotionBlock(profile, id) {
  const route = growth.promotions[id]
  if (!route || !Object.hasOwn(profile.roster, id)) return '需要指定傭兵'
  if (Object.hasOwn(profile.roster, route.target)) return '已擁有呢位傭兵'
  const missing = []
  if (unitLevel(profile, id) < route.level) missing.push('傭兵等級 ' + route.level)
  if (creditLevel(profile) < route.credit) missing.push('信用 ' + route.credit)
  if (route.items.some(item => fusionItemCount(profile, item.id) < item.quantity)) missing.push('欠指定道具')
  return missing.join('、')
}

function promote(profile, id) {
  if (promotionBlock(profile, id)) return false
  const {target, items} = growth.promotions[id]
  spendTrainingItems(profile, items)
  carryPromotionProgress(profile,id,target)
  return true
}

function carryPromotionProgress(profile,id,target) {
  profile.roster[target] = profile.roster[id]
  delete profile.roster[id]
  if (profile.troopGear?.[id]) {
    profile.troopGear[target] = Object.fromEntries(Object.entries(profile.troopGear[id])
      .filter(([, item]) => gearFits(target, growth.equipment[item])))
    delete profile.troopGear[id]
  }
  if (profile.talents?.[id]) {
    profile.talents[target] = profile.talents[id]
    delete profile.talents[id]
  }
  if (profile.nativeRanks) delete profile.nativeRanks[id]
  profile.squad = replaceSquadMembers(profile.squad, [id], target)
  profile.formations = profile.formations.map(squad => replaceSquadMembers(squad, [id], target))
  return true
}

function fusionItemCount(profile, id) {
  return (profile.items[id] ?? 0) + (profile.loot[id] ?? 0)
}

function fusionBlock(profile, recipe) {
  const {result, units, items} = recipe
  if (Object.hasOwn(profile.roster, result)) return '已合成'
  if (units.some(id => !Object.hasOwn(profile.roster, id))) return recipe.section === 'monster' ? '欠指定怪物' : '欠指定傭兵'
  if (recipe.unitLevel && units.some(id => unitLevel(profile, id) < recipe.unitLevel)) {
    return '材料傭兵要全部達到 Lv. ' + recipe.unitLevel
  }
  if (recipe.credit && creditLevel(profile) < recipe.credit) return '需要信用 ' + recipe.credit
  if (items.some(item => fusionItemCount(profile, item.id) < item.quantity)) return '欠指定道具'
  return ''
}

function spendTrainingItems(profile, items) {
  for (const {id, quantity} of items) {
    const fromStorage = Math.min(quantity, profile.items[id] ?? 0)
    profile.items[id] -= fromStorage
    if (fromStorage === quantity) continue
    profile.loot[id] -= quantity - fromStorage
    if (profile.loot[id] === 0) delete profile.loot[id]
  }
}

function combine(profile, recipe) {
  if (fusionBlock(profile, recipe)) return false
  const {result, units, items} = recipe
  if (recipe.awakening) {
    spendTrainingItems(profile,items)
    carryPromotionProgress(profile,units[0],result)
    return true
  }
  for (const id of units) {
    delete profile.roster[id]
    if (profile.troopGear) delete profile.troopGear[id]
    if (profile.talents) delete profile.talents[id]
    if (profile.nativeRanks) delete profile.nativeRanks[id]
  }
  spendTrainingItems(profile, items)
  profile.roster[result] = 0
  profile.squad = replaceSquadMembers(profile.squad, units, result)
  profile.formations = profile.formations.map(squad => replaceSquadMembers(squad, units, result))
  return true
}

function trainingSupplies(profile, target, tier, won) {
  if (!target || !won || tier < 2) return []
  const awarded = []
  for (const {id, quantity} of trainingRules[target].items) {
    if (id === '3506' || id === '4533') continue
    const amount = Math.min(Math.ceil(quantity / 3), quantity - fusionItemCount(profile, id))
    if (amount <= 0) continue
    profile.items[id] += amount
    awarded.push(fusionItems[id] + ' ×' + amount)
  }
  if (!trainingRules[target].items.some(({id, quantity}) =>
    id !== '3506' && id !== '4533' && fusionItemCount(profile, id) < quantity)) profile.trainingOrder = null
  return awarded
}

function settleGrowth(profile, deployed, index, won, kills) {
  const reward = storyRewards[index]
  const first = won && !profile.claimed[index]
  const experience = Math.floor(kills * 125 + (won ? reward.experience * (first ? 1 : .48) : 0))
  for (const id of deployed) profile.roster[id] = count(profile.roster[id]) + experience
  const credit = won ? Math.floor(reward.credit * (first ? 1 : .38)) : 0
  profile.creditPoints += credit
  if (first) {
    profile.claimed[index] = true
    if (reward.unit && !Object.hasOwn(profile.roster, reward.unit)) profile.roster[reward.unit] = 0
    if (reward.item) profile.items[reward.item] = count(profile.items[reward.item]) + 1
  }
  return {experience, credit, unit: first && reward.unit ? growth.units[reward.unit].name : '',
    item: first && reward.item ? '封印書' : ''}
}
