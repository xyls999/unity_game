import { Client, Room } from "colyseus.js";
import {
  CONTRACT_VERSION,
  C2S,
  S2C,
  RoomState,
  type Mode,
} from "@echoes/shared";
import { ProfileStore } from "../storage/ProfileStore";

export interface JoinedInfo {
  contractVersion: string;
  sessionId?: string;
  roomCode: string;
  roomId: string;
  mode: Mode;
  reconnected: boolean;
  obstacles?: { x: number; y: number; r: number; kind: string }[];
}

export interface ShopCatalogSnapshot {
  activeItems: { id: string; name: string; name_en?: string; price: number; owned: boolean; cooldownSec: number; skillId: string }[];
  passiveItems: { id: string; upgradeId?: string; name: string; name_en?: string; desc?: string; price: number; owned: number; maxStack: number }[];
  attributeUpgrades: { id: string; name: string; name_en?: string; price: number; owned: number; maxStack: number }[];
  buildings: { id: string; name: string; kind: string; level: number; maxLevel: number; nextPrice: number | null; effectsPerLevel: Record<string, number> }[];
  classChanges: { id: string; name: string; from: string; price: number; discountedPrice: number; discount: number; available: boolean }[];
}

export interface CombatEvent {
  sourceId: string;
  targetId: string;
  amount: number;
  crit: boolean;
  charged?: boolean;
  kind: string;
  skillId: string;
  shape?: string;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  dirX?: number;
  dirY?: number;
  length?: number;
  width?: number;
  radius?: number;
  durationSec?: number;
  lifeSec?: number;
  points?: { x: number; y: number }[];
  heroType?: string;
}

type ListenerMap = {
  joined: (info: JoinedInfo) => void;
  phase: (payload: Record<string, unknown>) => void;
  upgrades: (offers: string[]) => void;
  shop: (catalog: ShopCatalogSnapshot) => void;
  combat: (evt: CombatEvent) => void;
  drop: (evt: Record<string, unknown>) => void;
  wave: (evt: Record<string, unknown>) => void;
  paused: (paused: boolean) => void;
  gameover: (payload: { winner: string; reason: string; wave: number }) => void;
  error: (payload: { code: string; message: string; refSeq?: number }) => void;
  stateChange: () => void;
  disconnected: () => void;
};

class GameClientImpl {
  private client: Client | null = null;
  room: Room<RoomState> | null = null;
  joinedInfo: JoinedInfo | null = null;
  shopCatalog: ShopCatalogSnapshot | null = null;
  pendingUpgrades: string[] = [];
  lastPhasePayload: Record<string, unknown> | null = null;
  obstacles: { x: number; y: number; r: number; kind: string }[] = [];
  lastError = "";
  private moveSeq = 1;
  private listeners: { [K in keyof ListenerMap]: Set<ListenerMap[K]> } = {
    joined: new Set(),
    phase: new Set(),
    upgrades: new Set(),
    shop: new Set(),
    combat: new Set(),
    drop: new Set(),
    wave: new Set(),
    paused: new Set(),
    gameover: new Set(),
    error: new Set(),
    stateChange: new Set(),
    disconnected: new Set(),
  };

  resolveHttpBase(): string {
    const urlParams = new URLSearchParams(window.location.search);
    const explicit = urlParams.get("server") || ProfileStore.get().lastServerHost;
    if (explicit) {
      if (explicit.startsWith("http://") || explicit.startsWith("https://")) return explicit;
      return `http://${explicit}`;
    }
    const host = window.location.hostname || "127.0.0.1";
    if (window.location.port === "9022") {
      return `${window.location.protocol}//${host}:9022/colyseus`;
    }
    return `http://${host}:2567`;
  }

  resolveWsUrl(): string {
    return this.resolveHttpBase().replace(/^http/, "ws");
  }

  private ensureClient(): Client {
    this.client = new Client(this.resolveWsUrl());
    return this.client;
  }

  on<K extends keyof ListenerMap>(event: K, fn: ListenerMap[K]): () => void {
    this.listeners[event].add(fn);
    return () => {
      this.listeners[event].delete(fn);
    };
  }

  private emit<K extends keyof ListenerMap>(event: K, ...args: Parameters<ListenerMap[K]>): void {
    for (const fn of this.listeners[event]) {
      (fn as (...a: Parameters<ListenerMap[K]>) => void)(...args);
    }
  }

  async checkServerHealth(): Promise<boolean> {
    try {
      const resp = await fetch(`${this.resolveHttpBase()}/health`);
      return resp.ok;
    } catch {
      return false;
    }
  }

  async createMatch(mode: Mode, name: string, debug?: Record<string, unknown>): Promise<void> {
    this.clearSessionState();
    const client = this.ensureClient();
    const profile = ProfileStore.get();
    const room = await client.create<RoomState>(
      "match",
      {
        mode,
        name,
        contractVersion: CONTRACT_VERSION,
        persisted: { buildings: profile.buildings },
        debug: debug ?? {},
      },
      RoomState,
    );
    await this.bindRoom(room);
  }

  async joinByCode(code: string, name: string): Promise<void> {
    this.clearSessionState();
    const cleanCode = code.trim().toUpperCase();
    const resp = await fetch(`${this.resolveHttpBase()}/api/rooms/${cleanCode}`);
    if (!resp.ok) {
      const err = (await resp.json().catch(() => ({}))) as { message?: string };
      throw new Error(err.message ?? `未找到房间 ${cleanCode}`);
    }
    const info = (await resp.json()) as { roomId: string };
    const client = this.ensureClient();
    const profile = ProfileStore.get();
    const room = await client.joinById<RoomState>(
      info.roomId,
      {
        name,
        contractVersion: CONTRACT_VERSION,
        persisted: { buildings: profile.buildings },
      },
      RoomState,
    );
    await this.bindRoom(room);
  }

