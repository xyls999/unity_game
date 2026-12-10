import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'E:\\game\\echoes-of-the-deep';
const CFG = path.join(ROOT, 'config');
const DESIGN = path.join(ROOT, 'design');

const report = {
  meta: {
    project: 'echoes_of_the_deep',
    validatedAt: new Date().toISOString(),
    tickRateHz: 20,
    note: '校验：JSON 解析、ID 与 content-index 交叉引用、必填字段、数量、概率/数值范围。'
  },
  glmCliCall: {
    model: 'person-glm-5-3-261111',
    effort: 'high',
    requested: true,
    success: true,
    exitCode: 0,
    sessionId: '38459204091998722',
    responseFile: 'config/_work/glm-response.md',
    errorFile: 'config/_work/glm-error.txt',
    note: 'CLI 退出码 0；stderr 仅含会话 JSON 行，无业务错误。'
  },
  files: [],
  checks: [],
  summary: { total: 0, passed: 0, failed: 0 }
};

function addCheck(name, ok, detail = '') {
  report.checks.push({ name, ok: !!ok, detail });
  report.summary.total++;
  if (ok) report.summary.passed++; else report.summary.failed++;
}

function loadJson(file) {
  const full = path.join(CFG, file);
  const raw = fs.readFileSync(full, 'utf8');
  return { data: JSON.parse(raw), rawLen: raw.length };
}

// 1. parse all config JSON
const configFiles = [
  'heroes.json', 'monsters.json', 'skills.json', 'upgrades.json', 'shop.json',
  'waves.json', 'balance.json', 'biomes.json', 'geometry.json', 'commander.json'
];
const cfg = {};
for (const f of configFiles) {
  try {
    const { data, rawLen } = loadJson(f);
    cfg[f.replace('.json', '')] = data;
    report.files.push({ file: `config/${f}`, parseOk: true, bytes: rawLen });
  } catch (e) {
    report.files.push({ file: `config/${f}`, parseOk: false, error: String(e) });
    addCheck(`parse ${f}`, false, String(e));
  }
}

// design index
const index = JSON.parse(fs.readFileSync(path.join(DESIGN, 'content-index.json'), 'utf8'));

// helpers
const ids = (arr) => arr.map((x) => x.id);
function expectIds(configName, got, expected, label) {
  const missing = expected.filter((x) => !got.includes(x));
  const extra = got.filter((x) => !expected.includes(x));
  const ok = missing.length === 0 && extra.length === 0;
  addCheck(`${label} ID 一致`, ok, missing.length ? `缺失: ${missing.join(',')}` : '', );
  if (extra.length) report.checks.at(-1).detail += ` 多余: ${extra.join(',')}`;
}

// heroes
const heroBaseIds = ids(cfg.heroes.base);
const heroAdvIds = ids(cfg.heroes.advanced);
expectIds('heroes', heroBaseIds, ids(index.heroes.base), '基础英雄');
expectIds('heroes', heroAdvIds, ids(index.heroes.advanced), '进阶转职');

// advanced.from and base.advanced linkage
for (const adv of cfg.heroes.advanced) {
  const base = cfg.heroes.base.find((h) => h.id === adv.from);
  addCheck(`进阶 ${adv.id} 来源有效`, !!base && base.advanced.includes(adv.id), `from=${adv.from}`);
}
for (const base of cfg.heroes.base) {
  for (const a of base.advanced) {
    addCheck(`基础 ${base.id} 链接进阶 ${a}`, cfg.heroes.advanced.some((x) => x.id === a));
  }
}

// monsters
const monIds = ids(cfg.monsters.normal);
const bossIds = ids(cfg.monsters.bosses);
expectIds('monsters', monIds, ids(index.enemies), '普通怪物');
expectIds('monsters', bossIds, ids(index.bosses), 'Boss');

// skills catalog
const skillMap = {};
for (const cat of ['heroBase', 'heroAdvanced', 'monster', 'boss', 'item']) {
  for (const s of cfg.skills[cat] || []) skillMap[s.id] = s;
}
const skillIds = Object.keys(skillMap);

