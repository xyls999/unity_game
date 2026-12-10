import type { MatchRoom } from "../rooms/MatchRoom";
import type { RuntimeEntity } from "../state/Runtime";
import type { PlayerState } from "@echoes/shared";
import { roundHalfUp, attributePrice } from "./formulas";

export { attributePrice };

export interface BuyResult {
  ok: boolean;
  code?: string;
  message?: string;
}

/** Definition for expanded 100-wave shop attributes. */
export interface AttributeUpgradeDef {
  id: string;
  name_zh: string;
  name_en: string;
  basePrice: number;
  maxStack: number;
  statKey: string;
  perStack: string;
  description_zh: string;
  aliases?: string[];
}

/**
 * 9 Authoritative core attributes for 100-wave escalating shop economy.
 * All attributes expand to 30 max stacks with progressive pricing:
 * price = round(basePrice * (1.25 ^ ownedStacks))
 */
export const ATTRIBUTE_UPGRADES_CATALOG: AttributeUpgradeDef[] = [
  {
    id: "upgrade_vigor",
    name_zh: "体魄淬炼",
    name_en: "MAX HP",
    basePrice: 50,
    maxStack: 30,
    statKey: "maxHp",
    perStack: "+12%",
    description_zh: "提升英雄最大生命值，增强生存容错",
    aliases: ["upgrade_max_hp"],
  },
  {
    id: "upgrade_attack",
    name_zh: "力量锻铸",
    name_en: "MIGHT FORGE",
    basePrice: 50,
    maxStack: 30,
    statKey: "atk",
    perStack: "+12%",
    description_zh: "强化基础攻击力与全技能输出威力",
    aliases: ["upgrade_atk"],
  },
  {
    id: "upgrade_armor",
    name_zh: "重装坚甲",
    name_en: "ARMOR REINFORCE",
    basePrice: 50,
    maxStack: 30,
    statKey: "armor",
    perStack: "+2",
    description_zh: "加固基础护甲减免，抵御深渊重击",
    aliases: ["upgrade_iron_armor", "upgrade_defense"],
  },
  {
    id: "upgrade_fleet_boots",
    name_zh: "迅影之靴",
    name_en: "FLEET BOOTS",
    basePrice: 50,
    maxStack: 30,
    statKey: "speed",
    perStack: "+8%",
    description_zh: "提升移动速度与战场走位拉扯身法",
    aliases: ["upgrade_speed", "upgrade_move_speed"],
  },
  {
    id: "upgrade_crit_chance",
    name_zh: "致命准星",
    name_en: "CRIT CHANCE",
    basePrice: 50,
    maxStack: 30,
    statKey: "critChance",
    perStack: "+2.5%",
    description_zh: "提升普攻与战技触发暴击几率",
    aliases: ["passive_crit"],
  },
  {
    id: "upgrade_crit_damage",
    name_zh: "暴伤裂解",
    name_en: "CRIT DAMAGE",
    basePrice: 50,
    maxStack: 30,
    statKey: "critDamage",
    perStack: "+10%",
    description_zh: "大幅提升暴击命中时造成的伤害倍率",
    aliases: ["passive_crit_damage"],
  },
  {
    id: "upgrade_lifesteal",
    name_zh: "猩红汲取",
    name_en: "LIFESTEAL",
    basePrice: 50,
    maxStack: 30,
    statKey: "lifesteal",
    perStack: "+1.5%",
    description_zh: "造成伤害时按比例汲取生命恢复英雄自身",
    aliases: ["passive_lifesteal"],
  },
  {
    id: "upgrade_hp_regen",
    name_zh: "生命涌动",
    name_en: "HP REGEN",
    basePrice: 50,
    maxStack: 30,
    statKey: "hpRegen",
    perStack: "+4 HP/2s",
    description_zh: "持续周期性自愈恢复英雄生命值",
    aliases: ["passive_hp_regen"],
  },
  {
    id: "upgrade_cooldown",
    name_zh: "秘法急速",
    name_en: "COOLDOWN REDUCTION",
    basePrice: 50,
    maxStack: 30,
    statKey: "cooldownReduction",
    perStack: "+2%",
    description_zh: "缩减主动技能与终极战技冷却等待时间",
    aliases: ["passive_cooldown"],
  },
];

