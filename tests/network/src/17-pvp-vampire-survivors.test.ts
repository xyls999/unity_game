import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT_VERSION, RoomState, C2S, S2C } from '@echoes/shared';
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

test('duo co-op horde doubles monster count (2.0x factor)', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'duo',
        name: 'duo_horde_test',
        contractVersion: CONTRACT_VERSION,
        debug: { firstActOnly: true, startWave: 1, bonusGold: 0, seed: 42 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const entry = server.registry.get(joined.roomCode)!;
    const client2 = await makeClient(server.port).joinById<RoomState>(entry.roomId, {
      name: 'duo_p2',
      contractVersion: CONTRACT_VERSION,
    }, RoomState);

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    sendSelectRole(client2, 'hero');
    sendSelectHero(client2, 'hero_mage');
    sendReady(client2, true);

    await waitFor(room, (s) => s.phase === 'playing');

    const matchEntry1 = server.registry.get(joined.roomCode)!;
    const matchRoom = matchEntry1.room as any;
    const waveDirector = matchRoom.systems.find((s: any) => s.constructor.name === 'WaveDirector');
    assert.ok(waveDirector);
    assert.equal(waveDirector.countFactor(matchRoom), 2.0, 'duo mode must have strictly 2.0x countFactor');

    await client2.leave(true);
    await room.leave(true);
  } finally {
    await server.server.gracefullyShutdown();
  }
});

test('trio co-op horde triples monster count (3.0x factor)', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'trio',
        name: 'trio_horde_test',
        contractVersion: CONTRACT_VERSION,
        debug: { firstActOnly: true, startWave: 1, bonusGold: 0, seed: 43 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const client2 = await makeClient(server.port).joinById<RoomState>(room.roomId, {
      name: 'trio_p2',
      contractVersion: CONTRACT_VERSION,
    }, RoomState);
    const client3 = await makeClient(server.port).joinById<RoomState>(room.roomId, {
      name: 'trio_p3',
      contractVersion: CONTRACT_VERSION,
    }, RoomState);

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    sendSelectRole(client2, 'hero');
    sendSelectHero(client2, 'hero_mage');
    sendReady(client2, true);

    sendSelectRole(client3, 'hero');
    sendSelectHero(client3, 'hero_ranger');
    sendReady(client3, true);

    await waitFor(room, (s) => s.phase === 'playing');

    const entry = server.registry.get(joined.roomCode)!;
    const matchRoom = entry.room as any;
    const waveDirector = matchRoom.systems.find((s: any) => s.constructor.name === 'WaveDirector');
    assert.ok(waveDirector);
    assert.equal(waveDirector.countFactor(matchRoom), 3.0, 'trio mode must have strictly 3.0x countFactor');

    await client3.leave(true);
    await client2.leave(true);
    await room.leave(true);
  } finally {
    await server.server.gracefullyShutdown();
  }
});

test('pvp 1v1 BO3 mode: symmetric spawns, 180g start, colosseum map, round win, and match over', async () => {
  const server = await bootServer();
  try {
    const p1 = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'pvp',
        name: 'pvp_p1',
        contractVersion: CONTRACT_VERSION,
        debug: { firstActOnly: true, startWave: 1, bonusGold: 0, seed: 88 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(p1, S2C.ROOM_JOINED);
    const entry = server.registry.get(joined.roomCode)!;
    const p2 = await makeClient(server.port).joinById<RoomState>(entry.roomId, {
      name: 'pvp_p2',
      contractVersion: CONTRACT_VERSION,
    }, RoomState);

    sendSelectRole(p1, 'hero');
    sendSelectHero(p1, 'hero_warrior');
    sendReady(p1, true);

    sendSelectRole(p2, 'hero');
    sendSelectHero(p2, 'hero_assassin');
    sendReady(p2, true);

    // Enters pvp_prep with 180 starting gold and Colosseum arena
    await waitFor(p1, (s) => s.phase === 'pvp_prep');
    assert.equal(p1.state.biome, 'biome_pvp_colosseum', 'pvp map must be Colosseum');
    assert.equal(p1.state.pvpRound, 1, 'starts on round 1');
    assert.equal(p1.state.p1Score, 0);
    assert.equal(p1.state.p2Score, 0);

    const pvpEntry = server.registry.get(joined.roomCode)!;
    const matchRoom = pvpEntry.room as any;
    const hero1 = matchRoom.world.entities.get(`hero-${p1.sessionId}`)!;
    const hero2 = matchRoom.world.entities.get(`hero-${p2.sessionId}`)!;
    assert.ok(hero1 && hero2);
    assert.equal(hero1.x, 650, 'p1 spawns on left side');
    assert.equal(hero2.x, 1910, 'p2 spawns on right side');

    const player1 = matchRoom.state.players.get(p1.sessionId)!;
    const player2 = matchRoom.state.players.get(p2.sessionId)!;
    assert.equal(player1.heroGold, 180, 'pvp player 1 starts with 180 gold');
    assert.equal(player2.heroGold, 180, 'pvp player 2 starts with 180 gold');

    // Both ready skips prep timer into duel
    sendReady(p1, true);
    sendReady(p2, true);
    await waitFor(p1, (s) => s.phase === 'playing');

    // Simulate Round 1 finish: P1 slays P2
    hero2.hp = 0;
    hero2.state = 'dead';
    await waitFor(p1, (s) => s.phase === 'pvp_prep' && s.pvpRound === 2, 1200);
    assert.equal(p1.state.p1Score, 1, 'P1 scores 1 point for round 1 win');
    assert.equal(p1.state.p2Score, 0);
    assert.equal(hero1.hp, hero1.maxHp, 'heroes revived between rounds');
    assert.equal(hero2.hp, hero2.maxHp, 'heroes revived between rounds');

    // Ready for Round 2
    sendReady(p1, true);
    sendReady(p2, true);
    await waitFor(p1, (s) => s.phase === 'playing');

    // Simulate Round 2 finish: P1 slays P2 again -> Match Win!
    hero2.hp = 0;
    hero2.state = 'dead';
    await waitFor(p1, (s) => s.phase === 'gameover', 1200);
    assert.equal(p1.state.p1Score, 2, 'P1 reaches 2 round wins and takes match');

    await p2.leave(true);
    await p1.leave(true);
  } finally {
    await server.server.gracefullyShutdown();
  }
});

test('vampire survivors auto-weapons: orbiting holy runes and garlic aura deal authoritative damage', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'survivors_weapons_test',
        contractVersion: CONTRACT_VERSION,
        debug: { firstActOnly: true, startWave: 1, bonusGold: 0, seed: 12 },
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
    assert.ok(hero);
    matchRoom.debug.survivorsWeapons = true;

    // Place a dummy monster in melee garlic / rune range
    const dummy = matchRoom.spawnMonster('enemy_skeleton_swordsman', hero.x + 60, hero.y, 'enemy', false);
    assert.ok(dummy);
    const initialHp = dummy.hp;

    // Wait 0.8s for garlic pulse or rune orbit to hit dummy
    await waitFor(room, () => dummy.hp < initialHp, 1500);
    assert.ok(dummy.hp < initialHp, 'vampire survivors aura/runes must automatically damage adjacent enemies');

    await room.leave(true);
  } finally {
    await server.server.gracefullyShutdown();
  }
});
