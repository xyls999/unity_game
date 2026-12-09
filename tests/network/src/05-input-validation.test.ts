import { test } from "node:test";
import assert from "node:assert/strict";
import { C2S, ErrorCode } from "@echoes/shared";
import { bootServer, serverStateOf, startSolo, waitError } from "./helpers";

test("out-of-range direction is rejected; position is unchanged", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);
    const entityId = `hero-${solo.room.sessionId}`;
    const x0 = solo.room.state.entities.get(entityId)!.x;

    const errorPromise = waitError(solo.room);
    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 1,
      tick: solo.room.state.tick,
      dirX: 5,
      dirY: 0,
      held: true,
    });
    const err = await errorPromise;
    assert.equal(err.code, ErrorCode.INVALID_PAYLOAD);
    assert.equal(err.refSeq, 1);

    await new Promise((r) => setTimeout(r, 150));
    const entity = serverStateOf(server, solo.joined.roomCode).entities.get(entityId)!;
    assert.equal(entity.x, x0, "rejected intent must not move the hero");
  } finally {
    await server.close();
  }
});

test("duplicate sequence number is discarded with DUPLICATE_SEQ", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);

    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 7,
      tick: solo.room.state.tick,
      dirX: 0,
      dirY: 1,
      held: true,
    });

    const dupError = waitError(solo.room);
    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 7,
      tick: solo.room.state.tick,
      dirX: 1,
      dirY: 0,
      held: true,
    });
    const err = await dupError;
    assert.equal(err.code, ErrorCode.DUPLICATE_SEQ);
    assert.equal(err.refSeq, 7);
  } finally {
    await server.close();
  }
});

test("stale snapshot tick is rejected with STALE_INPUT", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);
    const staleTick = solo.room.state.tick - 20;

    const errorPromise = waitError(solo.room);
    solo.room.send(C2S.MOVE_COMMAND, {
      seq: 9,
      tick: staleTick,
      dirX: 1,
      dirY: 0,
      held: true,
    });
    const err = await errorPromise;
    assert.equal(err.code, ErrorCode.STALE_INPUT);
    assert.equal(err.refSeq, 9);
  } finally {
    await server.close();
  }
});
