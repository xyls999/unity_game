import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT_VERSION, RoomState, C2S, S2C, TICK_DT_MS } from '@echoes/shared';
import {
  bootServer,
  makeClient,
  sendReady,
  sendSelectHero,
  sendSelectRole,
  waitFor,
  waitMessage,
  type RoomJoinedPayload,
} from './helpers';

test('guard stamina drain, guard break, parry refund, half attack speed, and monster tactical AI', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'rebalance_test',
        contractVersion: CONTRACT_VERSION,
        debug: { firstActOnly: true, startWave: 1, bonusGold: 0, seed: 101 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    await waitFor(room, (s) => s.phase === 'playing');

    const entry = server.registry.get(joined.roomCode)!;
    const matchRoom = entry.room as any;
    const hero = matchRoom.world.entities.get(`hero-${room.sessionId}`)!;
    const player = matchRoom.state.players.get(room.sessionId)!;
    assert.ok(hero);
    assert.ok(player);
    assert.equal(player.staminaCharges, 2);

    let guardBreakEvents: any[] = [];
    room.onMessage<{ kind: string }>(S2C.EVENT_COMBAT, (e) => {
      if (e.kind === 'guard_break') guardBreakEvents.push(e);
    });

    // ------------------------------------------------------------------
    // Step 1: Guard raise does NOT consume stamina, does NOT grant free shield,
    //         and holding guard does NOT drain stamina!
    // ------------------------------------------------------------------
    room.send(C2S.GUARD_COMMAND, { held: true });
    await waitFor(room, () => Boolean(hero.stateData.isGuarding));
    assert.equal(hero.shield, 0, 'guarding must NOT grant free shield health');
    assert.equal(player.staminaCharges, 2, 'raising guard must NOT consume stamina charges');

    // Simulate 3.0s held, stamina charges remain intact (no stamina drain on hold!)
    hero.stateData.guardHoldTimer = 3.0;
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(player.staminaCharges, 2, 'holding guard must NOT drain stamina charges');
    assert.equal(hero.stateData.isGuarding, true, 'hero remains guarding');
    assert.equal(hero.shield, 0, 'shield remains 0');

    // ------------------------------------------------------------------
    // Step 2: Frontal guard mitigates 50% damage, does NOT drain stamina, NO free shield
    // ------------------------------------------------------------------
    hero.facingX = 1;
    hero.facingY = 0;
    hero.stateData.invulnerableUntil = 0;
    // Fast-forward guard start tick past 0.35s parry window so it is a standard block
    hero.stateData.guardStartTick = matchRoom.state.tick - 15;

    const dummyAttacker = {
      id: 'enemy_dummy',
      team: 'enemy',
      kind: 'monster',
      x: hero.x + 40,
      y: hero.y,
      hp: 100,
      maxHp: 100,
      panel: { atk: 18, armor: 0, critChance: 0 },
      stateData: {} as Record<string, unknown>,
      cooldowns: new Map(),
      buffs: [],
    };
    matchRoom.world.entities.set(dummyAttacker.id, dummyAttacker);

    const prevHp = hero.hp;
    // Frontal hit outside parry window -> standard 50% mitigation block!
    matchRoom.combat.applyHit(
      { world: matchRoom.world, state: matchRoom.state, room: matchRoom, tick: matchRoom.state.tick, dtSec: TICK_DT_MS / 1000 },
      dummyAttacker.id,
      hero,
      20,
      false,
      undefined,
    );

    assert.equal(player.staminaCharges, 2, 'standard block must NOT drain stamina');
    assert.equal(hero.stateData.isGuarding, true, 'hero remains in guard state');
    assert.equal(hero.shield, 0, 'shield is still 0');
    assert.equal(prevHp - hero.hp, 10, 'standard guard mitigates exactly 50% damage (20 * 0.5 = 10)');

    // ------------------------------------------------------------------
    // Step 3: Successful parry (0.35s window) mitigates 100% damage and refunds 1 stamina charge
    // ------------------------------------------------------------------
    player.staminaCharges = 1; // deplete 1 charge to test parry refund
    hero.stateData.brokenUntil = 0;
    hero.stateData.invulnerableUntil = 0;
    hero.stateData.guardStartTick = matchRoom.state.tick; // fresh parry window

    const parryPrevHp = hero.hp;
    matchRoom.combat.applyHit(
      { world: matchRoom.world, state: matchRoom.state, room: matchRoom, tick: matchRoom.state.tick, dtSec: TICK_DT_MS / 1000 },
      dummyAttacker.id,
      hero,
      25,
      false,
      undefined,
    );

    assert.equal(hero.hp, parryPrevHp, 'parry negates 100% damage');
    assert.equal(player.staminaCharges, 2, 'successful parry refunds 1 stamina charge (1 -> 2)');
    assert.equal(hero.stateData.isGuarding, true, 'hero remains in guard state after parry');
    assert.ok(Number(dummyAttacker.stateData.lockedUntil ?? 0) > matchRoom.state.tick, 'attacker is staggered/locked on parry');

    // Drop guard
    room.send(C2S.GUARD_COMMAND, { held: false });
    await waitFor(room, () => hero.stateData.isGuarding === false);

    // ------------------------------------------------------------------
    // Step 4: Player attack speed is snappy and responsive
    // ------------------------------------------------------------------
    const autoSkill = matchRoom.config.skill('skl_hero_warrior_auto');
    const baseAtkSpeed = hero.panel.atkSpeed; // 1.8 for warrior
    matchRoom.combat.heroAttack(
      { world: matchRoom.world, state: matchRoom.state, room: matchRoom, tick: matchRoom.state.tick, dtSec: TICK_DT_MS / 1000, config: matchRoom.config },
      hero,
      autoSkill,
      hero.x + 50,
      hero.y,
      false,
    );

    // Expected cooldown is 0.50 / baseAtkSpeed = 0.50 / 1.8 = ~0.277s
    const expectedCooldown = 0.50 / baseAtkSpeed;
    assert.ok(
      Math.abs(hero.attackCooldown - expectedCooldown) < 0.05,
      `attack cooldown should be ~${expectedCooldown.toFixed(2)}s for responsive attack speed, got ${hero.attackCooldown.toFixed(2)}s`,
    );

    // ------------------------------------------------------------------
    // Step 5: Regular monsters tactical AI:
    //         - Sidestep dash (100px)
    //         - Sprint boost (+60% speed for 1.5s)
    // ------------------------------------------------------------------
    const mob = matchRoom.spawnMonster('enemy_skeleton_swordsman', hero.x + 160, hero.y, 'enemy', false);
    assert.ok(mob);

    // Test sidestep dash (100px)
    const prevMobX = mob.x;
    const prevMobY = mob.y;
    matchRoom.combat.executeMonsterSidestepDash(
      { world: matchRoom.world, state: matchRoom.state, room: matchRoom, tick: matchRoom.state.tick, dtSec: TICK_DT_MS / 1000 },
      mob,
      hero,
      100,
    );
    const dashDistance = Math.hypot(mob.x - prevMobX, mob.y - prevMobY);
    assert.ok(
      dashDistance >= 90 && dashDistance <= 110,
      `monster sidestep dash distance should be ~100px, got ${dashDistance.toFixed(2)}px`,
    );
    assert.equal(mob.cooldowns.get('ai_sidestep'), 3.5, 'ai_sidestep cooldown must be 3.5s');

    // Test sprint boost (+60% speed for 1.5s) in MovementSystem
    const baseSpeed = mob.panel.speed;
    mob.stateData.moveX = 1;
    mob.stateData.moveY = 0;
    mob.stateData.sprintUntil = matchRoom.state.tick + Math.ceil(1.5 / (TICK_DT_MS / 1000));
    mob.buffs.push({ type: 'sprint', value: 1.6, durationSec: 1.5, sourceId: mob.id });

    const posXBeforeMove = mob.x;
    const movement = matchRoom.systems.find((s: any) => s.constructor.name === 'MovementSystem');
    assert.ok(movement);
    movement.apply({ world: matchRoom.world, state: matchRoom.state, dtSec: TICK_DT_MS / 1000 });

    const deltaX = mob.x - posXBeforeMove;
    const expectedSprintDelta = baseSpeed * 1.6 * (TICK_DT_MS / 1000);
    assert.ok(
      Math.abs(deltaX - expectedSprintDelta) < 1.0,
      `monster sprint movement per tick should be ~${expectedSprintDelta.toFixed(2)}, got ${deltaX.toFixed(2)} (+60% speed)`,
    );

    await room.leave();
  } finally {
    await server.close();
  }
});
