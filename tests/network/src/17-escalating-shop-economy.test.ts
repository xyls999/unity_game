import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT_VERSION, C2S, S2C, ErrorCode, RoomState } from '@echoes/shared';
import {
  bootServer,
  makeClient,
  sendReady,
  sendSelectHero,
  sendSelectRole,
  waitFor,
  waitMessage,
  waitError,
  type RoomJoinedPayload,
} from './helpers';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const formulas = require('../../../apps/server/dist/systems/formulas');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { ShopSystem, ATTRIBUTE_UPGRADES_CATALOG } = require('../../../apps/server/dist/systems/ShopSystem');

test('Progressive Price Formula: round(basePrice * (1.25 ^ ownedStacks)) for 30 max stacks', () => {
  const basePrice = 50;

  // Expected reference values calculated via Math.round(50 * Math.pow(1.25, i))
  const expectedReference: Record<number, number> = {
    0: 50,
    1: 63,
    2: 78,
    3: 98,
    4: 122,
    5: 153,
    6: 191,
    7: 238,
    8: 298,
    9: 373,
    10: 466,
    15: 1421,
    20: 4337,
    25: 13235,
    29: 32312,
  };

  let prevPrice = 0;
  for (let stack = 0; stack < 30; stack++) {
    const calculated = formulas.attributePrice(basePrice, stack);
    const expected = Math.round(basePrice * Math.pow(1.25, stack));

    assert.equal(
      calculated,
      expected,
      `Stack ${stack} price must match exact round(basePrice * (1.25 ^ ${stack}))`,
    );

    if (expectedReference[stack] !== undefined) {
      assert.equal(
        calculated,
        expectedReference[stack],
        `Stack ${stack} must equal authored reference ${expectedReference[stack]}`,
      );
    }

    assert.ok(
      calculated > prevPrice,
      `Progressive price at stack ${stack} (${calculated}) must be strictly greater than stack ${stack - 1} (${prevPrice})`,
    );
    prevPrice = calculated;
  }
});

