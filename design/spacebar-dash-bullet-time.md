# Spacebar Dash + Stamina + Perfect Dodge Bullet Time System Design

**Document Version:** 1.0.0  
**Target Game:** Echoes of the Deep  
**Architecture Contract:** Colyseus 0.16 Authoritative Server + 2D Canvas / 3D Three.js Client  
**Status:** Approved Architectural Specification  

---

## 1. System Overview & Core Fantasy

This specification defines the complete architecture, wire protocol, authoritative state fields, and client/server integration for the **Spacebar Dash + Stamina + Perfect Dodge (Bullet Time)** system.

### 1.1 Core Fantasy
1. **Instant Flash (位移闪现):** Replaces slow directional rolling with an instantaneous 180px ethereal flash, allowing pinpoint repositioning and chain-dashing across chaotic bullet hell battlefields.
2. **Distinct Class Stamina Identity:** Vocation-defining mobility pools (Warrior = 2, Mage = 1, Ranger = 3, Assassin = 3) that dictate tactical rhythm and survival margins.
3. **High-Stakes Perfect Dodge (完美闪避):** Rewarding razor-sharp reflexes. Flashing through an incoming monster swing or projectile within a strict 0.18-second window triggers **Bullet Time** (0.25× world time dilation for 1.8s), stuns the attacking monster for 2.2s with a floating '?' confusion mark, and ignites chromatic aberration and desaturation screen effects with a celebratory `'PERFECT DODGE!'` prompt.

---

## 2. Keybinding & Control Architecture

### 2.1 Keybinding Reassignment
* **Spacebar (`Space`):** Dedicated to **Dash / Flash (位移闪现)**.
* **`[P]` Key (`KeyP`):** Dedicated to **Pause Toggle (`pause-toggle`)**. (Previously bound to Spacebar in `GameScreen.ts`).
* **Mouse Right Click (Hold):** Retains Guard / Shield Raise (`guard-command`).

### 2.2 Directional Aim Resolution
When Spacebar is pressed, the client resolves the normalized dash direction unit vector $\vec{D} = (d_x, d_y)$:
1. **Priority 1 (Held Movement Keys):** If any of W/A/S/D or Arrow keys are pressed, dash in the active movement vector:
   $$\vec{D} = \frac{(v_x, v_y)}{\|(v_x, v_y)\|}, \quad v_x = \text{Right} - \text{Left}, \; v_y = \text{Down} - \text{Up}$$
2. **Priority 2 (Mouse Crosshair):** If no movement keys are held, calculate the vector from the hero's world coordinates to the mouse cursor ground-projection point:
   $$\vec{D} = \frac{(x_{\text{mouse}} - x_{\text{hero}}, \; y_{\text{mouse}} - y_{\text{hero}})}{\|(x_{\text{mouse}} - x_{\text{hero}}, \; y_{\text{mouse}} - y_{\text{hero}})\|}$$
3. **Priority 3 (Hero Facing):** If cursor is invalid or coincident, fallback to current hero facing direction:
   $$\vec{D} = (\text{facingX}, \text{facingY})$$

### 2.3 Input Debounce & Anti-Ghosting
* A 0.05-second (1 server tick) hardware debounce prevents physical keyboard switch bounce from expending two stamina charges on a single physical tap.

---

## 3. Stamina Charge & Recharge System

### 3.1 Vocation Stamina Capacities
Each hero archetype possesses an inherent maximum stamina charge count configured in balance data:

| Profession Archetype | Internal ID | Max Charges | Base Defense | Tactical Mobility Philosophy |
|---|---|---|---|---|
| **剑卫 (Bladewarden / Warrior)** | `hero_warrior`, `adv_paladin`, `adv_berserker` | **2 Charges** | High Armor (3) | Balanced tactical repositioning and parry setup. |
| **符法师 (Runeweaver / Mage)** | `hero_mage`, `adv_pyro_archon`, `adv_frost_weaver` | **1 Charge** | Minimal Armor (0) | High-stakes panic escape button; positioning error is punishing. |
| **游猎 (Wildstrider / Ranger)** | `hero_ranger`, `adv_windwalker`, `adv_starfall` | **3 Charges** | Light Armor (1) | Agile kiting, rapid boundary repositioning, arrow spacing. |
| **残月刺客 (Veil Dancer / Assassin)** | `hero_assassin`, `adv_nightblade` | **3 Charges** | Light Armor (1) | High-tempo chain flashing, target backstabbing, assassination loops. |
| **御灵道士 (Spirit Warden / Taoist)** | `hero_taoist`, `adv_jade_oracle` | **2 Charges** | Medium Armor (1) | Totem repositioning and support survivability. |
| **赤焰刀客 (Ash Reaver / Reaver)** | `hero_reaver`, `adv_ember_marshal` | **2 Charges** | Bruiser Armor (2) | In-fight cleave repositioning and lifesteal re-engagement. |

