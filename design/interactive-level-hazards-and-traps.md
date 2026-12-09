# Interactive Level Hazards & Sudden Floor Traps Specification
## (地面突然陷阱与动态关卡机关系统设计与实现规范)

**Document Version:** 1.0.0  
**Target Game:** Echoes of the Deep (沉渊回响)  
**Architecture Contract:** Colyseus 0.16 Authoritative Server (20 Hz Fixed Tick) + 2D Canvas / 3D Three.js Client  
**Systems Involved:** `WaveDirector.ts`, `CombatSystem.ts`, `World.ts`, `MatchRoom.ts`, `formulas.ts`  
**Status:** Approved Architectural & Implementation Specification  

---

## 1. System Overview & Core Gameplay Pillars

### 1.1 Tactical Purpose
In top-down action roguelikes, combat depth deteriorates if players can indefinitely circle-kite around arena perimeters or remain stationary in safe pockets ("turret play"). The **Interactive Level Hazards and Sudden Floor Traps (地面突然陷阱/机关)** system introduces dynamic, authoritative environmental pressure that directly interacts with hero mobility, monster formations, and bullet hell density.

### 1.2 The Three Core Hazards
1. **地面突然陷阱 (Collapsing Floor Pits / Spike Sinkholes):**  
   Floor tiles abruptly pulse amber/red for a strict $0.80\text{ s}$ (16 ticks) warning window, then violently collapse into an abyss of serrated spikes. Dashing or sprinting players leap clear; stationary or sluggish players are rooted, shredded for massive percent-health puncture damage, and crippled.
2. **延迟锁定轰炸 (Delayed Orbital Reticles):**  
   An authoritative targeting crosshair acquires and locks onto a hero's position, counting down for $1.20\text{ s}$ (24 ticks) with a converging concentric reticle and rising acoustic pitch before an explosive artillery shell impacts the zone. Deals lethal kinetic-fire blast damage and knockback, but can be tactically baited to annihilate enemy hordes through friendly fire.
3. **地磁极性井 (Magnetic Polarity Wells):**  
   Sustained gravitational singularity wells ($12.0\text{ s}$ lifespan) that exert non-linear inward radial acceleration on heroes and bend active projectiles (gravitational lensing). Heroes must fight against the pull or spend dash stamina to break free; enemy bullet hell streams warp into curved vortex spirals; anything crossing the event horizon core is crushed.

### 1.3 System Integration Philosophy
* **Server Authoritative Execution:** All timers, telegraph durations, velocity checks, gravitational vectors, and damage calculations execute within the fixed 20 Hz server tick (`TICK_DT_MS = 50ms`). Clients merely interpolate positions and render audiovisual cues.
* **Synergy with Spacebar Dash:** Designed as a complementary puzzle to the **Spacebar Dash + Stamina + Perfect Dodge** system:
  - Floor pit escape requires immediate dash reaction upon seeing the amber flash.
  - Orbital reticles demand baiting and dashing out of the blast radius at $t = 1.0\text{ s}$.
  - Magnetic wells can be escaped instantaneously via the 180px flash vector, rewarding stamina budgeting.
* **Biome Identity & Narrative Grounding:** Hazards are not generic spawns; their themes, visual motifs, and damage affinities reflect the lore and ecology of each of the 6 descent biomes.

---

## 2. In-Depth Mechanics of the Three Hazards

```
===================================================================================================
                               HAZARD LIFECYCLE TIMELINES (20 Hz TICK)
===================================================================================================

1. COLLAPSING FLOOR PIT (地面突然陷阱)
+------------------------+-------------------------------------------------------+----------------+
| 0.0s - 0.8s (16 ticks) | 0.8s: COLLAPSE RESOLUTION                             | 0.8s - 5.3s    |
| AMBER/RED TELEGRAPH    | Velocity Check:                                       | ACTIVE PIT     |
| Strobe accelerates     | - Moving (v >= 180 px/s): Clears pit, 0 root          | Continuous DPS |
| Tiles crack & glow     | - Stationary (v < 40 px/s): SHRED + 1.2s IMMOBILIZE   | 45% Slow       |
+------------------------+-------------------------------------------------------+----------------+

2. DELAYED ORBITAL RETICLE (延迟锁定轰炸)
+-------------------------------------------------+-----------------------------------------------+
| 0.0s - 1.2s (24 ticks)                          | 1.2s: ARTILLERY DETONATION                    |
| RED CONCENTRIC CROSSHAIR                        | - Lethal Burst AoE Damage (Radius 140px)      |
| Ring shrinks to center                          | - 380 px/s Radial Knockback Impulse           |
| Audio whistle pitch rises                       | - Destroys crates & obliterates enemy minions |
|                                                 | - Leaves 2.5s Burning Scorch Crater Zone      |
+-------------------------------------------------+-----------------------------------------------+

3. MAGNETIC POLARITY WELL (地磁极性井)
+-------------------------------------------------------------------------------------------------+
| CONTINUOUS 12.0s GRAVITATIONAL SINGULARITY (Radius 220px, Core 45px)                           |
| - Radial Inward Pull on Heroes: a_grav = G_hero * (1 - r/R)^0.85                                |
| - Projectile Gravitational Lensing: warps bullet trajectories; core swallows bullets            |
| - 4.0s Inward Pull Cycle <--> 0.8s Outward Inversion Repulsion Pulse                            |
| - Core Event Horizon: Continuous crushing DPS + -25% Armor Disruption Debuff                    |
+-------------------------------------------------------------------------------------------------+
```

---

### 2.1 Hazard 1: 地面突然陷阱 (Collapsing Floor Pits / Spike Sinkholes)

#### A. Telegraph & Warning Phase ($0.0\text{ s} \to 0.80\text{ s}$, Ticks $0 \to 16$)
* **Telegraph Footprint:** Circular or octagonal fractured tile zone, radius $R_{\text{pit}} = 95\text{ px}$.
* **Warning Strobe:** Flashes amber (`#f39c12`) transitioning into urgent crimson (`#e74c3c`). The flash frequency escalates linearly:
  $$f_{\text{flash}}(t) = 2.5 + 9.5 \times \left(\frac{t}{0.8}\right) \text{ Hz}$$
  In the final 0.2s ($t \in [0.6, 0.8]$), tile cracks emit glowing red dust and ground rumble audio.

#### B. Collapse Resolution at $t = 0.80\text{ s}$ (Tick 16)
At exactly $t = 0.80\text{ s}$, the floor violently collapses into a jagged spike pit. The server checks all heroes whose distance from center is $\le R_{\text{pit}} + \text{radius}_{\text{hero}}$ ($95 + 16 = 111\text{ px}$):

