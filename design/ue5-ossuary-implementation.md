# UE5 Ossuary First Playable Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Boot a real UE5.8 courtyard encounter with WASD, mouse-aimed attacks, parry, and its own Pixel Streaming input path.

**Architecture:** An isolated native Unreal project at `E:/game/ossuary-ue` owns the sample. Offline Blender/Unreal Python scripts produce stable content paths; the native game module controls camera, input, encounter, and HUD. The official matched WebRTC infrastructure remains separate from the existing Three.js/Colyseus game.

**Tech Stack:** UE5.8, D3D12, Lumen, Pixel Streaming 2, C++, Blender, Python.

**Spec:** `design/ue5-ossuary-visual-brief.md`.

## Constraints
- No foreground windows or desktop input. Use commandlets and `-RenderOffscreen`.
- Preserve the existing browser Demo. No claim of dual-player/full roster migration or final art.
- Keep local tests private to the host. Do not expose unauthenticated streaming.

## Tasks
- [x] Build `ossuary-ue/Ossuary.uproject` with the native `Ossuary` game module, default camera/map, and Pixel Streaming 2 enabled.
- [x] Import staged licensed environment textures and actor meshes from `ossuary-ue/Pipeline/`. Assert real `/Game/Art` mesh/material packages and a saved `/Game/Ossuary` map.
- [ ] Run the standalone viewport offscreen; real frames and left-click/R are verified, but timed parry input and the second distinct finishing effect have not yet been browser-verified.
- [x] Connect the Epic player against the real UE streamer, verify decoded video and real browser input, then report visual gaps before further art and multiplayer work.
