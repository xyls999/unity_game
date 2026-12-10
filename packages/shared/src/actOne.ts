// The authored 10-wave retro adventure. Waves 5 through 10 feature distinct Boss encounters.
export const ACT_ONE = [
 {
   wave: 1,
   biome: 'biome_drowned_necropolis',
   title: '沉溺地宫 · THE CRYPT',
   subtitle: '铁门长廊与复苏枯骨，掌握挥剑与弹反节奏',
   music: 'bgm_act_crypt',
   enemies: ['enemy_skeleton_swordsman', 'enemy_skeleton_swordsman', 'enemy_putrid_archer', 'enemy_priest_healer'],
   elite: 'enemy_bone_shieldguard',
   boss: null
 },
 {
   wave: 2,
   biome: 'biome_tidal_caverns',
   title: '潮汐泥沼 · THE MIRE',
   subtitle: '剧毒之潮与分裂软泥，小心电光蛰水母与自爆孢子',
   music: 'bgm_act_mire',
   enemies: ['enemy_proliferate_slime', 'enemy_sting_jelly', 'enemy_burst_spore_bug', 'enemy_shadow_lurker', 'enemy_proliferate_slime'],
   elite: 'enemy_charger_brute',
   boss: null
 },
 {
   wave: 3,
   biome: 'biome_briar_wilds',
   title: '荆棘荒野 · BRIAR WILDS',
   subtitle: '狂狼奔袭与兽人冲锋，利用冲刺闪避化解包夹',
   music: 'bgm_act_briar',
   enemies: ['enemy_berserk_wolf', 'enemy_charger_brute', 'enemy_briar_maiden', 'enemy_putrid_archer', 'enemy_berserk_wolf'],
   elite: 'enemy_bone_shieldguard',
   boss: null
 },
 {
   wave: 4,
   biome: 'biome_bone_forge',
   title: '白骨熔炉 · BONE FORGE',
   subtitle: '熔骨巨锤与召影巫术，优先击杀阵法后排',
   music: 'bgm_act_forge',
   enemies: ['enemy_molten_forgeling', 'enemy_cinder_imp', 'enemy_summon_weaver', 'enemy_skeleton_swordsman', 'enemy_molten_forgeling'],
   elite: 'enemy_charger_brute',
   boss: null
 },
 {
   wave: 5,
   biome: 'biome_spire_ruins',
   title: "王者法庭 · KING'S COURT",
   subtitle: '决战骸骨之王！弹反枪阵穿刺，击碎王者之冕',
   music: 'bgm_act_crown',
   enemies: ['enemy_skeleton_swordsman', 'enemy_bone_shieldguard', 'enemy_putrid_archer', 'enemy_priest_healer'],
   elite: null,
   boss: 'boss_king_of_bones'
 },
 {
   wave: 6,
   biome: 'biome_briar_wilds',
   title: '堕落裂谷 · FALLEN CHASM',
   subtitle: '暗夜妖精降临，毒雾暴雨与荆棘缠绕',
   music: 'bgm_act_chasm',
   enemies: ['enemy_burst_spore_bug', 'enemy_briar_maiden', 'enemy_frost_zombie', 'enemy_shadow_lurker'],
   elite: null,
   boss: 'boss_dark_fairy'
 },
 {
   wave: 7,
   biome: 'biome_bone_forge',
   title: '沉没尖塔 · SUNKEN SPIRE',
   subtitle: '远古深渊巨像觉醒，撼地裂隙与岩崩重压',
   music: 'bgm_act_spire',
   enemies: ['enemy_molten_forgeling', 'enemy_cinder_imp', 'enemy_charger_brute', 'enemy_bone_shieldguard'],
   elite: null,
   boss: 'boss_abyssal_colossus'
 },
 {
   wave: 8,
   biome: 'biome_echo_corridor',
   title: '回响圣殿 · ECHO SANCTUM',
   subtitle: '母虫虚实幻影与致命幽灵狙击',
   music: 'bgm_act_sanctum',
   enemies: ['enemy_shadow_lurker', 'enemy_void_crawler', 'enemy_sniping_wraith', 'enemy_summon_weaver'],
   elite: null,
   boss: 'boss_echo_matriarch'
 },
 {
   wave: 9,
   biome: 'biome_bone_forge',
   title: '烈焰熔核 · CINDER CORE',
   subtitle: '沸腾硫磺与余烬领主，炽热风暴席卷全场',
   music: 'bgm_act_cinder',
   enemies: ['enemy_cinder_imp', 'enemy_molten_forgeling', 'enemy_charger_brute', 'enemy_sniping_wraith'],
   elite: null,
   boss: 'boss_cinder_overlord'
 },
 {
   wave: 10,
   biome: 'biome_spire_ruins',
   title: '沉渊王座 · DEEP THRONE',
   subtitle: '终末骨皇审判，夺取深渊最终的黎明',
   music: 'bgm_act_throne',
   enemies: ['enemy_skeleton_swordsman', 'enemy_bone_shieldguard', 'enemy_gargoyle', 'enemy_void_crawler'],
   elite: null,
   boss: 'boss_bone_emperor'
 },
] as const;
export const firstActStage=(wave:number)=>ACT_ONE.find(s=>s.wave===wave);
