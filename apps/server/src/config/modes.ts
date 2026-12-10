import type { Mode } from "@echoes/shared";

/**
 * Slot layout per mode (architecture §6.1, §8).
 * Hero slots are indices 0..heroes-1; the commander slot follows.
 */
export interface ModeLayout {
  heroes: number;
  /** Total human slots required before the match may start. */
  requiredSlots: number;
}

export const MODE_LAYOUT: Record<Mode, ModeLayout> = {
  solo: { heroes: 1, requiredSlots: 1 },
  duo: { heroes: 2, requiredSlots: 2 },
  trio: { heroes: 3, requiredSlots: 3 },
  pvp: { heroes: 2, requiredSlots: 2 },
};

/**
 * Placeholder hero class catalog for the network base.
 * Real classes come from config/heroes.json loaded read-only at boot.
 */
export const HERO_CLASS_CATALOG: readonly string[] = [
  "hero_warrior",
  "hero_assassin",
  "hero_ranger",
  "hero_mage",
];
