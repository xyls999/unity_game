/**
 * Shared inbound-payload primitives. Client is treated as untrusted; every
 * field is decoded against declared types before touching state.
 */

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function inRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

/** Trimmed display name: 1..16 characters after trim. */
export function isValidName(name: unknown): name is string {
  return typeof name === "string" && name.trim().length >= 1 && name.trim().length <= 16;
}

export function sanitizeName(name: string): string {
  return name.trim().slice(0, 16);
}

/** 6 uppercase code, ambiguous letters excluded (contract `join-room`). */
export function isValidRoomCode(code: unknown): code is string {
  return (
    typeof code === "string" &&
    /^[ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/.test(code)
  );
}

export function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

export function isPositiveInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

/** Trimmed display name, or null when invalid. */
export function validateName(name: string): string | null {
  return isValidName(name) ? sanitizeName(name) : null;
}

const ROLES = ["hero"] as const;

export function validateRoleSelection(
  payload: unknown,
  _mode: string,
): { ok: boolean; role?: string; code?: string; message?: string } {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (p.role === "commander") {
    return { ok: false, code: "ROLE_NOT_ELIGIBLE", message: "仅支持英雄角色" };
  }
  if (!ROLES.includes(p.role as typeof ROLES[number])) {
    return { ok: false, code: "INVALID_PAYLOAD", message: "角色非法" };
  }
  return { ok: true, role: "hero" };
}

export function validateHeroSelection(
  payload: unknown,
): { ok: boolean; heroClass?: string; code?: string; message?: string } {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (typeof p.heroClass !== "string" || p.heroClass.trim().length === 0) {
    return { ok: false, code: "INVALID_PAYLOAD", message: "缺少职业 id" };
  }
  return { ok: true, heroClass: p.heroClass };
}

export function validateMoveCommand(
  payload: unknown,
  serverTick: number,
): { ok: boolean; seq?: number; tick?: number; dirX?: number; dirY?: number; held?: boolean; code?: string; message?: string } {
  const p = (payload ?? {}) as Record<string, unknown>;
  if (!isPositiveInt(p.seq)) return { ok: false, code: "INVALID_PAYLOAD", message: "序号非法" };
  const seq = p.seq as number;
  if (!isFiniteNumber(p.tick) || !isFiniteNumber(p.dirX) || !isFiniteNumber(p.dirY)) {
    return { ok: false, seq, code: "INVALID_PAYLOAD", message: "坐标非法" };
  }
  if (p.tick < serverTick - 5) return { ok: false, seq, code: "STALE_INPUT", message: "输入已过期" };
  if (!inRange(p.dirX as number, -1, 1) || !inRange(p.dirY as number, -1, 1)) {
    return { ok: false, seq, code: "INVALID_PAYLOAD", message: "方向越界" };
  }
  if (Math.hypot(p.dirX as number, p.dirY as number) > 1.001) {
    return { ok: false, seq, code: "INVALID_PAYLOAD", message: "方向向量过长" };
  }
  if (!isBoolean(p.held)) return { ok: false, seq, code: "INVALID_PAYLOAD", message: "held 非法" };
  return {
    ok: true,
    seq: p.seq as number,
    tick: p.tick as number,
    dirX: p.dirX as number,
    dirY: p.dirY as number,
    held: p.held as boolean,
  };
}
