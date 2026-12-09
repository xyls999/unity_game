import http from "http";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { MatchRoom } from "./rooms/MatchRoom";
import { globalRegistry, type RoomRegistry } from "./registry/RoomRegistry";

export * from "./systems/BulletHell";
export * from "./systems/CombatSystem";
export * from "./state/World";
export * from "./state/Runtime";
export * from "./config/ConfigDatabase";
export * from "./systems/types";

export interface ServerHandle {
  server: Server;
  registry: RoomRegistry;
  close(): Promise<void>;
}

export interface StartOptions {
  host?: string;
  port?: number;
  registry?: RoomRegistry;
}

export async function startServer(options: StartOptions = {}): Promise<ServerHandle> {
  const host = options.host ?? "0.0.0.0";
  const port = options.port ?? 2567;
  const registry = options.registry ?? globalRegistry;

  const httpServer = http.createServer();
  httpServer.on("request", (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = req.url ?? "/";
    if (url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    const match = url.match(/^\/api\/rooms\/([A-Za-z0-9]{4,8})$/);
    if (match) {
      const code = match[1].toUpperCase();
      const entry = registry.get(code);
      if (!entry) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ code: "ROOM_NOT_FOUND", message: "房间不存在" }));
        return;
      }
      const room = entry.room as { state: { mode: string; phase: string; players: { size: number } } };
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          roomId: entry.roomId,
          code,
          mode: room.state.mode,
          phase: room.state.phase,
          players: room.state.players.size,
          maxPlayers: room.state.mode === "duo" ? 2 : 1,
        }),
      );
      return;
    }
  });

  const transport = new WebSocketTransport({ server: httpServer });
  const server = new Server({ transport });
  server.define("match", MatchRoom);
  await server.listen(port, host);

  return {
    server,
    registry,
    close: async () => {
      for (const entry of registry.values()) {
        (entry.room as { beginShutdown?: () => void }).beginShutdown?.();
      }
      await server.gracefullyShutdown(false);
      httpServer.closeAllConnections?.();
      httpServer.close();
    },
  };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 2567;
  startServer({ host: "0.0.0.0", port })
    .then(() => {
      // eslint-disable-next-line no-console
      console.log(`[echoes] Colyseus server listening on ws://0.0.0.0:${port}`);
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error("[echoes] failed to start server", err);
      process.exit(1);
    });
}