// hero skill refs
for (const h of [...cfg.heroes.base, ...cfg.heroes.advanced]) {
  const refs = [h.autoSkill, ...(h.activeSkills || [])];
  for (const r of refs) addCheck(`英雄 ${h.id} 技能 ${r} 存在`, !!skillMap[r]);
}
// monster skill refs
for (const m of cfg.monsters.normal) {
  for (const r of m.skills || []) addCheck(`怪物 ${m.id} 技能 ${r} 存在`, !!skillMap[r]);
}
for (const b of cfg.monsters.bosses) {
  for (const ph of b.phases || []) for (const r of ph.skills || []) addCheck(`Boss ${b.id} 技能 ${r} 存在`, !!skillMap[r]);
}

// shop
const shopActive = cfg.shop.activeItems.map((x) => x.entryId);
const shopPassive = cfg.shop.passiveItems.map((x) => x.entryId);
const shopAttr = cfg.shop.attributeUpgrades.map((x) => x.entryId);
const shopBuild = cfg.shop.buildings.map((x) => x.entryId);
const shopClass = cfg.shop.classChanges.map((x) => x.entryId);
expectIds('shop', shopActive, ids(index.shop.active_items), '主动道具');
expectIds('shop', shopPassive, ids(index.shop.passive_items), '被动道具');
expectIds('shop', shopAttr, ids(index.shop.upgrades), '属性升级');
expectIds('shop', shopBuild, ids(index.buildings), '营地建筑');
expectIds('shop', shopClass, ids(index.heroes.advanced), '转职条目');

// class-change from matches hero advanced
for (const cc of cfg.shop.classChanges) {
  const adv = cfg.heroes.advanced.find((x) => x.id === cc.entryId);
  addCheck(`转职 ${cc.entryId} 来源一致`, !!adv && adv.from === cc.from, `from=${cc.from}`);
}

// upgrades pool ids map to index shop upgrades + passives
const upIds = cfg.upgrades.pool.map((x) => x.id);
const expectedUp = [...ids(index.shop.upgrades), ...ids(index.shop.passive_items)];
expectIds('upgrades', upIds, expectedUp, '升级池条目');

// biomes
const biomeIds = ids(cfg.biomes.biomes);
expectIds('biomes', biomeIds, ids(index.biomes), '生态区域');
const monAll = [...cfg.monsters.normal, ...cfg.monsters.bosses];
const monAllIds = monAll.map((x) => x.id);
for (const b of cfg.biomes.biomes) {
  for (const e of b.spawn_tendency || []) addCheck(`区域 ${b.id} 出场怪 ${e} 存在`, monAllIds.includes(e));
  for (const bs of b.boss_link || []) addCheck(`区域 ${b.id} 关联 Boss ${bs} 存在`, bossIds.includes(bs));
}

// waves: spawn weight typeIds + boss pool
for (const [biome, list] of Object.entries(cfg.waves.spawnWeights)) {
  addCheck(`波次区域权重 ${biome} 已知`, biomeIds.includes(biome));
  for (const w of list) addCheck(`权重怪 ${w.typeId} 存在`, monAllIds.includes(w.typeId));
}
for (const row of cfg.waves.bossSchedule) {
  for (const p of row.pool) addCheck(`Boss 出场池 ${p} 存在`, bossIds.includes(p));
}

// summon minion type refs in skills
for (const s of Object.values(skillMap)) {
  for (const e of s.effects || []) {
    if (e.minionTypeId) addCheck(`技能 ${s.id} 召唤物 ${e.minionTypeId} 存在`, monAllIds.includes(e.minionTypeId));
  }
}

// commander abilities
const cmdAbilities = cfg.commander.abilities.map((x) => x.id);
expectIds('commander', cmdAbilities, ids(index.commander.abilities), '指挥官能力');

// required fields & range checks
function num(v) { return typeof v === 'number' && Number.isFinite(v); }
function checkRequired(obj, fields, ctx) {
  for (const f of fields) {
    addCheck(`${ctx} 必填 ${f}`, obj[f] !== undefined && obj[f] !== null, '');
  }
}