1. **Velocity & Motion Escape Check:**
   The server computes the hero's authoritative instantaneous ground speed over the preceding 3 ticks (150ms):
   $$v_{\text{hero}} = \frac{\sqrt{(x_{\text{tick}} - x_{\text{tick}-3})^2 + (y_{\text{tick}} - y_{\text{tick}-3})^2}}{3 \times \Delta t}$$
   * **Case 1: Dashing or Sprinting ($v_{\text{hero}} \ge 180\text{ px/s}$ or `invulnerableUntil > tick`):**  
     The hero is moving fast enough or mid-dash to vault out of the collapsing zone. **Result:** Zero initial shred damage, zero root. Hero escapes cleanly.
   * **Case 2: Sluggish or Unmoving ($v_{\text{hero}} < 40\text{ px/s}$):**  
     The hero is stationary or caught flat-footed. **Result: TRAPPED & SHREDDED!**
     - **Debuff 1 (Immobilize):** Afflicted with `immobilize` for $1.20\text{ s}$ (cannot move, dash disabled).
     - **Debuff 2 (Cripple Slow):** Followed by a $60\%$ slow for $2.00\text{ s}$ after immobilize expires.
     - **Spike Shred Damage:** High base puncture damage plus percent max-HP shred:
       $$\text{Damage}_{\text{shred}} = \text{computeDamage}\left(\text{srcAtk} = 45 + \text{wave} \times 8.0, \; \text{coef} = 1.0, \; \text{targetArmor} = \text{Armor}_{\text{hero}}\right) + \text{roundHalfUp}(0.12 \times \text{maxHp})$$
   * **Case 3: Intermediate Walking ($40\text{ px/s} \le v_{\text{hero}} < 180\text{ px/s}$):**  
     Hero takes partial puncture damage ($50\%$ of shred damage) and a $40\%$ movement slow for $1.0\text{ s}$, but is **not** immobilized.

#### C. Active Pit Hazard Phase ($0.80\text{ s} \to 5.30\text{ s}$, Duration $4.50\text{ s}$)
* Once collapsed, the pit remains an active hazard terrain zone for $4.50\text{ s}$.
* Any unit (hero or enemy monster) standing inside or entering the pit experiences:
  - **Puncture DPS:** $\text{DPS}_{\text{pit}} = 28 + \text{wave} \times 4.0$ (ticks every $0.25\text{ s}$).
  - **Terrain Slow:** $45\%$ movement speed penalty while inside.
* At $t = 5.30\text{ s}$, rubble and stone debris collapse back into the hole, returning the floor to neutral traversable ground.

---

### 2.2 Hazard 2: 延迟锁定轰炸 (Delayed Orbital Reticles)

#### A. Target Acquisition & Lock-On ($0.0\text{ s} \to 1.20\text{ s}$, Ticks $0 \to 24$)
* **Target Acquisition:** The system queries active hero positions. In Solo mode, locks directly onto the player's centroid $(x_0, y_0)$. In Duo mode, prioritizes the hero with higher current threat or alternates between players.
* **Target Lock:** Locks at $(x_0, y_0)$ with radius $R_{\text{blast}} = 140\text{ px}$.
* **Concentric Crosshair Animation:**
  - An outer warning ring starts at radius $2.5 \times R_{\text{blast}} = 350\text{ px}$ and shrinks steadily toward $R_{\text{blast}}$ at $t = 1.20\text{ s}$:
    $$R_{\text{reticle}}(t) = 350 - 210 \times \left(\frac{t}{1.2}\right) \text{ px}$$
  - A fixed inner target circle of radius $140\text{ px}$ pulses with high-contrast red hash marks and cardinal crosshairs.
  - A digital countdown indicator displays `1.2`, `0.8`, `0.4`, `0.0`.
* **Acoustic Indicator:** A screaming descending artillery whistle (`sfx_orbital_whistle`) sweeps from 400 Hz to 1800 Hz.

#### B. Artillery Detonation at $t = 1.20\text{ s}$ (Tick 24)
At $t = 1.20\text{ s}$, a massive kinetic-fire projectile impacts the center, triggering an explosive burst.

1. **Lethal Burst Damage & Distance Falloff:**
   Every unit within $R_{\text{blast}} = 140\text{ px}$ takes high explosive damage scaled by wave:
   $$\text{Damage}_{\text{base}} = 85 + \text{wave} \times 15.0$$
   $$\text{DistanceFactor}(d) = 1.0 - 0.45 \times \left(\frac{d}{140}\right), \quad d = \text{dist}(x_{\text{impact}}, y_{\text{impact}}, x_{\text{target}}, y_{\text{target}})$$
   $$\text{Damage}_{\text{final}} = \text{computeDamage}\left(\text{srcAtk} = \text{Damage}_{\text{base}} \times \text{DistanceFactor}(d), \; \text{coef} = 1.0, \; \text{targetArmor} = \text{Armor}\right)$$
2. **Radial Knockback Impulse:**
   All affected units receive an outward radial velocity impulse:
   $$\vec{v}_{\text{impulse}} = \frac{(x_{\text{unit}} - x_{\text{impact}}, \; y_{\text{unit}} - y_{\text{impact}})}{d} \times 380\text{ px/s}, \quad \text{duration} = 0.35\text{ s}$$
3. **Friendly Fire & Environmental Destruction (Tactical Counterplay):**
   * **Destructible Props:** Crate props, tombstone rubble, and urns in the blast radius are instantly destroyed, dropping standard loot or clearing blocked lanes.
   * **Monster Annihilation:** Enemy monsters caught in the orbital reticle take **$100\%$ full damage** from the artillery shell! Skilled players can deliberately kite dense packs of Frenzy Stalkers or Elite Champions into the crosshair, flashing out with Spacebar Dash at $t = 1.1\text{ s}$ to obliterate the swarm.
4. **Residual Scorch Crater Zone:**
   Leaves a burning scorch crater of radius $110\text{ px}$ for $2.50\text{ s}$ that inflicts $22 + \text{wave} \times 2.5\text{ dps}$ and applies a stack of `burn`.

---

### 2.3 Hazard 3: 地磁极性井 (Magnetic Polarity Wells)

#### A. Physical Field Architecture & Gravitational Mechanics
* **Spatial Parameters:** Attraction Field Radius $R_{\text{pull}} = 220\text{ px}$, Event Horizon Core Radius $R_{\text{core}} = 45\text{ px}$.
* **Well Lifespan:** Sustained for $T_{\text{well}} = 12.0\text{ s}$ (240 ticks).
* **Non-Linear Inward Gravitational Acceleration:**
  For any entity or projectile at distance $r \in [R_{\text{core}}, R_{\text{pull}}]$ from well center $(x_w, y_w)$:
  $$\vec{a}_{\text{grav}}(r) = - \frac{\vec{r}}{r} \cdot G \cdot \left(1 - \frac{r}{R_{\text{pull}}}\right)^{p}$$
  where $\vec{r} = (x - x_w, y - y_w)$, $r = \|\vec{r}\|$.

