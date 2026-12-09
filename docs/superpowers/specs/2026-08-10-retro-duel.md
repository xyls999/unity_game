# Retro Duel Demo Design

## Direction
Rebuild the playable demo around an English, pure-pixel, monochrome handheld-console/BB-device presentation. Keep authoritative Colyseus co-op and the current top-down canvas renderer; remove 3D avatar presentation and 3D menu pathways from the default experience. The start screen is a small pixel display with only `START GAME` (solo) and `2 PLAYER` (host/join), plus only necessary code/error prompts. No player alias, online-ready, wave-cap, hero portrait, or character-selection UI.

## Combat & progression
Keep directional left-click basic sword attack. Start with all active abilities and ultimate unlearned; Q/E/R are learned only by buying their corresponding skills from the authoritative camp shop, persist in owned-skill state, have explicit price/ownership validation, and are castable only while owned. Keep monster abilities unaffected. Right mouse held raises a shield; server-authoritative guard absorbs/reduces incoming damage with a movement tradeoff. A short timing window at shield raise parries an incoming telegraphed attack, cancels/deflects it where supported, and produces clear pixel impact and shield audio. Release always drops guard. Disable browser context menu on the play surface.

## Art/audio
Restore the knight melee signature as a readable, frame-based pixel sword arc with anticipation, active frames, impact, and recovery; build distinct windup/impact/recovery silhouettes for bought skills and monster attacks, not generic tinted circles. Restore original premium monster identities as handcrafted/licensed pixel sprites matching existing monsters and boss (skeleton soldiers/archers/caster/shield elite, slime/jelly, forest brute/lurker/wolves, forge enemies, Bone King). Keep 2D presentation only. Use punchier original stage loops, with an original dark-fantasy orchestral boss score inspired by the mood and arrangement of Souls-like music, not copied audio.

## UX and safety
English-only player-facing start/lobby/camp/game UI in the retro frame. No misleading status brag text. Two-player host/join remains usable, room code displayed only when needed. Build offline/local audio/assets and document third-party licenses. Keep `/` on this experience; do not remove the 3D implementation from source until the 2D experience is verified.

## Acceptance
- Start screen has exactly the two primary choices and no alias/network-status/wave-high-watermark strings.
- Solo and duo can start; both clients render and share authoritative state.
- Fresh heroes have no purchased active skill or ultimate; casts fail server-side before purchase, succeed after validated purchase, and reject unaffordable/duplicate purchases.
- Right-click guard reduces damage; timed incoming-attack parry produces server event and audible/visual response; releasing stops guard; keyboard/context-menu behavior remains sane.
- First five encounter rosters, readable attacks, five distinct stage tracks and distinct boss score play; capture/browser verify representative attacks and boss fight.
- TypeScript, production build, full network suite, local dual-client browser run pass. Do not publish before all pass.
