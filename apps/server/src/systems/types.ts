import type { RoomState } from "@echoes/shared";
import type { World } from "../state/World";
import type { ConfigDatabase } from "../config/ConfigDatabase";
import type { MatchRoom } from "../rooms/MatchRoom";

/** A validated movement intent queued by a hero session for the next tick. */
export interface MoveIntent {
  seq: number;
  dirX: number;
  dirY: number;
  held: boolean;
}

/** A validated client action queued for the next simulation tick. */
export interface PendingCast {
  seq: number;
  sessionId: string;
  kind: string;
  skillId?: string;
  targetX?: number;
  targetY?: number;
  charged?: boolean;
  payload?: Record<string, unknown>;
}

/** Per-tick system contract. Systems are inserted into the fixed-tick order. */
export interface TickSystem {
  readonly name?: string;
  update(ctx: TickContext): void;
}

export interface TickContext {
  state: RoomState;
  /** Authoritative current tick counter (already incremented this tick). */
  tick: number;
  /** Tick length in seconds. */
  dtSec: number;
  world: World;
  config: ConfigDatabase;
  room: MatchRoom;
}
