import { CatalogCache, iconPathForId } from "../data/CatalogCache";
import { AudioManager } from "../audio/AudioManager";
const preloadShowcase = (hero:string) => import('../engine3d/ActorRig').then(({warmActors})=>warmActors([hero,'boss_king_of_bones','enemy_skeleton_swordsman','enemy_putrid_archer','enemy_bone_shieldguard']));
import type {ArenaView} from '../engine2d/ArenaView';
import {ACT_ONE} from '@echoes/shared';
import { GameClient } from "../net/ColyseusClient";
import { ProfileStore } from "../storage/ProfileStore";
import { ensurePixelUiStyles, renderPixelPortraitBox } from "../theme/pixelUi";
import { PALETTE, TYPOGRAPHY } from "../theme/tokens";

const HERO_CLASSES = [
  { id: 'hero_warrior', label: 'WARRIOR' },
  { id: 'hero_assassin', label: 'ASSASSIN' },
  { id: 'hero_ranger', label: 'RANGER' },
  { id: 'hero_mage', label: 'MAGE' },
];

interface ClassDossier {
  name: string;
  role: string;
  skills: { key: string; name: string }[];
  promo: string;
  color: string;
}

const DOSSIERS: Record<string, ClassDossier> = {
  hero_warrior: {
    name: "WARRIOR",
    role: "TANK / PARRY",
    skills: [
      { key: "Q", name: "SHIELD BASH" },
      { key: "E", name: "IRON BULWARK" },
      { key: "R", name: "SWORD TEMPEST" },
    ],
    promo: "PALADIN / BERSERKER",
    color: "#f5c368",
  },
  hero_assassin: {
    name: "ASSASSIN",
    role: "SPEED / CRIT",
    skills: [
      { key: "Q", name: "SHADOW DASH" },
      { key: "E", name: "FAN OF KNIVES" },
      { key: "R", name: "ECLIPSE SLICE" },
    ],
    promo: "NIGHTBLADE",
    color: "#e072b2",
  },
  hero_ranger: {
    name: "RANGER",
    role: "SNIPER / TRAP",
    skills: [
      { key: "Q", name: "ROLL SHOT" },
      { key: "E", name: "BRIAR TRAP" },
      { key: "R", name: "STAR BARRAGE" },
    ],
    promo: "WINDRUNNER / STARFALL",
    color: "#9dd16e",
  },
  hero_mage: {
    name: "MAGE",
    role: "RANGED AOE",
    skills: [
      { key: "Q", name: "FIRE ORB" },
      { key: "E", name: "FROST NOVA" },
      { key: "R", name: "METEOR FALL" },
    ],
    promo: "PYRO ARCHON / FROST WEAVER",
    color: "#68b5f5",
  },
};

export class MenuScreen {
  private uiRoot: HTMLElement;
  private arena3d: ArenaView;
  private onEnterGame: () => void;

  private selectedHeroId = "hero_warrior";
  private demoHeroId?: string;
  private pendingDemoHero?: string;
  private showDuoPanel = false;
  private showCodex = false;
  private codexTab: "heroes" | "enemies" | "bosses" | "credits" = "heroes";
  private statusBanner = "";
  private serverOnline = false;
  private autoTriggered = false;
  private autoReadyPending = false;
  private unsubs: (() => void)[] = [];
  private active = false;

  constructor(uiRoot:HTMLElement,arena3d:ArenaView,onEnterGame:()=>void,private readonly flat=false) {
    this.uiRoot = uiRoot;
    this.arena3d = arena3d;
    this.onEnterGame = onEnterGame;
    ensurePixelUiStyles();
  }

  async mount(): Promise<void> {
    this.active = true;
    this.arena3d.setMode("menu");
    void this.arena3d.refreshDioramaHero(this.selectedHeroId);

    this.unsubs.push(
      GameClient.on("joined", () => {
        if (!this.active) return;
        AudioManager.playSfx("sfx_ui_click");
        GameClient.selectRoleHero();
        GameClient.selectHero(this.pendingDemoHero ?? this.selectedHeroId);
        this.pendingDemoHero=undefined;
        if (this.autoReadyPending) {
          this.autoReadyPending = false;
          setTimeout(() => GameClient.toggleReady(), 120);
        }
        this.renderUi();
      }),
      GameClient.on("stateChange", () => {
        if (!this.active) return;
        const room = GameClient.room;
        if (room && (room.state.phase === "playing" || room.state.phase === "shop")) {
          this.unmount();
          this.onEnterGame();
          return;
        }
        this.renderUi();
      }),
      GameClient.on("error", (err) => {
        if (!this.active) return;
        this.statusBanner = err.message;
        AudioManager.playSfx("sfx_ui_back");
        this.renderUi();
      }),
      GameClient.on("disconnected", () => {
        if (!this.active) return;
        this.renderUi();
      }),
    );

    AudioManager.playBgm("bgm_menu");
    this.renderUi();

    this.serverOnline = await GameClient.checkServerHealth();
    if (!this.active) return;
    if (!this.serverOnline) {
      this.statusBanner = "权威服务端未响应（2567），请确认服务端已启动。";
    }
    this.renderUi();

    const params = new URLSearchParams(window.location.search);
    const autoMode = params.get("autoMode");

    if (this.serverOnline && !GameClient.room && !autoMode) {
      await GameClient.tryResumeSavedSession();
    }
    if (!this.active) return;

    if (this.serverOnline && !this.autoTriggered && (autoMode === "solo" || autoMode === "duo")) {
      this.autoTriggered = true;
      const debug:Record<string,unknown>=this.flat?{firstActOnly:true}:{};
      if (params.get("debugWave")) debug.startWave = Number(params.get("debugWave"));
      if (params.get("bonusGold")) debug.bonusGold = Number(params.get("bonusGold"));
      if (params.get("bonusLevel")) debug.bonusLevel = Number(params.get("bonusLevel"));
      if (params.get("enterCamp") === "1") debug.enterCampImmediately = true;
      if (params.get("demo") === "1") { debug.demoVfx = true; debug.startWave ??= 5; debug.bonusLevel ??= 5; }
      if (params.get("upgrade") === "1") debug.triggerUpgrade = true;
      const heroParam = params.get("hero");
      if (heroParam && (debug.demoVfx ? CatalogCache.heroInfo(heroParam) : (CatalogCache.heroesBase.get(heroParam) || CatalogCache.heroInfo(heroParam)))) {
        if(debug.demoVfx) this.pendingDemoHero=this.demoHeroId=heroParam;
        else this.selectedHeroId=heroParam;
        void this.arena3d.refreshDioramaHero(heroParam);
      }
      if (autoMode === "solo" && params.get("autoReady") === "1") {
        this.autoReadyPending = true;
      }
      try {
        if (debug.demoVfx&&!this.flat) await preloadShowcase(this.pendingDemoHero??this.selectedHeroId);
        await GameClient.createMatch(autoMode, ProfileStore.get().playerName, debug);
      } catch (err) {
        this.autoReadyPending = false;
        this.statusBanner = err instanceof Error ? err.message : '无法启动游戏';
        this.renderUi();
      }
    }
  }

