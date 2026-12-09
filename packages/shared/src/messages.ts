/**
 * Wire message names and stable error codes, mirrored 1:1 from
 * design/network-contract.json (`messages`, `errorCodes`).
 *
 * Client→Server messages
 */
export const C2S = {
  JOIN_ROOM: "join-room",
  SELECT_ROLE: "select-role",
  SELECT_HERO: "select-hero",
  READY_TOGGLE: "ready-toggle",
  MOVE_COMMAND: "move-command",
  ACTIVATE_SKILL: "activate-skill",
  CHOOSE_UPGRADE: "choose-upgrade",
  SHOP_BUY: "shop-buy",
  GUARD_COMMAND: "guard-command",
  USE_POTION: "use-potion",
  DASH_COMMAND: "dash-command",
  PAUSE_TOGGLE: "pause-toggle",
  LEAVE_ROOM: "leave-room",
} as const;

/** Server→Client messages */
export const S2C = {
  ROOM_JOINED: "room-joined",
  ROLE_ACCEPTED: "role-accepted",
  PHASE_CHANGED: "phase-changed",
  UPGRADE_OFFERS: "upgrade-offers",
  SHOP_CATALOG: "shop-catalog",
  EVENT_COMBAT: "event-combat",
  EVENT_ECONOMY: "event-economy",
  EVENT_DROP: "event-drop",
  EVENT_WAVE: "event-wave",
  PAUSED: "paused",
  GAME_OVER: "game-over",
  ERROR: "error",
} as const;

/**
 * Stable rejection codes (contract `errorCodes`). Rejected requests perform
 * no state mutation; the code is echoed back to the client.
 */
export const ErrorCode = {
  INVALID_PAYLOAD: "INVALID_PAYLOAD",
  UNKNOWN_MESSAGE: "UNKNOWN_MESSAGE",
  CONTRACT_MISMATCH: "CONTRACT_MISMATCH",
  MODE_MISMATCH: "MODE_MISMATCH",
  ROOM_FULL: "ROOM_FULL",
  ROOM_CLOSED: "ROOM_CLOSED",
  ROOM_NOT_FOUND: "ROOM_NOT_FOUND",
  ROLE_NOT_ELIGIBLE: "ROLE_NOT_ELIGIBLE",
  SLOT_TAKEN: "SLOT_TAKEN",
  NOT_IN_PHASE: "NOT_IN_PHASE",
  NOT_YOUR_TURN: "NOT_YOUR_TURN",
  INSUFFICIENT_FUNDS: "INSUFFICIENT_FUNDS",
  UNKNOWN_CATALOG_ID: "UNKNOWN_CATALOG_ID",
  ON_COOLDOWN: "ON_COOLDOWN",
  OUT_OF_RANGE: "OUT_OF_RANGE",
  INVALID_TARGET: "INVALID_TARGET",
  STALE_INPUT: "STALE_INPUT",
  DUPLICATE_SEQ: "DUPLICATE_SEQ",
  RATE_LIMITED: "RATE_LIMITED",
  RECONNECT_EXPIRED: "RECONNECT_EXPIRED",
  SESSION_NOT_FOUND: "SESSION_NOT_FOUND",
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];
