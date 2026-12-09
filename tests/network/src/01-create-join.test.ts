import { test } from "node:test";
import assert from "node:assert/strict";
import { bootServer, createRoom, joinRoom, makeClient, serverStateOf, waitFor } from "./helpers";

test("create issues a 6-letter code; a second client joins an existing room by code", async () => {
  const server = await bootServer();
  try {
    // Host creates a solo room.
    const hostClient = makeClient(server.port);
    const host = await createRoom(hostClient, "solo", "alice");
    assert.match(host.joined.roomCode, /^[ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
    assert.equal(host.joined.mode, "solo");
    assert.ok(host.joined.sessionId.length > 0);

    // Host creates a duo room; a peer joins it by code.
    const host2Client = makeClient(server.port);
    const host2 = await createRoom(host2Client, "duo", "bob");
    const peerClient = makeClient(server.port);
    const entry = server.registry.get(host2.joined.roomCode);
    assert.ok(entry, "registry maps code to room");

    const peer = await joinRoom(peerClient, entry!.roomId, "carol");
    assert.equal(peer.joined.roomCode, host2.joined.roomCode);
    assert.equal(peer.joined.mode, "duo");
    assert.equal(host2.room.state.mode, "duo");
    assert.equal(peer.room.state.mode, "duo");
    await waitFor(host2.room, (s) => s.players.size === 2);
    assert.equal(host2.room.state.players.size, 2);

    // Authoritative server-side state matches the client mirrors.
    const serverState = serverStateOf(server, host2.joined.roomCode);
    assert.equal(serverState.players.size, 2);
  } finally {
    await server.close();
  }
});
