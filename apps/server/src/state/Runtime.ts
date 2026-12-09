import type { HeroBaseCfg, HeroAdvCfg, MonsterCfg } from "../config/ConfigDatabase";
import { roundHalfUp } from "../systems/formulas";

/** Derived combat panel for an entity, after config / upgrades / buildings. */
export interface Panel {
  maxHp: number;
  atk: number;
  atkSpeed: number;
  speed: number;
  range: number;
  armor: number;
  critChance: number;
  critDamage: number;
  hpRegen: number;
  radius: number;
  // Derived modifiers from passives / attributes.
  lifesteal: number;
  critAdd: number;
  bounce: number;
  thornsFlat: number;
  thornsRatio: number;
  expGainPercent: number;
  goldGainPercent: number;
  pickupRadiusAdd: number;
  chainChance: number;
  chainTargets: number;
  chainCoef: number;
  chainSearchRadius: number;
  multishot: number;
  pierceAdd: number;
  cooldownReduction: number;
  frostSlow: number;
  killExplode: number;
  waveShield: number;
  executeBonus: number;
}

export const EMPTY_PANEL: Panel = {
  maxHp: 1,
  atk: 1,
  atkSpeed: 1,
  speed: 100,
  range: 60,
  armor: 0,
  critChance: 0.05,
  critDamage: 2.0,
  hpRegen: 0,
  radius: 16,
  lifesteal: 0,
  critAdd: 0,
  bounce: 0,
  thornsFlat: 0,
  thornsRatio: 0,
  expGainPercent: 0,
  goldGainPercent: 0,
  pickupRadiusAdd: 0,
  chainChance: 0,
  chainTargets: 0,
  chainCoef: 0,
  chainSearchRadius: 250,
  multishot: 0,
  pierceAdd: 0,
  cooldownReduction: 0,
  frostSlow: 0,
  killExplode: 0,
  waveShield: 0,
  executeBonus: 0,
};

/** A temporary buff / debuff on an entity. */
export interface ActiveBuff {
  type: string;
  value: number;
  durationSec: number;
  sourceId: string;
  extra?: Record<string, unknown>;
}

export type EntityKind = "hero" | "monster" | "drop";
export type Team = "hero" | "enemy";

