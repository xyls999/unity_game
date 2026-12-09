# Echoes of the Deep — Master Technical Architecture

## Document Status

- Version: 1.0.0
- Last Updated: 2026-12-08
- Engine / Runtime: Phaser 3.90.0 (browser client) + Colyseus 0.16.26 server (Node)
- Contract: `design/network-contract.json` v1.0.0
- GDD / Requirement Source: fixed brief (see §1 Requirements Baseline)
- ADRs Referenced: none yet; required ADRs listed in §13
- Execution mode: autonomous (no interactive approval gate); review checkpoints from `create-architecture` skill applied silently
- Scope: this document and the contract JSON only; no legacy project under `E:\game` is modified

### 0.1 Pinned dependency versions (verified read-only against npm registry 2026-12-08)

All versions below were resolved with `npm view` against registry `https://registry.npmmirror.com`; none are assumed from training data.

| Package | Role | Pinned version | Engines / notes |
|---|---|---|---|
| `phaser` | Client renderer/game framework | `3.90.0` (latest 3.x line) | `latest` dist-tag now points to Phaser 4.2.1; brief fixes Phaser 3, so the 3.x line is pinned explicitly. Runtime dep: `eventemitter3@^5.0.1`. |
| `colyseus.js` | Browser WebSocket/state client | `0.16.22` (latest client) | Peer/transitive: `@colyseus/schema@^3.0.0`, `ws@^8.13.0`, `@colyseus/msgpackr@^1.11.2`. |
| `colyseus` | Server umbrella | `0.16.5` | Peers: `@colyseus/core 0.16.x`, `@colyseus/schema ^3.0.0`, `@colyseus/ws-transport 0.16.x`. |
| `@colyseus/core` | Server room/state core | `0.16.26` (legacy-0.16 tag) | Engines: Node `>=18.x`. Local Node `v20.20.2` satisfies this. |
| `@colyseus/ws-transport` | WebSocket transport | `0.16.5` | 0.16 line latest. |
| `@colyseus/schema` | Shared state schema (both sides) | `3.0.76` | Must match major 3 on client and server. |
| `typescript` | Dev tool | `^7.0.2` (latest at check; pin minor at install) | Dev-only, no runtime contract. |
| `vite` | Client dev server / build | `6.4.6` (major 6) | Dev-only. |

**Compatibility note / upgrade path (risk R-1):** Colyseus `0.18.x` server requires Node `>=22.x` and `@colyseus/schema@^5.0.8` (5.0.52 verified); its matching browser SDK is not published as `colyseus.js` on this mirror (client line stops at 0.16.22). The architecture therefore stays on the internally consistent 0.16 pairing that runs on local Node 20. Moving to 0.18 is a future tracked decision requiring Node 22, schema 5 migration, and a verified client SDK.

## 1. Requirements Baseline (traceability)

Extracted from the fixed brief. TR IDs are provisional (no registry exists yet). Every TR is mapped to an architectural home below; none are left uncovered.

| Req ID | Requirement | Domain | Architectural home |
|---|---|---|---|
| TR-net-001 | Phaser 3 client + Colyseus authoritative server | Foundation | §3 layers, §6 server, §10 startup |
| TR-mode-001 | Single-player mode | Feature | §8.1 |
| TR-mode-002 | Two-player co-op mode | Feature | §8.2 |
| TR-mode-003 | Three-player mode: 2 heroes + 1 monster commander | Feature | §8.3 |
| TR-loop-001 | Endless wave progression | Core/Feature | §7 wave director, §8 |
| TR-loop-002 | Hero auto-attack | Core | §5.1 combat boundary |
| TR-loop-003 | Hero active skill | Core | §5.1, contract `activate-skill` |
| TR-loop-004 | Level-up: 3-choose-1 upgrade | Feature | §5.4, contract `choose-upgrade` |
| TR-loop-005 | Between waves: shop, building, class change | Feature | §5.4, contract shop messages |
| TR-cmd-001 | Commander spends gold to buy monsters | Feature/Economy | §5.3 economy, contract `buy-monster` |
| TR-cmd-002 | Commander deploys/arranges formation | Feature | contract `deploy-formation` |
| TR-cmd-003 | Commander upgrades unit types | Feature | contract `upgrade-unit` |
| TR-cmd-004 | Monster damage dealt returns gold; hero kills return gold to commander | Economy | §5.3, server economy system |
| TR-cmd-005 | All heroes die → commander wins | Feature | §8.3 win/loss, contract `game-over` |
| TR-sync-001 | Fixed tick + input sequence numbers | Core/Net | §7.1, §7.2 |
| TR-sync-002 | 20 Hz state synchronization with client interpolation | Net | §7.3 |
| TR-auth-001 | Server authority over movement / combat / drops / economy / waves | Core/Net | §5 |
| TR-room-001 | Room codes and character/role selection | Net/Feature | §6.2, §8 |
| TR-room-002 | Ready / pause / reconnect / disconnect handling | Net/Feature | §9 |
| TR-sec-001 | Anti-cheat server-side validation | Foundation/Security | §11 |
| TR-perf-001 | Object pooling; 300-monster performance budget | Core/Perf | §12 |
| TR-assets-001 | Asset manifest + config JSON interface | Foundation/Data | §13 |
| TR-test-001 | Unit / integration / multi-client test strategy | QA | §14 |
| TR-dev-001 | Startup and LAN access | Ops | §15 |

## 2. Engine Knowledge Gap Summary

Engine context verified against npm metadata rather than engine reference docs (no local `docs/engine-reference` tree exists).

