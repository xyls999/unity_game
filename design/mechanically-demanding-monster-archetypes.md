# Mechanically Demanding Monster Archetypes Specification

**Document Version:** 1.0.0  
**Target Game:** Echoes of the Deep (深渊回响)  
**System Architecture:** Colyseus 0.16 Authoritative Server (20 Hz) + 2D Canvas / 3D Three.js Client  
**Configuration Targets:** `config/monsters.json`, `config/skills.json`, `config/waves.json`  
**Status:** Approved Mechanical Design & Production Specification  

---

## 1. Executive Summary & Design Philosophy

### 1.1 The Combat Paradigm Shift
Traditional action RPG / horde-survivor mobs often devolve into stat-checking bullet sponges where difficulty is artificially inflated through pure HP scaling and DPS density. In **Echoes of the Deep**, high-tier wave progression demands **kinetic literacy** and **rhythm defense**:
1. **Telegraph Literacy over Random Panic:** Every lethal attack provides an unmistakable multi-stage audiovisual cue (contracting geometric HUD reticles, dotted-to-solid laser sight states, directional skid lanes, or runic mandalas).
2. **Deterministic Risk / Reward Windows:** Every signature threat possesses an explicit **Parry Window (Right-Click Guard, 0.35s – 0.38s)** and an explicit **Perfect Dodge Window (Spacebar Flash, 0.18s)**.
3. **Punishing Execution vs. Decisive Turning Points:** A failed defense against an executioner or sniper is devastating, but a successful parry or dodge completely shatters the monster's poise, turns their own ballistic energy against them, or exposes a catastrophic vulnerability.

---

## 2. Archetype 1: 延迟红圈处决怪 (Guillotine Executioner)

### 2.1 Profile & Visual Identity
* **Internal ID:** `enemy_guillotine_executioner`
* **Name:** 巨刃处决者 (Guillotine Executioner)
* **AI Archetype:** `delayed-executioner`
* **Linked Biomes:** `biome_drowned_necropolis`, `biome_bone_forge`, `biome_spire_ruins`
* **Visual Appearance:** A towering, iron-masked headsman dragging a massive cleaver blade that scrapes sparks along stone flagstones. Imposing physical silhouette with thick rusted chains wrapped around shoulders.

### 2.2 Exact Panel Stats

| Stat Attribute | Baseline Value | Units | Design Rationale |
|---|---|---|---|
| **Base HP** (`baseHp`) | **160** | HP | Sub-elite bruiser; survives 10–14 standard hero swings without upgrades. |
| **Attack Power** (`atk`) | **28** | ATK | Base attack. Execution cleave multiplies this by $2.8\times = \mathbf{78.4}$ raw damage. |
| **Movement Speed** (`speed`) | **85** | px/s | Deliberate, menacing stalk; slow enough to kite, fast enough to corner trapped players. |
| **Armor Rating** (`armor`) | **4** | Armor | Heavy iron plates (~6.25% damage mitigation via $\frac{60}{60+4}$). |
| **Attack Range** (`range`) | **95** | px | Extended melee strike reach of the colossal execution blade. |
| **Collision Radius** (`radius`) | **18** | px | Broad physical obstacle; blocks narrow crypt choke points. |
| **Base Poise** (`poise`) | **100** | Poise | Unstoppable hyper-armor during windup; immune to light stagger and interrupts. |
| **Commander Cost** (`cost`) | **32** | Gold | Premium heavy line-breaker in RTS Commander mode. |
| **Drops** (`drops`) | Gold: 12, Exp: 22, Special: 15% (`cycle_fragment`) | High economic reward for executing clean parries. |

### 2.3 Mechanical Sequence & Contracting Reticle Dynamics
The Executioner initiates its sequence when within $110\text{px}$ of an aggroed hero:

```
Guillotine Reticle Lifecycle (1.20s Total):
[0.00s ----------------------- 1.00s] [1.00s --------- 1.20s] | 1.20s Impact
   Tracking & Contraction Phase           Locked Warning          Execution Cleave
   Amber Reticle Shrinks: 2.1x -> 1.0x    Snaps, Flashes Red      Cataclysmic Strike
                                          [--- 0.35s Parry ---]
                                                [0.18s Dodge -]
```

1. **Phase 1: Tracking & Contraction ($t = 0.00\text{s} \to 1.00\text{s}$):**
   * Reticle begins at $2.1\times$ radius ($r = 134\text{px}$) and contracts down to $1.0\times$ ($r = 64\text{px}$) tracking the hero's ground position.
   * Rendered via `drawLockOnExecutionReticle`: rotating segmented outer dial with 16 indexing notches and 4 cardinal clamp brackets (`#f59e0b` amber warning).
2. **Phase 2: Ground Anchor & Lock-Snap ($t = 1.00\text{s} \to 1.20\text{s}$):**
   * Reticle coordinates snap and freeze on the ground.
   * Color shifts instantaneously to searing crimson (`#ff003c`) with rapid $48\text{Hz}$ micro-vibrations.
3. **Phase 3: Cataclysmic Impact ($t = 1.20\text{s}$):**
   * The Executioner slams the blade downward, creating a ground-fracture crater and radial shockwave (`vfx_skl_enemy_executioner_guillotine_strike_hit`).

### 2.4 Parry & Dodge Interaction Specification

* **Right-Click Guard / Parry Window ($t \in [0.85\text{s}, 1.20\text{s}]$, 0.35s / 7 ticks):**
  * **Success Outcome (Perfect Parry):**
    * 100% damage negated (`damage = 0`).
    * Emits `vfx_crown_parry` with deafening heavy anvil strike SFX (`sfx_shield_parry_anvil`).
    * **Poise Shatter (破韧硬直):** The Executioner is deflected backward $40\text{px}$, suffering a **2.5-second Hard Stun** (`lockedUntil`, `brokenUntil`), during which all incoming attacks deal $+50\%$ critical damage.
  * **Frontal Ordinary Block:**
    * Hero mitigates 70% damage, but suffers $120\text{px}$ guard pushback and a 1-pip stamina penalty.
