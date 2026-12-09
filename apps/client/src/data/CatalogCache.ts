export interface HeroUiCfg {
  id: string;
  name_zh: string;
  name_en: string;
  archetype?: string;
  from?: string;
  alignment?: string;
  autoSkill: string;
  activeSkills: string[];
  advanced?: string[];
  base?: {
    maxHp: number;
    atk: number;
    atkSpeed: number;
    speed: number;
    range: number;
    armor: number;
    critChance: number;
  };
}

export interface MonsterUiCfg {
  id: string;
  name_zh: string;
  name_en?: string;
  aiType?: string;
  bossWaves?: number[];
  skills?: string[];
  stats?: { baseHp?: number; atk?: number; speed?: number };
  drops?: { gold?: number; goldBase?: number };
}

export interface SkillUiCfg {
  id: string;
  name_zh: string;
  name_en?: string;
  category: string;
  cooldownSec: number;
  vfx?: string;
  sfx?: string;
  range?: Record<string, unknown>;
}

export interface UpgradeUiCfg {
  id: string;
  name_zh: string;
  category: string;
  rarity: string;
  maxStack: number;
  modifier?: Record<string, unknown>;
}

export interface BiomeUiCfg {
  id: string;
  name_zh: string;
  description?: string;
}

class CatalogCacheImpl {
  heroesBase = new Map<string, HeroUiCfg>();
  heroesAdv = new Map<string, HeroUiCfg>();
  monsters = new Map<string, MonsterUiCfg>();
  bosses = new Map<string, MonsterUiCfg>();
  skills = new Map<string, SkillUiCfg>();
  upgrades = new Map<string, UpgradeUiCfg>();
  biomes = new Map<string, BiomeUiCfg>();
  loaded = false;

  async load(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    const base = (import.meta.env.BASE_URL ?? "./").replace(/\/$/, "") + "/";
    const [heroes, monsters, skills, upgrades, biomes] = await Promise.all([
      fetch(`${base}config/heroes.json`,{cache:'no-cache'}).then((r) => r.json()),
      fetch(`${base}config/monsters.json`).then((r) => r.json()),
      fetch(`${base}config/skills.json`, {cache: 'no-cache'}).then((r) => r.json()),
      fetch(`${base}config/upgrades.json`).then((r) => r.json()),
      fetch(`${base}config/biomes.json`).then((r) => r.json()),
    ]);

    for (const h of heroes.base ?? []) this.heroesBase.set(h.id, h);
    for (const a of heroes.advanced ?? []) this.heroesAdv.set(a.id, a);
    for (const m of monsters.normal ?? []) this.monsters.set(m.id, m);
    for (const b of monsters.bosses ?? []) this.bosses.set(b.id, b);
    for (const grp of ["heroBase", "heroAdvanced", "monster", "boss", "item"]) {
      for (const s of skills[grp] ?? []) this.skills.set(s.id, s);
    }
    for (const u of upgrades.pool ?? []) this.upgrades.set(u.id, u);
    for (const bm of biomes.biomes ?? []) this.biomes.set(bm.id, bm);
  }

  heroName(id: string): string {
    return this.heroesBase.get(id)?.name_zh ?? this.heroesAdv.get(id)?.name_zh ?? id;
  }

  heroInfo(id: string): HeroUiCfg | undefined {
    return this.heroesBase.get(id) ?? this.heroesAdv.get(id);
  }

  monsterName(id: string, english = false): string {
    const item = this.monsters.get(id) ?? this.bosses.get(id);
    if (!item) return id;
    if (english) {
      if (id === 'boss_bone_emperor') return 'BONE EMPEROR';
      if (id === 'boss_king_of_bones') return 'KING OF BONES';
      if (id === 'boss_cinder_overlord') return 'CINDER OVERLORD';
      if (id === 'boss_echo_matriarch') return 'ECHO MATRIARCH';
      if (id === 'boss_abyssal_colossus') return 'ABYSSAL COLOSSUS';
      if (id === 'boss_dark_fairy') return 'FALLEN SERAPH';
      return item.name_en || item.name_zh;
    }
    return item.name_zh;
  }

  isBoss(id: string): boolean {
    return this.bosses.has(id);
  }

  skillName(id: string, english = false): string {
    const s = this.skills.get(id);
    if (!s) return id;
    if (english) {
      if (id.includes('shield_bash')) return 'SHIELD BASH';
      if (id.includes('bulwark')) return 'IRON BULWARK';
      if (id.includes('tempest')) return 'SWORD TEMPEST';
      if (id.includes('auto')) return 'SWORD SLASH';
      return s.name_en || s.name_zh;
    }
    return s.name_zh;
  }

