import { Room, type Client } from "@colyseus/core";
import {
  C2S,
  S2C,
  ErrorCode,
  TICK_DT_MS,
  ROOM_CODE_LENGTH,
  ROOM_CODE_ALPHABET,
  CONTRACT_VERSION,
  type Mode,
} from "@echoes/shared";
import { RoomState, PlayerState, EntityState } from "@echoes/shared";
import { getConfig, type ConfigDatabase } from "../config/ConfigDatabase";
import { globalRegistry } from "../registry/RoomRegistry";
import { World } from "../state/World";
import {
  RuntimeEntity,
  deriveHeroPanel,
  deriveMonsterPanel,
  nextEntityId,
  type Panel,
} from "../state/Runtime";
import { MovementSystem } from "../systems/MovementSystem";
import { CombatSystem } from "../systems/CombatSystem";
import { DropSystem, makeDrop } from "../systems/DropSystem";
import { EconomySystem } from "../systems/EconomySystem";
import { UpgradeSystem } from "../systems/UpgradeSystem";
import { ShopSystem, type BuyResult } from "../systems/ShopSystem";
import { WaveDirector } from "../systems/WaveDirector";
import { buildArenaLayout } from '../systems/ArenaLayout';
import {
  validateMoveCommand,
  validateRoleSelection,
  validateHeroSelection,
  validateName,
} from "../validation/validate";
import type { MoveIntent, PendingCast, TickContext, TickSystem } from "../systems/types";
import { hpMulForWave, atkMulForWave, expMulForWave, goldMulForWave } from "../systems/formulas";

interface PersistedProfile {
  buildings?: Record<string, number>;
}

/**
 * Match room: solo endless rogue or duo co-op. Heroes only; there is no
 * commander / third slot. The server is authoritative for movement, combat,
 * drops, economy and waves; clients mirror state and forward inputs.
 */
export class MatchRoom extends Room<RoomState> {
  config: ConfigDatabase = getConfig();
  world!: World;
  private intents = new Map<string, MoveIntent>();
  private pendingCasts: PendingCast[] = [];
  private castsBySession = new Map<string, { count: number; windowStart: number }>();
  private combat = new CombatSystem();
  private systems: TickSystem[] = [
    new MovementSystem(),
    this.combat,
    new DropSystem(),
    new EconomySystem(),
    new WaveDirector(),
  ];
  private shop = new ShopSystem();
  private code = "";
  private reconnectTimers = new Map<string, NodeJS.Timeout>();
  private reconnections = new Set<{ reject: () => void }>();
  private pendingOffers = new Map<string, string[]>();
  private explicitLeaves = new Set<string>();
  private disposing = false;
  private debug: Record<string, unknown> = {};
  get crownShowcase(): boolean {
    return this.debug.demoVfx === true && this.state.mode === 'solo' && this.debug.startWave === 5;
  }

  get firstActOnly():boolean { return this.debug.firstActOnly===true; }

  onCreate(options: Record<string, unknown>): void {
    this.state = new RoomState();
    this.state.contractVersion = CONTRACT_VERSION;
    const rawMode = String(options.mode ?? "solo");
    if (rawMode !== "solo" && rawMode !== "duo" && rawMode !== "trio" && rawMode !== "pvp") {
      throw new Error(`Unsupported mode: ${rawMode}`);
    }
    this.state.mode = rawMode as Mode;
    this.maxClients = this.state.mode === "trio" ? 3 : (this.state.mode === "duo" || this.state.mode === "pvp") ? 2 : 1;
    this.debug = (options.debug as Record<string, unknown>) ?? {};
    this.arenaSeed=this.reproducibleSeed();
    this.world = new World(this.arenaSeed);
    this.code = this.generateCode();
    this.configureArena('biome_drowned_necropolis',1);

    this.onMessage(C2S.SELECT_ROLE, (client, payload) => this.handleSelectRole(client, payload));
    this.onMessage(C2S.SELECT_HERO, (client, payload) => this.handleSelectHero(client, payload));
    this.onMessage(C2S.READY_TOGGLE, (client) => this.handleReadyToggle(client));
    this.onMessage(C2S.MOVE_COMMAND, (client, payload) => this.handleMoveCommand(client, payload));
    this.onMessage(C2S.GUARD_COMMAND, (client, payload) => this.handleGuardCommand(client, payload));
    this.onMessage(C2S.USE_POTION, (client) => this.handleUsePotion(client));
    this.onMessage(C2S.DASH_COMMAND, (client, payload) => this.handleDashCommand(client, payload));
    this.onMessage(C2S.ACTIVATE_SKILL, (client, payload) => this.handleActivateSkill(client, payload));
    this.onMessage(C2S.CHOOSE_UPGRADE, (client, payload) => this.handleChooseUpgrade(client, payload));
    this.onMessage(C2S.SHOP_BUY, (client, payload) => this.handleShopBuy(client, payload));
    this.onMessage(C2S.PAUSE_TOGGLE, (client) => this.handlePauseToggle(client));
    this.onMessage(C2S.LEAVE_ROOM, (client) => this.leave(client));
    this.onMessage("*", (client, type) => {
      this.sendError(client, ErrorCode.UNKNOWN_MESSAGE, `未知消息: ${String(type)}`);
    });

    this.setSimulationInterval(() => this.tick(), TICK_DT_MS);
    globalRegistry.register({ roomId: this.roomId, code: this.code, room: this });
  }