let entityCounter = 0;
export function nextEntityId(prefix: string): string {
  entityCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${entityCounter}`;
}

/**
 * Authoritative runtime entity. Schema `EntityState` is the broadcast mirror;
 * this object holds cooldowns, buffs and AI state that are not transmitted.
 */
export class RuntimeEntity {
  id: string;
  kind: EntityKind;
  typeId: string;
  team: Team;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  shield = 0;
  level: number;
  state = "idle";
  targetId = "";
  facingX = 1;
  facingY = 0;
  radius: number;
  bossPhase = "";
  visibleAlpha = 1;
  lastDamageTick = 0;

  panel: Panel = { ...EMPTY_PANEL };
  cooldowns = new Map<string, number>();
  attackCooldown = 0;
  buffs: ActiveBuff[] = [];

  // AI bookkeeping.
  aiState = "idle";
  aiTimer = 0;
  stateData: Record<string, unknown> = {};
  lane = 0;
  canSplit = true;
  lifeSec = -1;
  unitUpLevel = 0;

  // Ownership.
  sessionId = "";
  playerSlot = -1;

  constructor(opts: {
    id: string;
    kind: EntityKind;
    typeId: string;
    team: Team;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    level?: number;
    radius?: number;
  }) {
    this.id = opts.id;
    this.kind = opts.kind;
    this.typeId = opts.typeId;
    this.team = opts.team;
    this.x = opts.x;
    this.y = opts.y;
    this.hp = opts.hp;
    this.maxHp = opts.maxHp;
    this.level = opts.level ?? 1;
    this.radius = opts.radius ?? 16;
  }
}

/** Build a hero panel from base/advanced config, stacks and building levels. */
export function deriveHeroPanel(
  base: HeroBaseCfg,
  adv: HeroAdvCfg | undefined,
  level: number,
  stacks: Record<string, number>,
  buildingLevels: Record<string, number>,
): Panel {
  const pl = base.perLevel;
  const cap = base.caps;
  let maxHpRaw = base.base.maxHp + (pl.maxHp ?? 0) * (level - 1);
  let atk = base.base.atk + (pl.atk ?? 0) * (level - 1);
  let atkSpeed = base.base.atkSpeed + (pl.atkSpeed ?? 0) * (level - 1);
  let speed = base.base.speed + (pl.speed ?? 0) * (level - 1);
  let armor = base.base.armor + (pl.armor ?? 0) * (level - 1);
  let crit = base.base.critChance + (pl.critChance ?? 0);

  if (adv) {
    const m = adv.statModifiers;
    maxHpRaw *= m.maxHpMul ?? 1;
    atk *= m.atkMul ?? 1;
    atkSpeed *= m.atkSpeedMul ?? 1;
    speed *= m.speedMul ?? 1;
    armor += m.armorAdd ?? 0;
    crit += m.critAdd ?? 0;
  }

  // Building flat/percent bonuses.
  const smithy = buildingLevels["building_smithy"] ?? 0;
  const apothecary = buildingLevels["building_apothecary"] ?? 0;
  const oathstone = buildingLevels["building_oathstone"] ?? 0;
  const atkPercentFromBuildings = smithy * 0.04 + (adv ? smithy * 0.05 : 0);
  const maxHpPercentFromBuildings = apothecary * 0.03;
  if (oathstone > 0 && (adv?.id === "adv_paladin" || adv?.id === "adv_lunar_priest")) {
    armor += oathstone;
  }

  // Upgrade stacks (attribute + passive pool).
  const st = stacks;
  const atkStacks = (st["upgrade_attack"] ?? 0) + (st["upgrade_atk"] ?? 0);
  const hpStacks = (st["upgrade_vigor"] ?? 0) + (st["upgrade_max_hp"] ?? 0);
  const armorStacks = (st["upgrade_armor"] ?? 0) + (st["upgrade_iron_armor"] ?? 0) + (st["upgrade_defense"] ?? 0);
  const speedStacks = (st["upgrade_fleet_boots"] ?? 0) + (st["upgrade_speed"] ?? 0) + (st["upgrade_move_speed"] ?? 0);
  const critChanceStacks = (st["upgrade_crit_chance"] ?? 0) + (st["passive_crit"] ?? 0);
  const critDamageStacks = (st["upgrade_crit_damage"] ?? 0) + (st["passive_crit_damage"] ?? 0);
  const lifestealStacks = (st["upgrade_lifesteal"] ?? 0) + (st["passive_lifesteal"] ?? 0);
  const hpRegenStacks = (st["upgrade_hp_regen"] ?? 0) + (st["passive_hp_regen"] ?? 0);
  const cdrStacks = (st["upgrade_cooldown"] ?? 0) + (st["passive_cooldown"] ?? 0);

  const atkPercent = 1 + atkStacks * 0.12 + atkPercentFromBuildings;
  const maxHpPercent = 1 + hpStacks * 0.12 + maxHpPercentFromBuildings;
  const speedPercent = 1 + speedStacks * 0.08;
  atkSpeed *= 1 + (st["passive_attack_speed"] ?? 0) * 0.15;
  armor += armorStacks * 2;

  let finalAtk = atk * atkPercent;
  const finalMaxHp = roundHalfUp(maxHpRaw * maxHpPercent);
  let finalSpeed = speed * speedPercent;
  if (cap.speed) finalSpeed = Math.min(cap.speed, finalSpeed);
  if (cap.atkSpeed) atkSpeed = Math.min(cap.atkSpeed, atkSpeed);

  const chainStacks = st["passive_chain_lightning"] ?? 0;
  const panel: Panel = {
    ...EMPTY_PANEL,
    maxHp: finalMaxHp,
    atk: Math.max(1, roundHalfUp(finalAtk)),
    atkSpeed,
    speed: Math.round(finalSpeed),
    range: base.base.range,
    armor: Math.round(armor),
    critChance: Math.min(0.75, crit + (st["passive_crit"] && !st["upgrade_crit_chance"] ? st["passive_crit"] * 0.07 : critChanceStacks * 0.025)),
    critDamage: 2.0 + critDamageStacks * 0.10,
    hpRegen: hpRegenStacks * 4,
    radius: base.base.radius,
    lifesteal: st["passive_lifesteal"] && !st["upgrade_lifesteal"] ? st["passive_lifesteal"] * 0.06 : lifestealStacks * 0.015,
    bounce: st["passive_bounce"] ?? 0,
    thornsFlat: (st["passive_thorns"] ?? 0) * 8,
    thornsRatio: (st["passive_thorns"] ?? 0) * 0.15,
    expGainPercent: (st["upgrade_ember_siphon"] ?? 0) * 0.15,
    goldGainPercent: (st["upgrade_coin_magnet"] ?? 0) * 0.12,
    pickupRadiusAdd: (st["upgrade_coin_magnet"] ?? 0) * 40,
    chainChance: chainStacks > 0 ? 0.25 + chainStacks * 0.15 : 0,
    chainTargets: chainStacks > 0 ? 2 + chainStacks : 0,
    chainCoef: 0.6,
    chainSearchRadius: 250,
    multishot: st["passive_multishot"] ?? 0,
    pierceAdd: st["passive_pierce"] ?? 0,
    cooldownReduction: Math.min(0.70, st["passive_cooldown"] && !st["upgrade_cooldown"] ? st["passive_cooldown"] * 0.12 : cdrStacks * 0.02),
    frostSlow: (st["passive_frost_touch"] ?? 0) * 0.18,
    killExplode: (st["passive_ember_explosion"] ?? 0) * 0.45,
    waveShield: (st["passive_shield_regen"] ?? 0) * 25,
    executeBonus: (st["passive_execute"] ?? 0) * 0.25,
  };
  return panel;
}

/** Build a monster panel scaled by wave multipliers and commander unit level. */
export function deriveMonsterPanel(
  cfg: MonsterCfg,
  waveHpMul: number,
  waveAtkMul: number,
  unitUpLevel: number,
  commanderMul?: { hpMul: number; atkMul: number }[],
): Panel {
  const s = cfg.stats;
  let hp = s.baseHp * waveHpMul;
  let atk = s.atk * waveAtkMul;
  if (commanderMul && commanderMul[unitUpLevel]) {
    hp *= commanderMul[unitUpLevel].hpMul;
    atk *= commanderMul[unitUpLevel].atkMul;
  }
  return {
    ...EMPTY_PANEL,
    maxHp: Math.max(1, roundHalfUp(hp)),
    atk: Math.max(1, roundHalfUp(atk)),
    speed: s.speed,
    range: s.range,
    armor: s.armor ?? 0,
    critChance: 0.05,
    radius: s.radius ?? 12,
  };
}
