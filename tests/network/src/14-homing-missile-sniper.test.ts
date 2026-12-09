import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  spawnSwarmHomingMissiles,
  spawnSupersonicSniperBolt,
  steerVelocityTowards,
  calculateSniperAim,
  getSniperSightState,
  CombatSystem,
  World,
  RuntimeEntity,
  ConfigDatabase,
  type TickContext,
} from '@echoes/server';
import { RoomState } from '@echoes/shared';

test('Swarm Homing Missiles: spawning count 2-4, curving launch fan-out, and high maneuverability', () => {
  const origin = { x: 100, y: 100 };
  const target = { x: 400, y: 100 }; // Direct East (angle 0)

  // 1. Clamping count to 2..4
  const swarm2 = spawnSwarmHomingMissiles(origin, target, 2, 300, 20);
  assert.equal(swarm2.length, 2, 'count 2 should produce 2 missiles');
  const swarm3 = spawnSwarmHomingMissiles(origin, target, 3, 300, 20);
  assert.equal(swarm3.length, 3, 'count 3 should produce 3 missiles');
  const swarm4 = spawnSwarmHomingMissiles(origin, target, 4, 300, 20);
  assert.equal(swarm4.length, 4, 'count 4 should produce 4 missiles');
  const swarmClampMin = spawnSwarmHomingMissiles(origin, target, 1, 300, 20);
  assert.equal(swarmClampMin.length, 2, 'count < 2 should clamp to 2');
  const swarmClampMax = spawnSwarmHomingMissiles(origin, target, 8, 300, 20);
  assert.equal(swarmClampMax.length, 4, 'count > 4 should clamp to 4');

  // 2. Curving fan-out launch angles
  // The missiles fan out symmetrically around the target heading (East = 0 rad)
  const angles3 = swarm3.map((m) => Math.atan2(m.vy, m.vx));
  assert.ok(angles3[0] < -0.4, 'first missile should launch angled upward/left');
  assert.ok(Math.abs(angles3[1]) < 0.01, 'center missile should launch straight East');
  assert.ok(angles3[2] > 0.4, 'third missile should launch angled downward/right');

  // 3. Properties and high maneuverability metadata
  for (const m of swarm3) {
    assert.equal(m.homing, true);
    assert.equal(m.kind, 'missile');
    assert.equal(m.turnSpeed, 7.2, 'should have high maneuverability turn rate 7.2 rad/s (~412 deg/s)');
    assert.equal(m.hitRadius, 14);
    const launchSpeed = Math.hypot(m.vx, m.vy);
    assert.ok(Math.abs(launchSpeed - 300) < 0.01, 'launch speed must match configured speed');
  }
});

test('Active Steering Math: preserves scalar speed and clamps angular steering rate', () => {
  const currentPos = { x: 200, y: 200 };
  const targetPos = { x: 200, y: 400 }; // 90 degrees turn south
  const speed = 320;
  const currentVel = { x: speed, y: 0 }; // Facing East
  const dt = 1 / 60;
  const turnSpeed = 7.2; // rad/s

  const steered = steerVelocityTowards(currentVel, currentPos, targetPos, speed, turnSpeed, dt);

  // 1. Preserves scalar speed strictly
  const newSpeed = Math.hypot(steered.vx, steered.vy);
  assert.ok(Math.abs(newSpeed - speed) < 1e-6, `speed must be conserved (expected ${speed}, got ${newSpeed})`);

  // 2. Angular turn is clamped to turnSpeed * dt
  const initialAngle = 0;
  const angleDelta = Math.abs(steered.angle - initialAngle);
  const maxAllowedTurn = turnSpeed * dt;
  assert.ok(Math.abs(angleDelta - maxAllowedTurn) < 1e-6, 'must turn by exactly maxTurn in 1 frame');

  // 3. Over multiple frames, it curves fully toward target
  let simVel = { ...currentVel };
  let simPos = { ...currentPos };
  for (let step = 0; step < 30; step++) {
    const s = steerVelocityTowards(simVel, simPos, targetPos, speed, turnSpeed, dt);
    simVel = { x: s.vx, y: s.vy };
    simPos.x += simVel.x * dt;
    simPos.y += simVel.y * dt;
  }
  const heading = Math.atan2(simVel.y, simVel.x);
  assert.ok(heading > 1.2, `missile should have curved toward South (PI/2 = 1.57), got heading ${heading}`);
});

