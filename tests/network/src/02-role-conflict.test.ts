import { test } from "node:test";
import assert from "node:assert/strict";
import { C2S, S2C, ErrorCode } from "@echoes/shared";
import {
  bootServer,
  createRoom,
  joinRoom,
  makeClient,
  serverStateOf,
  waitError,
  waitMessage,
  type Joined,
} from "./helpers";

async function selectRole(room: Joined["room"], role: string) {
  const accepted = waitMessage<{ slot: number; role: string }>(room, S2C.ROLE_ACCEPTED);
  room.send(C2S.SELECT_ROLE, { role });
  return accepted;
}

test("commander mode creation is rejected", async () => {
  const server = await bootServer();
  try {
    const client = makeClient(server.port);
    await assert.rejects(async () => {
      await createRoom(client, "commander" as never, "alice");
    });
  } finally {
    await server.close();
  }
});

test("solo room rejects a second player joining", async () => {
  const server = await bootServer();
  try {
    const aClient = makeClient(server.port);
    const a = await createRoom(aClient, "solo", "alice");
    await selectRole(a.room, "hero");

    const bClient = makeClient(server.port);
    await assert.rejects(async () => {
      await joinRoom(bClient, a.room.roomId, "bob");
    });

    const serverState = serverStateOf(server, a.joined.roomCode);
    assert.equal(serverState.players.size, 1);
  } finally {
    await server.close();
  }
});

test("duo room allows two heroes and rejects a third player", async () => {
  const server = await bootServer();
  try {
    const aClient = makeClient(server.port);
    const a = await createRoom(aClient, "duo", "alice");
    const rA = await selectRole(a.room, "hero");
    assert.equal(rA.slot, 0);

    const bClient = makeClient(server.port);
    const b = await joinRoom(bClient, a.room.roomId, "bob");
    const rB = await selectRole(b.room, "hero");
    assert.equal(rB.slot, 1);

    const cClient = makeClient(server.port);
    await assert.rejects(async () => {
      await joinRoom(cClient, a.room.roomId, "cedric");
    });

    const serverState = serverStateOf(server, a.joined.roomCode);
    assert.equal(serverState.players.size, 2);
  } finally {
    await server.close();
  }
});

test("commander role in solo/duo is rejected with ROLE_NOT_ELIGIBLE", async () => {
  const server = await bootServer();
  try {
    const aClient = makeClient(server.port);
    const a = await createRoom(aClient, "duo", "alice");
    const errorPromise = waitError(a.room);
    a.room.send(C2S.SELECT_ROLE, { role: "commander" });
    const err = await errorPromise;
    assert.equal(err.code, ErrorCode.ROLE_NOT_ELIGIBLE);
  } finally {
    await server.close();
  }
});