/**
 * Camp shop: three shelves (active items / passives / attributes), six
 * persistent buildings and class-change ascension. Every purchase is settled
 * on the server and actually changes hero stats, skills or building levels.
 */
export class ShopSystem {
  /** Progressive price formula: price = round(basePrice * (1.25 ^ ownedStacks)) */
  static computeAttributePrice(basePrice: number, ownedStacks: number): number {
    return attributePrice(basePrice, ownedStacks);
  }

  catalog(room: MatchRoom, player: PlayerState) {
    const config = room.config;

    const classChanges = config.shopClassChanges
      .filter((c) => {
        const base = config.heroBase(player.heroClass);
        return c.from === player.heroClass || Boolean(base?.advanced.includes(c.entryId));
      })
      .map((c) => {
        const bLevel = !room.firstActOnly && c.discountBuilding ? player.buildingLevels.get(c.discountBuilding) ?? 0 : 0;
        const discount = Math.min(0.6, bLevel * (c.discountPercentPerLevel ?? 0));
        const price = roundHalfUp(c.price * (1 - discount));
        const available = Boolean(config.heroBase(player.heroClass));
        return {
          id: c.entryId,
          name: c.name_zh,
          from: c.from,
          price: c.price,
          discountedPrice: price,
          discount: roundHalfUp(discount * 100),
          available,
        };
      });

    const baseClass = config.heroBase(player.heroClass) ? player.heroClass : (config.heroAdv(player.heroClass)?.from ?? "hero_warrior");
    const baseInfo = config.heroBase(baseClass);
    const advInfo = config.heroAdv(player.heroClass);

    const baseSkills = (baseInfo?.activeSkills ?? []).map((sid, idx) => {
      const sCfg = config.skill(sid);
      const isUlt = sid.includes("ult");
      const hotkey = ["Q", "E", "R"][idx] ?? "F";
      const price = isUlt ? 150 : 60 + idx * 30;
      const nameZh = sCfg?.name_zh ?? sid;
      const nameEn = sCfg?.name_en ?? sid;
      return {
        id: sid,
        name: `[${hotkey}] ${nameZh}`,
        name_en: `[${hotkey}] ${nameEn}`,
        price,
        owned: player.ownedItems.includes(sid),
        cooldownSec: sCfg?.cooldownSec ?? 5,
        skillId: sid,
      };
    });

    const advSkills = advInfo ? (advInfo.activeSkills ?? []).map((sid, idx) => {
      const sCfg = config.skill(sid);
      const isUlt = sid.includes("ult");
      const hotkey = ["F", "C", "V"][idx] ?? "Z";
      const price = isUlt ? 220 : 120 + idx * 40;
      const nameZh = sCfg?.name_zh ?? sid;
      const nameEn = sCfg?.name_en ?? sid;
      return {
        id: sid,
        name: `[${hotkey}·高阶] ${nameZh}`,
        name_en: `[${hotkey}·ADV] ${nameEn}`,
        price,
        owned: player.ownedItems.includes(sid),
        cooldownSec: sCfg?.cooldownSec ?? 6,
        skillId: sid,
      };
    }) : [];

    const activeItems = [...baseSkills, ...advSkills];

    // Build the 9 core attribute upgrades (expanded to 30 stacks, progressive price formula)
    const attributeUpgrades = ATTRIBUTE_UPGRADES_CATALOG.map((def) => {
      const cfgItem = config.shopAttributeUpgrades.find(
        (i) => String(i.upgradeId ?? i.entryId) === def.id || (def.aliases && def.aliases.includes(String(i.upgradeId ?? i.entryId)))
      );
      const uid = def.id;
      let owned = player.stackCounts.get(uid) ?? 0;
      if (owned === 0 && def.aliases) {
        for (const alias of def.aliases) {
          const count = player.stackCounts.get(alias) ?? 0;
          if (count > 0) {
            owned = count;
            break;
          }
        }
      }
      const basePrice = cfgItem?.basePrice !== undefined
        ? Number(cfgItem.basePrice)
        : (cfgItem?.price !== undefined ? Number(cfgItem.price) : def.basePrice);
      const maxStack = Number(cfgItem?.maxStack ?? def.maxStack ?? 30);
      const price = attributePrice(basePrice, owned);
      const name = String(cfgItem?.name_zh ?? def.name_zh);
      const name_en = String((cfgItem as Record<string, unknown> | undefined)?.name_en ?? def.name_en);

      return {
        id: uid,
        name,
        name_en,
        basePrice,
        price,
        owned,
        maxStack,
        statKey: def.statKey,
        perStack: def.perStack,
        description: def.description_zh,
      };
    });

    // Support any custom or legacy attribute upgrades present in config
    const coreIds = new Set<string>();
    for (const d of ATTRIBUTE_UPGRADES_CATALOG) {
      coreIds.add(d.id);
      if (d.aliases) for (const a of d.aliases) coreIds.add(a);
    }
    const extraUpgrades = config.shopAttributeUpgrades
      .filter((item) => {
        const id = String(item.upgradeId ?? item.entryId);
        return !coreIds.has(id);
      })
      .map((item) => {
        const uid = String(item.upgradeId ?? item.entryId);
        const owned = player.stackCounts.get(uid) ?? 0;
        const basePrice = item.basePrice !== undefined
          ? Number(item.basePrice)
          : (item.price !== undefined ? Number(item.price) : 50);
        const maxStack = Number(item.maxStack ?? 30);
        const price = attributePrice(basePrice, owned);
        return {
          id: uid,
          name: String(item.name_zh ?? uid),
          name_en: String((item as Record<string, unknown>).name_en ?? item.name_zh ?? uid),
          basePrice,
          price,
          owned,
          maxStack,
        };
      });

    const allAttributeUpgrades = [...attributeUpgrades, ...extraUpgrades];

    const heroClass = player.heroClass ?? "hero_warrior";
    const isW = heroClass.includes("warrior") || heroClass.includes("paladin") || heroClass.includes("berserker");
    const isA = heroClass.includes("assassin") || heroClass.includes("nightblade");
    const isR = heroClass.includes("ranger") || heroClass.includes("windwalker") || heroClass.includes("starfall");
    const isM = heroClass.includes("mage") || heroClass.includes("priest") || heroClass.includes("warlock");

    const classPassiveDefs = isW
      ? [
          { id: "passive_warrior_cleave", upgradeId: "passive_thorns", name_zh: "巨刃狂岚", name_en: "Greatsword Cleave", desc: "普攻挥砍范围 +35°，攻击距离 +25px，蓄力击飞强化", price: 80, maxStack: 3 },
          { id: "passive_warrior_frenzy", upgradeId: "upgrade_attack", name_zh: "千钧重锋", name_en: "Heavy Frenzy", desc: "挥剑攻速 +25%，蓄力重击蓄力时间缩短 35%", price: 85, maxStack: 3 },
          { id: "passive_warrior_thorns", upgradeId: "passive_thorns", name_zh: "荆棘重甲", name_en: "Spiked Fortress", desc: "受击反震 18 点固伤 + 25% 伤害反弹，格挡反击增伤", price: 75, maxStack: 3 },
          { id: "passive_warrior_bulwark", upgradeId: "passive_shield_regen", name_zh: "不屈圣壁", name_en: "Unyielding Bulwark", desc: "格挡与蓄力全程霸体免控，重击附带击退眩晕", price: 90, maxStack: 3 },
          { id: "passive_warrior_lifesteal", upgradeId: "passive_lifesteal", name_zh: "狂战血誓", name_en: "Berserk Lifesteal", desc: "近战命中吸血 +8%，残血时吸血效果翻倍", price: 85, maxStack: 3 },
        ]
      : isA
      ? [
          { id: "passive_assassin_backstab", upgradeId: "passive_execute", name_zh: "幽魂背刺", name_en: "Shadow Backstab", desc: "从敌人背后攻击触发 100% 暴击并造成 3.5× 处决伤害", price: 90, maxStack: 3 },
          { id: "passive_assassin_cd_reset", upgradeId: "upgrade_attack", name_zh: "疾影绝杀", name_en: "Fatal Reset", desc: "击杀敌人 50% 概率瞬间刷新所有技能 CD", price: 95, maxStack: 3 },
          { id: "passive_assassin_stealth_mastery", upgradeId: "upgrade_fleet_boots", name_zh: "虚空匿影", name_en: "Void Shimmer", desc: "大招隐身时长延长 +3 秒，潜行状态移速 +60%", price: 85, maxStack: 3 },
          { id: "passive_assassin_stamina_refund", upgradeId: "upgrade_fleet_boots", name_zh: "影步连环", name_en: "Stamina Cascade", desc: "每次暴击或处决立即返还 1 格体力，支持无缝连闪", price: 80, maxStack: 3 },
          { id: "passive_assassin_bleed", upgradeId: "passive_execute", name_zh: "双生剧毒", name_en: "Venomous Daggers", desc: "普攻双刺附加每秒 15 点剧毒撕裂流血，持续 3 秒", price: 75, maxStack: 3 },
        ]
      : isR
      ? [
          { id: "passive_ranger_multishot", upgradeId: "passive_multishot", name_zh: "万剑归宗", name_en: "Ethereal Multishot", desc: "普攻与飞剑额外分裂 +2 柄独立剑气，散射成扇面", price: 95, maxStack: 3 },
          { id: "passive_ranger_bounce", upgradeId: "passive_bounce", name_zh: "疾风剑弹", name_en: "Gale Blade Bounce", desc: "剑气命中后额外向周围敌怪弹射 +2 次，扫荡成片怪群", price: 85, maxStack: 3 },
          { id: "passive_ranger_pierce", upgradeId: "passive_pierce", name_zh: "破虚穿甲", name_en: "Piercing Shard", desc: "重击光剑穿透所有敌人，并撕裂命中目标 35% 护甲", price: 80, maxStack: 3 },
          { id: "passive_ranger_kiting", upgradeId: "upgrade_fleet_boots", name_zh: "风行羽步", name_en: "Windrunner Step", desc: "翻滚冲刺距离 +40px，翻滚后 2 秒内移速 +35%", price: 75, maxStack: 3 },
          { id: "passive_ranger_crit", upgradeId: "passive_crit", name_zh: "鹰眼狙杀", name_en: "Eagle Eye Snipe", desc: "暴击率 +18%，远距离（>200px）伤害提升 +40%", price: 85, maxStack: 3 },
        ]
      : [
          { id: "passive_mage_chain", upgradeId: "passive_chain_lightning", name_zh: "雷霆狂涌", name_en: "Lightning Surge", desc: "持续雷电长按连锁目标 +3 个，电弧传播范围 +120px", price: 90, maxStack: 3 },
          { id: "passive_mage_surge", upgradeId: "upgrade_attack", name_zh: "奥术源泉", name_en: "Arcane Core", desc: "法术纯伤害强度 +40%，雷电暴击几率 +20%", price: 95, maxStack: 3 },
          { id: "passive_mage_frost", upgradeId: "passive_frost_touch", name_zh: "极寒结界", name_en: "Blizzard Frost", desc: "雷电与法术附带 35% 极寒冰冻与范围减速", price: 80, maxStack: 3 },
          { id: "passive_mage_cooldown", upgradeId: "passive_cooldown", name_zh: "时间沙漏", name_en: "Chronos Hourglass", desc: "技能与大招天基流星冷却缩减 +25%", price: 85, maxStack: 3 },
          { id: "passive_mage_arcane_bounce", upgradeId: "passive_bounce", name_zh: "电弧折射", name_en: "Arcane Refraction", desc: "雷电在敌人间反复折射产生感电爆破，范围 100px", price: 80, maxStack: 3 },
        ];

    const passiveItems = classPassiveDefs.map((item) => {
      const uid = String(item.upgradeId ?? item.id);
      const owned = player.stackCounts.get(uid) ?? player.stackCounts.get(item.id) ?? 0;
      const maxStack = item.maxStack ?? 3;
      const basePrice = item.price ?? 80;
      const price = basePrice + 20 * owned;
      return {
        id: item.id,
        upgradeId: uid,
        name: item.name_zh,
        name_en: item.name_en,
        desc: item.desc,
        price,
        owned,
        maxStack,
      };
    });

    return {
      activeItems,
      passiveItems,
      attributeUpgrades: allAttributeUpgrades,
      buildings: [],
      classChanges,
    };
  }

