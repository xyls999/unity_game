// The authored 10-wave retro adventure. Waves 5 through 10 feature distinct Boss encounters.
export const ACT_ONE = [
 {wave:1,biome:'biome_drowned_necropolis',title:'THE CRYPT',subtitle:'Iron gates and waking bone blades',music:'bgm_act_crypt',enemies:['enemy_skeleton_swordsman','enemy_skeleton_swordsman','enemy_priest_healer','enemy_putrid_archer'],elite:'enemy_bone_shieldguard',boss:null},
 {wave:2,biome:'biome_tidal_caverns',title:'THE MIRE',subtitle:'Toxic tides and dividing ooze',music:'bgm_act_mire',enemies:['enemy_proliferate_slime','enemy_proliferate_slime','enemy_sting_jelly','enemy_burst_spore_bug'],elite:null,boss:null},
 {wave:3,biome:'biome_briar_wilds',title:'BRIAR WILDS',subtitle:'Orc charge breaks the line, stalkers in shadows',music:'bgm_act_briar',enemies:['enemy_charger_brute','enemy_shadow_lurker','enemy_berserk_wolf','enemy_briar_maiden'],elite:null,boss:null},
 {wave:4,biome:'biome_bone_forge',title:'BONE FORGE',subtitle:'Molten smiths and ember vents',music:'bgm_act_forge',enemies:['enemy_molten_forgeling','enemy_molten_forgeling','enemy_cinder_imp','enemy_summon_weaver'],elite:'enemy_charger_brute',boss:null},
 {wave:5,biome:'biome_spire_ruins',title:"KING'S COURT",subtitle:'Parry the spear wall, shatter the bone crown',music:'bgm_act_crown',enemies:['enemy_skeleton_swordsman','enemy_bone_shieldguard','enemy_putrid_archer'],elite:null,boss:'boss_king_of_bones'},
 {wave:6,biome:'biome_briar_wilds',title:'FALLEN CHASM',subtitle:'Dark fairy descent, poison rain and thorn wards',music:'bgm_act_chasm',enemies:['enemy_burst_spore_bug','enemy_briar_maiden','enemy_frost_zombie'],elite:null,boss:'boss_dark_fairy'},
 {wave:7,biome:'biome_bone_forge',title:'SUNKEN SPIRE',subtitle:'Ancient earthshatter colossus stirs',music:'bgm_act_spire',enemies:['enemy_molten_forgeling','enemy_cinder_imp','enemy_charger_brute'],elite:null,boss:'boss_abyssal_colossus'},
 {wave:8,biome:'biome_echo_corridor',title:'ECHO SANCTUM',subtitle:'Mirror illusions of the deep matriarch',music:'bgm_act_sanctum',enemies:['enemy_shadow_lurker','enemy_void_crawler','enemy_sniping_wraith'],elite:null,boss:'boss_echo_matriarch'},
 {wave:9,biome:'biome_bone_forge',title:'CINDER CORE',subtitle:'Infernal overlord of boiling brimstone',music:'bgm_act_cinder',enemies:['enemy_cinder_imp','enemy_molten_forgeling','enemy_charger_brute'],elite:null,boss:'boss_cinder_overlord'},
 {wave:10,biome:'biome_spire_ruins',title:'DEEP THRONE',subtitle:'The Primordial Bone Emperor claims your soul',music:'bgm_act_throne',enemies:['enemy_skeleton_swordsman','enemy_bone_shieldguard','enemy_gargoyle','enemy_void_crawler'],elite:null,boss:'boss_bone_emperor'},
] as const;
export const firstActStage=(wave:number)=>ACT_ONE.find(s=>s.wave===wave);
