/**
 * BulletHell.ts
 * Diverse bullet-hell patterns: spiral, ring nova, shotgun spread, cross laser beams,
 * rapid machine gun burst streams, and homing seeking wisps.
 */

export interface Vector2 {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
}

export interface BulletDef {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  lifeSec: number;
  skillId: string;
  homing?: boolean;
  kind?: string;
  speed?: number;
  pierce?: number;
  hitRadius?: number;
  turnSpeed?: number;
  extra?: Record<string, unknown>;
}

export function spawnSpiral8Arm(origin: Vector2, phase: number, speed: number, damage: number, skillId = 'bullet_spiral'): BulletDef[] {
  const arms = 8;
  const out: BulletDef[] = [];
  const step = (Math.PI * 2) / arms;
  for (let k = 0; k < arms; k++) {
    const angle = phase + k * step;
    out.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      lifeSec: 4.5,
      skillId,
    });
  }
  return out;
}

export function spawnRingNova16Way(origin: Vector2, speed: number, damage: number, offset = 0, skillId = 'bullet_ring'): BulletDef[] {
  const rays = 16;
  const out: BulletDef[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const angle = offset + i * step;
    out.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      lifeSec: 4.0,
      skillId,
    });
  }
  return out;
}

export function spawnRingNova24Way(origin: Vector2, speed: number, damage: number, offset = 0, skillId = 'bullet_ring_24'): BulletDef[] {
  const rays = 24;
  const out: BulletDef[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const angle = offset + i * step;
    out.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      lifeSec: 4.2,
      skillId,
    });
  }
  return out;
}

export function spawnShotgunSpread(origin: Vector2, target: Vector2, count = 5, speed = 360, damage = 12, skillId = 'bullet_shotgun'): BulletDef[] {
  const out: BulletDef[] = [];
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const baseAngle = Math.atan2(dy, dx);
  const spread = Math.PI / 4; // 45 degree cone
  for (let j = 0; j < count; j++) {
    const frac = count > 1 ? j / (count - 1) : 0.5;
    const angle = baseAngle - spread / 2 + spread * frac;
    out.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      lifeSec: 3.5,
      skillId,
    });
  }
  return out;
}

export function spawnMachineGunStream(origin: Vector2, target: Vector2, count = 6, speed = 480, damage = 10, skillId = 'bullet_machine_gun'): BulletDef[] {
  const out: BulletDef[] = [];
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  for (let i = 0; i < count; i++) {
    // Stagger slightly along the firing vector
    const offset = i * 22;
    out.push({
      x: origin.x + nx * offset,
      y: origin.y + ny * offset,
      vx: nx * speed,
      vy: ny * speed,
      damage,
      lifeSec: 3.2,
      skillId,
    });
  }
  return out;
}

export function spawnSeekingWisps(origin: Vector2, target: Vector2, count = 3, speed = 260, damage = 14, skillId = 'bullet_homing_wisp'): BulletDef[] {
  const out: BulletDef[] = [];
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const baseAngle = Math.atan2(dy, dx);
  for (let k = 0; k < count; k++) {
    const spreadAngle = baseAngle + (k - (count - 1) / 2) * 0.45;
    out.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(spreadAngle) * speed,
      vy: Math.sin(spreadAngle) * speed,
      damage,
      lifeSec: 4.8,
      skillId,
      homing: true,
    });
  }
  return out;
}

export function spawnCrossBeam(origin: Vector2, phase: number, speed = 420, damage = 15, skillId = 'bullet_cross'): BulletDef[] {
  const out: BulletDef[] = [];
  for (let a = 0; a < 4; a++) {
    const angle = phase + a * (Math.PI / 2);
    out.push({
      x: origin.x,
      y: origin.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      lifeSec: 4.0,
      skillId,
    });
  }
  return out;
}

