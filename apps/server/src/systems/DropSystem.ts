import { dist } from "./formulas";
import type { TickContext } from "./types";
import { RuntimeEntity, nextEntityId } from "../state/Runtime";

/**
 * Drop pickup: gold / exp / cycle fragments persist on the ground, magnet
 * toward the nearest hero inside the pickup radius, then are credited on
 * contact. Drops expire after their lifetime so the field does not fill up.
 */
export class DropSystem {
  update(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    for (const drop of [...world.entities.values()]) {
      if (drop.kind !== "drop") continue;
      const isStaticProp = drop.typeId === "drop_crate" || drop.typeId === "drop_chest";
      if (!isStaticProp) {
        drop.lifeSec -= dtSec;
        if (drop.lifeSec <= 0) {
          world.entities.delete(drop.id);
          continue;
        }
      }
      const hero = nearestHero(ctx, drop.x, drop.y);
      if (!hero) continue;
      const d = dist(drop.x, drop.y, hero.x, hero.y);
      if (!isStaticProp) {
        const pickupRadius = hero.panel.range + hero.panel.pickupRadiusAdd + 180;
        if (d <= pickupRadius) {
          const speed = 680;
          const nx = (hero.x - drop.x) / (d || 1);
          const ny = (hero.y - drop.y) / (d || 1);
          drop.x += nx * speed * dtSec;
          drop.y += ny * speed * dtSec;
        }
        if (d <= hero.panel.radius + drop.radius + 6) {
          this.collect(ctx, hero, drop);
          world.entities.delete(drop.id);
        }
      } else if (d <= hero.panel.radius + drop.radius + 14) {
        this.openProp(ctx, drop);
      }
    }
  }

  openProp(ctx: TickContext, prop: RuntimeEntity): void {
    if (!ctx.world.entities.has(prop.id)) return;
    ctx.world.entities.delete(prop.id);
    const isChest = prop.typeId === "drop_chest";
    ctx.room.emitCombat({
      sourceId: prop.id,
      targetId: "",
      amount: 0,
      crit: isChest,
      kind: "crate_break",
      skillId: prop.typeId,
      x: Math.round(prop.x),
      y: Math.round(prop.y),
    });
    const goldAmt = isChest ? ctx.world.rng.int(18, 32) : ctx.world.rng.int(6, 14);
    const expAmt = isChest ? ctx.world.rng.int(16, 26) : ctx.world.rng.int(6, 12);
    const gDrop = makeDrop("drop_gold", prop.x - 14, prop.y, { gold: goldAmt });
    const eDrop = makeDrop("drop_exp", prop.x + 14, prop.y, { exp: expAmt });
    ctx.world.entities.set(gDrop.id, gDrop);
    ctx.world.entities.set(eDrop.id, eDrop);
    if (isChest || ctx.world.rng.next() < 0.45) {
      const hDrop = makeDrop("drop_heal", prop.x, prop.y + 12, { heal: isChest ? 28 : 16 });
      ctx.world.entities.set(hDrop.id, hDrop);
    }
    if (isChest && ctx.world.rng.next() < 0.6) {
      const emDrop = makeDrop("drop_ember", prop.x, prop.y - 12, { ember: 1 });
      ctx.world.entities.set(emDrop.id, emDrop);
    }
  }

  private collect(ctx: TickContext, hero: RuntimeEntity, drop: RuntimeEntity): void {
    const gold = Number(drop.stateData.gold ?? 0);
    const exp = Number(drop.stateData.exp ?? 0);
    const ember = Number(drop.stateData.ember ?? 0);
    const heal = Number(drop.stateData.heal ?? 0);
    if (gold > 0) ctx.room.addHeroGold(hero, gold);
    if (exp > 0) ctx.room.addHeroExp(hero, exp);
    if (ember > 0) ctx.room.addHeroEmber(hero, ember);
    if (heal > 0) {
      const healed = Math.min(hero.maxHp - hero.hp, heal);
      hero.hp = Math.min(hero.maxHp, hero.hp + heal);
      if (healed > 0) {
        ctx.room.emitCombat({ sourceId: hero.id, targetId: hero.id, amount: Math.round(healed), crit: false, kind: "heal", skillId: "drop_heal" });
      }
    }
    ctx.room.emitDrop({
      dropId: drop.id,
      typeId: drop.typeId,
      x: drop.x,
      y: drop.y,
      gold,
      exp,
      ember,
      heal,
      collectedBy: hero.sessionId,
    });
  }
}

function nearestHero(ctx: TickContext, x: number, y: number): RuntimeEntity | undefined {
  let best: RuntimeEntity | undefined;
  let bestD = Infinity;
  for (const h of ctx.world.heroEntities()) {
    if (h.state === "dead") continue;
    const d = dist(x, y, h.x, h.y);
    if (d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

export function makeDrop(
  typeId: string,
  x: number,
  y: number,
  rewards: { gold?: number; exp?: number; ember?: number; heal?: number },
): RuntimeEntity {
  const isProp = typeId === "drop_crate" || typeId === "drop_chest";
  const drop = new RuntimeEntity({
    id: nextEntityId("drop"),
    kind: "drop",
    typeId,
    team: "hero",
    x,
    y,
    hp: 1,
    maxHp: 1,
    radius: isProp ? 16 : 8,
  });
  drop.lifeSec = isProp ? 9999 : 20;
  drop.stateData.gold = rewards.gold ?? 0;
  drop.stateData.exp = rewards.exp ?? 0;
  drop.stateData.ember = rewards.ember ?? 0;
  drop.stateData.heal = rewards.heal ?? 0;
  return drop;
}