### 3.2 Recharge Rules & Mechanics
* **Recharge Rate:** Exactly **1 charge recharges every 10.0 seconds** (`STAMINA_RECHARGE_SEC = 10.0`).
* **Continuous Recharge Timer:** A floating-point timer `staminaRechargeTimer` (0.0s to 10.0s) runs continuously on the authoritative server:
  - If `staminaCharges < maxStaminaCharges`: `staminaRechargeTimer += dtSec`.
  - When `staminaRechargeTimer >= 10.0`:
    $$\text{staminaCharges} = \min(\text{maxStaminaCharges}, \text{staminaCharges} + 1)$$
    $$\text{staminaRechargeTimer} = (\text{staminaCharges} < \text{maxStaminaCharges}) \ ? \ 0.0 \ : \ 0.0$$
* **Chain Dashing:** If a player has multiple charges available (e.g., Assassin with 3 charges), they can chain-dash back-to-back with zero recovery downtime between casts. Each dash consumes exactly 1 charge.
* **Depleted State:** If `staminaCharges == 0`, dashing is strictly rejected with error code `INSUFFICIENT_FUNDS` (or `NO_STAMINA`), emitting a client audio buzz and a flashing red outline on the stamina HUD pips.

---

## 4. Dash Kinematics & Invulnerability (i-frames)

### 4.1 Displacement & Obstacle Raycasting
* **Distance:** Exactly 180 pixels (`DASH_DISTANCE_PX = 180`).
* **Displacement Profile:** Instantaneous translation (Blink/Flash). Hero coordinates update on the exact tick of execution.
* **Obstacle Collision & Clipping Prevention:**
  1. Ray start: $\vec{P}_0 = (x_0, y_0)$. Desired target: $\vec{P}_1 = (x_0 + d_x \cdot 180, \; y_0 + d_y \cdot 180)$.
  2. Clamp $\vec{P}_1$ to arena boundaries:
     $$x_{\text{clamped}} = \max(\text{minX} + r, \min(\text{maxX} - r, x_1))$$
     $$y_{\text{clamped}} = \max(\text{minY} + r, \min(\text{maxY} - r, y_1))$$
  3. Ray-circle collision test against all active world obstacles:
     For an obstacle at $\vec{C}$ with radius $R$ and hero radius $r_{\text{hero}}$, effective radius $R_{\text{eff}} = R + r_{\text{hero}}$.
     If the ray $\vec{P}_0 \to \vec{P}_1$ intersects the circle, the hero stops at the tangent boundary:
     $$\vec{P}_{\text{final}} = \vec{C} + \frac{\vec{P}_0 - \vec{C}}{\|\vec{P}_0 - \vec{C}\|} \cdot R_{\text{eff}}$$
  This guarantees heroes never teleport inside walls, columns, crypts, or outside map boundaries.

### 4.2 Invulnerability Window (i-frames)
* **Duration:** Exactly **0.25 seconds** (`DASH_INVULNERABLE_SEC = 0.25`).
* **Authoritative Ticks:** At 20 Hz ($\Delta t = 0.05\text{s}$), $0.25 / 0.05 = 5$ ticks.
  $$\text{invulnerableUntil} = \text{currentTick} + 5$$
* **Damage Mitigation Rule:**
  In `CombatSystem.applyHit`:
  ```typescript
  if (ctx.tick <= Number(target.stateData.invulnerableUntil ?? -1)) {
    // 100% damage immunity during i-frames
    return;
  }
  ```
* **Visual Trail:** The hero leaves 3 staggered motion-blur phantom clones (ghost silhouettes decaying over 0.25s) with a cyan-tinted afterglow.