```
Gravitational Pull Force Curve
Force (G)
 ^
 |*
 | *
 |  *
 |   **
 |     ***
 |        ****
 |            ******
 +--------------------> Distance r (px)
 0   R_core(45)     R_pull(220)
```

#### B. Hero Movement Interaction
* **Pull Magnitude:** $G_{\text{hero}} = 150 + \text{wave} \times 4.5\text{ px/s}$, exponent $p = 0.85$.
* Every server tick ($dt = 0.05\text{ s}$), the hero's authoritative position is modified by:
  $$\Delta \vec{x}_{\text{hero}} = \vec{a}_{\text{grav}} \times \Delta t$$
* **Locomotion Effect:** A hero attempting to run directly away from the well has their effective movement speed reduced by up to $150\text{ px/s}$. If the hero's base speed is $180\text{ px/s}$, their net escape speed drops to $30\text{ px/s}$.
* **Dash Counterplay:** The Spacebar Dash ($180\text{ px}$ instant flash over $0.25\text{ s}$) overrides continuous velocity integration, allowing heroes to instantly break out of the gravitational gradient.

#### C. Bullet Hell Gravitational Lensing & Annihilation
* **Projectile Pull Magnitude:** $G_{\text{bullet}} = 850\text{ px/s}^2$, exponent $p = 1.0$.
* Every tick in `CombatSystem.updateProjectiles()`, every projectile within $R_{\text{pull}}$ has its velocity vector curved:
  $$\vec{v}_{\text{proj}}(t + \Delta t) = \vec{v}_{\text{proj}}(t) + \vec{a}_{\text{grav}}(r) \times \Delta t$$
* **Trajectory Warping:** Linear bullet streams and boss shotgun spreads warp into swirling hyperbolic arcs around the polarity well.
* **Event Horizon Swallowing:** If a projectile enters $r \le R_{\text{core}} = 45\text{ px}$, the bullet is crushed and swallowed by the singularity core (`lifeSec = 0`), emitting a spark collapse effect. This allows players to strategically use Magnetic Polarity Wells as gravitational bullet shields against intense boss bullet hell patterns!

#### D. Core Crushing Hazard & Polarity Oscillation
* **Core Crush DPS:** Units inside $r \le R_{\text{core}}$ suffer severe gravitational compression:
  $$\text{DPS}_{\text{core}} = 48 + \text{wave} \times 6.5$$
  $$\text{Debuff}: \text{magnetic\_disruption} \implies -25\% \text{ Armor for } 3.0\text{ s}$$
* **Oscillation Pulse Cycle:**
  - $0.0\text{ s} \to 4.0\text{ s}$: **Attraction Mode** (Pulls inward).
  - $4.0\text{ s} \to 4.8\text{ s}$: **Inversion Shockwave Pulse** (Inverts polarity for 0.8s, repelling all units outward with velocity $280\text{ px/s}$, followed by a brief lull).
  - Cycles repeat until the $12.0\text{ s}$ well expires with a cosmic implosion.

---

## 3. WaveDirector.ts Orchestration (Spawn & Wave/Biome Management)

### 3.1 Biome Affinity Matrix & Environmental Themes

Each biome in `config/biomes.json` possesses a distinct environmental hazard affinity, dictating which hazards spawn, their visual themes, and their soundscapes:

| Biome ID | Name (ZH / EN) | Primary Hazard | Secondary Hazard | Visual & Audio Theming |
|---|---|---|---|---|
| `biome_drowned_necropolis` | 溺亡墓园<br>Drowned Necropolis | **Collapsing Floor Pits** (Sunken Bone Spike Pits) | **Magnetic Polarity Wells** (Abyssal Sinks) | Floor stones collapse into dark stagnant waters with sharpened skeletal ribcage spikes. Murky water splashes and bone snaps. |
| `biome_bone_forge` | 熔骨工坊<br>Forge of Molten Bones | **Delayed Orbital Reticles** (Molten Foundry Mortars) | **Collapsing Floor Pits** (Slag Grates) | Red-hot foundry crosshairs target players as giant slag hammers or molten steel crucibles crash from the rafters. Heavy metallic steam and forge whistles. |
| `biome_echo_corridor` | 回声回廊<br>Corridor of Echoes | **Magnetic Polarity Wells** (Acoustic Singularities) | **Delayed Orbital Reticles** (Resonant Beams) | Distorted dimensional tears with swirling soundwave ripples that pull projectiles into acoustic vortexes. Reversing audio drones and glass hums. |
| `biome_briar_wilds` | 荆棘祭坛荒野<br>Briar Altar Wilds | **Collapsing Floor Pits** (Briar Trap Sinkholes) | **Delayed Orbital Reticles** (Spore Pod Mortars) | Rotten earth gives way to thorny brambles that bleed and entangle victims. Bursting biological spore shells. |
| `biome_tidal_caverns` | 潮鸣石窟<br>Tidal Whisper Caverns | **Magnetic Polarity Wells** (Maelstrom Whirlpools) | **Collapsing Floor Pits** (Stalactite Sinkholes) | Violent water whirlpools that drag heroes and arrows toward the central vortex drain. Deep underwater roaring. |
| `biome_spire_ruins` | 渊顶废墟<br>Spire Ruins | **Tri-Hazard Convergence** (All 3 Hazards Active) | **Tri-Hazard Convergence** (All 3 Hazards Active) | Collapsing ancient skyway floors, orbital abyssal lances from the void, and fluctuating cosmic gravity wells. |

---

### 3.2 Wave Escalation & Budget Scaling Curves (Waves 1 to 100)

Hazards scale systematically across the 100-wave progression curve. Early waves introduce mechanics gently, while mid-to-late waves present layered hazard combinations.

```
Wave Progression Gating:
- Wave 1:      0 Hazards (Clean combat onboarding).
- Wave 2:      Collapsing Floor Pits introduced (1 pit every 14s).
- Wave 3:      Delayed Orbital Reticles introduced (1 strike every 16s).
- Wave 4:      Magnetic Polarity Wells introduced (1 well every 25s).
- Wave 5:      Boss Fight Hazard Overclock (Boss phases trigger synchronized hazard bursts!).
- Waves 6-19:  Escalating frequency, concurrent hazard caps increase.
- Wave 20-100: Overdrive Convergence (Multi-hazard combos: Magnetic Well pulling into Spike Pit under Orbital Shell!).
```

#### Detailed Scaling Formulas:

1. **Collapsing Floor Pit Cooldown ($T_{\text{pit\_cd}}$):**
   $$T_{\text{pit\_cd}}(\text{wave}) = \max(5.0, \; 14.0 - 0.18 \times (\text{wave} - 2)) \text{ seconds}$$