### HIGH risk domains
- **Colyseus room lifecycle & schema encoding (0.16 line):** 0.16 is a legacy-tagged line; its exact Room callbacks, `Schema` decorated collection API, and message-on-top-of-state behavior must be re-checked against the installed 0.16.26 source before coding. R-1 covers the 0.18 upgrade trap.
- **Network authority model:** top-down action games are sensitive to client prediction vs. server reconciliation choice; the model in §7.2 is a decision, not an engine default.

### MEDIUM risk domains
- **Phaser 3 scene/UI architecture and object pools:** Phaser 3.90 API (`Scene`, `Container`, `Group`, sprite pools, `Text`/`Rectangle` UI) is within training data, but high-count rendering paths (300 entities) must be profiled on target hardware.
- **WebSocket transport over LAN / NAT:** Colyseus ws-transport 0.16 host binding and browser `ws://` URL setup.

### LOW risk domains
- Configuration JSON loading, event bus, module layout, test harness choice — standard Node/browser patterns.

## 3. System Layer Map

Platform layer (Phaser 3 runtime, Node 20, browser/WebSocket) is engine-provided and contains no authored systems.

```
┌──────────────────────────────────────────────────────────────────┐
│ PRESENTATION LAYER                                                │
│  Phaser scenes, HUD, menus, upgrade/shop panels, commander UI,     │
│  VFX, damage numbers, audio mix, camera                          │
├──────────────────────────────────────────────────────────────────┤
│ FEATURE LAYER                                                     │
│  Mode orchestration, lobby/role select, wave director (PvE AI     │
│  director), upgrade offers, shop/building/class-change, commander │
│  deployment/upgrade, match outcome & post-game stats               │
├──────────────────────────────────────────────────────────────────┤
│ CORE LAYER                                                       │
│  Movement, auto-attack targeting, skill resolution, damage/HP,    │
│  drop generation, economy (gold flows), fixed-tick simulation,     │
│  entity lifecycle & pooling                                        │
├──────────────────────────────────────────────────────────────────┤
│ FOUNDATION LAYER                                                  │
│  Colyseus connection wrapper, state mirror + interpolator, input   │
│  queue, schema/shared-types package, config/manifest loaders,     │
│  event bus, session/reconnect storage, test harness                │
├──────────────────────────────────────────────────────────────────┤
│ PLATFORM LAYER (engine-provided, no authored code)                │
│  Phaser 3.90 renderer, Node 20 runtime, WebSocket, browser Canvas │
└──────────────────────────────────────────────────────────────────┘
```

### 3.1 Layer assignment per system

| System | Layer | Module boundary | Exclusive ownership |
|---|---|---|---|
| Lobby / room code / role select | Feature | `apps/client` lobby scene + `apps/server` lobby service | Session slots, ready flags, role assignment |
| Mode orchestration (solo/duo/commander) | Feature | Server `MatchRoom` | Mode enum, slot count, win condition |
| Wave director (PvE replacement for commander) | Feature | Server `DirectorAI` + `WaveDirector` | Spawn schedule, wave composition, timers |
| Upgrade 3-choose-1 | Feature | Server `UpgradeSystem` + client panel | Offer pool, rolled options, chosen upgrade |
| Shop / building / class change | Feature | Server `ShopSystem` | Catalog access, purchase validity, class mutation |
| Commander deployment & upgrades | Feature | Server `CommanderSystem` | Formation slots, unit upgrade paths |
| Movement | Core | Server `MovementSystem`; client view-only | Authoritative position/velocity |
| Auto-attack & active skills | Core | Server `CombatSystem` | Target acquisition, hit resolution, cooldowns |
| Drops | Core | Server `DropSystem` | Drop spawn, pickup eligibility |
| Economy (hero gold / commander gold) | Core | Server `EconomySystem` | All gold balances and transfers |
| Fixed-tick simulation | Core | Server room tick loop | Tick number, order of system updates |
| Connection / state sync | Foundation | `net/` client, server transport | Session, snapshot application, interpolation |
| Config & assets | Foundation | `packages/shared/config`, manifest | Loaded balance tables, asset registry |

## 4. Module Ownership Map

### 4.1 Client side (`apps/client`)

| Module | Owns | Exposes | Consumes | Engine APIs used (Phaser 3.90) |
|---|---|---|---|---|
| `BootScene` | Manifest/config preload, connection bootstrap | `booted` event | Shared schema, config | `Scene.preload`, `this.load.*` |
| `LobbyScene` | Create/join room UI, role/hero select, ready toggle | Lobby events → connection | `ClientConnection` | `Scene`, `DOM`/UI containers |
| `MatchScene` | World render, entity views, camera, VFX | Rendered frame | State mirror, interpolator | `Scene.add.sprite`, `Group`, camera |
| `UIScene` (overlay) | HUD, upgrade panel, shop panel, commander panel, game-over panel | User intent → input queue | State mirror, input queue | `Container`, `Text`, `Rectangle`, `Image` |
| `net/ClientConnection` | WS lifecycle, join/reconnect, message dispatch | `send(msg, payload)`, `on(event, cb)` | Colyseus client SDK | `colyseus.js` `Client`/`Room` |
| `net/StateMirror` | Local copy of authoritative state, dirty-diff view for views | Snapshot read API | Room state patch | Schema decoded state |
| `net/Interpolator` | Snapshot history, buffered render interpolation | Interpolated entity pose per frame | State mirror | — |
| `net/InputQueue` | Local input batching, sequence numbers, send cadence | Pending inputs | UI intent | — |
| `entities/HeroView`, `MonsterView`, `ProjectileView` | View instances + pooled sprites | Attach/detach to entity state | Interpolator | Sprite pool via `Group`/recycle |
| `config/` | Load balance JSON, manifest, typed accessors | Read-only config | HTTP fetch | `fetch` |