  beginShutdown(): void {
    this.disposing = true;
    for (const timer of this.reconnectTimers.values()) clearTimeout(timer);
    this.reconnectTimers.clear();
    for (const deferral of this.reconnections) {
      try {
        deferral.reject();
      } catch {
        // ignore if already settled
      }
    }
    this.reconnections.clear();
  }

  onDispose(): void {
    this.beginShutdown();
    globalRegistry.unregister(this.code);
  }

  onJoin(client: Client, options: Record<string, unknown>): void {
    if (options.contractVersion && options.contractVersion !== CONTRACT_VERSION) {
      this.sendError(client, ErrorCode.CONTRACT_MISMATCH, "协议版本不匹配");
      client.leave();
      return;
    }
    const name = validateName(String(options.name ?? ""));
    if (!name) {
      this.sendError(client, ErrorCode.INVALID_PAYLOAD, "昵称非法");
      client.leave();
      return;
    }

    const prior = [...this.state.players.values()].find((p) => p.sessionId === client.sessionId);
    if (prior) {
      prior.connected = true;
      const timer = this.reconnectTimers.get(client.sessionId);
      if (timer) clearTimeout(timer);
      this.reconnectTimers.delete(client.sessionId);
      client.send(S2C.ROOM_JOINED, this.joinPayload(true, client.sessionId));
      return;
    }

    if (this.state.players.size >= this.maxHeroes()) {
      this.sendError(client, ErrorCode.ROOM_FULL, "房间已满");
      client.leave();
      return;
    }

    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.name = name;
    player.connected = true;
    player.reviveCharges = (this.state.mode === "duo" || this.state.mode === "trio") ? 3 : 0;
    const persisted = (options.persisted ?? {}) as PersistedProfile;
    if (!this.firstActOnly) {
      for (const [b, level] of Object.entries(persisted.buildings ?? {})) {
        if (b.startsWith("building_") && typeof level === "number" && Number.isFinite(level) && level >= 0 && level <= 5) {
          player.buildingLevels.set(b, Math.floor(level));
        }
      }
    }
    this.state.players.set(client.sessionId, player);
    if (this.state.mode === "pvp") {
      if (!this.state.p1SessionId) this.state.p1SessionId = client.sessionId;
      else if (!this.state.p2SessionId) this.state.p2SessionId = client.sessionId;
    }
    client.send(S2C.ROOM_JOINED, this.joinPayload(false, client.sessionId));
  }

  onLeave(client: Client, consented?: boolean): void {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    player.connected = false;
    if (this.disposing || this.explicitLeaves.has(client.sessionId)) {
      this.explicitLeaves.delete(client.sessionId);
      this.state.players.delete(client.sessionId);
      this.intents.delete(client.sessionId);
      return;
    }
    void consented;
    const deferral = this.allowReconnection(client, 30);
    const handle = deferral as unknown as { reject: () => void };
    this.reconnections.add(handle);
    deferral
      .then((reconnected) => {
        this.reconnections.delete(handle);
        player.connected = true;
        reconnected.send(S2C.ROOM_JOINED, this.joinPayload(true, reconnected.sessionId));
      })
      .catch(() => {
        this.reconnections.delete(handle);
        this.state.players.delete(client.sessionId);
        this.intents.delete(client.sessionId);
      });
  }

  // ---------------------------------------------------------- joining

  private joinPayload(reconnected: boolean, sessionId: string) {
    return {
      contractVersion: CONTRACT_VERSION,
      sessionId,
      roomCode: this.code,
      roomId: this.roomId,
      mode: this.state.mode,
      reconnected,
      players: [...this.state.players.values()].map((p) => ({
        sessionId: p.sessionId,
        slot: p.slot,
        role: p.role,
        heroClass: p.heroClass,
        ready: p.ready,
        name: p.name,
      })),
      heroCatalog: this.config.heroCatalog(),
      obstacles: this.world.obstacles,
    };
  }

  private handleSelectRole(client: Client, payload: unknown): void {
    const check = validateRoleSelection(payload, this.state.mode);
    if (!check.ok) {
      this.sendError(client, ErrorCode[check.code as keyof typeof ErrorCode] ?? ErrorCode.ROLE_NOT_ELIGIBLE, check.message);
      return;
    }
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    // Solo/duo: every slot is a hero slot.
    const taken = [...this.state.players.values()].filter((p) => p.sessionId !== client.sessionId);
    if (taken.length >= this.maxHeroes()) {
      this.sendError(client, ErrorCode.SLOT_TAKEN, "英雄位已被占用");
      return;
    }
    player.role = "hero";
    player.slot = this.heroSlotsTaken();
    client.send(S2C.ROLE_ACCEPTED, { sessionId: client.sessionId, role: "hero", slot: player.slot });
  }

  private handleSelectHero(client: Client, payload: unknown): void {
    const check = validateHeroSelection(payload);
    if (!check.ok) {
      this.sendError(client, ErrorCode[check.code as keyof typeof ErrorCode] ?? ErrorCode.UNKNOWN_CATALOG_ID, check.message);
      return;
    }
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    const resolved = this.config.resolveHeroClass(check.heroClass ?? "");
    if (!this.config.heroBase(resolved) && !this.config.heroAdv(resolved)) {
      this.sendError(client, ErrorCode.UNKNOWN_CATALOG_ID, "职业不存在");
      return;
    }
    player.heroClass = resolved;
  }

