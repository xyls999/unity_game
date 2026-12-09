/**
 * Pure balance formulas mirrored from config/balance.json, waves.json and
 * skills.json. No Colyseus dependency; these are unit-tested directly.
 * Rounding: damage / heal / shield use round-half-up; gold / exp accumulate
 * with 3 decimals internally and round on booking.
 */

export function roundHalfUp(value: number): number {
  return Math.round(value + 1e-9);
}

/** Exp required to advance from level n to n+1: smooth progressive curve. */
export function expToNext(level: number): number {
  return roundHalfUp(18 + 14 * Math.pow(level, 1.45));
}

/** HP multiplier per wave: thickened enemy HP pools so combat is substantial and deep. */
export function hpMulForWave(wave: number): number {
  if (wave <= 4) return 1.8 + 0.25 * (wave - 1);
  if (wave <= 10) return 2.6 * Math.pow(1.08, wave - 4);
  if (wave <= 20) return 4.2 * Math.pow(1.055, wave - 10);
  const w20 = 4.2 * Math.pow(1.055, 10);
  return Math.min(48.5, w20 * (1 + 0.08 * (wave - 20)));
}

/** ATK multiplier per wave (steep escalation so monster attacks deal threatening damage). */
export function atkMulForWave(wave: number): number {
  if (wave <= 4) return 1.6 + 0.35 * (wave - 1);
  if (wave <= 10) return 2.85 * Math.pow(1.06, wave - 4);
  if (wave <= 20) return 4.2 * Math.pow(1.035, wave - 10);
  const w20 = 4.2 * Math.pow(1.035, 10);
  return Math.min(8.8, w20 * (1 + 0.015 * (wave - 20)));
}

/** Exp multiplier per wave, capped at 4.0. */
export function expMulForWave(wave: number): number {
  return Math.min(4.0, 1 + 0.12 * (wave - 1));
}

/** Gold multiplier per wave, capped at 3.0. */
export function goldMulForWave(wave: number): number {
  return Math.min(3.0, 1 + 0.08 * (wave - 1));
}

/** Boss HP multiplier: authored 1.9^((w-5)/5) for Act 1, damped sub-exponential for 100 waves. */
export function bossHpMulForWave(wave: number): number {
  if (wave <= 10) return Math.pow(1.9, (wave - 5) / 5);
  return 1.9 * (1 + 0.15 * (wave - 10));
}

/** Count budget for a wave: steep linear scaling so waves 2, 3, 4, 5 strictly grow in monster horde numbers. */
export function countBudget(wave: number, countFactor: number): number {
  return roundHalfUp((35 + 12.0 * (wave - 1)) * countFactor);
}

/** Concurrent monster cap, scaled by wave progression up to 140. */
export function concurrentCap(wave: number, countFactor: number): number {
  return Math.min(140, roundHalfUp((38 + 6.0 * (wave - 1)) * Math.pow(countFactor, 0.75)));
}

/** Spawn interval seconds, bounded to [0.25, 1.4]. */
export function spawnInterval(wave: number): number {
  return Math.max(0.25, 1.4 - 0.05 * (wave - 1));
}

/** Gold budget for a wave (mode factor applied by caller). */
export function goldBudget(wave: number, goldFactor: number): number {
  return roundHalfUp((30 + 8 * (wave - 1)) * goldFactor);
}

/** Wave-clear bonus gold (split among heroes in duo/commander). */
export function waveClearGold(wave: number): number {
  return roundHalfUp(10 + 4 * (wave - 1));
}

/**
 * Progressive attribute price formula for escalating 100-wave economy:
 * price = round(basePrice * (1.25 ^ ownedStacks))
 * The more points invested, the more expensive it becomes.
 */
export function attributePrice(basePrice: number, ownedStacks: number): number {
  return roundHalfUp(basePrice * Math.pow(1.25, ownedStacks));
}

/**
 * Damage model (balance.json.damageModel):
 * raw = srcAtk * coef * (crit ? critMult : 1)
 * final = max(1, round(raw * armorK / (armorK + targetArmor)))
 */
export function computeDamage(opts: {
  srcAtk: number;
  coef: number;
  crit: boolean;
  armorK?: number;
  targetArmor: number;
  critMult?: number;
}): number {
  const armorK = opts.armorK ?? 60;
  const critMult = opts.critMult ?? 2.0;
  const raw = opts.srcAtk * opts.coef * (opts.crit ? critMult : 1.0);
  const mitigated = raw * (armorK / (armorK + opts.targetArmor));
  return Math.max(1, roundHalfUp(mitigated));
}

/** Heal = round(srcAtk * healCoef), armor bypassed. */
export function computeHeal(srcAtk: number, healCoef: number): number {
  return Math.max(0, roundHalfUp(srcAtk * healCoef));
}

/** Distance between two points. */
export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

/** Angle difference in [0,180] degrees between two direction vectors. */
export function angleDegDiff(ax: number, ay: number, bx: number, by: number): number {
  const ma = Math.hypot(ax, ay);
  const mb = Math.hypot(bx, by);
  if (ma < 1e-6 || mb < 1e-6) return 180;
  const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (ma * mb)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/** Shortest distance from point P to segment AB. */
export function pointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let t = len2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return Math.hypot(px - cx, py - cy);
}

/** Commander population cap: min(90, 25 + 2*(wave-1)). */
export function commanderPopulation(wave: number): number {
  return Math.min(90, 25 + 2 * (wave - 1));
}
