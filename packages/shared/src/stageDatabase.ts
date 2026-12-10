/**
 * 50-Wave Stage Database across 5 Major Acts
 * Author: Specialist 50-Wave Progression Architect (Agent 1)
 *
 * Act 1: Waves 1-10  - The Sunken Crypt & Dungeon
 * Act 2: Waves 11-20 - The Whispering Thorn Forest
 * Act 3: Waves 21-30 - The Molten Caldera & Bone Forge
 * Act 4: Waves 31-40 - The Clockwork Steampunk Bastion
 * Act 5: Waves 41-50 - The Pandemonium Demon Realm
 *
 * Mid-Bosses: Waves 5, 15, 25, 35, 45
 * Act Climax Bosses: Waves 10, 20, 30, 40, 50
 */

export interface BossPhaseDef {
  id: string;
  name: string;
  hpThresholdPercent: number; // e.g. 100, 65, 30
  description: string;
  unlockedAttacks: string[];
}

export interface BossSpec {
  id: string;
  nameZh: string;
  nameEn: string;
  title: string;
  isClimax: boolean;
  hpMul: number;
  atkMul: number;
  phases: BossPhaseDef[];
  signatureMechanic: string;
  telegraphHints: string[];
}

export interface EnvironmentalHazard {
  id: string;
  name: string;
  kind: 'spikes' | 'poison_fog' | 'magma_vent' | 'steam_piston' | 'gear_crusher' | 'void_rift' | 'bramble';
  dps: number;
  effect: string;
}

export interface StageDefinition {
  wave: number;
  act: number;
  actName: string;
  title: string;
  subtitle: string;
  biome: string;
  music: string;
  waveType: 'swarm' | 'elite_ambush' | 'gauntlet' | 'pre_boss' | 'mid_boss' | 'act_climax';
  enemies: string[];
  elite: string | null;
  eliteAffixes?: string[];
  boss: string | null;
  bossSpec?: BossSpec | null;
  hazard?: EnvironmentalHazard | null;
  monsterCount: number;
  concurrentCap: number;
  spawnIntervalSec: number;
  waveClearGold: number;
  tacticalNote: string;
}