/**
 * 1. 跟踪导弹 (Swarm Homing Missiles)
 * Spawns 2 to 4 curving rocket missiles that actively steer toward target with high maneuverability.
 * Initial launch velocity fans outward in a broad arc to produce dramatic curving rocket paths.
 *
 * @param origin Launch position
 * @param target Target position
 * @param count Number of missiles (clamped to 2..4)
 * @param speed Cruising speed (default: 290 px/s)
 * @param damage Damage per missile (default: 18)
 * @param skillId Identifier for combat logs & VFX
 */
export function spawnSwarmHomingMissiles(
  origin: Vector2,
  target: Vector2,
  count = 3,
  speed = 290,
  damage = 18,
  skillId = 'bullet_swarm_missile'
): BulletDef[] {
  const n = Math.max(2, Math.min(4, Math.round(count)));
  const out: BulletDef[] = [];
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const baseAngle = Math.atan2(dy, dx);
  const perpX = -Math.sin(baseAngle);
  const perpY = Math.cos(baseAngle);

  // Total launch fan-out arc ~ 1.55 rad (89 degrees) for high curving launch aesthetics
  const totalSpread = n === 2 ? 1.25 : n === 3 ? 1.55 : 1.78;
  const spacingDist = 26;

  for (let i = 0; i < n; i++) {
    const fraction = (i / (n - 1)) - 0.5; // -0.5 .. +0.5
    const angleOffset = fraction * totalSpread;
    const launchAngle = baseAngle + angleOffset;
    const offsetPx = fraction * spacingDist * (n - 1);

    out.push({
      x: origin.x + perpX * offsetPx,
      y: origin.y + perpY * offsetPx,
      vx: Math.cos(launchAngle) * speed,
      vy: Math.sin(launchAngle) * speed,
      speed,
      damage,
      lifeSec: 4.8,
      skillId,
      homing: true,
      kind: 'missile',
      hitRadius: 14,
      pierce: 0,
      turnSpeed: 7.2, // High maneuverability ~412 deg/s
      extra: {
        isMissile: true,
        launchAngle,
        turnSpeed: 7.2,
      },
    });
  }
  return out;
}

/**
 * Angular-rate-clamped active steering math for homing missiles and wisps.
 * Preserves scalar velocity magnitude so missiles never lose speed while carving sharp arcs.
 *
 * @param currentVel Current velocity vector (vx, vy)
 * @param currentPos Current missile position (x, y)
 * @param targetPos Target position (x, y)
 * @param speed Scalar speed to preserve (px/s)
 * @param maxTurnRadPerSec Maximum steering rate (rad/s)
 * @param dt Delta time in seconds
 */
export function steerVelocityTowards(
  currentVel: Vector2,
  currentPos: Vector2,
  targetPos: Vector2,
  speed: number,
  maxTurnRadPerSec: number,
  dt: number
): { vx: number; vy: number; angle: number } {
  const currentAngle = Math.atan2(currentVel.vy ?? currentVel.y, currentVel.vx ?? currentVel.x);
  const toTargetX = targetPos.x - currentPos.x;
  const toTargetY = targetPos.y - currentPos.y;
  const targetAngle = Math.atan2(toTargetY, toTargetX);

  // Shortest angular difference wrapped to [-PI, PI]
  const deltaAngle = Math.atan2(Math.sin(targetAngle - currentAngle), Math.cos(targetAngle - currentAngle));
  const maxTurn = maxTurnRadPerSec * dt;
  const clampedTurn = Math.max(-maxTurn, Math.min(maxTurn, deltaAngle));

  const newAngle = currentAngle + clampedTurn;
  return {
    vx: Math.cos(newAngle) * speed,
    vy: Math.sin(newAngle) * speed,
    angle: newAngle,
  };
}

/**
 * 2. 狙击红外准星 (Sniper Infrared Sight)
 * Supersonic bolt fired along locked raycast vector.
 *
 * @param origin Launch position
 * @param dirX Normalized X direction
 * @param dirY Normalized Y direction
 * @param speed Supersonic velocity in px/s (default 2100)
 * @param damage High single-target damage (default 32)
 * @param skillId Identifier for combat logs & VFX
 */