  unmount(): void {
    this.active = false;
    for (const u of this.unsubs) u();
    this.unsubs = [];
    this.uiRoot.innerHTML = "";
  }

  private renderUi(): void {
    if (!this.active) return;
    const room = GameClient.room;
    const profile = ProfileStore.get();
    const isLobby = Boolean(room);

    if (this.flat) {
      const banner = this.statusBanner
        ? `<div style="color:#ee7b61;font-size:12px;text-align:center;margin-bottom:12px;letter-spacing:1px;">${this.escape(this.statusBanner)}</div>`
        : "";

      const dossier = DOSSIERS[this.selectedHeroId] ?? DOSSIERS.hero_warrior;

      this.uiRoot.innerHTML = `
        <div class="interactive retro-container">
          <div class="retro-pager">
            <div class="pager-screen">
              <div class="pager-header">
                <div class="pager-title">ECHOES OF THE DEEP</div>
                <div class="pager-sub">RETRO ACTION · 100 WAVES</div>
              </div>
              
              ${banner}

              ${isLobby ? this.renderLobbyBody() : `
                <div class="pager-menu">
                  <div style="display:flex;align-items:center;justify-content:space-between;background:#101720;border:1px solid #3c4a5c;padding:6px 12px;border-radius:3px;">
                    <span style="font-size:12px;color:#798d9f;font-weight:700;">CLASS:</span>
                    <div style="display:flex;align-items:center;gap:8px;">
                      <button id="btn-prev-class" class="pager-btn pager-btn-sm" style="padding:2px 8px;">&lt;</button>
                      <span style="font-size:13px;font-weight:900;color:#f5c368;min-width:85px;text-align:center;">${(HERO_CLASSES.find(c => c.id === this.selectedHeroId) ?? HERO_CLASSES[0]).label}</span>
                      <button id="btn-next-class" class="pager-btn pager-btn-sm" style="padding:2px 8px;">&gt;</button>
                    </div>
                  </div>
                  <button id="btn-create-solo" class="pager-btn pager-btn-gold">START GAME</button>
                  <button id="btn-toggle-duo" class="pager-btn">2 PLAYER</button>
                  
                  <div id="duo-subpanel" class="pager-subpanel" style="display: ${this.showDuoPanel ? 'flex' : 'none'};">
                    <button id="btn-create-duo" class="pager-btn pager-btn-sm">CREATE ROOM</button>
                    <button id="btn-create-pvp" class="pager-btn pager-btn-sm" style="border-color:#eab308;color:#facc15;">1V1 PVP DUEL</button>
                    <div class="pager-join-row">
                      <input id="input-room-code" maxlength="6" placeholder="CODE" autocomplete="off" spellcheck="false" />
                      <button id="btn-join-code" class="pager-btn pager-btn-sm">JOIN</button>
                    </div>
                  </div>
                </div>

                <div class="pager-footer">
                  <button id="btn-fullscreen" class="pager-link">FULLSCREEN</button>
                  <button id="btn-mute" class="pager-link">${profile.muted ? "SOUND: OFF" : "SOUND: ON"}</button>
                  <button id="btn-codex" class="pager-link">BESTIARY</button>
                  <button id="btn-credits" class="pager-link">CREDITS</button>
                </div>
              `}
            </div>
          </div>

          <div class="retro-dossier">
            <div class="dossier-screen">
              <div style="display:flex;align-items:center;gap:12px;background:#0d141c;border:2px solid ${dossier.color};padding:8px 12px;border-radius:4px;margin-bottom:12px;">
                <div style="width:48px;height:48px;background:#18222d;border:1px solid #3c4c5e;display:flex;align-items:center;justify-content:center;position:relative;flex-shrink:0;">
                  <img src="/assets/sprites/0x72_dungeontileset-ii/frames/${this.heroFrameForClass(this.selectedHeroId)}_idle_anim_f0.png" width="34" height="34" style="image-rendering:pixelated;" />
                  <img src="/assets/sprites/0x72_dungeontileset-ii/frames/${this.heroWeaponForClass(this.selectedHeroId)}.png" width="20" height="20" style="position:absolute;bottom:2px;right:2px;image-rendering:pixelated;" />
                </div>
                <div style="flex:1;">
                  <div style="font-size:16px;font-weight:900;color:${dossier.color};letter-spacing:2px;">${dossier.name}</div>
                  <div style="font-size:11px;color:#8fa2b4;font-weight:800;letter-spacing:1px;">${dossier.role}</div>
                </div>
              </div>

              <div style="margin-bottom:12px;">
                <div style="font-size:11px;font-weight:800;color:#dfaa53;margin-bottom:6px;letter-spacing:1px;">SKILLS</div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                  ${dossier.skills.map(s => `
                    <div style="display:flex;justify-content:space-between;align-items:center;background:#10161f;border:1px solid #222d3b;padding:6px 10px;font-size:12px;font-weight:800;">
                      <span style="color:${dossier.color};">${s.key}</span>
                      <span style="color:#d1e0ed;">${s.name}</span>
                    </div>
                  `).join('')}
                </div>
              </div>

              <div>
                <div style="font-size:11px;font-weight:800;color:#dfaa53;margin-bottom:4px;letter-spacing:1px;">PROMOTION</div>
                <div style="font-size:12px;color:#f5c368;font-weight:800;background:#10161f;border:1px solid #222d3b;padding:6px 10px;">${dossier.promo}</div>
              </div>
            </div>
          </div>

          ${this.showCodex ? this.renderCodexModal() : ""}
        </div>
      `;
      this.bindEvents();
      return;
    }

    const header = `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 20px;border-bottom:2px solid #4d5d6d;background:rgba(14,18,24,0.88);">
        <div style="display:flex;align-items:center;gap:12px;">
          ${renderPixelPortraitBox(this.selectedHeroId, 44)}
          <div>
            <div style="font-family:${TYPOGRAPHY.fontDisplay};font-size:26px;letter-spacing:2px;color:${PALETTE.emberHighlight};text-shadow:2px 2px 0 #090c11;">沉渊回响</div>
            <div style="font-size:11px;color:${PALETTE.slateLight};letter-spacing:1px;">ECHOES OF THE DEEP　 /　 THE OSSUARY</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="px-tag" style="color:${this.serverOnline ? PALETTE.mossLight : PALETTE.rustRed};border-color:${this.serverOnline ? PALETTE.mossMid : PALETTE.rustRed};">
            ${this.serverOnline ? "● 在线联机就绪" : "○ 服务端离线"}
          </span>
          <span class="px-tag" style="color:${PALETTE.bonePale};">最高第 ${profile.bestWave} 波</span>
          <button id="btn-codex" class="px-btn" style="display:flex;align-items:center;gap:6px;padding:6px 12px;font-size:12px;">
            <img src="/assets/art/icons/icon_exp.png" width="16" height="16" style="image-rendering:pixelated;" />
            图鉴卷宗
          </button>
          <button id="btn-credits" class="px-btn" style="padding:6px 12px;font-size:12px;">
            致谢与署名
          </button>
          <button id="btn-mute" class="px-btn" style="padding:6px 12px;font-size:12px;">
            ${profile.muted ? "音效：关" : "音效：开"}
          </button>
        </div>
      </div>
    `;

    const banner = this.statusBanner
      ? `<div class="px-panel" style="margin:10px 24px 0;padding:8px 14px;border-color:${PALETTE.rustRed};background:rgba(120,42,32,0.88);color:${PALETTE.bonePale};font-size:13px;">${this.escape(this.statusBanner)}</div>`
      : "";

    const body = isLobby ? this.renderLobbyBody() : this.renderHomeBody(profile);
    const codexModal = this.showCodex ? this.renderCodexModal() : "";

    this.uiRoot.innerHTML = `
      <div class="interactive" style="position:relative;width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(90deg,rgba(12,16,22,0.72) 0%,rgba(12,16,22,0.18) 50%,rgba(12,16,22,0.78) 100%);">
        ${header}
        ${banner}
        <div style="flex:1;padding:18px 24px;display:flex;align-items:stretch;gap:18px;overflow:hidden;">
          ${body}
        </div>
        ${codexModal}
      </div>
    `;

    this.bindEvents();
  }