  upgradeInfo(id: string): UpgradeUiCfg | undefined {
    return this.upgrades.get(id);
  }

  biomeName(id: string): string {
    return this.biomes.get(id)?.name_zh ?? id;
  }
}

export const CatalogCache = new CatalogCacheImpl();

export function iconPathForId(id: string): string {
  const fdir = "/assets/sprites/0x72_dungeontileset-ii/frames";
  if (id === "skl_ult_warrior_sword_tempest") return `${fdir}/weapon_red_gem_sword.png`;
  if (id === "skl_ult_ranger_star_barrage") return `${fdir}/weapon_bow_2.png`;
  if (id === "skl_ult_mage_arcane_nova") return `${fdir}/weapon_red_magic_staff.png`;
  return `/assets/art/icons/${iconForId(id)}.png`;
}

export function iconForId(id: string): string {
  if(id.includes('tao'))return id.includes('spring')?'icon_potion':id.includes('seal')?'icon_thunder':'icon_oathstone';
  if(id.includes('assassin'))return id.includes('dash')?'icon_cloak':id.includes('fan')?'icon_multishot':'icon_execute';
  if(id.includes('reaver'))return id.includes('drain')?'icon_potion':id.includes('pyre')?'icon_meteor':'icon_execute';
  if (id.includes("ult_warrior")) return "icon_execute";
  if (id.includes("ult_ranger")) return "icon_multishot";
  if (id.includes("ult_mage")) return "icon_meteor";
  if (id.includes("crossbow") || id.includes("shotgun")) return "icon_crossbow";
  if (id.includes("thunder") || id.includes("chain")) return "icon_thunder";
  if (id.includes("frost")) return "icon_frost";
  if (id.includes("flame")) return "icon_fire";
  if (id.includes("turret")) return "icon_turret";
  if (id.includes("meteor")) return "icon_meteor";
  if (id.includes("potion")) return "icon_potion";
  if (id.includes("blink")) return "icon_cloak";
  if (id.includes("multishot")) return "icon_multishot";
  if (id.includes("pierce")) return "icon_pierce";
  if (id.includes("attack_speed")) return "icon_haste";
  if (id.includes("cooldown")) return "icon_cdr";
  if (id.includes("explosion") || id.includes("explode")) return "icon_explode";
  if (id.includes("execute")) return "icon_execute";
  if (id.includes("gold") || id.includes("coin") || id.includes("vault")) return "icon_gold";
  if (id.includes("ember") || id.includes("siphon")) return "icon_ember";
  if (id.includes("bulwark")) return "icon_oathstone";
  if (id.includes("shield") || id.includes("bash") || id.includes("armor") || id.includes("watchtower")) return "icon_shield";
  if (id.includes("hourglass") || id.includes("bolt")) return "icon_magic";
  if (id.includes("trap") || id.includes("thorns") || id.includes("briar")) return "icon_thorns";
  if (id.includes("dodge") || id.includes("speed") || id.includes("fleet")) return "icon_speed";
  if (id.includes("crit") || id.includes("brand") || id.includes("starfall")) return "icon_crit";
  if (id.includes("heal") || id.includes("apothecary") || id.includes("totem")) return "icon_heal";
  if (id.includes("mine")) return "icon_bomb";
  if (id.includes("boomerang")) return "icon_boomerang";
  if (id.includes("bounce")) return "icon_bounce";
  if (id.includes("lifesteal")) return "icon_lifesteal";
  if (id.includes("smithy")) return "icon_smithy";
  if (id.includes("oathstone")) return "icon_oathstone";
  if (id.includes("hearthfire")) return "icon_campfire";
  if (id.includes("vigor") || id.includes("hp") || id.includes("berserker")) return "icon_hp";
  if (id.includes("exp") || id.includes("scroll")) return "icon_exp";
  if (id.includes("atk") || id.includes("attack") || id.includes("slash") || id.includes("warrior")) return "icon_atk";
  if (id.includes("ranger") || id.includes("windwalker")) return "icon_speed";
  if (id.includes("mage") || id.includes("lunar") || id.includes("warlock")) return "icon_magic";
  return "icon_atk";
}