* **Spacebar Flash / Dodge Window ($t \in [1.02\text{s}, 1.20\text{s}]$, 0.18s / 3.6 ticks):**
  * **Success Outcome (Perfect Dodge):**
    * Triggers **Bullet Time (1.8s, 0.25x world speed dilation)**.
    * Hero gains $0.25\text{s}$ invulnerability frames and flashes $180\text{px}$ behind the Executioner.
    * **Ground Pin Stun:** The executioner blade embeds deep into stone floor flagstones, trapping the Executioner in a **2.2-second Confusion Stun** with the floating animated `?` question mark indicator.
* **Failure Outcome (Unmitigated Hit):**
  * Deals $78.4$ raw damage (approx. $70$ net damage through base hero armor, dealing over $80\%$ of Mage/Assassin total HP!).
  * Inflicts $160\text{px}$ knockback and a $2.0\text{s}$ $50\%$ movement slow (`knockdown daze`).

### 2.5 Skill Configuration
* **Skill ID:** `skl_enemy_executioner_guillotine_strike`
* **Telegraph Shape:** Circle ($r = 64\text{px}$), duration $1.20\text{s}$.
* **Damage Coef:** $2.8\times$ base ATK.

---

## 3. Archetype 2: 狙击手 (Sniper Wraith)

### 3.1 Profile & Visual Identity
* **Internal ID:** `enemy_sniping_wraith`
* **Name:** 索命幽魂 / 幽影狙击手 (Sniper Wraith)
* **AI Archetype:** `stealth-sniper`
* **Linked Biomes:** `biome_echo_corridor`, `biome_spire_ruins`, `biome_tidal_caverns`
* **Visual Appearance:** A floating, translucent hooded shade clutching an elongated ethereal soul-piercer ballista. Floats silently at boundary perimeters with ethereal flowing rags.

### 3.2 Exact Panel Stats

| Stat Attribute | Baseline Value | Units | Design Rationale |
|---|---|---|---|
| **Base HP** (`baseHp`) | **26** | HP | True glass cannon; dies in 1 reflected parry bolt or 2–3 hero basic attacks. |
| **Attack Power** (`atk`) | **16** | ATK | Supersonic anti-material bolt applies $2.25\times = \mathbf{36.0}$ raw damage. |
| **Movement Speed** (`speed`) | **120** | px/s | Agile relocation when cloaked between sniper positions. |
| **Armor Rating** (`armor`) | **0** | Armor | Completely unarmored spectral cloth. |
| **Standoff Range** (`range`) | **550** | px | Extreme perimeter sniper sightline across the full arena width. |
| **Collision Radius** (`radius`) | **12** | px | Small, elusive hitbox. |
| **Stealth Alpha** (`stealthAlpha`) | **0.25** | Alpha | Heavily camouflaged while repositioning or reloading. |
| **Commander Cost** (`cost`) | **26** | Gold | High-priority backline sniper threat. |
| **Drops** (`drops`) | Gold: 7, Exp: 12, Special: 12% (`cycle_fragment`) | Rewarding reward for crisp parry deflection. |

### 3.3 3-Phase Infrared Laser Sight Tracking Mechanics

```
Sniper Aim & Discharge Lifecycle (1.50s Aim + 3.80s Reload):
[0.00s ----------------------- 1.00s] [1.00s --------- 1.50s] | 1.50s Bolt Discharge
   Phase 1: Dotted Amber Tracking        Phase 2: Locked Red Ray   Supersonic Bolt (2100 px/s)
   Dynamic Ray Steering (4.5 rad/s)      Angle Frozen in Place     [0.38s Parry Window]
                                         [0.50s Evasion Window]    [0.18s Dodge Window]
```

1. **Phase 1: Dotted Amber Tracking ($t = 0.00\text{s} \to 1.00\text{s}$):**
   * Sniper body reveals partially ($\alpha = 0.65$).
   * Emits a streaming dotted amber laser sight (`#f59e0b`, line dash `[5, 6]`, animated stream speed $45\text{ px/s}$).
   * Actively steers toward player ground position via `calculateSniperAim` with maximum angular velocity $\omega_{\text{turn}} = 4.5\text{ rad/s}$.
2. **Phase 2: Solid Crimson Locked Beam ($t = 1.00\text{s} \to 1.50\text{s}$):**
   * Sniper reveals fully ($\alpha = 1.00$).
   * Laser sight snaps to incandescent crimson (`#ef4444`) with outer bloom halo.
   * **Vector is strictly locked in place:** Heading does not rotate regardless of hero movement! This guarantees an unambiguous **0.50-second reaction window** for the hero to dodge perpendicularly or face the beam to parry.
3. **Phase 3: Supersonic Bolt Discharge ($t \ge 1.50\text{s}$):**
   * Discharges supersonic bolt at **2100 px/s** with shockwave sonic boom muzzle flash (`vfx_sniper_sonic_boom`).
   * Sniper enters $3.8\text{s}$ stealth reload cooldown ($\alpha = 0.25$).

### 3.4 Parry Reflection Mechanics (反弹击杀)

* **Parry Window:** **0.38s** before projectile collision.
* **Reflected Flight Vector:**
  When hero faces the incoming bolt and holds Right-Click Guard in parry window:
  $$\vec{V}_{\text{reflect}} = -1.6 \cdot \vec{V}_{\text{incoming}}, \quad \|\vec{V}_{\text{reflect}}\| = 2100 \times 1.6 = \mathbf{3360\text{ px/s}}$$
  $$\text{Damage}_{\text{reflect}} = 36.0 \times 2.2 = \mathbf{79.2\text{ damage}}$$