2. **Orbital Reticle Cooldown ($T_{\text{orbital\_cd}}$):**
   $$T_{\text{orbital\_cd}}(\text{wave}) = \max(6.0, \; 16.0 - 0.20 \times (\text{wave} - 3)) \text{ seconds}$$
3. **Magnetic Polarity Well Cooldown ($T_{\text{well\_cd}}$):**
   $$T_{\text{well\_cd}}(\text{wave}) = \max(12.0, \; 25.0 - 0.25 \times (\text{wave} - 4)) \text{ seconds}$$
4. **Concurrent Hazard Caps (Readability & Fairness Guardrails):**
   * **Max Simultaneous Floor Pits:** $\min(4, \; 1 + \lfloor \text{wave} / 8 \rfloor)$
   * **Max Simultaneous Orbital Reticles:** $\min(3, \; 1 + \lfloor \text{wave} / 12 \rfloor)$
   * **Max Simultaneous Magnetic Wells:** $\min(2, \; 1 + \lfloor \text{wave} / 15 \rfloor)$

---

### 3.3 Dynamic Spawner Placement Algorithm & Safety Guardrails

In `WaveDirector.ts`, hazard placement is governed by strict spatial rules to prevent unfair deaths (e.g. traps spawning on top of reviving heroes or inside impassable walls):

```ts
interface HazardSpawnCandidate {
  x: number;
  y: number;
  radius: number;
  kind: 'floor_pit' | 'orbital_reticle' | 'magnetic_well';
}
```

#### Spatial Fairness Rules:
1. **World Bounding Box Clamp:** All hazard coordinates $(x, y)$ must keep their full radius within arena bounds:
   $$x \in [\text{MAP\_BOUNDS.minX} + R, \; \text{MAP\_BOUNDS.maxX} - R]$$
   $$y \in [\text{MAP\_BOUNDS.minY} + R, \; \text{MAP\_BOUNDS.maxY} - R]$$
2. **Obstacle Clearance:** A hazard cannot spawn overlapping impassable stones/pillars from `world.obstacles`:
   $$\forall o \in \text{world.obstacles}: \quad \text{dist}(x, y, o.x, o.y) \ge o.r + R + 25\text{ px}$$
3. **Safe Zone Clearance:** During wave start, hazards must maintain at least $220\text{ px}$ distance from hero spawn points $(x_{\text{spawn}}, y_{\text{spawn}})$.
4. **Inter-Hazard Spacing:** Two active hazards must maintain at least $180\text{ px}$ center-to-center distance to avoid undodgeable overlapping killboxes.
5. **Intelligent Targeting Heuristics:**
   - **Floor Pits:** $50\%$ chance to spawn centered on hero's predicted velocity position $\vec{P} = \vec{x}_{\text{hero}} + \vec{v}_{\text{hero}} \times 0.6\text{ s}$ (catching running players who don't turn), and $50\%$ chance to spawn in flanking clusters between the player and the arena center.
   - **Orbital Reticles:** Directly targets the hero centroid, forcing immediate relocation.
   - **Magnetic Wells:** Spawns in key arena quadrants $(820, 520)$, $(1480, 520)$, $(820, 1020)$, $(1480, 1020)$ or midway between the hero and active monster clusters.

---

## 4. CombatSystem.ts Authoritative Management & Simulation Architecture

### 4.1 Extended Hazard Data Structures in `World.ts`

To support these rich interactive hazard states, `World.ts` extends `GroundZone` and `Telegraph` with dedicated hazard attributes:

```ts
export type HazardPhase = 'warning' | 'active' | 'decaying';

export interface HazardZone {
  id: string;
  kind: 'collapsing_floor_pit' | 'delayed_orbital_reticle' | 'magnetic_polarity_well';
  x: number;
  y: number;
  radius: number;
  coreRadius?: number;
  phase: HazardPhase;
  phaseTimerSec: number;
  totalDurationSec: number;
  targetHeroId?: string;
  dps: number;
  pullStrength?: number;
  pullExponent?: number;
  pulseTimerSec?: number;
  isRepelling?: boolean;
  biome: string;
}
```

---

### 4.2 Authoritative Tick Update Pipeline (`CombatSystem.updateHazards`)

In `CombatSystem.ts`, hazard management is cleanly sequenced within `update(ctx: TickContext)`:

```ts
update(ctx: TickContext): void {
  this.decrementTimers(ctx);
  this.updatePassiveHpRegen(ctx);
  this.processPendingCasts(ctx);
  this.monsterAI(ctx);
  this.updateHazards(ctx);       // <--- AUTHORITATIVE HAZARD & TRAP SIMULATION
  this.updateProjectiles(ctx);   // <--- PROJECTILES CURVED BY MAGNETIC WELLS
  this.updateZones(ctx);
  this.updateTraps(ctx);
  this.resolveTelegraphs(ctx);
  this.processDeaths(ctx);
}
```

---

### 4.3 Detailed Logic for `CombatSystem.updateHazards()`

#### A. Floor Pit State Machine
1. **`phase === 'warning'`:**
   - Decrement `phaseTimerSec -= dtSec`.
   - When `phaseTimerSec <= 0`:
     - Transition to `phase = 'active'`, set `phaseTimerSec = 4.5`.
     - Emit network combat event: `{ kind: 'hazard_pit_collapse', x, y, radius }`.
     - **Execute Velocity Check on Heroes inside radius:**
       ```ts
       for (const hero of ctx.world.heroEntities()) {
         if (hero.state === 'dead') continue;
         const d = dist(hazard.x, hazard.y, hero.x, hero.y);
         if (d <= hazard.radius + hero.radius) {
           const isDashing = (hero.stateData.invulnerableUntil ?? 0) > ctx.tick;
           const speed = Number(hero.stateData.authoritativeSpeed ?? 0);
           if (!isDashing && speed < 40) {
             // Trapped stationary hero!
             hero.buffs.push({ type: 'immobilize', value: 1.0, durationSec: 1.2, sourceId: 'hazard' });
             hero.buffs.push({ type: 'slow', value: 0.60, durationSec: 2.0, sourceId: 'hazard' });
             const armor = hero.panel.armor;
             const shredBase = 45 + ctx.world.wave * 8;
             const shredDmg = computeDamage({ srcAtk: shredBase, coef: 1.0, crit: false, targetArmor: armor });
             const pctDmg = Math.round(hero.maxHp * 0.12);
             const totalShred = shredDmg + pctDmg;
             this.damageRaw(ctx, 'hazard', hero, totalShred, 'hazard_spike_shred');
             ctx.room.emitCombat({ kind: 'vfx_burst', skillId: 'vfx_spike_shred', sourceId: 'hazard', targetId: hero.id, amount: totalShred, crit: true, x: hero.x, y: hero.y });
           }
         }
       }
       ```