export function weaponForHero(typeId: string): string {
  switch (typeId) {
    case "hero_warrior":
      return "wpn_sword";
    case "adv_paladin":
      return "wpn_golden_sword";
    case "adv_berserker":
      return "wpn_waraxe";
    case "hero_ranger":
    case "adv_windwalker":
    case "adv_starfall":
      return "wpn_bow";
    case "hero_mage":
    case "adv_lunar_priest":
    case "adv_abyssal_warlock":
      return "wpn_staff";
    default:
      return "wpn_sword";
  }
}

export interface SpriteAnimMapping {
  prefix: string;
  hasHit: boolean;
  tint: number;
  scale: number;
}

export function spriteForEntity(typeId: string): SpriteAnimMapping {
  switch (typeId) {
    case "hero_warrior":
      return { prefix: "knight_m", hasHit: true, tint: 0xffffff, scale: 2.1 };
    case "hero_ranger":
      return { prefix: "elf_f", hasHit: true, tint: 0xffffff, scale: 2.1 };
    case "hero_mage":
      return { prefix: "wizzard_f", hasHit: true, tint: 0xffffff, scale: 2.1 };
    case "adv_paladin":
      return { prefix: "angel", hasHit: false, tint: 0xf6e6be, scale: 2.35 };
    case "adv_berserker":
      return { prefix: "orc_warrior", hasHit: false, tint: 0xe8833a, scale: 2.35 };
    case "adv_windwalker":
      return { prefix: "elf_m", hasHit: true, tint: 0x7fb6bf, scale: 2.25 };
    case "adv_starfall":
      return { prefix: "elf_m", hasHit: true, tint: 0xf6b356, scale: 2.25 };
    case "adv_lunar_priest":
      return { prefix: "doc", hasHit: false, tint: 0x9db4bf, scale: 2.25 };
    case "adv_abyssal_warlock":
      return { prefix: "wizzard_m", hasHit: true, tint: 0xb695d8, scale: 2.25 };
    case "enemy_skeleton_swordsman":
      return { prefix: "skelet", hasHit: false, tint: 0xd8d0c0, scale: 1.8 };
    case "enemy_putrid_archer":
      return { prefix: "elf_m", hasHit: true, tint: 0x9aa87a, scale: 1.8 };
    case "enemy_bone_shieldguard":
      return { prefix: "knight_m", hasHit: true, tint: 0xaab4bd, scale: 1.95 };
    case "enemy_charger_brute":
      return { prefix: "ogre", hasHit: false, tint: 0xc99672, scale: 1.9 };
    case "enemy_burst_spore_bug":
      return { prefix: "tiny_slug", hasHit: false, tint: 0xa6be6a, scale: 1.8 };
    case "enemy_proliferate_slime":
      return { prefix: "muddy", hasHit: false, tint: 0x89b37e, scale: 1.85 };
    case "enemy_priest_healer":
      return { prefix: "necromancer", hasHit: false, tint: 0x99d1aa, scale: 1.9 };
    case "enemy_summon_weaver":
      return { prefix: "wizzard_m", hasHit: true, tint: 0x9d8abf, scale: 1.85 };
    case "enemy_sniping_wraith":
      return { prefix: "angel", hasHit: false, tint: 0x7fb6bf, scale: 1.85 };
    case "enemy_berserk_wolf":
    case "enemy_frenzy_stalker":
    case "enemy_frenzy_hound":
      return { prefix: "wogol", hasHit: false, tint: 0xc27a66, scale: 1.9 };
    case "enemy_molten_forgeling":
      return { prefix: "masked_orc", hasHit: false, tint: 0xe8833a, scale: 1.95 };
    case "enemy_sting_jelly":
      return { prefix: "swampy", hasHit: false, tint: 0x7fb6bf, scale: 1.85 };
    case "enemy_briar_maiden":
      return { prefix: "elf_f", hasHit: true, tint: 0x7e9a6e, scale: 1.85 };
    case "enemy_shadow_lurker":
      return { prefix: "imp", hasHit: false, tint: 0x84749c, scale: 1.85 };
    case "boss_dark_fairy":
      return { prefix: "chort", hasHit: false, tint: 0xb68cf2, scale: 3.1 };
    case "boss_abyssal_colossus":
      return { prefix: "big_demon", hasHit: false, tint: 0xe8833a, scale: 2.8 };
    case "boss_king_of_bones":
      return { prefix: "big_zombie", hasHit: false, tint: 0xc9b89a, scale: 2.8 };
    case "boss_echo_matriarch":
      return { prefix: "big_demon", hasHit: false, tint: 0x7fb6bf, scale: 2.8 };
    default:
      return { prefix: "skelet", hasHit: false, tint: 0xffffff, scale: 1.8 };
  }
}
