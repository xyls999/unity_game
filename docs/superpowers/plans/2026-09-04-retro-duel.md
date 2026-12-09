# Retro Duel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Deliver an English, pure-pixel, two-player-ready action demo with learnable shop skills, satisfying sword combat and right-click parry.

**Architecture:** Keep CanvasArena and Colyseus authority. Separate input, player-facing copy, persisted learned-skill state, shop catalog validation and combat resolution; author assets as 2D frames. Keep 3D source available only as a non-default comparison until acceptance.

**Tech Stack:** TypeScript, Canvas 2D, Colyseus, JSON config, existing network tests, headless Chrome.

**Spec:** `docs/superpowers/specs/2026-08-10-retro-duel.md`

## Global Constraints
- Keep authoritative server combat and two-player rooms.
- Basic attacks remain manual left-click aimed; no auto attack.
- Right mouse is held guard, with server-authoritative guard/parry.
- Q/E/R active skills and ultimate must be purchased before use.
- Pure 2D pixel look; no 3D avatar presentation in this experience.
- Souls-like music is an original mood reference, not copied audio.
- Do not publish until full verification.

---

## File map
- `apps/client/src/screens/MenuScreen.ts`, `apps/client/src/theme/act-one.css`: handheld English entry, minimal host/join flow.
- `apps/client/src/screens/GameScreen.ts`, `apps/client/src/engine2d/CanvasArena.ts`: combat HUD, mouse input, sprite combat states/effects/audio.
- `apps/client/src/net/ColyseusClient.ts`, `apps/server/src/rooms/MatchRoom.ts`, `apps/server/src/state/World.ts`, `apps/server/src/systems/CombatSystem.ts`: authoritative skills, guard/parry.
- `apps/server/src/systems/ShopSystem.ts`, `apps/server/src/config/ConfigDatabase.ts`, config and shared state: skill purchase catalog and ownership.
- `tests/network/src/12-retro-combat.test.ts`, browser scripts and verification artifacts.
- `scripts/build-act-one-sprites.py`, `scripts/score-act-one.py`, source/credit/license manifests: pixel assets and music.

## Task 1: Capture progression and combat regressions
- [ ] Add network checks fresh hero cannot cast Q/E/R; unaffordable purchase rejected; buying allowed Q/E/R learns skill and cast succeeds; duplicate rejected.
- [ ] Run the focused new test and verify it fails on existing behavior.
- [ ] Add guard/parry message schema and test incoming telegraph, hold timing, damage reduction, release.
- [ ] Run network tests; preserve evidence logs.

## Task 2: Authoritative learned skills and shop
- [ ] Add purchased active-skill IDs to authoritative player state and snapshots.
- [ ] Add shop entries/prices for the two actives and ultimate, purchase validation and duplicate/affordability errors.
- [ ] Gate cast handler against ownership (including ultimate); initialize new heroes with no active IDs; keep basic attack unaffected.
- [ ] Verify Task 1 tests pass, all existing network tests pass, build server.

## Task 3: Right-button shield and parry
- [ ] Define a rate-limited guard input message with held state; clear on disconnect/blur/visibility loss.
- [ ] Implement server damage mitigation while held, brief parry window on initial press, telegraph cancellation where supported and explicit parry event.
- [ ] Add client pointer down/up, pointer capture/context-menu suppression and focus-safe release.
- [ ] Add shield/parry SFX and visual impacts. Verify timing and release tests on server and in headless Chrome.

## Task 4: Retro start and shop UI
- [ ] Replace default home UI with English handheld screen containing only `START GAME` and `2 PLAYER` as primary actions.
- [ ] Make 2-player host/join a secondary minimal room-code pane; remove alias and informational status copy.
- [ ] Show only available/owned skill purchases and compact room code in relevant context; remove portraits, class/3D choices, irrelevant tabs.
- [ ] Verify solo and two-client join, keyboard navigation, no leftover disallowed copy.

## Task 5: Restore readable pixel combat and monster identity
- [ ] Inspect existing previous knight combat effects and asset license inventory; choose lawful source sprites, do not unpack reference build.
- [ ] Author discrete knight wind-up/arc/impact/recovery frames and unique stage-enemy/Bone King silhouettes.
- [ ] Make CanvasArena animate event-specific attacks, telegraph/cancel/recovery/parry, use restrained hit feedback; wire stage/Boss music and verify actual playback.
- [ ] Capture menu, skill purchase, melee/parry and Boss encounter in Chrome at fixed viewport; inspect for readability.

## Task 6: Final acceptance
- [ ] Run TypeScript checks, production build, full network suite, existing manual-attack/focus regressions.
- [ ] Run local two-client browser test and first-five-stage/Boss walkthrough; save positive output and screenshots under `art/verification/retro-duel/`.
- [ ] Check third-party asset/audio licenses and documentation.
- [ ] Do not sync/push unless every acceptance check is green.
