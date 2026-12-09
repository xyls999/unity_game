import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const ASSETS = path.join(ROOT, 'assets');
const ART = path.join(ROOT, 'art');

const NEW_ITEMS = [
  {
    key: 'adv_paladin',
    id: 'adv_paladin',
    name_zh: '圣誓骑士',
    category: 'heroes',
    type: 'portrait',
    sourceRel: 'assets/art/heroes/advanced/adv_paladin.png',
    runtimeRel: 'assets/art/runtime/heroes/advanced/adv_paladin.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/ipZWCGkVbP',
    purpose: '剑卫进阶（余辉/光明）选人/转职/营地肖像',
    prompt: '精致16-bit像素艺术，单人半身立绘，方形构图，纯暗蓝灰背景。圣誓骑士Oathwarden Paladin（由剑卫进阶，余辉/光明方向）：宽肩老兵，磨损蓝灰钢板甲升级为规整守誓板甲，肩甲与衣缘镶骨白色誓约饰边，筝形盾牌带一枚余辉暖橙誓约徽记，右手持带圣光包边的战锤，披褪色骨白披风；沉稳直立，骨白冷光边。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'adv_berserker',
    id: 'adv_berserker',
    name_zh: '荒血战狂',
    category: 'heroes',
    type: 'portrait',
    sourceRel: 'assets/art/heroes/advanced/adv_berserker.png',
    runtimeRel: 'assets/art/runtime/heroes/advanced/adv_berserker.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/j07ImEUwHY',
    purpose: '剑卫进阶（侵蚀边缘）选人/转职/营地肖像',
    prompt: '精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景。荒血战狂War-Blood Berserker（由剑卫进阶，侵蚀边缘）：壮硕旧甲武士，板甲开裂外露伤痕，锈红战痕沿甲面蔓延，暗紫灰侵蚀纹路沿甲缝与袖口爬上颈侧，双手各持一把崩口重斧，姿态前倾蓄势；战意狂烈但仍守轮廓。主色冷钢、锈骨、锈红，暗紫纹为侵蚀标记。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'adv_windwalker',
    id: 'adv_windwalker',
    name_zh: '风行者',
    category: 'heroes',
    type: 'portrait',
    sourceRel: 'assets/art/heroes/advanced/adv_windwalker.png',
    runtimeRel: 'assets/art/runtime/heroes/advanced/adv_windwalker.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/7bbG4XAtFs',
    purpose: '游猎进阶（余辉/协作）选人/转职/营地肖像',
    prompt: '精致16-bit像素艺术，单人半身立绘，方形构图，纯暗蓝灰背景。风行者Windstrider（由游猎进阶，余辉/协作方向）：瘦削矫捷斥候，苔绿兜帽斗篷改轻薄乘风款式，冷色皮甲，双手各握短刃、背斜反曲弓，箭袋满插羽箭，颈间飘窄围巾；身形轻快，眼神警觉，苔绿与冷灰主调。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'adv_starfall',
    id: 'adv_starfall',
    name_zh: '陨星弓手',
    category: 'heroes',
    type: 'portrait',
    sourceRel: 'assets/art/heroes/advanced/adv_starfall.png',
    runtimeRel: 'assets/art/runtime/heroes/advanced/adv_starfall.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/OEzJ4T56ST',
    purpose: '游猎进阶（余辉/执念）选人/转职/营地肖像',
    prompt: '精致16-bit像素艺术，单人半身立绘，方形构图，深蓝夜空暗背景。陨星弓手Starfall Archer（由游猎进阶，余辉/执念方向）：兜帽弓手，夜蓝斗篷缀星点苔绿内衬，长弓雕旧林羽毛纹样，箭袋中插刻名羽箭，弓弦处一点旧林鸟鸣般的冷星微光；凝视远方，冷蓝灰与苔绿，零星暖橙火星。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'adv_lunar_priest',
    id: 'adv_lunar_priest',
    name_zh: '月轮祭司',
    category: 'heroes',
    type: 'portrait',
    sourceRel: 'assets/art/heroes/advanced/adv_lunar_priest.png',
    runtimeRel: 'assets/art/runtime/heroes/advanced/adv_lunar_priest.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/BX74zkFQfe',
    purpose: '符法师进阶（余辉/慈悲）选人/转职/营地肖像',
    prompt: '精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景带淡月雾。月轮祭司Lunar Priest（由符法师进阶，余辉/慈悲方向）：纤瘦祭司，苍白蓝灰长袍配苔绿与骨白镶边，头戴素月环冠，手持悬月光灯笼的法杖，垂坠残页袋改为草药串；神情柔和安宁，苍白与苔绿主调，灯笼一点暖白月光。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'adv_abyssal_warlock',
    id: 'adv_abyssal_warlock',
    name_zh: '渊触术士',
    category: 'heroes',
    type: 'portrait',
    sourceRel: 'assets/art/heroes/advanced/adv_abyssal_warlock.png',
    runtimeRel: 'assets/art/runtime/heroes/advanced/adv_abyssal_warlock.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/I6xmdM0vpc',
    purpose: '符法师进阶（深渊/风险）选人/转职/营地肖像',
    prompt: '精致16-bit像素艺术，单人半身立绘，方形构图，纯暗背景。渊触术士Abyssal Warlock（由符法师进阶，深渊/风险方向）：纤长术士，深蓝灰长袍布满暗紫灰侵蚀纹路，袖口与指尖影子形状与本体不符，一手持蚀变黑书，另一手渗出暗紫影蚀触须；危险冷静，冷蓝灰压暗，暗紫为主侵蚀标记，胸口一点将熄余辉橙。装备轮廓清晰可映射俯视角。居中单人，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_skeleton_swordsman',
    id: 'enemy_skeleton_swordsman',
    name_zh: '骷髅刀兵',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_skeleton_swordsman.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_skeleton_swordsman.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/Q6CnwVbqe5',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗墓园背景。骷髅刀兵Skeletal Swordsman：老旧骸骨士兵，碎裂旧甲片歪斜挂在肋骨上，褪色破布残片垂落，手中崩口短剑，骨面带湿青苔与锈迹；空洞眼窝一点冷蓝灰微光。主色锈骨、冷蓝灰、苔绿。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_putrid_archer',
    id: 'enemy_putrid_archer',
    name_zh: '腐骨弓手',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_putrid_archer.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_putrid_archer.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/GwM96gF9ht',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗墓园背景。腐骨弓手Putrid Archer：枯瘦骸骨弓手，破兜帽，手持旧木反曲弓，箭袋里箭杆刻着旧名，骨指细长，姿态后移戒备；锈骨、冷蓝灰、苔绿调，眼窝冷灰微光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_bone_shieldguard',
    id: 'enemy_bone_shieldguard',
    name_zh: '骨盾盾卫',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_bone_shieldguard.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_bone_shieldguard.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/AnoviVmxYI',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，湿暗石墙背景。骨盾盾卫Bone Shield Guard：高大骸骨盾卫，正面举一面开裂的旧骨木巨盾，盾面裂痕交错，旧盔凹陷，窄持短刀；骨架粗壮，锈骨与冷钢灰调，盾面一点锈红旧徽记。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_charger_brute',
    id: 'enemy_charger_brute',
    name_zh: '冲锋獠兽',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_charger_brute.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_charger_brute.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/XX34Q4gB5o',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，荒野暗背景。冲锋獠兽Charger Brute：低伏蓄势的笨重兽形怪，厚皮下垂，肩背生短角，颈侧残留断缰绳与旧猎道绳结，四肢粗短有力，正面冲撞姿态；苔绿暗褐与锈骨调，眼神凶野。轮廓低伏宽大，可映射俯视角单位。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_burst_spore_bug',
    id: 'enemy_burst_spore_bug',
    name_zh: '裂爆孢子虫',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_burst_spore_bug.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_burst_spore_bug.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/e0JITzJUBm',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，苔绿暗洞背景。裂爆孢子虫Burst Spore Bug：圆鼓肿胀的甲壳小虫，壳缝鼓出苔绿孢子囊，囊内透出零星余辉橙孢子光点，六条短肢收拢，腹部鼓胀即将爆裂；苔绿、暗褐、一点橙光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_proliferate_slime',
    id: 'enemy_proliferate_slime',
    name_zh: '增殖泥',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_proliferate_slime.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_proliferate_slime.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/5Pu1hlUvZr',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，黑水暗背景。增殖泥Proliferate Slime：无定形半透明胶状泥怪，蠕动滴落，泥体内部浮出半张模糊人脸轮廓，周围溅出小泥滴；暗青蓝与苔绿半透明调，潮湿冷光。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
  {
    key: 'enemy_priest_healer',
    id: 'enemy_priest_healer',
    name_zh: '祷愈祭司',
    category: 'enemies',
    type: 'portrait',
    sourceRel: 'assets/art/enemies/enemy_priest_healer.png',
    runtimeRel: 'assets/art/runtime/enemies/enemy_priest_healer.png',
    cdnUrl: 'https://aka.doubaocdn.com/s/tVLTQx1nVt',
    purpose: '普通怪独立立绘（图鉴/预告/UI头像）',
    prompt: '精致16-bit像素艺术，单个怪物角色立绘，方形构图，旧祭坛暗背景。祷愈祭司Hailing Priest：裹破旧祭袍的瘦小身影，戴裂纹祈祷面具，双手捧一圈苔绿柔光治疗光环，木杖顶端悬环；自身脆弱，袍色苔绿与骨白旧布，光环柔和苔绿。居中单个怪物，无其他人物，不出现文字、字母、水印、emoji。'
  },
];

function readPngDimensions(buf) {
  // PNG IHDR starts at byte 16 (width uint32 BE, height uint32 BE)
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) {
    throw new Error('Not a valid PNG file');
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function fileMeta(absPath) {
  const buf = fs.readFileSync(absPath);
  const { width, height } = readPngDimensions(buf);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  return { width, height, sizeBytes: buf.length, hash };
}

const manifestPath = path.join(ASSETS, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

// Mark archived commander portrait as unused per scope contraction (solo/duo only)
for (const entry of manifest.assets) {
  if (entry.key === 'commander_vicar') {
    entry.status = 'unused';
  }
}

const newKeys = new Set(NEW_ITEMS.map((i) => i.key));
const filtered = manifest.assets.filter((a) => !newKeys.has(a.key));

const newEntries = NEW_ITEMS.map((item) => {
  const runtimeAbs = path.join(ROOT, item.runtimeRel);
  const sourceAbs = path.join(ROOT, item.sourceRel);
  if (!fs.existsSync(sourceAbs)) throw new Error(`Missing source: ${sourceAbs}`);
  if (!fs.existsSync(runtimeAbs)) throw new Error(`Missing runtime: ${runtimeAbs}`);
  const m = fileMeta(runtimeAbs);
  return {
    key: item.key,
    id: item.id,
    category: item.category,
    type: item.type,
    url: item.runtimeRel.replace(/^assets\//, ''),
    width: m.width,
    height: m.height,
    sizeBytes: m.sizeBytes,
    hash: m.hash,
    source: {
      kind: 'ai-generated',
      model: 'seedream_5.0_pro',
      cdnUrl: item.cdnUrl,
      sourceFile: item.sourceRel.replace(/^assets\//, ''),
    },
    license: 'Project-internal generated asset (no third-party license)',
    purpose: item.purpose,
    status: 'final',
  };
});

// Insert new AI portraits right after existing AI portraits (before tiles)
const firstNonAiIdx = filtered.findIndex((a) => a.source?.kind !== 'ai-generated');
const insertIdx = firstNonAiIdx === -1 ? filtered.length : firstNonAiIdx;
filtered.splice(insertIdx, 0, ...newEntries);

const counts = {};
for (const a of filtered) {
  counts[a.category] = (counts[a.category] || 0) + 1;
}

manifest.generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, '+00:00');
manifest.assets = filtered;
manifest.categoryCounts = counts;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

// Append incremental batch to art/generation-log.md if not already recorded
const logPath = path.join(ART, 'generation-log.md');
let logText = fs.readFileSync(logPath, 'utf8');
const marker = '## 增量批次收集（6 转职英雄 + 7 普通怪）';
if (!logText.includes(marker)) {
  const rows = NEW_ITEMS.map(
    (it) => `| \`${it.key}\` | \`${it.id}\` | ${it.category} | \`${it.sourceRel}\` | \`${it.runtimeRel}\` | ${it.cdnUrl} |`
  ).join('\n');
  const details = NEW_ITEMS.map((it) => [
    `### \`${it.id}\` — ${it.name_zh}`,
    '',
    `- 类别：${it.category}；类型：${it.type}；用途：${it.purpose}`,
    `- 源图：\`${it.sourceRel}\`；运行时：\`${it.runtimeRel}\``,
    `- 生成 URL：${it.cdnUrl}`,
    '',
    '```text',
    it.prompt,
    '```',
    '',
  ].join('\n')).join('\n');

  logText = logText.trimEnd() + '\n\n' + [
    marker,
    '',
    '- 说明：此 13 张图由上一阶段 SeedDream 5.0 Pro 会话生成并返回 CDN 链接，现已统一下载落盘并生成 `512x512` 运行时衍生图；余下 7 只普通怪、图标与 Boss 特效待补图。',
    '',
    '| Key | ID | 类别 | 源文件 | 运行时文件 | 生成 URL |',
    '| --- | --- | --- | --- | --- | --- |',
    rows,
    '',
    details,
  ].join('\n');
  fs.writeFileSync(logPath, logText, 'utf8');
}

// Validate all AI entries and manifest runtime URLs
const aiEntries = filtered.filter((a) => a.source?.kind === 'ai-generated');
const missingFiles = [];
const remoteRuntimeUrls = [];
for (const a of filtered) {
  if (/^https?:\/\//i.test(a.url)) remoteRuntimeUrls.push(a.key);
  const abs = path.join(ASSETS, a.url);
  if (!fs.existsSync(abs)) missingFiles.push(a.url);
  if (a.source?.sourceFile) {
    const srcAbs = path.join(ASSETS, a.source.sourceFile);
    if (!fs.existsSync(srcAbs)) missingFiles.push(a.source.sourceFile);
  }
}

const validation = {
  checkedAt: new Date().toISOString(),
  totalManifestEntries: filtered.length,
  aiGeneratedCount: aiEntries.length,
  categoryCounts: counts,
  missingFiles,
  remoteRuntimeUrls,
  remainingGaps: {
    enemyPortraitsMissing: [
      'enemy_summon_weaver',
      'enemy_sniping_wraith',
      'enemy_berserk_wolf',
      'enemy_molten_forgeling',
      'enemy_sting_jelly',
      'enemy_briar_maiden',
      'enemy_shadow_lurker',
    ],
    otherGaps: ['icons (skills/items/buildings/currency)', 'boss vfx sequences'],
  },
  ok: missingFiles.length === 0 && remoteRuntimeUrls.length === 0,
};

fs.writeFileSync(
  path.join(ART, 'collected-validation.json'),
  JSON.stringify(validation, null, 2) + '\n',
  'utf8'
);

console.log(JSON.stringify(validation, null, 2));