export function spawnSupersonicSniperBolt(
  origin: Vector2,
  dirX: number,
  dirY: number,
  speed = 2100,
  damage = 32,
  skillId = 'bullet_supersonic_bolt'
): BulletDef {
  const mag = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / mag;
  const ny = dirY / mag;
  return {
    x: origin.x,
    y: origin.y,
    vx: nx * speed,
    vy: ny * speed,
    speed,
    damage,
    lifeSec: 0.85,
    skillId,
    kind: 'supersonic_bolt',
    hitRadius: 10,
    pierce: 1,
    homing: false,
    extra: {
      isSupersonic: true,
      sonicBoom: true,
    },
  };
}

export type SniperSightPhase = 'tracking' | 'locked' | 'fire';

export interface SniperSightState {
  phase: SniperSightPhase;
  color: 'amber' | 'red';
  isDotted: boolean;
  isSolid: boolean;
  intensity: number;
}

/**
 * Calculates sniper infrared sight state based on aim time:
 * - 0.0s to 1.0s: Tracking phase, dotted amber laser ray tracing to hero
 * - 1.0s to 1.5s: Lock-on phase, solid bright red laser beam (0.5s reaction window for hero)
 * - >= 1.5s: Supersonic bolt discharge phase
 */
export function getSniperSightState(aimSec: number): SniperSightState {
  if (aimSec < 1.0) {
    const intensity = Math.min(1.0, 0.45 + (aimSec / 1.0) * 0.45);
    return {
      phase: 'tracking',
      color: 'amber',
      isDotted: true,
      isSolid: false,
      intensity,
    };
  }
  if (aimSec < 1.5) {
    const lockProgress = (aimSec - 1.0) / 0.5;
    const intensity = 0.85 + lockProgress * 0.15;
    return {
      phase: 'locked',
      color: 'red',
      isDotted: false,
      isSolid: true,
      intensity,
    };
  }
  return {
    phase: 'fire',
    color: 'red',
    isDotted: false,
    isSolid: true,
    intensity: 1.0,
  };
}

/**
 * Ray tracing and tracking mathematics for sniper infrared sight.
 * Smoothly steers sight angle toward target hero during [0.0, 1.0s) tracking phase,
 * and completely freezes/locks the heading in place during [1.0, 1.5s) locked phase.
 */
export function calculateSniperAim(
  sniperPos: Vector2,
  heroPos: Vector2,
  currentAngle: number,
  aimSec: number,
  maxTurnRateRadPerSec = 4.5,
  dt = 1 / 60
): { angle: number; dirX: number; dirY: number; locked: boolean; sightState: SniperSightState } {
  const sightState = getSniperSightState(aimSec);
  if (sightState.phase === 'locked' || sightState.phase === 'fire') {
    // Locked angle: sight does not rotate, giving the hero a clean evasion/parry window
    return {
      angle: currentAngle,
      dirX: Math.cos(currentAngle),
      dirY: Math.sin(currentAngle),
      locked: true,
      sightState,
    };
  }

  // Active tracking: steer sight angle toward moving hero
  const dx = heroPos.x - sniperPos.x;
  const dy = heroPos.y - sniperPos.y;
  const targetAngle = Math.atan2(dy, dx);

  const deltaAngle = Math.atan2(Math.sin(targetAngle - currentAngle), Math.cos(targetAngle - currentAngle));
  const maxTurn = maxTurnRateRadPerSec * dt;
  const turn = Math.max(-maxTurn, Math.min(maxTurn, deltaAngle));
  const newAngle = currentAngle + turn;

  return {
    angle: newAngle,
    dirX: Math.cos(newAngle),
    dirY: Math.sin(newAngle),
    locked: false,
    sightState,
  };
}

