/**
 * Design tokens derived strictly from art/art-bible.md ("暗蓝雾 + 暖橙篝火").
 * Shared by both Phaser canvas renderers (numeric 0xRRGGBB) and DOM overlays (CSS hex).
 */

export const PALETTE = {
  abyssInk: "#12161D",
  slateShadow: "#232C36",
  slateMid: "#3C4A56",
  slateLight: "#68798A",
  ghostPale: "#9DB4BF",
  mossDark: "#2E4032",
  mossMid: "#56704E",
  mossLight: "#7E9A6E",
  boneDark: "#5C4F3E",
  bonePale: "#C9B89A",
  rustRed: "#8A4636",
  ember: "#E8833A",
  emberHighlight: "#F6B356",
  corruption: "#5B4B6B",
  echoCyan: "#7FB6BF",
} as const;

export const HEX = {
  abyssInk: 0x12161d,
  slateShadow: 0x232c36,
  slateMid: 0x3c4a56,
  slateLight: 0x68798a,
  ghostPale: 0x9db4bf,
  mossDark: 0x2e4032,
  mossMid: 0x56704e,
  mossLight: 0x7e9a6e,
  boneDark: 0x5c4f3e,
  bonePale: 0xc9b89a,
  rustRed: 0x8a4636,
  ember: 0xe8833a,
  emberHighlight: 0xf6b356,
  corruption: 0x5b4b6b,
  echoCyan: 0x7fb6bf,
} as const;

export const SEMANTIC = {
  bgDeep: PALETTE.abyssInk,
  surfacePanel: "rgba(35, 44, 54, 0.92)",
  surfaceCard: "rgba(35, 44, 54, 0.88)",
  surfaceMuted: "rgba(18, 22, 29, 0.86)",
  borderDefault: PALETTE.slateMid,
  borderFocus: PALETTE.ember,
  borderBright: PALETTE.bonePale,
  textPrimary: PALETTE.ghostPale,
  textBone: PALETTE.bonePale,
  textMuted: PALETTE.slateLight,
  textAccent: PALETTE.emberHighlight,
  heroHp: PALETTE.bonePale,
  heroHpBg: PALETTE.slateShadow,
  enemyHp: PALETTE.rustRed,
  shield: PALETTE.echoCyan,
  heal: PALETTE.mossMid,
  debuff: PALETTE.mossLight,
  corruption: PALETTE.corruption,
  gold: PALETTE.emberHighlight,
  exp: PALETTE.echoCyan,
  ember: PALETTE.ember,
  critDamage: PALETTE.emberHighlight,
  normalDamage: PALETTE.ghostPale,
} as const;

export const TYPOGRAPHY = {
  fontDisplay: '"EchoesSerif", "EchoesSans", serif',
  fontUi: '"EchoesSans", "Noto Sans SC", sans-serif',
  sizeHeroTitle: "38px",
  sizeBanner: "24px",
  sizeHeading: "18px",
  sizeBody: "14px",
  sizeCaption: "12px",
} as const;

export interface BiomeVisual {
  id: string;
  label: string;
  floorTint: number;
  accentTint: number;
  fogColor: number;
  fogAlpha: number;
}

export const BIOME_VISUALS: Record<string, BiomeVisual> = {
  biome_drowned_necropolis: {
    id: "biome_drowned_necropolis",
    label: "沉溺墓园",
    floorTint: 0x2b3946,
    accentTint: HEX.ghostPale,
    fogColor: 0x16202a,
    fogAlpha: 0.24,
  },
  biome_briar_wilds: {
    id: "biome_briar_wilds",
    label: "荆棘荒野",
    floorTint: 0x3b352d,
    accentTint: HEX.mossDark,
    fogColor: 0x1d1b18,
    fogAlpha: 0.2,
  },
  biome_bone_forge: {
    id: "biome_bone_forge",
    label: "白骨熔炉",
    floorTint: 0x3f3c3a,
    accentTint: HEX.ember,
    fogColor: 0x221713,
    fogAlpha: 0.22,
  },
  biome_echo_corridor: {
    id: "biome_echo_corridor",
    label: "回响长廊",
    floorTint: 0x202a36,
    accentTint: HEX.echoCyan,
    fogColor: 0x111a24,
    fogAlpha: 0.26,
  },
  biome_tidal_caverns: {
    id: "biome_tidal_caverns",
    label: "潮汐溶洞",
    floorTint: 0x223842,
    accentTint: HEX.echoCyan,
    fogColor: 0x101c24,
    fogAlpha: 0.24,
  },
  biome_spire_ruins: {
    id: "biome_spire_ruins",
    label: "尖塔废墟",
    floorTint: 0x2f283a,
    accentTint: HEX.corruption,
    fogColor: 0x171320,
    fogAlpha: 0.25,
  },
  biome_camp_sanctuary: {
    id: "biome_camp_sanctuary",
    label: "营地避难所",
    floorTint: 0x2e2c28,
    accentTint: HEX.emberHighlight,
    fogColor: 0x141210,
    fogAlpha: 0.18,
  },
};
