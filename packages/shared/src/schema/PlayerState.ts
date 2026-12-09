import { Schema, type, ArraySchema, MapSchema } from "@colyseus/schema";

/**
 * Per-slot player state. Keyed by sessionId in RoomState.players.
 * Mirrors contract `state.collections.PlayerState`.
 */
export class PlayerState extends Schema {
  @type("string") sessionId = "";
  /** Slot index: 0..1 heroes, 2 commander (commander mode). -1 until assigned. */
  @type("int32") slot = -1;
  @type("string") role: string = "";
  /** Catalog key from heroes.json; empty for commander. */
  @type("string") heroClass = "";
  @type("boolean") ready = false;
  @type("boolean") connected = false;
  @type("string") name = "";
  @type("int32") heroGold = 0;
  @type("int32") level = 1;
  @type("int32") exp = 0;
  @type({ array: "string" }) selectedUpgrades = new ArraySchema<string>();

  // --- Extended runtime view fields (architecture §6.3 additions) ---
  @type("int32") kills = 0;
  @type("int32") damageDealt = 0;
  /** Cycle fragments / ember currency carried into camp and boss P3 checks. */
  @type("int32") ember = 0;
  /** Remaining revive charges (duo/commander rules in balance.json). */
  @type("int32") reviveCharges = 0;
  /** Persisted camp building levels: buildingId -> level (cross-run localStorage seed). */
  @type({ map: "int32" }) buildingLevels = new MapSchema<number>();
  /** Stack counts for purchased passives/attributes: upgradeId -> stacks. */
  @type({ map: "int32" }) stackCounts = new MapSchema<number>();
  /** Potion charges: replenished to 3 at start of each wave. */
  @type("int32") potions = 3;
  /** Spacebar dash charges (Warrior: 2, Mage: 1, Ranger: 3, Assassin: 3). */
  @type("int8") staminaCharges = 2;
  @type("int8") maxStaminaCharges = 2;
  @type("float32") staminaRechargeTimer = 0;
  /** Active item skill ids granted by shop purchases. */
  @type({ array: "string" }) ownedItems = new ArraySchema<string>();
}
