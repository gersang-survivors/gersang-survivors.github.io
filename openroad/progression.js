'use strict'

const growth = window.PROGRESSION_DATA
const squadBase = 3
const squadMax = 12
// 出戰人數：基本 3 位；信用等級每 4 級 +1（最多 +4）；孫子兵法每本 +1（最多 3 本）；兵法二十四篇生效期間 +1
function squadLimitFor(profile) {
  const byCredit = Math.min(4, Math.floor((creditLevel(profile) - 1) / 4))
  const books = Math.min(3, profile.mall?.sunzi ?? 0)
  const tactics = (profile.mall?.tactics ?? 0) > 0 ? 1 : 0
  return Math.min(squadMax, squadBase + byCredit + books + tactics)
}
// 浩俊兌換：原作商城道具（價錢同場數係遊戲設定；效果說明來自客戶端文字）
const mallCatalog = [
  {id: '895', key: 'sunzi', name: '孫子兵法', price: 6000, max: 3, permanent: true,
    detail: '共 13 篇構成嘅孫子兵法，可提高 1 個出戰上限（最多 3 本）'},
  {id: '4005', key: 'tactics', name: '兵法二十四篇', price: 900, runs: 10,
    detail: '使用期間隊伍戰鬥可以多帶 1 位傭兵出戰 · 10 場'},
  {id: '3336', key: 'exp', name: '日積月累', price: 700, runs: 10, detail: '使用期間出戰經驗 +50% · 10 場'},
  {id: '4479', key: 'drop', name: '七福御膳', price: 700, runs: 10, detail: '使用期間怪物掉寶率提高 · 10 場'},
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
const gearStock = [
  {id: 'cotton', slot: 'hands', name: '棉布手套', summary: '投石傷害 +8', cost: 22, stats: {damage: 8}},
  {id: 'leather', slot: 'hands', name: '皮手套', summary: '承受傷害減少 12%', cost: 32, stats: {guard: .88}},
  {id: 'hempBelt', slot: 'waist', name: '麻布腰帶', summary: '體力上限 +18', cost: 26, stats: {health: 18}},
  {id: 'hideBelt', slot: 'waist', name: '皮腰帶', summary: '體力上限 +30', cost: 53, stats: {health: 30}},
  {id: 'grassShoes', slot: 'feet', name: '草鞋', summary: '移動速度 +14', cost: 20, stats: {speed: 14}},
  {id: 'hempShoes', slot: 'feet', name: '麻鞋', summary: '移動速度 +24', cost: 46, stats: {speed: 24}}
]
const gearSlots = {hands: '手套', waist: '腰帶', feet: '鞋'}
const storyRewards = [
  {experience: 52000, credit: 16000, unit: 'M30'},
  {experience: 100000, credit: 28000, unit: 'M13'},
  {experience: 180000, credit: 41000, unit: 'M24', item: '3506'},
  {experience: 225000, credit: 49500}
]

function count(value, fallback = 0) {
  return Number.isSafeInteger(value) && value >= 0 ? value : fallback
}

function readGrowth(saved) {
  const roster = {}
  const entries = saved?.roster ?? {U1: 0, U2: 0}
  for (const id of Object.keys(growth.units)) {
    if (Object.hasOwn(entries, id)) roster[id] = count(entries[id])
  }
  if (!Object.keys(roster).length) Object.assign(roster, {U1: 0, U2: 0})
  const savedSquad = Array.isArray(saved?.squad) ? saved.squad : Object.keys(roster)
  const squad = [...new Set(savedSquad)].filter(id => Object.hasOwn(roster, id)).slice(0, squadMax)
  return {roster, squad, creditPoints: count(saved?.creditPoints, growth.credit[0]),
    trainingOrder: Object.hasOwn(trainingRules, saved?.trainingOrder) ? saved.trainingOrder : null,
    claimed: storyRewards.map((_, i) => saved?.claimed?.[i] === true),
    items: Object.fromEntries(Object.keys(fusionItems).map(id => [id, count(saved?.items?.[id])])),
    loot: Object.fromEntries(Object.keys(growth.dropNames)
      .filter(id => count(saved?.loot?.[id]) > 0).map(id => [id, count(saved.loot[id])]))}
}

function readEquipment(saved) {
  const savedGear = Array.isArray(saved?.ownedGear) ? saved.ownedGear : []
  const ownedGear = gearStock.filter(item => savedGear.includes(item.id)).map(item => item.id)
  const equippedGear = {}
  for (const item of gearStock) {
    if (ownedGear.includes(item.id) && saved?.equippedGear?.[item.slot] === item.id) equippedGear[item.slot] = item.id
  }
  return {ownedGear, equippedGear}
}

function equipItem(profile, id) {
  const item = gearStock.find(entry => entry.id === id)
  if (!item) return false
  if (!profile.ownedGear.includes(id)) {
    if (profile.silver < item.cost) return false
    profile.silver -= item.cost
    profile.ownedGear.push(id)
  }
  if (profile.equippedGear[item.slot] === id) delete profile.equippedGear[item.slot]
  else profile.equippedGear[item.slot] = id
  return true
}

function gearBonuses(profile) {
  const stats = {damage: 0, health: 0, speed: 0, guard: 1}
  for (const item of gearStock) {
    if (profile.equippedGear[item.slot] !== item.id) continue
    stats.damage += item.stats.damage ?? 0
    stats.health += item.stats.health ?? 0
    stats.speed += item.stats.speed ?? 0
    stats.guard *= item.stats.guard ?? 1
  }
  return stats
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
  const huntCounts = acceptedQuest ? Object.fromEntries(huntTargets(quest).map(target => [target.code,
    saved.clearedQuest === id ? target.quantity : Math.min(target.quantity, count(saved.huntCounts?.[target.code]))])) : {}
  const sideState = ['accepted', 'complete'].includes(saved?.sideState) ? saved.sideState : ''
  const sideCounts = sideState ? Object.fromEntries(growth.sideQuest.monsters.map(target => [target.code,
    Math.min(target.quantity, count(saved.sideCounts?.[target.code]))])) : {}
  return {journeyStep, acceptedQuest, huntCounts, heroExperience: count(saved?.heroExperience),
    sideState, sideCounts,
    marketPriceChecked: saved?.marketPriceChecked === true || checkedOldMarket,
    chicken: count(saved?.chicken), bamboo: count(saved?.bamboo), soup: count(saved?.soup),
    satiety: Math.min(4000, count(saved?.satiety)) }
}

function huntTargets(quest) {
  return quest.monsters.map(target => ({...target,
    quantity: (quest.id === 50011 || quest.id === 50012) ? 15 : target.quantity}))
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
  profile.roster[target] = profile.roster[id]
  delete profile.roster[id]
  profile.squad = profile.squad.map(unit => unit === id ? target : unit)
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
  const firstSlot = profile.squad.findIndex(id => units.includes(id))
  for (const id of units) delete profile.roster[id]
  spendTrainingItems(profile, items)
  profile.roster[result] = 0
  profile.squad = profile.squad.filter(id => !units.includes(id))
  if (firstSlot >= 0) profile.squad.splice(firstSlot, 0, result)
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
