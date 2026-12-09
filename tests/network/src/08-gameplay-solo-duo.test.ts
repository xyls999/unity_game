import { test } from "node:test";
import assert from "node:assert/strict";
import { CONTRACT_VERSION, C2S, S2C, ErrorCode, RoomState } from "@echoes/shared";
import {
  bootServer,
  makeClient,
  sendReady,
  sendSelectHero,
  sendSelectRole,
  startSolo,
  waitError,
  waitFor,
  waitMessage,
  type RoomJoinedPayload,
} from "./helpers";

interface RuntimeMob {
  id: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  attackCooldown?: number;
  panel: { maxHp: number };
}

interface MatchRoomLike {
  state: RoomState;
  world: {
    entities: Map<string, RuntimeMob>;
    traps: { id: string; kind: string; x: number; y: number }[];
    zones: { id: string; kind: string; x: number; y: number }[];
    obstacles: { x: number; y: number; r: number; kind: string }[];
    projectiles: { id: string; skillId: string; returnToSourceId?: string }[];
    heroEntities(): RuntimeMob[];
  };
  spawnMonster(typeId: string, x: number, y: number, team?: "hero" | "enemy", boss?: boolean): RuntimeMob | null;
  addHeroExp(hero: RuntimeMob, exp: number): void;
  systems?: { enterCamp?: (room: MatchRoomLike) => void }[];
}