  private handleReadyToggle(client: Client): void {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    if (!player.heroClass) {
      this.sendError(client, ErrorCode.NOT_YOUR_TURN, "选择职业后才能准备");
      return;
    }
    player.ready = !player.ready;

    const heroes = [...this.state.players.values()];
    const fullHeroes = heroes.length === this.maxHeroes();
    const allReady = fullHeroes && heroes.every((h) => h.ready);
    if (allReady && this.state.phase === "lobby") {
      this.startMatch();
    } else if (allReady && this.state.phase === "shop") {
      const director = this.systems.find((s) => s instanceof WaveDirector) as WaveDirector | undefined;
      director?.startNextWave(this);
    } else if (allReady && this.state.phase === "pvp_prep") {
      this.startPvPRound();
    }
  }

  // ---------------------------------------------------------- match flow

  private startMatch(): void {
    if (this.state.mode === "pvp") {
      this.state.phase = "pvp_prep";
      this.state.waveTimer = 15;
      this.state.banner = "双人PVP决斗 · 开局备战 (15s)";
      this.configureArena('biome_pvp_colosseum', 1);
      this.state.biome = 'biome_pvp_colosseum';
      this.spawnHeroes();
      this.syncSchema();
      this.broadcastShopCatalogs();
      this.emitPhase(this.state.phase, { wave: 1, title: '沉渊血斗场 · PVP DUEL', subtitle: '双人巅峰对决 · 三局两胜 (BO3)' });
      return;
    }
    this.state.phase = "playing";
    this.spawnHeroes();
    this.directorStart();
    if (this.debug.enterCampImmediately) {
      const director = this.systems.find((s) => s instanceof WaveDirector) as WaveDirector | undefined;
      director?.enterCamp(this);
    }
    if (this.debug.triggerUpgrade) {
      const hero = this.world.heroEntities()[0];
      if (hero) this.addHeroExp(hero, 60);
    }
    this.syncSchema();
    this.broadcastShopCatalogs();
    this.emitPhase(this.state.phase, { wave: this.state.wave });
  }

  private spawnHeroes(): void {
    const heroPlayers = [...this.state.players.values()];
    heroPlayers.forEach((player, idx) => {
      player.ready = false;
      const bonusLvl = Math.max(0, Number(this.debug.bonusLevel ?? 0));
      if (bonusLvl > 1) player.level = bonusLvl;
      if (this.debug.demoVfx && !this.crownShowcase) {
        player.ownedItems.push("item_shotgun_crossbow", "item_thunder_staff", "item_boomerang", "item_sentry_turret");
        player.stackCounts.set("passive_multishot", 1);
        player.stackCounts.set("passive_chain_lightning", 2);
        player.stackCounts.set("passive_ember_explosion", 1);
        player.stackCounts.set("passive_crit", 2);
      }
      const panel = this.panelForHero(player);
      let x = this.crownShowcase ? 1200 : 260 + idx * 160;
      let y = this.crownShowcase ? 815 : 700 + idx * 80;
      if (this.state.mode === "pvp") {
        x = idx === 0 ? 650 : 1910;
        y = 780;
      }
      const hero = new RuntimeEntity({
        id: `hero-${player.sessionId}`,
        kind: "hero",
        typeId: player.heroClass,
        team: "hero",
        x,
        y,
        hp: panel.maxHp,
        maxHp: panel.maxHp,
        radius: panel.radius,
        level: player.level,
      });
      hero.panel = panel;
      hero.sessionId = player.sessionId;
      hero.playerSlot = player.slot;
      const base = this.config.heroBase(player.heroClass) ?? this.config.heroAdv(player.heroClass);
      if (base) {
        hero.stateData.autoSkill = base.autoSkill;
        hero.stateData.activeSkills = this.firstActOnly ? [] : [...base.activeSkills];
      }
      const hc = player.heroClass ?? "";
      player.maxStaminaCharges = hc.includes("mage") ? 1 : (hc.includes("warrior") || hc.includes("paladin") || hc.includes("berserker") ? 2 : 3);
      player.staminaCharges = player.maxStaminaCharges;
      player.staminaRechargeTimer = 0;
      this.world.entities.set(hero.id, hero);
      const vaultLvl = this.firstActOnly ? 0 : (player.buildingLevels.get("building_ember_vault") ?? 0);
      player.heroGold = (this.state.mode === "pvp" ? 180 : 20) + vaultLvl * 50 + Number(this.debug.bonusGold ?? 0);
    });
  }

  private panelForHero(player: PlayerState): Panel {
    const adv = this.config.heroAdv(player.heroClass);
    const base = this.config.heroBase(adv?.from ?? player.heroClass) ?? this.config.heroBase('hero_warrior')!;
    const stacks: Record<string, number> = {};
    for (const [k, v] of player.stackCounts) stacks[k] = v;
    const buildings: Record<string, number> = {};
    for (const [k, v] of player.buildingLevels) buildings[k] = v;
    return deriveHeroPanel(base, adv, player.level, stacks, buildings);
  }