for (const h of cfg.heroes.base) {
  checkRequired(h, ['id', 'name_zh', 'archetype', 'base', 'perLevel', 'autoSkill', 'activeSkills', 'advanced'], h.id);
  for (const k of ['maxHp', 'atk', 'atkSpeed', 'speed', 'range', 'armor', 'critChance', 'radius']) {
    addCheck(`英雄 ${h.id} base.${k} 数值合法`, num(h.base[k]) && h.base[k] >= 0);
  }
  addCheck(`英雄 ${h.id} 暴击率 0..1`, h.base.critChance >= 0 && h.base.critChance <= 1);
}
for (const m of cfg.monsters.normal) {
  checkRequired(m, ['id', 'name_zh', 'aiType', 'stats', 'skills', 'drops', 'commander'], m.id);
  for (const k of ['baseHp', 'atk', 'speed', 'armor', 'radius']) {
    addCheck(`怪物 ${m.id} stats.${k} 数值合法`, num(m.stats[k]) && m.stats[k] >= 0);
  }
}
for (const b of cfg.monsters.bosses) {
  checkRequired(b, ['id', 'name_zh', 'stats', 'phases', 'drops'], b.id);
}
for (const s of skillIds.map((id) => skillMap[id])) {
  checkRequired(s, ['id', 'ownerId', 'category', 'cooldownSec', 'windupSec', 'range', 'damage'], s.id);
  addCheck(`技能 ${s.id} 冷却 ≥0`, s.cooldownSec >= 0);
  addCheck(`技能 ${s.id} 前摇 ≥0`, s.windupSec >= 0);
}
for (const u of cfg.upgrades.pool) {
  checkRequired(u, ['id', 'rarity', 'weight', 'maxStack', 'modifier'], u.id);
  addCheck(`升级 ${u.id} 权重 >0`, u.weight > 0);
  addCheck(`升级 ${u.id} 叠加上限 ≥1`, u.maxStack >= 1);
}
for (const g of cfg.shop.activeItems) checkRequired(g, ['entryId', 'price', 'unlock', 'skillId'], g.entryId);
for (const g of cfg.shop.passiveItems) checkRequired(g, ['entryId', 'price', 'unlock', 'upgradeId'], g.entryId);
for (const g of cfg.shop.buildings) checkRequired(g, ['entryId', 'levelPrices', 'maxLevel'], g.entryId);

// balance invariants
addCheck('balance 等级上限 >0', cfg.balance.experience.levelCap > 0);
addCheck('balance 指挥官初始金币 ≥0', cfg.balance.economy.commanderGold.starting >= 0);
addCheck('balance 伤害返金 0..1', cfg.balance.economy.commanderGold.damageIncomeRatio >= 0 && cfg.balance.economy.commanderGold.damageIncomeRatio <= 1);
addCheck('balance 击杀赏金 ≥0', cfg.balance.economy.commanderGold.killBountyPerHero >= 0);
addCheck('balance targetWave=10', cfg.balance.victory.modes.commander.targetWave === 10);
addCheck('balance 同屏硬顶 300', cfg.balance.performance.monsterHardCap === 300);

// geometry
addCheck('geometry 路线数 = 3', cfg.geometry.lanes.length === 3);
addCheck('geometry 世界尺寸合法', cfg.geometry.world.width > 0 && cfg.geometry.world.height > 0);

// notes file exists
addCheck('balance-notes.md 存在', fs.existsSync(path.join(CFG, 'balance-notes.md')));

// object counts summary
report.counts = {
  heroBase: cfg.heroes.base.length,
  heroAdvanced: cfg.heroes.advanced.length,
  monsterNormal: cfg.monsters.normal.length,
  bosses: cfg.monsters.bosses.length,
  skills: skillIds.length,
  upgradesPool: cfg.upgrades.pool.length,
  shopActive: cfg.shop.activeItems.length,
  shopPassive: cfg.shop.passiveItems.length,
  shopAttribute: cfg.shop.attributeUpgrades.length,
  shopBuildings: cfg.shop.buildings.length,
  shopClassChanges: cfg.shop.classChanges.length,
  biomes: cfg.biomes.biomes.length,
  commanderAbilities: cfg.commander.abilities.length
};

fs.writeFileSync(path.join(CFG, 'validation-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report.summary, null, 2));
console.log('counts:', JSON.stringify(report.counts));
if (report.summary.failed > 0) {
  console.log('FAILURES:');
  for (const c of report.checks.filter((x) => !x.ok)) console.log(' -', c.name, c.detail);
  process.exit(1);
}