  async tryResumeSavedSession(): Promise<boolean> {
    const token = window.sessionStorage.getItem("echoes_reconnection_token");
    if (!token) return false;
    try {
      const client = this.ensureClient();
      const room = await client.reconnect<RoomState>(token, RoomState);
      await this.bindRoom(room);
      return true;
    } catch {
      window.sessionStorage.removeItem("echoes_reconnection_token");
      return false;
    }
  }

  private async bindRoom(room: Room<RoomState>): Promise<void> {
    this.room = room;
    this.moveSeq = 1;
    try {
      window.sessionStorage.setItem("echoes_reconnection_token", room.reconnectionToken);
    } catch {
      // ignore
    }

    const joinedPromise = new Promise<void>((resolve) => {
      room.onMessage(S2C.ROOM_JOINED, (info: JoinedInfo) => {
        this.joinedInfo = info;
        if (info.obstacles) this.obstacles = info.obstacles;
        this.emit("joined", info);
        resolve();
      });
    });

    room.onMessage(S2C.ROLE_ACCEPTED, () => {
      this.emit("stateChange");
    });
    room.onMessage(S2C.PHASE_CHANGED, (payload: Record<string, unknown>) => {
      this.lastPhasePayload = payload;
      if (Array.isArray(payload.obstacles)) this.obstacles = payload.obstacles as typeof this.obstacles;
      this.emit("phase", payload);
      this.emit("stateChange");
    });
    room.onMessage(S2C.UPGRADE_OFFERS, (payload: { sessionId: string; offers: string[] }) => {
      if (payload.sessionId === room.sessionId) {
        this.pendingUpgrades = payload.offers;
        this.emit("upgrades", payload.offers);
      }
    });
    room.onMessage(S2C.SHOP_CATALOG, (catalog: ShopCatalogSnapshot) => {
      this.shopCatalog = catalog;
      this.emit("shop", catalog);
    });
    room.onMessage(S2C.EVENT_COMBAT, (evt: CombatEvent) => {
      this.emit("combat", evt);
    });
    room.onMessage(S2C.EVENT_DROP, (evt: Record<string, unknown>) => {
      this.emit("drop", evt);
    });
    room.onMessage(S2C.EVENT_WAVE, (evt: Record<string, unknown>) => {
      this.emit("wave", evt);
    });
    room.onMessage(S2C.PAUSED, (payload: { paused: boolean }) => {
      this.emit("paused", payload.paused);
      this.emit("stateChange");
    });
    room.onMessage(S2C.GAME_OVER, (payload: { winner: string; reason: string; wave: number }) => {
      try { window.sessionStorage.removeItem("echoes_reconnection_token"); } catch {}
      this.emit("gameover", payload);
      this.emit("stateChange");
    });
    room.onMessage(S2C.ERROR, (err: { code: string; message: string; refSeq?: number }) => {
      this.lastError = err.message;
      this.emit("error", err);
    });

    room.onStateChange(() => {
      this.emit("stateChange");
    });

    room.onLeave(() => {
      this.emit("disconnected");
    });

    await Promise.race([
      joinedPromise,
      new Promise<void>((resolve) => setTimeout(resolve, 1500)),
    ]);
  }

  clearSessionState(): void {
    this.pendingUpgrades = [];
    this.shopCatalog = null;
    this.lastError = "";
  }

  selectRoleHero(): void {
    this.room?.send(C2S.SELECT_ROLE, { role: "hero" });
  }

  selectHero(heroClass: string): void {
    this.room?.send(C2S.SELECT_HERO, { heroClass });
  }

  toggleReady(): void {
    this.room?.send(C2S.READY_TOGGLE, {});
  }

  sendMove(dirX: number, dirY: number, held: boolean): void {
    if (!this.room) return;
    this.room.send(C2S.MOVE_COMMAND, {
      seq: this.moveSeq++,
      tick: this.room.state.tick,
      dirX,
      dirY,
      held,
    });
  }

  sendGuard(held: boolean): void {
    if (!this.room) return;
    this.room.send(C2S.GUARD_COMMAND, { held });
  }

  sendUsePotion(): void {
    if (!this.room) return;
    this.room.send(C2S.USE_POTION, {});
  }

  sendDash(dirX: number, dirY: number): void {
    if (!this.room) return;
    this.room.send(C2S.DASH_COMMAND, { dirX, dirY });
  }

  castSkill(skillId: string, targetX: number, targetY: number, charged = false): void {
    if (!this.room) return;
    this.room.send(C2S.ACTIVATE_SKILL, {
      skillId,
      tick: this.room.state.tick,
      targetX,
      targetY,
      charged,
    });
  }

  chooseUpgrade(upgradeId: string): void {
    this.pendingUpgrades = [];
    this.room?.send(C2S.CHOOSE_UPGRADE, { upgradeId });
  }

  shopBuy(kind: string, entryId: string): void {
    this.room?.send(C2S.SHOP_BUY, { kind, entryId });
  }

  togglePause(): void {
    this.room?.send(C2S.PAUSE_TOGGLE, {});
  }

  leaveRoom(): void {
    window.sessionStorage.removeItem("echoes_reconnection_token");
    this.room?.send(C2S.LEAVE_ROOM, {});
    this.room?.leave(true);
    this.room = null;
    this.joinedInfo = null;
    this.clearSessionState();
  }
}

export const GameClient = new GameClientImpl();