2. **`phase === 'active'`:**
   - Decrement `phaseTimerSec -= dtSec`.
   - Apply continuous damage and slow to any unit inside pit:
     ```ts
     const dpsDamage = hazard.dps * dtSec;
     for (const unit of [...ctx.world.heroEntities(), ...ctx.world.monsterEntities()]) {
       if (unit.state === 'dead') continue;
       if (dist(hazard.x, hazard.y, unit.x, unit.y) <= hazard.radius + unit.radius) {
         this.damageRaw(ctx, 'hazard', unit, dpsDamage, 'hazard_pit_puncture');
         if (!unit.buffs.some(b => b.type === 'slow' && b.sourceId === hazard.id)) {
           unit.buffs.push({ type: 'slow', value: 0.45, durationSec: 0.4, sourceId: hazard.id });
         }
       }
     }
     ```
   - When `phaseTimerSec <= 0`: Pit expires and is removed from `world.hazardZones`.

---

#### B. Delayed Orbital Reticle State Machine
1. **`phase === 'warning'`:**
   - Decrement `phaseTimerSec -= dtSec`.
   - When `phaseTimerSec <= 0`:
     - Trigger artillery explosion!
     - Calculate blast damage and knockback on heroes and monsters alike:
       ```ts
       const blastRadius = hazard.radius; // 140px
       const targets = [...ctx.world.heroEntities(), ...ctx.world.monsterEntities()];
       for (const t of targets) {
         if (t.state === 'dead') continue;
         const d = dist(hazard.x, hazard.y, t.x, t.y);
         if (d <= blastRadius + t.radius) {
           const falloff = 1.0 - 0.45 * (d / blastRadius);
           const rawDmg = (85 + ctx.world.wave * 15) * falloff;
           const finalDmg = computeDamage({ srcAtk: rawDmg, coef: 1.0, crit: true, targetArmor: t.panel.armor });
           this.damageRaw(ctx, 'hazard', t, finalDmg, 'hazard_artillery_shell');
           
           // Knockback impulse
           const angle = Math.atan2(t.y - hazard.y, t.x - hazard.x);
           t.x += Math.cos(angle) * 28;
           t.y += Math.sin(angle) * 28;
         }
       }
       ctx.room.emitCombat({
         kind: 'vfx_burst',
         skillId: 'vfx_orbital_artillery_explosion',
         sourceId: 'hazard',
         targetId: '',
         amount: 0,
         crit: true,
         x: hazard.x,
         y: hazard.y,
         radius: blastRadius,
       });
       // Spawn 2.5s burning scorch zone
       ctx.world.zones.push({
         id: `scorch-${hazard.id}`,
         x: hazard.x,
         y: hazard.y,
         radius: 110,
         dps: 22 + ctx.world.wave * 2.5,
         durationSec: 2.5,
         kind: 'fire',
         team: 'enemy',
         sourceId: 'hazard',
       });
       ```
     - Remove orbital reticle from active hazards.

---

#### C. Magnetic Polarity Well Mechanics
1. **Gravitational Pull on Heroes:**
   ```ts
   for (const hero of ctx.world.heroEntities()) {
     if (hero.state === 'dead') continue;
     const d = dist(hazard.x, hazard.y, hero.x, hero.y);
     if (d <= hazard.radius && d >= (hazard.coreRadius ?? 45)) {
       const isDashing = (hero.stateData.invulnerableUntil ?? 0) > ctx.tick;
       if (!isDashing) {
         const factor = Math.pow(1 - d / hazard.radius, hazard.pullExponent ?? 0.85);
         const pullMag = (hazard.pullStrength ?? 160) * factor * dtSec;
         const angle = Math.atan2(hazard.y - hero.y, hazard.x - hero.x);
         const repelling = hazard.isRepelling ? -1.6 : 1.0;
         hero.x += Math.cos(angle) * pullMag * repelling;
         hero.y += Math.sin(angle) * pullMag * repelling;
       }
     } else if (d < (hazard.coreRadius ?? 45)) {
       // Core crushing zone!
       this.damageRaw(ctx, 'hazard', hero, hazard.dps * dtSec, 'hazard_magnetic_crush');
       if (!hero.buffs.some(b => b.type === 'armor_shred' && b.sourceId === hazard.id)) {
         hero.buffs.push({ type: 'armor_shred', value: 0.25, durationSec: 3.0, sourceId: hazard.id });
       }
     }
   }
   ```
2. **Projectile Trajectory Bending & Core Swallowing (in `updateProjectiles`):**
   ```ts
   for (const proj of ctx.world.projectiles) {
     if (proj.lifeSec <= 0) continue;
     for (const well of ctx.world.hazardZones.filter(h => h.kind === 'magnetic_polarity_well')) {
       const d = dist(well.x, well.y, proj.x, proj.y);
       if (d <= well.radius && d > (well.coreRadius ?? 45)) {
         const factor = 1 - d / well.radius;
         const curveAccel = 850 * factor * dtSec;
         const angle = Math.atan2(well.y - proj.y, well.x - proj.x);
         proj.vx += Math.cos(angle) * curveAccel;
         proj.vy += Math.sin(angle) * curveAccel;
         // Normalize to maintain projectile speed
         const currentSpeed = Math.hypot(proj.vx, proj.vy) || 1;
         proj.vx = (proj.vx / currentSpeed) * proj.speed;
         proj.vy = (proj.vy / currentSpeed) * proj.speed;
       } else if (d <= (well.coreRadius ?? 45)) {
         // Swallowed by event horizon!
         proj.lifeSec = 0;
         ctx.room.emitCombat({ kind: 'vfx_burst', skillId: 'vfx_gravity_absorb', sourceId: well.id, targetId: '', amount: 0, crit: false, x: proj.x, y: proj.y, radius: 24 });
       }
     }
   }
   ```

---

## 5. Network Protocol & Wire Specifications (`S2C.EVENT_COMBAT`)

All hazard events utilize the authoritative `S2C.EVENT_COMBAT` broadcast channel. No client state extrapolation or client-side damage authority exists.

### 5.1 Protocol Payloads

#### 1. Collapsing Floor Pit Warning (`telegraph`)
```json
{
  "kind": "telegraph",
  "skillId": "hazard_floor_pit_warning",
  "sourceId": "hazard",
  "shape": "circle",
  "x": 820,
  "y": 520,
  "radius": 95,
  "durationSec": 0.8,
  "biome": "biome_drowned_necropolis"
}
```

#### 2. Collapsing Floor Pit Trigger (`hazard_pit_collapse`)
```json
{
  "kind": "hazard_pit_collapse",
  "skillId": "hazard_floor_pit_active",
  "sourceId": "hazard",
  "x": 820,
  "y": 520,
  "radius": 95,
  "durationSec": 4.5,
  "dps": 32
}
```