### 4.2 Server side (`apps/server`)

| Module | Owns | Exposes | Consumes | Engine APIs used (Colyseus 0.16.26) |
|---|---|---|---|---|
| `index.ts` | Server bootstrap, transport, port, room registration | Started server instance | `@colyseus/core`, `@colyseus/ws-transport` | `Server`, `WebSocketTransport` |
| `MatchRoom` | Room lifecycle, tick loop, per-tick system order, state Schema | Room lifecycle hooks | All server systems | `Room<T>`, `onCreate/onJoin/onLeave/onDispose`, `setSimulationInterval` |
| `state/*` | Schema definitions: `RoomState`, `PlayerState`, `EntityState` | Shared schema classes | `@colyseus/schema` | `Schema`, `MapSchema`, `ArraySchema` |
| `MovementSystem` | Authoritative position integration, bounds/clamp | Mutation of entity state | Config, validation | — |
| `CombatSystem` | Targeting, auto-attack cadence, skill resolution, HP/clamp | Damage events, cooldowns | Movement, drops, economy | — |
| `EconomySystem` | Hero gold, commander gold, all income/expense rules | Balances, transfer events | Validation, config | — |
| `DropSystem` | Drop entity spawn, pickup, removal | Drop state | Economy, combat | — |
| `UpgradeSystem` | Level-up triggers, offer roll, choice application | Upgrade offers, applied mods | Config, state | — |
| `ShopSystem` | Shop catalog validity, purchase, building, class change | Purchases, mutations | Economy, validation | — |
| `CommanderSystem` | Buy/deploy/upgrade validation, formation model | Commander actions | Economy, combat | — |
| `WaveDirector` / `DirectorAI` | Wave composition, intermission timers, endless scaling | Phase transitions | Config, state | — |
| `validation/` | All inbound message validation, ownership/rate checks | Accept/reject + reason | State, config | — |

### 4.3 Dependency diagram

```
Client:  UI scenes ──▶ InputQueue ──▶ ClientConnection ──▶ WS
             ▲              ▲                │
             │              │                ▼
          UIScene ◀── StateMirror ◀── State patch (20 Hz)
             ▲              ▲
          MatchScene ◀── Interpolator ◀── StateMirror

Server:  WS transport ──▶ MatchRoom ──▶ systems in fixed tick order
                            │            Movement → Combat → Drops →
                            │            Economy → Upgrades/Shop →
                            │            Commander → WaveDirector
                            ▼
                       Schema RoomState ──▶ 20 Hz broadcast
```

### 4.4 Contract message map (cross-reference to `network-contract.json`)

All names, payloads, rates, and validators are declared in the contract; this table maps each message to its owning server system and authority side.

| Message | Direction | Owning system | Authority / note |
|---|---|---|---|
| `join-room` | C→S | Lobby service / `MatchRoom` | Server assigns slot, sessionId, mode; reconnect restored from held state. |
| `select-role` | C→S | Lobby service | Server enforces mode eligibility and free slot. |
| `select-hero` | C→S | Lobby service / `UpgradeSystem` | Server validates catalog id. |
| `ready-toggle` | C→S | `MatchRoom` ready gate | Server holds start until all slots ready. |
| `move-command` | C→S | `MovementSystem` | Intent only; server integrates and writes position. |
| `activate-skill` | C→S | `CombatSystem` | Server checks cooldown/resource/range, resolves effect. |
| `choose-upgrade` | C→S | `UpgradeSystem` | Server validates against rolled offer set. |
| `shop-buy` | C→S | `ShopSystem` + `EconomySystem` | Server checks funds, eligibility, applies purchase. |
| `commander-buy-monster` | C→S | `CommanderSystem` + `EconomySystem` | Server checks purse and formation capacity. |
| `deploy-formation` | C→S | `CommanderSystem` | Server validates spawn zone and slot ownership. |
| `commander-upgrade-unit` | C→S | `CommanderSystem` + `EconomySystem` | Server checks purse and upgrade path. |
| `pause-toggle` | C→S | `MatchRoom` pause gate | Server freezes tick and timers; client cannot self-pause. |
| `leave-room` | C→S | `MatchRoom` leave handler | Voluntary disconnect; enters grace policy. |
| `room-joined` | S→C | Lobby service | Initial context, catalogs, slot map. |
| `role-accepted` | S→C | Lobby service | Role assignment ack. |
| `phase-changed` | S→C | `WaveDirector` | Phase, wave, countdown broadcast. |
| `upgrade-offers` | S→C | `UpgradeSystem` | Exactly three server-rolled options. |
| `shop-catalog` | S→C | `ShopSystem` | Items, prices, locked eligibility. |
| `commander-catalog` | S→C | `CommanderSystem` | Monster roster, costs, upgrade paths. |
| `event-combat` | S→C | `CombatSystem` | Authoritative damage/death events for VFX. |
| `event-economy` | S→C | `EconomySystem` | Income/expense ledger changes. |
| `event-drop` | S→C | `DropSystem` | Drop spawn/pickup/despawn events. |
| `event-wave` | S→C | `WaveDirector` | Wave start/clear/intermission events. |
| `paused` | S→C | `MatchRoom` | Pause state broadcast to all clients. |
| `game-over` | S→C | `MatchRoom` | Winner, reason, post-game stats. |
| `error` | S→C | `validation/` | Rejected request, stable code, echoed seq. |