  spawnMonster(typeId: string, x: number, y: number, team: "hero" | "enemy" = "enemy", boss = false): RuntimeEntity | null {
    if (this.world.monsterCount() >= 140) return null;
    const cfg = this.config.monster(typeId) ?? this.config.boss(typeId);
    if (!cfg) return null;
    const wave = this.world.wave;
    // Duo co-op scaling: ~1.8× count is handled by the director; HP ~1.5× here.
    const duoHpMul = this.state.mode === "duo" ? 1.5 : 1;
    const panel = deriveMonsterPanel(
      cfg as import("../config/ConfigDatabase").MonsterCfg,
      (boss ? hpMulForWave(wave) * this.directorBossHpMul(wave) : hpMulForWave(wave)) * duoHpMul,
      atkMulForWave(wave),
      0,
      undefined,
    );
    if(this.crownShowcase&&wave===5){
      if(boss)panel.maxHp=Math.round(panel.maxHp*.20);
      panel.atk=Math.max(1,Math.round(panel.atk*.7));
    }else if(this.firstActOnly&&boss&&wave>=5){
      panel.maxHp=Math.round(panel.maxHp*.38);
    }
    const point =
      x === 0 && y === 0
        ? boss
          ? { x: 820, y: 740 }
          : this.spawnPointForLane(this.world.rng.int(0, 2))
        : { x, y };
    const monster = new RuntimeEntity({
      id: nextEntityId(boss ? "boss" : "mob"),
      kind: "monster",
      typeId,
      team,
      x: point.x,
      y: point.y,
      hp: panel.maxHp,
      maxHp: panel.maxHp,
      radius: panel.radius,
    });
    monster.panel = panel;
    monster.attackCooldown = 0.8;
    monster.stateData.isBoss = boss;
    if (boss) monster.bossPhase = "P1";
    const skillId = cfg.skills?.[0];
    if (skillId) monster.stateData.autoSkill = skillId;
    this.world.entities.set(monster.id, monster);
    return monster;
  }

  spawnPointForLane(lane: number): { x: number; y: number } {
    const yBands: Record<number, [number, number]> = {
      0: [420, 580],
      1: [640, 840],
      2: [880, 1060],
    };
    const [y0, y1] = yBands[lane] ?? yBands[1];
    for(let attempt=0;attempt<10;attempt++){
      const point={x:this.world.rng.int(760,1180),y:this.world.rng.int(y0,y1)};
      if(this.world.obstacles.every(o=>Math.hypot(o.x-point.x,o.y-point.y)>o.r+58))return point;
    }
    return {x:820,y:740};
  }

  // ---------------------------------------------------------- tick

  private applyMoveIntents(): void {
    for (const hero of this.world.heroEntities()) {
      if (hero.state === "dead") continue;
      const intent = this.intents.get(hero.sessionId);
      if (intent && intent.held) {
        hero.stateData.moveX = intent.dirX;
        hero.stateData.moveY = intent.dirY;
        hero.facingX = intent.dirX;
        hero.facingY = intent.dirY;
        hero.state = "move";
      } else {
        hero.stateData.moveX = 0;
        hero.stateData.moveY = 0;
        hero.state = "idle";
      }
    }
  }

  private tick(): void {
    if (this.state.paused || this.state.phase === "lobby" || this.state.phase === "gameover") {
      this.syncSchema();
      return;
    }
    this.state.tick += 1;
    this.world.bulletTimeTimer = Math.max(0, this.world.bulletTimeTimer - (TICK_DT_MS / 1000));
    for (const player of this.state.players.values()) {
      const hero = this.world.entities.get(`hero-${player.sessionId}`);
      const isGuarding = hero && hero.state !== "dead" && Boolean(hero.stateData.isGuarding);

      if (isGuarding) {
        hero.stateData.guardHoldTimer = Number(hero.stateData.guardHoldTimer ?? 0) + (TICK_DT_MS / 1000);
      } else if (hero) {
        hero.stateData.guardHoldTimer = 0;
      }

      // Stamina charges recharge over time (used exclusively for spacebar dash!)
      if (player.staminaCharges < player.maxStaminaCharges) {
        player.staminaRechargeTimer += TICK_DT_MS / 1000;
        if (player.staminaRechargeTimer >= 8.0) {
          player.staminaRechargeTimer = 0;
          player.staminaCharges = Math.min(player.maxStaminaCharges, player.staminaCharges + 1);
        }
      } else {
        player.staminaRechargeTimer = 0;
      }
    }
    // Passive HP Regen: 1.5% max HP every 2 seconds
    if (this.state.tick % Math.ceil(2.0 / (TICK_DT_MS / 1000)) === 0) {
      for (const hero of this.world.heroEntities()) {
        if (hero.state !== "dead" && hero.hp < hero.maxHp) {
          const regen = Math.max(2, Math.round(hero.maxHp * 0.015));
          hero.hp = Math.min(hero.maxHp, hero.hp + regen);
        }
      }
    }
    this.applyMoveIntents();
    const ctx: TickContext = {
      state: this.state,
      tick: this.state.tick,
      dtSec: TICK_DT_MS / 1000,
      world: this.world,
      config: this.config,
      room: this,
    };
    for (const system of this.systems) system.update(ctx);
    if (this.state.phase !== "gameover") this.checkEndConditions();
    this.syncSchema();
  }

  private checkEndConditions(): void {
    if (this.state.mode === "pvp") {
      this.checkPvPEndConditions();
      return;
    }
    const heroes = this.world.heroEntities();
    const alive = heroes.filter((h) => h.state !== "dead");
    this.state.heroesAlive = alive.length;
    if (heroes.length > 0 && alive.length === 0) {
      this.finishGame("defeat", "全灭");
    }
  }

  private checkPvPEndConditions(): void {
    if (this.state.phase === "pvp_prep") {
      this.state.waveTimer = Math.max(0, this.state.waveTimer - (TICK_DT_MS / 1000));
      if (this.state.waveTimer <= 0) {
        this.startPvPRound();
      }
      return;
    }
    if (this.state.phase === "playing") {
      const h1 = this.world.entities.get(`hero-${this.state.p1SessionId}`);
      const h2 = this.world.entities.get(`hero-${this.state.p2SessionId}`);
      if (h1 && h2) {
        if (h1.hp <= 0 && h2.hp > 0) {
          this.finishPvPRound(2);
        } else if (h2.hp <= 0 && h1.hp > 0) {
          this.finishPvPRound(1);
        }
      }
    }
  }