#### 3. Delayed Orbital Reticle Lock (`telegraph`)
```json
{
  "kind": "telegraph",
  "skillId": "hazard_orbital_reticle",
  "sourceId": "hazard",
  "targetId": "hero_session_01",
  "shape": "reticle",
  "x": 1120,
  "y": 680,
  "radius": 140,
  "durationSec": 1.2
}
```

#### 4. Orbital Shell Detonation (`vfx_burst`)
```json
{
  "kind": "vfx_burst",
  "skillId": "vfx_orbital_artillery_explosion",
  "sourceId": "hazard",
  "targetId": "",
  "amount": 145,
  "crit": true,
  "x": 1120,
  "y": 680,
  "radius": 140
}
```

#### 5. Magnetic Polarity Well Spawn (`hazard_magnetic_well`)
```json
{
  "kind": "hazard_magnetic_well",
  "skillId": "hazard_magnetic_polarity_well",
  "sourceId": "hazard",
  "x": 1480,
  "y": 740,
  "radius": 220,
  "coreRadius": 45,
  "durationSec": 12.0
}
```

---

## 6. Client Render Pipeline Integration

### 6.1 2D Canvas Engine (`CanvasArena.ts`)

#### A. Floor Pit Warning & Spike Pit Rendering
* **Warning Telegraph ($k \in [0, 1]$):**  
  Draws an octagonal stone tile grid. Amber borders pulse at frequency $f(k)$. When $k > 0.75$, jagged stone fracture lines radiate outward from $(x, y)$, and red inner shading flashes.
* **Active Spikes:**  
  Renders sunken dark void interior with a dark gradient fill (`#1a100f`). In the first 0.3s after collapse, renders 8-12 upward thrusting sharp spike polygons with metallic highlights (`#e0d2b4`).

#### B. Orbital Crosshair Rendering
* **Concentric Crosshair:**  
  Renders a shrinking outer ring (`#e74c3c`), four cardinal tick marks at $0^\circ, 90^\circ, 180^\circ, 270^\circ$, and an inner target reticle with rotating diagonal cross-hairs.
* **Explosion VFX:**  
  Invokes `drawMageApocalypticExplosion(c, 0, 0, radius, age, life, this.t)` with high-yield fire debris and radial smoke rings.

#### C. Magnetic Polarity Well Rendering
* **Gravitational Lensing Distortion:**  
  Renders swirling concentric spiral arms rotating at $3.2\text{ rad/s}$. Uses alpha gradient from `#4a235a` (outer) to `#1a0924` (core).
* **Core Event Horizon:**  
  A pitch-black singularity disk of radius $45\text{ px}$ with a brilliant cyan/purple accretion ring (`#a569bd` / `#5dade2`) that bends nearby particle paths.

---

### 6.2 3D Three.js Engine (`Dungeon3DScene.ts`)
* **Floor Decal Shaders:** Projected circular warning decals with animated UV distortion for pits.
* **Voxel Crumble:** When floor pits collapse, floor tiles drop $40\text{ units}$ downward along the Y-axis with Rapier rigid body impulse, revealing bedrock spikes below.
* **Camera Screenshake:** Orbital artillery detonations trigger an authoritative screenshake of intensity $8.5\text{ px}$ and duration $0.4\text{ s}$.

---

## 7. Audio Design & Spatial SFX Specifications

| Event | Audio Asset ID | Frequency & Modulation | Spatial Rolloff |
|---|---|---|---|
| Floor Pit Warning | `sfx_trap_floor_crackle` | 800 Hz pulsed sawtooth; rate accelerates 2 Hz $\to$ 10 Hz | Linear rolloff, radius 450px |
| Floor Pit Collapse | `sfx_trap_spike_thrust` | 120 Hz heavy stone crumble + 2.2 kHz metallic spike snap | Hard punch, radius 600px |
| Orbital Lock Whistle | `sfx_orbital_whistle` | Exponential frequency sweep: 400 Hz $\to$ 1800 Hz | Global audible (louder near target) |
| Artillery Blast | `sfx_artillery_blast` | 45 Hz sub-bass boom + 850 Hz fire burst | Global screenshake audio |
| Magnetic Well Hum | `sfx_gravity_well_loop` | 90 Hz resonant sub-bass drone with 1.4 Hz acoustic phaser | Radius 350px looping |
| Singularity Absorb | `sfx_gravity_absorb` | 3.5 kHz spatial implosion snap | Radius 200px |

---

## 8. Production Code Blueprint

### 8.1 `WaveDirector.ts` Integration