* **Direct Retribution Instant Kill:**
  Because the sniper's aim angle was locked along the laser vector, the reflected bolt flies straight back down the beam. With $79.2$ reflected damage against the sniper's $26$ base HP and $0$ armor, **a successful parry instantly one-shots the sniper across the entire arena**, producing a celebratory crystal shatter burst and audio chime (`vfx_crown_parry`).
* **Spacebar Dodge:**
  Dashing within $0.18\text{s}$ triggers Perfect Dodge bullet time; bolt dissipates upon hitting obstacles.

### 3.5 Skill Configuration
* **Skill ID:** `skl_enemy_sniping_wraith_snipe`
* **Telegraph Shape:** Line (length $550\text{px}$, width $14\text{px}$), duration $1.50\text{s}$.
* **Projectile:** `supersonic_bolt`, speed $2100\text{ px/s}$, pierce $1$, reflectable $true$.

---

## 4. Archetype 3: 冲击兵 (Shock Trooper / Armored Charger)

### 4.1 Profile & Visual Identity
* **Internal ID:** `enemy_armored_shock_trooper`
* **Name:** 碎岩铁甲冲击兵 (Armored Shock Trooper)
* **AI Archetype:** `shock-charger`
* **Linked Biomes:** `biome_bone_forge`, `biome_briar_wilds`, `biome_spire_ruins`
* **Visual Appearance:** An ironclad quadrupedal brute encased in reinforced slag iron plates. Possesses twin curved ramming horns, hydraulic steam exhaust pipes venting steam from its back, and iron-shod hooves that shake the arena floor.

### 4.2 Exact Panel Stats

| Stat Attribute | Baseline Value | Units | Design Rationale |
|---|---|---|---|
| **Base HP** (`baseHp`) | **115** | HP | Heavy frontliner; resilient and durable. |
| **Attack Power** (`atk`) | **26** | ATK | Ram impact applies $1.8\times = \mathbf{46.8}$ raw damage. |
| **Movement Speed** (`speed`) | **85** | px/s | Slow stalking pace while lining up charge trajectory. |
| **Charge Speed** (`chargeSpeed`) | **600** | px/s | Lightning-fast rush velocity during charge execution! |
| **Armor Rating** (`armor`) | **5** | Armor | Heavy iron plating (~7.7% base damage reduction). |
| **Trigger Range** (`range`) | **480** | px | Charge acquisition threshold. |
| **Collision Radius** (`radius`) | **18** | px | Wide physical footprint. |
| **Charge Poise** (`poise`) | **120** | Poise | Frontal hyper-armor; immune to standard knockback and CC while charging. |
| **Commander Cost** (`cost`) | **28** | Gold | Core formation-breaker unit. |
| **Drops** (`drops`) | Gold: 8, Exp: 14, Special: 12% (`armor_plate`) | Dropped armor plates convert to upgrade currency. |

### 4.3 Stomp Windup & Charge Kinematics

```
Shock Trooper Charge Sequence:
[0.00s ----------------------- 0.80s] [0.80s ----------------------- 1.60s]
   Stomp Windup (2 Earth Thuds)           Charge Rush at 600 px/s (480px)
   Red Corridor Telegraph (480x52px)      Twin Skid Ruts & Dust Billows (VFX)
                                          [--- 0.35s Head-On Parry ---]
                                          [--- Lateral Spacebar Dodge -]
```

1. **Stomp Windup ($0.80\text{s}$):**
   * Brute halts, stomps left and right hooves, emitting a low sub-bass rumble (`sfx_charger_stomp`).
   * Broadcasts a 480px length $\times$ 52px width directional ground telegraph lane.
2. **Charge Rush ($600\text{ px/s}$, up to $480\text{px}$ in $0.80\text{s}$):**
   * Propelled forward by steam jets at $600\text{ px/s}$.
   * Renders `drawShockTrooperChargingTrail`: twin dark gouged skid ruts, churned earth teeth, frontal Mach bow wave, and alternating lateral volumetric dust billows.

### 4.4 Parry, Poise Shatter & Dodge Mechanics

* **Head-on Right-Click Parry & Poise Break (迎面破韧弹反):**
  * **Window:** Frontal **0.35s** before physical collision.
  * **Outcome:**
    * Hero raises guard and halts the charging brute in its tracks.
    * Resonant steel collision sound + shockwave (`vfx_crown_parry`).
    * **Poise Shatter (破韧崩溃):** Brute suffers violent recoil ($30\text{px}$ knockback), enters a **3.0-second Hard Stun** (`lockedUntil`, `brokenUntil`), and its armor rating is reduced by 100% ($5 \to 0$), rendering it defenseless.
* **Lateral Spacebar Roll / Dodge (侧向翻滚避险):**
  * Because the charge lane is strictly linear ($52\text{px}$ width), a lateral dash perpendicularly clears the threat corridor completely.
  * If dashed through the brute within $0.18\text{s}$, triggers **Perfect Dodge Bullet Time (1.8s)**.
* **Wall Crash Collision (撞墙反冲):**
  * If the brute misses the hero and strikes arena walls, perimeter fences, or stone pillars, it crashes and suffers a **1.8-second Wall Rebound Stun** (`recoverStunSec: 1.8`).
* **Unmitigated Impact:**
  * Deals $46.8$ raw damage, knocks hero back $240\text{px}$, and inflicts a $1.2\text{s}$ knockdown stun.

### 4.5 Skill Configuration
* **Skill ID:** `skl_enemy_shock_trooper_ram`
* **Telegraph Shape:** Line (length $480\text{px}$, width $52\text{px}$), duration $0.80\text{s}$.
* **Effects:** `knockback: 240px`, `stun: 1.2s`, `poiseBreakable: true`, `wallCrashStunSec: 1.8s`.