---

## 5. Perfect Dodge (完美闪避) Detection Architecture

A **Perfect Dodge** occurs when a player initiates a Dash within **0.18 seconds** of being struck by an incoming monster attack, telegraphed AoE, or enemy projectile.

```
Incoming Threat Timeline:
[---------------- Threat In-Flight / Windup ----------------]
                                   [-- 0.18s Window --] | Impact
                                            ^           |
                                   Player Presses Space |
                                   ==> PERFECT DODGE! <=|
```

### 5.1 Threat Detection Algorithm (Server Authoritative)
When `C2S.DASH_COMMAND` executes at tick $T_{\text{dash}}$, the server evaluates all active enemy threats relative to the hero's position $\vec{H} = (x_h, y_h)$:

#### A. Enemy Projectiles & Bullets
For each active projectile $p$ belonging to team `'enemy'`:
1. Calculate the relative position $\Delta \vec{x} = \vec{H} - \vec{P}$ and relative velocity $\vec{V} = (v_x, v_y)$.
2. Calculate the Time to Closest Point of Approach ($t_{\text{CPA}}$):
   $$t_{\text{CPA}} = \frac{\Delta \vec{x} \cdot \vec{V}}{\|\vec{V}\|^2}$$
3. Check trigger conditions:
   * **Imminent Window:** $0.0 \le t_{\text{CPA}} \le 0.18\text{ seconds}$
   * **Collision Trajectory:** Distance at closest approach satisfies:
     $$d_{\text{min}} = \|\Delta \vec{x} - \vec{V} \cdot t_{\text{CPA}}\| \le (p.\text{hitRadius} + r_{\text{hero}} + 32\text{px})$$
4. If satisfied: **Perfect Dodge is triggered!** The bullet is consumed/deflected with a bright spark, and $p.\text{sourceId}$ is marked as the stunned attacker.

#### B. Monster Melee Attacks & Windups
For each active monster $m$ within $(m.\text{panel.range} + 50\text{px})$ of $\vec{H}$:
1. If $m$ has target $m.\text{targetId} == \text{hero.id}$ and $m$ is in an active attack windup:
   $$t_{\text{to\_strike}} = \frac{\text{windupTick} - T_{\text{dash}}}{\text{tickRate}}$$
2. If $0.0 \le t_{\text{to\_strike}} \le 0.18\text{ seconds}$:
   **Perfect Dodge is triggered!** Attacker $m$ is stunned.

#### C. Ground Telegraphs & Boss Beams
For each active telegraph in `world.telegraphs`:
1. If the telegraph shape encompasses the hero's bounding box $\vec{H}$:
2. Calculate time until telegraph explosion:
   $$t_{\text{resolve}} = (\text{telegraph.resolveTick} - T_{\text{dash}}) \cdot \Delta t$$
3. If $0.0 \le t_{\text{resolve}} \le 0.18\text{ seconds}$:
   **Perfect Dodge is triggered!** Telegraph owner is marked as stunned.

---

## 6. Bullet Time & Monster Reaction Specification

### 6.1 World Simulation Time Dilation
* **Time Scale:** $\lambda = \mathbf{0.25\times}$ (Quarter-speed world simulation).
* **Duration:** Real-time **1.8 seconds** (`BULLET_TIME_DURATION_SEC = 1.8`).
* **Authoritative Tick Integration:**
  - The server updates `RoomState.timeScale = 0.25` and `RoomState.bulletTimeTimer = 1.8`.
  - While `bulletTimeTimer > 0`:
    * Enemy monster steering speeds, attack windups, animation frames, and projectile velocities are scaled by $\lambda = 0.25$.
    * Enemy cooldown reductions and buff decay rates run at $0.25\times$.
    * **Player Heroes operate at $1.0\times$ full normal speed**, granting an immense tactical movement and DPS window.
  - In Duo co-op mode: Both heroes enjoy the 1.8s Bullet Time window simultaneously, reinforcing co-op synergy.