  buy(room: MatchRoom, player: PlayerState, hero: RuntimeEntity, kind: string, entryId: string): BuyResult {
    if (room.state.phase !== "shop") {
      return { ok: false, code: "NOT_IN_PHASE", message: "只能在营地购买" };
    }

    if (kind === "active") {
      const catalog = this.catalog(room, player);
      const catItem = catalog.activeItems.find((i) => i.id === entryId);
      const item = room.config.shopActiveItems.find((i) => String(i.entryId) === entryId);
      const skill = room.config.skill(entryId);
      if (!catItem && !item && !skill) return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "未知道具或战技" };
      if (player.ownedItems.includes(entryId)) {
        return { ok: false, code: "NOT_IN_PHASE", message: "该战技或道具已掌握" };
      }
      const price = catItem ? catItem.price : (item ? Number(item.price) : (entryId.includes("ult") ? 150 : 60));
      if (player.heroGold < price) return { ok: false, code: "INSUFFICIENT_FUNDS", message: "金币不足" };
      player.heroGold -= price;
      player.ownedItems.push(entryId);
      const skillId = catItem ? catItem.skillId : (item ? String(item.skillId ?? "") : entryId);
      if (skillId && !(hero.stateData.extraSkills as string[])?.includes(skillId)) {
        (hero.stateData.extraSkills as string[] | undefined) ?? (hero.stateData.extraSkills = []);
        (hero.stateData.extraSkills as string[]).push(skillId);
      }
      room.recomputeHeroPanel(hero);
      return { ok: true };
    }

