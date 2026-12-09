import { test } from "node:test";
import assert from "node:assert/strict";
import { C2S, S2C } from "@echoes/shared";
import { bootServer, startSolo, waitMessage } from "./helpers";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("server pause freezes the authoritative tick for all clients; resume advances it", async () => {
  const server = await bootServer();
  try {
    const solo = await startSolo(server);
    const pausedMsg = waitMessage<{ paused: boolean; requesterId: string }>(solo.room, S2C.PAUSED);
    solo.room.send(C2S.PAUSE_TOGGLE, { paused: true });
    const paused = await pausedMsg;
    assert.equal(paused.paused, true);
    const tickPaused = solo.room.state.tick;

    await sleep(250); // several fixed ticks would have advanced otherwise
    assert.ok(
      solo.room.state.tick - tickPaused <= 1,
      "tick must hold while paused",
    );

    const resumedMsg = waitMessage<{ paused: boolean }>(solo.room, S2C.PAUSED);
    solo.room.send(C2S.PAUSE_TOGGLE, { paused: false });
    const resumed = await resumedMsg;
    assert.equal(resumed.paused, false);

    await sleep(200);
    assert.ok(solo.room.state.tick > tickPaused, "tick resumes after unpause");
  } finally {
    await server.close();
  }
});