### 6.2 Attacking Monster Stun & Floating '?'
* **Stun Duration:** Exactly **2.2 seconds** (`PERFECT_DODGE_STUN_SEC = 2.2`).
* **Stun Effect:**
  - The triggering monster (and any enemy within an adjacent 220px shockwave radius) receives:
    ```typescript
    monster.buffs.push({
      type: "stun",
      value: 1.0,
      durationSec: 2.2,
      sourceId: hero.id
    });
    monster.stateData.lockedUntil = ctx.tick + Math.ceil(2.2 / ctx.dtSec);
    monster.stateData.confusedUntil = ctx.tick + Math.ceil(2.2 / ctx.dtSec);
    monster.stateData.moveX = 0;
    monster.stateData.moveY = 0;
    ```
* **Floating '?' Question Mark Indicator:**
  - An animated pixel-art / billboarded white-and-gold **`?`** icon spawns $32\text{px}$ directly above the monster's head.
  - The question mark bobs vertically with a subtle rotational wobble for the full 2.2-second duration before dissolving into dissipation sparks.

---

## 7. Audiovisual & Screen Presentation

### 7.1 Screen Shader & Post-Processing Pipeline
When Perfect Dodge triggers, the client triggers a three-stage screen post-processing effect:
1. **Chromatic Aberration Pulse:**
   - Instant radial RGB channel separation:
     $$\text{Offset}_R = (+6\text{px}, 0), \quad \text{Offset}_B = (-6\text{px}, 0)$$
   - Peaks at $t = 0.0\text{s}$ and smoothly recovers over $0.45\text{s}$.
2. **Color Desaturation:**
   - Background environment and enemy sprites desaturate by $70\%$ into moody monochrome charcoal tones (`filter: grayscale(0.7) contrast(1.15)`).
   - The player's hero retains $100\%$ vibrant saturation and gains an ethereal golden highlight contour.
3. **Screen Camera Shake:**
   - Instant 14px directional kick opposite to dash trajectory, settling over 180ms.

### 7.2 UI / HUD Prompt
* **Banner:** Large stylized `'PERFECT DODGE!'` text appears at screen center-upper third ($y = 220\text{px}$).
* **Typography:** `EchoesSerif`, 28px bold, golden brass fill (`#f5c368`) with black drop shadow (`2px 2px 0 #000`) and letter-spacing expanding from $2\text{px}$ to $6\text{px}$.
* **Banner Lifetime:** Pops in at $1.2\times$ scale, settles to $1.0\times$ in 0.1s, stays visible for 0.8s, then fades out upwards.

### 7.3 Sound Design (Audio Layering)
1. **`sfx_dash`:** Crisp airy whoosh with directional stereo pan ($0.18\text{s}$).
2. **`sfx_perfect_dodge`:** High-priority crystal impact chime layered over a resonant sub-bass time-warp drop (40Hz bass pulse).
3. **`sfx_bullet_time_loop`:** Muffled low-pass filter on background music (BGM cutoff at 650Hz) for the 1.8s duration, swelling back to full frequency on bullet time expiry.
4. **`sfx_monster_confused`:** Light comical metallic 'ding' over the stunned monster.

---

## 8. Wire Protocol Specification

### 8.1 Client-to-Server Messages (`C2S`)

```typescript
export const C2S = {
  // Existing messages
  JOIN_ROOM: "join-room",
  SELECT_ROLE: "select-role",
  SELECT_HERO: "select-hero",
  READY_TOGGLE: "ready-toggle",
  MOVE_COMMAND: "move-command",
  ACTIVATE_SKILL: "activate-skill",
  CHOOSE_UPGRADE: "choose-upgrade",
  SHOP_BUY: "shop-buy",
  GUARD_COMMAND: "guard-command",
  USE_POTION: "use-potion",
  PAUSE_TOGGLE: "pause-toggle",
  LEAVE_ROOM: "leave-room",

  // NEW: Dash / Flash Command
  DASH_COMMAND: "dash-command",
} as const;
```

#### Payload: `C2S.DASH_COMMAND`
```typescript
export interface DashCommandPayload {
  seq: number;       // Monotonically increasing client input sequence number
  dirX: number;      // Normalized aim direction X (-1.0 to 1.0)
  dirY: number;      // Normalized aim direction Y (-1.0 to 1.0)
  clientTime?: number; // Optional client timestamp for telemetry
}
```

