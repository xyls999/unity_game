import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomState } from "@echoes/shared";
import {
  bootServer,
  serverStateOf,
  startSolo,
  waitMessage,
  type RoomJoinedPayload,
} from "./helpers";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("disconnect holds slot and state inside the grace window; reconnect restores them", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);
    const sessionId = solo.room.sessionId;
    const entityId = `hero-${sessionId}`;
    const player = solo.room.state.players.get(sessionId)!;
    const heroClass = player.heroClass;
    assert.ok(heroClass);
    assert.ok(solo.room.state.entities.has(entityId));

    // Voluntary disconnect; leave the socket closing.
    await solo.room.leave(true);
    await sleep(300);

    // Server still holds the slot, marked offline, within the 30 s grace.
    const heldState = serverStateOf(server, solo.joined.roomCode);
    const heldPlayer = heldState.players.get(sessionId);
    assert.ok(heldPlayer, "player state retained after disconnect");
    assert.equal(heldPlayer.connected, false);
    assert.equal(heldPlayer.heroClass, heroClass);
    assert.ok(heldState.entities.has(entityId), "hero entity retained");

    // Reconnect with the stored reconnection token.
    const room2 = await solo.client.reconnect(solo.room.reconnectionToken, RoomState);
    const rejoined = await waitMessage<RoomJoinedPayload>(room2, "room-joined");
    assert.equal(rejoined.reconnected, true);
    assert.equal(room2.sessionId, sessionId);

    const restored = room2.state.players.get(sessionId);
    assert.ok(restored);
    assert.equal(restored.connected, true);
    assert.equal(restored.heroClass, heroClass);
    assert.equal(restored.name, player.name);
    assert.ok(room2.state.entities.has(entityId), "hero entity still present after reconnect");
  } finally {
    await server.close();
  }
});