  private startPvPRound(): void {
    this.state.phase = "playing";
    this.state.banner = `ROUND ${this.state.pvpRound} · FIGHT! [BO3 比分 ${this.state.p1Score} - ${this.state.p2Score}]`;
    for (const p of this.state.players.values()) p.ready = false;
    this.syncSchema();
    this.emitPhase(this.state.phase, { wave: this.state.pvpRound, title: '沉渊血斗场 · PVP DUEL' });
  }

  private finishPvPRound(winnerIdx: 1 | 2): void {
    if (winnerIdx === 1) this.state.p1Score += 1;
    else this.state.p2Score += 1;

    const p1 = this.state.players.get(this.state.p1SessionId);
    const p2 = this.state.players.get(this.state.p2SessionId);
    const winnerName = winnerIdx === 1 ? (p1?.name ?? '玩家1') : (p2?.name ?? '玩家2');

    if (this.state.p1Score >= 2 || this.state.p2Score >= 2) {
      this.finishGame("heroes", `PVP 决斗获胜 · ${winnerName} 夺得冠军！(最终比分 ${this.state.p1Score} - ${this.state.p2Score})`);
      return;
    }

    this.state.pvpRound += 1;
    this.state.phase = "pvp_prep";
    this.state.waveTimer = 10;
    this.state.banner = `第 ${this.state.pvpRound - 1} 回合获胜: ${winnerName} · 中场备战 (10s)`;

    const h1 = this.world.entities.get(`hero-${this.state.p1SessionId}`);
    const h2 = this.world.entities.get(`hero-${this.state.p2SessionId}`);
    if (h1) {
      h1.state = "idle";
      h1.hp = h1.maxHp;
      h1.x = 650;
      h1.y = 780;
      h1.facingX = 1;
      h1.facingY = 0;
    }
    if (h2) {
      h2.state = "idle";
      h2.hp = h2.maxHp;
      h2.x = 1910;
      h2.y = 780;
      h2.facingX = -1;
      h2.facingY = 0;
    }
    if (p1) {
      p1.heroGold += 60;
      p1.staminaCharges = p1.maxStaminaCharges;
    }
    if (p2) {
      p2.heroGold += 60;
      p2.staminaCharges = p2.maxStaminaCharges;
    }
    this.broadcastShopCatalogs();
    this.syncSchema();
    this.emitPhase(this.state.phase, { wave: this.state.pvpRound, title: '沉渊血斗场 · 中场备战' });
  }

  finishGame(winner: "heroes" | "defeat", reason: string): void {
    this.state.winner = winner;
    this.state.endReason = reason;
    this.state.phase = "gameover";
    this.broadcast(S2C.GAME_OVER, { winner, reason, wave: this.state.wave });
    this.emitPhase("gameover", { winner, reason, wave: this.state.wave });
  }

  // ---------------------------------------------------------- inputs

  private handleMoveCommand(client: Client, payload: unknown): void {
    const check = validateMoveCommand(payload, this.state.tick);
    if (!check.ok) {
      const code = ErrorCode[check.code as keyof typeof ErrorCode] ?? ErrorCode.INVALID_PAYLOAD;
      this.sendError(client, code, check.message, check.seq);
      return;
    }
    if (!this.rateLimit(client.sessionId)) {
      this.sendError(client, ErrorCode.RATE_LIMITED, "输入频率超限", check.seq);
      return;
    }
    const existing = this.intents.get(client.sessionId);
    if (existing && existing.seq === check.seq) {
      this.sendError(client, ErrorCode.DUPLICATE_SEQ, "重复序号", check.seq);
      return;
    }
    this.intents.set(client.sessionId, {
      seq: check.seq!,
      dirX: check.dirX!,
      dirY: check.dirY!,
      held: check.held!,
    });
  }

  private handleGuardCommand(client: Client, payload: unknown): void {
    const p = (payload ?? {}) as Record<string, unknown>;
    const held = Boolean(p.held);
    const hero = this.world.entities.get(`hero-${client.sessionId}`);
    if (!hero || hero.state === "dead") return;
    if (held && Number(hero.stateData.brokenUntil ?? -1) >= this.state.tick) {
      hero.stateData.isGuarding = false;
      hero.stateData.guardStartTick = 0;
      hero.stateData.guardHoldTimer = 0;
      return;
    }
    const wasGuarding = Boolean(hero.stateData.isGuarding);
    hero.stateData.isGuarding = held;
    if (held && !wasGuarding) {
      // Guard does NOT consume stamina and does NOT give a shield!
      hero.stateData.guardStartTick = this.state.tick;
      hero.stateData.guardHoldTimer = 0;
      this.emitCombat({
        kind: "guard_raise",
        sourceId: hero.id,
        targetId: hero.id,
        x: hero.x,
        y: hero.y,
        amount: 0,
        crit: false,
      });
    } else if (!held) {
      hero.stateData.guardStartTick = 0;
      hero.stateData.guardHoldTimer = 0;
    }
  }

