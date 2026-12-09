import { expToNext } from "./formulas";
import type { ConfigDatabase, UpgradeCfg } from "../config/ConfigDatabase";
import type { RuntimeEntity } from "../state/Runtime";
import type { PlayerState } from "@echoes/shared";

/**
 * Level-up loop: exp curve, weighted three-choice offers, stack caps and
 * modifier application. The server rolls the offers; the client only renders
 * and forwards the chosen id.
 */
export class UpgradeSystem {
  /** Add exp to a hero, applying exp-gain bonus; returns level-ups queued. */
  static gainExp(config: ConfigDatabase, hero: RuntimeEntity, player: PlayerState, amount: number): number {
    const bonus = 1 + hero.panel.expGainPercent;
    player.exp += Math.round(amount * bonus);
    let levelUps = 0;
    while (player.exp >= expToNext(player.level)) {
      player.exp -= expToNext(player.level);
      player.level += 1;
      levelUps += 1;
    }
    if (levelUps > 0) {
      hero.level = player.level;
      hero.hp = Math.min(hero.maxHp, hero.hp + Math.round(hero.maxHp * 0.3));
    }
    return levelUps;
  }

  /** Weighted roll of three distinct eligible offers. */
  static rollOffers(config: ConfigDatabase, stacks: Record<string, number>, rng: () => number): string[] {
    const eligible: UpgradeCfg[] = [];
    for (const u of config.upgrades.values()) {
      const owned = stacks[u.id] ?? 0;
      if (owned >= u.maxStack) continue;
      eligible.push(u);
    }
    const offers: string[] = [];
    const pool = [...eligible];
    while (offers.length < 3 && pool.length > 0) {
      const total = pool.reduce((s, u) => s + u.weight, 0);
      let roll = rng() * total;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) {
        roll -= pool[i].weight;
        if (roll <= 0) {
          idx = i;
          break;
        }
      }
      offers.push(pool[idx].id);
      pool.splice(idx, 1);
    }
    return offers;
  }

  /** Record a purchased/picked upgrade onto the player state. */
  static applyUpgrade(player: PlayerState, upgradeId: string): void {
    const current = player.stackCounts.get(upgradeId) ?? 0;
    player.stackCounts.set(upgradeId, current + 1);
    if (!player.selectedUpgrades.includes(upgradeId)) {
      player.selectedUpgrades.push(upgradeId);
    }
  }
}
