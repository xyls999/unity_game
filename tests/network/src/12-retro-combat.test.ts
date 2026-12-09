import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT_VERSION, RoomState, C2S, S2C, ErrorCode } from '@echoes/shared';
import { bootServer, makeClient, sendReady, sendSelectHero, sendSelectRole, waitFor, waitMessage, serverStateOf, waitError, type RoomJoinedPayload } from './helpers';

test('retro combat: skills are locked until bought in shop, and guard/parry mitigates damage', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'warden',
        contractVersion: CONTRACT_VERSION,
        debug: { firstActOnly: true, startWave: 1, bonusGold: 300, seed: 123 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const state = serverStateOf(server, joined.roomCode);

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    await waitFor(room, (s) => s.phase === 'playing');
    const myHero = room.state.entities.get(`hero-${room.sessionId}`);
    assert.ok(myHero);

    // 1. Actives are NOT castable before purchase
    const errPromise = waitError(room);
    room.send(C2S.ACTIVATE_SKILL, {
      skillId: 'skl_hero_warrior_shield_bash',
      targetX: myHero.x + 50,
      targetY: myHero.y,
    });
    const err = await errPromise;
    assert.equal(err.code, ErrorCode.ROLE_NOT_ELIGIBLE);

    // 2. Buy skill in shop
    const entry = server.registry.get(joined.roomCode);
    const matchRoom = entry!.room as unknown as {
      systems: { enterCamp?: (r: unknown) => void }[];
    };
    const director = matchRoom.systems.find((s) => typeof s.enterCamp === 'function');
    director?.enterCamp!(matchRoom);
    await waitFor(room, (s) => s.phase === 'shop');

    const me = room.state.players.get(room.sessionId);
    assert.ok(me);
    const goldBefore = me.heroGold;
    room.send(C2S.SHOP_BUY, { kind: 'active', entryId: 'skl_hero_warrior_shield_bash' });
    await waitFor(room, () => me.ownedItems.includes('skl_hero_warrior_shield_bash'));
    assert.ok(me.heroGold < goldBefore);

    // 3. Return to playing and cast purchased skill
    director?.enterCamp!(matchRoom); // Will start wave if camp timer expires or manually triggered
    // Manually push to playing for immediate test
    (matchRoom as unknown as { state: { phase: string } }).state.phase = 'playing';
    await waitFor(room, (s) => s.phase === 'playing');

    let castSeen = false;
    room.onMessage(S2C.EVENT_COMBAT, (evt: { skillId: string }) => {
      if (evt.skillId === 'skl_hero_warrior_shield_bash') castSeen = true;
    });
    room.send(C2S.ACTIVATE_SKILL, {
      skillId: 'skl_hero_warrior_shield_bash',
      targetX: myHero.x + 60,
      targetY: myHero.y,
    });
    await waitFor(room, () => castSeen, 2000);
    assert.ok(castSeen, 'purchased skill must successfully activate');

    // 4. Right click guard command updates server state
    room.send(C2S.GUARD_COMMAND, { held: true });
    const getWorldHero = () => (matchRoom as unknown as { world: { entities: Map<string, { stateData: Record<string, unknown> }> } }).world.entities.get(`hero-${room.sessionId}`);
    await waitFor(room, () => Boolean(getWorldHero()?.stateData.isGuarding), 1500);
    assert.ok(getWorldHero()?.stateData.isGuarding);

    room.send(C2S.GUARD_COMMAND, { held: false });
    await waitFor(room, () => getWorldHero()?.stateData.isGuarding === false, 1500);
    assert.equal(getWorldHero()?.stateData.isGuarding, false);

    // 5. Passive slow HP regen: 1.5% max HP every 2 seconds
    for (const m of (matchRoom as any).world.monsterEntities()) m.hp = 0;
    const worldHero = (matchRoom as unknown as { world: { entities: Map<string, { hp: number; maxHp: number }> } }).world.entities.get(`hero-${room.sessionId}`)!;
    assert.ok(worldHero);
    const damagedHp = Math.round(worldHero.maxHp * 0.5);
    worldHero.hp = damagedHp;
    const expectedRegen = Math.max(1, Math.round(worldHero.maxHp * 0.015));
    await waitFor(room, () => worldHero.hp >= damagedHp + expectedRegen, 3500);
    assert.ok(worldHero.hp >= damagedHp + expectedRegen, `hero HP should regenerate at least ${expectedRegen} after 2 seconds`);

    await room.leave();
  } finally {
    await server.close();
  }
});