    if (kind === "attribute") {
      const def = ATTRIBUTE_UPGRADES_CATALOG.find(
        (a) => a.id === entryId || a.aliases?.includes(entryId)
      );
      const cfgItem = room.config.shopAttributeUpgrades.find(
        (i) => String(i.upgradeId ?? i.entryId) === entryId || (def?.aliases && def.aliases.includes(String(i.upgradeId ?? i.entryId)))
      );
      if (!def && !cfgItem) {
        return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "未知强化" };
      }

      const canonicalId = def?.id ?? entryId;
      const aliasKeys = def?.aliases ?? [];
      let owned = player.stackCounts.get(canonicalId) ?? 0;
      if (owned === 0 && aliasKeys.length > 0) {
        for (const alias of aliasKeys) {
          const cnt = player.stackCounts.get(alias) ?? 0;
          if (cnt > 0) {
            owned = cnt;
            break;
          }
        }
      }

      const maxStack = Number(cfgItem?.maxStack ?? def?.maxStack ?? 30);
      if (owned >= maxStack) {
        return { ok: false, code: "NOT_IN_PHASE", message: "已达叠加上限" };
      }

      const basePrice = Number(cfgItem?.basePrice ?? cfgItem?.price ?? def?.basePrice ?? 50);
      const price = attributePrice(basePrice, owned);
      if (player.heroGold < price) {
        return { ok: false, code: "INSUFFICIENT_FUNDS", message: "金币不足" };
      }