test('Catalog Generation: includes all 9 expanded attributes with 30 max stacks and progressive pricing', async () => {
  const server = await bootServer();
  try {
    const client = makeClient(server.port);
    const room = await client.create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'catalog-lead',
        contractVersion: CONTRACT_VERSION,
        debug: { seed: 101, startWave: 1 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const entry = server.registry.get(joined.roomCode);
    const matchRoom = entry!.room as unknown as {
      shop: InstanceType<typeof ShopSystem>;
      state: { players: Map<string, unknown>; phase: string };
      systems: { enterCamp?: (r: unknown) => void }[];
    };

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    await waitFor(room, (s) => s.phase === 'playing');

    // Trigger camp shop
    const director = matchRoom.systems.find((s) => typeof s.enterCamp === 'function');
    director?.enterCamp!(matchRoom);
    await waitFor(room, (s) => s.phase === 'shop');

    const player = room.state.players.get(room.sessionId);
    assert.ok(player);

    const catalog = matchRoom.shop.catalog(matchRoom, player);
    const attrIds = catalog.attributeUpgrades.map((u: { id: string }) => u.id);

    // Required 9 expanded attributes
    const requiredAttributes = [
      'upgrade_vigor', // Max HP
      'upgrade_attack', // ATK
      'upgrade_armor', // Armor
      'upgrade_fleet_boots', // Move Speed
      'upgrade_crit_chance', // Crit Chance
      'upgrade_crit_damage', // Crit Damage
      'upgrade_lifesteal', // Lifesteal
      'upgrade_hp_regen', // HP Regen
      'upgrade_cooldown', // Cooldown Reduction
    ];

    for (const reqId of requiredAttributes) {
      assert.ok(
        attrIds.includes(reqId),
        `Catalog must contain expanded attribute '${reqId}'`,
      );
      const item = catalog.attributeUpgrades.find((u: { id: string }) => u.id === reqId);
      assert.equal(item.maxStack, 30, `Attribute '${reqId}' must have 30 max stacks`);
      assert.equal(item.owned, 0, `Initial owned stacks for '${reqId}' must be 0`);
      assert.equal(
        item.price,
        item.basePrice,
        `Initial price for '${reqId}' must be basePrice (${item.basePrice})`,
      );
    }

    await room.leave();
  } finally {
    await server.close();
  }
});

test('Shop Purchases: progressive escalating price debit, 30-stack cap enforcement, and panel recalculation', async () => {
  const server = await bootServer();
  try {
    const client = makeClient(server.port);
    const room = await client.create<RoomState>(
      'match',
      {
        mode: 'solo',
        name: 'shop-buyer',
        contractVersion: CONTRACT_VERSION,
        debug: { seed: 202, startWave: 1, bonusGold: 100000 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    const entry = server.registry.get(joined.roomCode);
    const matchRoom = entry!.room as unknown as {
      world: { heroEntities: () => { panel: Record<string, number>; maxHp: number; hp: number }[] };
      state: { players: Map<string, { heroGold: number; stackCounts: Map<string, number> }>; phase: string };
      systems: { enterCamp?: (r: unknown) => void }[];
    };

    sendSelectRole(room, 'hero');
    sendSelectHero(room, 'hero_warrior');
    sendReady(room, true);

    await waitFor(room, (s) => s.phase === 'playing');

    const director = matchRoom.systems.find((s) => typeof s.enterCamp === 'function');
    director?.enterCamp!(matchRoom);
    await waitFor(room, (s) => s.phase === 'shop');

    const player = matchRoom.state.players.get(room.sessionId)!;
    const hero = matchRoom.world.heroEntities()[0];
    assert.ok(hero);

    // Initial panel stats
    const initHp = hero.maxHp;
    const initAtk = hero.panel.atk;
    const initArmor = hero.panel.armor;
    const initSpeed = hero.panel.speed;
    const initCritChance = hero.panel.critChance;
    const initCritDamage = hero.panel.critDamage;
    const initLifesteal = hero.panel.lifesteal;
    const initHpRegen = hero.panel.hpRegen;
    const initCdr = hero.panel.cooldownReduction;

    // 1. Buy 3 stacks of ATK, verifying exact progressive prices: 50, 63, 78
    const gold0 = player.heroGold;
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_attack' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_attack') ?? 0) === 1);
    assert.equal(gold0 - player.heroGold, 50, '1st ATK stack must cost 50 gold');
    assert.ok(hero.panel.atk > initAtk, 'ATK must increase after purchase');

    const gold1 = player.heroGold;
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_attack' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_attack') ?? 0) === 2);
    assert.equal(gold1 - player.heroGold, 63, '2nd ATK stack must cost 63 gold (50 * 1.25^1)');

    const gold2 = player.heroGold;
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_attack' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_attack') ?? 0) === 3);
    assert.equal(gold2 - player.heroGold, 78, '3rd ATK stack must cost 78 gold (50 * 1.25^2)');

    // 2. Buy Armor and verify stat update
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_armor' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_armor') ?? 0) === 1);
    assert.equal(hero.panel.armor, initArmor + 2, 'Armor must increase by 2');

    // 3. Buy Max HP and verify stat update
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_vigor' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_vigor') ?? 0) === 1);
    assert.ok(hero.maxHp > initHp, 'Max HP must increase after purchase');

    // 4. Buy Crit Damage and verify stat update
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_crit_damage' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_crit_damage') ?? 0) === 1);
    assert.ok(hero.panel.critDamage > initCritDamage, 'Crit damage multiplier must increase');

    // 5. Buy HP Regen and verify stat update
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_hp_regen' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_hp_regen') ?? 0) === 1);
    assert.ok(hero.panel.hpRegen > initHpRegen, 'HP Regen must increase');

    // 6. Buy Crit Chance, Lifesteal, Move Speed, and CDR
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_crit_chance' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_crit_chance') ?? 0) === 1);
    assert.ok(hero.panel.critChance > initCritChance, 'Crit chance must increase');

    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_lifesteal' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_lifesteal') ?? 0) === 1);
    assert.ok(hero.panel.lifesteal > initLifesteal, 'Lifesteal must increase');

    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_fleet_boots' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_fleet_boots') ?? 0) === 1);
    assert.ok(hero.panel.speed >= initSpeed, 'Speed must increase or be at cap');

    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_cooldown' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_cooldown') ?? 0) === 1);
    assert.ok(hero.panel.cooldownReduction > initCdr, 'Cooldown reduction must increase');

    // 7. Max out Armor to 30 stacks on server state and verify 31st purchase rejection
    const serverPlayer = matchRoom.state.players.get(room.sessionId)!;
    serverPlayer.stackCounts.set('upgrade_armor', 29);
    // Buy 30th stack (costs round(50 * 1.25^29) = 32312)
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_armor' });
    await waitFor(room, () => (player.stackCounts.get('upgrade_armor') ?? 0) === 30);
    assert.equal(player.stackCounts.get('upgrade_armor'), 30);

    // 31st purchase must be rejected with NOT_IN_PHASE (max stack reached)
    const errWait = waitError(room);
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_armor' });
    const err = await errWait;
    assert.equal(err.code, ErrorCode.NOT_IN_PHASE, 'Attempting to exceed 30 stacks must fail');
    assert.equal(player.stackCounts.get('upgrade_armor'), 30, 'Stacks must stay capped at 30');

    // 8. Rejection when player has insufficient gold
    serverPlayer.heroGold = 10;
    const brokeErrWait = waitError(room);
    room.send(C2S.SHOP_BUY, { kind: 'attribute', entryId: 'upgrade_vigor' }); // costs 63, player has 10
    const brokeErr = await brokeErrWait;
    assert.equal(brokeErr.code, ErrorCode.INSUFFICIENT_FUNDS, 'Must reject with INSUFFICIENT_FUNDS');

    await room.leave();
  } finally {
    await server.close();
  }
});
