import { Schema, type } from "@colyseus/schema";

/**
 * Persistent entity: heroes, monsters, persistent drops.
 * Ephemeral projectiles and transient damage numbers are NOT schema entities
 * (architecture §6.3 / §11.3). Mirrors contract `state.collections.EntityState`.
 */
export class EntityState extends Schema {
  @type("string") id = "";
  @type("string") kind: string = "";
  /** Catalog key: hero class / monster type / drop id. */
  @type("string") typeId = "";
  @type("string") team: string = "";
  @type("float32") x = 0;
  @type("float32") y = 0;
  @type("int32") hp = 0;
  @type("int32") maxHp = 1;
  @type("int32") level = 1;
  @type("string") state: string = "idle";
  @type("string") targetId = "";
  @type("int32") lastDamageTick = 0;

  // --- Extended view fields ---
  /** Temporary shield pool on top of HP. */
  @type("int32") shield = 0;
  /** Facing unit vector (visual animation / melee sector orientation). */
  @type("float32") facingX = 1;
  @type("float32") facingY = 0;
  /** Collision / render radius in px. */
  @type("int32") radius = 16;
  /** Boss phase id ("P1".."P3"); empty for normal units. */
  @type("string") bossPhase = "";
  /** Stealth / concealment alpha 0..1 (1 = fully visible). */
  @type("float32") visibleAlpha = 1;
}
