const { startServer } = require("../apps/server/dist/index.js");
const { Client } = require("colyseus.js");

(async () => {
  const handle = await startServer({ host: "127.0.0.1", port: 2599 });
  const port = 2599;
  const client = new Client(`ws://127.0.0.1:${port}`);
  const room = await client.create("match", { mode: "solo", name: "debug" });
  room.onMessage("*", (t, m) => console.log("msg", t, JSON.stringify(m)));
  room.send("select-role", { role: "hero" });
  room.send("select-hero", { heroClass: "warden" });
  room.send("ready-toggle", {});
  await new Promise((r) => setTimeout(r, 1500));
  console.log("phase", room.state.phase, "entities", room.state.entities.size, "players", room.state.players.size);
  for (const p of room.state.players.values()) console.log("player", p.sessionId, p.role, p.heroClass, p.slot);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
