import { test } from "node:test";
import assert from "node:assert/strict";
import { C2S, MAP_BOUNDS } from "@echoes/shared";
import { bootServer, serverStateOf, startSolo } from "./helpers";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("movement is integrated by the server; the mirror reflects authoritative position", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);
    const entityId = `hero-${solo.room.sessionId}`;
    const entity = solo.room.state.entities.get(entityId);
    assert.ok(entity, "hero entity exists after match start");

    const x0 = entity.x;
    const y0 = entity.y;

    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 1,
      tick: solo.room.state.tick,
      dirX: 1,
      dirY: 0,
      held: true,
    });

    await sleep(250); // ~5 fixed ticks at 20 Hz
    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 2,
      tick: solo.room.state.tick,
      dirX: 0,
      dirY: 0,
      held: false,
    });
    await sleep(100); // allow final patch to settle before snapshot comparison

    const moved = solo.room.state.entities.get(entityId);
    assert.ok(moved);
    assert.ok(moved.x > x0, `x should advance server-side (${x0} -> ${moved.x})`);
    assert.equal(moved.y, y0, "y must be unchanged for a horizontal intent");
    assert.ok(moved.x >= MAP_BOUNDS.minX && moved.x <= MAP_BOUNDS.maxX, "x clamped to map bounds");

    // Authoritative server state matches the client mirror (float32 epsilon).
    const serverEntity = serverStateOf(server, solo.joined.roomCode).entities.get(entityId);
    assert.ok(serverEntity);
    assert.ok(Math.abs(serverEntity.x - moved.x) < 1e-3);
    assert.ok(Math.abs(serverEntity.y - moved.y) < 1e-3);
  } finally {
    await server.close();
  }
});

test("held-zero intent leaves the hero idle inside bounds", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);
    const entityId = `hero-${solo.room.sessionId}`;
    const entity = solo.room.state.entities.get(entityId)!;
    const x0 = entity.x;

    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 1,
      tick: solo.room.state.tick,
      dirX: 0,
      dirY: 0,
      held: false,
    });
    await sleep(150);

    const idle = solo.room.state.entities.get(entityId)!;
    assert.equal(idle.x, x0);
  } finally {
    await server.close();
  }
});