---

## 5. Archetype 4: 地磁法师 (Magnetic Geomancer)

### 5.1 Profile & Visual Identity
* **Internal ID:** `enemy_magnetic_geomancer`
* **Name:** 地磁塑能秘术师 (Magnetic Geomancer)
* **AI Archetype:** `geomancer-vortex`
* **Linked Biomes:** `biome_bone_forge`, `biome_echo_corridor`, `biome_tidal_caverns`
* **Visual Appearance:** A levitating occultist robed in stone-grey vestments with floating polarized lodestone catalysts orbiting both hands. Eyes and runic collar burn with shifting cobalt and void-purple magnetic fire.

### 5.2 Exact Panel Stats

| Stat Attribute | Baseline Value | Units | Design Rationale |
|---|---|---|---|
| **Base HP** (`baseHp`) | **52** | HP | Midline battlefield controller; protected by space and vortices. |
| **Attack Power** (`atk`) | **14** | ATK | Base magical attack power. |
| **Movement Speed** (`speed`) | **75** | px/s | Hovering drift speed; glides backwards when heroes approach. |
| **Armor Rating** (`armor`) | **1** | Armor | Light kinetic shield (~1.6% reduction). |
| **Standoff Range** (`range`) | **280** | px | Maintains $220\text{px} \to 320\text{px}$ ideal standoff casting distance. |
| **Collision Radius** (`radius`) | **14** | px | Medium caster silhouette. |
| **Commander Cost** (`cost`) | **30** | Gold | Disruptive area-denial specialist. |
| **Drops** (`drops`) | Gold: 10, Exp: 18, Special: 15% (`cycle_fragment`) | Rewarding prize for conquering hazard zones. |

### 5.3 Magnetic Polarity Vortex Mechanics

```
Vortex Lifecycle (0.90s Windup + 5.00s Duration):
[0.00s ----------- 0.90s] [0.90s ----------------------------------- 5.90s]
   Casting Mandala Windup    Active Polarity Vortex (Radius 180px, Core 50px)
   Spinning Lodestone Runes  - Negative (Pull): Inward Acceleration up to 220 px/s
                             - Positive (Repel): Outward Blast at 240 px/s
                             - Core Zone: 8 DPS Magnetic Erosion + 35% Movement Slow
```

1. **Vortex Deployment:**
   * Windup: $0.90\text{s}$ casting telegraph circle ($r = 180\text{px}$).
   * Spawns ground vortex lasting **5.0s** (`drawMagneticVortex`).
2. **Negative Polarity (Void Pull / 负极黑洞引力):**
   * Visual: Midnight void well with multi-arm logarithmic swirling dust lines and Keplerian orbital dust particles.
   * Continuous inward gravitational pull:
     $$\vec{V}_{\text{pull}} = -\frac{\Delta \vec{P}}{\|\Delta \vec{P}\|} \cdot \left[140 + 80 \cdot \left(1 - \frac{\|\Delta \vec{P}\|}{180}\right)\right]\text{ px/s}$$
   * Reaches up to **220 px/s suction velocity** at the horizon boundary, pulling heroes directly into environmental spike pits, wall blades, or exploding spore bugs!
3. **Positive Polarity (Cobalt Repulsion / 正极冲击斥力):**
   * Visual: Pulsing concentric cobalt shock rings radiating outward.
   * Repels heroes at **240 px/s**, blasting them away from safe zones and into approaching monster packs or boss telegraph zones.
4. **Core Resonance Erosion ($r \le 50\text{px}$):**
   * Ticking ground damage: $8\text{ DPS}$ magnetic erosion.
   * Movement penalty: $35\%$ movement speed slow while inside core.

### 5.4 Counterplay & Lodestone Dispel
* **Spacebar Flash Dash:** Dash displacement ($180\text{px}$ instantaneous flash) completely overrides external vortex velocity integration, allowing heroes to escape suction wells instantly.
* **Lodestone Bolt Parry Reflection (极性弹反消解):**
  * Geomancer casts `skl_enemy_geomancer_lodestone_bolt` (slow orb, speed $280\text{ px/s}$).
  * Timing Right-Click Guard in the $0.38\text{s}$ parry window reflects the lodestone bolt back into the Geomancer for $2.2\times$ damage and **instantly dispels all active magnetic vortices** on the battlefield!

### 5.5 Skill Configurations
1. **Primary Skill (`skl_enemy_geomancer_magnetic_vortex`):**
   * Target: Point, Range: Circle ($r = 180\text{px}$), Duration: $5.0\text{s}$.
   * Displacement: Pull $220\text{ px/s}$ / Repel $240\text{ px/s}$.
2. **Secondary Skill (`skl_enemy_geomancer_lodestone_bolt`):**
   * Target: Direction, Projectile speed: $280\text{ px/s}$, reflectable $true$.
   * Special Effect: Dispels all active vortices when parried back to caster.

---

## 6. Archetype 5: 大型法师 (Archmage Evoker)

### 6.1 Profile & Visual Identity
* **Internal ID:** `enemy_archmage_evoker`
* **Name:** 极渊大能魔导师 (Archmage Evoker)
* **AI Archetype:** `evoker-barrage`
* **Linked Biomes:** `biome_spire_ruins`, `biome_echo_corridor`, `biome_drowned_necropolis`
* **Visual Appearance:** An elite high arcanist levitating above a rotating celestial star mandala (`drawMageMagicCircleAndRunes`). Clothed in deep sapphire velvet robes embroidered with glowing constellation gold foil, flanked by 3 orbiting celestial plasma spheres.

### 6.2 Exact Panel Stats

