/**
 * Contract-level timing and limits mirrored from design/network-contract.json
 * (`meta.timing`, `meta.compatibility`). These are protocol invariants, not
 * balance numbers. Balance tuning lives in config/ (loaded by the server).
 */

export const CONTRACT_VERSION = "1.0.0";

/** Authoritative fixed simulation tick, Hz. */
export const TICK_RATE_HZ = 20;
/** Fixed tick length in milliseconds. */
export const TICK_DT_MS = 50;
/** Reconnect grace window: held slot/state after disconnect. */
export const RECONNECT_GRACE_MS = 30_000;
/** Client→server continuous-input rate cap, messages per second per session. */
export const INPUT_RATE_PER_SEC = 20;
/**
 * Snapshot-tick window: an input whose `tick` is older than
 * `serverTick - SEQ_STALE_WINDOW_TICKS` is rejected as stale.
 */
export const SEQ_STALE_WINDOW_TICKS = 5;
/** Room code length (uppercase, ambiguous letters excluded). */
export const ROOM_CODE_LENGTH = 6;
/** Room code alphabet: excludes I, L, O to avoid visual ambiguity. */
export const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * World bounds mirrored from config/geometry.json (`world.boundingBox`).
 * Entity positions are clamped inside this box; the 40 px wall band is
 * non-traversable.
 */
export const MAP_BOUNDS = { minX: 40, maxX: 2520, minY: 40, maxY: 1560 } as const;
/** World size from geometry.json. */
export const WORLD_SIZE = { width: 2560, height: 1600 } as const;

/** Kept for legacy imports; real speed comes from hero/monster config. */
export const PLACEHOLDER_MOVE_SPEED_UNITS_PER_SEC = 4;
