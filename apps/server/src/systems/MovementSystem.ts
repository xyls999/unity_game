import { MAP_BOUNDS } from "@echoes/shared";
import type { RuntimeEntity } from "../state/Runtime";
import type { World, Obstacle } from "../state/World";
import type { MatchRoom } from "../rooms/MatchRoom";
import type { TickContext } from "./types";

/**
 * Authoritative movement integration (architecture §5.1, ADR-0002).
 * Heroes send a held direction intent; monsters steer via AI state. The
 * server integrates position, slides around circle obstacles, separates
 * overlapping entities and writes the authoritative x/y.
 */
export class MovementSystem {
  update(ctx: TickContext): void {
    this.apply(ctx);
  }

  apply(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    for (const entity of world.entities.values()) {
      if (entity.state === "dead") continue;
      const mvx = (entity.stateData.moveX as number) ?? 0;
      const mvy = (entity.stateData.moveY as number) ?? 0;
      if (mvx === 0 && mvy === 0) continue;

      const stunned = entity.buffs.some((b) => b.type === "stun" || b.type === "immobilize");
      if (stunned) continue;
      let slowMax = 0;
      for (const b of entity.buffs) {
        if (b.type === "slow" || b.type === "entangle") slowMax = Math.max(slowMax, b.value);
      }
      const speedMul = Math.max(0.25, 1 - slowMax);
      const isBulletTime = world.bulletTimeTimer > 0 && entity.kind === "monster";
      const bulletTimeMul = isBulletTime ? 0.25 : 1.0;

      // Tactical AI sprint boost (+60% speed for 1.5s) and speed buffs
      let speedBuffMul = 1.0;
      for (const b of entity.buffs) {
        if (b.type === "speedMul" || b.type === "sprint") {
          speedBuffMul *= b.value;
        }
      }
      if (Number(entity.stateData.sprintUntil ?? 0) > ctx.tick) {
        if (!entity.buffs.some((b) => b.type === "sprint")) {
          speedBuffMul *= 1.6;
        }
      }

      const mag = Math.hypot(mvx, mvy);
      const nx = mvx / mag;
      const ny = mvy / mag;
      const guardMul = entity.stateData.isGuarding ? 0.5 : 1.0;
      const isLeaping = Boolean(entity.stateData.isLeaping);
      const rawSpeed = isLeaping
        ? Number(entity.stateData.leapSpeed ?? 720)
        : Number(entity.stateData.speedOverride ?? entity.panel.speed);
      const speed = rawSpeed * speedMul * speedBuffMul * guardMul * bulletTimeMul;
      let nextX = entity.x + nx * speed * dtSec;
      let nextY = entity.y + ny * speed * dtSec;

      // Obstacle circle collision: slide along the tangent, never pass through.
      for (const ob of world.obstacles) {
        const d = Math.hypot(nextX - ob.x, nextY - ob.y);
        const minD = ob.r + entity.radius;
        if (d < minD) {
          const pushX = (nextX - ob.x) / (d || 1);
          const pushY = (nextY - ob.y) / (d || 1);
          nextX = ob.x + pushX * minD;
          nextY = ob.y + pushY * minD;
        }
      }

      const clamped = clamp(nextX, nextY);
      entity.x = clamped.x;
      entity.y = clamped.y;
      entity.state = "move";
    }

    this.separate(world);
  }

  /** Pairwise separation; each entity resolves at most a few pairs per tick. */
  private separate(world: World): void {
    const list = [...world.entities.values()].filter((e) => e.state !== "dead");
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      let pairs = 0;
      for (let j = i + 1; j < list.length; j++) {
        if (pairs >= 4) break;
        const b = list[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = a.radius + b.radius;
        if (d < minD && d > 1e-4) {
          const overlap = (minD - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
          pairs++;
        }
      }
    }
  }
}

function clamp(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(MAP_BOUNDS.maxX, Math.max(MAP_BOUNDS.minX, x)),
    y: Math.min(MAP_BOUNDS.maxY, Math.max(MAP_BOUNDS.minY, y)),
  };
}

export function obstacleBlocksProjectile(world: World, x: number, y: number, radius: number): boolean {
  for (const ob of world.obstacles) {
    if (Math.hypot(x - ob.x, y - ob.y) < ob.r + radius) return true;
  }
  return false;
}

export type { MatchRoom, Obstacle };