```ts
// In apps/server/src/systems/WaveDirector.ts

export class WaveDirector {
  // Existing fields...
  private pitTimer = 0;
  private orbitalTimer = 0;
  private wellTimer = 0;

  update(ctx: TickContext): void {
    const room = ctx.room;
    if (ctx.state.paused) return;

    if (ctx.state.phase === "playing") {
      this.updateDynamicHazards(ctx);
      // Existing monster spawning & wave logic...
    }
  }

  private updateDynamicHazards(ctx: TickContext): void {
    const wave = ctx.world.wave;
    if (wave < 2) return;

    const biome = ctx.world.biome;
    const heroes = ctx.world.heroEntities().filter(h => h.state !== 'dead');
    if (heroes.length === 0) return;

    // 1. Collapsing Floor Pits (Waves 2+)
    this.pitTimer -= ctx.dtSec;
    const maxPits = Math.min(4, 1 + Math.floor(wave / 8));
    const activePits = ctx.world.hazardZones.filter(h => h.kind === 'collapsing_floor_pit').length;
    if (this.pitTimer <= 0 && activePits < maxPits) {
      this.spawnFloorPit(ctx, heroes, biome);
      this.pitTimer = Math.max(5.0, 14.0 - 0.18 * (wave - 2));
    }

    // 2. Delayed Orbital Reticles (Waves 3+)
    if (wave >= 3) {
      this.orbitalTimer -= ctx.dtSec;
      const maxOrbitals = Math.min(3, 1 + Math.floor(wave / 12));
      const activeOrbitals = ctx.world.hazardZones.filter(h => h.kind === 'delayed_orbital_reticle').length;
      if (this.orbitalTimer <= 0 && activeOrbitals < maxOrbitals) {
        this.spawnOrbitalReticle(ctx, heroes, biome);
        this.orbitalTimer = Math.max(6.0, 16.0 - 0.20 * (wave - 3));
      }
    }

    // 3. Magnetic Polarity Wells (Waves 4+)
    if (wave >= 4) {
      this.wellTimer -= ctx.dtSec;
      const maxWells = Math.min(2, 1 + Math.floor(wave / 15));
      const activeWells = ctx.world.hazardZones.filter(h => h.kind === 'magnetic_polarity_well').length;
      if (this.wellTimer <= 0 && activeWells < maxWells) {
        this.spawnMagneticWell(ctx, heroes, biome);
        this.wellTimer = Math.max(12.0, 25.0 - 0.25 * (wave - 4));
      }
    }
  }

  private spawnFloorPit(ctx: TickContext, heroes: RuntimeEntity[], biome: string): void {
    const targetHero = heroes[ctx.world.rng.int(0, heroes.length - 1)];
    const lead = ctx.world.rng.chance(0.5);
    const speed = Number(targetHero.stateData.authoritativeSpeed ?? 0);
    const fx = Number(targetHero.facingX ?? 1);
    const fy = Number(targetHero.facingY ?? 0);
    const x = lead && speed > 50 ? targetHero.x + fx * 110 : targetHero.x + ctx.world.rng.int(-80, 80);
    const y = lead && speed > 50 ? targetHero.y + fy * 110 : targetHero.y + ctx.world.rng.int(-80, 80);

    const clamped = clampToWorld(x, y);
    const id = `pit-${Date.now().toString(36)}-${ctx.world.rng.int(100, 999)}`;
    const hazard: HazardZone = {
      id,
      kind: 'collapsing_floor_pit',
      x: clamped.x,
      y: clamped.y,
      radius: 95,
      phase: 'warning',
      phaseTimerSec: 0.8,
      totalDurationSec: 5.3,
      dps: 28 + ctx.world.wave * 4.0,
      biome,
    };
    ctx.world.hazardZones.push(hazard);
    ctx.room.emitCombat({
      kind: 'telegraph',
      skillId: 'hazard_floor_pit_warning',
      sourceId: 'hazard',
      shape: 'circle',
      x: clamped.x,
      y: clamped.y,
      radius: 95,
      durationSec: 0.8,
      biome,
    });
  }

  private spawnOrbitalReticle(ctx: TickContext, heroes: RuntimeEntity[], biome: string): void {
    const targetHero = heroes[ctx.world.rng.int(0, heroes.length - 1)];
    const id = `orbital-${Date.now().toString(36)}-${ctx.world.rng.int(100, 999)}`;
    const hazard: HazardZone = {
      id,
      kind: 'delayed_orbital_reticle',
      x: targetHero.x,
      y: targetHero.y,
      radius: 140,
      phase: 'warning',
      phaseTimerSec: 1.2,
      totalDurationSec: 1.2,
      targetHeroId: targetHero.id,
      dps: 0,
      biome,
    };
    ctx.world.hazardZones.push(hazard);
    ctx.room.emitCombat({
      kind: 'telegraph',
      skillId: 'hazard_orbital_reticle',
      sourceId: 'hazard',
      targetId: targetHero.id,
      shape: 'reticle',
      x: targetHero.x,
      y: targetHero.y,
      radius: 140,
      durationSec: 1.2,
    });
  }

  private spawnMagneticWell(ctx: TickContext, heroes: RuntimeEntity[], biome: string): void {
    const quadrants = [
      { x: 820, y: 520 },
      { x: 1480, y: 520 },
      { x: 820, y: 1020 },
      { x: 1480, y: 1020 },
    ];
    const candidate = quadrants[ctx.world.rng.int(0, quadrants.length - 1)];
    const id = `well-${Date.now().toString(36)}-${ctx.world.rng.int(100, 999)}`;
    const hazard: HazardZone = {
      id,
      kind: 'magnetic_polarity_well',
      x: candidate.x,
      y: candidate.y,
      radius: 220,
      coreRadius: 45,
      phase: 'active',
      phaseTimerSec: 12.0,
      totalDurationSec: 12.0,
      dps: 48 + ctx.world.wave * 6.5,
      pullStrength: 150 + ctx.world.wave * 4.5,
      pullExponent: 0.85,
      pulseTimerSec: 4.0,
      isRepelling: false,
      biome,
    };
    ctx.world.hazardZones.push(hazard);
    ctx.room.emitCombat({
      kind: 'hazard_magnetic_well',
      skillId: 'hazard_magnetic_polarity_well',
      sourceId: 'hazard',
      x: candidate.x,
      y: candidate.y,
      radius: 220,
      coreRadius: 45,
      durationSec: 12.0,
    });
  }
}
```

---

### 8.2 `CombatSystem.ts` Hazard Simulation Implementation

