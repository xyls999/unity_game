import fs from "fs";
import path from "path";

/**
 * Read-only balance/config database. The server loads the config/ JSON set at
 * boot and is the sole authority for balance; the client receives catalog
 * snapshots over the wire and never trusts its own copy for decisions.
 */

export interface StatBlock {
  maxHp: number;
  atk: number;
  atkSpeed: number;
  speed: number;
  range: number;
  armor: number;
  critChance: number;
  radius: number;
}

export interface HeroBaseCfg {
  id: string;
  name_zh: string;
  name_en: string;
  archetype: string;
  base: StatBlock;
  perLevel: Partial<Record<keyof StatBlock, number>>;
  caps: { atkSpeed?: number; speed?: number };
  autoSkill: string;
  activeSkills: string[];
  advanced: string[];
}

export interface HeroAdvCfg {
  id: string;
  name_zh: string;
  name_en: string;
  from: string;
  alignment: string;
  linked_biomes: string[];
  statModifiers: {
    maxHpMul?: number;
    atkMul?: number;
    speedMul?: number;
    atkSpeedMul?: number;
    armorAdd?: number;
    critAdd?: number;
  };
  autoSkill: string;
  activeSkills: string[];
  extras?: Record<string, unknown>;
}

export interface MonsterCfg {
  id: string;
  name_zh: string;
  name_en: string;
  aiType: string;
  linked_biomes: string[];
  stats: Record<string, number>;
  behavior: Record<string, unknown>;
  skills: string[];
  drops: { gold: number; exp: number; specialChance: number; specialDrop: string };
  commander?: { cost: number; upgradePrices: number[]; upgradeMul: { hpMul: number; atkMul: number }[] };
}

export interface BossPhaseCfg {
  id: string;
  hpRatioAbove?: number;
  hpRatioRange?: [number, number];
  hpRatioAtMost?: number;
  skills: string[];
  summon?: Record<string, unknown>;
}

export interface BossCfg {
  id: string;
  name_zh: string;
  name_en?: string;
  linked_biomes: string[];
  stats: Record<string, number>;
  phases: BossPhaseCfg[];
  drops: { goldBase: number; expBase: number; ember: number };
  aiType?: string;
  skills?: string[];
  commander?: { cost: number; upgradePrices: number[]; upgradeMul: { hpMul: number; atkMul: number }[] };
}

export interface SkillCfg {
  id: string;
  ownerId: string;
  category: string;
  name_zh: string;
  name_en?: string;
  cooldownSec: number;
  windupSec: number;
  targeting: string;
  range: Record<string, unknown>;
  damage: Record<string, unknown>;
  projectile: Record<string, unknown>;
  effects: Record<string, unknown>[];
  telegraphSec?: number;
  placement?: Record<string, unknown>;
  vfx: string;
  sfx: string;
}

export interface UpgradeCfg {
  id: string;
  name_zh: string;
  category: string;
  rarity: string;
  weight: number;
  maxStack: number;
  modifier: Record<string, unknown>;
}

export interface BuildingCfg {
  entryId: string;
  kind: string;
  name_zh: string;
  levelPrices: number[];
  maxLevel: number;
  startingLevel?: number;
  unlock: Record<string, unknown>;
  effectsPerLevel?: Record<string, number>;
  effects?: Record<string, unknown>;
}

export interface ClassChangeCfg {
  entryId: string;
  kind: string;
  name_zh: string;
  from: string;
  price: number;
  unlock: Record<string, unknown>;
  discountBuilding?: string;
  discountPercentPerLevel?: number;
}

function loadJson<T>(dir: string, file: string): T {
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  return JSON.parse(raw) as T;
}

export class ConfigDatabase {
  readonly balance: Record<string, unknown>;
  readonly biomes: Map<string, Record<string, unknown>>;
  readonly geometry: Record<string, unknown>;
  readonly waves: Record<string, unknown>;

  readonly heroesBase = new Map<string, HeroBaseCfg>();
  readonly heroesAdv = new Map<string, HeroAdvCfg>();
  readonly monsters = new Map<string, MonsterCfg>();
  readonly bosses = new Map<string, BossCfg>();
  readonly skills = new Map<string, SkillCfg>();
  readonly upgrades = new Map<string, UpgradeCfg>();