| Stat Attribute | Baseline Value | Units | Design Rationale |
|---|---|---|---|
| **Base HP** (`baseHp`) | **450** | HP | Sub-boss / Elite tier health pool; demanding sustained focus. |
| **Attack Power** (`atk`) | **22** | ATK | High celestial spell damage scaling. |
| **Movement Speed** (`speed`) | **60** | px/s | Dignified levitation drift while directing astral barrages. |
| **Armor Rating** (`armor`) | **3** | Armor | Celestial warding shield (~4.76% mitigation). |
| **Barrage Range** (`range`) | **450** | px | Arena-spanning channeled bombardment reach. |
| **Collision Radius** (`radius`) | **22** | px | Large imposing floating boss silhouette. |
| **Channeling Poise** (`poise`) | **200** | Poise | High hyper-armor during channeling; immune to standard stagger. |
| **Commander Cost** (`cost`) | **48** | Gold | Flagship elite spellcaster for endgame RTS waves. |
| **Drops** (`drops`) | Gold: 24, Exp: 40, Special: 25% (`cycle_fragment`) | Elite-tier loot reward. |

### 6.3 8.8s Multi-Phase Channeled Barrage Routine

```
Archmage Channeled Barrage Routine (8.80s Full Loop):
[0.00s --------- 3.20s] [3.20s --------- 4.50s] [4.50s --------- 6.00s] [6.00s --------- 8.80s]
  Phase A: Cross Beams    Phase B: Homing Plasma  Phase C: Comet Cascade  Phase D: Mana Exhaustion
  4 Beams Rotate 37.2°/s  3 Swarm Missiles        3 Staggered Impact Reticles  Armor Down, Immobile
  Circle-Strafe / Flash   [Parry Reflectable!]    Staggered Evasions      [BURST DPS WINDOW!]
```

1. **Phase A: 旋转十字奥术死光 (Rotating Cross Beams, $t = 0.00\text{s} \to 3.20\text{s}$):**
   * Windup: $0.80\text{s}$ rotating cross telegraph rune.
   * Discharges 4 cardinal beams ($0^\circ, 90^\circ, 180^\circ, 270^\circ$) extending $450\text{px}$ with beam width $28\text{px}$ (`drawMageChanneledContinuousBeam`).
   * Beams rotate continuously at $\omega = 0.65\text{ rad/s}$ ($37.2^\circ/\text{s}$) for $3.2\text{s}$.
   * Damage: $24\text{ DPS}$ continuous contact tick damage.
   * **Counterplay:** Heroes must circle-strafe in the rotation direction or time Spacebar Flash to blink through the beam thickness using i-frames.
2. **Phase B: 追踪等离子导向飞弹 (Homing Swarm Plasma, $t = 3.20\text{s} \to 4.50\text{s}$):**
   * As the cross beams collapse, Evoker unleashes 3 curving celestial plasma missiles (`spawnSwarmHomingMissiles`) with cruising speed $290\text{ px/s}$ and high angular turn rate ($7.2\text{ rad/s}$).
   * **Parry Reflection Interaction:**
     * Right-Click Guard in $0.38\text{s}$ parry window flips plasma ownership to `hero`.
     * Speed boosts to $464\text{ px/s}$ with $2.2\times$ damage ($39.6$ per missile) and sharp return steering.
     * Deflecting plasma missiles back into the Evoker deals massive burst damage and immediately interrupts Phase C!
3. **Phase C: 星陨彗星瀑流 (Celestial Comet Cascade, $t = 4.50\text{s} \to 6.00\text{s}$):**
   * Evoker raises hands into the sky, summoning 3 staggered celestial impact reticles ($r = 85\text{px}$) predicting hero path at $t = 4.5\text{s}, 5.0\text{s}, 5.5\text{s}$ with $0.80\text{s}$ telegraph rings.
   * Comets crash down with apocalyptic explosions (`drawMageApocalypticExplosion`), dealing $39.6$ damage each and igniting residual $10\text{ DPS}$ ground fire zones ($r = 70\text{px}$) for $3.0\text{s}$.
4. **Phase D: 法力衰竭硬直 (Mana Exhaustion Vulnerability, $t = 6.00\text{s} \to 8.80\text{s}$):**
   * Completing the barrage exhausts the Evoker for **2.8 seconds**:
     * Floats down to ground level with dimmed runes.
     * Armor penalty: $-2$ armor ($3 \to 1$).
     * Immobile and helpless (`lockedUntil = tick + 56 ticks`), opening a decisive **burst DPS window** for heroes!

### 6.4 Skill Configurations
1. `skl_enemy_evoker_cross_beams`: Cardinal cross ($450\text{px} \times 28\text{px}$), $\omega = 0.65\text{ rad/s}$, duration $3.2\text{s}$.
2. `skl_enemy_evoker_homing_plasma`: 3 homing plasma missiles, speed $290\text{ px/s}$, turn rate $7.2\text{ rad/s}$, reflectable $true$.
3. `skl_enemy_evoker_comet_cascade`: 3 staggered comet strikes ($r = 85\text{px}$), $0.8\text{s}$ telegraph, residual burning fire zones.

---

## 7. Comparative Matrix & Counterplay Summary