      player.heroGold -= price;
      const nextCount = owned + 1;
      player.stackCounts.set(canonicalId, nextCount);
      if (entryId !== canonicalId) {
        player.stackCounts.set(entryId, nextCount);
      }
      if (!player.selectedUpgrades.includes(canonicalId)) {
        player.selectedUpgrades.push(canonicalId);
      }
      if (entryId !== canonicalId && !player.selectedUpgrades.includes(entryId)) {
        player.selectedUpgrades.push(entryId);
      }
      room.recomputeHeroPanel(hero);
      return { ok: true };
    }

    if (kind === "passive") {
      const item = room.config.shopPassiveItems.find((i) => String(i.upgradeId) === entryId || String(i.entryId) === entryId);
      if (!item) return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "未知强化" };
      const uid = String(item.upgradeId ?? entryId);
      const owned = player.stackCounts.get(uid) ?? 0;
      const maxStack = Number(item.maxStack ?? room.config.upgrades.get(uid)?.maxStack ?? 5);
      if (owned >= maxStack) return { ok: false, code: "NOT_IN_PHASE", message: "已达叠加上限" };
      const basePrice = item.price !== undefined ? Number(item.price) : 80;
      const price = basePrice + 20 * owned;
      if (player.heroGold < price) return { ok: false, code: "INSUFFICIENT_FUNDS", message: "金币不足" };
      player.heroGold -= price;
      player.stackCounts.set(uid, owned + 1);
      if (!player.selectedUpgrades.includes(uid)) player.selectedUpgrades.push(uid);
      room.recomputeHeroPanel(hero);
      return { ok: true };
    }

    if (kind === "building") {
      if (room.firstActOnly) {
        return { ok: false, code: "ROLE_NOT_ELIGIBLE", message: "复古对决模式已移除建筑升级" };
      }
      const building = room.config.shopBuildings.find((b) => b.entryId === entryId);
      if (!building) return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "未知建筑" };
      const level = player.buildingLevels.get(entryId) ?? building.startingLevel ?? 0;
      if (level >= building.maxLevel) return { ok: false, code: "NOT_IN_PHASE", message: "建筑已满级" };
      const price = building.levelPrices[level];
      if (player.heroGold < price) return { ok: false, code: "INSUFFICIENT_FUNDS", message: "金币不足" };
      player.heroGold -= price;
      player.buildingLevels.set(entryId, level + 1);
      room.recomputeAllHeroPanels();
      return { ok: true };
    }

    if (kind === "classChange") {
      const change = room.config.shopClassChanges.find((c) => c.entryId === entryId);
      if (!change) return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "未知转职" };
      if (!room.config.heroBase(player.heroClass) || change.from !== player.heroClass) {
        return { ok: false, code: "ROLE_NOT_ELIGIBLE", message: "当前职业不满足该转职条件" };
      }
      const price = roundHalfUp(change.price);
      if (player.heroGold < price) return { ok: false, code: "INSUFFICIENT_FUNDS", message: "金币不足" };
      const adv = room.config.heroAdv(entryId);
      if (!adv) return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "转职配置缺失" };
      player.heroGold -= price;
      player.heroClass = entryId;
      hero.typeId = entryId;
      hero.stateData.advanced = true;
      hero.stateData.autoSkill = adv.autoSkill;
      const baseCfg = room.config.heroBase(change.from);
      hero.stateData.activeSkills = [...(baseCfg?.activeSkills ?? []), ...adv.activeSkills];
      room.recomputeHeroPanel(hero);
      return { ok: true };
    }

    return { ok: false, code: "UNKNOWN_CATALOG_ID", message: "未知货架" };
  }
}
