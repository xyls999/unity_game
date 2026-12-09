import { test } from "node:test";
import assert from "node:assert/strict";
import { S2C, ErrorCode } from "@echoes/shared";
import {
  bootServer,
  createRoom,
  joinRoom,
  makeClient,
  sendReady,
  sendSelectHero,
  sendSelectRole,
  waitError,
  waitFor,
  waitMessage,
} from "./helpers";

test("match does not start until every required slot is filled and ready", async () => {
  const server = await bootServer();
  try {
    const aClient = makeClient(server.port);
    const a = await createRoom(aClient, "duo", "alice");
    sendSelectRole(a.room, "hero");
    sendSelectHero(a.room);
    sendReady(a.room, true);

    // One ready hero in a duo room: still in lobby.
    await waitFor(a.room, (s) => s.phase === "lobby");
    assert.equal(a.room.state.phase, "lobby");

    const bClient = makeClient(server.port);
    const b = await joinRoom(bClient, a.room.roomId, "bob");
    sendSelectRole(b.room, "hero");
    sendSelectHero(b.room);

    const phaseChanged = waitMessage<{ phase: string }>(b.room, S2C.PHASE_CHANGED);
    sendReady(b.room, true);

    const change = await phaseChanged;
    assert.equal(change.phase, "playing");
    await waitFor(a.room, (s) => s.phase === "playing");
    assert.equal(a.room.state.phase, "playing");
    assert.equal(b.room.state.phase, "playing");
  } finally {
    await server.close();
  }
});

test("hero cannot ready before picking a class", async () => {
  const server = await bootServer();
  try {
    const aClient = makeClient(server.port);
    const a = await createRoom(aClient, "solo", "alice");
    sendSelectRole(a.room, "hero");
    const errorPromise = waitError(a.room);
    sendReady(a.room, true);
    const err = await errorPromise;
    assert.equal(err.code, ErrorCode.NOT_YOUR_TURN);
    assert.equal(a.room.state.phase, "lobby");
  } finally {
    await server.close();
  }
});
