import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT_VERSION, RoomState, S2C } from '@echoes/shared';
import { bootServer, makeClient, sendReady, sendSelectHero, sendSelectRole, waitFor, waitMessage, type RoomJoinedPayload } from './helpers';

// Dynamically require formulas from built server dist to satisfy tsconfig rootDir constraints
// eslint-disable-next-line @typescript-eslint/no-var-requires
const formulas = require('../../../apps/server/dist/systems/formulas');

test('100-wave progression curve: monotonicity, bounded scaling and 140 active monster ceiling', () => {
  let prevHp = 0;
  let prevAtk = 0;
  let prevCount = 0;
  let prevCap = 0;

  for (let w = 1; w <= 100; w++) {
    const hp = formulas.hpMulForWave(w);
    const atk = formulas.atkMulForWave(w);
    const exp = formulas.expMulForWave(w);
    const gold = formulas.goldMulForWave(w);
    const bossHp = formulas.bossHpMulForWave(w);
    const count = formulas.countBudget(w, 1.0);
    const capSolo = formulas.concurrentCap(w, 1.0);
    const capDuo = formulas.concurrentCap(w, 1.8);
    const interval = formulas.spawnInterval(w);

    assert.ok(hp >= prevHp, `HP must be monotonic at wave ${w}`);
    assert.ok(atk >= prevAtk, `ATK must be monotonic at wave ${w}`);
    assert.ok(count >= prevCount, `Count budget must be monotonic at wave ${w}`);
    assert.ok(capSolo >= prevCap, `Cap must be monotonic at wave ${w}`);
    assert.ok(capSolo <= 140, `Solo cap must not exceed 140 ceiling at wave ${w}`);
    assert.ok(capDuo <= 140, `Duo cap must not exceed 140 ceiling at wave ${w}`);
    assert.ok(interval >= 0.25 && interval <= 1.4, `Spawn interval must stay in [0.25s, 1.4s] range at wave ${w}`);
    assert.ok(exp <= 4.0, `Exp multiplier must cap at 4.0 at wave ${w}`);
    assert.ok(gold <= 3.0, `Gold multiplier must cap at 3.0 at wave ${w}`);

    // Verify endgame values are beatable and not astronomical
    if (w === 100) {
      assert.ok(hp < 50, `Wave 100 mob HP multiplier (${hp}) should be reasonable (< 50x)`);
      assert.ok(atk < 10, `Wave 100 mob ATK multiplier (${atk}) should be reasonable (< 10x)`);
      assert.ok(bossHp < 40, `Wave 100 boss HP multiplier (${bossHp}) should be sustainable (< 40x)`);
      assert.equal(capSolo, 140, 'Solo active monster cap must reach exactly 140 at wave 100');
      assert.equal(capDuo, 140, 'Duo active monster cap must reach exactly 140 at wave 100');
    }

    prevHp = hp;
    prevAtk = atk;
    prevCount = count;
    prevCap = capSolo;
  }
});

test('wave director: high wave (wave 15) boss detection and horde batch spawning within 140 cap', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'horde-lead',
        contractVersion: CONTRACT_VERSION,
        debug: { startWave: 15, seed: 999 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const entry = server.registry.get(joined.roomCode);
    const matchRoom = entry!.room as unknown as {
      world: { wave: number; monsterCount: () => number; entities: Map<string, unknown> };
      state: { wave: number; phase: string; bossId: string };
    };

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    await waitFor(room, (s) => s.phase === 'playing');
    assert.equal(matchRoom.state.wave, 15);
    // Wave 15 is divisible by 5 => must be a boss encounter!
    assert.ok(Boolean(matchRoom.state.bossId), 'Wave 15 must spawn a boss');

    // Verify active monster count never exceeds 140
    const count = matchRoom.world.monsterCount();
    assert.ok(count <= 140, `Active monsters (${count}) must not exceed 140 cap`);

    await room.leave();
  } finally {
    await server.close();
  }
});

test('wave director: regular horde wave (wave 14) spawns swarm without boss', async () => {
  const server = await bootServer();
  try {
    const room = await makeClient(server.port).create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'horde-lead',
        contractVersion: CONTRACT_VERSION,
        debug: { startWave: 14, seed: 777 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const entry = server.registry.get(joined.roomCode);
    const matchRoom = entry!.room as unknown as {
      world: { wave: number; monsterCount: () => number };
      state: { wave: number; phase: string; bossId: string };
    };

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    await waitFor(room, (s) => s.phase === 'playing');
    assert.equal(matchRoom.state.wave, 14);
    // Wave 14 is NOT divisible by 5 => regular horde wave!
    assert.equal(matchRoom.state.bossId, '', 'Wave 14 should NOT have a boss');

    await room.leave();
  } finally {
    await server.close();
  }
});
