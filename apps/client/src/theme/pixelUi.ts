/**
 * Unified 100% Pixel-Art UI theme, sprite portrait mapping (zero AI-painted art),
 * and pixel bevel frame utilities matching the 0x72 DungeonTileset II + Soul Knight vibe.
 */

const FRAME_DIR = "/assets/sprites/0x72_dungeontileset-ii/frames";

export interface PixelPortraitMeta {
  idleFrame: string;
  runFrame: string;
  tintHex: string;
  weaponFrame?: string;
  scale?: number;
}

const PORTRAIT_MAP: Record<string, PixelPortraitMeta> = {
  hero_taoist:{idleFrame:`${FRAME_DIR}/doc_idle_anim_f0.png`,runFrame:`${FRAME_DIR}/doc_run_anim_f0.png`,tintHex:'#79dfb2',weaponFrame:`${FRAME_DIR}/weapon_green_magic_staff.png`},
  hero_assassin:{idleFrame:`${FRAME_DIR}/elf_m_idle_anim_f0.png`,runFrame:`${FRAME_DIR}/elf_m_run_anim_f0.png`,tintHex:'#d6aaff',weaponFrame:`${FRAME_DIR}/weapon_knife.png`},
  hero_reaver:{idleFrame:`${FRAME_DIR}/masked_orc_idle_anim_f0.png`,runFrame:`${FRAME_DIR}/masked_orc_run_anim_f0.png`,tintHex:'#ef9468',weaponFrame:`${FRAME_DIR}/weapon_waraxe.png`},
  // Base heroes
  hero_warrior: {
    idleFrame: `${FRAME_DIR}/knight_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/knight_m_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_knight_sword.png`,
    tintHex: "#f6b356",
  },
  hero_ranger: {
    idleFrame: `${FRAME_DIR}/elf_f_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/elf_f_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_bow.png`,
    tintHex: "#6ea77e",
  },
  hero_mage: {
    idleFrame: `${FRAME_DIR}/wizzard_f_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/wizzard_f_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_red_magic_staff.png`,
    tintHex: "#7fb6bf",
  },
  // Advanced heroes
  adv_paladin: {
    idleFrame: `${FRAME_DIR}/angel_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/angel_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_golden_sword.png`,
    tintHex: "#f6e6be",
  },
  adv_berserker: {
    idleFrame: `${FRAME_DIR}/orc_warrior_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/orc_warrior_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_waraxe.png`,
    tintHex: "#e8833a",
  },
  adv_windwalker: {
    idleFrame: `${FRAME_DIR}/elf_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/elf_m_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_bow_2.png`,
    tintHex: "#7fb6bf",
  },
  adv_starfall: {
    idleFrame: `${FRAME_DIR}/elf_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/elf_m_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_bow_2.png`,
    tintHex: "#f6b356",
  },
  adv_lunar_priest: {
    idleFrame: `${FRAME_DIR}/doc_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/doc_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_green_magic_staff.png`,
    tintHex: "#9db4bf",
  },
  adv_abyssal_warlock: {
    idleFrame: `${FRAME_DIR}/wizzard_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/wizzard_m_run_anim_f0.png`,
    weaponFrame: `${FRAME_DIR}/weapon_red_magic_staff.png`,
    tintHex: "#b695d8",
  },
  // Normal enemies
  enemy_skeleton_swordsman: {
    idleFrame: `${FRAME_DIR}/skelet_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/skelet_run_anim_f0.png`,
    tintHex: "#d8d0c0",
  },
  enemy_putrid_archer: {
    idleFrame: `${FRAME_DIR}/elf_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/elf_m_run_anim_f0.png`,
    tintHex: "#9aa87a",
  },
  enemy_bone_shieldguard: {
    idleFrame: `${FRAME_DIR}/knight_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/knight_m_run_anim_f0.png`,
    tintHex: "#aab4bd",
  },
  enemy_charger_brute: {
    idleFrame: `${FRAME_DIR}/ogre_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/ogre_run_anim_f0.png`,
    tintHex: "#c99672",
  },
  enemy_burst_spore_bug: {
    idleFrame: `${FRAME_DIR}/tiny_slug_anim_f0.png`,
    runFrame: `${FRAME_DIR}/tiny_slug_anim_f1.png`,
    tintHex: "#a6be6a",
  },
  enemy_proliferate_slime: {
    idleFrame: `${FRAME_DIR}/muddy_anim_f0.png`,
    runFrame: `${FRAME_DIR}/muddy_anim_f1.png`,
    tintHex: "#89b37e",
  },
  enemy_priest_healer: {
    idleFrame: `${FRAME_DIR}/necromancer_anim_f0.png`,
    runFrame: `${FRAME_DIR}/necromancer_anim_f1.png`,
    tintHex: "#99d1aa",
  },
  enemy_summon_weaver: {
    idleFrame: `${FRAME_DIR}/wizzard_m_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/wizzard_m_run_anim_f0.png`,
    tintHex: "#9d8abf",
  },
  enemy_sniping_wraith: {
    idleFrame: `${FRAME_DIR}/angel_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/angel_run_anim_f0.png`,
    tintHex: "#7fb6bf",
  },
  enemy_berserk_wolf: {
    idleFrame: `${FRAME_DIR}/wogol_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/wogol_run_anim_f0.png`,
    tintHex: "#c27a66",
  },
  enemy_frenzy_stalker: {
    idleFrame: `${FRAME_DIR}/wogol_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/wogol_run_anim_f0.png`,
    tintHex: "#c24433",
  },
  enemy_frenzy_hound: {
    idleFrame: `${FRAME_DIR}/wogol_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/wogol_run_anim_f0.png`,
    tintHex: "#c24433",
  },
  enemy_molten_forgeling: {
    idleFrame: `${FRAME_DIR}/masked_orc_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/masked_orc_run_anim_f0.png`,
    tintHex: "#e8833a",
  },
  enemy_sting_jelly: {
    idleFrame: `${FRAME_DIR}/swampy_anim_f0.png`,
    runFrame: `${FRAME_DIR}/swampy_anim_f1.png`,
    tintHex: "#7fb6bf",
  },
  enemy_briar_maiden: {
    idleFrame: `${FRAME_DIR}/elf_f_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/elf_f_run_anim_f0.png`,
    tintHex: "#7e9a6e",
  },
  enemy_shadow_lurker: {
    idleFrame: `${FRAME_DIR}/imp_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/imp_run_anim_f0.png`,
    tintHex: "#84749c",
  },
  // Bosses
  boss_dark_fairy: {
    idleFrame: `${FRAME_DIR}/chort_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/chort_run_anim_f0.png`,
    tintHex: "#b68cf2",
    scale: 1.3,
  },
  boss_abyssal_colossus: {
    idleFrame: `${FRAME_DIR}/big_demon_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/big_demon_run_anim_f0.png`,
    tintHex: "#e8833a",
    scale: 1.35,
  },
  boss_king_of_bones: {
    idleFrame: `${FRAME_DIR}/big_zombie_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/big_zombie_run_anim_f0.png`,
    tintHex: "#d8c7a8",
    scale: 1.35,
  },
  boss_echo_matriarch: {
    idleFrame: `${FRAME_DIR}/big_demon_idle_anim_f0.png`,
    runFrame: `${FRAME_DIR}/big_demon_run_anim_f0.png`,
    tintHex: "#7fb6bf",
    scale: 1.35,
  },
};