  readonly shopActiveItems: Record<string, unknown>[];
  readonly shopPassiveItems: Record<string, unknown>[];
  readonly shopAttributeUpgrades: Record<string, unknown>[];
  readonly shopBuildings: BuildingCfg[];
  readonly shopClassChanges: ClassChangeCfg[];

  constructor(configDir: string) {
    this.balance = loadJson(configDir, "balance.json");
    this.geometry = loadJson(configDir, "geometry.json");
    this.waves = loadJson(configDir, "waves.json");

    const biomesDoc = loadJson<{ biomes: Record<string, unknown>[] }>(configDir, "biomes.json");
    this.biomes = new Map(biomesDoc.biomes.map((b) => [b.id as string, b]));

    const heroesDoc = loadJson<{
      base: HeroBaseCfg[];
      advanced: HeroAdvCfg[];
    }>(configDir, "heroes.json");
    for (const h of heroesDoc.base) this.heroesBase.set(h.id, h);
    for (const a of heroesDoc.advanced) this.heroesAdv.set(a.id, a);

    const monstersDoc = loadJson<{ normal: MonsterCfg[]; bosses: BossCfg[] }>(configDir, "monsters.json");
    for (const m of monstersDoc.normal) this.monsters.set(m.id, m);
    for (const b of monstersDoc.bosses) this.bosses.set(b.id, b);

    const skillsDoc = loadJson<{
      heroBase: SkillCfg[];
      heroAdvanced: SkillCfg[];
      monster: SkillCfg[];
      boss: SkillCfg[];
      item: SkillCfg[];
    }>(configDir, "skills.json");
    for (const group of [skillsDoc.heroBase, skillsDoc.heroAdvanced, skillsDoc.monster, skillsDoc.boss, skillsDoc.item]) {
      for (const s of group) this.skills.set(s.id, s);
    }

    const upgradesDoc = loadJson<{ pool: UpgradeCfg[] }>(configDir, "upgrades.json");
    for (const u of upgradesDoc.pool) this.upgrades.set(u.id, u);

    const shopDoc = loadJson<{
      activeItems: Record<string, unknown>[];
      passiveItems: Record<string, unknown>[];
      attributeUpgrades: Record<string, unknown>[];
      buildings: BuildingCfg[];
      classChanges: ClassChangeCfg[];
    }>(configDir, "shop.json");
    this.shopActiveItems = shopDoc.activeItems;
    this.shopPassiveItems = shopDoc.passiveItems;
    this.shopAttributeUpgrades = shopDoc.attributeUpgrades;
    this.shopBuildings = shopDoc.buildings;
    this.shopClassChanges = shopDoc.classChanges;
  }

  static defaultConfigDir(): string {
    const env = process.env.ECHOES_CONFIG_DIR;
    if (env) return env;
    // Walk upward from the compiled file until a config/balance.json appears.
    let dir = __dirname;
    for (let i = 0; i < 8; i++) {
      if (fs.existsSync(path.join(dir, "config", "balance.json"))) {
        return path.join(dir, "config");
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
    return path.resolve(__dirname, "../../../config");
  }

  heroBase(id: string): HeroBaseCfg | undefined {
    return this.heroesBase.get(id);
  }

  heroAdv(id: string): HeroAdvCfg | undefined {
    return this.heroesAdv.get(id);
  }

  monster(id: string): MonsterCfg | undefined {
    return this.monsters.get(id);
  }

  boss(id: string): BossCfg | undefined {
    return this.bosses.get(id);
  }

  skill(id: string): SkillCfg | undefined {
    return this.skills.get(id);
  }

  /** Resolve legacy placeholder class ids to catalog keys (test back-compat). */
  resolveHeroClass(id: string): string {
    const aliases: Record<string, string> = {
      warden: "hero_warrior",
      ranger: "hero_ranger",
      adept: "hero_mage",
    };
    return aliases[id] ?? id;
  }

  heroCatalog(): { id: string; name_zh: string; archetype: string }[] {
    return [...this.heroesBase.values()].map((h) => ({
      id: h.id,
      name_zh: h.name_zh,
      archetype: h.archetype,
    }));
  }

}

let cached: ConfigDatabase | null = null;

/** Process-wide shared config database (loaded once per process). */
export function getConfig(): ConfigDatabase {
  if (!cached) cached = new ConfigDatabase(ConfigDatabase.defaultConfigDir());
  return cached;
}
