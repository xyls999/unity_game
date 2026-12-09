import net from "net";
import { Client, Room } from "colyseus.js";
import {
  CONTRACT_VERSION,
  C2S,
  S2C,
  RoomState,
  type Mode,
} from "@echoes/shared";
import { startServer, type ServerHandle } from "@echoes/server";

export interface RoomJoinedPayload {
  roomCode: string;
  mode: Mode;
  sessionId: string;
  slots: { slot: number; role: string; occupied: boolean }[];
  catalogs: Record<string, string[]>;
  reconnected: boolean;
}

export interface ErrorPayload {
  code: string;
  message: string;
  refSeq?: number;
}

export interface Joined {
  client: Client;
  room: Room<RoomState>;
  joined: RoomJoinedPayload;
}

export interface BootedServer extends ServerHandle {
  port: number;
}

const DEFAULT_TIMEOUT = 3000;

function reservePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = (srv.address() as net.AddressInfo).port;
      srv.close(() => resolve(port));
    });
  });
}

/** Start an in-process Colyseus server on a reserved 127.0.0.1 port. */
export async function bootServer(): Promise<BootedServer> {
  const port = await reservePort();
  const handle = await startServer({ host: "127.0.0.1", port });
  return { ...handle, port };
}

export function makeClient(port: number): Client {
  return new Client(`ws://127.0.0.1:${port}`);
}

export function waitMessage<T>(
  room: Room,
  type: string,
  timeoutMs: number = DEFAULT_TIMEOUT,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      room.onMessage(type, () => undefined);
      reject(new Error(`timeout waiting for message "${type}"`));
    }, timeoutMs);
    room.onMessage(type, (msg: T) => {
      clearTimeout(timer);
      resolve(msg);
    });
  });
}

export function waitError(room: Room, timeoutMs: number = DEFAULT_TIMEOUT): Promise<ErrorPayload> {
  return waitMessage<ErrorPayload>(room, S2C.ERROR, timeoutMs);
}

export async function createRoom(client: Client, mode: Mode, name: string): Promise<Joined> {
  const room = await client.create<RoomState>(
    "match",
    { mode, name, contractVersion: CONTRACT_VERSION },
    RoomState,
  );
  const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
  return { client, room, joined };
}

export async function joinRoom(client: Client, roomId: string, name: string): Promise<Joined> {
  const room = await client.joinById<RoomState>(
    roomId,
    { name, contractVersion: CONTRACT_VERSION },
    RoomState,
  );
  const joined = await waitMessage<RoomJoinedPayload>(room, S2C.ROOM_JOINED);
  return { client, room, joined };
}

/** Poll the client-side mirror until the predicate holds. */
export async function waitFor(
  room: Room<RoomState>,
  pred: (state: RoomState) => boolean,
  timeoutMs: number = DEFAULT_TIMEOUT,
  intervalMs = 25,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (pred(room.state)) return;
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  throw new Error("waitFor: predicate did not hold in time");
}

export function sendSelectRole(room: { send: (t: string, m: unknown) => void }, role: string) {
  room.send(C2S.SELECT_ROLE, { role });
}

export function sendSelectHero(
  room: { send: (t: string, m: unknown) => void },
  heroClass = "warden",
) {
  room.send(C2S.SELECT_HERO, { heroClass });
}

export function sendReady(room: { send: (t: string, m: unknown) => void }, ready: boolean) {
  room.send(C2S.READY_TOGGLE, { ready });
}

/** Create a solo room, pick a class, ready up, and wait until playing. */
export async function startSolo(server: BootedServer, name = "alice"): Promise<Joined> {
  const client = makeClient(server.port);
  const joined = await createRoom(client, "solo", name);
  sendSelectRole(joined.room, "hero");
  sendSelectHero(joined.room, "warden");
  sendReady(joined.room, true);
  await waitFor(joined.room, (s) => s.phase === "playing");
  return joined;
}

/** Read the authoritative server-side state for a room by code (in-process). */
export function serverStateOf(server: BootedServer, roomCode: string): RoomState {
  const entry = server.registry.get(roomCode);
  if (!entry) throw new Error(`no room registered for code ${roomCode}`);
  const room = entry.room as unknown as { state: RoomState };
  return room.state;
}
