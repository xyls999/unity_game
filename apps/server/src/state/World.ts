import { MAP_BOUNDS } from "@echoes/shared";
import type { RuntimeEntity, Team } from "./Runtime";

export interface Obstacle {
  x: number;
  y: number;
  r: number;
  kind: string;
}

export interface Projectile {
  id: string;
  kind: string;
  sourceId: string;
  team: Team;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  pierce: number;
  hitRadius: number;
  lifeSec: number;
  coef: number;
  skillId: string;
  bounced: number;
  hitIds: Set<string>;
  extra: Record<string, unknown>;
}

export interface GroundZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  dps: number;
  durationSec: number;
  skillId?: string;
  delaySec?: number;
  pulseSec?: number;
  untilPulse?: number;
  kind: string;
  team: Team;
  sourceId: string;
}

export interface Trap {
  id: string;
  kind: "mine" | "totem" | "briar_trap" | "turret";
  x: number;
  y: number;
  lifeSec: number;
  triggerRadius: number;
  sourceId: string;
  skillId: string;
  state: Record<string, unknown>;
}

export interface Telegraph {
  id: string;
  skillId: string;
  sourceId: string;
  team: Team;
  shape: string;
  params: Record<string, unknown>;
  resolveTick: number;
}

export interface PendingUnit {
  entityId: string;
  typeId: string;
  lane: number;
  slotIndex: number;
  x: number;
  y: number;
}

/** Minimal LCG per balance.json.rng; same seed reproduces the same draws. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (this.s * 1664525 + 1013904223) % 2147483648;
    return this.s / 2147483648;
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
}

let worldCounter = 0;

/**
 * Shared mutable simulation world. Held by the room; systems read/write it
 * during the fixed tick. Schema entities are the broadcast mirror of this.
 */
export class World {
  entities = new Map<string, RuntimeEntity>();
  obstacles: Obstacle[] = [];
  projectiles: Projectile[] = [];
  zones: GroundZone[] = [];
  traps: Trap[] = [];
  telegraphs: Telegraph[] = [];

  rng: Rng;
  biome = "";
  wave = 0;
  bulletTimeTimer = 0;

  constructor(seed: number) {
    this.rng = new Rng(seed);
  }

  addObstacles(obstacles: Obstacle[]): void {
    this.obstacles = obstacles;
  }

  heroEntities(): RuntimeEntity[] {
    return [...this.entities.values()].filter((e) => e.kind === "hero");
  }

  monsterEntities(): RuntimeEntity[] {
    return [...this.entities.values()].filter((e) => e.kind === "monster");
  }

  byTeam(team: Team): RuntimeEntity[] {
    return [...this.entities.values()].filter((e) => e.team === team);
  }

  /** Hard ceiling: never exceed 300 concurrent monsters. */
  monsterCount(): number {
    return this.monsterEntities().length;
  }

  static nextId(prefix: string): string {
    worldCounter += 1;
    return `${prefix}-${Date.now().toString(36)}-${worldCounter}`;
  }
}

/** Clamp a point inside the world bounding box. */
export function clampToWorld(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(MAP_BOUNDS.maxX, Math.max(MAP_BOUNDS.minX, x)),
    y: Math.min(MAP_BOUNDS.maxY, Math.max(MAP_BOUNDS.minY, y)),
  };
}