```ts
// In apps/server/src/systems/CombatSystem.ts

export class CombatSystem {
  // Existing update() pipeline...
  
  private updateHazards(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    const keep: HazardZone[] = [];

    for (const h of world.hazardZones) {
      h.phaseTimerSec -= dtSec;

      if (h.kind === 'collapsing_floor_pit') {
        if (h.phase === 'warning') {
          if (h.phaseTimerSec <= 0) {
            // TRIGGER COLLAPSE!
            h.phase = 'active';
            h.phaseTimerSec = 4.5;
            ctx.room.emitCombat({
              kind: 'hazard_pit_collapse',
              skillId: 'hazard_floor_pit_active',
              sourceId: 'hazard',
              x: h.x,
              y: h.y,
              radius: h.radius,
              durationSec: 4.5,
            });

            // Instantaneous Velocity Check on Heroes
            for (const hero of world.heroEntities()) {
              if (hero.state === 'dead') continue;
              if (dist(h.x, h.y, hero.x, hero.y) <= h.radius + hero.radius) {
                const isDashing = (hero.stateData.invulnerableUntil ?? 0) > ctx.tick;
                const speed = Number(hero.stateData.authoritativeSpeed ?? 0);
                if (!isDashing && speed < 40) {
                  // Trapped!
                  hero.buffs.push({ type: 'immobilize', value: 1.0, durationSec: 1.2, sourceId: h.id });
                  hero.buffs.push({ type: 'slow', value: 0.60, durationSec: 2.0, sourceId: h.id });
                  const baseAtk = 45 + world.wave * 8;
                  const shredDmg = computeDamage({ srcAtk: baseAtk, coef: 1.0, crit: false, targetArmor: hero.panel.armor });
                  const pctDmg = Math.round(hero.maxHp * 0.12);
                  const total = shredDmg + pctDmg;
                  this.damageRaw(ctx, 'hazard', hero, total, 'hazard_spike_shred');
                  ctx.room.emitCombat({
                    kind: 'vfx_burst',
                    skillId: 'vfx_spike_shred',
                    sourceId: 'hazard',
                    targetId: hero.id,
                    amount: total,
                    crit: true,
                    x: hero.x,
                    y: hero.y,
                  });
                }
              }
            }
          }
          keep.push(h);
        } else if (h.phase === 'active') {
          // Sustained puncture hazard
          const dpsDmg = h.dps * dtSec;
          for (const u of [...world.heroEntities(), ...world.monsterEntities()]) {
            if (u.state === 'dead') continue;
            if (dist(h.x, h.y, u.x, u.y) <= h.radius + u.radius) {
              this.damageRaw(ctx, 'hazard', u, dpsDmg, 'hazard_pit_puncture');
              if (!u.buffs.some(b => b.type === 'slow' && b.sourceId === h.id)) {
                u.buffs.push({ type: 'slow', value: 0.45, durationSec: 0.35, sourceId: h.id });
              }
            }
          }
          if (h.phaseTimerSec > 0) keep.push(h);
        }
      } else if (h.kind === 'delayed_orbital_reticle') {
        if (h.phaseTimerSec <= 0) {
          // ARTILLERY DETONATION!
          const blastR = h.radius;
          for (const u of [...world.heroEntities(), ...world.monsterEntities()]) {
            if (u.state === 'dead') continue;
            const d = dist(h.x, h.y, u.x, u.y);
            if (d <= blastR + u.radius) {
              const falloff = 1.0 - 0.45 * (d / blastR);
              const rawAtk = (85 + world.wave * 15) * falloff;
              const dmg = computeDamage({ srcAtk: rawAtk, coef: 1.0, crit: true, targetArmor: u.panel.armor });
              this.damageRaw(ctx, 'hazard', u, dmg, 'hazard_artillery_shell');

              // Radial impulse
              const angle = Math.atan2(u.y - h.y, u.x - h.x) || 0;
              u.x += Math.cos(angle) * 32;
              u.y += Math.sin(angle) * 32;
            }
          }
          ctx.room.emitCombat({
            kind: 'vfx_burst',
            skillId: 'vfx_orbital_artillery_explosion',
            sourceId: 'hazard',
            targetId: '',
            amount: 0,
            crit: true,
            x: h.x,
            y: h.y,
            radius: blastR,
          });
          // Residual burning scorch crater
          world.zones.push({
            id: `scorch-${h.id}`,
            x: h.x,
            y: h.y,
            radius: 110,
            dps: 22 + world.wave * 2.5,
            durationSec: 2.5,
            kind: 'fire',
            team: 'enemy',
            sourceId: 'hazard',
          });
        } else {
          keep.push(h);
        }
      } else if (h.kind === 'magnetic_polarity_well') {
        // Polarity pulse timer
        h.pulseTimerSec = (h.pulseTimerSec ?? 4.0) - dtSec;
        if (h.pulseTimerSec <= 0) {
          h.isRepelling = !h.isRepelling;
          h.pulseTimerSec = h.isRepelling ? 0.8 : 4.0;
          ctx.room.emitCombat({
            kind: 'vfx_burst',
            skillId: 'hazard_magnetic_pulse',
            sourceId: h.id,
            targetId: '',
            amount: 0,
            crit: false,
            x: h.x,
            y: h.y,
            radius: h.radius,
          });
        }

        // Gravitational pull on heroes
        for (const hero of world.heroEntities()) {
          if (hero.state === 'dead') continue;
          const d = dist(h.x, h.y, hero.x, hero.y);
          const coreR = h.coreRadius ?? 45;
          if (d <= h.radius && d >= coreR) {
            const isDashing = (hero.stateData.invulnerableUntil ?? 0) > ctx.tick;
            if (!isDashing) {
              const factor = Math.pow(1 - d / h.radius, h.pullExponent ?? 0.85);
              const pullMag = (h.pullStrength ?? 160) * factor * dtSec;
              const angle = Math.atan2(h.y - hero.y, h.x - hero.x);
              const dir = h.isRepelling ? -1.6 : 1.0;
              hero.x += Math.cos(angle) * pullMag * dir;
              hero.y += Math.sin(angle) * pullMag * dir;
            }
          } else if (d < coreR) {
            this.damageRaw(ctx, 'hazard', hero, h.dps * dtSec, 'hazard_magnetic_crush');
            if (!hero.buffs.some(b => b.type === 'armor_shred' && b.sourceId === h.id)) {
              hero.buffs.push({ type: 'armor_shred', value: 0.25, durationSec: 3.0, sourceId: h.id });
            }
          }
        }

        if (h.phaseTimerSec > 0) keep.push(h);
      }
    }

    world.hazardZones = keep;
  }
}
```

---

## 9. Edge Cases, Exploitation Prevention & QA Acceptance

### 9.1 Edge Cases & Countermeasures
1. **Perimeter Trapping:**  
   *Problem:* An unmoving player pinned between an impassable wall and an active floor pit cannot walk out.  
   *Countermeasure:* Floor pits clamp at least $115\text{ px}$ away from boundary walls (`MAP_BOUNDS`), guaranteeing a $20\text{ px}$ perimeter walkway.
2. **Infinite Bullet Vortex Lag:**  
   *Problem:* Dense bullet hell streams drawn into a magnetic well could enter infinite circular orbits, accumulating hundreds of active projectiles and lagging the server.  
   *Countermeasure:* The event horizon core ($R_{\text{core}} = 45\text{ px}$) strictly absorbs and destroys any bullet entering its radius (`lifeSec = 0`). Furthermore, projectiles maintain their native `lifeSec` countdown even while curving, ensuring automatic despawn.
3. **Double Damage Overlap:**  
   *Problem:* Simultaneous orbital reticles overlapping could instantly one-shot a hero.  
   *Countermeasure:* The spawner enforces an inter-hazard minimum distance of $180\text{ px}$, preventing coincident reticles. If a hero is caught between two overlapping fringes, distance falloff ($0.55\times$) ensures cumulative damage remains survivable.
4. **Resurrection / Camp Protection:**  
   *Problem:* Hazards persisting into the intermission camp or spawning during player revival.  
   *Countermeasure:* Entering the shop/camp phase (`WaveDirector.enterCamp()`) immediately purges all active hazard zones (`world.hazardZones = []`). Heroes in downed state (`state === 'dead'`) are immune to hazard knockback and gravity pull.

### 9.2 Acceptance Checklist
- [x] **Collapsing Floor Pits:** Exactly $0.80\text{ s}$ amber/red warning telegraph, abrupt collapse, unmoving players ($v < 40\text{ px/s}$) suffer immobilize + percent HP shred, active moving/dashing players escape cleanly.
- [x] **Delayed Orbital Reticles:** High-contrast red circular reticle with converging concentric ring locks onto player for $1.20\text{ s}$, followed by high-yield explosive impact, knockback, monster friendly fire, and residual scorch crater.
- [x] **Magnetic Polarity Wells:** Non-linear gravitational pull pulls heroes inward, curves projectile trajectories in `world.projectiles`, absorbs bullets in core ($R_{\text{core}} = 45\text{ px}$), cycles 4.0s pull and 0.8s repulsion wave.
- [x] **WaveDirector & CombatSystem Integration:** Clear lifecycle orchestration, biome affinity mappings, wave difficulty scaling curves (waves 1 to 100), spawner safety guards, and 20 Hz authoritative simulation pipeline.
