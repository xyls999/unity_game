---
name: Echoes of the Deep
colors:
  primary: "#c4a372"
  surface: "#121820"
  quiet: "#a8b7c2"
  ink: "#090e14"
  text: "#f0e5d0"
  warning: "#e76a58"
typography:
  class-name:
    fontFamily: EchoesSerif
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.15
  reading:
    fontFamily: EchoesSans
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.5
spacing:
  panel: 16px
  gap: 8px
rounded:
  panel: 4px
components:
  vocation:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel}"
---

## Overview
A gothic character dossier flanks a live 3D preview. Keep the scene visible and give one focused vocation a character description, main strengths and signature ultimate instead of repeating identical skill badges on every row.

## Colors
Coal blue and old brass anchor the interface. Areas receive local accents, but danger is always red with a distinct edge; don't reuse that red for decorative floor loops.

## Typography
Use local Chinese serif for class/area names, sans for labels and numerical stats. Never force small pixel type into the new roster.

## Layout
One active vocation dossier with compact navigable choices. Current skill and controls remain visible without scrolling the whole screen. Room code, ready and reconnect keep existing semantics.

## Elevation & Depth
Use real ground normal/roughness maps, visible environmental silhouettes and shadows. Ornamental glows must be low enough not to blur the actor.

## Shapes
Warriors have grounded plate and heraldry, ranged silhouettes stay narrow, robed classes read as fabric. Enemy role shapes are recognizable at fight distance, not dependent on a tint or label.

## Components
Load the same animated model in the dossier and arena. Particle assets are accents only: wind-up communicates direction, impact communicates what was hit, decay clears noise. Preserve fifteen distinct ultimate silhouettes.