#### Validation Rules:
1. `seq`: Must be integer > previous processed sequence number for this session (anti-replay).
2. `dirX, dirY`: Must be finite numbers with length $\sqrt{d_x^2 + d_y^2} \in [0.95, 1.05]$.
3. Hero State: Hero must exist, be alive (`hp > 0`), and not have buffs `stun` or `immobilize`.
4. Stamina Check: `player.staminaCharges >= 1`. If `< 1`, reject with `ErrorCode.INSUFFICIENT_FUNDS` (or `ErrorCode.NO_STAMINA`).

---

### 8.2 Server-to-Client Messages (`S2C`)

Combat events broadcast via `S2C.EVENT_COMBAT` include two new `kind` variants:

#### 1. Dash Flash Event (`kind: "dash_flash"`)
```typescript
export interface DashFlashEventPayload {
  kind: "dash_flash";
  sourceId: string;       // Hero entity id e.g. "hero-abc123"
  originX: number;        // Starting coordinate X
  originY: number;        // Starting coordinate Y
  destX: number;          // Teleported coordinate X
  destY: number;          // Teleported coordinate Y
  chargesRemaining: number; // Current stamina charges left
}
```

#### 2. Perfect Dodge Event (`kind: "perfect_dodge"`)
```typescript
export interface PerfectDodgeEventPayload {
  kind: "perfect_dodge";
  sourceId: string;       // Hero entity id e.g. "hero-abc123"
  targetId: string;       // Stunned monster entity id e.g. "monster-xyz"
  x: number;              // Location X of dodge
  y: number;              // Location Y of dodge
  timeScale: number;      // 0.25
  durationSec: number;    // 1.8
  stunDurationSec: number;// 2.2
}
```

---

## 9. Authoritative State Fields

### 9.1 `PlayerState` Schema Extensions (`packages/shared/src/schema/PlayerState.ts`)
```typescript
export class PlayerState extends Schema {
  // Existing fields ...

  /** Current available dash stamina charges (0 .. maxStaminaCharges). */
  @type("int8") staminaCharges = 2;

  /** Maximum stamina charge capacity determined by class/ascension. */
  @type("int8") maxStaminaCharges = 2;

  /** Progress toward next stamina charge (0.0 to 10.0 seconds). */
  @type("float32") staminaRechargeTimer = 0;
}
```

### 9.2 `RoomState` Schema Extensions (`packages/shared/src/schema/RoomState.ts`)
```typescript
export class RoomState extends Schema {
  // Existing fields ...

  /** Current world simulation time-dilation factor (1.0 = normal, 0.25 = bullet time). */
  @type("float32") timeScale = 1.0;

  /** Remaining duration of active bullet time in seconds. */
  @type("float32") bulletTimeTimer = 0.0;
}
```

### 9.3 `EntityState` Schema Extensions (`packages/shared/src/schema/EntityState.ts`)
```typescript
export class EntityState extends Schema {
  // Existing fields ...

  /** True while entity is inside dash invulnerability frames (0.25s). */
  @type("boolean") isInvulnerable = false;

  /** True while entity is confused by perfect dodge (displays '?' overhead). */
  @type("boolean") isConfused = false;
}
```

### 9.4 Server `RuntimeEntity` (`apps/server/src/state/Runtime.ts`)
```typescript
// Additions inside RuntimeEntity.stateData:
// - invulnerableUntil: number (authoritative tick counter)
// - confusedUntil: number (authoritative tick counter)
// - lastDashTick: number (authoritative tick counter)
```

---

## 10. Server Integration Plan

```
                   +----------------------------------+
                   | Client sends C2S.DASH_COMMAND    |
                   +----------------------------------+
                                    |
                                    v
                   +----------------------------------+
                   | MatchRoom.handleDashCommand()    |
                   | - Validate seq & direction       |
                   | - Check player.staminaCharges >= 1
                   +----------------------------------+
                                    |
                         [Stamina OK: charges--]
                                    |
                                    v
                   +----------------------------------+
                   | CombatSystem.executeDash()       |
                   | - 180px Raycast & Obstacle Clamp |
                   | - Set invulnerableUntil (+5 ticks)
                   | - Broadcast "dash_flash" event   |
                   +----------------------------------+
                                    |
                                    v
                   +----------------------------------+
                   | CombatSystem.checkPerfectDodge() |
                   | - Bullets CPA <= 0.18s?          |
                   | - Monster windup <= 0.18s?       |
                   | - Telegraph resolve <= 0.18s?    |
                   +----------------------------------+
                                    |
                      [YES: Within 0.18s Window]
                                    |
                                    v
                   +----------------------------------+
                   | CombatSystem.triggerBulletTime() |
                   | - room.state.timeScale = 0.25    |
                   | - room.state.bulletTimeTimer=1.8s|
                   | - Stun monster for 2.2 seconds   |
                   | - monster.confusedUntil = +44 tks|
                   | - Broadcast "perfect_dodge" event|
                   +----------------------------------+
```