export function pixelPortraitFor(id: string): PixelPortraitMeta {
  return (
    PORTRAIT_MAP[id] ?? {
      idleFrame: `${FRAME_DIR}/skelet_idle_anim_f0.png`,
      runFrame: `${FRAME_DIR}/skelet_run_anim_f0.png`,
      tintHex: "#d8d0c0",
    }
  );
}

export function renderPixelPortraitBox(id: string, sizePx: number, labelColor?: string): string {
  const meta = pixelPortraitFor(id);
  const accent = labelColor ?? meta.tintHex;
  if (/^(hero_|adv_)[a-z_]+$/.test(id)||id==='boss_king_of_bones') return `<div class="px-portrait" style="width:${sizePx}px;height:${sizePx}px;border-color:${accent};background:radial-gradient(at 40% 32%,#41474c,#15181d 65%,#090c10);overflow:hidden;"><img src="/portraits/${id}.webp" width="${sizePx}" height="${sizePx}" style="display:block;object-fit:cover;image-rendering:auto;" /></div>`;
  const spritePx = Math.round(sizePx * 0.72);
  const wpnPx = Math.round(sizePx * 0.36);
  return `
    <div class="px-portrait" style="width:${sizePx}px;height:${sizePx}px;border-color:${accent};background:radial-gradient(circle at 50% 60%, ${accent}33 0%, #141923 76%);">
      <img src="${meta.idleFrame}" width="${spritePx}" height="${spritePx}" style="image-rendering:pixelated;object-fit:contain;filter:drop-shadow(0 2px 0 #090c11);display:block;" />
      ${meta.weaponFrame ? `<img src="${meta.weaponFrame}" width="${wpnPx}" height="${wpnPx}" style="position:absolute;right:2px;bottom:2px;image-rendering:pixelated;object-fit:contain;filter:drop-shadow(1px 1px 0 #090c11);transform:rotate(-20deg);" />` : ""}
    </div>
  `;
}