test("directional manual attack, drops, upgrades, shop pricing and class ascension", async () => {
  const server = await bootServer();
  try {
    const client = makeClient(server.port);
    const room = await client.create<RoomState>(
      "match",
      {
        mode: "solo",
        name: "alice",
        contractVersion: CONTRACT_VERSION,
        debug: { seed: 42, startWave: 4, bonusGold: 600, bonusLevel: 5 },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    sendSelectRole(room, "hero");
    sendSelectHero(room, "hero_warrior");
    sendReady(room, true);
    await waitFor(room, (s) => s.phase === "playing");

    const entry = server.registry.get(joined.roomCode);
    assert.ok(entry);
    const matchRoom = entry.room as unknown as MatchRoomLike;
    const hero = matchRoom.world.heroEntities()[0];
    assert.ok(hero);
    (hero as any).shield = 9999;

    // A nearby enemy survives until the player swings in its direction.
    let swings = 0;
    room.onMessage<{ kind: string; skillId: string }>(S2C.EVENT_COMBAT, e => {
      if(e.kind==='slash' && e.skillId==='skl_hero_warrior_auto') swings++;
    });
    const mob = matchRoom.spawnMonster("enemy_skeleton_swordsman", hero.x + 28, hero.y, "enemy", false);
    assert.ok(mob);
    mob.hp = 5;
    mob.panel.maxHp = 5;

    const endTick=matchRoom.state.tick+7;
    await waitFor(room,()=>matchRoom.state.tick>=endTick);
    assert.equal(mob.hp,5,'standing idle must not attack');
    assert.equal(swings,0);
    const cast=(x:number,y:number)=>room.send(C2S.ACTIVATE_SKILL,{skillId:'skl_hero_warrior_auto',targetX:x,targetY:y});
    cast(hero.x-90,hero.y);
    cast(hero.x-90,hero.y);
    await waitFor(room,()=>swings===1);
    assert.equal(mob.hp,5,'swinging away must not hit the enemy');
    const midCooldown=matchRoom.state.tick+20;
    await waitFor(room,()=>matchRoom.state.tick>=midCooldown);
    assert.equal(swings,1,'each attack click only produces one swing and respects cooldown');
    const cooldownEnd=matchRoom.state.tick+35;
    await waitFor(room,()=>matchRoom.state.tick>=cooldownEnd);
    cast(mob.x,mob.y);
    await waitFor(room,()=>!matchRoom.world.entities.has(mob.id) && swings===2);

    // Level-up upgrade offer + 3-pick selection.
    const offersMsg = waitMessage<{ sessionId: string; offers: string[] }>(room, S2C.UPGRADE_OFFERS);
    matchRoom.addHeroExp(hero, 500);
    const { offers } = await offersMsg;
    assert.equal(offers.length, 3);
    const player = matchRoom.state.players.get(room.sessionId)!;
    room.send(C2S.CHOOSE_UPGRADE, { upgradeId: offers[0] });
    await waitFor(room, () => (player.stackCounts.get(offers[0]) ?? 0) >= 1);

    // Enter camp shop phase for purchases.
    const director = (matchRoom.systems ?? []).find((s) => typeof s.enterCamp === "function");
    assert.ok(director?.enterCamp);
    director.enterCamp!(matchRoom);
    await waitFor(room, (s) => s.phase === "shop");

    // Progressive attribute upgrade price formula: round(basePrice * (1.25 ^ owned)).
    const stacksBefore = player.stackCounts.get("upgrade_attack") ?? 0;
    const price1 = Math.round(50 * Math.pow(1.25, stacksBefore));
    const goldBefore = player.heroGold;
    room.send(C2S.SHOP_BUY, { kind: "attribute", entryId: "upgrade_attack" });
    await waitFor(room, () => (player.stackCounts.get("upgrade_attack") ?? 0) === stacksBefore + 1);
    assert.equal(goldBefore - player.heroGold, price1);

    const price2 = Math.round(50 * Math.pow(1.25, stacksBefore + 1));
    room.send(C2S.SHOP_BUY, { kind: "attribute", entryId: "upgrade_attack" });
    await waitFor(room, () => (player.stackCounts.get("upgrade_attack") ?? 0) === stacksBefore + 2);
    assert.equal(goldBefore - player.heroGold, price1 + price2);

    // Active item enforces purchaseLimit: 1 (item_boomerang costs 60).
    room.send(C2S.SHOP_BUY, { kind: "active", entryId: "item_boomerang" });
    await waitFor(room, () => player.ownedItems.includes("item_boomerang"));
    const dupErr = waitError(room);
    room.send(C2S.SHOP_BUY, { kind: "active", entryId: "item_boomerang" });
    const err = await dupErr;
    assert.equal(err.code, ErrorCode.NOT_IN_PHASE);

    // Class advancement works at Lv >= 5 & Wave >= 4.
    const maxHpBefore = hero.maxHp;
    room.send(C2S.SHOP_BUY, { kind: "classChange", entryId: "adv_paladin" });
    await waitFor(room, () => player.heroClass === "adv_paladin");
    assert.ok(hero.maxHp >= maxHpBefore);
  } finally {
    await server.close();
  }
});

test("duo co-op shares exp, scales monster HP 1.5x, spawns Boss on wave 5, and ends in gameover when heroes die", async () => {
  let duoMaxHp = 0;
  const server = await bootServer();
  try {
    const aClient = makeClient(server.port);
    const roomA = await aClient.create<RoomState>(
      "match",
      {
        mode: "duo",
        name: "alice",
        contractVersion: CONTRACT_VERSION,
        debug: { seed: 7, startWave: 5 },
      },
      RoomState,
    );
    const joinedA = await waitMessage<RoomJoinedPayload>(roomA, S2C.ROOM_JOINED);

    const bClient = makeClient(server.port);
    const roomB = await bClient.joinById<RoomState>(
      roomA.roomId,
      { name: "bob", contractVersion: CONTRACT_VERSION },
      RoomState,
    );
    await waitMessage(roomB, S2C.ROOM_JOINED);

    sendSelectRole(roomA, "hero");
    sendSelectHero(roomA, "hero_warrior");
    sendSelectRole(roomB, "hero");
    sendSelectHero(roomB, "hero_ranger");
    sendReady(roomA, true);
    sendReady(roomB, true);

    await waitFor(roomA, (s) => s.phase === "playing" && s.wave === 5);
    const matchRoom = server.registry.get(joinedA.roomCode)!.room as unknown as MatchRoomLike;
    assert.ok(matchRoom.state.bossId, "Wave 5 should spawn a Boss");

    const heroes = matchRoom.world.heroEntities();
    assert.equal(heroes.length, 2);

    // Duo shared exp increases both heroes' exp/level when one collects exp.
    const pA = matchRoom.state.players.get(roomA.sessionId)!;
    const pB = matchRoom.state.players.get(roomB.sessionId)!;
    matchRoom.addHeroExp(heroes[0], 30);
    assert.equal(pA.exp, pB.exp);
    assert.ok(pA.exp > 0 || pA.level > 1);

    // Duo HP scaling check: record duo baseline, test gameover, then compare against solo wave 5.
    const duoMob = matchRoom.spawnMonster("enemy_skeleton_swordsman", 500, 500, "enemy", false)!;
    duoMaxHp = duoMob.maxHp;

    // Killing all heroes transitions phase to gameover + broadcasts S2C.GAME_OVER.
    let over: { winner: string; wave: number } | undefined;
    roomA.onMessage<{ winner: string; wave: number }>(S2C.GAME_OVER, (msg) => {
      over = msg;
    });
    for (const h of heroes) {
      h.hp = 0;
      (h as unknown as { shield: number }).shield = 0;
    }
    await waitFor(roomA, (s) => s.phase === "gameover", 3000, 25);
    assert.equal(matchRoom.state.phase, "gameover");
    assert.equal(over?.winner, "defeat");
  } finally {
    await server.close();
  }

  const soloServer = await bootServer();
  try {
    const sClient = makeClient(soloServer.port);
    const sRoom = await sClient.create<RoomState>(
      "match",
      { mode: "solo", name: "solo", contractVersion: CONTRACT_VERSION, debug: { seed: 7, startWave: 5 } },
      RoomState,
    );
    const sJoined = await waitMessage<RoomJoinedPayload>(sRoom, S2C.ROOM_JOINED);
    sendSelectRole(sRoom, "hero");
    sendSelectHero(sRoom, "hero_warrior");
    sendReady(sRoom, true);
    await waitFor(sRoom, (s) => s.phase === "playing");
    const soloMatch = soloServer.registry.get(sJoined.roomCode)!.room as unknown as MatchRoomLike;
    const soloMob = soloMatch.spawnMonster("enemy_skeleton_swordsman", 500, 500, "enemy", false)!;
    assert.ok(duoMobMaxHpClose(duoMaxHp, soloMob.maxHp));
  } finally {
    await soloServer.close();
  }
});

function duoMobMaxHpClose(duoMaxHp: number, soloMaxHp: number): boolean {
  return Math.abs(duoMaxHp - Math.round(soloMaxHp * 1.5)) <= 1;
}

test("clearing wave enters 25s camp shop and ready skips to next wave", async () => {
  const server = await bootServer();
  try {
    const joined = await startSolo(server, "alice");
    const matchRoom = server.registry.get(joined.joined.roomCode)!.room as unknown as MatchRoomLike;
    const director = (matchRoom.systems ?? []).find((s) => typeof s.enterCamp === "function");
    assert.ok(director?.enterCamp);

    const previousLayout = JSON.stringify(matchRoom.world.obstacles);
    const shopPhase = waitMessage<{ phase: string; restSec: number }>(joined.room, S2C.PHASE_CHANGED);
    director.enterCamp!(matchRoom);
    const p = await shopPhase;
    assert.equal(p.phase, "shop");
    assert.equal(p.restSec, 25);

    const next = waitMessage<{ wave: number; obstacles: MatchRoomLike['world']['obstacles'] }>(joined.room, S2C.PHASE_CHANGED);
    sendReady(joined.room, true);
    await waitFor(joined.room, (s) => s.phase === "playing" && s.wave === 2);
    const broadcast = await next;
    assert.equal(broadcast.wave,2);
    assert.notEqual(JSON.stringify(broadcast.obstacles),previousLayout,'a wave must not silently reuse the last collision layout');
    assert.deepEqual(broadcast.obstacles,matchRoom.world.obstacles);
    for(const hero of matchRoom.world.heroEntities()) assert.ok(broadcast.obstacles.every(o=>Math.hypot(o.x-hero.x,o.y-hero.y)>o.r+35));
  } finally {
    await server.close();
  }
});

test("demoVfx loadout, sentry turret, boomerang, chain lightning, hourglass & destructible crates", async () => {
  const server = await bootServer();
  try {
    const client = makeClient(server.port);
    const room = await client.create<RoomState>(
      "match",
      {
        mode: "solo",
        name: "demo_tester",
        contractVersion: CONTRACT_VERSION,
        debug: { seed: 99, demoVfx: true, godMode: true },
      },
      RoomState,
    );
    const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
    sendSelectRole(room, "hero");
    sendSelectHero(room, "hero_warrior");
    sendReady(room, true);
    await waitFor(room, (s) => s.phase === "playing");

    const matchRoom = server.registry.get(joined.roomCode)!.room as unknown as MatchRoomLike;
    const player = matchRoom.state.players.get(room.sessionId)!;
    assert.ok(player.ownedItems.includes("item_shotgun_crossbow"));
    assert.ok(player.ownedItems.includes("item_thunder_staff"));
    assert.ok(player.ownedItems.includes("item_boomerang"));
    assert.ok(player.ownedItems.includes("item_sentry_turret"));

    // Verify destructible dungeon crates/chests spawned on wave start
    const crates = [...matchRoom.state.entities.values()].filter(
      (e) => e.kind === "drop" && (e.typeId === "drop_crate" || e.typeId === "drop_chest"),
    );
    assert.ok(crates.length >= 2, "Wave start should spawn dungeon crates/chests");

    const hero = matchRoom.world.heroEntities()[0]!;
    const enemy = matchRoom.spawnMonster("enemy_skeleton_swordsman", hero.x + 110, hero.y, "enemy", false)!;
    const enemy2 = matchRoom.spawnMonster("enemy_skeleton_swordsman", hero.x + 180, hero.y + 30, "enemy", false)!;
    assert.ok(enemy && enemy2);
    enemy.hp = 500;
    enemy.panel.maxHp = 500;
    enemy2.hp = 500;
    enemy2.panel.maxHp = 500;

    const seenKinds = new Set<string>();
    room.onMessage<{ kind: string }>(S2C.EVENT_COMBAT, (e) => seenKinds.add(e.kind));

    // Trigger hero Ultimate + shotgun crossbow + thunder staff + boomerang + sentry turret
    room.send(C2S.ACTIVATE_SKILL, { skillId: "skl_ult_warrior_sword_tempest", targetX: hero.x, targetY: hero.y });
    room.send(C2S.ACTIVATE_SKILL, { skillId: "skl_item_shotgun_crossbow", targetX: enemy.x, targetY: enemy.y });
    room.send(C2S.ACTIVATE_SKILL, { skillId: "skl_item_thunder_staff", targetX: enemy.x, targetY: enemy.y });
    room.send(C2S.ACTIVATE_SKILL, { skillId: "skl_item_boomerang", targetX: enemy.x, targetY: enemy.y });
    room.send(C2S.ACTIVATE_SKILL, { skillId: "skl_item_sentry_turret", targetX: hero.x, targetY: hero.y });

    await waitFor(room, () => matchRoom.world.traps.some((t) => t.kind === "turret"), 3000, 30);
    await waitFor(room, () => matchRoom.world.zones.some((z) => z.kind === "ult_warrior"), 3000, 30);
    await waitFor(room, () => seenKinds.has("ult_cast") && seenKinds.has("chain_lightning") && seenKinds.has("trap_placed") && seenKinds.has("projectile"), 3000, 30);

    // Move hero onto first crate to trigger break
    const firstCrate = crates[0]!;
    const crateRuntime = matchRoom.world.entities.get(firstCrate.id);
    if (crateRuntime) {
      crateRuntime.x = hero.x;
      crateRuntime.y = hero.y;
    }
    await waitFor(room, () => seenKinds.has("crate_break"), 3000, 30);
  } finally {
    await server.close();
  }
});