| Archetype Name | Internal ID | Signature Threat | Primary Telegraph Cue | Parry Window (Right-Click) | Dodge Window (Spacebar) | Reward on Perfect Success | Penalty on Failure |
|---|---|---|---|---|---|---|---|
| **巨刃处决者**<br>Guillotine Executioner | `enemy_guillotine_executioner` | Cataclysmic Overhead Execution Cleave | Shrinking HUD Reticle ($2.1\times \to 1.0\times$ over $1.2\text{s}$, amber $\to$ red snap) | **0.35s** before strike | **0.18s** before strike | Parry breaks poise ($2.5\text{s}$ stun, $+50\%$ crit); Dodge pins blade in floor ($2.2\text{s}$ stun + Bullet Time) | $78.4$ raw damage (near-lethal) $+ 160\text{px}$ knockback $+ 2.0\text{s}$ slow |
| **索命幽魂**<br>Sniper Wraith | `enemy_sniping_wraith` | Supersonic Anti-Material Snipe ($2100\text{ px/s}$) | Infrared Sight ($1.0\text{s}$ dotted amber tracking $+ 0.5\text{s}$ frozen solid red ray) | **0.38s** before collision | **0.18s** before collision | Reflected bolt travels at $3360\text{ px/s}$ with $2.2\times$ damage, **instantly one-shotting the sniper** | $36.0$ raw damage, heavy stagger, wall pierce |
| **碎岩铁甲冲击兵**<br>Armored Shock Trooper | `enemy_armored_shock_trooper` | $600\text{ px/s}$ High-Speed Line Charge | $0.80\text{s}$ Stomping Windup $+$ $480\text{px} \times 52\text{px}$ Red Lane Telegraph | **0.35s** frontal before contact | **0.18s** before contact | Parry shatters poise ($3.0\text{s}$ groggy stun, $0$ armor); Lateral dodge causes $1.8\text{s}$ wall crash stun | $46.8$ raw damage $+ 240\text{px}$ knockback $+ 1.2\text{s}$ stun |
| **地磁塑能秘术师**<br>Magnetic Geomancer | `enemy_magnetic_geomancer` | Gravitational Singularity Polarity Vortices | $0.90\text{s}$ Circular Mandala ($r = 180\text{px}$) with swirling lodestone glyphs | **0.38s** on lodestone bolt | Immediate $180\text{px}$ Flash Dash | Parrying lodestone bolt reflects $2.2\times$ damage and **dispels all active vortices** on field | Forced displacement into traps / packs $+ 8\text{ DPS}$ erosion $+ 35\%$ slow |
| **极渊大能魔导师**<br>Archmage Evoker | `enemy_archmage_evoker` | 3-Phase Channeled Barrage (Cross Beams + Missiles + Comets) | Celestial Star Mandala $+$ $0.80\text{s}$ Cross Telegraph $+$ Staggered Comet Rings | **0.38s** on plasma missiles | $0.18\text{s}$ through beams or comets | Parrying plasma missiles reflects $2.2\times$ damage; $2.8\text{s}$ Mana Exhaustion provides burst DPS window | Multi-hit cross beam tick damage ($24\text{ DPS}$) $+$ Comet impacts ($39.6$ dmg) |

---

## 8. Authoritative Configuration Changes

### 8.1 `config/monsters.json` Additions

