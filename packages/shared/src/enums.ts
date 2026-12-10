/**
 * Whitelisted enums mirrored from design/network-contract.json (`enums`).
 * String unions plus readonly arrays for server-side whitelist checks.
 */

export type Mode = "solo" | "duo" | "trio" | "pvp";
export const ALL_MODES: readonly Mode[] = ["solo", "duo", "trio", "pvp"];

export type Phase =
  | "lobby"
  | "playing"
  | "intermission"
  | "upgrade"
  | "shop"
  | "camp_hub"
  | "gameover"
  | "pvp_prep"
  | "pvp_round_end";
export const ALL_PHASES: readonly Phase[] = [
  "lobby",
  "playing",
  "intermission",
  "upgrade",
  "shop",
  "camp_hub",
  "gameover",
  "pvp_prep",
  "pvp_round_end",
];

export type Role = "hero";
export const ALL_ROLES: readonly Role[] = ["hero"];

export type EntityKind = "hero" | "monster" | "drop";
export const ALL_ENTITY_KINDS: readonly EntityKind[] = ["hero", "monster", "drop"];

export type Team = "hero" | "enemy";
export const ALL_TEAMS: readonly Team[] = ["hero", "enemy"];

export type EntityStateValue = "idle" | "move" | "attack" | "skill" | "dead";
export const ALL_ENTITY_STATES: readonly EntityStateValue[] = [
  "idle",
  "move",
  "attack",
  "skill",
  "dead",
];

export type Winner = "" | "heroes" | "defeat";
export type EndReason =
  | ""
  | "all_heroes_dead"
  | "quit";

export function isOneOf<T extends string>(
  values: readonly T[],
  candidate: unknown,
): candidate is T {
  return typeof candidate === "string" && (values as readonly string[]).includes(candidate);
}