test('Sniper Infrared Sight: 3-phase timing (dotted amber 0-1.0s, solid red 1.0-1.5s, supersonic fire >=1.5s)', () => {
  // 1. Phase 1: 0.0s - 1.0s: Dotted amber laser ray tracing
  const p1_start = getSniperSightState(0.0);
  assert.equal(p1_start.phase, 'tracking');
  assert.equal(p1_start.color, 'amber');
  assert.equal(p1_start.isDotted, true);
  assert.equal(p1_start.isSolid, false);

  const p1_mid = getSniperSightState(0.75);
  assert.equal(p1_mid.phase, 'tracking');
  assert.equal(p1_mid.color, 'amber');
  assert.equal(p1_mid.isDotted, true);

  // 2. Phase 2: 1.0s - 1.5s: Solid bright red laser beam (0.5s reaction window)
  const p2_start = getSniperSightState(1.0);
  assert.equal(p2_start.phase, 'locked');
  assert.equal(p2_start.color, 'red');
  assert.equal(p2_start.isDotted, false);
  assert.equal(p2_start.isSolid, true);

  const p2_mid = getSniperSightState(1.35);
  assert.equal(p2_mid.phase, 'locked');
  assert.equal(p2_mid.color, 'red');
  assert.equal(p2_mid.isSolid, true);

  // 3. Phase 3: >= 1.5s: Supersonic bolt discharge
  const p3 = getSniperSightState(1.5);
  assert.equal(p3.phase, 'fire');
});

test('Sniper Tracking Raycast: active tracking during 0-1.0s and angle locked during 1.0-1.5s', () => {
  const sniperPos = { x: 100, y: 100 };
  let heroPos = { x: 300, y: 100 }; // East (0 rad)
  const maxTurnRate = 4.5;
  const dt = 1 / 60;

  // During Phase 1 (e.g. t = 0.5s), tracking actively moves toward hero
  heroPos = { x: 300, y: 200 }; // Hero moves southeast
  const aimP1 = calculateSniperAim(sniperPos, heroPos, 0, 0.5, maxTurnRate, dt);
  assert.equal(aimP1.locked, false);
  assert.ok(aimP1.angle > 0, 'sight should actively steer toward southeast');

  // During Phase 2 (e.g. t = 1.2s), sight angle is completely LOCKED
  const lockedAngle = 0.42;
  heroPos = { x: 100, y: 300 }; // Hero runs completely South (PI/2 = 1.57)
  const aimP2 = calculateSniperAim(sniperPos, heroPos, lockedAngle, 1.2, maxTurnRate, dt);
  assert.equal(aimP2.locked, true);
  assert.equal(aimP2.angle, lockedAngle, 'locked angle must NOT move when hero dodges');
  assert.equal(aimP2.sightState.phase, 'locked');
  assert.equal(aimP2.sightState.color, 'red');
});

test('Supersonic Bolt: high-speed supersonic vector and burst characteristics', () => {
  const origin = { x: 150, y: 150 };
  const bolt = spawnSupersonicSniperBolt(origin, 1, 0, 2100, 36);
  assert.equal(bolt.speed, 2100, 'supersonic bolt speed should be 2100 px/s');
  assert.equal(bolt.kind, 'supersonic_bolt');
  assert.equal(bolt.pierce, 1);
  assert.equal(bolt.damage, 36);
  assert.equal(bolt.vx, 2100);
  assert.equal(bolt.vy, 0);
  assert.equal(bolt.extra?.isSupersonic, true);
});