```json
[
  {
    "id": "enemy_sniping_wraith",
    "name_zh": "索命幽灵",
    "name_en": "Sniping Wraith",
    "aiType": "stealth-sniper",
    "linked_biomes": ["biome_echo_corridor", "biome_spire_ruins"],
    "stats": { "baseHp": 26, "atk": 16, "speed": 120, "armor": 0, "range": 550, "radius": 12 },
    "behavior": {
      "states": ["stealth", "track", "lock", "fire", "reposition"],
      "stealthAlpha": 0.25,
      "trackSec": 1.0,
      "lockSec": 0.5,
      "aimSec": 1.5,
      "attackCooldownSec": 3.8,
      "laserSight": { "trackColor": "amber", "lockColor": "red", "laserWidth": 4.5 },
      "supersonicBolt": { "speedPxPerSec": 2100, "damageMul": 2.25, "reflectable": true, "parryKillSelf": true },
      "obstacleBlocksShot": true
    },
    "skills": ["skl_enemy_sniping_wraith_snipe"],
    "drops": { "gold": 7, "exp": 12, "specialChance": 0.12, "specialDrop": "cycle_fragment" },
    "commander": { "cost": 26, "upgradePrices": [20, 32], "upgradeMul": [ { "hpMul": 1.25, "atkMul": 1.25 }, { "hpMul": 1.60, "atkMul": 1.55 } ] }
  },
  {
    "id": "enemy_guillotine_executioner",
    "name_zh": "巨刃处决者",
    "name_en": "Guillotine Executioner",
    "aiType": "delayed-executioner",
    "linked_biomes": ["biome_drowned_necropolis", "biome_bone_forge", "biome_spire_ruins"],
    "stats": { "baseHp": 160, "atk": 28, "speed": 85, "armor": 4, "range": 95, "radius": 18, "poise": 100 },
    "behavior": {
      "states": ["stalk", "lock-on", "execute", "recover"],
      "triggerDist": 110,
      "reticleShrinkSec": 1.2,
      "lockSnapSec": 1.0,
      "parryWindowSec": 0.35,
      "dodgeWindowSec": 0.18,
      "parryPoiseBreakStunSec": 2.5,
      "perfectDodgeConfuseSec": 2.2,
      "cataclysmicDamageMul": 2.8
    },
    "skills": ["skl_enemy_executioner_guillotine_strike"],
    "drops": { "gold": 12, "exp": 22, "specialChance": 0.15, "specialDrop": "cycle_fragment" },
    "commander": { "cost": 32, "upgradePrices": [25, 40], "upgradeMul": [ { "hpMul": 1.30, "atkMul": 1.25 }, { "hpMul": 1.65, "atkMul": 1.55 } ] }
  },
  {
    "id": "enemy_armored_shock_trooper",
    "name_zh": "碎岩铁甲冲击兵",
    "name_en": "Armored Shock Trooper",
    "aiType": "shock-charger",
    "linked_biomes": ["biome_bone_forge", "biome_briar_wilds", "biome_spire_ruins"],
    "stats": { "baseHp": 115, "atk": 26, "speed": 85, "chargeSpeed": 600, "armor": 5, "range": 480, "radius": 18, "poise": 120 },
    "behavior": {
      "states": ["stalk", "stomp-windup", "charge-rush", "wall-rebound", "poise-break"],
      "triggerDist": 420,
      "stompWindupSec": 0.80,
      "chargeLen": 480,
      "chargeWidth": 52,
      "chargeSpeed": 600,
      "parryWindowSec": 0.35,
      "parryPoiseBreakStunSec": 3.0,
      "wallCrashStunSec": 1.8,
      "knockbackPx": 240
    },
    "skills": ["skl_enemy_shock_trooper_ram"],
    "drops": { "gold": 8, "exp": 14, "specialChance": 0.12, "specialDrop": "armor_plate" },
    "commander": { "cost": 28, "upgradePrices": [22, 36], "upgradeMul": [ { "hpMul": 1.25, "atkMul": 1.20 }, { "hpMul": 1.60, "atkMul": 1.50 } ] }
  },
  {
    "id": "enemy_magnetic_geomancer",
    "name_zh": "地磁塑能秘术师",
    "name_en": "Magnetic Geomancer",
    "aiType": "geomancer-vortex",
    "linked_biomes": ["biome_bone_forge", "biome_echo_corridor", "biome_tidal_caverns"],
    "stats": { "baseHp": 52, "atk": 14, "speed": 75, "armor": 1, "range": 280, "radius": 14 },
    "behavior": {
      "states": ["hover-kite", "cast-vortex", "fire-lodestone"],
      "standoffDist": [220, 320],
      "vortexRadius": 180,
      "vortexCoreRadius": 50,
      "vortexDurationSec": 5.0,
      "pullSpeed": 220,
      "repelSpeed": 240,
      "coreDps": 8,
      "coreSlow": 0.35,
      "dispelOnLodestoneReflect": true
    },
    "skills": ["skl_enemy_geomancer_magnetic_vortex", "skl_enemy_geomancer_lodestone_bolt"],
    "drops": { "gold": 10, "exp": 18, "specialChance": 0.15, "specialDrop": "cycle_fragment" },
    "commander": { "cost": 30, "upgradePrices": [24, 38], "upgradeMul": [ { "hpMul": 1.25, "atkMul": 1.20 }, { "hpMul": 1.60, "atkMul": 1.50 } ] }
  },
  {
    "id": "enemy_archmage_evoker",
    "name_zh": "极渊大能魔导师",
    "name_en": "Archmage Evoker",
    "aiType": "evoker-barrage",
    "linked_biomes": ["biome_spire_ruins", "biome_echo_corridor", "biome_drowned_necropolis"],
    "stats": { "baseHp": 450, "atk": 22, "speed": 60, "armor": 3, "range": 450, "radius": 22, "poise": 200 },
    "behavior": {
      "states": ["channel-cross-beams", "fire-plasma-missiles", "cascade-comets", "exhaustion-recovery"],
      "barrageCycleSec": 8.8,
      "crossBeamDurationSec": 3.2,
      "crossBeamRotationRadPerSec": 0.65,
      "homingPlasmaCount": 3,
      "homingTurnRate": 7.2,
      "cometStrikesCount": 3,
      "exhaustionDowntimeSec": 2.8,
      "exhaustionArmorPenalty": 2
    },
    "skills": ["skl_enemy_evoker_cross_beams", "skl_enemy_evoker_homing_plasma", "skl_enemy_evoker_comet_cascade"],
    "drops": { "gold": 24, "exp": 40, "specialChance": 0.25, "specialDrop": "cycle_fragment" },
    "commander": { "cost": 48, "upgradePrices": [38, 60], "upgradeMul": [ { "hpMul": 1.30, "atkMul": 1.25 }, { "hpMul": 1.65, "atkMul": 1.55 } ] }
  }
]
```

### 8.2 `config/skills.json` Additions

