import { AudioManager } from "../audio/AudioManager";
import { CatalogCache, iconPathForId } from "../data/CatalogCache";
import type {ArenaView} from '../engine2d/ArenaView';
import {firstActStage} from '@echoes/shared';
import { GameClient, type ShopCatalogSnapshot } from "../net/ColyseusClient";
import { ProfileStore } from "../storage/ProfileStore";
import { ensurePixelUiStyles, renderPixelPortraitBox } from "../theme/pixelUi";
import { PALETTE, TYPOGRAPHY } from "../theme/tokens";

const FRAME_DIR = "/assets/sprites/0x72_dungeontileset-ii/frames";

export class GameScreen {
  private uiRoot: HTMLElement;
  private arena3d: ArenaView;
  private onExitToMenu: () => void;

  private active = false;
  private unsubs: (() => void)[] = [];
  private pressedKeys = new Set<string>();
  private lastSentDir = { x: 0, y: 0, held: false };
  private lastMoveSendMs = 0;
  private skillCooldowns = new Map<string, number>();
  private campTab: "shop" | "forge" | "gear" = "shop";
  private shopCatalog: ShopCatalogSnapshot | null = null;
  private nextWaveBossPreview: { nextWave: number; nextBossId: string; nextBossName: string } | null = null;
  private toastMessage = "";
  private toastUntil = 0;
  private guardBreakShakeUntil = 0;
  private lastUiRenderMs = 0;
  private lastUiFingerprint = "";
  private lastBgmPhase = "";
  private runRecorded = false;

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.active || e.repeat) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
    this.pressedKeys.add(e.code);
    switch (e.code) {
      case "Digit1":
      case "Numpad1":
        e.preventDefault();
        GameClient.sendUsePotion();
        AudioManager.playSfx("sfx_heal", 0.75);
        break;
      case "KeyQ": this.triggerSkillSlot(0); break;
      case "Digit2": this.triggerSkillSlot(1); break;
      case "Digit3": case "KeyR": this.triggerSkillSlot(2); break;
      case "Digit4": case "KeyF": this.triggerSkillSlot(3); break;
      case "Digit5": case "KeyC": this.triggerSkillSlot(4); break;
      case "Digit6": this.triggerSkillSlot(5); break;
      case "KeyV": this.toggleCameraView(); break;
      case "KeyE":
        if (GameClient.room?.state.biome === 'biome_camp_sanctuary' || GameClient.room?.state.phase === 'shop') {
          this.interactNearestCampStation();
          break;
        }
        this.triggerSkillSlot(1);
        break;
      case "Escape":
        if (this.activeCampStation) {
          this.activeCampStation = null;
          AudioManager.playSfx("sfx_ui_back");
          this.renderHud(true);
        }
        break;
      case "KeyG": this.triggerActiveItem("item_shuriken"); break;
      case "KeyT": this.triggerActiveItem("item_mine"); break;
      case "KeyY": this.triggerActiveItem("item_turret"); break;
      case "Space":
        e.preventDefault();
        this.triggerDash();
        break;
      case "KeyP":
        e.preventDefault();
        if (GameClient.room?.state.phase === "playing" || GameClient.room?.state.phase === "shop") {
          GameClient.togglePause();
        }
        break;
    }
  };

  private attackMouseDownTime = 0;
  private attackAimPoint: { x: number; y: number } | null = null;
  private isRightMouseDown = false;
  private lastMageChannelMs = 0;
  private bufferedAction: { type: 'dash' | 'skill'; slot?: number; time: number } | null = null;

  private onMouseDown = (e: MouseEvent) => {
    if (this.arena3d.getViewMode?.() === "fpv") {
      const canvas = document.querySelector("#game-container canvas") as HTMLElement;
      if (canvas && document.pointerLockElement !== canvas && canvas.requestPointerLock) {
        canvas.requestPointerLock();
      }
    }
    if (e.button === 0) {
      this.attackMouseDownTime = performance.now();
      this.attackAimPoint = this.arena3d.groundPointForClick(e) ?? null;
      (window as unknown as { __attackCharging?: boolean }).__attackCharging = true;
    } else if (e.button === 2) {
      e.preventDefault();
      this.isRightMouseDown = true;
      (window as unknown as { __guardHeld?: boolean }).__guardHeld = true;
      GameClient.sendGuard(true);
      this.renderHud(true);
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      (window as unknown as { __attackCharging?: boolean }).__attackCharging = false;
      const duration = (performance.now() - this.attackMouseDownTime) / 1000;
      const isCharged = duration >= 0.28;
      const room = GameClient.room;
      if (!this.active || !room || room.state.phase !== 'playing' || room.state.paused || GameClient.pendingUpgrades.length) return;
      const hero = room.state.entities.get(`hero-${room.sessionId}`);
      if (!hero || hero.state === 'dead') return;
      const skill = CatalogCache.heroInfo(hero.typeId)?.autoSkill;
      const point = this.arena3d.groundPointForClick(e) ?? this.attackAimPoint;
      if (skill && point) {
        GameClient.castSkill(skill, point.x, point.y, isCharged);
        if (isCharged) AudioManager.playSfx("sfx_crit", 1.0);
        else AudioManager.playSfx("sfx_swing", 0.8);
      }
    } else if (e.button === 2) {
      e.preventDefault();
      this.isRightMouseDown = false;
      (window as unknown as { __guardHeld?: boolean }).__guardHeld = false;
      GameClient.sendGuard(false);
      this.renderHud(true);
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.pressedKeys.delete(e.code);
  };

  private clearMovement = () => {
    this.pressedKeys.clear();
    if (this.lastSentDir.held) GameClient.sendMove(0, 0, false);
    this.lastSentDir = { x: 0, y: 0, held: false };
    if (this.isRightMouseDown) {
      this.isRightMouseDown = false;
      (window as unknown as { __guardHeld?: boolean }).__guardHeld = false;
      GameClient.sendGuard(false);
    }
  };

  private onVisibilityChange = () => {
    if (document.hidden) this.clearMovement();
  };

  constructor(uiRoot:HTMLElement,arena3d:ArenaView,onExitToMenu:()=>void,private readonly flat=false) {
    this.uiRoot = uiRoot;
    this.arena3d = arena3d;
    this.onExitToMenu = onExitToMenu;
    ensurePixelUiStyles();
  }

  mount(): void {
    this.active = true;
    this.runRecorded = false;
    this.lastBgmPhase = '';
    this.lastUiFingerprint = "";
    this.shopCatalog = GameClient.shopCatalog;
    this.nextWaveBossPreview = null;
    this.skillCooldowns.clear();
    this.pressedKeys.clear();

    this.arena3d.setMode("combat");

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.clearMovement);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.unsubs.push(
      GameClient.on("combat", (evt) => {
        this.arena3d.handleCombatEvent(evt);
        if (evt.kind === 'perfect_dodge') {
          AudioManager.playParry();
          this.toastMessage = "PERFECT DODGE! [BULLET TIME]";
          this.toastUntil = performance.now() + 1800;
          this.renderHud(true);
        } else if (evt.kind === 'dash_flash') {
          AudioManager.playSfx("sfx_dash", 0.7);
        } else if (evt.skillId === 'vfx_crown_parry') {
          AudioManager.playParry();
        } else if (evt.skillId === 'vfx_shield_block') {
          AudioManager.playBlock();
        } else if (evt.kind === 'guard_break') {
          AudioManager.playGuardBreak();
          this.toastMessage = "GUARD SHATTERED! [STAGGERED]";
          this.toastUntil = performance.now() + 2200;
          this.isRightMouseDown = false;
          (window as unknown as { __guardHeld?: boolean }).__guardHeld = false;
          GameClient.sendGuard(false);
          this.guardBreakShakeUntil = performance.now() + 600;
          this.renderHud(true);
        } else if (evt.kind === "ult_cast") {
          AudioManager.playSfx("sfx_crit", 0.9);
          AudioManager.playSfx("sfx_level_up", 0.75);
        } else if (evt.kind === "attack" && evt.amount > 0) {
          if (evt.crit) AudioManager.playSfx("sfx_crit", 0.72);
          else if (evt.sourceId === `hero-${GameClient.room?.sessionId}`) AudioManager.playSfx("sfx_hit", 0.55);
        } else if (evt.kind === "projectile" && evt.sourceId === `hero-${GameClient.room?.sessionId}`) {
          AudioManager.playSfx(evt.skillId.includes("arrow") || evt.skillId.includes("shotgun") ? "sfx_bow_shoot" : "sfx_cast", 0.5);
        } else if (evt.kind === "down") {
          AudioManager.playSfx("sfx_hero_down");
        }
      }),
      GameClient.on("drop", (evt) => {
        const k = String(evt.kind ?? "");
        if (k.includes("gold")) AudioManager.playSfx("sfx_coin", 0.55);
        else if (k.includes("exp") || k.includes("heal")) AudioManager.playSfx("sfx_exp_gain", 0.45);
      }),
      GameClient.on("wave", (evt) => {
        if (evt.action === "boss-phase") {
          AudioManager.playSfx("sfx_boss_phase");
          this.showToast(`Boss 狂暴阶段 · ${String(evt.phase ?? "P2")}`);
        }
      }),
      GameClient.on("upgrades", () => {
        AudioManager.playSfx("sfx_level_up");
        this.renderHud(true);
      }),
      GameClient.on("shop", (catalog) => {
        this.shopCatalog = catalog;
        this.renderHud(true);
      }),
      GameClient.on("phase", (payload) => {
        const phase = String(payload.phase ?? "");
        if (phase === "shop") {
          AudioManager.playSfx("sfx_wave_start", 0.7);
          this.nextWaveBossPreview = {
            nextWave: Number(payload.nextWave ?? 0),
            nextBossId: String(payload.nextBossId ?? ""),
            nextBossName: String(payload.nextBossName ?? ""),
          };
        } else if (phase === "playing") {
          AudioManager.playSfx("sfx_wave_start");
          this.nextWaveBossPreview = null;
          this.activeCampStation = null;
          this.isRightMouseDown = false;
          (window as unknown as { __guardHeld?: boolean }).__guardHeld = false;
        }
        this.syncBgm();
        this.renderHud(true);
      }),
      GameClient.on("gameover", (payload) => {
        if (!this.runRecorded) {
          AudioManager.playSfx(payload.winner==='heroes'?'sfx_victory':'sfx_defeat');
          this.runRecorded = true;
          ProfileStore.recordRunEnd(Number(payload.wave ?? GameClient.room?.state.wave ?? 1));
          const me = GameClient.room?.state.players.get(GameClient.room.sessionId);
          if (me) ProfileStore.mergeServerBuildings(me.buildingLevels);
        }
        this.renderHud(true);
      }),
      GameClient.on("error", (err) => {
        this.showToast(err.message);
        AudioManager.playSfx("sfx_ui_back");
      }),
      GameClient.on("stateChange", () => {
        const me = GameClient.room?.state.players.get(GameClient.room.sessionId);
        if (me) ProfileStore.mergeServerBuildings(me.buildingLevels);
        this.syncBgm();
      }),
      GameClient.on("disconnected", () => {
        this.unmount();
        this.onExitToMenu();
      }),
    );

    this.syncBgm();
    this.renderHud(true);
  }

  unmount(): void {
    this.active = false;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.clearMovement);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.clearMovement();
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.arena3d.clearCombatVisuals();
    this.uiRoot.innerHTML = "";
  }

  update(nowMs: number, dtSec: number): void {
    if (!this.active) return;
    const room = GameClient.room;
    if (!room) {
      this.unmount();
      this.onExitToMenu();
      return;
    }

    for (const [k, v] of this.skillCooldowns) {
      if (v > 0) this.skillCooldowns.set(k, Math.max(0, v - dtSec));
    }

    const canMove = (room.state.phase === "playing" || room.state.phase === "shop") && !room.state.paused && GameClient.pendingUpgrades.length === 0 && !this.activeCampStation;
    if (canMove) {
      this.pollMovementInput(nowMs);
    } else if (this.lastSentDir.held) {
      this.lastSentDir = { x: 0, y: 0, held: false };
      GameClient.sendMove(0, 0, false);
    }

    if ((window as unknown as { __attackCharging?: boolean }).__attackCharging) {
      if (room.state.phase === "playing" && !room.state.paused) {
        const hero = room.state.entities.get(`hero-${room.sessionId}`);
        if (hero && hero.state !== "dead" && (hero.typeId.includes("mage") || hero.typeId.includes("priest") || hero.typeId.includes("warlock"))) {
          if (nowMs - this.lastMageChannelMs >= 220) {
            this.lastMageChannelMs = nowMs;
            const skill = CatalogCache.heroInfo(hero.typeId)?.autoSkill;
            const point = this.attackAimPoint ?? { x: hero.x + (hero.facingX || 1) * 200, y: hero.y + (hero.facingY || 0) * 200 };
            if (skill) {
              GameClient.castSkill(skill, point.x, point.y, false);
              AudioManager.playSfx("sfx_cast", 0.65);
            }
          }
        }
      }
    }

    if (this.bufferedAction) {
      if (nowMs - this.bufferedAction.time > 140) {
        this.bufferedAction = null;
      } else {
        const action = this.bufferedAction;
        if (action.type === 'dash') {
          const me = room?.state.players.get(room.sessionId);
          if (me && me.staminaCharges > 0) {
            this.bufferedAction = null;
            this.triggerDash();
          }
        } else if (action.type === 'skill' && action.slot !== undefined) {
          const me = room?.state.players.get(room.sessionId);
          const sIds = me ? this.playerSkillIds(me.heroClass, [...me.ownedItems]) : [];
          const sId = sIds[action.slot];
          if (sId && (this.skillCooldowns.get(sId) ?? 0) <= 0) {
            this.bufferedAction = null;
            this.triggerSkillSlot(action.slot);
          }
        }
      }
    }

    if (nowMs - this.lastUiRenderMs >= 120) {
      this.lastUiRenderMs = nowMs;
      this.renderHud(false);
    }
  }

  private triggerDash(): void {
    let dx = 0;
    let dz = 0;
    if (this.pressedKeys.has("KeyA") || this.pressedKeys.has("ArrowLeft")) dx -= 1;
    if (this.pressedKeys.has("KeyD") || this.pressedKeys.has("ArrowRight")) dx += 1;
    if (this.pressedKeys.has("KeyW") || this.pressedKeys.has("ArrowUp")) dz -= 1;
    if (this.pressedKeys.has("KeyS") || this.pressedKeys.has("ArrowDown")) dz += 1;

    if (dx === 0 && dz === 0) {
      if (this.attackAimPoint) {
        const hero = this.arena3d.myHeroPosition();
        if (hero) {
          dx = this.attackAimPoint.x - hero.x;
          dz = this.attackAimPoint.y - hero.y;
        }
      }
    }
    const mag = Math.hypot(dx, dz);
    if (mag > 0.001) {
      dx /= mag;
      dz /= mag;
    } else {
      dx = 1;
      dz = 0;
    }
    GameClient.sendDash(dx, dz);
  }

  private triggerActiveItem(itemId: string): void {
    const room = GameClient.room;
    if (!room || room.state.phase !== "playing" || room.state.paused) return;
    const me = room.state.players.get(room.sessionId);
    if (!me || !me.ownedItems.includes(itemId)) {
      this.showToast("道具未在营地购买");
      return;
    }
    const myHero = room.state.entities.get(`hero-${room.sessionId}`);
    if (!myHero || myHero.state === "dead") return;
    const target = this.attackAimPoint ?? { x: myHero.x + (myHero.facingX || 1) * 180, y: myHero.y + (myHero.facingY || 0) * 180 };
    GameClient.castSkill(itemId, target.x, target.y);
  }

  private pollMovementInput(nowMs: number): void {
    let dx = 0;
    let dz = 0;
    if (this.pressedKeys.has("KeyA") || this.pressedKeys.has("ArrowLeft")) dx -= 1;
    if (this.pressedKeys.has("KeyD") || this.pressedKeys.has("ArrowRight")) dx += 1;
    if (this.pressedKeys.has("KeyW") || this.pressedKeys.has("ArrowUp")) dz -= 1;
    if (this.pressedKeys.has("KeyS") || this.pressedKeys.has("ArrowDown")) dz += 1;

    const held = dx !== 0 || dz !== 0;
    if (held) {
      if (this.arena3d.getViewMode?.() === "fpv") {
        const fpvVec = this.arena3d.getFpvMovementDir?.(dx, dz);
        if (fpvVec) {
          dx = fpvVec.x;
          dz = fpvVec.z;
        }
      }
      const mag = Math.hypot(dx, dz);
      dx = Number((dx / mag).toFixed(3));
      dz = Number((dz / mag).toFixed(3));
    }
    const changed =
      held !== this.lastSentDir.held ||
      Math.abs(dx - this.lastSentDir.x) > 0.05 ||
      Math.abs(dz - this.lastSentDir.y) > 0.05;

    if (changed || (held && nowMs - this.lastMoveSendMs >= 95)) {
      this.lastSentDir = { x: dx, y: dz, held };
      this.lastMoveSendMs = nowMs;
      GameClient.sendMove(dx, dz, held);
    }
  }

  private triggerSkillSlot(slotIndex: number): void {
    const room = GameClient.room;
    if (!room || room.state.phase !== "playing" || room.state.paused) return;
    const me = room.state.players.get(room.sessionId);
    if (!me) return;
    const myHero = room.state.entities.get(`hero-${room.sessionId}`);
    if (!myHero || myHero.state === "dead") return;

    const skills = this.playerSkillIds(me.heroClass, [...me.ownedItems]);
    const skillId = skills[slotIndex];
    if (!skillId) return;
    if (this.flat && !me.ownedItems.includes(skillId)) {
      this.showToast("SKILL LOCKED · BUY IN CAMP SHOP");
      AudioManager.playSfx("sfx_ui_back");
      return;
    }
    if ((this.skillCooldowns.get(skillId) ?? 0) > 0) {
      this.showToast("技能冷却中");
      return;
    }

    let aimX = myHero.x + (myHero.facingX || 1) * 180;
    let aimY = myHero.y + (myHero.facingY || 0) * 180;
    let bestD = Infinity;
    room.state.entities.forEach((ent) => {
      if (ent.team === "enemy" && ent.state !== "dead") {
        const d = Math.hypot(ent.x - myHero.x, ent.y - myHero.y);
        if (d < bestD) {
          bestD = d;
          aimX = ent.x;
          aimY = ent.y;
        }
      }
    });

    GameClient.castSkill(skillId, Math.round(aimX), Math.round(aimY));
    const cd = CatalogCache.skills.get(skillId)?.cooldownSec ?? 5;
    this.skillCooldowns.set(skillId, cd);
    AudioManager.playSfx("sfx_cast", 0.65);
    this.renderHud(true);
  }

  private playerSkillIds(heroClass: string, ownedItems: string[]): string[] {
    const info = CatalogCache.heroInfo(heroClass);
    const list = [...(info?.activeSkills ?? [])];
    for (const itemId of ownedItems) {
      if (itemId.startsWith('item_') && !list.includes(itemId)) {
        const fromCatalog = this.shopCatalog?.activeItems.find((i) => i.id === itemId)?.skillId;
        if (fromCatalog && !list.includes(fromCatalog)) list.push(fromCatalog);
      }
    }
    return list;
  }

  private syncBgm(): void {
    const state = GameClient.room?.state;
    if (!state) return;
    let want = 'bgm_combat';
    if (state.mode === 'pvp') {
      want = 'bgm_pvp_duel';
    } else if (state.phase === 'shop') {
      want = 'bgm_camp';
    } else if (state.bossId) {
      const boss = state.entities.get(state.bossId);
      const bossType = boss?.typeId ?? '';
      const bossMusicMap: Record<string, string> = {
        boss_king_of_bones: 'bgm_boss_king_of_bones',
        boss_bone_emperor: 'bgm_boss_bone_emperor',
        boss_dark_fairy: 'bgm_boss_dark_fairy',
        boss_abyssal_colossus: 'bgm_boss_abyssal_colossus',
        boss_echo_matriarch: 'bgm_boss_echo_matriarch',
        boss_cinder_overlord: 'bgm_boss_cinder_overlord',
      };
      const stageBoss = firstActStage(state.wave)?.boss;
      want = bossMusicMap[bossType] ?? (stageBoss && bossMusicMap[stageBoss] ? bossMusicMap[stageBoss] : 'bgm_boss');
    } else {
      want = firstActStage(state.wave)?.music ?? 'bgm_act_crypt';
    }
    if (want !== this.lastBgmPhase) {
      this.lastBgmPhase = want;
      AudioManager.playBgm(want);
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastUntil = performance.now() + 2400;
    this.renderHud(true);
  }

  private renderHud(force: boolean): void {
    const room = GameClient.room;
    if (!room || !this.active) return;
    const state = room.state;
    const me = state.players.get(room.sessionId);
    const myHero = state.entities.get(`hero-${room.sessionId}`);
    const boss = state.bossId ? state.entities.get(state.bossId) : undefined;
    const cds = [...this.skillCooldowns.entries()].map(([k, v]) => `${k}:${Math.ceil(v)}`).join(",");
    const toastActive = this.toastMessage && performance.now() < this.toastUntil ? this.toastMessage : "";
    const staminaFP = `${me?.staminaCharges}|${Math.floor((me?.staminaRechargeTimer ?? 0) * 5)}`;
    const fp = `${state.phase}|${state.wave}|${state.waveTimer}|${state.paused}|${me?.heroGold}|${me?.level}|${me?.exp}|${me?.ember}|${me?.ready}|${me?.heroClass}|${me?.kills}|${myHero?.hp}|${myHero?.shield}|${boss?.hp}|${boss?.bossPhase}|${this.campTab}|${GameClient.pendingUpgrades.join(",")}|${toastActive}|${cds}|${state.players.size}|${staminaFP}|${this.isRightMouseDown}`;
    if (!force && fp === this.lastUiFingerprint) return;
    this.lastUiFingerprint = fp;

    const biomeLabel = firstActStage(state.wave)?.title ?? CatalogCache.biomeName(state.biome);
    const hpPct = myHero && myHero.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((myHero.hp / myHero.maxHp) * 100))) : 0;
    const shPct = myHero && myHero.maxHp > 0 ? Math.max(0, Math.min(100, Math.round((myHero.shield / myHero.maxHp) * 100))) : 0;
    const expNeed = Math.max(24, Math.round(24 * Math.pow(me?.level ?? 1, 1.3)));
    const expPct = me ? Math.max(0, Math.min(100, Math.round((me.exp / expNeed) * 100))) : 0;
    const heroClass = me?.heroClass || "hero_warrior";
    const teammates = [...state.players.values()].filter((p) => p.sessionId !== room.sessionId);

    const maxStamina = me?.maxStaminaCharges ?? 2;
    const curStamina = me?.staminaCharges ?? 0;
    const rechargeTimer = me?.staminaRechargeTimer ?? 0;
    const rechargePct = Math.max(0, Math.min(100, Math.round((rechargeTimer / 10.0) * 100)));

    const isGuarding = this.isRightMouseDown;
    const isGuardBroken = performance.now() < this.guardBreakShakeUntil;

    const staminaPipsHtml = Array.from({ length: maxStamina }, (_, i) => {
      const isFull = i < curStamina;
      const isCharging = i === curStamina && curStamina < maxStamina;
      const fillPct = isFull ? 100 : isCharging ? rechargePct : 0;
      const pipGuardClass = isGuarding && isFull ? 'px-stamina-pip-guarding' : '';
      return `
        <div class="px-stamina-pip ${isFull ? 'px-stamina-full' : isCharging ? 'px-stamina-charging' : 'px-stamina-empty'} ${pipGuardClass}" title="Dash Charge ${i + 1}/${maxStamina}${isCharging ? ` (${rechargePct}%)` : ''}">
          <div class="px-stamina-pip-fill" style="width:${fillPct}%;"></div>
          <span class="px-stamina-pip-gem">◆</span>
        </div>
      `;
    }).join("");

    const classNameLabel = heroClass.replace(/^hero_/, '').replace(/^adv_/, '').toUpperCase();
    const badgeBox = this.flat
      ? `<div style="width:48px;height:48px;background:#161f28;border:2px solid #4a5c6e;display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;">
          <span style="font-size:9px;font-weight:900;color:#f5c368;letter-spacing:1px;">${classNameLabel}</span>
          <span style="font-size:9px;color:#89a2b8;">LV.${me?.level ?? 1}</span>
        </div>`
      : `<div style="position:relative;">
          ${renderPixelPortraitBox(heroClass, 54)}
          <span class="px-tag" style="position:absolute;bottom:-4px;right:-4px;background:${PALETTE.ember};color:#12161d;border-color:#090c11;padding:1px 5px;font-size:10px;">Lv.${me?.level ?? 1}</span>
        </div>`;

    const topLeft = `
      <div style="display:flex;flex-direction:column;gap:8px;max-width:340px;">
        <div class="px-panel" style="display:flex;gap:10px;padding:8px 10px;">
          ${badgeBox}
          <div style="flex:1;min-width:180px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <span style="font-size:13px;font-weight:800;color:${PALETTE.bonePale};">${this.flat ? classNameLabel : CatalogCache.heroName(heroClass)}</span>
              <span style="font-size:11px;color:${PALETTE.slateLight};">${this.flat ? `KILLS ${me?.kills ?? 0}` : `击杀 ${me?.kills ?? 0}`}</span>
            </div>
            <div style="display:flex;align-items:center;gap:4px;margin-bottom:4px;">
              <img src="${FRAME_DIR}/ui_heart_full.png" width="14" height="14" style="image-rendering:pixelated;" />
              <div class="px-bar" style="flex:1;height:13px;">
                <div style="width:${hpPct}%;height:100%;background:${PALETTE.rustRed};"></div>
                ${shPct > 0 ? `<div style="position:absolute;top:0;left:0;width:${shPct}%;height:100%;background:rgba(127,182,191,0.65);"></div>` : ""}
                <span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:9.5px;color:#fff;font-weight:800;text-shadow:1px 1px 0 #000;">${myHero?.hp ?? 0}/${myHero?.maxHp ?? 0}${myHero?.shield ? ` (+${myHero.shield})` : ""}</span>
              </div>
            </div>
            <div class="px-stamina-bar ${isGuarding ? 'px-stamina-guarding' : ''} ${isGuardBroken ? 'px-stamina-break' : ''}">
              <div style="display:flex;align-items:center;gap:4px;">
                <span class="px-key" style="color:#38bdf8;border-color:#1e3a5f;font-size:8px;height:13px;min-width:auto;padding:0 3px;margin:0;">SPACE</span>
                <span style="font-size:9.5px;font-weight:900;color:#38bdf8;letter-spacing:0.5px;">DASH</span>
              </div>
              <div class="px-stamina-pips">
                ${staminaPipsHtml}
              </div>
              ${isGuarding ? `<span class="px-guard-drain-tag">GUARD DRAIN</span>` : ""}
            </div>
            <div class="px-bar" style="height:6px;margin-bottom:5px;">
              <div style="width:${expPct}%;height:100%;background:${PALETTE.echoCyan};"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:11px;">
              <span style="display:flex;align-items:center;gap:4px;color:${PALETTE.emberHighlight};">
                <img src="${FRAME_DIR}/coin_anim_f0.png" width="12" height="12" style="image-rendering:pixelated;" />
                ${me?.heroGold ?? 0}
              </span>
              <span style="display:flex;align-items:center;gap:4px;color:${PALETTE.echoCyan};">
                <img src="/assets/art/icons/icon_ember.png" width="12" height="12" style="image-rendering:pixelated;" />
                ${me?.ember ?? 0}
              </span>
            </div>
          </div>
        </div>
        ${teammates
          .map((tm, idx) => {
            const tmEnt = state.entities.get(`hero-${tm.sessionId}`);
            const tmPct = tmEnt && tmEnt.maxHp > 0 ? Math.max(0, Math.round((tmEnt.hp / tmEnt.maxHp) * 100)) : 0;
            const tmBadge = this.flat
              ? `<div style="width:26px;height:26px;background:#161f28;border:1px solid #4a5c6e;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:900;color:#f5c368;">P${idx + 2}</div>`
              : renderPixelPortraitBox(tm.heroClass || "hero_warrior", 30);
            return `
              <div class="px-panel" style="display:flex;align-items:center;gap:8px;padding:6px 10px;">
                ${tmBadge}
                <div style="flex:1;">
                  <div style="font-size:11px;color:${PALETTE.bonePale};">${this.escape(tm.name || 'KNIGHT')} · ${this.flat ? 'WARRIOR' : CatalogCache.heroName(tm.heroClass)}</div>
                  <div class="px-bar" style="height:6px;margin-top:3px;"><div style="width:${tmPct}%;height:100%;background:${PALETTE.echoCyan};"></div></div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    `;

    const bossBanner = boss
      ? `
        <div class="ossuary-boss" style="margin-top:6px;padding:4px 18px 9px;min-width:310px;background:linear-gradient(90deg,transparent,#101520dc 18%,#101520dc 82%,transparent);">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:5px;">
            ${this.flat
              ? `<div style="width:34px;height:34px;background:#241618;border:2px solid #dfaa53;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#e86a5d;">BOSS</div>`
              : renderPixelPortraitBox(boss.typeId, 34, PALETTE.emberHighlight)
            }
            <div style="flex:1;display:flex;justify-content:space-between;align-items:center;">
              <span style="font-family:${TYPOGRAPHY.fontDisplay};font-size:16px;color:${PALETTE.emberHighlight};">${CatalogCache.monsterName(boss.typeId, this.flat)}</span>
              <span class="px-tag" style="color:${PALETTE.emberHighlight};border-color:${PALETTE.ember};">${boss.bossPhase || "P1"} · ${boss.hp}/${boss.maxHp}</span>
            </div>
          </div>
          <div class="px-bar" style="height:5px;border-color:#8a734e;">
            <div style="width:${Math.max(0, Math.min(100, Math.round((boss.hp / Math.max(1, boss.maxHp)) * 100)))}%;height:100%;background:linear-gradient(90deg,${PALETTE.rustRed},${PALETTE.emberHighlight});"></div>
          </div>
        </div>`
      : "";

    const isPvP = state.mode === 'pvp';
    const pvpHeader = isPvP ? `
      <div class="px-panel" style="display:flex;align-items:center;gap:12px;padding:6px 18px;margin-bottom:6px;border-color:#eab308;background:#181204;">
        <span style="font-size:13px;font-weight:900;color:#ef4444;">玩家1 🔴 ${state.p1Score ?? 0}</span>
        <span style="font-family:${TYPOGRAPHY.fontDisplay};font-size:15px;color:#facc15;">VS (BO3 第${state.pvpRound ?? 1}局)</span>
        <span style="font-size:13px;font-weight:900;color:#38bdf8;">${state.p2Score ?? 0} 🔵 玩家2</span>
      </div>
    ` : '';

    const topCenter = `
      <div style="display:flex;flex-direction:column;align-items:center;">
        ${pvpHeader}
        <div class="px-panel" style="display:flex;align-items:center;gap:14px;padding:6px 20px;white-space:nowrap;">
          <span style="font-family:${TYPOGRAPHY.fontDisplay};font-size:17px;color:${PALETTE.emberHighlight};">${isPvP ? `PVP ROUND ${state.pvpRound ?? 1}` : this.flat ? `WAVE ${state.wave} / 100` : `第 ${state.wave} 波`}</span>
          <span style="font-size:12px;color:${PALETTE.bonePale};">${biomeLabel}</span>
          ${state.mode === "duo" || state.mode === "trio" ? `<span class="px-tag" style="color:${PALETTE.mossLight};">REVIVES ${me?.reviveCharges ?? 0}</span>` : ""}
        </div>
        ${bossBanner}
      </div>
    `;

    const topRight = `
      <div class="interactive" style="display:flex;gap:8px;align-items:flex-start;">
        <button id="hud-camera-toggle" class="px-btn" style="padding:6px 12px;font-size:12px;border-color:#38bdf8;color:#38bdf8;white-space:nowrap;" title="切换 2.5D / 第一人称视角 [V]">
          ${this.arena3d.getViewMode?.() === 'fpv' ? '第一人称 [V]' : '2.5D [V]'}
        </button>
        <button id="hud-fullscreen" class="px-btn" style="padding:6px 11px;font-size:12px;white-space:nowrap;">
          全屏
        </button>
        <button id="hud-mute" class="px-btn" style="padding:6px 11px;font-size:12px;white-space:nowrap;">
          ${ProfileStore.get().muted ? "静音" : "音效开"}
        </button>
        <button id="hud-pause" class="px-btn" style="padding:6px 11px;font-size:12px;white-space:nowrap;">
          ${state.paused ? "继续 · P" : "暂停 · P"}
        </button>
        <button id="hud-exit" class="px-btn px-btn-red" style="padding:6px 11px;font-size:12px;white-space:nowrap;">
          撤离
        </button>
      </div>
    `;

    const skillIds = me ? this.playerSkillIds(me.heroClass, [...me.ownedItems]) : [];
    const autoSkillId = CatalogCache.heroInfo(heroClass)?.autoSkill ?? "";
    const skillBar =
      state.phase === "playing"
        ? `
      <div class="interactive px-panel px-action-bar">
        <button id="btn-use-potion" class="px-action-slot px-action-btn" style="border-color:${(me?.potions ?? 0) > 0 ? '#b84638' : '#4d5d6d'};background:${(me?.potions ?? 0) > 0 ? '#241617' : '#141a22'};opacity:${(me?.potions ?? 0) > 0 ? '1' : '0.6'};" title="Potion [1] (${me?.potions ?? 0} left)">
          <span class="px-action-key" style="color:#f5c368;border-color:#b84638;">1</span>
          <img src="${FRAME_DIR}/flask_big_red.png" width="22" height="22" style="image-rendering:pixelated;" />
          <span class="px-action-badge">${me?.potions ?? 0}</span>
        </button>

        <div class="px-action-slot" style="border-color:#5a6d82;" title="${this.flat ? 'Attack / Slash [LMB]' : CatalogCache.skillName(autoSkillId) + ' [LMB]'}">
          <span class="px-action-key" style="color:#e2f5f7;border-color:#384d63;min-width:20px;">LMB</span>
          <img src="${iconPathForId(autoSkillId)}" width="22" height="22" style="image-rendering:pixelated;" />
        </div>

        <div class="px-action-slot" style="border-color:${this.isRightMouseDown ? PALETTE.emberHighlight : '#4a5c6e'};background:${this.isRightMouseDown ? '#2e2619' : '#141a22'};box-shadow:${this.isRightMouseDown ? '0 0 8px rgba(246,179,86,0.45)' : 'none'};" title="Guard [RMB]">
          <span class="px-action-key" style="color:${this.isRightMouseDown ? PALETTE.emberHighlight : '#e2f5f7'};border-color:${this.isRightMouseDown ? PALETTE.emberHighlight : '#384d63'};min-width:20px;">RMB</span>
          <img src="/assets/art/icons/icon_shield.png" width="20" height="20" style="image-rendering:pixelated;filter:${this.isRightMouseDown ? 'brightness(1.4)' : 'none'};" />
        </div>

        <div class="px-action-sep"></div>

        ${['Q', 'E', 'R', 'F', 'C', 'V'].map((hotkey, idx) => {
            const sid = skillIds[idx];
            if (!sid) {
              return `
                <div class="px-action-slot px-action-locked" title="Empty Slot [${hotkey}]">
                  <span class="px-action-key" style="color:#5a6b7d;border-color:#2e3a47;">${hotkey}</span>
                </div>`;
            }
            const isOwned = !this.flat || me?.ownedItems.includes(sid);
            if (!isOwned) {
              return `
                <div class="px-action-slot px-action-locked" title="Locked [${hotkey}]">
                  <span class="px-action-key" style="color:#5a6b7d;border-color:#2e3a47;">${hotkey}</span>
                  <img src="${iconPathForId(sid)}" width="20" height="20" style="image-rendering:pixelated;opacity:0.25;filter:grayscale(1);" />
                </div>`;
            }
            const cd = this.skillCooldowns.get(sid) ?? 0;
            const isUlt = sid.includes("ult");
            const ultReady = isUlt && cd <= 0;
            return `
              <button data-cast-slot="${idx}" class="px-action-slot px-action-btn ${ultReady ? 'px-ult-glow' : ''}" style="border-color:${cd > 0 ? '#38414e' : isUlt ? PALETTE.emberHighlight : PALETTE.ember};background:${cd > 0 ? '#10141a' : isUlt ? 'linear-gradient(180deg,#3d2714 0%,#20140a 100%)' : 'linear-gradient(180deg,#1c2d22 0%,#111c15 100%)'};" title="${CatalogCache.skillName(sid, this.flat)} [${hotkey}]">
                <span class="px-action-key" style="color:${cd > 0 ? '#8fa2b4' : isUlt ? PALETTE.emberHighlight : '#f5c368'};border-color:${cd > 0 ? '#2e3a47' : isUlt ? PALETTE.emberHighlight : '#5a6d82'};">${hotkey}</span>
                <img src="${iconPathForId(sid)}" width="22" height="22" style="image-rendering:pixelated;" />
                ${cd > 0 ? `<div class="px-action-cd">${cd.toFixed(1)}s</div>` : ''}
              </button>`;
          }).join("")}

        <div class="px-action-sep"></div>
        ${[
          { id: 'item_shuriken', key: 'G', label: '飞镖', icon: `${FRAME_DIR}/weapon_knife.png` },
          { id: 'item_mine', key: 'T', label: '地雷', icon: '/assets/art/icons/icon_bomb.png' },
          { id: 'item_turret', key: 'Y', label: '弩炮', icon: '/assets/art/icons/icon_turret.png' },
        ].map(item => {
          const isOwned = Boolean(me?.ownedItems.includes(item.id));
          return `
            <button data-use-item="${item.id}" class="px-action-slot px-action-btn" style="border-color:${isOwned ? '#38bdf8' : '#2e3a47'};background:${isOwned ? '#0c1a24' : '#0a0d12'};opacity:${isOwned ? '1' : '0.45'};" title="${item.label} [${item.key}] (${isOwned ? '就绪' : '营地购买'})">
              <span class="px-action-key" style="color:${isOwned ? '#38bdf8' : '#5a6b7d'};border-color:${isOwned ? '#1e3a5f' : '#2e3a47'};">${item.key}</span>
              <img src="${item.icon}" width="18" height="18" style="image-rendering:pixelated;" />
            </button>`;
        }).join("")}
      </div>`
        : "";

    const upgradeModal = GameClient.pendingUpgrades.length > 0 ? this.renderUpgradeModal(GameClient.pendingUpgrades) : "";
    const isCampHub = state.biome === 'biome_camp_sanctuary' || state.phase === 'shop';
    const campModal = isCampHub && this.activeCampStation ? this.renderCampModal() : "";
    const pauseModal = state.paused ? this.renderPauseModal() : "";
    const gameOverModal = state.phase === "gameover" ? this.renderGameOverModal() : "";
    const toastHtml =
      toastActive
        ? `<div class="px-panel-gold" style="position:absolute;top:88px;left:50%;transform:translateX(-50%);padding:8px 18px;color:${PALETTE.bonePale};font-size:13px;z-index:50;">${this.escape(toastActive)}</div>`
        : "";

    let campStationPrompt = "";
    if (isCampHub && !this.activeCampStation) {
      const myHeroPos = this.arena3d.myHeroPosition();
      if (myHeroPos) {
        const dForge = Math.hypot(myHeroPos.x - 820, myHeroPos.y - 620);
        const dMentor = Math.hypot(myHeroPos.x - 1280, myHeroPos.y - 480);
        const dMerchant = Math.hypot(myHeroPos.x - 1740, myHeroPos.y - 620);
        const dPortal = Math.hypot(myHeroPos.x - 1280, myHeroPos.y - 1040);
        const dFire = Math.hypot(myHeroPos.x - 1280, myHeroPos.y - 780);

        if (dForge < 160) {
          campStationPrompt = `<div class="interactive" style="position:absolute;bottom:85px;left:50%;transform:translateX(-50%);background:#181204;border:2px solid #f59e0b;padding:8px 18px;border-radius:4px;cursor:pointer;" id="camp-prompt-action"><span style="color:#f59e0b;font-weight:900;">[E] 按E或点击 打开【神兵铁匠铺】(属性锻造)</span></div>`;
        } else if (dMentor < 160) {
          campStationPrompt = `<div class="interactive" style="position:absolute;bottom:85px;left:50%;transform:translateX(-50%);background:#04141d;border:2px solid #38bdf8;padding:8px 18px;border-radius:4px;cursor:pointer;" id="camp-prompt-action"><span style="color:#38bdf8;font-weight:900;">[E] 按E或点击 打开【战技导师亭】(战技研习与职业进阶)</span></div>`;
        } else if (dMerchant < 160) {
          campStationPrompt = `<div class="interactive" style="position:absolute;bottom:85px;left:50%;transform:translateX(-50%);background:#15051e;border:2px solid #a855f7;padding:8px 18px;border-radius:4px;cursor:pointer;" id="camp-prompt-action"><span style="color:#a855f7;font-weight:900;">[E] 按E或点击 打开【深渊行脚商】(神兵道具)</span></div>`;
        } else if (dPortal < 160) {
          campStationPrompt = `<div class="interactive" style="position:absolute;bottom:85px;left:50%;transform:translateX(-50%);background:#041a12;border:2px solid #10b981;padding:8px 18px;border-radius:4px;cursor:pointer;" id="camp-prompt-action"><span style="color:#10b981;font-weight:900;">[E] 按E或点击 【准备出征 · 开启下一波！】</span></div>`;
        } else if (dFire < 140) {
          campStationPrompt = `<div style="position:absolute;bottom:85px;left:50%;transform:translateX(-50%);background:#1e0d04;border:2px solid #f97316;padding:6px 14px;border-radius:4px;"><span style="color:#f97316;font-weight:800;">🔥 温暖的营火 · 状态全满已恢复</span></div>`;
        } else {
          campStationPrompt = `<div class="interactive" style="position:absolute;bottom:85px;left:50%;transform:translateX(-50%);display:flex;gap:10px;">
            <button data-quick-station="forge" class="px-btn" style="padding:4px 10px;font-size:11px;border-color:#f59e0b;color:#f59e0b;">🔨 铁匠铺 [820]</button>
            <button data-quick-station="mentor" class="px-btn" style="padding:4px 10px;font-size:11px;border-color:#38bdf8;color:#38bdf8;">📜 导师亭 [1280]</button>
            <button data-quick-station="merchant" class="px-btn" style="padding:4px 10px;font-size:11px;border-color:#a855f7;color:#a855f7;">🎒 行脚商 [1740]</button>
            <button data-quick-station="portal" class="px-btn px-btn-cyan" style="padding:4px 10px;font-size:11px;">🌀 出征传送阵</button>
          </div>`;
        }
      }
    }

    this.uiRoot.innerHTML = `
      <div style="position:relative;width:100%;height:100%;pointer-events:none;">
        <div style="position:absolute;top:14px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:flex-start;">
          ${topLeft}
          ${topCenter}
          ${topRight}
        </div>
        ${skillBar}
        ${upgradeModal}
        ${campModal}
        ${campStationPrompt}
        ${pauseModal}
        ${gameOverModal}
        ${toastHtml}
      </div>
    `;

    this.bindHudEvents();
  }

  private renderUpgradeModal(offers: string[]): string {
    return `
      <div class="interactive" style="position:absolute;inset:0;background:rgba(8,10,14,0.8);display:flex;align-items:center;justify-content:center;z-index:35;padding:24px;">
        <div class="px-panel-gold" style="width:100%;max-width:860px;padding:22px;">
          <div style="text-align:center;margin-bottom:16px;">
            <div style="font-family:${TYPOGRAPHY.fontDisplay};font-size:24px;color:${PALETTE.emberHighlight};">等级提升 · 抉择回响之力</div>
            <div style="font-size:12px;color:${PALETTE.slateLight};margin-top:4px;">选择一项强化，立即生效。再次选择同一项可叠加。</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;">
            ${offers
              .map((id) => {
                const cfg = CatalogCache.upgradeInfo(id);
                const rarityColor = cfg?.rarity === "epic" ? PALETTE.emberHighlight : cfg?.rarity === "rare" ? PALETTE.echoCyan : PALETTE.bonePale;
                return `
                  <button data-choose-upgrade="${id}" class="px-btn" style="text-align:left;padding:14px;border-color:${rarityColor};background:#141a22;display:flex;flex-direction:column;gap:10px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <div class="px-slot" style="width:46px;height:46px;display:flex;align-items:center;justify-content:center;border-color:${rarityColor};">
                        <img src="${iconPathForId(id)}" width="34" height="34" style="image-rendering:pixelated;" />
                      </div>
                      <div>
                        <div style="font-size:15px;font-weight:800;color:${rarityColor};">${cfg?.name_zh ?? id}</div>
                        <div style="font-size:11px;color:${PALETTE.slateLight};">${this.categoryLabel(cfg?.category)} · 上限 ${cfg?.maxStack ?? 5}</div>
                      </div>
                    </div>
                    <div style="font-size:13px;color:${PALETTE.ghostPale};line-height:1.5;">${this.describeModifier(cfg?.modifier)}</div>
                  </button>`;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  private renderCampModal(): string {
    const room = GameClient.room!;
    const state = room.state;
    const me = state.players.get(room.sessionId);
    const catalog = this.shopCatalog;
    const bossTeaser = this.nextWaveBossPreview?.nextBossId
      ? `
        <div class="px-panel-gold" style="display:flex;align-items:center;gap:12px;padding:8px 14px;margin-bottom:12px;">
          ${this.flat
            ? `<div style="width:36px;height:36px;background:#241618;border:2px solid #dfaa53;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;color:#e86a5d;flex-shrink:0;">BOSS</div>`
            : renderPixelPortraitBox(this.nextWaveBossPreview.nextBossId, 46, PALETTE.emberHighlight)
          }
          <div style="flex:1;">
            <div style="font-size:13px;font-weight:800;color:${PALETTE.emberHighlight};">${this.flat ? `NEXT BOSS WARNING · WAVE ${this.nextWaveBossPreview.nextWave}` : `下一波 Boss 预警 · 第 ${this.nextWaveBossPreview.nextWave} 波`}</div>
            <div style="font-size:12px;color:${PALETTE.bonePale};">${this.escape(this.nextWaveBossPreview.nextBossName)} ${this.flat ? 'is approaching, upgrade your build!' : '正在集结，请强化装备！'}</div>
          </div>
        </div>`
      : "";

    let tabContent = "";
    if (!catalog) {
      tabContent = `<div style="padding:40px;text-align:center;color:${PALETTE.slateLight};">正在同步营地补给清单……</div>`;
    } else if (this.campTab === "shop") {
      const curClass = me?.heroClass ?? 'hero_warrior';
      const isAlreadyAdv = curClass.startsWith('adv_');
      let baseClassId = curClass;
      if (isAlreadyAdv) {
        if (curClass.includes('paladin') || curClass.includes('berserker')) baseClassId = 'hero_warrior';
        else if (curClass.includes('windwalker') || curClass.includes('starfall')) baseClassId = 'hero_ranger';
        else if (curClass.includes('priest') || curClass.includes('warlock')) baseClassId = 'hero_mage';
        else if (curClass.includes('nightblade')) baseClassId = 'hero_assassin';
        else if (curClass.includes('marshal')) baseClassId = 'hero_reaver';
        else if (curClass.includes('oracle')) baseClassId = 'hero_taoist';
        else baseClassId = CatalogCache.heroInfo(curClass)?.from ?? 'hero_warrior';
      }

      interface PromoDef {
        id: string;
        name: string;
        name_en: string;
        role: string;
        perks: string;
        skills: string;
        price: number;
        discountedPrice: number;
        discount: number;
        available: boolean;
      }

      const promoPairs: Record<string, PromoDef[]> = {
        hero_warrior: [
          { id: 'adv_paladin', name: '圣誓骑士', name_en: 'Holy Paladin', role: '圣盾守护 · 圣光斩击', perks: '常驻获得全队 35% 额外护盾，减免 25% 伤害', skills: '神圣十字斩 / 圣剑天罚', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
          { id: 'adv_berserker', name: '荒血战狂', name_en: 'Savage Berserker', role: '狂暴践踏 · 嗜血旋风', perks: '生命越低攻击力越高，攻击附加 8% 纯粹吸血', skills: '裂地战吼 / 嗜血狂乱', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
        ],
        hero_ranger: [
          { id: 'adv_windwalker', name: '风行者', name_en: 'Windwalker', role: '风刃穿梭 · 极速连弩', perks: '闪避冲刺后攻速暴增 45%，箭矢自带贯穿', skills: '疾风裂矢 / 狂澜星阵', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
          { id: 'adv_starfall', name: '陨星弓手', name_en: 'Starfall Ranger', role: '天火流星 · 散射贯穿', perks: '普攻暴击坠落群星天火，散射弹道 +2', skills: '群星引力 / 坠星天瀑', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
        ],
        hero_mage: [
          { id: 'adv_lunar_priest', name: '月轮祭司', name_en: 'Lunar Priest', role: '净愈圣泉 · 月华法界', perks: '召唤净愈圣泉持续回血，展开抗魔月之法界', skills: '净世灵泉 / 极月庇护', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
          { id: 'adv_abyssal_warlock', name: '渊触术士', name_en: 'Abyssal Warlock', role: '虚空暗涌 · 灭世天火', perks: '所有技能附带深渊腐蚀，引爆超大范围核爆', skills: '渊触暗爆 / 灭世天灾', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
        ],
        hero_assassin: [
          { id: 'adv_nightblade', name: '夜行判官', name_en: 'Nightblade', role: '暗影匿踪 · 绝命裁决', perks: '背刺暴击伤害 +200%，破隐击杀直接刷新技能', skills: '影袭绝杀 / 极夜断影', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
          { id: 'adv_reaver', name: '血戮行者', name_en: 'Blood Reaver', role: '双镰血祭 · 疾风斩杀', perks: '多段近身刺击削减护甲，对低血量目标直接处决', skills: '血色风暴 / 终局死斗', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
        ],
        hero_reaver: [
          { id: 'adv_ember_marshal', name: '余烬将领', name_en: 'Ember Marshal', role: '余烬号令 · 战阵冲锋', perks: '召唤余烬铁骑冲阵撞晕敌军，全队增攻 +20%', skills: '余烬号角 / 铁血战阵', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
          { id: 'adv_berserker', name: '狂化巨灵', name_en: 'Savage Behemoth', role: '重刃裂地 · 霸体冲撞', perks: '免疫一切控制与击退硬直，普攻附带裂地波', skills: '大地践踏 / 狂暴之怒', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
        ],
        hero_taoist: [
          { id: 'adv_jade_oracle', name: '碧玉灵尊', name_en: 'Jade Oracle', role: '太极八卦 · 灵符破魔', perks: '布下九天神雷诛邪阵法，周期性对全场降下惊雷', skills: '九天雷符 / 八卦诛邪', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
          { id: 'adv_lunar_priest', name: '太虚道圣', name_en: 'Tai-Xu Sage', role: '乾坤借法 · 金身护体', perks: '施展乾坤逆转护盾，吸收伤害转化为全队灵力', skills: '乾坤逆转 / 紫微帝印', price: 240, discountedPrice: 240, discount: 0, available: !isAlreadyAdv },
        ],
      };

      const pair = promoPairs[baseClassId] ?? promoPairs.hero_warrior;
      // Strictly 2 linear choices for the player's current tier!
      const twoChoices = pair.slice(0, 2).map((def) => {
        const fromCat = catalog.classChanges.find(c => c.id === def.id);
        return {
          ...def,
          name: fromCat?.name ?? def.name,
          discountedPrice: fromCat?.discountedPrice ?? def.price,
          discount: fromCat?.discount ?? 0,
          available: fromCat?.available ?? (!isAlreadyAdv),
        };
      });

      tabContent = `
        <div style="display:grid;grid-template-columns:1.15fr 1fr;gap:16px;">
          <div class="px-panel" style="padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div style="font-size:14px;font-weight:800;color:${PALETTE.emberHighlight};">${this.flat ? 'CLASS ACTIVE SKILLS' : '职业核心战技研习'}</div>
              <span style="font-size:11px;color:${PALETTE.slateLight};">阶级技能槽 [Q / E / R]</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${catalog.activeItems
                .map(
                  (it) => {
                    const canAfford = (me?.heroGold ?? 0) >= it.price;
                    const displayName = this.flat ? ((it as { name_en?: string }).name_en ?? it.name) : it.name;
                    return `
                <div class="px-slot" style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-color:${it.owned ? PALETTE.mossMid : "#4d5d6d"};">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:38px;height:38px;background:#202934;border:1px solid ${it.owned ? '#52796f' : '#596b7c'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                      <img src="${iconPathForId(it.id)}" width="28" height="28" style="image-rendering:pixelated;" />
                    </div>
                    <div>
                      <div style="font-size:13px;font-weight:700;color:${PALETTE.bonePale};">${displayName}</div>
                      <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
                        <span style="font-size:10.5px;color:${PALETTE.slateLight};">CD ${it.cooldownSec}s</span>
                        <span class="px-tag" style="padding:0 4px;font-size:9.5px;color:${it.owned ? PALETTE.mossLight : PALETTE.slateLight};border-color:${it.owned ? PALETTE.mossMid : '#3d4d5e'};">${it.owned ? '已掌握 1/1' : '未掌握 0/1'}</span>
                      </div>
                    </div>
                  </div>
                  <div style="display:flex;align-items:center;gap:10px;">
                    ${it.owned
                      ? `<span class="px-tag" style="color:#7fb6bf;border-color:#385262;">已掌握 · OWNED</span>`
                      : `<span class="px-price-tag"><img src="${FRAME_DIR}/coin_anim_f0.png" width="12" height="12" style="image-rendering:pixelated;"/> ${it.price} G</span>`
                    }
                    <button data-buy-kind="active" data-buy-id="${it.id}" ${it.owned || !canAfford ? "disabled" : ""} class="px-btn ${it.owned ? "" : canAfford ? "px-btn-gold" : ""}" style="padding:6px 14px;font-size:12px;">
                      ${it.owned ? (this.flat ? "OWNED" : "已学") : (this.flat ? "LEARN" : "研习")}
                    </button>
                  </div>
                </div>`;
                  },
                )
                .join("")}
            </div>
          </div>

          <div class="px-panel" style="padding:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div style="font-size:14px;font-weight:800;color:${PALETTE.emberHighlight};">${this.flat ? 'CLASS PROMOTION (TIER 2)' : '职业进阶与极意专职'}</div>
              <span class="px-tag" style="color:#f5c368;border-color:#b45309;font-size:10px;">TIER 2 · 2 LINEAR PATHS</span>
            </div>
            <div style="font-size:11px;color:${PALETTE.slateLight};margin-bottom:10px;">
              ${isAlreadyAdv ? `当前已掌握专职：<strong style="color:${PALETTE.emberHighlight};">${CatalogCache.heroName(curClass)}</strong>` : `为当前职业选择专属进阶路线，解锁高阶战技与专属机制：`}
            </div>
            <div class="px-promo-grid">
              ${twoChoices.map(c => {
                const isCurrent = curClass === c.id;
                const isLockedOther = isAlreadyAdv && !isCurrent;
                const canAfford = (me?.heroGold ?? 0) >= c.discountedPrice;
                const cardClass = isCurrent ? 'current' : isLockedOther ? 'locked' : '';
                return `
                <div class="px-promo-card ${cardClass}">
                  <div>
                    <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
                      <div style="position:relative;width:44px;height:44px;background:#18222d;border:2px solid ${isCurrent ? '#f5c368' : '#4d5d6d'};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                        <img src="${iconPathForId(c.id)}" width="32" height="32" style="image-rendering:pixelated;" />
                        <span style="position:absolute;bottom:-3px;right:-3px;font-size:8px;font-weight:900;color:#12161d;background:#f5c368;padding:0 3px;border:1px solid #000;">T2</span>
                      </div>
                      <div style="flex:1;">
                        <div style="font-size:14px;font-weight:800;color:${isCurrent ? '#f5c368' : PALETTE.bonePale};">${this.flat ? c.name_en : c.name}</div>
                        <div style="font-size:10.5px;color:#7fb6bf;margin-top:2px;">${c.role}</div>
                      </div>
                    </div>
                    <div style="font-size:11px;color:${PALETTE.slateLight};line-height:1.45;margin-bottom:6px;min-height:32px;">${c.perks}</div>
                    <div style="font-size:10.5px;color:#f6b356;margin-bottom:8px;">★ 专属战技：${c.skills}</div>
                  </div>

                  <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid #232d3a;">
                    ${isCurrent
                      ? `<span class="px-tag" style="background:#f5c368;color:#12161d;font-weight:900;padding:2px 6px;">★ 已专职 · ACTIVE</span>`
                      : isLockedOther
                      ? `<span style="font-size:11px;color:#68798a;">[路径已定 · MUTUAL]</span>`
                      : `<div class="px-price-progressive">
                          <span class="px-price-tag"><img src="${FRAME_DIR}/coin_anim_f0.png" width="12" height="12" style="image-rendering:pixelated;"/> ${c.discountedPrice} G</span>
                          ${c.discount > 0 ? `<span class="px-tag" style="color:#f5c368;border-color:#b45309;font-size:9.5px;">-${c.discount}%</span>` : ''}
                        </div>`
                    }
                    <button data-buy-kind="classChange" data-buy-id="${c.id}" ${!c.available || !canAfford || isAlreadyAdv ? "disabled" : ""} class="px-btn ${c.available && canAfford && !isAlreadyAdv ? "px-btn-gold" : ""}" style="padding:6px 12px;font-size:11.5px;">
                      ${isCurrent ? (this.flat ? "ACTIVE" : "当前专职") : isLockedOther ? (this.flat ? "LOCKED" : "已锁定") : (this.flat ? "PROMOTE" : "进阶")}
                    </button>
                  </div>
                </div>`;
              }).join("")}
            </div>
          </div>
        </div>`;
    } else if (this.campTab === "forge") {
      tabContent = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div style="font-size:14px;font-weight:800;color:${PALETTE.emberHighlight};">${this.flat ? 'STAT FORGE · PROGRESSIVE ENHANCEMENTS' : '永恒属性锻造 · 递增淬炼'}</div>
            <div style="font-size:11px;color:${PALETTE.slateLight};">淬炼等级递增 · 价格随淬炼层数逐步提升 (+15G / 次)</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:12px;">
            ${catalog.attributeUpgrades
              .map(
                (it) => {
                  const maxStack = it.maxStack ?? 5;
                  const isMax = it.owned >= maxStack;
                  const canAfford = (me?.heroGold ?? 0) >= it.price;
                  const displayName = this.flat ? ((it as { name_en?: string }).name_en ?? it.name) : it.name;
                  const stackDots = Array.from({ length: maxStack }, (_, idx) =>
                    `<div class="px-stack-dot ${idx < it.owned ? 'filled' : ''}"></div>`
                  ).join("");

                  return `
              <div class="px-slot" style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-color:${isMax ? PALETTE.mossMid : "#4d5d6d"};">
                <div style="display:flex;align-items:center;gap:12px;">
                  <div style="width:42px;height:42px;background:#202934;border:1px solid #596b7c;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <img src="${iconPathForId(it.id)}" width="30" height="30" style="image-rendering:pixelated;" />
                  </div>
                  <div>
                    <div style="font-size:14px;font-weight:800;color:${PALETTE.bonePale};">${displayName}</div>
                    <div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
                      <span style="font-size:11.5px;color:${PALETTE.slateLight};">Lv.${it.owned}/${maxStack}</span>
                      <div class="px-stack-dots">${stackDots}</div>
                    </div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:10px;">
                  ${isMax
                    ? `<span class="px-tag" style="color:#7fb6bf;border-color:#4a6572;">已达上限 · MAX</span>`
                    : `<div style="text-align:right;">
                        <span class="px-price-tag"><img src="${FRAME_DIR}/coin_anim_f0.png" width="12" height="12" style="image-rendering:pixelated;"/> ${it.price} G</span>
                        <div class="px-price-step">(次级 +15G)</div>
                      </div>`
                  }
                  <button data-buy-kind="attribute" data-buy-id="${it.id}" ${isMax || !canAfford ? "disabled" : ""} class="px-btn ${isMax ? "" : canAfford ? "px-btn-gold" : ""}" style="padding:8px 16px;font-size:12px;">
                    ${isMax ? (this.flat ? "MAX" : "满级") : (this.flat ? "FORGE" : "锻造")}
                  </button>
                </div>
              </div>`;
                },
              )
              .join("")}
          </div>
        </div>`;
    } else if (this.campTab === "gear") {
      const passiveList = (catalog.passiveItems && catalog.passiveItems.length > 0)
        ? catalog.passiveItems
        : [
            { id: "passive_lifesteal", upgradeId: "passive_lifesteal", name: "血噬项练", name_en: "Vampiric Pendant", desc: "攻击命中吸血 +6%，提供续航生命恢复", price: 80, owned: me?.stackCounts.get("passive_lifesteal") ?? 0, maxStack: 3 },
            { id: "passive_crit", upgradeId: "passive_crit", name: "鹰眼燧石", name_en: "Hawkeye Flint", desc: "暴击几率 +12%，大幅增强致命暴击威力", price: 80, owned: me?.stackCounts.get("passive_crit") ?? 0, maxStack: 3 },
            { id: "passive_chain_lightning", upgradeId: "passive_chain_lightning", name: "缠雷线束", name_en: "Chain Lightning", desc: "攻击 20% 概率触发连锁闪电弹射 3 名敌人", price: 85, owned: me?.stackCounts.get("passive_chain_lightning") ?? 0, maxStack: 3 },
            { id: "passive_thorns", upgradeId: "passive_thorns", name: "荆棘甲胄", name_en: "Thorns Armor", desc: "受击向周围反震 12 点固伤 + 20% 反弹伤害", price: 70, owned: me?.stackCounts.get("passive_thorns") ?? 0, maxStack: 3 },
            { id: "passive_multishot", upgradeId: "passive_multishot", name: "散射增幅", name_en: "Scatter Prism", desc: "普攻与投射物额外散射 +1 枚独立弹道", price: 95, owned: me?.stackCounts.get("passive_multishot") ?? 0, maxStack: 3 },
            { id: "passive_pierce", upgradeId: "passive_pierce", name: "精准穿刺", name_en: "Piercing Lens", desc: "投射物额外穿透 +1 名敌人，穿透不损伤害", price: 80, owned: me?.stackCounts.get("passive_pierce") ?? 0, maxStack: 3 },
            { id: "passive_frost_touch", upgradeId: "passive_frost_touch", name: "凛冬核心", name_en: "Frost Core", desc: "攻击附带寒霜减速 35%，压制敌方攻速", price: 75, owned: me?.stackCounts.get("passive_frost_touch") ?? 0, maxStack: 3 },
            { id: "passive_ember_explosion", upgradeId: "passive_ember_explosion", name: "余烬引爆", name_en: "Ember Pyre", desc: "击杀敌人引爆余烬，造成 60% 范围爆炸伤害", price: 85, owned: me?.stackCounts.get("passive_ember_explosion") ?? 0, maxStack: 3 },
            { id: "passive_shield_regen", upgradeId: "passive_shield_regen", name: "圣印壁垒", name_en: "Sacred Bulwark", desc: "每波开始获得 +40 护盾抵御初次伤害冲击", price: 75, owned: me?.stackCounts.get("passive_shield_regen") ?? 0, maxStack: 3 },
            { id: "passive_execute", upgradeId: "passive_execute", name: "处决印记", name_en: "Execution Mark", desc: "对低于 40% 生命敌人伤害额外提升 +30%", price: 90, owned: me?.stackCounts.get("passive_execute") ?? 0, maxStack: 3 },
          ];

      tabContent = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div style="font-size:14px;font-weight:800;color:${PALETTE.emberHighlight};">${this.flat ? 'ARTIFACT GEAR · RELIC RESONANCE' : '神兵遗物装备 · 叠层共鸣'}</div>
            <div style="font-size:11px;color:${PALETTE.slateLight};">神兵遗物赋予战斗特效，可重复购买叠加层数 (+20G / 层)</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(2, 1fr);gap:12px;">
            ${passiveList
              .map(
                (it) => {
                  const uid = (it as { upgradeId?: string }).upgradeId ?? it.id;
                  const owned = Number(it.owned ?? me?.stackCounts.get(uid) ?? 0);
                  const maxStack = Number(it.maxStack ?? 3);
                  const isOwnedMax = owned >= maxStack;
                  const canAfford = (me?.heroGold ?? 0) >= it.price;
                  const displayName = this.flat ? ((it as { name_en?: string }).name_en ?? it.name) : it.name;
                  const stackDots = Array.from({ length: maxStack }, (_, idx) =>
                    `<div class="px-stack-dot ${idx < owned ? 'gold-filled' : ''}"></div>`
                  ).join("");

                  return `
              <div class="px-slot" style="display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-color:${isOwnedMax ? PALETTE.mossMid : "#4d5d6d"};">
                <div style="display:flex;align-items:center;gap:12px;">
                  <div style="width:42px;height:42px;background:#202934;border:1px solid #596b7c;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <img src="${iconPathForId(it.id)}" width="30" height="30" style="image-rendering:pixelated;" />
                  </div>
                  <div>
                    <div style="font-size:14px;font-weight:800;color:${PALETTE.emberHighlight};">${displayName}</div>
                    <div style="display:flex;align-items:center;gap:8px;margin-top:2px;">
                      <span style="font-size:11px;color:${PALETTE.slateLight};">STACK ${owned}/${maxStack}</span>
                      <div class="px-stack-dots">${stackDots}</div>
                    </div>
                    <div style="font-size:11px;color:${PALETTE.bonePale};margin-top:3px;max-width:240px;line-height:1.35;">${(it as { desc?: string }).desc || "神兵遗物战斗特效"}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:10px;">
                  ${isOwnedMax
                    ? `<span class="px-tag" style="color:#7fb6bf;border-color:#4a6572;">神兵觉醒 · MAX</span>`
                    : `<div style="text-align:right;">
                        <span class="px-price-tag"><img src="${FRAME_DIR}/coin_anim_f0.png" width="12" height="12" style="image-rendering:pixelated;"/> ${it.price} G</span>
                        <div class="px-price-step">(次层 +20G)</div>
                      </div>`
                  }
                  <button data-buy-kind="passive" data-buy-id="${it.id}" ${isOwnedMax || !canAfford ? "disabled" : ""} class="px-btn ${isOwnedMax ? "" : canAfford ? "px-btn-gold" : ""}" style="padding:8px 16px;font-size:12px;">
                    ${isOwnedMax ? (this.flat ? "MAX" : "已满") : owned === 0 ? (this.flat ? "EQUIP" : "装备") : (this.flat ? "UPGRADE" : "强化")}
                  </button>
                </div>
              </div>`;
                },
              )
              .join("")}
          </div>
        </div>`;
    }

    const titleText = this.flat ? `REST CAMP · NEXT WAVE IN ${Math.ceil(state.waveTimer)}s` : `深渊休息营地 · 倒计时 ${Math.ceil(state.waveTimer)}s`;
    const goldText = this.flat ? `GOLD: <strong style="color:${PALETTE.emberHighlight};">${me?.heroGold ?? 0}</strong>` : `持有金币：<strong style="color:${PALETTE.emberHighlight};">${me?.heroGold ?? 0}</strong>`;
    const readyText = me?.ready ? (this.flat ? "READY (WAITING)" : "已准备（等待队友）") : (this.flat ? "START NEXT WAVE" : "跳过休整 · 下一波");

    return `
      <div class="interactive" style="position:absolute;inset:0;background:rgba(10,13,18,0.86);display:flex;align-items:center;justify-content:center;z-index:30;padding:24px;">
        <div class="px-panel" style="width:100%;max-width:1100px;padding:18px 22px;display:flex;flex-direction:column;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div>
              <div style="font-family:${TYPOGRAPHY.fontDisplay};font-size:23px;color:${PALETTE.emberHighlight};">${titleText}</div>
              <div style="font-size:12px;color:${PALETTE.bonePale};">${goldText}</div>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <div class="px-shop-tab-bar">
                <button data-camp-tab="shop" class="px-shop-tab-btn ${this.campTab === "shop" ? "active" : ""}">
                  <img src="${FRAME_DIR}/weapon_knight_sword.png" width="14" height="14" style="image-rendering:pixelated;" />
                  ${this.flat ? 'SKILLS & PROMO' : '战技与专职'}
                </button>
                <button data-camp-tab="forge" class="px-shop-tab-btn ${this.campTab === "forge" ? "active" : ""}">
                  <img src="${FRAME_DIR}/weapon_big_hammer.png" width="14" height="14" style="image-rendering:pixelated;" />
                  ${this.flat ? 'STAT FORGE' : '属性锻造'}
                </button>
                <button data-camp-tab="gear" class="px-shop-tab-btn ${this.campTab === "gear" ? "active" : ""}">
                  <img src="${FRAME_DIR}/flask_big_yellow.png" width="14" height="14" style="image-rendering:pixelated;" />
                  ${this.flat ? 'ARTIFACT GEAR' : '神兵装备'}
                </button>
              </div>
              <button id="btn-camp-ready" class="px-btn ${me?.ready ? "" : "px-btn-gold"}" style="padding:8px 18px;font-size:13px;font-weight:800;">
                ${readyText}
              </button>
              <button id="btn-close-camp-station" class="px-btn px-btn-red" style="padding:8px 14px;font-size:12px;">
                关闭 [ESC]
              </button>
            </div>
          </div>
          ${bossTeaser}
          ${tabContent}
        </div>
      </div>
    `;
  }

  private renderPauseModal(): string {
    return `
      <div class="interactive" style="position:absolute;inset:0;background:rgba(8,10,14,0.74);display:flex;align-items:center;justify-content:center;z-index:45;">
        <div class="px-panel" style="padding:24px 34px;text-align:center;">
          <div style="font-family:${TYPOGRAPHY.fontDisplay};font-size:24px;color:${PALETTE.emberHighlight};margin-bottom:14px;">战局已暂停</div>
          <div style="display:flex;gap:12px;justify-content:center;">
            <button id="btn-resume" class="px-btn px-btn-gold" style="padding:10px 22px;">继续战斗</button>
            <button id="btn-pause-exit" class="px-btn px-btn-red" style="padding:10px 22px;">返回大厅</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderGameOverModal(): string {
    const state = GameClient.room!.state;
    const rows = [...state.players.values()];
    const isWin = state.winner === 'heroes';
    const title = this.flat
      ? (isWin ? 'VICTORY · DEEP THRONE CONQUERED' : 'DEFEAT · QUEST TERMINATED')
      : (isWin ? '万骨王已倒下' : '全军覆没 · 探险终止');
    return `
      <div class="interactive" style="position:absolute;inset:0;background:rgba(8,10,14,0.88);display:flex;align-items:center;justify-content:center;z-index:45;padding:24px;">
        <div class="px-panel-gold" style="width:100%;max-width:680px;padding:24px;text-align:center;">
          <div style="font-family:${TYPOGRAPHY.fontDisplay};font-size:28px;color:${isWin?PALETTE.emberHighlight:PALETTE.rustRed};margin-bottom:6px;">${title}</div>
          <div style="font-size:14px;color:${PALETTE.bonePale};margin-bottom:16px;">${this.flat ? `REACHED: WAVE ${state.wave} / 100` : `最终抵达：第 ${state.wave} 波`}</div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:18px;">
            ${rows
              .map(
                (p) => `
              <div class="px-slot" style="display:flex;justify-content:space-between;align-items:center;padding:10px 14px;">
                <span style="font-weight:700;color:${PALETTE.bonePale};">${this.escape(p.name || 'KNIGHT')} (${CatalogCache.heroName(p.heroClass)})</span>
                <span style="color:${PALETTE.emberHighlight};">Lv.${p.level} · KILLS ${p.kills} · DMG ${p.damageDealt}</span>
              </div>`,
              )
              .join("")}
          </div>
          <button id="btn-gameover-exit" class="px-btn px-btn-gold" style="padding:12px 28px;font-size:15px;">${this.flat ? 'RETURN TO MENU' : '返回主菜单'}</button>
        </div>
      </div>
    `;
  }

  private activeCampStation: 'forge' | 'mentor' | 'merchant' | null = null;

  private interactNearestCampStation(): void {
    const room = GameClient.room;
    if (!room) return;
    const myHero = this.arena3d.myHeroPosition();
    if (!myHero) return;

    const distForge = Math.hypot(myHero.x - 820, myHero.y - 620);
    const distMentor = Math.hypot(myHero.x - 1280, myHero.y - 480);
    const distMerchant = Math.hypot(myHero.x - 1740, myHero.y - 620);
    const distPortal = Math.hypot(myHero.x - 1280, myHero.y - 1040);

    if (distPortal < 160) {
      AudioManager.playSfx("sfx_ui_click");
      GameClient.toggleReady();
      this.showToast("出征准备已更新！传送法阵充能中…");
      return;
    }

    if (this.activeCampStation) {
      this.activeCampStation = null;
      AudioManager.playSfx("sfx_ui_back");
      this.renderHud(true);
      return;
    }

    if (distForge < 160) {
      this.campTab = "forge";
      this.activeCampStation = 'forge';
      AudioManager.playSfx("sfx_ui_click");
      this.renderHud(true);
    } else if (distMentor < 160) {
      this.campTab = "shop";
      this.activeCampStation = 'mentor';
      AudioManager.playSfx("sfx_ui_click");
      this.renderHud(true);
    } else if (distMerchant < 160) {
      this.campTab = "gear";
      this.activeCampStation = 'merchant';
      AudioManager.playSfx("sfx_ui_click");
      this.renderHud(true);
    } else {
      this.showToast("靠近铁匠炉、导师亭、行脚商或传送阵按 [E] 互动");
    }
  }

  private toggleCameraView(): void {
    if (this.arena3d.toggleViewMode) {
      const mode = this.arena3d.toggleViewMode();
      const isFpv = mode === 'fpv';
      this.showToast(isFpv ? '视角切换: 第一人称沉浸体验 [FPV]' : '视角切换: 2.5D 战术俯视角 [2.5D]');
      AudioManager.playSfx("sfx_ui_click");
      this.renderHud(true);
    }
  }

  private bindHudEvents(): void {
    document.getElementById("btn-close-camp-station")?.addEventListener("click", () => {
      this.activeCampStation = null;
      AudioManager.playSfx("sfx_ui_back");
      this.renderHud(true);
    });

    document.getElementById("camp-prompt-action")?.addEventListener("click", () => {
      this.interactNearestCampStation();
    });

    document.querySelectorAll("[data-quick-station]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const station = btn.getAttribute("data-quick-station") as 'forge' | 'mentor' | 'merchant' | 'portal';
        if (station === 'portal') {
          AudioManager.playSfx("sfx_ui_click");
          GameClient.toggleReady();
          this.showToast("出征准备已更新！传送法阵充能中…");
          return;
        }
        this.campTab = station === 'forge' ? 'forge' : station === 'mentor' ? 'shop' : 'gear';
        this.activeCampStation = station;
        AudioManager.playSfx("sfx_ui_click");
        this.renderHud(true);
      });
    });

    document.getElementById("hud-camera-toggle")?.addEventListener("click", () => {
      this.toggleCameraView();
    });
    document.getElementById("hud-fullscreen")?.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => undefined);
      } else {
        document.exitFullscreen().catch(() => undefined);
      }
    });

    document.getElementById("btn-use-potion")?.addEventListener("click", () => {
      GameClient.sendUsePotion();
      AudioManager.playSfx("sfx_heal", 0.75);
    });

    document.getElementById("hud-mute")?.addEventListener("click", () => {
      AudioManager.toggleMute();
      this.renderHud(true);
    });
    document.getElementById("hud-pause")?.addEventListener("click", () => GameClient.togglePause());
    document.getElementById("hud-exit")?.addEventListener("click", () => {
      GameClient.leaveRoom();
      this.unmount();
      this.onExitToMenu();
    });
    document.querySelectorAll("[data-cast-slot]").forEach((el) => {
      el.addEventListener("click", () => this.triggerSkillSlot(Number(el.getAttribute("data-cast-slot"))));
    });
    document.querySelectorAll("[data-use-item]").forEach((el) => {
      el.addEventListener("click", () => this.triggerActiveItem(el.getAttribute("data-use-item")!));
    });
    document.querySelectorAll("[data-choose-upgrade]").forEach((el) => {
      el.addEventListener("click", () => {
        AudioManager.playSfx("sfx_ui_click");
        GameClient.chooseUpgrade(el.getAttribute("data-choose-upgrade")!);
        this.renderHud(true);
      });
    });
    document.querySelectorAll("[data-camp-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        AudioManager.playSfx("sfx_ui_click");
        const tab = el.getAttribute("data-camp-tab");
        if (tab === "shop" || tab === "forge" || tab === "gear") {
          this.campTab = tab;
          this.renderHud(true);
        }
      });
    });
    document.querySelectorAll("[data-buy-kind]").forEach((el) => {
      el.addEventListener("click", () => {
        AudioManager.playSfx("sfx_ui_click");
        GameClient.shopBuy(el.getAttribute("data-buy-kind")!, el.getAttribute("data-buy-id")!);
      });
    });
    document.getElementById("btn-camp-ready")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      GameClient.toggleReady();
    });
    document.getElementById("btn-resume")?.addEventListener("click", () => GameClient.togglePause());
    document.getElementById("btn-pause-exit")?.addEventListener("click", () => {
      GameClient.leaveRoom();
      this.unmount();
      this.onExitToMenu();
    });
    document.getElementById("btn-gameover-exit")?.addEventListener("click", () => {
      GameClient.leaveRoom();
      this.unmount();
      this.onExitToMenu();
    });
  }

  private describeModifier(mod?: Record<string, unknown>): string {
    if (!mod) return "深渊赐福属性强化";
    const field = String(mod.field ?? "");
    const perStack = mod.perStack;
    const pct = (v: unknown): number => Math.round(Number(v ?? 0) * 100);
    switch (field) {
      case "atkPercent": return `攻击力 +${pct(perStack)}%`;
      case "maxHpPercent": return `生命上限 +${pct(perStack)}%（立即回复等额生命）`;
      case "speedPercent": return `移动速度 +${pct(perStack)}%`;
      case "expGainPercent": return `经验获取 +${pct(perStack)}%`;
      case "goldGainPercent": return `金币获取 +${pct(perStack)}% · 拾取范围 +${Number(mod.pickupRadiusAddPx ?? 40)}px`;
      case "lifesteal": return `攻击吸血 +${pct(perStack)}%`;
      case "critChanceAdd": return `暴击率 +${pct(perStack)}%`;
      case "projectileBounce": return `弹道额外弹射 +${Number(perStack ?? 1)} 次`;
      case "chainLightning": {
        const ps = (typeof perStack === "object" && perStack !== null ? perStack : {}) as Record<string, unknown>;
        return `命中触发连锁闪电（+${pct(ps.chance ?? 0.15)}% 概率 · +${Number(ps.targets ?? 1)} 目标）`;
      }
      case "thorns": {
        const ps = (typeof perStack === "object" && perStack !== null ? perStack : {}) as Record<string, unknown>;
        return `受击反震周围敌人（+${Number(ps.flat ?? 8)} 固伤 + ${pct(ps.ratioTaken ?? 0.15)}% 伤害）`;
      }
      case "multishot": return `普攻与连弩额外散射 +${Number(perStack ?? 1)} 发`;
      case "pierceAdd": return `投射物额外穿透 +${Number(perStack ?? 1)} 名敌人`;
      case "atkSpeedPercent": return `攻击速度 +${pct(perStack)}%`;
      case "cooldownReduction": return `技能与大招冷却缩减 +${pct(perStack)}%`;
      case "frostSlow": return `攻击附带寒霜减速 +${pct(perStack)}%`;
      case "killExplode": return `击杀引爆余烬冲击（${pct(perStack)}% 范围伤害）`;
      case "waveShield": return `每波开始获得 +${Number(perStack ?? 25)} 护盾`;
      case "executeBonus": return `对 40% 生命以下敌人伤害 +${pct(perStack)}%`;
      default: return "深渊赐福永久强化";
    }
  }

  private buildingDesc(id: string): string {
    const map: Record<string, string> = {
      building_smithy: "每级永久提升基础攻击力 +4%，二转进阶额外 +5% 攻击力。",
      building_apothecary: "提升生命上限 +5%，每次击杀提供微小回血续航。",
      building_watchtower: "开波获得护盾（+15/级），并定期发射营地箭矢支援作战。",
      building_ember_vault: "开局携带额外金币（+50/级），并提升战斗金币获取率 +5%。",
      building_oathstone: "二转进阶金币消耗每级降低 7%，提升全队护甲防线。",
      building_hearthfire: "营地休整回满生命，L2 共享复活 +1，L3 营地休息延长 +8s。",
    };
    return map[id] ?? "跨局永久保留；升级立即增强全队战力。";
  }

  private categoryLabel(cat?: string): string {
    const map: Record<string, string> = {
      stat: "属性强化",
      attribute: "属性赐福",
      skill: "战技专精",
      passive: "深渊遗物",
      economy: "财富秘宝",
      utility: "战术支援",
    };
    return (cat && map[cat]) ?? cat ?? "强化";
  }

  private escape(raw: string): string {
    return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
}