test('Parry Flip: flips missile team to hero, applies 1.6x speed, 2.2x damage, and re-homes into monsters', () => {
  const combat = new CombatSystem();
  const world = new World(123);
  const config = new ConfigDatabase('config');
  const combatEvents: Record<string, unknown>[] = [];
  const room = {
    emitCombat: (payload: Record<string, unknown>) => combatEvents.push(payload),
    spawnMonster: () => undefined,
  };

  const ctx: TickContext = {
    state: new RoomState(),
    world,
    config,
    room: room as unknown as TickContext['room'],
    tick: 10,
    dtSec: 1 / 60,
  };

  // 1. Setup Hero with active guard within parry window (guard start tick = 10)
  const hero = new RuntimeEntity({
    id: 'hero-player-1',
    typeId: 'hero_warrior',
    kind: 'hero',
    team: 'hero',
    x: 300,
    y: 300,
    radius: 16,
    hp: 100,
    maxHp: 100,
  });
  hero.stateData.isGuarding = true;
  hero.stateData.guardStartTick = 10; // Exactly in parry window
  world.entities.set(hero.id, hero);

  // 2. Setup Monster as target for return homing
  const monster = new RuntimeEntity({
    id: 'mob-skeleton-1',
    typeId: 'mob_skeleton',
    kind: 'monster',
    team: 'enemy',
    x: 100,
    y: 300, // 200px West of hero
    radius: 14,
    hp: 200,
    maxHp: 200,
  });
  world.entities.set(monster.id, monster);

  // 3. Spawn incoming enemy homing missile right at hero contact boundary
  const initialSpeed = 280;
  const initialDamage = 20;
  const initialCoef = 1.0;
  world.projectiles.push({
    id: 'proj-missile-test',
    kind: 'missile',
    sourceId: monster.id,
    team: 'enemy',
    x: hero.x - 10, // Close enough to trigger collision
    y: hero.y,
    vx: initialSpeed, // Flying East toward hero
    vy: 0,
    speed: initialSpeed,
    pierce: 0,
    hitRadius: 14,
    lifeSec: 4.0,
    coef: initialCoef,
    skillId: 'bullet_swarm_missile',
    bounced: 0,
    hitIds: new Set(),
    extra: {
      homing: true,
      isMissile: true,
      turnSpeed: 7.2,
    },
  });

  // 4. Tick combat system to process collision and parry
  // updateProjectiles is private on CombatSystem, but accessible via (combat as any)
  (combat as unknown as { updateProjectiles: (ctx: TickContext) => void }).updateProjectiles(ctx);

  // 5. Verify Missile Flip Properties
  const parriedMissile = world.projectiles[0];
  assert.ok(parriedMissile, 'missile should survive as parried deflected missile');
  assert.equal(parriedMissile.team, 'hero', 'ownership must flip to hero');
  assert.equal(parriedMissile.sourceId, hero.id, 'source must become the parrying hero');
  assert.ok(parriedMissile.hitIds.has(hero.id), 'hero must be in hitIds to prevent self-collision');

  // Velocity reversed and 1.6x speed
  const expectedSpeed = initialSpeed * 1.6;
  assert.ok(Math.abs(parriedMissile.speed - expectedSpeed) < 1e-4, `speed must be 1.6x (${expectedSpeed}), got ${parriedMissile.speed}`);
  assert.ok(parriedMissile.vx < 0, 'velocity X must be flipped West');

  // 2.2x damage multiplier
  const expectedCoef = initialCoef * 2.2;
  assert.ok(Math.abs(parriedMissile.coef - expectedCoef) < 1e-4, `damage coef must be 2.2x (${expectedCoef}), got ${parriedMissile.coef}`);

  // 6. Verify Parried Missile Actively Homes into Monster on subsequent ticks
  ctx.tick += 1;
  // Move monster slightly North to test steering towards monster
  monster.y = 200;
  (combat as unknown as { updateProjectiles: (ctx: TickContext) => void }).updateProjectiles(ctx);

  // Missile now steering towards monster at (100, 200)
  assert.ok(parriedMissile.vy < 0, 'missile should steer upward towards monster y=200');

  // 7. Check Parry VFX and combat event emission
  const parryEvent = combatEvents.find((e) => e.kind === 'vfx_burst' && e.skillId === 'vfx_crown_parry');
  assert.ok(parryEvent, 'must emit vfx_crown_parry event');
});