## 5. Authority Boundaries

Principle: **the server is the sole authority for anything affecting balance or state truth.** The client renders the mirror and expresses intent; it never simulates outcomes it sends back as facts.

### 5.1 Movement

| Concern | Authority | Rule |
|---|---|---|
| Position / velocity | Server | Client sends a movement intent (direction vector, held/not held) at input cadence. Server integrates on its fixed tick, clamps to bounds and max speed, writes authoritative `x/y`. |
| Collision / separation | Server | Entity separation and obstacle blocking resolved server-side; client shows only the resulting pose. |
| Client-side motion | Client (visual only) | View-side interpolation and minor cosmetic easing are allowed; no predicted position is ever sent as truth. |
| Anti-teleport | Server validation | Per-tick displacement beyond `maxSpeed * tickDt * tolerance` is rejected/clamped; repeated violations flagged (§11). |

### 5.2 Combat

| Concern | Authority | Rule |
|---|---|---|
| Target acquisition / auto-attack | Server | Nearest-valid-target selection, attack range, attack speed all server-computed from entity state and config. |
| Hit resolution / damage | Server | Damage roll, armor/mitigation, crit, HP subtraction, death determination run server-side. Client never reports "hit" or "damage dealt." |
| Active skill | Server | Skill availability (cooldown, resource, target validity) checked server-side; effect applied by server. Client request carries skill id and target point only. |
| Death / respawn / down state | Server | HP=0 transitions, corpse/removal, co-op revive rules decided server-side. |
| Projectiles | Server authoritative, client visual | Spawned/projectile flight may be server-simulated; high-frequency projectile positions may be excluded from schema and recreated visually from server events (§12.2). |

### 5.3 Drops

| Concern | Authority | Rule |
|---|---|---|
| Drop spawn chance / type | Server | Rolled by `DropSystem` on death/clear per config; client cannot spawn drops. |
| Pickup eligibility | Server | Proximity and ownership checked server-side; pickup applied to balance/state. |
| Drop lifetime / cleanup | Server | Despawn timer and removal owned by server. |

### 5.4 Economy

Two separate ledgers, both server-owned:

- **Hero gold:** earned by kills/wave clear; spent in shop on items/buildings/class change.
- **Commander gold (3P mode):** starting purse; **income = damage dealt to heroes + gold refunded on hero kills** (per TR-cmd-004); expense = buying monsters, deploying, upgrading unit types.

| Concern | Authority | Rule |
|---|---|---|
| Balances | Server | Held in schema; never editable by client payload. |
| Income events | Server | Damage events flow into commander income per configured ratio; hero kill grants kill bounty. |
| Spending validity | Server | Sufficient funds, item/unit exists, mode/role eligibility, cooldown/placement rules checked before mutation. Rejected purchases are no-ops with an error reason. |
| Economy reconciliation | Server | Every transfer is derived from an authoritative event; client UI reads balance from state. |

### 5.5 Waves

| Concern | Authority | Rule |
|---|---|---|
| Wave number / composition | Server | `WaveDirector` owns endless scaling: composition, count, spawn schedule, scaling multipliers from `waves.json`/`balance.json`. |
| Phase timing | Server | `playing` → `intermission` → `upgrade`/`shop` → next wave transitions and timers owned by server; client mirrors phase and countdown. |
| PvE director | Server `DirectorAI` | In solo/duo, an internal server-side director replaces the human commander: it spends a simulated purse on spawn waves per director config. |

### 5.6 Boundary summary table

| System | Client may render | Client may request intent | Server decides truth |
|---|---|---|---|
| Movement | ✅ interpolated pose | ✅ direction intent | ✅ position/velocity/collision |
| Combat | ✅ VFX, numbers | ✅ skill cast intent | ✅ target, damage, death, cooldown |
| Drops | ✅ pickup VFX | ✅ (none required) | ✅ spawn, eligibility, lifetime |
| Economy | ✅ balance display | ✅ purchase intent | ✅ balances, income, expenses |
| Waves | ✅ phase/timer display | ✅ (next-wave ready) | ✅ composition, timing, scaling |

## 6. Server Rooms & State Schema

### 6.1 Room model

- One room type: `MatchRoom`, parameterized by `mode` (`solo` | `duo` | `commander`).
- Lobby/creation:
  - Create room with chosen mode; server issues a 6-letter uppercase room code (ambiguous letters excluded).
  - Join by code; public matchmaking list is optional (out of MVP scope, interface reserved).
- Slots:
  - `solo`: 1 hero slot.
  - `duo`: 2 hero slots.
  - `commander`: 2 hero slots + 1 commander slot.
- Room closes when empty past a grace period or after game-over settle.

### 6.2 Role and character selection

1. On join, client sends `select-role` (`hero` | `commander`); commander role is accepted only in `commander` mode and only if the slot is free.
2. Hero then sends `select-hero` with a class id from the server-provided hero catalog.
3. Each player toggles `ready`; start requires all slots filled and ready: solo 1/1, duo 2/2, commander 3/3.
4. Role/class changes are blocked after `playing` phase begins.

### 6.3 State Schema (shared package, compiled to both sides)

Schema lives in `packages/shared/schema` and is imported by server and client; field names and types are mirrored in `network-contract.json` §state.

