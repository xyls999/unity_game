import { Schema, type, MapSchema } from "@colyseus/schema";
import { PlayerState } from "./PlayerState";
import { EntityState } from "./EntityState";

/**
 * Authoritative root state broadcast via schema diffs at 20 Hz.
 * Clients mirror read-only; they never write these fields.
 * Mirrors contract `state.root`.
 */
export class RoomState extends Schema {
  @type("string") contractVersion = "";
  @type("string") configVersion = "";
  @type("string") mode: string = "";
  @type("string") phase: string = "lobby";
  @type("int32") wave = 0;
  @type("int32") waveTimer = 0;
  @type("int32") tick = 0;
  @type("string") winner: string = "";
  @type("string") endReason: string = "";
  @type("int32") heroesAlive = 0;
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: EntityState }) entities = new MapSchema<EntityState>();

  // --- Extended match context ---
  /** Active biome id from biomes.json. */
  @type("string") biome = "";
  /** Current boss typeId when a boss wave is active; empty otherwise. */
  @type("string") bossId = "";
  /** Server-side pause flag (mirrors `paused` message). */
  @type("boolean") paused = false;
  /** Human-readable phase reason / banner text for the client HUD. */
  @type("string") banner = "";

  // --- PvP Duel context ---
  @type("int32") pvpRound = 1;
  @type("int32") p1Score = 0;
  @type("int32") p2Score = 0;
  @type("int32") targetScore = 2;
  @type("string") p1SessionId = "";
  @type("string") p2SessionId = "";
}