test('CombatSystem: stealth-sniper AI transitions through tracking, red lock, and supersonic bolt discharge', () => {
  const combat = new CombatSystem();
  const world = new World(456);
  const config = new ConfigDatabase('config');
  const combatEvents: Record<string, unknown>[] = [];
  const room = {
    emitCombat: (payload: Record<string, unknown>) => combatEvents.push(payload),
    spawnMonster: () => undefined,
  };

  const dtSec = 1 / 60;
  let tick = 0;
  const ctx: TickContext = {
    state: new RoomState(),
    world,
    config,
    room: room as unknown as TickContext['room'],
    tick: 0,
    dtSec,
  };

  const hero = new RuntimeEntity({
    id: 'hero-sniper-target',
    typeId: 'hero_warrior',
    kind: 'hero',
    team: 'hero',
    x: 400,
    y: 300,
    radius: 16,
    hp: 100,
    maxHp: 100,
  });
  world.entities.set(hero.id, hero);

  const sniper = new RuntimeEntity({
    id: 'mob-sniper-1',
    typeId: 'enemy_sniping_wraith',
    kind: 'monster',
    team: 'enemy',
    x: 100,
    y: 300, // 300px away (within 480px range)
    radius: 12,
    hp: 40,
    maxHp: 40,
  });
  sniper.aiState = 'stealth-sniper';
  sniper.panel.atk = 15;
  world.entities.set(sniper.id, sniper);

  const runAi = (combat as unknown as { runAi: (ctx: TickContext, m: RuntimeEntity, target: RuntimeEntity, ai: string) => void }).runAi.bind(combat);

  // 1. Initial tick at t=0s: starts tracking, emits initial 1.5s lifecycle telegraph and tracking telegraph
  ctx.tick = ++tick;
  runAi(ctx, sniper, hero, 'stealth-sniper');
  assert.equal(sniper.visibleAlpha, 0.65, 'sniper should reveal slightly (0.65) during tracking');
  assert.ok(sniper.aiTimer > 0, 'aiTimer should advance');

  const initialTele = combatEvents.find((e) => e.kind === 'telegraph' && (e.extra as Record<string, unknown>)?.sniperSight);
  assert.ok(initialTele, 'must emit sniper sight telegraph');

  // 2. Advance to 0.5s: still in Phase 1 tracking
  while (sniper.aiTimer < 0.5) {
    ctx.tick = ++tick;
    runAi(ctx, sniper, hero, 'stealth-sniper');
  }
  assert.equal(sniper.visibleAlpha, 0.65);

  // 3. Advance to 1.1s: enters Phase 2 (1.0 - 1.5s) solid red lock-on
  while (sniper.aiTimer < 1.1) {
    ctx.tick = ++tick;
    runAi(ctx, sniper, hero, 'stealth-sniper');
  }
  assert.equal(sniper.visibleAlpha, 1.0, 'sniper must be fully revealed (1.0) during red lock');
  const lockedTele = combatEvents.find(
    (e) => e.kind === 'telegraph' && (e.extra as Record<string, unknown>)?.phase === 'locked' && (e.extra as Record<string, unknown>)?.color === 'red'
  );
  assert.ok(lockedTele, 'must emit solid red lock-on telegraph with 0.5s reaction window');

  // 4. Advance to 1.5s: Phase 3 fires supersonic bolt!
  while (sniper.aiTimer >= 0 && sniper.aiTimer < 1.5) {
    ctx.tick = ++tick;
    runAi(ctx, sniper, hero, 'stealth-sniper');
  }
  // Next tick triggers firing:
  ctx.tick = ++tick;
  runAi(ctx, sniper, hero, 'stealth-sniper');

  // Supersonic bolt should have been added to projectiles
  const supersonicBolt = world.projectiles.find((p) => p.kind === 'supersonic_bolt');
  assert.ok(supersonicBolt, 'supersonic bolt must be spawned into world.projectiles');
  assert.equal(supersonicBolt.speed, 2100, 'bolt speed must be 2100 px/s');
  assert.equal(supersonicBolt.sourceId, sniper.id);
  assert.ok(supersonicBolt.vx > 2000, 'bolt velocity vector must fire East toward hero');

  // Sonic boom burst event emitted
  const sonicBoomEvt = combatEvents.find((e) => e.kind === 'vfx_burst' && e.skillId === 'vfx_sniper_sonic_boom');
  assert.ok(sonicBoomEvt, 'must emit vfx_sniper_sonic_boom shockwave burst');

  // Sniper re-enters stealth cooldown
  assert.equal(sniper.visibleAlpha, 0.25, 'sniper should fade back to 0.25 stealth alpha');
  assert.ok(sniper.aiTimer <= -3.5, `sniper aiTimer must reset to cooldown (expected <= -3.5, got ${sniper.aiTimer})`);
});