```
RoomState
  contractVersion: string          // "1.0.0", protocol/contract compatibility
  configVersion: string            // hash of loaded balance/config JSON
  mode: string                     // "solo" | "duo" | "commander"
  phase: string                    // "lobby" | "playing" | "intermission" |
                                   // "upgrade" | "shop" | "gameover"
  wave: int32                      // current wave number (0 = lobby)
  waveTimer: int32                 // seconds remaining in current phase
  tick: int32                      // authoritative fixed-tick counter
  winner: string                   // "" | "heroes" | "commander"
  endReason: string                // "" | "all_heroes_dead" | "survived_target_wave" | "quit"
  commanderGold: int32
  heroesAlive: int32
  players: MapSchema<PlayerState>   // key = sessionId
  entities: MapSchema<EntityState>  // heroes + monsters + persistent drops

PlayerState
  sessionId: string
  slot: int32
  role: string                     // "hero" | "commander" | "director-ai"
  heroClass: string                 // "" for commander
  ready: boolean
  connected: boolean
  name: string
  heroGold: int32
  level: int32
  exp: int32
  selectedUpgrades: ArraySchema<string>

EntityState
  id: string
  kind: string                      // "hero" | "monster" | "drop"
  typeId: string                    // catalog key (hero class / monster type / drop id)
  team: string                      // "hero" | "commander"
  x: float32
  y: float32
  hp: int32
  maxHp: int32
  level: int32
  state: string                     // "idle" | "attack" | "skill" | "move" | "dead"
  targetId: string                  // "" if none
  lastDamageTick: int32
```

Notes:
- Ephemeral projectiles and transient damage numbers are **not** entities in schema; they are derived client-side from server events (§12.2) to keep the 20 Hz payload bounded.
- Server keeps authoritative-only fields (internal cooldown timers, AI state) outside schema or in non-transmitted fields; schema carries only what views/UI need.

## 7. Fixed Tick, Input Sequence, and Synchronization

### 7.1 Fixed simulation tick

- Server fixed tick: **20 Hz (`tickDt = 50 ms`)** via Colyseus `setSimulationInterval`.
- Per-tick system order (deterministic, no wall-clock branching inside a tick):
  1. Apply queued inbound inputs (validated, in arrival order)
  2. `MovementSystem` integrate & separate
  3. `CombatSystem` targeting, attacks, skills, HP
  4. `DropSystem` spawn/pickup/cleanup
  5. `EconomySystem` income/expense settlement
  6. `UpgradeSystem` / `ShopSystem` pending choices
  7. `CommanderSystem` pending deploy/upgrade
  8. `WaveDirector` phase timers, spawn schedule
  9. Broadcast dirty state at 20 Hz; increment `tick`
- All balance math uses fixed integers where possible; fractional values clamped and rounded identically on both sides (server truth).

### 7.2 Input sequence numbers