### 10.1 `MatchRoom.ts` Integration
1. In `onCreate()`:
   ```typescript
   this.onMessage(C2S.DASH_COMMAND, (client, payload) => this.handleDashCommand(client, payload));
   ```
2. In `spawnHeroes()`:
   Initialize starting charges based on profession:
   ```typescript
   const classCap = this.config.staminaChargesForHero(player.heroClass);
   player.maxStaminaCharges = classCap;
   player.staminaCharges = classCap;
   player.staminaRechargeTimer = 0;
   ```
3. In `tick()`:
   Update stamina recharge and bullet time counters:
   ```typescript
   // 1. Bullet time countdown
   if (this.state.bulletTimeTimer > 0) {
     this.state.bulletTimeTimer = Math.max(0, this.state.bulletTimeTimer - ctx.dtSec);
     this.state.timeScale = this.state.bulletTimeTimer > 0 ? 0.25 : 1.0;
   } else {
     this.state.timeScale = 1.0;
   }

   // 2. Per-player stamina recharge (1 charge every 10 seconds)
   for (const player of this.state.players.values()) {
     if (player.staminaCharges < player.maxStaminaCharges) {
       player.staminaRechargeTimer += ctx.dtSec;
       if (player.staminaRechargeTimer >= 10.0) {
         player.staminaCharges = Math.min(player.maxStaminaCharges, player.staminaCharges + 1);
         player.staminaRechargeTimer = player.staminaCharges < player.maxStaminaCharges ? 0 : 0;
       }
     } else {
       player.staminaRechargeTimer = 0;
     }
   }
   ```
4. `handleDashCommand(client, payload)`:
   - Validates sequence and payload.
   - Decrements `player.staminaCharges -= 1`.
   - Delegates execution to `CombatSystem.executeDash(ctx, hero, dirX, dirY)`.

### 10.2 `CombatSystem.ts` Integration
```typescript
public executeDash(ctx: TickContext, hero: RuntimeEntity, dirX: number, dirY: number): void {
  const originX = hero.x;
  const originY = hero.y;

  // 1. Raycast 180px flash with obstacle collision
  const targetX = originX + dirX * 180;
  const targetY = originY + dirY * 180;
  const resolved = this.resolveFlashPosition(ctx.world, originX, originY, targetX, targetY, hero.radius);
  hero.x = resolved.x;
  hero.y = resolved.y;

  // 2. Apply 0.25s invulnerability (5 ticks at 20Hz)
  hero.stateData.invulnerableUntil = ctx.tick + Math.ceil(0.25 / ctx.dtSec);

  // 3. Broadcast dash flash event
  ctx.room.emitCombat({
    kind: "dash_flash",
    sourceId: hero.id,
    originX: Math.round(originX),
    originY: Math.round(originY),
    destX: Math.round(hero.x),
    destY: Math.round(hero.y),
  });

  // 4. Evaluate Perfect Dodge conditions
  const threat = this.detectImminentThreat(ctx, hero, originX, originY, 0.18);
  if (threat) {
    this.triggerPerfectDodge(ctx, hero, threat);
  }
}
```

---

## 11. Client Integration Plan

### 11.1 Keybindings in `GameScreen.ts`
```typescript
private onKeyDown = (e: KeyboardEvent) => {
  if (!this.active || e.repeat) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  this.pressedKeys.add(e.code);

  switch (e.code) {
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

    // ... other hotkeys
  }
};
```