export const STAGE_DATABASE: readonly StageDefinition[] = [
  // =========================================================================
  // ACT 1: DUNGEON / SUNKEN CRYPT (WAVES 1 - 10)
  // =========================================================================
  {
    wave: 1,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '沉溺地宫 · THE CRYPT',
    subtitle: '铁门长廊与复苏枯骨，掌握挥剑与基础弹反',
    biome: 'biome_drowned_necropolis',
    music: 'bgm_act_crypt',
    waveType: 'swarm',
    enemies: ['enemy_skeleton_swordsman', 'enemy_skeleton_swordsman', 'enemy_putrid_archer', 'enemy_priest_healer'],
    elite: 'enemy_bone_shieldguard',
    eliteAffixes: ['sturdy'],
    boss: null,
    hazard: null,
    monsterCount: 12,
    concurrentCap: 16,
    spawnIntervalSec: 1.4,
    waveClearGold: 20,
    tacticalNote: '基础手感建立：练习普攻起手连段与基础格挡，击破盾卫正面格挡。'
  },
  {
    wave: 2,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '潮汐泥沼 · THE MIRE',
    subtitle: '剧毒之潮与分裂软泥，小心电光蛰水母与自爆孢子',
    biome: 'biome_tidal_caverns',
    music: 'bgm_act_mire',
    waveType: 'swarm',
    enemies: ['enemy_proliferate_slime', 'enemy_sting_jelly', 'enemy_burst_spore_bug', 'enemy_shadow_lurker', 'enemy_proliferate_slime'],
    elite: 'enemy_charger_brute',
    eliteAffixes: ['swift'],
    boss: null,
    hazard: null,
    monsterCount: 15,
    concurrentCap: 18,
    spawnIntervalSec: 1.35,
    waveClearGold: 25,
    tacticalNote: '水母带电麻痹，自爆虫死前闪烁红光，保持中距离拉扯。'
  },
  {
    wave: 3,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '荆棘荒野 · BRIAR WILDS',
    subtitle: '狂狼奔袭与兽人冲锋，利用冲刺闪避化解包夹',
    biome: 'biome_briar_wilds',
    music: 'bgm_act_briar',
    waveType: 'swarm',
    enemies: ['enemy_berserk_wolf', 'enemy_charger_brute', 'enemy_briar_maiden', 'enemy_putrid_archer', 'enemy_berserk_wolf'],
    elite: 'enemy_bone_shieldguard',
    eliteAffixes: ['ironclad'],
    boss: null,
    hazard: null,
    monsterCount: 18,
    concurrentCap: 20,
    spawnIntervalSec: 1.3,
    waveClearGold: 30,
    tacticalNote: '狂狼移速极快，狼群绕背突袭，利用空间位移防包夹。'
  },
  {
    wave: 4,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '白骨熔炉 · BONE FORGE',
    subtitle: '熔骨巨锤与召影巫术，优先击杀阵法后排',
    biome: 'biome_bone_forge',
    music: 'bgm_act_forge',
    waveType: 'pre_boss',
    enemies: ['enemy_molten_forgeling', 'enemy_cinder_imp', 'enemy_summon_weaver', 'enemy_skeleton_swordsman', 'enemy_molten_forgeling'],
    elite: 'enemy_charger_brute',
    eliteAffixes: ['berserk', 'fire_touched'],
    boss: null,
    hazard: { id: 'hz_crypt_furnace', name: '地宫骨火坑', kind: 'spikes', dps: 8, effect: '接触扣血并击退' },
    monsterCount: 22,
    concurrentCap: 22,
    spawnIntervalSec: 1.25,
    waveClearGold: 35,
    tacticalNote: 'Mid-Boss 前奏：优先切入消灭召唤织女，防止熔炉怪无穷无尽。'
  },
  {
    wave: 5,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '王者法庭 · KING\'S COURT (MID-BOSS)',
    subtitle: '决战骸骨之王！弹反枪阵穿刺，击碎王者之冕',
    biome: 'biome_spire_ruins',
    music: 'bgm_act_crown',
    waveType: 'mid_boss',
    enemies: ['enemy_skeleton_swordsman', 'enemy_bone_shieldguard', 'enemy_putrid_archer', 'enemy_priest_healer'],
    elite: null,
    boss: 'boss_king_of_bones',
    bossSpec: {
      id: 'boss_king_of_bones',
      nameZh: '骸骨之王',
      nameEn: 'King of Bones',
      title: '沉沦王庭长眠之主',
      isClimax: false,
      hpMul: 1.0,
      atkMul: 1.0,
      signatureMechanic: '骨刺冲锋与王冠震地裂斩，召集亲卫枪兵冲阵',
      telegraphHints: ['剑刃举过头顶1.2秒后纵劈，可招架', '红光蓄力冲刺，须横向翻滚闪避'],
      phases: [
        { id: 'P1', name: '王庭审判', hpThresholdPercent: 100, description: '单手重剑三连横扫 + 召唤骸骨卫兵', unlockedAttacks: ['slash_combo', 'summon_guards'] },
        { id: 'P2', name: '王权碎裂', hpThresholdPercent: 50, description: '攻速提升30%，释放全场骨刺地裂冲击波', unlockedAttacks: ['ground_rupture', 'whirlwind'] }
      ]
    },
    monsterCount: 16,
    concurrentCap: 20,
    spawnIntervalSec: 1.6,
    waveClearGold: 60,
    tacticalNote: 'Act 1 Mid-Boss：保持距离观察骨皇出刀前摇，招架二段普攻制造大硬直。'
  },
  {
    wave: 6,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '堕落裂谷 · FALLEN CHASM',
    subtitle: '暗夜妖精降临，毒雾暴雨与荆棘缠绕',
    biome: 'biome_briar_wilds',
    music: 'bgm_act_chasm',
    waveType: 'elite_ambush',
    enemies: ['enemy_burst_spore_bug', 'enemy_briar_maiden', 'enemy_frost_zombie', 'enemy_shadow_lurker'],
    elite: 'enemy_briar_maiden',
    eliteAffixes: ['swift', 'toxic'],
    boss: null,
    hazard: { id: 'hz_briar_thorn', name: '暗夜荆棘', kind: 'bramble', dps: 6, effect: '移速下降40%' },
    monsterCount: 24,
    concurrentCap: 24,
    spawnIntervalSec: 1.2,
    waveClearGold: 45,
    tacticalNote: '毒雾与荆棘密布，潜影伏击者移速极高，随时留翻滚体力。'
  },
  {
    wave: 7,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '沉没尖塔 · SUNKEN SPIRE',
    subtitle: '远古深渊巨像觉醒，撼地裂隙与岩崩重压',
    biome: 'biome_bone_forge',
    music: 'bgm_act_spire',
    waveType: 'gauntlet',
    enemies: ['enemy_molten_forgeling', 'enemy_cinder_imp', 'enemy_charger_brute', 'enemy_bone_shieldguard'],
    elite: 'enemy_charger_brute',
    eliteAffixes: ['ironclad', 'crusher'],
    boss: null,
    hazard: null,
    monsterCount: 26,
    concurrentCap: 25,
    spawnIntervalSec: 1.15,
    waveClearGold: 50,
    tacticalNote: '重装蛮族与盾卫前排推进，注意后排小鬼投掷炽热火油瓶。'
  },
  {
    wave: 8,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '回响圣殿 · ECHO SANCTUM',
    subtitle: '母虫虚实幻影与致命幽灵狙击',
    biome: 'biome_echo_corridor',
    music: 'bgm_act_sanctum',
    waveType: 'gauntlet',
    enemies: ['enemy_shadow_lurker', 'enemy_void_crawler', 'enemy_sniping_wraith', 'enemy_summon_weaver'],
    elite: 'enemy_sniping_wraith',
    eliteAffixes: ['assassin', 'spectral'],
    boss: null,
    hazard: null,
    monsterCount: 28,
    concurrentCap: 26,
    spawnIntervalSec: 1.1,
    waveClearGold: 55,
    tacticalNote: '幽灵狙击手拥有超视距穿透红线，听到蓄力尖啸声立刻翻滚无敌帧避弹。'
  },
  {
    wave: 9,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '烈焰熔核 · CINDER CORE',
    subtitle: '沸腾硫磺与余烬领主，炽热风暴席卷全场',
    biome: 'biome_bone_forge',
    music: 'bgm_act_cinder',
    waveType: 'pre_boss',
    enemies: ['enemy_cinder_imp', 'enemy_molten_forgeling', 'enemy_charger_brute', 'enemy_sniping_wraith'],
    elite: 'enemy_charger_brute',
    eliteAffixes: ['molten', 'berserk'],
    boss: null,
    hazard: { id: 'hz_lava_vents', name: '喷涌熔坑', kind: 'magma_vent', dps: 15, effect: '点燃并持续受到火伤' },
    monsterCount: 30,
    concurrentCap: 28,
    spawnIntervalSec: 1.05,
    waveClearGold: 60,
    tacticalNote: '高潮决战前奏：战场空间极小且伴有间歇喷发熔坑，考验走位基本功。'
  },
  {
    wave: 10,
    act: 1,
    actName: 'Act 1: The Sunken Crypt',
    title: '沉渊王座 · DEEP THRONE (ACT 1 CLIMAX)',
    subtitle: '终末骨皇审判，夺取深渊最终的黎明',
    biome: 'biome_spire_ruins',
    music: 'bgm_act_throne',
    waveType: 'act_climax',
    enemies: ['enemy_skeleton_swordsman', 'enemy_bone_shieldguard', 'enemy_gargoyle', 'enemy_void_crawler'],
    elite: null,
    boss: 'boss_bone_emperor',
    bossSpec: {
      id: 'boss_bone_emperor',
      nameZh: '终末骨皇·莫罗斯',
      nameEn: 'Moros, Sovereign of Shattered Bones',
      title: '沉渊第一幕高潮大领主',
      isClimax: true,
      hpMul: 2.2,
      atkMul: 1.45,
      signatureMechanic: '三阶段：魂铸巨剑挥斩 -> 骨牢召引 -> 终焉虚空风暴',
      telegraphHints: ['举剑高亮金光提示全屏挥砍，需靠近内圈盲区', '地面浮现骨圈陷阱前有1.5秒阴影预警'],
      phases: [
        { id: 'P1', name: '千骨之御', hpThresholdPercent: 100, description: '身披幽魂白骨护甲，正面承受伤害减少60%', unlockedAttacks: ['soul_cleave', 'bone_shield'] },
        { id: 'P2', name: '亡者天灾', hpThresholdPercent: 65, description: '护甲炸裂，召唤四方骨牢与回旋死灵飞刃', unlockedAttacks: ['bone_cage', 'spectral_blades'] },
        { id: 'P3', name: '深渊狂涌', hpThresholdPercent: 30, description: '进入狂暴阶段，连续四段地裂冲斩并吸附全场残骸', unlockedAttacks: ['abyssal_vortex', 'quad_slashes'] }
      ]
    },
    monsterCount: 22,
    concurrentCap: 24,
    spawnIntervalSec: 1.5,
    waveClearGold: 120,
    tacticalNote: '【第一幕高潮】击碎背部核心弱点可破除骨皇护甲。进入P3后优先全力爆发破盾击杀！'
  },

  // =========================================================================
  // ACT 2: FOREST / WHISPERING THORN FOREST (WAVES 11 - 20)
  // =========================================================================
  {
    wave: 11,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '迷雾林径 · MISTY THICKET',
    subtitle: '踏入暗影黑森林，狂乱荆棘与隐匿毒蜂的初探',
    biome: 'biome_briar_wilds',
    music: 'bgm_forest_ambient',
    waveType: 'swarm',
    enemies: ['enemy_thorn_stalker', 'enemy_toxic_hornet', 'enemy_briar_maiden', 'enemy_berserk_wolf'],
    elite: 'enemy_thorn_stalker',
    eliteAffixes: ['swift', 'toxic'],
    boss: null,
    hazard: { id: 'hz_creeping_vines', name: '缠行荆棘藤', kind: 'bramble', dps: 5, effect: '踏入减速50%' },
    monsterCount: 28,
    concurrentCap: 26,
    spawnIntervalSec: 1.1,
    waveClearGold: 65,
    tacticalNote: '第二幕机制开启：毒蜂附带持续掉血毒素，荆棘藤曼阻碍快速走位。'
  },
  {
    wave: 12,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '菌丝暗窟 · FUNGAL HOLLOW',
    subtitle: '荧光毒菇与自爆分裂孢子，谨防毒瘴封路',
    biome: 'biome_fungal_hollow',
    music: 'bgm_forest_fungal',
    waveType: 'swarm',
    enemies: ['enemy_burst_spore_bug', 'enemy_proliferate_slime', 'enemy_toxic_hornet', 'enemy_fungal_shaman'],
    elite: 'enemy_fungal_shaman',
    eliteAffixes: ['rejuvenating', 'toxic'],
    boss: null,
    hazard: { id: 'hz_poison_cloud', name: '沼泽毒瘴', kind: 'poison_fog', dps: 10, effect: '致盲并降低护甲' },
    monsterCount: 32,
    concurrentCap: 28,
    spawnIntervalSec: 1.05,
    waveClearGold: 70,
    tacticalNote: '真菌萨满会持续治疗周边怪物，必须第一时间刺杀萨满后排。'
  },
  {
    wave: 13,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '腐木残根 · TWISTED ROOTS',
    subtitle: '远古树精践踏与缠绕之藤，高抗性步步进逼',
    biome: 'biome_briar_wilds',
    music: 'bgm_forest_roots',
    waveType: 'elite_ambush',
    enemies: ['enemy_ancient_treant', 'enemy_thorn_stalker', 'enemy_putrid_archer', 'enemy_briar_maiden'],
    elite: 'enemy_ancient_treant',
    eliteAffixes: ['ironclad', 'sturdy'],
    boss: null,
    hazard: null,
    monsterCount: 34,
    concurrentCap: 30,
    spawnIntervalSec: 1.0,
    waveClearGold: 75,
    tacticalNote: '远古树精皮糙肉厚，正面减伤高达50%，用机动绕背或范围法术打击。'
  },
  {
    wave: 14,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '暗夜树冠 · CANOPY ASSAULT',
    subtitle: '树梢飞羽狙击手与暴走蛮熊夹击，防空与拉扯',
    biome: 'biome_whispering_thicket',
    music: 'bgm_forest_ambush',
    waveType: 'pre_boss',
    enemies: ['enemy_canopy_archer', 'enemy_dire_bear', 'enemy_toxic_hornet', 'enemy_fungal_shaman'],
    elite: 'enemy_dire_bear',
    eliteAffixes: ['berserk', 'vampiric'],
    boss: null,
    hazard: null,
    monsterCount: 36,
    concurrentCap: 32,
    spawnIntervalSec: 0.95,
    waveClearGold: 80,
    tacticalNote: '暴走巨熊具备嗜血扑击，被打中会陷入短暂昏迷；留好保命翻滚。'
  },
  {
    wave: 15,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '母兽荆巢 · BRIAR LAIR (MID-BOSS)',
    subtitle: '荆棘母兽席尔瓦破土！全屏暴射尖刺羽毛与酸蚀黏液',
    biome: 'biome_whispering_thicket',
    music: 'bgm_forest_midboss',
    waveType: 'mid_boss',
    enemies: ['enemy_thorn_stalker', 'enemy_toxic_hornet', 'enemy_berserk_wolf'],
    elite: null,
    boss: 'boss_briar_matriarch',
    bossSpec: {
      id: 'boss_briar_matriarch',
      nameZh: '荆棘母兽·席尔瓦',
      nameEn: 'Sylva, Thorn Matriarch',
      title: '狂乱森林阿尔法血兽',
      isClimax: false,
      hpMul: 2.8,
      atkMul: 1.6,
      signatureMechanic: '墙面弹射反冲撞、暴雨棘刺齐射与酸蚀毒池',
      telegraphHints: ['屈身四足蓄力并在墙壁反射路线显示虚线轨迹', '仰天长啸释放荆棘雨前有落点绿圈'],
      phases: [
        { id: 'P1', name: '恶兽猛扑', hpThresholdPercent: 100, description: '弹墙冲刺撞击 + 扇形荆棘飞刺', unlockedAttacks: ['rebound_pounce', 'quill_spray'] },
        { id: 'P2', name: '酸蚀狂暴', hpThresholdPercent: 45, description: '全身化为腐蚀毒刺状态，地面留下高伤酸蚀血迹', unlockedAttacks: ['corrosive_frenzy', 'acid_puddle'] }
      ]
    },
    monsterCount: 24,
    concurrentCap: 28,
    spawnIntervalSec: 1.4,
    waveClearGold: 110,
    tacticalNote: 'Act 2 Mid-Boss：撞墙硬直是最佳输出窗口，毒池边缘切勿停留超过1秒。'
  },
  {
    wave: 16,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '妖精祭台 · FAIRY SANCTUM',
    subtitle: '妖灵魅惑之风吹袭，减益诅咒与幻影突袭',
    biome: 'biome_whispering_thicket',
    music: 'bgm_forest_fairy',
    waveType: 'swarm',
    enemies: ['enemy_shadow_fairy', 'enemy_briar_maiden', 'enemy_ancient_treant', 'enemy_thorn_stalker'],
    elite: 'enemy_shadow_fairy',
    eliteAffixes: ['illusionist', 'swift'],
    boss: null,
    hazard: { id: 'hz_enchant_spores', name: '魅惑花粉', kind: 'poison_fog', dps: 8, effect: '方向操控颠倒3秒' },
    monsterCount: 38,
    concurrentCap: 34,
    spawnIntervalSec: 0.9,
    waveClearGold: 85,
    tacticalNote: '魅惑花粉会导致角色操控方向临时反转，踩中后切勿慌乱，反向推杆。'
  },
  {
    wave: 17,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '腐木狼穴 · PACK HUNT',
    subtitle: '暗影头狼呼啸召集群狼，双倍狂暴移速围猎',
    biome: 'biome_briar_wilds',
    music: 'bgm_forest_hunt',
    waveType: 'swarm',
    enemies: ['enemy_berserk_wolf', 'enemy_thorn_stalker', 'enemy_toxic_hornet', 'enemy_dire_bear'],
    elite: 'enemy_berserk_wolf',
    eliteAffixes: ['pack_leader', 'frenzy'],
    boss: null,
    hazard: null,
    monsterCount: 42,
    concurrentCap: 36,
    spawnIntervalSec: 0.85,
    waveClearGold: 90,
    tacticalNote: '头狼死亡前，所有小狼移动速度提升30%，集中火力快速斩首头狼。'
  },
  {
    wave: 18,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '百草禁地 · BRAMBLE GAUNTLET',
    subtitle: '重重棘刺铁网封锁，自爆虫与树精夹道截杀',
    biome: 'biome_fungal_hollow',
    music: 'bgm_forest_gauntlet',
    waveType: 'gauntlet',
    enemies: ['enemy_ancient_treant', 'enemy_burst_spore_bug', 'enemy_canopy_archer', 'enemy_fungal_shaman'],
    elite: 'enemy_ancient_treant',
    eliteAffixes: ['ironclad', 'shield_aura'],
    boss: null,
    hazard: { id: 'hz_bramble_wall', name: '铁刺古荆', kind: 'bramble', dps: 12, effect: '禁锢并造成持续割裂' },
    monsterCount: 44,
    concurrentCap: 36,
    spawnIntervalSec: 0.8,
    waveClearGold: 95,
    tacticalNote: '场地被荆棘分割成狭窄甬道，极考验穿透类武器与范围控制技能。'
  },
  {
    wave: 19,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '暮光前哨 · TWILIGHT VEIL',
    subtitle: '妖仙女王近卫军结阵，幻影分身与剧毒之雨倾盆',
    biome: 'biome_whispering_thicket',
    music: 'bgm_forest_preboss',
    waveType: 'pre_boss',
    enemies: ['enemy_shadow_fairy', 'enemy_canopy_archer', 'enemy_dire_bear', 'enemy_thorn_stalker'],
    elite: 'enemy_shadow_fairy',
    eliteAffixes: ['illusionist', 'crusher', 'swift'],
    boss: null,
    hazard: null,
    monsterCount: 46,
    concurrentCap: 38,
    spawnIntervalSec: 0.75,
    waveClearGold: 100,
    tacticalNote: '第二幕大Boss前夕：高强度混搭怪群，保留药水与核心大招充能。'
  },
  {
    wave: 20,
    act: 2,
    actName: 'Act 2: Whispering Thorn Forest',
    title: '暮光穹顶 · TWILIGHT CANOPY (ACT 2 CLIMAX)',
    subtitle: '妖仙女王缇塔妮娅降临！幻花迷阵与致命绽放决战',
    biome: 'biome_whispering_thicket',
    music: 'bgm_act_climax_titania',
    waveType: 'act_climax',
    enemies: ['enemy_shadow_fairy', 'enemy_briar_maiden', 'enemy_toxic_hornet'],
    elite: null,
    boss: 'boss_dark_fairy',
    bossSpec: {
      id: 'boss_dark_fairy',
      nameZh: '暮光妖仙女王·缇塔妮娅',
      nameEn: 'Titania, Queen of the Twilight Canopy',
      title: '迷雾森林高潮女皇',
      isClimax: true,
      hpMul: 3.8,
      atkMul: 1.85,
      signatureMechanic: '真假花魂分身、漫天毒花弹幕、全场绝杀“枯萎绽放”蓄力',
      telegraphHints: ['真身胸前佩戴发光深渊之泪符文', '全屏绽放蓄力时中央出现12秒破坏血条'],
      phases: [
        { id: 'P1', name: '花语幻舞', hpThresholdPercent: 100, description: '瞬移飘忽，释放多段追踪藤蔓弹与风刃', unlockedAttacks: ['vine_shot', 'petal_barrage'] },
        { id: 'P2', name: '千面妖影', hpThresholdPercent: 60, description: '分裂为3个镜像，分身同时释放强力荆棘狂风', unlockedAttacks: ['mirror_trio', 'briar_cyclone'] },
        { id: 'P3', name: '终焉枯萎', hpThresholdPercent: 25, description: '全场环境变为毒雾地狱，开启15秒灭团蓄力，需集火打断', unlockedAttacks: ['wither_bloom_apocalypse'] }
      ]
    },
    monsterCount: 26,
    concurrentCap: 30,
    spawnIntervalSec: 1.35,
    waveClearGold: 180,
    tacticalNote: '【第二幕高潮】辨别真身是核心技巧。P3阶段全团必须不惜一切代价灌伤害破除花蕊！'
  },

  // =========================================================================
  // ACT 3: VOLCANO / MOLTEN CALDERA & BONE FORGE (WAVES 21 - 30)
  // =========================================================================
  {
    wave: 21,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '火口边缘 · CALDERA RIM',
    subtitle: '熔岩激荡与灼热蒸汽，余烬小鬼与熔火铁匠的迎头痛击',
    biome: 'biome_bone_forge',
    music: 'bgm_volcano_ambient',
    waveType: 'swarm',
    enemies: ['enemy_cinder_imp', 'enemy_molten_forgeling', 'enemy_fire_hound', 'enemy_magma_thrower'],
    elite: 'enemy_fire_hound',
    eliteAffixes: ['molten', 'swift'],
    boss: null,
    hazard: { id: 'hz_lava_pool', name: '沸腾熔岩池', kind: 'magma_vent', dps: 18, effect: '灼烧掉血并减防' },
    monsterCount: 40,
    concurrentCap: 34,
    spawnIntervalSec: 0.9,
    waveClearGold: 105,
    tacticalNote: '第三幕火山机制：火伤附带不可驱散的点燃，熔岩池千万不可踏入。'
  },
  {
    wave: 22,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '赤红炉渣 · RIVER OF SLAG',
    subtitle: '黑曜石魔像铁拳冲撞，熔岩投掷手远距离覆盖轰炸',
    biome: 'biome_bone_forge',
    music: 'bgm_volcano_slag',
    waveType: 'swarm',
    enemies: ['enemy_obsidian_golem', 'enemy_magma_thrower', 'enemy_cinder_imp', 'enemy_molten_forgeling'],
    elite: 'enemy_obsidian_golem',
    eliteAffixes: ['ironclad', 'crusher'],
    boss: null,
    hazard: null,
    monsterCount: 42,
    concurrentCap: 36,
    spawnIntervalSec: 0.85,
    waveClearGold: 110,
    tacticalNote: '黑曜石魔像受火伤会反向狂暴，优先将其引至空旷平地击破。'
  },
  {
    wave: 23,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '万锻工坊 · THE CRUCIBLE',
    subtitle: '炽热重锤与骨甲熔铸，精英重甲卫队层层包围',
    biome: 'biome_bone_forge',
    music: 'bgm_volcano_forge',
    waveType: 'elite_ambush',
    enemies: ['enemy_bone_shieldguard', 'enemy_molten_forgeling', 'enemy_forge_master_guard', 'enemy_fire_hound'],
    elite: 'enemy_forge_master_guard',
    eliteAffixes: ['ironclad', 'berserk'],
    boss: null,
    hazard: { id: 'hz_anvil_crush', name: '悬空落锤', kind: 'spikes', dps: 25, effect: '巨锤砸下瞬间大范围眩晕' },
    monsterCount: 45,
    concurrentCap: 36,
    spawnIntervalSec: 0.8,
    waveClearGold: 115,
    tacticalNote: '场地定期有巨型锻锤砸落，既能秒杀玩家，也可利用走位诱杀重甲敌兵。'
  },
  {
    wave: 24,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '热浪狂涌 · MAGMA SURGE',
    subtitle: '熔火爆裂蜂拥而至，自爆火灵与喷火猎犬的疯狂冲阵',
    biome: 'biome_cinder_core',
    music: 'bgm_volcano_surge',
    waveType: 'pre_boss',
    enemies: ['enemy_suicide_fireling', 'enemy_fire_hound', 'enemy_cinder_imp', 'enemy_magma_thrower'],
    elite: 'enemy_fire_hound',
    eliteAffixes: ['volatile', 'swift'],
    boss: null,
    hazard: null,
    monsterCount: 48,
    concurrentCap: 38,
    spawnIntervalSec: 0.75,
    waveClearGold: 120,
    tacticalNote: '大量自爆小火灵（死后留下一片火海），拉扯走位，利用击退技能连锁引爆。'
  },
  {
    wave: 25,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '熔核深渊 · CORE BEHEMOTH (MID-BOSS)',
    subtitle: '熔岩巨像伊格尼斯踏火而出！撼地重击撕裂地表裂隙',
    biome: 'biome_cinder_core',
    music: 'bgm_volcano_midboss',
    waveType: 'mid_boss',
    enemies: ['enemy_cinder_imp', 'enemy_molten_forgeling', 'enemy_fire_hound'],
    elite: null,
    boss: 'boss_abyssal_colossus',
    bossSpec: {
      id: 'boss_abyssal_colossus',
      nameZh: '远古深渊巨像·伊格尼斯',
      nameEn: 'Ignis, Abyssal Colossus',
      title: '火山裂谷狂怒泰坦',
      isClimax: false,
      hpMul: 5.2,
      atkMul: 2.1,
      signatureMechanic: '卷曲为熔岩滚石碾压、双拳重击激发扩散地火波、召出烈焰火灵',
      telegraphHints: ['双拳举天蓄力2秒，全屏红圈扩散需二段跳或无敌帧规避', '身躯蜷缩起火前摇代表滚石冲撞'],
      phases: [
        { id: 'P1', name: '重岩撼地', hpThresholdPercent: 100, description: '缓慢而致命的重锤猛击，伴随熔岩滚石碾压', unlockedAttacks: ['colossus_slam', 'magma_roll'] },
        { id: 'P2', name: '地脉喷涌', hpThresholdPercent: 50, description: '全身化为炽热黑曜岩，地面裂缝全面喷火，抗性大增', unlockedAttacks: ['fissure_eruption', 'meteor_shower'] }
      ]
    },
    monsterCount: 26,
    concurrentCap: 30,
    spawnIntervalSec: 1.3,
    waveClearGold: 160,
    tacticalNote: 'Act 3 Mid-Boss：滚石冲撞撞墙会产生3秒大虚弱状态，抓住机会强力输出！'
  },
  {
    wave: 26,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '黑曜石长廊 · OBSIDIAN RAMPART',
    subtitle: '黑曜铁卫重盾列阵，熔岩投火机群立体火力压制',
    biome: 'biome_bone_forge',
    music: 'bgm_volcano_rampart',
    waveType: 'gauntlet',
    enemies: ['enemy_obsidian_golem', 'enemy_bone_shieldguard', 'enemy_magma_thrower', 'enemy_sniping_wraith'],
    elite: 'enemy_obsidian_golem',
    eliteAffixes: ['ironclad', 'shield_aura'],
    boss: null,
    hazard: null,
    monsterCount: 50,
    concurrentCap: 38,
    spawnIntervalSec: 0.75,
    waveClearGold: 125,
    tacticalNote: '盾卫与魔像形成前线防线，背后幽灵狙击手与投石机联合打击，务必侧翼突破。'
  },
  {
    wave: 27,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '焦土炼狱 · SCORCHED GROUND',
    subtitle: '双生烈焰战狂高速冲锋，所过之处留下一道烈焰之径',
    biome: 'biome_cinder_core',
    music: 'bgm_volcano_scorched',
    waveType: 'swarm',
    enemies: ['enemy_flame_berserker', 'enemy_fire_hound', 'enemy_suicide_fireling', 'enemy_cinder_imp'],
    elite: 'enemy_flame_berserker',
    eliteAffixes: ['frenzy', 'molten', 'swift'],
    boss: null,
    hazard: { id: 'hz_burning_trails', name: '烈焰余烬径', kind: 'magma_vent', dps: 16, effect: '点燃加速掉血' },
    monsterCount: 52,
    concurrentCap: 40,
    spawnIntervalSec: 0.7,
    waveClearGold: 130,
    tacticalNote: '战狂血量越低移速和攻速越高，不能雨露均沾，必须单体集火快速秒杀。'
  },
  {
    wave: 28,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '燃魂死斗 · FURNACE CLASH',
    subtitle: '熔炉祭司引导烈焰狂澜，群体霸体与生命汲取',
    biome: 'biome_bone_forge',
    music: 'bgm_volcano_clash',
    waveType: 'elite_ambush',
    enemies: ['enemy_cinder_priest', 'enemy_flame_berserker', 'enemy_obsidian_golem', 'enemy_molten_forgeling'],
    elite: 'enemy_cinder_priest',
    eliteAffixes: ['rejuvenating', 'nullifier'],
    boss: null,
    hazard: null,
    monsterCount: 54,
    concurrentCap: 40,
    spawnIntervalSec: 0.7,
    waveClearGold: 135,
    tacticalNote: '熔炉祭司会赋予周围友军免控与吸血Buff，控场技能先手打断其引导吟唱。'
  },
  {
    wave: 29,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '余烬前哨 · ASHEN VANGUARD',
    subtitle: '余烬领主大军全军压境，火海沸腾，迎击炽热决战',
    biome: 'biome_cinder_core',
    music: 'bgm_volcano_preboss',
    waveType: 'pre_boss',
    enemies: ['enemy_flame_berserker', 'enemy_obsidian_golem', 'enemy_magma_thrower', 'enemy_cinder_imp'],
    elite: 'enemy_obsidian_golem',
    eliteAffixes: ['ironclad', 'crusher', 'molten'],
    boss: null,
    hazard: { id: 'hz_volcano_eruption', name: '火雨陨石', kind: 'magma_vent', dps: 22, effect: '大范围炸裂并击飞' },
    monsterCount: 56,
    concurrentCap: 42,
    spawnIntervalSec: 0.65,
    waveClearGold: 140,
    tacticalNote: '第三幕关底决战前最后考验：天降火雨，怪物密度极大，考验终极群怪清理力。'
  },
  {
    wave: 30,
    act: 3,
    actName: 'Act 3: Molten Caldera',
    title: '烈焰王座 · CINDER THRONE (ACT 3 CLIMAX)',
    subtitle: '余烬领主·伏尔甘现世！熔火风暴吞噬世界',
    biome: 'biome_cinder_core',
    music: 'bgm_act_climax_cinder',
    waveType: 'act_climax',
    enemies: ['enemy_cinder_imp', 'enemy_molten_forgeling', 'enemy_flame_berserker'],
    elite: null,
    boss: 'boss_cinder_overlord',
    bossSpec: {
      id: 'boss_cinder_overlord',
      nameZh: '熔核炽主·余烬领主伏尔甘',
      nameEn: 'Vulcanus, the Cinder Overlord',
      title: '熔岩火山高潮领主',
      isClimax: true,
      hpMul: 6.8,
      atkMul: 2.35,
      signatureMechanic: '地表沉陷熔岩海、全场四座安全基石站台、超新星烈焰爆轰',
      telegraphHints: ['举起烈火铸锤敲击铁砧三次，地表随之沉没入岩浆', '聚能超新星时出现四角火晶护盾，需10秒内击破'],
      phases: [
        { id: 'P1', name: '炽火锻造', hpThresholdPercent: 100, description: '战锤重击、喷射锥形硫磺火舌、召唤烈火战犬', unlockedAttacks: ['forge_hammer_smash', 'sulfur_flamethrower'] },
        { id: 'P2', name: '熔岩海啸', hpThresholdPercent: 65, description: '整个平底沉没为熔岩海，仅剩4座浮石；召唤炎柱冲天', unlockedAttacks: ['lava_submerge', 'fire_pillar_cascade'] },
        { id: 'P3', name: '超新星过载', hpThresholdPercent: 30, description: '周身散发恒定灼烧光环，释放全屏旋转熔火射线与流星暴雨', unlockedAttacks: ['supernova_rotary_beam', 'cataclysm_meteor'] }
      ]
    },
    monsterCount: 28,
    concurrentCap: 32,
    spawnIntervalSec: 1.3,
    waveClearGold: 240,
    tacticalNote: '【第三幕高潮】P2阶段跳跃踏上浮空黑曜基台规避岩浆！P3超新星阶段必须绕背贴身强打！'
  },

  // =========================================================================
  // ACT 4: STEAMPUNK / CLOCKWORK BASTION & FOUNDRY (WAVES 31 - 40)
  // =========================================================================
  {
    wave: 31,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '蒸汽闸口 · STEAM GATE',
    subtitle: '机械轰鸣与黄铜齿轮，发条步兵与高压斥候无人机列阵',
    biome: 'biome_steampunk_foundry',
    music: 'bgm_steampunk_ambient',
    waveType: 'swarm',
    enemies: ['enemy_clockwork_infantry', 'enemy_steam_drone', 'enemy_gear_slasher', 'enemy_rail_rifleman'],
    elite: 'enemy_clockwork_infantry',
    eliteAffixes: ['overclocked', 'sturdy'],
    boss: null,
    hazard: { id: 'hz_steam_vent', name: '高压蒸汽喷口', kind: 'steam_piston', dps: 20, effect: '剧烈击退并致盲2秒' },
    monsterCount: 48,
    concurrentCap: 38,
    spawnIntervalSec: 0.8,
    waveClearGold: 145,
    tacticalNote: '第四幕机制启动：机械怪免疫流血与毒素！蒸汽喷口周期性喷出强风阻滞移动。'
  },
  {
    wave: 32,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '流水生产线 · ASSEMBLY LINE',
    subtitle: '传送履带加速推进，电磁轨道狙击工兵精准穿刺',
    biome: 'biome_steampunk_foundry',
    music: 'bgm_steampunk_conveyor',
    waveType: 'swarm',
    enemies: ['enemy_rail_rifleman', 'enemy_gear_slasher', 'enemy_steam_drone', 'enemy_boiler_bruiser'],
    elite: 'enemy_rail_rifleman',
    eliteAffixes: ['assassin', 'piercing'],
    boss: null,
    hazard: { id: 'hz_conveyor_belt', name: '工业传输带', kind: 'gear_crusher', dps: 0, effect: '强制沿指定方向高速位移' },
    monsterCount: 50,
    concurrentCap: 40,
    spawnIntervalSec: 0.75,
    waveClearGold: 150,
    tacticalNote: '地面履带会改变走位速度，利用履带顺流迅速切入狙击手盲区。'
  },
  {
    wave: 33,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '活塞连廊 · PISTON ALLEY',
    subtitle: '巨大汽缸疯狂砸压，维修自动机抢修前线重装机甲',
    biome: 'biome_steampunk_foundry',
    music: 'bgm_steampunk_pistons',
    waveType: 'elite_ambush',
    enemies: ['enemy_boiler_bruiser', 'enemy_repair_automaton', 'enemy_clockwork_infantry', 'enemy_steam_drone'],
    elite: 'enemy_boiler_bruiser',
    eliteAffixes: ['ironclad', 'crusher', 'overclocked'],
    boss: null,
    hazard: { id: 'hz_crushing_piston', name: '重型汽缸压机', kind: 'steam_piston', dps: 35, effect: '被压中直接损失50%当前生命' },
    monsterCount: 52,
    concurrentCap: 40,
    spawnIntervalSec: 0.72,
    waveClearGold: 155,
    tacticalNote: '维修无人机具备超高修理频率，必须控住并先行击破，否则重装机甲不可消灭。'
  },
  {
    wave: 34,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '发电机核心 · DYNAMO CHAMBER',
    subtitle: '特斯拉线圈电弧跳跃，连锁感电与高速锯刃飞轮',
    biome: 'biome_clockwork_citadel',
    music: 'bgm_steampunk_dynamo',
    waveType: 'pre_boss',
    enemies: ['enemy_tesla_shocktrooper', 'enemy_gear_slasher', 'enemy_steam_drone', 'enemy_repair_automaton'],
    elite: 'enemy_tesla_shocktrooper',
    eliteAffixes: ['electrified', 'swift'],
    boss: null,
    hazard: { id: 'hz_tesla_discharge', name: '特斯拉高压电弧', kind: 'steam_piston', dps: 25, effect: '麻痹并打断动作' },
    monsterCount: 55,
    concurrentCap: 42,
    spawnIntervalSec: 0.68,
    waveClearGold: 160,
    tacticalNote: '电弧会在玩家与队友/召唤物间弹跳，保持松散队形，不可扎堆站位。'
  },
  {
    wave: 35,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '发条竞技场 · CENTURION ARENA (MID-BOSS)',
    subtitle: '四足发条百夫长出闸！加特林机炮弹幕与蒸汽火箭践踏',
    biome: 'biome_clockwork_citadel',
    music: 'bgm_steampunk_midboss',
    waveType: 'mid_boss',
    enemies: ['enemy_steam_drone', 'enemy_gear_slasher', 'enemy_rail_rifleman'],
    elite: null,
    boss: 'boss_clockwork_centurion',
    bossSpec: {
      id: 'boss_clockwork_centurion',
      nameZh: '发条百夫长·IV型原型机',
      nameEn: 'Clockwork Centurion MK-IV',
      title: '蒸汽堡垒重装攻城泰坦',
      isClimax: false,
      hpMul: 9.5,
      atkMul: 2.8,
      signatureMechanic: '双联旋转加特林扫射、高压蒸汽充能突刺、反弹力场护盾',
      telegraphHints: ['机枪枪管发热泛红1.5秒后开始顺时针旋转扫射', '展开黄铜偏转力场时正面反弹远程投射物'],
      phases: [
        { id: 'P1', name: '火力压制', hpThresholdPercent: 100, description: '双联加特林扇形弹幕压制，发射高爆黄铜迫击炮', unlockedAttacks: ['gatling_suppression', 'brass_mortar'] },
        { id: 'P2', name: '超频过载', hpThresholdPercent: 45, description: '开启过载模式，移速提升40%，释放高压气阀全屏冲击波', unlockedAttacks: ['overclock_rampage', 'steam_concussion'] }
      ]
    },
    monsterCount: 30,
    concurrentCap: 34,
    spawnIntervalSec: 1.25,
    waveClearGold: 220,
    tacticalNote: 'Act 4 Mid-Boss：百夫长开启偏转护盾时切忌正面远程攻击，翻滚至其尾部散热格栅攻击。'
  },
  {
    wave: 36,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '齿轮迷宫 · GEARWORKS LABYRINTH',
    subtitle: '咬合巨轮轰鸣转动，自隐形光学刺客与黄铜重迫击炮',
    biome: 'biome_steampunk_foundry',
    music: 'bgm_steampunk_gears',
    waveType: 'swarm',
    enemies: ['enemy_stealth_clockwork_assassin', 'enemy_rail_rifleman', 'enemy_gear_slasher', 'enemy_clockwork_infantry'],
    elite: 'enemy_stealth_clockwork_assassin',
    eliteAffixes: ['assassin', 'swift', 'stealth'],
    boss: null,
    hazard: { id: 'hz_meshing_gears', name: '咬合齿轮缝', kind: 'gear_crusher', dps: 30, effect: '卷入重创' },
    monsterCount: 56,
    concurrentCap: 42,
    spawnIntervalSec: 0.65,
    waveClearGold: 170,
    tacticalNote: '隐形刺客会伴随蒸汽音效突然背刺，听到气阀声立即横向翻滚！'
  },
  {
    wave: 37,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '过载锻炉 · OVERCLOCK ENGINE',
    subtitle: '机械工蜂群自爆狂潮，连锁爆破与极速履带切割',
    biome: 'biome_overclock_engine',
    music: 'bgm_steampunk_overclock',
    waveType: 'swarm',
    enemies: ['enemy_bomb_spider_automaton', 'enemy_gear_slasher', 'enemy_steam_drone', 'enemy_boiler_bruiser'],
    elite: 'enemy_boiler_bruiser',
    eliteAffixes: ['overclocked', 'volatile'],
    boss: null,
    hazard: null,
    monsterCount: 60,
    concurrentCap: 44,
    spawnIntervalSec: 0.6,
    waveClearGold: 175,
    tacticalNote: '自爆蜘蛛机械群会引发毁灭性多米诺连环爆炸，优先远距离打爆一只触发连锁。'
  },
  {
    wave: 38,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '气压防线 · PNEUMATIC BULWARK',
    subtitle: '重型离子护盾发生器连线，绝对防御下的推进战',
    biome: 'biome_clockwork_citadel',
    music: 'bgm_steampunk_bulwark',
    waveType: 'gauntlet',
    enemies: ['enemy_shield_generator_drone', 'enemy_boiler_bruiser', 'enemy_tesla_shocktrooper', 'enemy_clockwork_infantry'],
    elite: 'enemy_shield_generator_drone',
    eliteAffixes: ['shield_aura', 'nullifier'],
    boss: null,
    hazard: { id: 'hz_electrified_floor', name: '带电铁板', kind: 'steam_piston', dps: 20, effect: '周期性触电麻痹' },
    monsterCount: 62,
    concurrentCap: 44,
    spawnIntervalSec: 0.6,
    waveClearGold: 180,
    tacticalNote: '护盾无人机用蓝色激光连结重装兵，无视连线兵伤害，必须先切断空中无人机。'
  },
  {
    wave: 39,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '总工程师长廊 · CHIEF WORKSHOP',
    subtitle: '阿基米德精锐护卫机械军团，全兵种协同机械矩阵',
    biome: 'biome_overclock_engine',
    music: 'bgm_steampunk_preboss',
    waveType: 'pre_boss',
    enemies: ['enemy_boiler_bruiser', 'enemy_tesla_shocktrooper', 'enemy_stealth_clockwork_assassin', 'enemy_rail_rifleman'],
    elite: 'enemy_tesla_shocktrooper',
    eliteAffixes: ['overclocked', 'electrified', 'ironclad'],
    boss: null,
    hazard: null,
    monsterCount: 65,
    concurrentCap: 46,
    spawnIntervalSec: 0.55,
    waveClearGold: 190,
    tacticalNote: '第四幕终局前奏：全兵种协同作战，极考验技能释放节奏与优先级选择。'
  },
  {
    wave: 40,
    act: 4,
    actName: 'Act 4: Clockwork Steampunk Bastion',
    title: '铁穹神殿 · IRON TITAN CITADEL (ACT 4 CLIMAX)',
    subtitle: '总工程师阿基米德驾驶铁穹巨神降临！蒸汽机甲终极试炼',
    biome: 'biome_overclock_engine',
    music: 'bgm_act_climax_titan',
    waveType: 'act_climax',
    enemies: ['enemy_steam_drone', 'enemy_clockwork_infantry', 'enemy_gear_slasher'],
    elite: null,
    boss: 'boss_iron_titan',
    bossSpec: {
      id: 'boss_iron_titan',
      nameZh: '大工程师·阿基米德与铁穹巨神',
      nameEn: 'Grand Mechanist Archimedes & The Iron Titan',
      title: '蒸汽齿轮巨都最高领主',
      isClimax: true,
      hpMul: 12.0,
      atkMul: 3.2,
      signatureMechanic: '履带全向颠倒、四角特斯拉电网矩阵、巨神机甲自毁弹射双首领',
      telegraphHints: ['胸口巨型离子炮聚能蓝光闪烁2.5秒，射出贯通全场毁灭射线', '履带反向警报鸣笛响彻全场时需逆向移动'],
      phases: [
        { id: 'P1', name: '铁穹装甲', hpThresholdPercent: 100, description: '厚重机甲推进，发射跟踪飞弹与全屏激光扫射', unlockedAttacks: ['railgun_sweep', 'cluster_missiles'] },
        { id: 'P2', name: '工厂超载', hpThresholdPercent: 60, description: '激活四角特斯拉电网，全场履带疯狂变向，泰坦跃空火箭砸地', unlockedAttacks: ['tesla_death_grid', 'rocket_ground_pound'] },
        { id: 'P3', name: '核心熔毁', hpThresholdPercent: 25, description: '巨神座舱弹射！阿基米德单人穿戴高机动外骨骼，巨神进入失控自爆倒计时', unlockedAttacks: ['exo_dash_barrage', 'titan_core_meltdown'] }
      ]
    },
    monsterCount: 32,
    concurrentCap: 36,
    spawnIntervalSec: 1.2,
    waveClearGold: 300,
    tacticalNote: '【第四幕高潮】P3阶段巨神进入自毁倒计时，同时阿基米德极速穿梭，双线压力拉满！'
  },

  // =========================================================================
  // ACT 5: DEMON REALM / PANDEMONIUM & ABYSSAL SINGULARITY (WAVES 41 - 50)
  // =========================================================================
  {
    wave: 41,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '万魔之门 · GATES OF HELL',
    subtitle: '深渊裂隙撕裂现实！角魔掠夺者与冥火行者的嗜血咆哮',
    biome: 'biome_demon_realm',
    music: 'bgm_demon_ambient',
    waveType: 'swarm',
    enemies: ['enemy_horned_demon', 'enemy_hellfire_walker', 'enemy_void_crawler', 'enemy_abyssal_imp'],
    elite: 'enemy_horned_demon',
    eliteAffixes: ['void_touched', 'frenzy'],
    boss: null,
    hazard: { id: 'hz_void_tear', name: '虚空裂隙', kind: 'void_rift', dps: 25, effect: '强大引力持续吸附玩家至核心' },
    monsterCount: 55,
    concurrentCap: 42,
    spawnIntervalSec: 0.7,
    waveClearGold: 200,
    tacticalNote: '第五幕万魔界：虚空裂隙带有黑洞引力，角魔拥有超远距离恶魔冲锋。'
  },
  {
    wave: 42,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '苦痛之海 · SEA OF TORMENT',
    subtitle: '魅魔女王生命抽取，怨魂厉鬼穿墙索命',
    biome: 'biome_demon_realm',
    music: 'bgm_demon_torment',
    waveType: 'swarm',
    enemies: ['enemy_succubus_queen', 'enemy_tormented_wraith', 'enemy_horned_demon', 'enemy_sniping_wraith'],
    elite: 'enemy_succubus_queen',
    eliteAffixes: ['vampiric', 'illusionist'],
    boss: null,
    hazard: { id: 'hz_soul_drain', name: '噬魂黑水', kind: 'poison_fog', dps: 22, effect: '临时降低最大生命值上限' },
    monsterCount: 58,
    concurrentCap: 44,
    spawnIntervalSec: 0.65,
    waveClearGold: 210,
    tacticalNote: '魅魔女王的吸血连线会快速恢复友军生命，必须用控制技能或快速位移拉断连线。'
  },
  {
    wave: 43,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '修罗血池 · BLOOD PIT',
    subtitle: '炼狱屠夫巨钩破空索敌，猩红狂暴撕碎一切阵型',
    biome: 'biome_demon_realm',
    music: 'bgm_demon_blood',
    waveType: 'elite_ambush',
    enemies: ['enemy_hell_butcher', 'enemy_crimson_priest', 'enemy_hellfire_walker', 'enemy_abyssal_imp'],
    elite: 'enemy_hell_butcher',
    eliteAffixes: ['crusher', 'ironclad', 'vampiric'],
    boss: null,
    hazard: null,
    monsterCount: 60,
    concurrentCap: 45,
    spawnIntervalSec: 0.62,
    waveClearGold: 220,
    tacticalNote: '屠夫具有长距离钩爪，一旦被钩入怪堆立刻接眩晕，必须保持Z字形机动。'
  },
  {
    wave: 44,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '裂隙深渊 · FRACTURED ABYSS',
    subtitle: '虚空织命者扭曲引力常数，冥界死光穿透虚空',
    biome: 'biome_void_rift',
    music: 'bgm_demon_fracture',
    waveType: 'pre_boss',
    enemies: ['enemy_void_weaver', 'enemy_death_ray_caster', 'enemy_horned_demon', 'enemy_tormented_wraith'],
    elite: 'enemy_void_weaver',
    eliteAffixes: ['void_touched', 'nullifier', 'swift'],
    boss: null,
    hazard: { id: 'hz_gravity_anomaly', name: '反重力异象', kind: 'void_rift', dps: 20, effect: '移速与射程失真' },
    monsterCount: 64,
    concurrentCap: 46,
    spawnIntervalSec: 0.58,
    waveClearGold: 230,
    tacticalNote: '终末Mid-Boss前夕：虚空死光全屏穿透，预判红线提前格挡或利用掩体遮挡。'
  },
  {
    wave: 45,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '末日裁决所 · INQUISITION (MID-BOSS)',
    subtitle: '末日审判官马拉考执掌双镰！宿命死印倒数处决',
    biome: 'biome_void_rift',
    music: 'bgm_demon_midboss',
    waveType: 'mid_boss',
    enemies: ['enemy_hellfire_walker', 'enemy_void_crawler', 'enemy_tormented_wraith'],
    elite: null,
    boss: 'boss_doom_inquisitor',
    bossSpec: {
      id: 'boss_doom_inquisitor',
      nameZh: '末日审判官·马拉考',
      nameEn: 'Malakor, the Doom Inquisitor',
      title: '虚空炼狱大处决者',
      isClimax: false,
      hpMul: 16.0,
      atkMul: 3.8,
      signatureMechanic: '死印处决诅咒（15秒内造成15%伤害可解除）、穿梭裂隙双镰连击、复制玩家暗影',
      telegraphHints: ['头顶浮现血色死神镰刀印记进入倒计时', '裂隙穿梭前脚下出现猩红魔法阵'],
      phases: [
        { id: 'P1', name: '末日断罪', hpThresholdPercent: 100, description: '双镰大范围飞舞回旋，附加死印诅咒', unlockedAttacks: ['death_mark_curse', 'scythe_cyclone'] },
        { id: 'P2', name: '虚空镜像', hpThresholdPercent: 50, description: '召唤与玩家职业完全一致的暗影镜像，且自身进入暗影不可选定状态', unlockedAttacks: ['shadow_mirror_summon', 'abyssal_ambush'] }
      ]
    },
    monsterCount: 34,
    concurrentCap: 38,
    spawnIntervalSec: 1.2,
    waveClearGold: 320,
    tacticalNote: 'Act 5 Mid-Boss：被施加死印后立即倾泻所有单体技能打掉解咒血量，切勿贪图走位！'
  },
  {
    wave: 46,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '绝望回廊 · CORRIDOR OF DESPAIR',
    subtitle: '六翼堕落信徒降临，狂暴混沌恶魔海无休止涌出',
    biome: 'biome_demon_realm',
    music: 'bgm_demon_despair',
    waveType: 'swarm',
    enemies: ['enemy_fallen_apostle', 'enemy_horned_demon', 'enemy_hell_butcher', 'enemy_void_weaver'],
    elite: 'enemy_fallen_apostle',
    eliteAffixes: ['void_touched', 'rejuvenating', 'ironclad'],
    boss: null,
    hazard: null,
    monsterCount: 68,
    concurrentCap: 48,
    spawnIntervalSec: 0.55,
    waveClearGold: 240,
    tacticalNote: '堕落信徒具备群体无敌圣盾施加能力，控场打断是首要任务。'
  },
  {
    wave: 47,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '噬魂熔炉 · SOUL CRUCIBLE',
    subtitle: '炼狱魔君统领率队，不灭图腾强化全场恶魔霸体',
    biome: 'biome_void_rift',
    music: 'bgm_demon_crucible',
    waveType: 'elite_ambush',
    enemies: ['enemy_abyssal_warlord', 'enemy_crimson_priest', 'enemy_hellfire_walker', 'enemy_succubus_queen'],
    elite: 'enemy_abyssal_warlord',
    eliteAffixes: ['ironclad', 'berserk', 'pack_leader'],
    boss: null,
    hazard: { id: 'hz_immortal_totem', name: '深渊不灭图腾', kind: 'void_rift', dps: 15, effect: '全场恶魔获得25%减伤' },
    monsterCount: 70,
    concurrentCap: 50,
    spawnIntervalSec: 0.52,
    waveClearGold: 250,
    tacticalNote: '场地刷新4座深渊图腾，必须先逐一击碎图腾解除全场怪物的霸体与减伤。'
  },
  {
    wave: 48,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '深渊终焉军团 · ABYSSAL LEGION',
    subtitle: '五大区域终极杂兵全维融合，前所未有的极限攻势',
    biome: 'biome_abyssal_singularity',
    music: 'bgm_demon_legion',
    waveType: 'gauntlet',
    enemies: ['enemy_abyssal_warlord', 'enemy_boiler_bruiser', 'enemy_flame_berserker', 'enemy_ancient_treant', 'enemy_bone_shieldguard'],
    elite: 'enemy_abyssal_warlord',
    eliteAffixes: ['ironclad', 'crusher', 'overclocked', 'void_touched'],
    boss: null,
    hazard: null,
    monsterCount: 75,
    concurrentCap: 52,
    spawnIntervalSec: 0.48,
    waveClearGold: 260,
    tacticalNote: '前四大幕强力精英怪齐聚一堂！考验全职业成长成型度与极限制敌策略。'
  },
  {
    wave: 49,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '暮光终点 · PENULTIMATE TWILIGHT',
    subtitle: '四大魔皇近卫齐出！天地暗淡，终局宿命决战序曲',
    biome: 'biome_abyssal_singularity',
    music: 'bgm_demon_preboss',
    waveType: 'pre_boss',
    enemies: ['enemy_fallen_apostle', 'enemy_abyssal_warlord', 'enemy_hell_butcher', 'enemy_void_weaver'],
    elite: 'enemy_fallen_apostle',
    eliteAffixes: ['void_touched', 'nullifier', 'volatile'],
    boss: null,
    hazard: { id: 'hz_singularity_vortex', name: '渊核奇点风暴', kind: 'void_rift', dps: 30, effect: '随机空间扭曲撕裂' },
    monsterCount: 80,
    concurrentCap: 55,
    spawnIntervalSec: 0.45,
    waveClearGold: 300,
    tacticalNote: '终局决战前的终极洗礼：四大精英统领同时现身，全力配合爆发清场。'
  },
  {
    wave: 50,
    act: 5,
    actName: 'Act 5: Pandemonium Demon Realm',
    title: '终末渊皇座 · PRIMAL ABYSS (ACT 5 ULTIMATE CLIMAX)',
    subtitle: '万魔之主·终末渊皇迪亚波罗斯！改写轮回因果的永恒史诗决战',
    biome: 'biome_abyssal_singularity',
    music: 'bgm_grand_climax_diabolos',
    waveType: 'act_climax',
    enemies: ['enemy_horned_demon', 'enemy_void_crawler', 'enemy_abyssal_imp'],
    elite: null,
    boss: 'boss_diabolos_prime',
    bossSpec: {
      id: 'boss_diabolos_prime',
      nameZh: '终末渊皇·迪亚波罗斯',
      nameEn: 'Diabolos, Sovereign of the Endless Abyss',
      title: '沉渊万恶之源·终极宿命大BOSS',
      isClimax: true,
      hpMul: 25.0,
      atkMul: 4.5,
      signatureMechanic: '四阶段灭世之战：虚空裂斩 -> 黑洞引力天劫 -> 前代四首领回忆杀试炼 -> 30秒末日绝杀狂暴',
      telegraphHints: [
        '四目睁开泛出紫黑死光提示全屏空间切割',
        '中央展开巨大奇点黑洞，需全力向外缘反向冲刺跑位',
        'P4开启灭世终焉倒计时，全团必须在30秒内击碎最后15%血量'
      ],
      phases: [
        { id: 'P1', name: '虚空化身', hpThresholdPercent: 100, description: '深渊巨剑撕裂现实空间留下一维裂缝，黑星飞弹漫天追击', unlockedAttacks: ['dimensional_cleave', 'dark_star_burst', 'parry_counter'] },
        { id: 'P2', name: '万物归一', hpThresholdPercent: 75, description: '场地中央凝聚坍缩黑洞引力风暴，全屏天降混沌恶魔陨石', unlockedAttacks: ['abyssal_singularity', 'cataclysmic_meteors'] },
        { id: 'P3', name: '回响修罗界', hpThresholdPercent: 50, description: '领域展开，召唤前四幕守关Boss（骨皇、妖仙、余烬领主、铁穹）虚影发动组合协力技', unlockedAttacks: ['echoes_of_the_past_boss_combo', 'realm_inversion'] },
        { id: 'P4', name: '灭世倒计时', hpThresholdPercent: 20, description: '天体崩解，全场陷入绝对暗影，30秒末日狂暴，全屏死光交错，极限DPS破灭之战！', unlockedAttacks: ['apocalypse_reckoning', 'void_laser_grid'] }
      ]
    },
    monsterCount: 35,
    concurrentCap: 40,
    spawnIntervalSec: 1.1,
    waveClearGold: 1000,
    tacticalNote: '【第50波 Grand Climax 终极大决战】沉渊之巅！躲避黑洞引力，破除四幕回忆试炼，在30秒末日狂暴中打出全部爆发，完成神级通关！'
  }
] as const;

// Helper lookup functions
export const getStage = (wave: number): StageDefinition | undefined =>
  STAGE_DATABASE.find((s) => s.wave === wave);

export const isBossWave = (wave: number): boolean => wave % 5 === 0;

export const isMidBossWave = (wave: number): boolean =>
  wave === 5 || wave === 15 || wave === 25 || wave === 35 || wave === 45;

export const isActClimaxWave = (wave: number): boolean =>
  wave === 10 || wave === 20 || wave === 30 || wave === 40 || wave === 50;

export const getActForWave = (wave: number): { act: number; actName: string } => {
  const stage = getStage(wave);
  if (stage) return { act: stage.act, actName: stage.actName };
  const act = Math.min(5, Math.max(1, Math.ceil(wave / 10)));
  const names = [
    'Act 1: The Sunken Crypt',
    'Act 2: Whispering Thorn Forest',
    'Act 3: Molten Caldera',
    'Act 4: Clockwork Steampunk Bastion',
    'Act 5: Pandemonium Demon Realm'
  ];
  return { act, actName: names[act - 1] };
};