- Each client maintains its own monotonic `inputSeq` starting at 1. Every client→server message that changes state carries `seq` (int32) plus `tick` of the local snapshot it was built against.
- Server tracks last accepted `seq` per session:
  - Out-of-order gaps are tolerated briefly; duplicate `seq` is discarded.
  - Stale messages (referenced snapshot older than server's current tick beyond a window) are rejected.
  - `seq` gaps and rejected inputs are logged per session for anti-cheat review (§11).
- Reconciliation model for MVP: **server-authoritative with no client prediction.** Movement/skill intents are applied on the next server tick; the client renders the server mirror with interpolation. This trades tight local feel for determinism and simpler anti-cheat; prediction can be added later as an ADR (§13, R-2).

### 7.3 20 Hz state sync and client interpolation

- Server broadcasts schema diffs at the fixed 20 Hz tick (not on every mutation).
- Client keeps a ring buffer of the last **2–3 snapshots (100–150 ms)** with their `tick` stamps.
- Render loop (`requestAnimationFrame`, typically 60–120 fps) interpolates between two buffered snapshots:
  - Render time `t_render = now - interpolationDelay` (delay ≈ 1 snapshot = 50 ms, tunable).
  - Linear pose interpolation for `x/y`; HP/level/UI fields take the latest snapshot directly.
  - If a snapshot is missed (gap > 2 ticks), drop the buffer and snap to the latest snapshot to avoid extrapolation drift.
- Event messages (damage numbers, kill bounties, wave start/clear, upgrade offers) ride on top of state patches and are applied immediately.
- Snapshot payload budget: only dirty entities are serialized by schema diff; dead/removed entities are dropped from the map.

### 7.4 Data flows

**Frame update path (client render):**

```
rAF frame ─▶ Interpolator reads snapshot buffer ─▶ view pose per entity
                ▲
State patch (20 Hz) ─▶ StateMirror applies ─▶ push snapshot into buffer
```

**Input path:**

```
UI intent ─▶ InputQueue stamps seq ─▶ ClientConnection.send ─▶ server validation
                                                                │
                                              accepted ─▶ queued for next tick
                                              rejected ─▶ error event to client
```

**Event/signal path:** systems are decoupled via an internal event bus on each side; server systems publish domain events (damage, kill, gold, drop, wave) that the transport layer maps to messages; client bus routes events to VFX/UI. No module calls another's gameplay internals directly across the network boundary.

**Persistence/load path:** there is no save-game in MVP. Session recovery uses Colyseus reconnect + full snapshot resync (§9). Config/balance tables are loaded read-only at boot from JSON (§13).

**Initialization order:**

```
Client: config/manifest load ─▶ schema classes ready ─▶ connect ─▶ lobby scene
Server: config load ─▶ schema registration ─▶ transport ─▶ room registry ─▶ accept joins
```

## 8. Modes

### 8.1 Single-player (`solo`)

- Reuses the exact same `MatchRoom` loop as multiplayer; the client still connects to the local/remote Colyseus server — there is no separate offline simulation loop. This keeps netcode, validation, and replay paths identical in solo and online.
- One human hero; an internal `DirectorAI` replaces the commander and drives `WaveDirector` per PvE config.
- Win: survive to `targetWave` (configurable in `balance.json`). Defeat: hero dies (all heroes = 1).
- Reconnect after disconnect resumes the same session within the grace window.

### 8.2 Two-player co-op (`duo`)

- Two human heroes share the PvE run; `DirectorAI` controls spawn waves.
- Shared/separate gold: per config (hero gold can be shared pool or individual; default individual with shared wave-clear bonus).
- Down/revive rules: server-owned; defeat only when both heroes are dead.

### 8.3 Three-player versus (`commander`)

- Slots: H1, H2 (heroes), C (commander). C is locked to commander role.
- Hero side loop: auto-attack, active skill, 3-choose-1 upgrades, intermission shop/building/class change.
- Commander side loop:
  - Spend `commanderGold` to buy monster types from the catalog.
  - Deploy into formation lanes/slots; arrange positions before release.
  - Upgrade unit types (level/stat boosts) paid from the same purse.
  - Income: damage dealt to heroes returns gold; each hero kill grants a kill bounty (ratios in `balance.json`).
- Win/loss:
  - **Commander wins:** all heroes are dead (`all_heroes_dead`).
  - **Heroes win:** survive `targetWave`, or destroy the commander anchor if that mechanic is adopted (open question Q-1).
- End state: room enters `gameover`, broadcasts `winner` + `endReason`, then settles and closes after a short post-game window.

## 9. Ready, Pause, Reconnect, Disconnect

### 9.1 Ready

- Per-slot `ready` flag in `PlayerState`; `ready-toggle` flips it.
- Room starts only when all required slots are filled and ready. A non-ready slot blocks start.
- Ready is unset automatically when role/class changes or a player disconnects.

### 9.2 Pause

- Pause is a **server-side** state: server stops advancing the fixed tick and phase timers; clients mirror `phase`/paused flag.
- MVP rule: pause toggled by any hero in `playing`; commander may request; only server applies it. In `lobby`/`gameover` pause is meaningless.
- All clients see the same paused state; resume requires the requester (or host) to toggle again.
- Disconnect grace behaves like a soft pause for the absent slot (§9.3).

### 9.3 Reconnect

- Client persists `sessionId` (and room code) in `localStorage`; on return it calls `join-room` with `reconnectSessionId`.
- Server binds the returning connection to the existing slot and `PlayerState`; `connected` flips back to `true`.
- On reconnect, server sends a full state snapshot; client rebuilds the mirror and snapshot buffer; stale buffered inputs are discarded.
- Grace window: default **30 s** (configurable). Within the window the slot is held; after expiry the slot opens (hero may be AI-taken over per mode rules; commander slot pauses the versus match or AI-director takes over).

### 9.4 Disconnect

- On `onLeave`, server marks `connected = false`, keeps state for the grace window.
- Solo: suspended until reconnect or expiry; expiry closes the room as quit.
- Duo: remaining hero continues; disconnected slot may be AI-controlled or the match pauses pending reconnect (config).
- Commander mode: if commander disconnects, match pauses; AI director may take over commander economy after expiry. If a hero disconnects, the other hero continues against AI-held slot rules.
- Repeated connect/disconnect churn is logged; no vote-to-kick in MVP.

## 10. Anti-Cheat Validation

Server-side validation applies to every inbound message before it touches state. Client is treated as untrusted.

### 10.1 Validation layers

| Layer | Checks |
|---|---|
| Schema/type | Payload decodes against declared types; enums match whitelist; numeric ranges bounded; unknown fields rejected. |
| Ownership | Session may only act on its own slot/role; commander cannot issue hero actions and vice versa. |
| Mode/phase | Action permitted only in the right mode and phase (e.g., shop purchases only in `shop`/intermission; commander buys only in `commander` mode). |
| Balance validity | Sufficient funds, item/unit exists, upgrade offer actually rolled, skill off cooldown, target in range/line-of-effect. |
| Rate/sequence | Per-session input rate cap; `seq` monotonic; duplicates discarded; stale snapshots rejected. |
| Sanity bounds | HP/level/gold clamps; displacement clamp; entity id uniqueness; no duplicate purchase in one tick. |
| Economy integrity | Every credit has a source event; server recomputes income; client-reported balances are ignored. |

### 10.2 Detection and response

- Rejected action: no state mutation; server returns `error`/`reject` with a stable code.
- Threshold-based flags (teleport repeats, impossible damage claims, economy exploits, seq flood) are logged per session for review; MVP does not auto-ban.
- Combat authority means a malicious client cannot claim kills or damage; hit resolution is entirely server-side.
- Reconnect binds to sessionId; a second connection cannot hijack another slot without the stored session token.

## 11. Performance Budget (300 monsters)

### 11.1 Targets

- Server: up to **300 concurrent monsters** per room; per-tick simulation budget ≤ 15 ms on the target server profile (20 Hz tick = 50 ms wall budget); GC pressure bounded by reuse.
- Client: 300 pooled monster views plus heroes/drops at 60 fps on mid-range laptop; per-frame render budget ≤ 16 ms; draw calls minimized via batching/atlas.

### 11.2 Object pooling

- Server: entity objects and per-entity scratch data are recycled from pools; death releases to pool instead of allocation; schema map entries reused where the schema layer allows.
- Client: sprite pools for monsters, projectiles, drops, damage-number labels; views attach/detach to/from pooled instances; no `destroy()` per entity death.
- Pools prewarm to a baseline (e.g., 64 monsters) and grow to the 300 ceiling; shrink only between waves.

### 11.3 Synchronization economy

- Only dirty entities in schema diff; projectiles and transient effects excluded from state.
- Monsters outside the view frustum still simulate server-side (authority), but client culls view instances; no per-entity network message per attack.
- Snapshot interpolation buffer capped at 3 snapshots; old buffers dropped.

### 11.4 Profiling gates

- Load test: headless clients/AI driving a 300-monster wave; assert server tick p95 ≤ 15 ms and client frame p95 ≤ 16 ms (§14.3).
- Watch items: schema map churn, string allocations in hot loops, sprite batch breaks from mixed atlases, text object count.

## 12. Assets Manifest and Config JSON Interface

### 12.1 Asset manifest

`assets/manifest.json` registers every loadable asset; client `BootScene` loads against it before entering the lobby.

```
manifest.json
{
  "version": "1.0.0",
  "assets": [
    {
      "key": "heroes_atlas",
      "url": "assets/sprites/heroes.png",
      "type": "spritesheet",
      "frameWidth": 32, "frameHeight": 32,
      "frames": { /* frame name -> index */ },
      "hash": "<sha256>",
      "sizeBytes": 0
    },
    { "key": "monsters_atlas", "url": "...", "type": "spritesheet", ... },
    { "key": "ui_atlas", "url": "...", "type": "atlas", ... },
    { "key": "bg_tiles", "url": "...", "type": "tileset", ... },
    { "key": "sfx_hit", "url": "...", "type": "audio" }
  ]
}
```

- `hash`/`sizeBytes` support cache-busting and load verification; manifest version feeds `configVersion` display.
- Art source working folder: `art/` (source PSD/ASEPRite/etc.); shipped runtime assets live in `assets/`.

### 12.2 Config JSON interface

All balance/design data is data-driven JSON under `config/`, loaded read-only by both sides where needed; server is authoritative for balance.

| File | Contents | Primary consumer |
|---|---|---|
| `config/heroes.json` | Hero classes: base HP/speed/attack, skill ids, upgrade pools, class-change targets | Server + client catalog |
| `config/monsters.json` | Monster types: stats, cost, upgrade path, AI behavior flags, drop table | Server + commander catalog |
| `config/skills.json` | Active skills: cooldown, range, effect, targeting rule, resource cost | Server |
| `config/upgrades.json` | 3-choose-1 pool: modifiers, rarity, stacking rules | Server |
| `config/shop.json` | Shop items, buildings, costs, building effects, class-change options | Server + client shop UI |
| `config/waves.json` | Endless wave scaling: composition curve, spawn schedule, intermission length | Server director |
| `config/balance.json` | Global knobs: target wave, commander income ratios, kill bounty, grace period, tick rate, sync rate, pool ceilings | Server (client reads display-only values) |

- Each JSON is schema-typed in `packages/shared/config`; unknown keys fail validation at load time.
- `configVersion` (hash of the loaded set) is published in `RoomState`; mismatches between server and a stale client are surfaced in the lobby.
- Client never trusts a JSON payload from its own build for balance decisions; it mirrors server state.

## 13. Test Strategy

### 13.1 Unit tests (pure logic, no network)

- Location: `tests/unit/`.
- Targets:
  - Damage/mitigation/crit formulas; HP clamp; death transition.
  - Economy: commander income from damage + kill bounty; spending validity; insufficient-funds rejection.
  - Upgrade offer roll (pool eligibility, 3-choose-1, stacking).
  - Wave director scaling curve and phase timers.
  - Validation rules: enum/type/range/ownership/phase checks in isolation.
- Harness: Vitest (or Jest) in Node; systems injected with plain state objects, no Colyseus transport.

### 13.2 Integration tests (room lifecycle, in-process)

- Location: `tests/integration/`.
- Targets:
  - Create/join by code; slot/role assignment; ready gating; mode slot counts.
  - State schema round-trip: mutate server state, verify mirror fields on a simulated client.
  - Authority boundary regression: attempt teleport, impossible skill, unaffordable purchase, commander acting as hero → all rejected, state unchanged.
  - Reconnect: disconnect, mark offline, reconnect within grace → slot and state restored.
  - Win/loss paths: all heroes dead → commander win; survive target wave → heroes win.
- Rooms run in-process with an in-memory/local WS transport; no real browser.

### 13.3 Multi-client / stress tests

- Location: `tests/e2e-multi-client/`.
- Harness: multiple headless `colyseus.js` clients against a local server (or raw WS drivers).
- Scenarios:
  - Solo full loop; duo co-op loop; commander 3P loop with human-role commands.
  - 300-monster spawn: assert server tick p95 ≤ 15 ms, no entity leak/pool exhaustion, client (headless render stub) view churn bounded.
  - Reconnect churn and stale-message rejection; duplicate seq handling.
  - Payload size: measure 20 Hz snapshot bytes at 300 monsters; confirm within budget.
- CI matrix: Node 20.x; repeat runs to catch GC/timing regressions.

### 13.4 Test data and fixtures

- Fixed fixture JSON under `tests/fixtures/` exercises edge waves, edge economy, and catalogs; production config remains in `config/`.
- Contract tests parse `network-contract.json` and assert every message name/payload/validator used by server and client is declared.

## 14. Startup and LAN Access

### 14.1 Monorepo layout

```
echoes-of-the-deep/
├── package.json                  # npm workspaces root
├── apps/
│   ├── client/                   # Phaser 3 + Vite
│   │   ├── src/ (scenes/, ui/, net/, entities/, config/)
│   │   └── vite.config.ts
│   └── server/                   # Colyseus 0.16
│       └── src/ (index.ts, rooms/, state/, systems/, validation/)
├── packages/
│   ├── shared/                   # schema, config types, protocol constants
│   └── contract/ (optional)      # generated types from network-contract.json
├── assets/                       # runtime assets + manifest.json
├── art/                          # source art
├── config/                       # balance/wave/hero/monster/shop JSON
├── design/
│   ├── technical-architecture.md
│   └── network-contract.json
└── tests/
    ├── unit/  integration/  e2e-multi-client/  fixtures/
```

Workspaces: `apps/client`, `apps/server`, `packages/shared`. Root install links shared schema/config to both apps.

### 14.2 Local development

- Prerequisites: Node `>=18` (local verified `v20.20.2`), npm `10.x`.
- Commands (to be wired in root `package.json`):
  - `npm install` (root, installs all workspaces)
  - `npm run dev:server` — Colyseus server on `ws://0.0.0.0:2567`
  - `npm run dev:client` — Vite dev server on `http://localhost:5173`, proxying WebSocket `/ws` → `127.0.0.1:2567`
  - `npm run build:client` — static client bundle to `apps/client/dist`
  - `npm test` — unit + integration; `npm run test:e2e` — multi-client stress
- Client connection config: dev points at `ws://localhost:2567`; LAN/remote overridden by lobby settings.

### 14.3 LAN play

- Server binds `0.0.0.0:2567` so LAN peers can reach it; advertise the host's LAN IP discovered from `os.networkInterfaces()` (preferred adapter `eno1np0` on the Linux server profile; on Windows dev, pick the active Ethernet/Wi-Fi IPv4 address).
- LAN clients open the client URL and connect to `ws://<host-lan-ip>:2567`; browser must be served over HTTP on the LAN (Vite host `--host 0.0.0.0`) or the static bundle hosted by the Colyseus server.
- Firewall: inbound TCP 2567 allowed on the host.
- Production option: Colyseus serves the built static client; single origin/port for WS and assets; reverse proxy/TLS in front if deployed beyond LAN.

## 15. Required ADRs (missing decisions to record before coding)

Per the architecture audit, these decisions need standalone ADRs (none exist yet):

| Priority | ADR | Covers TR | Unblocks |
|---|---|---|---|
| Foundation | ADR-0001: Colyseus 0.16 pairing and Node 20 runtime; 0.18 upgrade threshold | TR-net-001, R-1 | Server bootstrap, dependency lockfile |
| Core | ADR-0002: Server-authoritative movement, no client prediction in MVP | TR-sync-001, R-2 | Input pipeline, interpolator |
| Core | ADR-0003: Authority split for combat/drops/economy/waves | TR-auth-001 | Systems design, validation |
| Feature | ADR-0004: Commander economy model (damage income + kill bounty) and versus win condition | TR-cmd-004, TR-cmd-005, Q-1 | Balance tuning, versus room |
| Perf | ADR-0005: Pooling and 300-monster sync budget | TR-perf-001 | Entity lifecycle, payload sizing |
| Net | ADR-0006: Reconnect grace, slot takeover, disconnect policy | TR-room-002 | Room lifecycle implementation |

## 16. Open Questions

| ID | Summary | Priority | Resolution path |
|---|---|---|---|
| Q-1 | Heroes' win condition in commander mode: survive target wave only, or also destroy a commander anchor? | High | ADR-0004 + design decision; schema `endReason` already reserves both. |
| Q-2 | Duo gold: shared pool vs individual; revive/down rules. | Medium | `balance.json` + ADR-0004 adjacent design note. |
| Q-3 | Whether to add client-side movement prediction later if local feel is poor. | Medium | ADR-0002 revisit after playtest; server reconciliation design. |
| Q-4 | Persistent profiles/rankings across sessions — out of MVP, schema reserved. | Low | Future service ADR. |

## 17. Key Risks

- **R-1 (High) — Colyseus version lock:** 0.16 is legacy-tagged; 0.18 needs Node 22 + schema 5 and a verified matching client SDK not on this mirror. Do not casually bump the server major mid-project; track the ADR-0001 upgrade path.
- **R-2 (Medium) — Local feel vs authority:** no prediction in MVP means movement/skill feel follows the 50 ms tick + interpolation; expect playtest feedback. Mitigation: keep interpolation delay tuned; revisit prediction as ADR Q-3.
- **R-3 (Medium) — 300-monster scale:** server AI/combat and client rendering both hit a ceiling; without the §13.3 stress gate early, late waves may degrade. Pooling and schema-diff economy must be validated before content volume grows.
- **R-4 (Medium) — Reconnect fairness:** slot takeover/AI rules versus human opponents can be abused if disconnected players dodge loss; policy must match competitive intent (Q-1/Q-2).
- **R-5 (Low) — Config drift:** client/build and server balance JSON can drift; `configVersion` mismatch surfacing and contract tests are the guardrail.
- **R-6 (Low) — LAN/networking assumptions:** `ws://` over plain HTTP, LAN firewall, and NAT assumptions hold for LAN only; public internet deployment needs proxy/TLS and possibly a tunnel.