let stylesInjected = false;

export function ensurePixelUiStyles(): void {
  if (stylesInjected) return;
  stylesInjected = true;
  const style = document.createElement("style");
  style.textContent = `
    .px-panel {
      background: linear-gradient(180deg, rgba(28, 35, 45, 0.94) 0%, rgba(16, 20, 27, 0.96) 100%);
      border: 2px solid #596b7c;
      box-shadow:
        inset 2px 2px 0 rgba(157, 180, 191, 0.22),
        inset -2px -2px 0 rgba(6, 8, 12, 0.85),
        0 0 0 2px #090c11,
        0 6px 0 rgba(5, 7, 10, 0.72);
      border-radius: 0 !important;
      image-rendering: pixelated;
    }
    .px-panel-gold {
      background: linear-gradient(180deg, rgba(44, 34, 24, 0.95) 0%, rgba(20, 17, 16, 0.97) 100%);
      border: 2px solid #e8833a;
      box-shadow:
        inset 2px 2px 0 rgba(246, 179, 86, 0.35),
        inset -2px -2px 0 rgba(10, 8, 7, 0.9),
        0 0 0 2px #090c11,
        0 6px 0 rgba(5, 7, 10, 0.78);
      border-radius: 0 !important;
    }
    .px-btn {
      font-family: "EchoesSans", sans-serif;
      border-radius: 0 !important;
      border: 2px solid #63778a;
      background: linear-gradient(180deg, #2d3846 0%, #1c242e 100%);
      color: #f3ecdd;
      box-shadow:
        inset 2px 2px 0 rgba(213, 224, 232, 0.2),
        inset -2px -2px 0 rgba(8, 10, 14, 0.85),
        0 3px 0 #090c11;
      cursor: pointer;
      transition: transform 0.06s steps(2), filter 0.08s;
      image-rendering: pixelated;
    }
    .px-btn:hover:not(:disabled) {
      filter: brightness(1.12);
    }
    .px-btn:active:not(:disabled) {
      transform: translateY(2px);
      box-shadow:
        inset 2px 2px 0 rgba(8, 10, 14, 0.85),
        0 1px 0 #090c11;
    }
    .px-btn:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .px-btn-gold {
      border-color: #f6b356;
      background: linear-gradient(180deg, #e8833a 0%, #b5571f 100%);
      color: #12161d;
      font-weight: 800;
      box-shadow:
        inset 2px 2px 0 rgba(255, 240, 200, 0.45),
        inset -2px -2px 0 rgba(92, 34, 8, 0.8),
        0 3px 0 #090c11;
    }
    .px-btn-cyan {
      border-color: #7fb6bf;
      background: linear-gradient(180deg, #2b4a54 0%, #1a3038 100%);
      color: #e2f5f7;
    }
    .px-btn-red {
      border-color: #c26a55;
      background: linear-gradient(180deg, #7d3629 0%, #4e1f17 100%);
      color: #f3ecdd;
    }
    .px-portrait {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 2px solid #596b7c;
      box-shadow: inset 2px 2px 0 rgba(255,255,255,0.12), inset -2px -2px 0 #090c11, 0 2px 0 #090c11;
      border-radius: 0 !important;
      overflow: hidden;
      image-rendering: pixelated;
    }
    .px-slot {
      border: 2px solid #596b7c;
      background: #141a22;
      box-shadow: inset 2px 2px 0 rgba(255,255,255,0.12), inset -2px -2px 0 #080b10, 0 3px 0 #080b10;
      border-radius: 0 !important;
    }
    .px-bar {
      position: relative;
      background: #0c1016;
      border: 2px solid #4d5d6d;
      box-shadow: inset 1px 1px 0 #05070a;
      border-radius: 0 !important;
      overflow: hidden;
    }
    .px-ult-glow {
      border-color: #f6b356 !important;
      box-shadow:
        inset 2px 2px 0 rgba(255,244,195,0.45),
        0 0 14px rgba(246,179,86,0.55),
        0 3px 0 #090c11 !important;
    }
    .px-tag {
      display: inline-block;
      padding: 2px 7px;
      font-size: 11px;
      font-weight: 700;
      border: 1px solid #4d5d6d;
      background: #141a22;
      border-radius: 0 !important;
    }
    .px-key {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 17px;
      height: 17px;
      padding: 0 4px;
      font-size: 10px;
      font-weight: 900;
      border: 1px solid #5a6d82;
      background: #121822;
      color: #f5c368;
      box-shadow: 0 1px 0 #090c11;
      margin-right: 4px;
      border-radius: 2px;
      text-transform: uppercase;
      line-height: 1;
    }

    /* Retro pixel diamond / battery stamina pips */
    .px-stamina-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 4px;
    }
    .px-stamina-pips {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .px-stamina-pip {
      position: relative;
      width: 26px;
      height: 11px;
      background: #080d14;
      border: 1px solid #1e3a5f;
      box-shadow: inset 1px 1px 0 rgba(0, 0, 0, 0.8), 0 1px 0 #090c11;
      overflow: hidden;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      image-rendering: pixelated;
      border-radius: 0 !important;
    }
    .px-stamina-full {
      border-color: #38bdf8;
      box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.25), 0 0 6px rgba(56, 189, 248, 0.5), 0 1px 0 #090c11;
    }
    .px-stamina-charging {
      border-color: #0284c7;
      box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.15), 0 1px 0 #090c11;
    }
    .px-stamina-empty {
      border-color: #1a2533;
      opacity: 0.5;
    }
    .px-stamina-pip-fill {
      position: absolute;
      top: 0;
      left: 0;
      bottom: 0;
      background: linear-gradient(180deg, #7dd3fc 0%, #38bdf8 50%, #0284c7 100%);
      transition: width 0.12s steps(4);
    }
    .px-stamina-charging .px-stamina-pip-fill {
      background: linear-gradient(90deg, #0284c7 0%, #38bdf8 25%, #f0f9ff 50%, #38bdf8 75%, #0284c7 100%);
      background-size: 200% 100%;
      animation: px-stamina-sweep 1.2s linear infinite;
    }
    @keyframes px-stamina-sweep {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }
    .px-stamina-pip-gem {
      position: relative;
      z-index: 2;
      font-size: 8px;
      line-height: 1;
      color: rgba(255, 255, 255, 0.3);
      user-select: none;
      pointer-events: none;
    }
    .px-stamina-full .px-stamina-pip-gem {
      color: #ffffff;
      text-shadow: 0 0 3px #38bdf8, 1px 1px 0 #0369a1;
    }
    .px-stamina-charging .px-stamina-pip-gem {
      color: #bae6fd;
      text-shadow: 0 0 2px #0284c7;
    }

    /* Ultra-clean arcade keycap slots */
    .px-action-bar {
      position: absolute;
      bottom: 14px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 8px;
    }
    .px-action-slot {
      position: relative;
      width: 44px;
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #4a5c6e;
      background: #141a22;
      box-shadow:
        inset 1px 1px 0 rgba(255, 255, 255, 0.12),
        inset -1px -1px 0 #080b10,
        0 2px 0 #080b10;
      border-radius: 0 !important;
      user-select: none;
      box-sizing: border-box;
      padding: 0;
      overflow: hidden;
    }
    .px-action-btn {
      cursor: pointer;
      transition: transform 0.06s steps(2), filter 0.08s;
    }
    .px-action-btn:hover:not(:disabled) {
      filter: brightness(1.15);
      border-color: #7a8fa5;
    }
    .px-action-btn:active:not(:disabled) {
      transform: translateY(2px);
      box-shadow: inset 1px 1px 0 #080b10, 0 1px 0 #080b10;
    }
    .px-action-key {
      position: absolute;
      top: 2px;
      left: 2px;
      min-width: 14px;
      height: 12px;
      padding: 0 2px;
      font-size: 8px;
      font-weight: 900;
      border: 1px solid #5a6d82;
      background: #121822;
      color: #f5c368;
      box-shadow: 0 1px 0 #090c11;
      border-radius: 2px;
      text-transform: uppercase;
      line-height: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 3;
    }
    .px-action-badge {
      position: absolute;
      bottom: 2px;
      right: 3px;
      font-size: 9px;
      font-weight: 900;
      color: #f5c368;
      text-shadow: 1px 1px 0 #000;
      line-height: 1;
      z-index: 3;
    }
    .px-action-cd {
      position: absolute;
      inset: 0;
      background: rgba(10, 14, 20, 0.82);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      font-weight: 900;
      color: #ffc2a5;
      text-shadow: 1px 1px 0 #000;
      z-index: 2;
    }
    .px-action-locked {
      border-style: dashed !important;
      border-color: #2e3a47 !important;
      background: #0d1218 !important;
      opacity: 0.5;
    }
    .px-action-sep {
      width: 2px;
      height: 32px;
      background: #2e3a47;
      margin: 0 2px;
    }

    /* Guard Stamina Drain Feedback & Flashing */
    .px-stamina-bar.px-stamina-guarding {
      animation: px-guard-bar-flash 0.3s infinite alternate ease-in-out;
    }
    @keyframes px-guard-bar-flash {
      0% { filter: drop-shadow(0 0 5px rgba(245, 158, 11, 0.95)); }
      100% { filter: drop-shadow(0 0 2px rgba(239, 68, 68, 0.75)); }
    }
    .px-stamina-pip-guarding {
      border-color: #f59e0b !important;
      box-shadow: 0 0 8px rgba(245, 158, 11, 0.95), inset 0 0 4px #ef4444 !important;
      animation: px-guard-pip-drain 0.2s infinite alternate ease-in-out !important;
    }
    @keyframes px-guard-pip-drain {
      0% { transform: scale(1.0); background: #3b1b08 !important; }
      100% { transform: scale(1.14); background: #7c2d12 !important; border-color: #ef4444 !important; }
    }
    .px-guard-drain-tag {
      font-size: 8px;
      font-weight: 900;
      color: #f59e0b;
      background: rgba(120, 30, 10, 0.85);
      border: 1px solid #f59e0b;
      padding: 0 4px;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      animation: px-drain-pulse 0.3s infinite alternate;
    }
    @keyframes px-drain-pulse {
      0% { color: #f59e0b; border-color: #f59e0b; }
      100% { color: #ef4444; border-color: #ef4444; }
    }

    /* Guard Break Shatter Feedback */
    .px-stamina-bar.px-stamina-break {
      animation: px-guard-break-shake 0.5s cubic-bezier(.36,.07,.19,.97) both;
    }
    @keyframes px-guard-break-shake {
      10%, 90% { transform: translate3d(-3px, 0, 0); filter: brightness(2.2) drop-shadow(0 0 10px #ef4444); }
      20%, 80% { transform: translate3d(4px, 0, 0); }
      30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
      40%, 60% { transform: translate3d(4px, 0, 0); }
    }

    /* Shop Modal Clean Tabs & Presentation */
    .px-shop-tab-bar {
      display: flex;
      gap: 6px;
      align-items: center;
      background: #0f141c;
      padding: 4px;
      border: 2px solid #2e3a47;
    }
    .px-shop-tab-btn {
      padding: 8px 18px;
      font-size: 13px;
      font-weight: 800;
      border: 2px solid #3d4c5c;
      background: #141c26;
      color: #9db4bf;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 7px;
      transition: all 0.1s steps(2);
      border-radius: 0;
      user-select: none;
    }
    .px-shop-tab-btn:hover {
      background: #1e2836;
      color: #f5c368;
      border-color: #61778f;
    }
    .px-shop-tab-btn.active {
      background: #2b2216;
      color: #f6b356;
      border-color: #f6b356;
      box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.2), 0 0 10px rgba(246, 179, 86, 0.35);
    }

    /* Promotion Choice Cards (Strictly 2 Linear Choices) */
    .px-promo-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 14px;
    }
    .px-promo-card {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 14px;
      border: 2px solid #4a5c6e;
      background: #121822;
      box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.08), 0 2px 0 #080b10;
      transition: all 0.12s steps(2);
    }
    .px-promo-card:hover:not(.locked):not(.current) {
      border-color: #f5c368;
      background: #18202c;
      transform: translateY(-2px);
      box-shadow: inset 1px 1px 0 rgba(255, 255, 255, 0.15), 0 4px 0 #080b10, 0 0 12px rgba(245, 195, 104, 0.25);
    }
    .px-promo-card.current {
      border-color: #f5c368;
      background: linear-gradient(180deg, #241c12 0%, #15120d 100%);
      box-shadow: 0 0 14px rgba(245, 195, 104, 0.3), inset 0 0 10px rgba(245, 195, 104, 0.15);
    }
    .px-promo-card.locked {
      border-color: #2e3a47;
      background: #0d1218;
      opacity: 0.55;
    }

    /* Progressive Price Tags */
    .px-price-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 13px;
      font-weight: 800;
      color: #f6b356;
      background: #1c150c;
      border: 1px solid #7c5825;
      padding: 2px 7px;
    }
    .px-price-progressive {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .px-price-step {
      font-size: 10px;
      font-weight: 700;
      color: #89a2b8;
    }

    /* Owned Stack Count Gem Indicators */
    .px-stack-dots {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .px-stack-dot {
      width: 8px;
      height: 8px;
      border: 1px solid #3a4b5d;
      background: #111720;
      box-sizing: border-box;
    }
    .px-stack-dot.filled {
      background: #38bdf8;
      border-color: #7dd3fc;
      box-shadow: 0 0 4px rgba(56, 189, 248, 0.6);
    }
    .px-stack-dot.gold-filled {
      background: #f5c368;
      border-color: #fef08a;
      box-shadow: 0 0 4px rgba(245, 195, 104, 0.6);
    }
  `;
  document.head.appendChild(style);
}