  private renderHomeBody(profile: ReturnType<typeof ProfileStore.get>): string {
    if(this.flat)return this.renderActOne(profile.playerName);
    const order=['hero_warrior','hero_assassin','hero_ranger','hero_mage'];
    const heroes = [...CatalogCache.heroesBase.values()].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
    const selectedCfg = CatalogCache.heroesBase.get(this.selectedHeroId);
    const ultId = selectedCfg?.activeSkills.find((s) => s.includes("ult")) ?? selectedCfg?.activeSkills[2] ?? "";

    return `
      <!-- Left: Crisp Pixel Entry Panel -->
      <div class="px-panel" style="width:min(28%,320px);min-width:244px;padding:18px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div style="font-family:${TYPOGRAPHY.fontDisplay};font-size:20px;color:${PALETTE.bonePale};margin-bottom:4px;">王庭敕令</div>
          <div style="font-size:14px;color:#bdcddd;margin-bottom:14px;line-height:1.65;">
            黄铜冠冕已从地底升起。独自走过墓门，或召一位同袍，在王庭最后的火光下迎战。
          </div>

          <label style="display:block;font-size:11px;color:${PALETTE.slateLight};margin-bottom:4px;">旅人代号</label>
          <input id="input-player-name" class="px-slot" value="${this.escape(profile.playerName)}" maxlength="12" style="width:100%;padding:8px 10px;color:${PALETTE.bonePale};font-size:14px;margin-bottom:14px;outline:none;" />

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px;">
            <button id="btn-create-solo" class="px-btn px-btn-gold" style="padding:10px;font-size:13px;display:flex;flex-direction:column;align-items:center;gap:2px;">
              <span>单人冒险</span>
              <span style="font-size:9.5px;font-weight:500;opacity:0.85;">Solo 1P</span>
            </button>
            <button id="btn-create-duo" class="px-btn px-btn-cyan" style="padding:10px;font-size:13px;display:flex;flex-direction:column;align-items:center;gap:2px;">
              <span>双人合作</span>
              <span style="font-size:9.5px;font-weight:500;opacity:0.85;">Duo 2P (双倍怪潮)</span>
            </button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
            <button id="btn-create-trio" class="px-btn" style="padding:10px;font-size:13px;border-color:#ef4444;background:#180606;color:#f87171;font-weight:800;display:flex;flex-direction:column;align-items:center;gap:2px;">
              <span>三人绝境生存</span>
              <span style="font-size:9.5px;font-weight:500;opacity:0.85;">Trio 3P (三倍高难)</span>
            </button>
            <button id="btn-create-pvp-main" class="px-btn" style="padding:10px;font-size:13px;border-color:#eab308;background:#181204;color:#facc15;font-weight:800;display:flex;flex-direction:column;align-items:center;gap:2px;">
              <span>双人PVP决斗</span>
              <span style="font-size:9.5px;font-weight:500;opacity:0.85;">1V1 BO3 血斗场</span>
            </button>
          </div>

          <label for="select-demo-hero" style="display:block;font-size:12px;color:#c2d3e4;margin:0 0 4px;">王庭试招 · 选择职业或进阶</label>
          <select id="select-demo-hero" class="px-slot" style="color:#e8d8b5;background:#171d27;padding:5px 8px;width:100%;font-size:13px;margin-bottom:6px;">
          ${[...heroes,...CatalogCache.heroesAdv.values()].map(h=>`<option value="${h.id}" ${h.id===(this.demoHeroId??this.selectedHeroId)?'selected':''}>${h.name_zh} · ${CatalogCache.skillName(h.activeSkills[2])}</option>`).join('')}
          </select>
          <button id="btn-demo-vfx" class="px-btn px-ult-glow" style="width:100%;margin-bottom:14px;padding:10px 12px;font-size:12px;color:${PALETTE.emberHighlight};font-weight:800;display:flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(180deg,#2a352e 0%,#18211c 100%);">
            <img src="/assets/art/icons/icon_thunder.png" width="18" height="18" style="image-rendering:pixelated;" />
            <span>试玩 · 万骨王庭　R 施放职业绝技</span>
          </button>

          <div style="border-top:2px solid #3c4a56;padding-top:12px;">
            <div style="font-size:11px;color:${PALETTE.slateLight};margin-bottom:6px;">输入 6 位房间码加入双人合作</div>
            <div style="display:flex;gap:8px;">
              <input id="input-room-code" class="px-slot" placeholder="例如 ABCDEF" maxlength="6" style="flex:1;padding:8px 10px;color:${PALETTE.bonePale};text-transform:uppercase;letter-spacing:2px;font-size:13px;outline:none;" />
              <button id="btn-join-code" class="px-btn" style="padding:8px 14px;font-size:13px;">加入</button>
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:10px;border-top:2px solid #2b3540;font-size:11px;color:${PALETTE.slateLight};">
          <span>WASD 移动 · 左键普攻 · Q / E / R 技能</span>
          <span style="color:${PALETTE.emberHighlight};">累计 ${profile.totalRuns} 局</span>
        </div>
      </div>

      <!-- Center spacer showing live rotating 3D voxel hero -->
      <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;pointer-events:none;padding-bottom:18px;">
        <div class="px-panel" style="padding:8px 16px;text-align:center;">
          <div style="font-size:14px;font-weight:800;color:${PALETTE.emberHighlight};">${selectedCfg?.name_zh ?? "剑卫"}　/　${selectedCfg?.name_en ?? 'Bladewarden'}</div>
          ${ultId ? `<div style="font-size:11px;color:${PALETTE.echoCyan};margin-top:2px;">专属大招：${CatalogCache.skillName(ultId)}</div>` : ""}
        </div>
      </div>

      <!-- Right: 100% Pixel Hero Roster -->
      <div class="px-panel" style="width:min(27%,320px);min-width:220px;padding:14px;display:flex;flex-direction:column;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-size:15px;font-weight:800;color:${PALETTE.bonePale};">选择初始职业</span>
          <span style="font-size:11px;color:${PALETTE.echoCyan};">四大传承 · 七种进阶</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;flex:1;overflow-y:auto;">
          ${heroes
            .map((h) => {
              const selected = h.id === this.selectedHeroId;
              const ult = h.activeSkills.find((s) => s.includes("ult")) ?? "";
              return `
                <button data-pick-hero="${h.id}" class="px-btn" style="text-align:left;padding:10px;display:flex;gap:12px;align-items:center;border-color:${selected ? PALETTE.emberHighlight : "#4d5d6d"};background:${selected ? "linear-gradient(180deg,#2e3947 0%,#1c232d 100%)" : "linear-gradient(180deg,#1e2530 0%,#141922 100%)"};">
                  ${renderPixelPortraitBox(h.id, 51, selected ? PALETTE.emberHighlight : "#596b7c")}
                  <div style="flex:1;min-width:0;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                      <span style="font-size:15px;font-weight:800;color:${selected ? PALETTE.emberHighlight : PALETTE.bonePale};">${h.name_zh}</span>
                      <span style="font-size:10px;color:${PALETTE.slateLight};">${h.name_en}</span>
                    </div>
                    <div style="font-size:11px;color:${PALETTE.ghostPale};margin-bottom:4px;white-space:nowrap;">
                      生命 ${h.base?.maxHp ?? 100} · 攻击 ${h.base?.atk ?? 10} · 移速 ${h.base?.speed ?? 180}
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:4px;">
                      ${h.activeSkills
                        .map((sid) => {
                          const isUlt = sid.includes("ult");
                          return `<span class="px-tag" style="font-size:10px;color:${isUlt ? PALETTE.emberHighlight : PALETTE.echoCyan};border-color:${isUlt ? PALETTE.ember : "#455362"};">${CatalogCache.skillName(sid)}</span>`;
                        })
                        .join("")}
                    </div>
                    ${ult ? `<div style="font-size:12px;color:#c2d3e4;margin-top:4px;">绝技快捷键　R</div>` : ""}
                  </div>
                </button>`;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  private renderActOne(name:string):string {
    const is3d=new URLSearchParams(location.search).get('render')==='3d';
    const glyph=(icon:string)=>`<img src="/ui/glyphs/${icon}.svg" width="19" height="19" alt="" style="vertical-align:middle;margin-right:6px">`;
    return `<section class="act-menu" aria-label="首章试玩">
      <div class="act-page act-entry">
        <p class="act-kicker">试玩 / 01–05</p><h1>万骨王庭</h1>
        <label for="input-player-name">旅人代号</label>
        <input id="input-player-name" maxlength="12" value="${this.escape(name)}">
        <button id="btn-create-solo" class="act-primary">开始五关</button>
        <button id="btn-demo-vfx">${glyph('swords')}直达骨王</button>
        <button id="btn-create-duo">创建双人房间</button>
        <div class="act-join"><input id="input-room-code" maxlength="6" aria-label="房间码" placeholder="房间码"><button id="btn-join-code">加入</button></div>
        <a href="${is3d?'/':'/?render=3d'}">${is3d?'切回 2D':'对比 3D 画面'} ↗</a>
      </div>
      <div class="act-center" aria-hidden="true"><span>战士</span><small>左键挥砍 · E 迎击 · R 七曜</small></div>
      <div class="act-page act-route">
        <p class="act-kicker">行军路线</p>
        <ol>${ACT_ONE.map(a=>`<li><span>0${a.wave}</span><div><strong>${a.title}</strong><small>${a.subtitle}</small></div></li>`).join('')}</ol>
      </div></section>`;
  }

  private heroFrameForClass(id: string): string {
    const map: Record<string, string> = {
      hero_warrior: 'knight_m',
      hero_mage: 'wizzard_m',
      hero_assassin: 'lizard_m',
      hero_ranger: 'elf_f',
    };
    return map[id] ?? 'knight_m';
  }

  private heroWeaponForClass(id: string): string {
    const map: Record<string, string> = {
      hero_warrior: 'weapon_knight_sword',
      hero_mage: 'weapon_red_magic_staff',
      hero_assassin: 'weapon_knife',
      hero_ranger: 'weapon_bow',
    };
    return map[id] ?? 'weapon_knight_sword';
  }

  private renderLobbyBody(): string {
    const room = GameClient.room!;
    const players = [...room.state.players.values()];
    const me = room.state.players.get(room.sessionId);
    const roomCode = GameClient.joinedInfo?.roomCode ?? "------";

    if (this.flat) {
      return `
        <div class="pager-header" style="margin-bottom:14px;padding-bottom:10px;">
          <div class="pager-title" style="font-size:18px;">CO-OP LOBBY</div>
          <div class="pager-sub">ROOM CODE: <strong style="color:#f5c368;font-size:15px;letter-spacing:4px;">${this.escape(roomCode)}</strong></div>
        </div>

        <div style="margin-bottom:16px;">
          ${players.map((p, idx) => `
            <div class="pager-slot ${p.ready ? 'ready' : ''}">
              <span>P${idx + 1}: KNIGHT</span>
              <span>${p.ready ? 'READY' : 'WAITING'}</span>
            </div>
          `).join('')}
          ${players.length < 2 ? `<div class="pager-slot" style="border-style:dashed;color:#6b7c8e;">WAITING FOR PLAYER 2...</div>` : ''}
        </div>

        <div style="display:flex;gap:8px;">
          <button id="btn-ready" class="pager-btn pager-btn-gold" style="flex:1;">${me?.ready ? "CANCEL" : "READY"}</button>
          <button id="btn-leave-lobby" class="pager-btn" style="flex:1;">LEAVE</button>
        </div>
      `;
    }

    const heroes = [...CatalogCache.heroesBase.values()].filter(h=>!this.flat||h.id==='hero_warrior');
    const maxSeats = room.state.mode === "duo" ? 2 : 1;

    return `
      <div class="px-panel" style="width:420px;padding:18px;display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <div>
              <div style="font-size:19px;font-weight:800;color:${PALETTE.bonePale};">${room.state.mode === "duo" ? "双人合作 · 组队大厅" : "单人无尽 · 备战室"}</div>
              <div style="font-size:12px;color:${PALETTE.slateLight};margin-top:2px;">房间码：<strong style="color:${PALETTE.emberHighlight};letter-spacing:3px;font-size:15px;">${this.escape(GameClient.joinedInfo?.roomCode ?? "------")}</strong></div>
            </div>
            <button id="btn-leave-lobby" class="px-btn px-btn-red" style="padding:6px 12px;font-size:12px;">离开</button>
          </div>

          <div style="font-size:12px;color:${PALETTE.slateLight};margin-bottom:8px;">备战席位（${players.length} / ${maxSeats}）</div>
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
            ${players
              .map(
                (p) => `
              <div class="px-slot" style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-color:${p.ready ? PALETTE.mossLight : "#4d5d6d"};">
                <div style="display:flex;align-items:center;gap:10px;">
                  ${renderPixelPortraitBox(p.heroClass, 40)}
                  <div>
                    <div style="font-size:14px;font-weight:700;color:${PALETTE.bonePale};">${this.escape(p.name)}${p.sessionId === room.sessionId ? "（你）" : ""}</div>
                    <div style="font-size:11px;color:${PALETTE.echoCyan};">${CatalogCache.heroName(p.heroClass)}</div>
                  </div>
                </div>
                <span class="px-tag" style="color:${p.ready ? PALETTE.mossLight : PALETTE.emberHighlight};border-color:${p.ready ? PALETTE.mossMid : PALETTE.ember};">
                  ${p.ready ? "✓ 已就绪" : "等待准备"}
                </span>
              </div>`,
              )
              .join("")}
            ${
              players.length < maxSeats
                ? `<div class="px-slot" style="padding:12px;border-style:dashed;color:${PALETTE.slateLight};text-align:center;font-size:12px;">等待队友输入房间码 ${this.escape(GameClient.joinedInfo?.roomCode ?? "")} 加入……</div>`
                : ""
            }
          </div>
        </div>

        <button id="btn-ready" class="px-btn ${me?.ready ? "" : "px-btn-gold"}" style="width:100%;padding:14px;font-size:16px;font-weight:800;">
          ${me?.ready ? "已就绪（点击取消）" : "准备就绪 · 进入 3D 战场"}
        </button>
      </div>

      <div class="px-panel" style="flex:1;padding:18px;display:flex;flex-direction:column;">
        <div style="font-size:15px;font-weight:800;color:${PALETTE.bonePale};margin-bottom:12px;">切换出战英雄</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;flex:1;">
          ${heroes
            .map((h) => {
              const active = me?.heroClass === h.id || (!me?.heroClass && this.selectedHeroId === h.id);
              return `
                <button data-lobby-hero="${h.id}" class="px-btn" style="padding:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;border-color:${active ? PALETTE.emberHighlight : "#4d5d6d"};background:${active ? "#252f3d" : "#151a22"};">
                  ${renderPixelPortraitBox(h.id, 96, active ? PALETTE.emberHighlight : "#596b7c")}
                  <div style="font-size:16px;font-weight:800;color:${active ? PALETTE.emberHighlight : PALETTE.bonePale};">${h.name_zh}</div>
                  <div style="font-size:11px;color:${PALETTE.slateLight};">HP ${h.base?.maxHp ?? 100} · ATK ${h.base?.atk ?? 10}</div>
                </button>`;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  private renderCodexModal(): string {
    if (this.codexTab === "credits") {
      return `
      <div style="position:absolute;inset:0;background:rgba(8,10,14,0.88);display:flex;align-items:center;justify-content:center;z-index:40;padding:26px;">
        <div class="px-panel" style="width:100%;max-width:1040px;height:100%;max-height:610px;display:flex;flex-direction:column;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:2px solid #4d5d6d;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${iconPathForId("exp")}" width="24" height="24" style="image-rendering:pixelated;" />
              <span style="font-family:${TYPOGRAPHY.fontDisplay};font-size:21px;color:${PALETTE.emberHighlight};">${this.flat ? 'OPEN-SOURCE CREDITS & LICENSES' : '开源素材授权与致谢名单'}</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button data-codex-tab="heroes" class="px-btn" style="padding:6px 14px;font-size:12px;">${this.flat?'HEROES':'英雄'}</button>
              <button data-codex-tab="enemies" class="px-btn" style="padding:6px 14px;font-size:12px;">${this.flat?'MONSTERS':'怪物'}</button>
              <button data-codex-tab="bosses" class="px-btn" style="padding:6px 14px;font-size:12px;">${this.flat?'BOSSES':'首领'}</button>
              <button data-codex-tab="credits" class="px-btn px-btn-gold" style="padding:6px 14px;font-size:12px;">${this.flat?'CREDITS':'致谢'}</button>
              <button id="btn-codex-close" class="px-btn px-btn-red" style="padding:6px 14px;font-size:12px;">${this.flat?'CLOSE':'关闭'}</button>
            </div>
          </div>
          <div style="flex:1;overflow-y:auto;padding:18px;color:#d1e0ed;font-size:12px;line-height:1.6;">
            <div style="margin-bottom:14px;">
              <div style="font-size:14px;font-weight:900;color:#f5c368;margin-bottom:4px;">CC BY 4.0 ATTRIBUTIONS (MANDATORY CREDITS)</div>
              <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;">
                <li><strong>vinish.dev</strong> — 33 3D Character, Monster, Equipment & Loot Models (<a href="https://vinish.dev/free-3d-models/" target="_blank" style="color:#68b5f5;">vinish.dev</a>), CC BY 4.0</li>
                <li><strong>Raphael Hatencia / RagnaPixel Studio</strong> — Particle FX 1.2 Free Spritesheets (<a href="https://ragnapixel.itch.io/" target="_blank" style="color:#68b5f5;">ragnapixel.itch.io</a>), CC BY 4.0</li>
                <li><strong>tomkranis, Asobo Studio, scurest</strong> — Fox Rigging, Animation & glTF conversion, CC BY 4.0</li>
              </ul>
            </div>
            <div style="margin-bottom:14px;">
              <div style="font-size:14px;font-weight:900;color:#f5c368;margin-bottom:4px;">CC0 1.0 UNIVERSAL (PUBLIC DOMAIN DEDICATION)</div>
              <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;">
                <li><strong>0x72 (Robert)</strong> — DungeonTileset II v1.7 tiles, weapons and sprite frames (CC0)</li>
                <li><strong>Kenney (kenney.nl)</strong> — Tiny Dungeon, UI Pack 2.0, Particle Pack (CC0)</li>
                <li><strong>Kay Lousberg (kaylousberg.com)</strong> — Adventurers, Skeletons & Halloween Bits 3D Packs (CC0)</li>
                <li><strong>Poly Haven (polyhaven.com)</strong> — PBR Stone & Terrain scans, models, textures & pure sky HDR (CC0)</li>
              </ul>
            </div>
            <div style="margin-bottom:14px;">
              <div style="font-size:14px;font-weight:900;color:#f5c368;margin-bottom:4px;">PERMISSIVE & FONT LICENSES</div>
              <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;">
                <li><strong>Lucide Contributors</strong> — Lucide Icons (ISC License)</li>
                <li><strong>Google Fonts / Adobe</strong> — Noto Sans SC & Noto Serif SC (SIL Open Font License 1.1)</li>
              </ul>
            </div>
            <div>
              <div style="font-size:14px;font-weight:900;color:#f5c368;margin-bottom:4px;">ORIGINAL PROCEDURAL ASSETS</div>
              <p style="margin:0;color:#9eb0c1;">All chiptune background music tracks, stage soundtracks and sound effects are 100% algorithmically synthesized in code with zero third-party sample reuse.</p>
            </div>
          </div>
        </div>
      </div>
      `;
    }

    const encounterIds=new Set(ACT_ONE.flatMap(stage=>[...stage.enemies,stage.boss]));
    const EXCLUDED_HEROES = new Set(['hero_taoist', 'hero_reaver', 'adv_jade_oracle', 'adv_ember_marshal']);
    const items =
      this.codexTab === "heroes"
        ? [...CatalogCache.heroesBase.values(), ...CatalogCache.heroesAdv.values()]
            .filter((h) => (!this.flat || h.id === 'hero_warrior') && !EXCLUDED_HEROES.has(h.id))
            .map((h) => ({
            id: h.id,
            title: h.name_zh,
            sub: h.alignment ? `二转 · ${h.alignment}` : `基础职业 · HP ${h.base?.maxHp ?? 100} · ATK ${h.base?.atk ?? 10}`,
            extra: h.activeSkills.map((s) => CatalogCache.skillName(s)).join(" / "),
          }))
        : this.codexTab === "bosses"
          ? [...CatalogCache.bosses.values()].map((b) => ({
              id: b.id,
              title: (this.flat ? b.name_en : b.name_zh) || b.name_zh,
              sub: `BOSS · HP ${b.stats?.baseHp ?? 1200} · ATK ${b.stats?.atk ?? 20}`,
              extra: (b.skills ?? []).map((s) => CatalogCache.skillName(s)).join(" / "),
            }))
          : [...CatalogCache.monsters.values()].map((m) => ({
              id: m.id,
              title: (this.flat ? m.name_en : m.name_zh) || m.name_zh,
              sub: `MONSTER · HP ${m.stats?.baseHp ?? 40} · ATK ${m.stats?.atk ?? 8}`,
              extra: (m.skills ?? []).map((s) => CatalogCache.skillName(s)).join(" / "),
            }));

    return `
      <div style="position:absolute;inset:0;background:rgba(8,10,14,0.88);display:flex;align-items:center;justify-content:center;z-index:40;padding:26px;">
        <div class="px-panel" style="width:100%;max-width:1040px;height:100%;max-height:610px;display:flex;flex-direction:column;">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:2px solid #4d5d6d;">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${iconPathForId("exp")}" width="24" height="24" style="image-rendering:pixelated;" />
              <span style="font-family:${TYPOGRAPHY.fontDisplay};font-size:21px;color:${PALETTE.emberHighlight};">深渊图鉴卷宗 · 像素档案</span>
            </div>
            <div style="display:flex;gap:8px;">
              <button data-codex-tab="heroes" class="px-btn ${this.codexTab === "heroes" ? "px-btn-gold" : ""}" style="padding:6px 14px;font-size:12px;">${this.flat?'战士':'英雄与二转'}</button>
              <button data-codex-tab="enemies" class="px-btn ${this.codexTab === "enemies" ? "px-btn-gold" : ""}" style="padding:6px 14px;font-size:12px;">${this.flat?'MONSTERS (18)':'深渊怪物'}</button>
              <button data-codex-tab="bosses" class="px-btn ${this.codexTab === "bosses" ? "px-btn-gold" : ""}" style="padding:6px 14px;font-size:12px;">${this.flat?'BOSSES (6)':'守关 Boss'}</button>
              <button data-codex-tab="credits" class="px-btn ${this.codexTab === "credits" ? "px-btn-gold" : ""}" style="padding:6px 14px;font-size:12px;">${this.flat?'CREDITS':'致谢'}</button>
              <button id="btn-codex-close" class="px-btn px-btn-red" style="padding:6px 14px;font-size:12px;">${this.flat?'CLOSE':'关闭'}</button>
            </div>
          </div>
          <div style="flex:1;overflow-y:auto;padding:16px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;align-content:start;">
            ${items
              .map(
                (it) => `
              <div class="px-slot" style="display:flex;gap:12px;padding:10px;align-items:center;">
                ${renderPixelPortraitBox(it.id, 62)}
                <div style="min-width:0;flex:1;">
                  <div style="font-size:14px;font-weight:800;color:${PALETTE.bonePale};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escape(it.title)}</div>
                  <div style="font-size:11px;color:${PALETTE.echoCyan};margin-top:2px;">${this.escape(it.sub)}</div>
                  <div style="font-size:10px;color:${PALETTE.slateLight};margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${this.escape(it.extra)}</div>
                </div>
              </div>`,
              )
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    const syncProfile = (): string => {
      const nameEl = document.getElementById("input-player-name") as HTMLInputElement | null;
      const val = (nameEl?.value ?? "").trim() || "KNIGHT";
      ProfileStore.save({ playerName: val });
      return val;
    };

    document.getElementById("btn-fullscreen")?.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => undefined);
      } else {
        document.exitFullscreen().catch(() => undefined);
      }
    });

    document.getElementById("btn-toggle-duo")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      this.showDuoPanel = !this.showDuoPanel;
      this.renderUi();
    });

    document.getElementById("btn-prev-class")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      const idx = HERO_CLASSES.findIndex(c => c.id === this.selectedHeroId);
      const next = (idx - 1 + HERO_CLASSES.length) % HERO_CLASSES.length;
      this.selectedHeroId = HERO_CLASSES[next].id;
      this.renderUi();
    });

    document.getElementById("btn-next-class")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      const idx = HERO_CLASSES.findIndex(c => c.id === this.selectedHeroId);
      const next = (idx + 1) % HERO_CLASSES.length;
      this.selectedHeroId = HERO_CLASSES[next].id;
      this.renderUi();
    });

    document.getElementById("btn-mute")?.addEventListener("click", () => {
      AudioManager.toggleMute();
      this.renderUi();
    });
    document.getElementById("btn-codex")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      this.codexTab = "heroes";
      this.showCodex = true;
      this.renderUi();
    });
    document.getElementById("btn-credits")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      this.codexTab = "credits";
      this.showCodex = true;
      this.renderUi();
    });
    document.getElementById("btn-codex-close")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_back");
      this.showCodex = false;
      this.renderUi();
    });
    document.querySelectorAll("[data-codex-tab]").forEach((el) => {
      el.addEventListener("click", () => {
        AudioManager.playSfx("sfx_ui_click");
        this.codexTab = (el.getAttribute("data-codex-tab") as "heroes" | "enemies" | "bosses") ?? "heroes";
        this.renderUi();
      });
    });

    document.querySelectorAll("[data-pick-hero]").forEach((el) => {
      el.addEventListener("click", () => {
        AudioManager.playSfx("sfx_ui_click");
        this.selectedHeroId = el.getAttribute("data-pick-hero") ?? "hero_warrior";
        this.demoHeroId=undefined;
        void this.arena3d.refreshDioramaHero(this.selectedHeroId);
        this.renderUi();
      });
    });

    document.getElementById("btn-create-solo")?.addEventListener("click", async () => {
      AudioManager.playSfx("sfx_ui_click");
      const name = syncProfile();
      try {
        this.statusBanner = "";
        if(this.flat)this.autoReadyPending=true;
        await GameClient.createMatch('solo',name,this.flat?{firstActOnly:true}:undefined);
      } catch (err) {
        this.autoReadyPending=false;
        this.statusBanner = err instanceof Error ? err.message : "创建房间失败";
        this.renderUi();
      }
    });

    document.getElementById("btn-create-duo")?.addEventListener("click", async () => {
      AudioManager.playSfx("sfx_ui_click");
      const name = syncProfile();
      try {
        this.statusBanner = "";
        await GameClient.createMatch('duo',name,this.flat?{firstActOnly:true}:undefined);
      } catch (err) {
        this.statusBanner = err instanceof Error ? err.message : "创建双人房间失败";
        this.renderUi();
      }
    });

    document.getElementById("btn-create-trio")?.addEventListener("click", async () => {
      AudioManager.playSfx("sfx_ui_click");
      const name = syncProfile();
      try {
        this.statusBanner = "";
        await GameClient.createMatch('trio', name, this.flat ? { firstActOnly: true } : undefined);
      } catch (err) {
        this.statusBanner = err instanceof Error ? err.message : "创建三人绝境房间失败";
        this.renderUi();
      }
    });

    const onPvPClick = async () => {
      AudioManager.playSfx("sfx_ui_click");
      const name = syncProfile();
      try {
        this.statusBanner = "";
        await GameClient.createMatch('pvp',name,this.flat?{firstActOnly:true}:undefined);
      } catch (err) {
        this.statusBanner = err instanceof Error ? err.message : "创建PVP决斗房间失败";
        this.renderUi();
      }
    };
    document.getElementById("btn-create-pvp")?.addEventListener("click", onPvPClick);
    document.getElementById("btn-create-pvp-main")?.addEventListener("click", onPvPClick);

    document.getElementById('select-demo-hero')?.addEventListener('change',e=>{
      this.demoHeroId=(e.target as HTMLSelectElement).value;
      void this.arena3d.refreshDioramaHero(this.demoHeroId);
    });
    document.getElementById("btn-demo-vfx")?.addEventListener("click", async () => {
      AudioManager.playSfx("sfx_ui_click");
      const name = syncProfile();
      try {
        this.statusBanner = "";
        this.autoReadyPending = true;
        this.pendingDemoHero=this.flat?'hero_warrior':this.demoHeroId??this.selectedHeroId;
        this.statusBanner='正在装载墓庭…';this.renderUi();
        if(!this.flat)await preloadShowcase(this.pendingDemoHero);
        this.statusBanner='';
        await GameClient.createMatch('solo',name,{demoVfx:true,startWave:5,bonusGold:800,bonusLevel:5,firstActOnly:this.flat});
      } catch (err) {
        this.autoReadyPending = false;
        this.pendingDemoHero=undefined;
        this.statusBanner = err instanceof Error ? err.message : "启动演示失败";
        this.renderUi();
      }
    });

    document.getElementById("btn-join-code")?.addEventListener("click", async () => {
      AudioManager.playSfx("sfx_ui_click");
      const name = syncProfile();
      const input = document.getElementById("input-room-code") as HTMLInputElement | null;
      const code = (input?.value ?? "").trim().toUpperCase();
      if (code.length !== 6) {
        this.statusBanner = "请输入 6 位大写房间码";
        this.renderUi();
        return;
      }
      try {
        this.statusBanner = "";
        await GameClient.joinByCode(code, name);
      } catch (err) {
        this.statusBanner = err instanceof Error ? err.message : "加入失败";
        this.renderUi();
      }
    });

    document.querySelectorAll("[data-lobby-hero]").forEach((el) => {
      el.addEventListener("click", () => {
        AudioManager.playSfx("sfx_ui_click");
        const id = el.getAttribute("data-lobby-hero") ?? "hero_warrior";
        this.selectedHeroId = id;
        GameClient.selectHero(id);
      });
    });

    document.getElementById("btn-ready")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_click");
      GameClient.toggleReady();
    });

    document.getElementById("btn-leave-lobby")?.addEventListener("click", () => {
      AudioManager.playSfx("sfx_ui_back");
      GameClient.leaveRoom();
      this.renderUi();
    });
  }

  private escape(raw: string): string {
    return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
}