  private handleUsePotion(client: Client): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || player.potions <= 0) return;
    const hero = this.world.entities.get(`hero-${client.sessionId}`);
    if (!hero || hero.state === "dead" || hero.hp >= hero.maxHp) return;
    player.potions -= 1;
    const healAmount = Math.max(30, Math.round(hero.maxHp * 0.45));
    hero.hp = Math.min(hero.maxHp, hero.hp + healAmount);
    this.emitCombat({
      kind: "heal",
      sourceId: hero.id,
      targetId: hero.id,
      amount: healAmount,
      skillId: "potion",
      x: hero.x,
      y: hero.y,
    });
  }

  private handleDashCommand(client: Client, payload: unknown): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || player.staminaCharges <= 0) return;
    const hero = this.world.entities.get(`hero-${client.sessionId}`);
    if (!hero || hero.state === "dead") return;
    const p = (payload ?? {}) as Record<string, unknown>;
    let dirX = Number(p.dirX ?? 0);
    let dirY = Number(p.dirY ?? 0);
    const mag = Math.hypot(dirX, dirY);
    if (mag > 0.001) {
      dirX /= mag;
      dirY /= mag;
    } else {
      dirX = Number(hero.stateData.facingX ?? 1);
      dirY = Number(hero.stateData.facingY ?? 0);
    }
    player.staminaCharges -= 1;
    this.combat.executeDash(
      { room: this, world: this.world, config: this.config, tick: this.state.tick, dtSec: TICK_DT_MS / 1000, state: this.state },
      hero,
      dirX,
      dirY,
      player.staminaCharges,
    );
  }

  private handleActivateSkill(client: Client, payload: unknown): void {
    const p = (payload ?? {}) as Record<string, unknown>;
    const skillId = String(p.skillId ?? "");
    if (!skillId) {
      this.sendError(client, ErrorCode.INVALID_PAYLOAD, "缺少技能 id");
      return;
    }
    this.queueCast({
      seq: Number(p.tick ?? this.state.tick),
      sessionId: client.sessionId,
      kind: "activate-skill",
      skillId,
      targetX: Number(p.targetX ?? 0),
      targetY: Number(p.targetY ?? 0),
      charged: Boolean(p.charged),
    });
  }

  private handleChooseUpgrade(client: Client, payload: unknown): void {
    const p = (payload ?? {}) as Record<string, unknown>;
    const upgradeId = String(p.upgradeId ?? "");
    const offers = this.pendingOffers.get(client.sessionId) ?? [];
    if (!offers.includes(upgradeId)) {
      this.sendError(client, ErrorCode.INVALID_TARGET, "该强化不在可选列表中");
      return;
    }
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    UpgradeSystem.applyUpgrade(player, upgradeId);
    this.pendingOffers.delete(client.sessionId);
    const hero = this.world.heroEntities().find((h) => h.sessionId === client.sessionId);
    if (hero) this.recomputeHeroPanel(hero);
    this.broadcastShopCatalogs();
  }

  private handleShopBuy(client: Client, payload: unknown): void {
    const p = (payload ?? {}) as Record<string, unknown>;
    const kind = String(p.kind ?? "");
    const entryId = String(p.entryId ?? "");
    const player = this.state.players.get(client.sessionId);
    const hero = this.world.heroEntities().find((h) => h.sessionId === client.sessionId);
    if (!player || !hero) {
      this.sendError(client, ErrorCode.NOT_YOUR_TURN, "非英雄玩家");
      return;
    }
    const result: BuyResult = this.shop.buy(this, player, hero, kind, entryId);
    if (!result.ok) {
      this.sendError(client, ErrorCode[result.code as keyof typeof ErrorCode] ?? ErrorCode.INVALID_PAYLOAD, result.message ?? "购买失败");
      return;
    }
    this.broadcastShopCatalogs();
  }

  private handlePauseToggle(client: Client): void {
    if (this.state.phase !== "playing" && this.state.phase !== "shop") {
      this.sendError(client, ErrorCode.NOT_IN_PHASE, "当前阶段不能暂停");
      return;
    }
    this.state.paused = !this.state.paused;
    this.broadcast(S2C.PAUSED, { paused: this.state.paused });
  }

  // ---------------------------------------------------------- economy hooks

  addKillReward(team: "hero" | "enemy", gold: number, exp: number, sourceId: string, ember = 0): void {
    const goldMul = goldMulForWave(this.world.wave);
    const expMul = expMulForWave(this.world.wave);
    const g = Math.round(gold * goldMul);
    const e = Math.round(exp * expMul);
    const source = this.world.entities.get(sourceId);
    const x = source?.x ?? 1280;
    const y = source?.y ?? 800;
    if (g > 0) {
      const goldDrop = makeDrop("drop_gold", x, y, { gold: g });
      this.world.entities.set(goldDrop.id, goldDrop);
    }
    if (e > 0) {
      const expDrop = makeDrop("drop_exp", x, y, { exp: e });
      this.world.entities.set(expDrop.id, expDrop);
    }
    if (ember > 0) {
      const emberDrop = makeDrop("drop_ember", x, y, { ember });
      this.world.entities.set(emberDrop.id, emberDrop);
    }
    void team;
  }

  recordKill(killerEntityId: string): void {
    const killer = this.world.entities.get(killerEntityId);
    if (!killer || killer.kind !== "hero") return;
    const player = this.state.players.get(killer.sessionId);
    if (player) player.kills += 1;
  }

  recordDamage(sessionId: string, amount: number): void {
    const player = this.state.players.get(sessionId);
    if (player) player.damageDealt += Math.max(0, Math.round(amount));
  }

  addHeroGold(hero: RuntimeEntity, gold: number): void {
    const player = this.state.players.get(hero.sessionId);
    if (player) player.heroGold += Math.round(gold * (1 + hero.panel.goldGainPercent));
  }

  addHeroExp(hero: RuntimeEntity, exp: number): void {
    const recipients =
      this.state.mode === "duo"
        ? this.world.heroEntities().filter((h) => h.state !== "dead")
        : [hero];
    for (const target of recipients) {
      this.grantSingleHeroExp(target, exp);
    }
  }

  private grantSingleHeroExp(hero: RuntimeEntity, exp: number): void {
    const player = this.state.players.get(hero.sessionId);
    if (!player) return;
    const levelUps = UpgradeSystem.gainExp(this.config, hero, player, exp);
    if (levelUps > 0) {
      const offers = UpgradeSystem.rollOffers(this.config, this.stackRecord(player), () => this.world.rng.next());
      this.pendingOffers.set(hero.sessionId, offers);
      this.broadcast(S2C.UPGRADE_OFFERS, { sessionId: hero.sessionId, offers });
    }
  }

  addHeroEmber(hero: RuntimeEntity, ember: number): void {
    const player = this.state.players.get(hero.sessionId);
    if (player) player.ember += ember;
  }

  onHeroDowned(hero: RuntimeEntity): void {
    const player = this.state.players.get(hero.sessionId);
    if (player) player.ready = false;
    this.emitCombat({ sourceId: hero.id, targetId: "", amount: 0, crit: false, kind: "down", skillId: "" });
  }

  onWaveStarted(): void {
    for (const player of this.state.players.values()) {
      player.potions = 3;
      player.staminaCharges = player.maxStaminaCharges;
      player.staminaRechargeTimer = 0;
    }
    for (const hero of this.world.heroEntities()) {
      if (hero.state === "dead") continue;
      const player = this.state.players.get(hero.sessionId);
      if (!player) continue;
      player.ready = false;
      const watchtowerLvl = this.firstActOnly ? 0 : (player.buildingLevels.get("building_watchtower") ?? 0);
      if (watchtowerLvl > 0) hero.shield += watchtowerLvl * 15;
      if (hero.panel.waveShield > 0) hero.shield += hero.panel.waveShield;
    }
    const clear=(x:number,y:number)=>this.world.obstacles.every(o=>Math.hypot(o.x-x,o.y-y)>o.r+32);
    for(const entity of this.world.entities.values()){
      if(entity.kind==='drop'&&!clear(entity.x,entity.y)){
        const point=this.spawnPointForLane(1);
        entity.x=point.x;entity.y=point.y;
      }
    }
    // Spawn destructible crates and an occasional chest without burying them in geometry.
    const existingProps = [...this.world.entities.values()].filter(
      (e) => e.kind === "drop" && (e.typeId === "drop_crate" || e.typeId === "drop_chest"),
    ).length;
    const targetProps = 4;
    for (let i = existingProps; i < targetProps; i++) {
      const isChest = i === 0 && this.world.wave % 2 === 0;
      let px = this.world.rng.int(420,1080), py = this.world.rng.int(460,1020);
      if(!clear(px,py)){const point=this.spawnPointForLane(i%3);px=point.x;py=point.y;}
      const prop = makeDrop(isChest ? "drop_chest" : "drop_crate", px, py, {});
      this.world.entities.set(prop.id, prop);
    }
  }

  onWaveCleared(): void {
    const bonus = WaveDirector.waveClearBonus(this.world.wave);
    const heroes = this.world.heroEntities();
    heroes.forEach((h, i) => this.addHeroGold(h, Math.round(bonus / Math.max(1, heroes.length)) + (i === 0 ? bonus % heroes.length : 0)));
    for (const h of heroes) {
      const player = this.state.players.get(h.sessionId);
      if (!player) continue;
      player.ready = false;
      if (h.state === "dead" && player.reviveCharges > 0) {
        player.reviveCharges -= 1;
        h.state = "idle";
        h.hp = Math.max(1, Math.round(h.maxHp * 0.5));
      }
    }
    this.broadcastShopCatalogs();
  }

  // ---------------------------------------------------------- panels

  recomputeHeroPanel(hero: RuntimeEntity): void {
    const player = this.state.players.get(hero.sessionId);
    if (!player) return;
    const panel = this.panelForHero(player);
    const ratio = hero.hp / hero.maxHp;
    hero.panel = panel;
    hero.maxHp = panel.maxHp;
    hero.hp = Math.max(1, Math.round(panel.maxHp * ratio));
  }

  recomputeAllHeroPanels(): void {
    for (const h of this.world.heroEntities()) this.recomputeHeroPanel(h);
  }

  recomputeMonsterPanel(unit: RuntimeEntity): void {
    const cfg = this.config.monster(unit.typeId);
    if (!cfg) return;
    const panel = deriveMonsterPanel(cfg, hpMulForWave(this.world.wave), atkMulForWave(this.world.wave), unit.unitUpLevel, cfg.commander?.upgradeMul);
    const ratio = unit.hp / unit.maxHp;
    unit.panel = panel;
    unit.maxHp = panel.maxHp;
    unit.hp = Math.max(1, Math.round(panel.maxHp * ratio));
  }

  private stackRecord(player: PlayerState): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of player.stackCounts) out[k] = v;
    return out;
  }

  // ---------------------------------------------------------- cast queue

  queueCast(cast: PendingCast): void {
    this.pendingCasts.push(cast);
  }

  drainPendingCasts(): PendingCast[] {
    const casts = this.pendingCasts;
    this.pendingCasts = [];
    return casts;
  }

  rejectCast(cast: PendingCast, code: string, message: string): void {
    const client = this.clients.find((c) => c.sessionId === cast.sessionId);
    if (client) this.sendError(client, ErrorCode[code as keyof typeof ErrorCode] ?? ErrorCode.INVALID_PAYLOAD, message);
  }

  // ---------------------------------------------------------- broadcasting

  emitCombat(payload: Record<string, unknown>): void {
    this.broadcast(S2C.EVENT_COMBAT, payload);
  }

  emitEconomy(payload: Record<string, unknown>): void {
    this.broadcast(S2C.EVENT_ECONOMY, payload);
  }

  emitDrop(payload: Record<string, unknown>): void {
    this.broadcast(S2C.EVENT_DROP, payload);
  }

  emitWave(payload: Record<string, unknown>): void {
    this.broadcast(S2C.EVENT_WAVE, payload);
  }

  emitPhase(phase: string, payload: Record<string, unknown>): void {
    this.broadcast(S2C.PHASE_CHANGED, { phase, ...payload });
  }

  private broadcastShopCatalogs(): void {
    for (const player of this.state.players.values()) {
      const client = this.clients.find((c) => c.sessionId === player.sessionId);
      if (!client) continue;
      client.send(S2C.SHOP_CATALOG, this.shop.catalog(this, player));
    }
  }

  private syncSchema(): void {
    const alive = new Set<string>();
    for (const rt of this.world.entities.values()) {
      alive.add(rt.id);
      let entity = this.state.entities.get(rt.id);
      if (!entity) {
        entity = new EntityState();
        entity.id = rt.id;
        this.state.entities.set(rt.id, entity);
      }
      entity.kind = rt.kind;
      entity.typeId = rt.typeId;
      entity.team = rt.team;
      entity.x = Math.round(rt.x);
      entity.y = Math.round(rt.y);
      entity.hp = Math.max(0, Math.round(rt.hp));
      entity.maxHp = rt.maxHp;
      entity.level = rt.level;
      entity.state = rt.state;
      entity.targetId = rt.targetId;
      entity.shield = rt.shield;
      entity.facingX = rt.facingX;
      entity.facingY = rt.facingY;
      entity.radius = rt.radius;
      entity.bossPhase = rt.bossPhase;
      entity.visibleAlpha = rt.visibleAlpha;
    }
    for (const id of [...this.state.entities.keys()]) {
      if (!alive.has(id)) this.state.entities.delete(id);
    }
    for (const player of this.state.players.values()) {
      const hero = this.world.heroEntities().find((h) => h.sessionId === player.sessionId);
      if (hero) player.level = hero.level;
    }
  }

  // ---------------------------------------------------------- helpers

  private maxHeroes(): number {
    return this.state.mode === "trio" ? 3 : (this.state.mode === "duo" || this.state.mode === "pvp") ? 2 : 1;
  }

  private heroSlotsTaken(): number {
    return [...this.state.players.values()].filter((p) => p.role === "hero").length - 1;
  }

  configureArena(biome:string,wave:number):void {
    if(this.crownShowcase&&wave===5){
      const layout:[number,number,number,string][]=[[1114,682,28,'gothic_statue'],[1370,656,28,'gothic_statue'],[1136,731,25,'stone_fire_pit'],[1396,751,25,'stone_fire_pit'],[1023,805,51,'dead_tree_trunk_02'],[1420,912,47,'rock_moss_set_01'],[1125,962,43,'rock_moss_set_01']];
      this.world.addObstacles(layout.map(([x,y,r,model])=>({x,y,r,kind:'scan:'+model})));return;
    }
    if(this.firstActOnly&&wave>=5){
      this.world.addObstacles([[1120,520,46,'grave'],[1120,970,46,'grave'],[1830,510,52,'crypt'],[1830,970,52,'crypt'],[1330,395,44,'grave'],[1330,1080,44,'grave']].map(([x,y,r,kind])=>({x:Number(x),y:Number(y),r:Number(r),kind:String(kind)})));return;
    }
    this.world.addObstacles(buildArenaLayout(biome,wave,this.arenaSeed,this.world.heroEntities()));
  }

  private arenaSeed=0;

  private reproducibleSeed(): number {
    const base = Number(this.debug.seed ?? Date.now());
    return (base % 2147483647) >>> 0;
  }

  private generateCode(): string {
    let code = "";
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_ALPHABET[Math.floor(this.world.rng.next() * ROOM_CODE_ALPHABET.length)];
    }
    return code;
  }

  private rateLimit(sessionId: string): boolean {
    const now = Date.now();
    const entry = this.castsBySession.get(sessionId) ?? { count: 0, windowStart: now };
    if (now - entry.windowStart > 1000) {
      entry.windowStart = now;
      entry.count = 0;
    }
    entry.count += 1;
    this.castsBySession.set(sessionId, entry);
    return entry.count <= 20;
  }

  private sendError(client: Client, code?: string, message?: string, refSeq?: number): void {
    client.send(S2C.ERROR, { code: code ?? "INVALID_PAYLOAD", message: message ?? "请求被拒绝", refSeq });
  }

  leave(client: Client): void {
    this.explicitLeaves.add(client.sessionId);
    client.leave();
  }

  // Director passthroughs (kept here to avoid a circular import at call sites).
  private directorStart(): void {
    const director = this.systems.find((s) => s instanceof WaveDirector) as WaveDirector | undefined;
    director?.startMatch(this, Number(this.debug.startWave ?? 1));
  }

  private directorBossHpMul(wave: number): number {
    return WaveDirector.bossHpMul(wave);
  }
}