```json
[
  {
    "id": "skl_enemy_sniping_wraith_snipe",
    "ownerId": "enemy_sniping_wraith",
    "category": "monster",
    "name_zh": "索命弹幕",
    "cooldownSec": 4.5,
    "windupSec": 1.50,
    "targeting": "line",
    "range": { "shape": "line", "length": 550, "width": 14 },
    "damage": { "coef": 2.25 },
    "projectile": { "type": "supersonic_bolt", "speedPxPerSec": 2100, "pierce": 1, "hitRadius": 10, "lifeSec": 0.85, "blockableByObstacle": true, "reflectable": true },
    "effects": [
      { "type": "stealth", "alpha": 0.25, "revealOnHit": true },
      { "type": "laserSight", "trackSec": 1.0, "lockSec": 0.5 },
      { "type": "parryReflect", "reflectSpeedMul": 1.6, "reflectDamageMul": 2.2 }
    ],
    "telegraphSec": 1.50,
    "vfx": "vfx_skl_enemy_sniping_wraith_snipe_trail",
    "sfx": "sfx_skl_enemy_sniping_wraith_snipe_hit"
  },
  {
    "id": "skl_enemy_executioner_guillotine_strike",
    "ownerId": "enemy_guillotine_executioner",
    "category": "monster",
    "name_zh": "断头处决",
    "cooldownSec": 5.5,
    "windupSec": 1.20,
    "targeting": "nearest",
    "range": { "shape": "circle", "radius": 64 },
    "damage": { "coef": 2.8, "lethalThreshold": 0.25 },
    "projectile": { "type": "none" },
    "effects": [
      { "type": "knockback", "value": 160, "durationSec": 0.25 },
      { "type": "slow", "value": 0.5, "durationSec": 2.0 },
      { "type": "parryPoiseBreak", "stunSec": 2.5 },
      { "type": "perfectDodgeConfuse", "stunSec": 2.2 }
    ],
    "telegraphSec": 1.20,
    "vfx": "vfx_skl_enemy_executioner_guillotine_strike_hit",
    "sfx": "sfx_skl_enemy_executioner_guillotine_strike_hit"
  },
  {
    "id": "skl_enemy_shock_trooper_ram",
    "ownerId": "enemy_armored_shock_trooper",
    "category": "monster",
    "name_zh": "碎岩破阵冲",
    "cooldownSec": 5.0,
    "windupSec": 0.80,
    "targeting": "line",
    "range": { "shape": "line", "length": 480, "width": 52 },
    "damage": { "coef": 1.8 },
    "projectile": { "type": "charge", "speedPxPerSec": 600 },
    "effects": [
      { "type": "knockback", "value": 240, "durationSec": 0.3 },
      { "type": "stun", "value": 1.2, "durationSec": 1.2 },
      { "type": "poiseBreakable", "parryStunSec": 3.0 },
      { "type": "wallCrashStunSec", "value": 1.8 }
    ],
    "telegraphSec": 0.80,
    "vfx": "vfx_skl_enemy_shock_trooper_ram_trail",
    "sfx": "sfx_skl_enemy_shock_trooper_ram_hit"
  },
  {
    "id": "skl_enemy_geomancer_magnetic_vortex",
    "ownerId": "enemy_magnetic_geomancer",
    "category": "monster",
    "name_zh": "磁极漩涡",
    "cooldownSec": 7.0,
    "windupSec": 0.90,
    "targeting": "point",
    "range": { "shape": "circle", "radius": 180, "coreRadius": 50 },
    "damage": { "dps": 8, "durationSec": 5.0 },
    "projectile": { "type": "none" },
    "effects": [
      { "type": "vortexDisplacement", "pullSpeed": 220, "repelSpeed": 240, "radius": 180, "durationSec": 5.0 },
      { "type": "slow", "value": 0.35, "durationSec": 1.0, "condition": "inside_core" }
    ],
    "telegraphSec": 0.90,
    "vfx": "vfx_skl_enemy_geomancer_magnetic_vortex_loop",
    "sfx": "sfx_skl_enemy_geomancer_magnetic_vortex_cast"
  },
  {
    "id": "skl_enemy_geomancer_lodestone_bolt",
    "ownerId": "enemy_magnetic_geomancer",
    "category": "monster",
    "name_zh": "磁能极性弹",
    "cooldownSec": 3.0,
    "windupSec": 0.40,
    "targeting": "nearest",
    "range": { "shape": "line", "length": 340 },
    "damage": { "coef": 1.1 },
    "projectile": { "type": "orb", "speedPxPerSec": 280, "hitRadius": 9, "lifeSec": 1.5, "reflectable": true },
    "effects": [
      { "type": "magneticDispelOnReflect", "dispelVortices": true }
    ],
    "vfx": "vfx_skl_enemy_geomancer_lodestone_bolt_trail",
    "sfx": "sfx_skl_enemy_geomancer_lodestone_bolt_hit"
  },
  {
    "id": "skl_enemy_evoker_cross_beams",
    "ownerId": "enemy_archmage_evoker",
    "category": "monster",
    "name_zh": "旋转十字奥术死光",
    "cooldownSec": 12.0,
    "windupSec": 0.80,
    "targeting": "self",
    "range": { "shape": "cross", "length": 450, "width": 28, "rotationSpeedRadPerSec": 0.65 },
    "damage": { "tickDps": 24, "durationSec": 3.2 },
    "projectile": { "type": "continuous_beam" },
    "effects": [
      { "type": "beamRotation", "durationSec": 3.2, "omegaRad": 0.65 }
    ],
    "telegraphSec": 0.80,
    "vfx": "vfx_skl_enemy_evoker_cross_beams_loop",
    "sfx": "sfx_skl_enemy_evoker_cross_beams_cast"
  },
  {
    "id": "skl_enemy_evoker_homing_plasma",
    "ownerId": "enemy_archmage_evoker",
    "category": "monster",
    "name_zh": "星芒追踪等离子弹",
    "cooldownSec": 10.0,
    "windupSec": 0.50,
    "targeting": "nearest",
    "range": { "shape": "sector", "angleDeg": 90 },
    "damage": { "coef": 1.2, "pellets": 3 },
    "projectile": { "type": "missile", "speedPxPerSec": 290, "hitRadius": 14, "lifeSec": 4.8, "homing": true, "turnSpeed": 7.2, "reflectable": true },
    "effects": [
      { "type": "parryReflectable", "flipSpeedMul": 1.6, "flipDamageMul": 2.2 }
    ],
    "vfx": "vfx_skl_enemy_evoker_homing_plasma_trail",
    "sfx": "sfx_skl_enemy_evoker_homing_plasma_hit"
  },
  {
    "id": "skl_enemy_evoker_comet_cascade",
    "ownerId": "enemy_archmage_evoker",
    "category": "monster",
    "name_zh": "星陨彗星瀑流",
    "cooldownSec": 14.0,
    "windupSec": 0.80,
    "targeting": "point",
    "range": { "shape": "circle", "radius": 85, "strikes": 3, "staggerSec": 0.5 },
    "damage": { "coef": 1.8 },
    "projectile": { "type": "none" },
    "effects": [
      { "type": "groundZone", "radius": 70, "dps": 10, "durationSec": 3.0, "kind": "celestial_fire" }
    ],
    "telegraphSec": 0.80,
    "vfx": "vfx_skl_enemy_evoker_comet_cascade_hit",
    "sfx": "sfx_skl_enemy_evoker_comet_cascade_hit"
  }
]
```

---

## 9. Conclusion
These 5 mechanically demanding archetypes elevate **Echoes of the Deep**'s tactical depth. Rather than simply out-DPSing hordes, players must actively read telegraphs, respect aiming and charging lanes, time Right-Click Parries to break poise or reflect supersonic bolts, and execute Spacebar Flash Dodges to exploit Bullet Time counter-attack windows.
