import type { TickContext, TickSystem } from "./types";

/**
 * Economy & passive sustain tick: applies building_apothecary HP regeneration
 * during combat and handles any per-second passive hero effects.
 */
export class EconomySystem implements TickSystem {
  private regenAcc = new Map<string, number>();

  update(ctx: TickContext): void {
    if (ctx.state.phase !== "playing" || ctx.state.paused) return;
    for (const hero of ctx.world.heroEntities()) {
      if (hero.state === "dead" || hero.hp >= hero.maxHp) continue;
      const player = ctx.state.players.get(hero.sessionId);
      if (!player) continue;
      const apothecaryLevel = ctx.room.firstActOnly ? 0 : (player.buildingLevels.get("building_apothecary") ?? 0);
      const regenPerSec = apothecaryLevel * 1.5;
      if (regenPerSec <= 0) continue;
      const acc = (this.regenAcc.get(hero.id) ?? 0) + regenPerSec * ctx.dtSec;
      if (acc >= 1) {
        const heal = Math.floor(acc);
        hero.hp = Math.min(hero.maxHp, hero.hp + heal);
        this.regenAcc.set(hero.id, acc - heal);
      } else {
        this.regenAcc.set(hero.id, acc);
      }
    }
  }
}