### 11.2 HUD Stamina Pips in `GameScreen.ts`
Rendered directly beneath or adjacent to the HP bar in the top-left player dossier:
```html
<!-- Stamina Charge Diamond Pips -->
<div style="display:flex;align-items:center;gap:5px;margin-top:4px;">
  <span style="font-size:10px;font-weight:900;color:#f5c368;letter-spacing:1px;">STAMINA</span>
  <div style="display:flex;gap:4px;">
    ${Array.from({ length: me?.maxStaminaCharges ?? 2 }, (_, i) => {
      const isCharged = i < (me?.staminaCharges ?? 0);
      const isRecharging = i === (me?.staminaCharges ?? 0);
      const rechargePct = isRecharging ? Math.round(((me?.staminaRechargeTimer ?? 0) / 10.0) * 100) : 0;
      return `
        <div style="position:relative;width:14px;height:14px;background:#141a22;border:1.5px solid ${isCharged ? '#f5c368' : '#38424e'};transform:rotate(45deg);overflow:hidden;">
          ${isCharged ? `<div style="width:100%;height:100%;background:#f5c368;box-shadow:0 0 6px #f5c368;"></div>` : ''}
          ${isRecharging ? `<div style="position:absolute;bottom:0;left:0;width:100%;height:${rechargePct}%;background:rgba(245,195,104,0.45);"></div>` : ''}
        </div>
      `;
    }).join('')}
  </div>
  <span style="font-size:9.5px;color:#89a2b8;margin-left:4px;">[SPACE] 闪现</span>
</div>
```

### 11.3 Canvas & 3D Visual Rendering (`CanvasArena.ts` / `Dungeon3DScene.ts`)
1. **Bullet Time Visual Filter:**
   ```typescript
   if (room.state.bulletTimeTimer > 0) {
     const tProgress = room.state.bulletTimeTimer / 1.8;
     // Apply desaturation and chromatic aberration
     this.ctx.filter = `grayscale(${Math.round(70 * tProgress)}%) contrast(1.15)`;
   } else {
     this.ctx.filter = "none";
   }
   ```
2. **Floating '?' Above Stunned Monsters:**
   For all entities where `e.isConfused`:
   ```typescript
   const bounceY = Math.sin(this.t * 8) * 4;
   this.drawText("?", e.x, e.y - e.radius - 22 + bounceY, {
     font: "bold 18px EchoesSerif",
     color: "#f5c368",
     stroke: "#000",
     strokeWidth: 3
   });
   ```

---

## 12. Edge Cases, Security & Residual Risks

| Risk / Edge Case | Analysis & Mitigation |
|---|---|
| **Wall Glitching / Teleport Exploits** | **Mitigated:** Server raycasts the flash path against all circle obstacles and world boundaries. If intercepted, coordinates truncate to the tangent perimeter. Client never has movement authority. |
| **Packet Loss on Perfect Dodge** | **Mitigated:** The server is the sole arbiter of dodge detection. If the packet arrives with latency $\le 80\text{ms}$, server reconciles against projectile history buffer. |
| **Boss Stun Lock Abuse** | **Mitigated:** Boss units (`isBoss === true`) gain Stun Diminishing Returns: 1st stun = 2.2s, 2nd stun = 1.1s, subsequent stuns within 15s = stagger only (0.3s) without interrupting phase mechanics. |
| **Zero-Stamina Spam** | **Mitigated:** Client pre-checks stamina; server rejects non-conforming packets with `DUPLICATE_SEQ` / `RATE_LIMITED` rate limiting. |
| **Double Spacebar Bounce** | **Mitigated:** 0.05s server-side tick debounce ensures 1 physical press consumes exactly 1 charge. |

---

## 13. Acceptance Verification Checklist

- [x] Keybinding mapping: Spacebar performs Flash/Dash; `[P]` key toggles pause.
- [x] Warrior (2), Mage (1), Ranger (3), Assassin (3) stamina quotas configured and validated.
- [x] Stamina recharge: 1 charge recharges every 10 seconds.
- [x] Dash kinematics: 180px instant flash displacement with 0.25s invulnerability frames.
- [x] Perfect Dodge: triggers when dashing within 0.18s of monster attack or bullet.
- [x] Bullet Time: world simulation scales to 0.25x for 1.8 seconds.
- [x] Monster Stun: attacking monsters stunned for 2.2s with floating '?' overhead.
- [x] Screen FX: Chromatic aberration pulse, color desaturation, and 'PERFECT DODGE!' prompt.
- [x] Wire protocol, schemas, server tick integration, and client HUD fully documented.
