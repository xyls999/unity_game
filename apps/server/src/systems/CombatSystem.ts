import {
  angleDegDiff,
  computeDamage,
  computeHeal,
  dist,
  pointToSegment,
  roundHalfUp,
} from "./formulas";
import type { TickContext } from "./types";
import type { RuntimeEntity } from "../state/Runtime";
import type { SkillCfg } from "../config/ConfigDatabase";
import {
  spawnRingNova16Way,
  spawnRingNova24Way,
  spawnSpiral8Arm,
  spawnShotgunSpread,
  spawnMachineGunStream,
  spawnSeekingWisps,
  spawnCrossBeam,
  spawnSwarmHomingMissiles,
  spawnSupersonicSniperBolt,
  steerVelocityTowards,
  calculateSniperAim,
  getSniperSightState,
  type BulletDef,
} from "./BulletHell";

let projCounter = 0;

/**
 * Authoritative combat: hero manual attacks and active skills, monster AI
 * steering and skills, boss phases, projectiles, ground zones, traps,
 * telegraphs and death/drop resolution. The server owns every outcome; the
 * client only renders events and state mirrors.
 */
export class CombatSystem {
  executeDash(ctx: TickContext, hero: RuntimeEntity, dirX: number, dirY: number, chargesLeft: number): void {
    const originX = hero.x;
    const originY = hero.y;
    const isWeakened = hero.stateData.isGuarding || chargesLeft <= 0;
    const dashDist = isWeakened ? 110 : 180;
    let travelled = 0;
    for (let step = 10; step <= dashDist; step += 10) {
      const nx = hero.x + dirX * step;
      const ny = hero.y + dirY * step;
      if (nx < 40 || nx > 2520 || ny < 40 || ny > 1560) break;
      if (ctx.world.obstacles.some((o) => dist(o.x, o.y, nx, ny) < o.r + hero.radius)) break;
      travelled = step;
    }
    hero.x += dirX * travelled;
    hero.y += dirY * travelled;
    hero.stateData.invulnerableUntil = ctx.tick + Math.ceil(0.25 / ctx.dtSec);

    let threatFound = false;
    let threatId = "";

    // 1. Check enemy projectiles near origin
    for (const proj of ctx.world.projectiles) {
      if (proj.team === "enemy") {
        if (dist(originX, originY, proj.x, proj.y) <= 120) {
          threatFound = true;
          proj.lifeSec = 0;
          threatId = proj.sourceId;
          break;
        }
      }
    }

    // 2. Check nearby attacking or telegraphing monsters
    if (!threatFound) {
      for (const m of ctx.world.monsterEntities()) {
        if (m.state !== "dead") {
          const isTelegraphing = Number(m.stateData.windupTimer ?? 0) > 0 ||
            Boolean(m.stateData.isLeaping) ||
            (Number(m.stateData.windupUntil ?? 0) > ctx.tick);
          const inRange = dist(originX, originY, m.x, m.y) <= m.panel.range + 85;
          if (isTelegraphing || inRange) {
            threatFound = true;
            threatId = m.id;
            break;
          }
        }
      }
    }

    if (threatFound) {
      ctx.world.bulletTimeTimer = 1.8;
      const threatMonster = ctx.world.entities.get(threatId);
      if (threatMonster && threatMonster.kind === "monster") {
        threatMonster.buffs.push({ type: "stun", value: 1.0, durationSec: 2.2, sourceId: hero.id });
        threatMonster.stateData.lockedUntil = ctx.tick + Math.ceil(2.2 / ctx.dtSec);
        threatMonster.stateData.confusedUntil = ctx.tick + Math.ceil(2.2 / ctx.dtSec);
        threatMonster.stateData.moveX = 0;
        threatMonster.stateData.moveY = 0;
      }
      ctx.room.emitCombat({
        kind: "perfect_dodge",
        sourceId: hero.id,
        targetId: threatId,
        amount: 0,
        crit: true,
        x: hero.x,
        y: hero.y,
        durationSec: 1.8,
      });
    }

    ctx.room.emitCombat({
      kind: "dash_flash",
      sourceId: hero.id,
      targetId: "",
      amount: chargesLeft,
      crit: false,
      x: hero.x,
      y: hero.y,
      dirX,
      dirY,
      length: travelled,
    });
  }

  private passiveRegenTimers = new Map<string, number>();
  private survivorsWeaponTimers = new Map<string, { garlicTimer: number; knifeTimer: number; lightningTimer: number }>();

  update(ctx: TickContext): void {
    this.decrementTimers(ctx);
    this.updatePassiveHpRegen(ctx);
    this.updateGuardStamina(ctx);
    this.processPendingCasts(ctx);
    this.updateSurvivorsAutoWeapons(ctx);
    this.monsterAI(ctx);
    this.updateProjectiles(ctx);
    this.updateZones(ctx);
    this.updateTraps(ctx);
    this.resolveTelegraphs(ctx);
    this.processDeaths(ctx);
  }

  // ------------------------------------------------------------ timers

  private updateSurvivorsAutoWeapons(ctx: TickContext): void {
    if (ctx.state.phase !== "playing" || ctx.state.paused) return;
    for (const hero of ctx.world.heroEntities()) {
      if (hero.state === "dead") continue;
      const player = ctx.state.players.get(hero.sessionId);
      const isTestWeapon = Boolean((ctx.room as any).debug?.survivorsWeapons || (ctx.room as any).debug?.demoVfx);
      const hasRune = isTestWeapon || Boolean(player?.ownedItems.includes('item_holy_bible') || player?.stackCounts.get('passive_holy_runes'));
      const hasGarlic = isTestWeapon || Boolean(player?.ownedItems.includes('item_garlic_aura') || player?.stackCounts.get('passive_garlic_aura'));
      const hasKnife = isTestWeapon || Boolean(player?.ownedItems.includes('item_knife_volley') || player?.stackCounts.get('passive_knife_volley'));
      const hasLightning = isTestWeapon || Boolean(player?.ownedItems.includes('item_lightning_ring') || (player?.stackCounts.get('passive_chain_lightning') ?? 0) > 0);

      let timers = this.survivorsWeaponTimers.get(hero.id);
      if (!timers) {
        timers = { garlicTimer: 0, knifeTimer: 0, lightningTimer: 0 };
        this.survivorsWeaponTimers.set(hero.id, timers);
      }

      // 1. Orbiting Holy Runes / King Bible: 3 runes orbiting at radius 85px
      if (hasRune) {
        const runeCount = 3;
        const runeRadius = 85;
        const angleBase = (ctx.tick * ctx.dtSec) * 3.4;
        for (let i = 0; i < runeCount; i++) {
          const ang = angleBase + (i * Math.PI * 2) / runeCount;
          const rx = hero.x + Math.cos(ang) * runeRadius;
          const ry = hero.y + Math.sin(ang) * runeRadius;
          const targets = this.circleTargets(ctx, "enemy", 36, rx, ry);
        for (const t of targets) {
          if (t.state === "dead" || Number(t.stateData.lastRuneHitTick ?? 0) + 8 > ctx.tick) continue;
          t.stateData.lastRuneHitTick = ctx.tick;
          const dmg = Math.max(2, Math.round(hero.panel.atk * 0.9));
          this.applyHit(ctx, hero.id, t, dmg, false, undefined);
          const kx = t.x - hero.x;
          const ky = t.y - hero.y;
          const km = Math.hypot(kx, ky) || 1;
          t.x = Math.max(40, Math.min(2520, t.x + (kx / km) * 35));
          t.y = Math.max(40, Math.min(1560, t.y + (ky / km) * 35));
          ctx.room.emitCombat({
            kind: "vfx_burst",
            skillId: "vfx_holy_rune_hit",
            sourceId: hero.id,
            targetId: t.id,
            amount: dmg,
            crit: false,
            x: Math.round(rx),
            y: Math.round(ry),
          });
        }
      }
    }

      // 2. Garlic Radiant Aura: pulses every 0.6s
      if (hasGarlic) {
        timers.garlicTimer += ctx.dtSec;
        if (timers.garlicTimer >= 0.6) {
          timers.garlicTimer = 0;
          const auraRadius = 105;
          const enemies = this.circleTargets(ctx, "enemy", auraRadius, hero.x, hero.y);
          if (enemies.length > 0) {
            const dmg = Math.max(1, Math.round(hero.panel.atk * 0.45));
            for (const e of enemies) {
              this.applyHit(ctx, hero.id, e, dmg, false, undefined);
              e.buffs.push({ type: "slow", value: 0.25, durationSec: 0.8, sourceId: hero.id });
            }
            ctx.room.emitCombat({
              kind: "vfx_burst",
              skillId: "vfx_garlic_pulse",
              sourceId: hero.id,
              targetId: hero.id,
              amount: dmg,
              crit: false,
              x: Math.round(hero.x),
              y: Math.round(hero.y),
              radius: auraRadius,
            });
          }
        }
      }

      // 3. Magic Knife Volley: every 1.4s fires 2 rapid piercing daggers towards nearest enemy
      if (hasKnife) {
        timers.knifeTimer += ctx.dtSec;
        if (timers.knifeTimer >= 1.4) {
          timers.knifeTimer = 0;
          const nearest = this.nearestFrom(ctx, "enemy", hero.x, hero.y);
          if (nearest && dist(hero.x, hero.y, nearest.x, nearest.y) <= 450) {
            const aimAng = Math.atan2(nearest.y - hero.y, nearest.x - hero.x);
            for (const offset of [-0.08, 0.08]) {
              const vx = Math.cos(aimAng + offset) * 780;
              const vy = Math.sin(aimAng + offset) * 780;
              ctx.world.projectiles.push({
                id: `proj-knife-${++projCounter}`,
                sourceId: hero.id,
                team: "hero",
                kind: "arrow",
                skillId: "item_shuriken",
                x: hero.x + Math.cos(aimAng) * 20,
                y: hero.y + Math.sin(aimAng) * 20,
                vx,
                vy,
                speed: 780,
                coef: 0.85,
                pierce: 1,
                lifeSec: 0.7,
                hitRadius: 10,
                bounced: 0,
                hitIds: new Set(),
                extra: {},
              });
            }
            ctx.room.emitCombat({
              kind: "vfx_burst",
              skillId: "vfx_knife_volley",
              sourceId: hero.id,
              targetId: nearest.id,
              amount: 0,
              crit: false,
              x: Math.round(hero.x),
              y: Math.round(hero.y),
            });
          }
        }
      }

      // 4. Lightning Ring: every 3.2s strikes 2 random enemies with thunderbolts!
      if (hasLightning) {
        timers.lightningTimer += ctx.dtSec;
        if (timers.lightningTimer >= 3.2) {
          timers.lightningTimer = 0;
          const pool = ctx.world.monsterEntities().filter(m => m.state !== "dead" && dist(hero.x, hero.y, m.x, m.y) <= 550);
          if (pool.length > 0) {
            const count = Math.min(pool.length, 2);
            for (let i = 0; i < count; i++) {
              const victim = pool[Math.floor(ctx.world.rng.next() * pool.length)];
              const dmg = Math.max(3, Math.round(hero.panel.atk * 1.5));
              this.applyHit(ctx, hero.id, victim, dmg, true, undefined);
              ctx.room.emitCombat({
                kind: "vfx_burst",
                skillId: "vfx_chain_lightning",
                sourceId: hero.id,
                targetId: victim.id,
                amount: dmg,
                crit: true,
                x: Math.round(victim.x),
                y: Math.round(victim.y),
              });
            }
          }
        }
      }
    }
  }

  private updateGuardStamina(ctx: TickContext): void {
    if (ctx.state.phase !== "playing" || ctx.state.paused) return;
    for (const hero of ctx.world.heroEntities()) {
      if (hero.state === "dead" || !hero.stateData.isGuarding) {
        hero.stateData.guardHoldTimer = 0;
        continue;
      }
      hero.stateData.guardHoldTimer = Number(hero.stateData.guardHoldTimer ?? 0) + ctx.dtSec;
    }
  }

  private breakGuard(ctx: TickContext, hero: RuntimeEntity, sourceId?: string): void {
    hero.stateData.isGuarding = false;
    hero.stateData.guardStartTick = 0;
    hero.stateData.guardHoldTimer = 0;
    hero.shield = 0;
    hero.stateData.brokenUntil = ctx.tick + Math.ceil(1.5 / ctx.dtSec);
    ctx.room.emitCombat({
      kind: "guard_break",
      sourceId: hero.id,
      targetId: sourceId ?? hero.id,
      skillId: "guard_break",
      amount: 0,
      crit: true,
      x: hero.x,
      y: hero.y,
    });
  }

  private handleSuccessfulParry(ctx: TickContext, hero: RuntimeEntity): void {
    const player = ctx.state.players.get(hero.sessionId) ?? ctx.state.players.get(hero.id.replace("hero-", ""));
    if (player) {
      player.staminaCharges = Math.min(player.maxStaminaCharges, player.staminaCharges + 1);
    }
  }

  private updatePassiveHpRegen(ctx: TickContext): void {
    if (ctx.state.phase !== "playing" || ctx.state.paused) return;
    for (const hero of ctx.world.heroEntities()) {
      if (hero.state === "dead" || hero.hp >= hero.maxHp) {
        this.passiveRegenTimers.delete(hero.id);
        continue;
      }
      const timer = (this.passiveRegenTimers.get(hero.id) ?? 0) + ctx.dtSec;
      if (timer >= 2.0) {
        this.passiveRegenTimers.set(hero.id, timer - 2.0);
        const baseHeal = Math.max(1, Math.round(hero.maxHp * 0.015));
        const regenBonus = Math.round(hero.panel.hpRegen ?? 0);
        const heal = baseHeal + regenBonus;
        hero.hp = Math.min(hero.maxHp, hero.hp + heal);
      } else {
        this.passiveRegenTimers.set(hero.id, timer);
      }
    }
  }

  private decrementTimers(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    for (const e of world.entities.values()) {
      if (e.state === "dead") continue;
      e.attackCooldown = Math.max(0, e.attackCooldown - dtSec);
      for (const [skillId, cd] of e.cooldowns) {
        e.cooldowns.set(skillId, Math.max(0, cd - dtSec));
      }
      for (const b of e.buffs) b.durationSec -= dtSec;
      e.buffs = e.buffs.filter((b) => b.durationSec > 0);
    }
  }

  // ----------------------------------------------------- pending casts

  private processPendingCasts(ctx: TickContext): void {
    const casts = ctx.room.drainPendingCasts();
    for (const cast of casts) {
      if (cast.kind !== "activate-skill") continue;
      const hero = worldHeroBySession(ctx, cast.sessionId);
      if (!hero || hero.state === "dead") continue;
      const skill = ctx.config.skill(cast.skillId ?? "");
      if (!skill) {
        ctx.room.rejectCast(cast, "UNKNOWN_CATALOG_ID", "unknown skill");
        continue;
      }
      if (skill.category === 'hero-ult' && skill.ownerId !== hero.typeId) {
        ctx.room.rejectCast(cast, 'INVALID_TARGET', 'ultimate does not belong to this profession');
        continue;
      }
      if (!Number.isFinite(cast.targetX ?? 0) || !Number.isFinite(cast.targetY ?? 0)) {
        ctx.room.rejectCast(cast, 'INVALID_TARGET', 'target coordinates must be finite');
        continue;
      }
      if (skill.id.endsWith('_auto')) {
        if (skill.id !== hero.stateData.autoSkill) {
          ctx.room.rejectCast(cast, 'INVALID_TARGET', 'basic attack does not belong to this profession');
          continue;
        }
        this.heroAttack(ctx, hero, skill, cast.targetX ?? hero.x, cast.targetY ?? hero.y, Boolean(cast.charged));
        continue;
      }
      const player = ctx.room.state.players.get(cast.sessionId);
      const isLearned = !ctx.room.firstActOnly ||
        Boolean(player?.ownedItems.includes(skill.id)) ||
        Boolean((hero.stateData.extraSkills as string[] | undefined)?.includes(skill.id)) ||
        Boolean((hero.stateData.activeSkills as string[] | undefined)?.includes(skill.id));
      if (!isLearned) {
        ctx.room.rejectCast(cast, 'ROLE_NOT_ELIGIBLE', 'skill not learned yet');
        continue;
      }
      if ((hero.cooldowns.get(skill.id) ?? 0) > 0) {
        ctx.room.rejectCast(cast, "ON_COOLDOWN", "skill on cooldown");
        continue;
      }
      this.castSkill(ctx, hero, skill, cast.targetX ?? 0, cast.targetY ?? 0);
      const cdr = Math.max(0.35, 1 - hero.panel.cooldownReduction);
      hero.cooldowns.set(skill.id, Number((skill.cooldownSec * cdr).toFixed(2)));
    }
  }

  private castSkill(
    ctx: TickContext,
    source: RuntimeEntity,
    skill: SkillCfg,
    tx: number,
    ty: number,
  ): void {
    const range = (skill.range ?? {}) as Record<string, unknown>;

    if (ctx.config.heroAdv(skill.ownerId) && skill.category === 'hero-ult') {
      this.castAscension(ctx, source, skill, tx, ty);
      return;
    }
    if(skill.id==='skl_ult_tao_guardian'||skill.id==='skl_tao_spring') {
      const guardian=skill.id.includes('guardian');const x=source.x+source.facingX*24,y=source.y+source.facingY*24;
      ctx.world.traps.push({id:`ward-${++projCounter}`,kind:guardian?'turret':'totem',skillId:skill.id,x,y,sourceId:source.id,lifeSec:guardian?7:6,triggerRadius:guardian?420:135,state:{cd:0}});
      ctx.room.emitCombat({sourceId:source.id,targetId:'',amount:0,crit:false,kind:guardian?'ult_cast':'trap_placed',skillId:skill.id,x,y,radius:guardian?92:135,durationSec:guardian?7:6});return;
    }
    // Paladin Advanced Skills
    if (skill.id === 'skl_adv_paladin_sanctuary') {
      const rad = 160;
      ctx.world.zones.push({
        id: `sanctuary-${++projCounter}`,
        x: source.x,
        y: source.y,
        radius: rad,
        dps: source.panel.atk * 1.1,
        durationSec: 6.0,
        kind: 'nova_refuge',
        team: source.team,
        sourceId: source.id,
        skillId: skill.id,
      });
      for (const a of this.circleTargets(ctx, 'hero', rad, source.x, source.y)) {
        a.buffs.push({ type: 'damageTakenMul', value: 0.65, durationSec: 6.0, sourceId: source.id });
        const healAmt = Math.round(a.maxHp * 0.20);
        a.hp = Math.min(a.maxHp, a.hp + healAmt);
        ctx.room.emitCombat({ kind: 'heal', sourceId: source.id, targetId: a.id, skillId: skill.id, amount: healAmt, crit: false });
      }
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'vfx_burst', skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: rad, durationSec: 6.0 });
      return;
    }
    if (skill.id === 'skl_adv_paladin_oath_shield') {
      const dashDist = 130;
      source.x = Math.max(40, Math.min(2520, source.x + source.facingX * dashDist));
      source.y = Math.max(40, Math.min(1560, source.y + source.facingY * dashDist));
      const targets = this.sectorTargets(ctx, source, source.facingX, source.facingY, 140, 90);
      this.damageTargets(ctx, source, targets, skill, false);
      for (const t of targets) {
        t.buffs.push({ type: 'stun', value: 1.0, durationSec: 1.2, sourceId: source.id });
        t.stateData.lockedUntil = ctx.tick + Math.ceil(1.2 / ctx.dtSec);
      }
      source.shield = Math.max(source.shield, Math.round(source.maxHp * 0.35));
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'slash', skillId: skill.id, x: source.x, y: source.y, dirX: source.facingX, dirY: source.facingY, length: 140 });
      return;
    }

    // Berserker Advanced Skills
    if (skill.id === 'skl_adv_berserker_rampage_charge') {
      const dashDist = 260;
      source.x = Math.max(40, Math.min(2520, source.x + source.facingX * dashDist));
      source.y = Math.max(40, Math.min(1560, source.y + source.facingY * dashDist));
      const targets = this.sectorTargets(ctx, source, source.facingX, source.facingY, 150, 110);
      this.damageTargets(ctx, source, targets, skill, false);
      const healAmt = Math.round(source.maxHp * 0.15);
      source.hp = Math.min(source.maxHp, source.hp + healAmt);
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: healAmt, crit: true, kind: 'heal', skillId: skill.id, x: source.x, y: source.y });
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'slash', skillId: skill.id, x: source.x, y: source.y, dirX: source.facingX, dirY: source.facingY, length: 150 });
      return;
    }
    if (skill.id === 'skl_adv_berserker_bloodrage') {
      source.buffs.push({ type: 'atkSpeedMul', value: 1.6, durationSec: 6.0, sourceId: source.id });
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'vfx_burst', skillId: skill.id, x: source.x, y: source.y, radius: 100 });
      return;
    }

    // Ranger Advanced Skills
    if (skill.id === 'skl_adv_windwalker_gale_step') {
      source.x = Math.max(40, Math.min(2520, source.x - source.facingX * 150));
      source.y = Math.max(40, Math.min(1560, source.y - source.facingY * 150));
      this.spawnSpreadProjectiles(ctx, source, Math.atan2(source.facingY, source.facingX), 5, Math.PI * 0.35, {
        ...skill,
        damage: { coef: 1.2 },
        projectile: { type: "arrow", speedPxPerSec: 880, pierce: 2, hitRadius: 10, lifeSec: 0.8 },
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'vfx_burst', skillId: skill.id, x: source.x, y: source.y, radius: 80 });
      return;
    }
    if (skill.id === 'skl_hero_mage_echo_blast') {
      const dx = tx - source.x;
      const dy = ty - source.y;
      const mag = Math.hypot(dx, dy) || 1;
      const nx = dx / mag;
      const ny = dy / mag;
      source.facingX = nx;
      source.facingY = ny;
      const rad = 320;
      const targets = this.sectorTargets(ctx, source, nx, ny, rad, 110);
      this.damageTargets(ctx, source, targets, { ...skill, damage: { coef: 2.4 } }, false);
      for (const t of targets) {
        t.buffs.push({ type: 'burn', value: source.panel.atk * 0.4, durationSec: 3.5, sourceId: source.id });
      }
      ctx.room.emitCombat({
        sourceId: source.id,
        targetId: '',
        amount: 0,
        crit: true,
        kind: 'slash',
        skillId: skill.id,
        x: Math.round(source.x),
        y: Math.round(source.y),
        dirX: nx,
        dirY: ny,
        length: rad,
      });
      return;
    }
    if (skill.id === 'item_shuriken' || skill.id === 'skl_item_shuriken') {
      this.spawnSpreadProjectiles(ctx, source, Math.atan2(source.facingY, source.facingX), 3, Math.PI * 0.25, {
        ...skill,
        damage: { coef: 1.5 },
        projectile: { type: "arrow", speedPxPerSec: 920, pierce: 2, hitRadius: 8, lifeSec: 0.65 },
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'slash', skillId: skill.id, x: source.x, y: source.y, dirX: source.facingX, dirY: source.facingY, length: 180 });
      return;
    }
    if (skill.id === 'item_frost_bomb' || skill.id === 'skl_item_frost_bomb') {
      const rad = 160;
      const targets = this.circleTargets(ctx, "enemy", rad, tx || source.x, ty || source.y);
      for (const t of targets) {
        t.buffs.push({ type: 'stun', value: 1.0, durationSec: 2.0, sourceId: source.id });
        t.stateData.lockedUntil = ctx.tick + Math.ceil(2.0 / ctx.dtSec);
      }
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'vfx_burst', skillId: skill.id, x: Math.round(tx || source.x), y: Math.round(ty || source.y), radius: rad });
      return;
    }
    if (skill.id === 'skl_adv_starfall_charged_shot') {
      this.spawnSpreadProjectiles(ctx, source, Math.atan2(source.facingY, source.facingX), 1, 0, {
        ...skill,
        damage: { coef: 2.8 },
        projectile: { type: "arrow", speedPxPerSec: 1200, pierce: 99, hitRadius: 14, lifeSec: 1.0 },
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: '', amount: 0, crit: true, kind: 'slash', skillId: skill.id, x: source.x, y: source.y, dirX: source.facingX, dirY: source.facingY, length: 300 });
      return;
    }

    if(skill.id==='skl_ult_assassin_eclipse') {
      const stealthDur = 6.0;
      source.buffs.push({ type: 'stealth', value: 1.0, durationSec: stealthDur, sourceId: source.id });
      source.buffs.push({ type: 'speedMul', value: 1.5, durationSec: stealthDur, sourceId: source.id });
      source.buffs.push({ type: 'critChanceAdd', value: 0.85, durationSec: stealthDur, sourceId: source.id });
      for (const m of ctx.world.monsterEntities()) {
        if (m.targetId === source.id) {
          m.targetId = '';
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
        }
      }
      ctx.room.emitCombat({sourceId:source.id,targetId:'',amount:0,crit:true,kind:'ult_cast',skillId:skill.id,x:source.x,y:source.y,radius:120,durationSec:stealthDur});
      return;
    }
    if(skill.id==='skl_reaver_drain') {
      const rad=Number(range.radius);const targets=this.circleTargets(ctx,'enemy',rad,source.x,source.y);
      for(const t of targets)this.damageEntity(ctx,source.id,t,Number(skill.damage?.coef),skill);
      if(targets.length){const hp=Math.min(source.maxHp-source.hp,Math.ceil(source.panel.atk*.8*Math.min(4,targets.length)));source.hp+=hp;ctx.room.emitCombat({sourceId:source.id,targetId:source.id,amount:hp,crit:false,kind:'heal',skillId:skill.id});}
      ctx.room.emitCombat({sourceId:source.id,targetId:'',amount:0,crit:false,kind:'vfx_burst',skillId:skill.id,x:source.x,y:source.y,radius:rad});return;
    }
    if(skill.id==='skl_ult_reaver_pyre'){
      const r=Number(range.radius);this.damageTargets(ctx,source,this.circleTargets(ctx,'enemy',r,tx,ty),skill,false);
      ctx.world.zones.push({id:`pyre-${++projCounter}`,x:tx,y:ty,radius:r,dps:source.panel.atk*1.5,durationSec:5,kind:'fire',team:source.team,sourceId:source.id});
      ctx.room.emitCombat({sourceId:source.id,targetId:'',amount:0,crit:false,kind:'ult_cast',skillId:skill.id,x:tx,y:ty,radius:r});return;
    }
    // Item trap placements (mine, heal totem, sentry turret, briar trap)
    if (skill.id === "skl_item_mine") {
      const existingMines = ctx.world.traps.filter((t) => t.kind === "mine");
      if (existingMines.length >= 3) existingMines[0].lifeSec = 0;
      const trapId = `trap-${++projCounter}`;
      ctx.world.traps.push({
        id: trapId,
        kind: "mine",
        x: source.x,
        y: source.y,
        lifeSec: 25,
        triggerRadius: Number(range.triggerRadius ?? 55),
        sourceId: source.id,
        skillId: skill.id,
        state: {},
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: trapId, amount: 0, crit: false, kind: "trap_placed", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: 90, durationSec: 25 });
      return;
    }
    if (skill.id === "skl_item_heal_totem") {
      const trapId = `trap-${++projCounter}`;
      ctx.world.traps.push({
        id: trapId,
        kind: "totem",
        x: source.x,
        y: source.y,
        lifeSec: 8,
        triggerRadius: 135,
        sourceId: source.id,
        skillId: skill.id,
        state: {},
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: trapId, amount: 0, crit: false, kind: "trap_placed", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: 135, durationSec: 8 });
      return;
    }
    if (skill.id === "skl_item_sentry_turret") {
      const trapId = `trap-${++projCounter}`;
      ctx.world.traps.push({
        id: trapId,
        kind: "turret",
        x: source.x,
        y: source.y,
        lifeSec: 12,
        triggerRadius: 420,
        sourceId: source.id,
        skillId: skill.id,
        state: { cd: 0 },
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: trapId, amount: 0, crit: false, kind: "trap_placed", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: 220, durationSec: 12 });
      return;
    }
    if (skill.id === "skl_hero_ranger_briar_trap") {
      const trapId = `trap-${++projCounter}`;
      ctx.world.traps.push({
        id: trapId,
        kind: "briar_trap",
        x: source.x,
        y: source.y,
        lifeSec: 8,
        triggerRadius: 85,
        sourceId: source.id,
        skillId: skill.id,
        state: {},
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: trapId, amount: 0, crit: false, kind: "trap_placed", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: 85, durationSec: 8 });
    }
    if (skill.id === "skl_item_boomerang") {
      const dx = (tx || source.x + source.facingX * 120) - source.x;
      const dy = (ty || source.y + source.facingY * 120) - source.y;
      this.spawnBoomerang(ctx, source, dx, dy, skill);
      return;
    }
    if (skill.id === "skl_item_meteor_scroll") {
      const mx = tx || source.x + source.facingX * 160;
      const my = ty || source.y + source.facingY * 160;
      this.telegraphCircle(ctx, source, mx, my, Number(range.radius ?? 170), skill);
      return;
    }

    if (skill.id === 'skl_hero_warrior_bulwark') source.stateData.parryUntil = ctx.tick + Math.ceil(.4/ctx.dtSec);
    if (skill.id === "skl_ult_warrior_sword_tempest") {
      const rad = Number(range.radius ?? 270);
      const targets = this.circleTargets(ctx, "enemy", rad, source.x, source.y);
      this.damageTargets(ctx, source, targets, skill, false);
      this.applyOnHitEffects(ctx, source, targets, skill);
      source.shield += Math.max(20, Math.round(source.panel.atk * 4));
      ctx.world.zones.push({
        id: `zone-${++projCounter}`,
        x: source.x,
        y: source.y,
        radius: rad,
        dps: Math.max(8, source.panel.atk * 1.2),
        durationSec: 4.5,
        kind: "ult_warrior",
        team: source.team,
        sourceId: source.id,
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: true, kind: "ult_cast", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: rad, durationSec: 4.5 });
      ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: true, kind: "vfx_burst", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: rad });
      return;
    }
    if (skill.id === "skl_ult_ranger_star_barrage") {
      const aimX = tx || source.x + source.facingX * 180;
      const aimY = ty || source.y + source.facingY * 180;
      const baseAngle = Math.atan2(aimY - source.y, aimX - source.x);
      this.spawnSpreadProjectiles(ctx, source, baseAngle, 16 + source.panel.multishot, Math.PI * 2, skill);
      this.spawnSpreadProjectiles(ctx, source, baseAngle, 7 + source.panel.multishot, Math.PI * 0.45, skill);
      const rad = Number(range.radius ?? 260);
      ctx.world.zones.push({
        id: `zone-${++projCounter}`,
        x: aimX,
        y: aimY,
        radius: rad,
        dps: Math.max(8, source.panel.atk * 1.15),
        durationSec: 4.5,
        kind: "ult_ranger",
        team: source.team,
        sourceId: source.id,
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: true, kind: "ult_cast", skillId: skill.id, x: Math.round(aimX), y: Math.round(aimY), radius: rad, durationSec: 4.5 });
      ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: true, kind: "vfx_burst", skillId: skill.id, x: Math.round(aimX), y: Math.round(aimY), radius: rad });
      return;
    }
    if (skill.id === "skl_ult_mage_arcane_nova") {
      const aimX = tx || source.x + source.facingX * 180;
      const aimY = ty || source.y + source.facingY * 180;
      const rad = Number(range.radius ?? 290);
      const targets = this.circleTargets(ctx, "enemy", rad, aimX, aimY);
      this.damageTargets(ctx, source, targets, skill, false);
      this.applyOnHitEffects(ctx, source, targets, skill);
      ctx.world.zones.push({
        id: `zone-${++projCounter}`,
        x: aimX,
        y: aimY,
        radius: rad,
        dps: Math.max(10, source.panel.atk * 1.3),
        durationSec: 5.0,
        kind: "ult_mage",
        team: source.team,
        sourceId: source.id,
      });
      ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: true, kind: "ult_cast", skillId: skill.id, x: Math.round(aimX), y: Math.round(aimY), radius: rad, durationSec: 5.0 });
      ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: true, kind: "vfx_burst", skillId: skill.id, x: Math.round(aimX), y: Math.round(aimY), radius: rad });
      return;
    }

    switch (skill.targeting) {
      case "self": {
        if (Number(range.radius ?? 0) > 0 && Number(skill.damage?.coef ?? 0) > 0) {
          const targets = this.circleTargets(ctx, source.team === "hero" ? "enemy" : "hero", Number(range.radius), source.x, source.y);
          this.damageTargets(ctx, source, targets, skill, false);
          this.applyOnHitEffects(ctx, source, targets, skill);
          ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "vfx_burst", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: Number(range.radius) });
        } else {
          this.applySelfEffects(ctx, source, skill);
          ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "vfx_burst", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), radius: 130 });
        }
        break;
      }
      case "direction": {
        const dx = tx - source.x;
        const dy = ty - source.y;
        const mag = Math.hypot(dx, dy) || 1;
        const nx = dx / mag;
        const ny = dy / mag;
        source.facingX = nx;
        source.facingY = ny;
        if (Number(range.pellets ?? 0) > 1 && skill.projectile?.type && skill.projectile.type !== "none") {
          const count = Number(range.pellets) + source.panel.multishot;
          const arcRad = ((Number(range.angleDeg ?? 48)) * Math.PI) / 180;
          this.spawnSpreadProjectiles(ctx, source, Math.atan2(ny, nx), count, arcRad, skill);
        } else if (range.shape === "sector") {
          const targets = this.sectorTargets(ctx, source, nx, ny, Number(range.radius), Number(range.angleDeg));
          this.damageTargets(ctx, source, targets, skill, false);
          this.applyOnHitEffects(ctx, source, targets, skill);
          ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "slash", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), dirX: nx, dirY: ny, length: Number(range.radius ?? 90) });
        } else if (range.shape === "line") {
          const targets = this.lineTargets(ctx, source, nx, ny, Number(range.length), Number(range.width ?? 30));
          this.damageTargets(ctx, source, targets, skill, false);
          this.applyOnHitEffects(ctx, source, targets, skill);
          if (skill.projectile?.type === "dash") {
            this.dash(source, nx, ny, Number(range.length));
            ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "slash", skillId: skill.id, x: Math.round(source.x), y: Math.round(source.y), dirX: nx, dirY: ny, length: Number(range.length ?? 140) });
            if (skill.id === "skl_hero_ranger_dodge_roll") {
              this.spawnSpreadProjectiles(ctx, source, Math.atan2(ny, nx), 5 + source.panel.multishot, Math.PI * 0.35, {
                ...skill,
                damage: { coef: 0.9 },
                projectile: { type: "arrow", speedPxPerSec: 780, pierce: 1, hitRadius: 10, lifeSec: 0.75 },
              });
            }
          }
        }
        break;
      }
      case "point": {
        const targets = this.circleTargets(ctx, source.team === "hero" ? "enemy" : "hero", Number(range.radius), tx, ty);
        this.damageTargets(ctx, source, targets, skill, false);
        this.applyOnHitEffects(ctx, source, targets, skill);
        ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "vfx_burst", skillId: skill.id, x: Math.round(tx), y: Math.round(ty), radius: Number(range.radius ?? 100) });
        break;
      }
      case "nearest": {
        const target = this.nearestEnemy(ctx, source);
        if (target) {
          this.damageTargets(ctx, source, [target], skill, false);
          this.applyOnHitEffects(ctx, source, [target], skill);
        }
        break;
      }
      default:
        break;
    }
  }

  // ----------------------------------------------------- hero attacks

  private heroAttack(ctx: TickContext, hero: RuntimeEntity, skill: SkillCfg, x: number, y: number, charged = false): void {
    if (hero.attackCooldown > 0 || hero.buffs.some(b => b.type === 'stun')) return;
    const dx = x - hero.x, dy = y - hero.y;
    const magnitude = Math.hypot(dx, dy);
    if (magnitude > .5) {
      hero.facingX = dx / magnitude;
      hero.facingY = dy / magnitude;
    }
    const isAssassin = hero.typeId.includes("assassin") || hero.typeId.includes("nightblade");
    const isWarrior = hero.typeId.includes("warrior") || hero.typeId.includes("paladin") || hero.typeId.includes("berserker");
    const isRanger = hero.typeId.includes("ranger") || hero.typeId.includes("windwalker");
    const isMage = hero.typeId.includes("mage") || hero.typeId.includes("archmage");

    const rangeMult = charged ? (isWarrior ? 1.7 : 1.4) : 1.0;
    const isPromoted = hero.typeId.startsWith('adv_');
    const promoMult = isPromoted ? (hero.typeId.includes('berserker') ? 1.35 : hero.typeId.includes('nightblade') || hero.typeId.includes('archmage') ? 1.30 : 1.25) : 1.0;
    const isStealthed = hero.buffs.some(b => b.type === 'stealth');
    const stealthMult = isStealthed ? 3.0 : 1.0;
    const dmgMult = (charged ? (isAssassin ? 3.0 : isRanger ? 3.2 : isMage ? 3.0 : 2.5) : 1.0) * promoMult * stealthMult;

    if (isMage) {
      // Mage Auto: Continuous Lightning Stream & Channeled Chain Arc!
      const range = 380;
      const primaryTargets = this.lineTargets(ctx, hero, hero.facingX, hero.facingY, range, 36);
      const [primary] = primaryTargets;
      const hitList: RuntimeEntity[] = [];

      if (primary) {
        hitList.push(primary);
        const nearby = this.circleTargets(ctx, "enemy", 220, primary.x, primary.y)
          .filter(e => e.id !== primary.id)
          .slice(0, 3 + (hero.panel.chainTargets || 0));
        hitList.push(...nearby);
      }

      const dmg = Math.max(2, Math.round(hero.panel.atk * (charged ? 2.5 : 0.85)));
      for (const t of hitList) {
        this.applyHit(ctx, hero.id, t, dmg, charged, skill);
        if (charged) {
          t.buffs.push({ type: "slow", value: 0.45, durationSec: 1.5, sourceId: hero.id });
        }
      }

      ctx.room.emitCombat({
        sourceId: hero.id,
        targetId: primary?.id ?? "",
        amount: dmg,
        crit: charged,
        kind: "vfx_burst",
        skillId: "vfx_chain_lightning",
        x: Math.round(hero.x + hero.facingX * (range * 0.5)),
        y: Math.round(hero.y + hero.facingY * (range * 0.5)),
        dirX: hero.facingX,
        dirY: hero.facingY,
        length: range,
      });
      return;
    }

    if (isRanger && charged) {
      // Ranger Charged: 3 Ethereal Piercing Swords that cut through ALL enemies!
      const pSkill = {
        ...skill,
        projectile: {
          ...skill.projectile,
          type: "sword",
          speedPxPerSec: 1350,
          pierce: 99,
          hitRadius: 16,
          lifeSec: 1.2,
        },
      };
      const baseAng = Math.atan2(hero.facingY, hero.facingX);
      for (const off of [-0.12, 0, 0.12]) {
        this.spawnSpreadProjectiles(ctx, hero, baseAng + off, 1, 0, pSkill);
      }
      ctx.room.emitCombat({
        sourceId: hero.id,
        targetId: '',
        amount: 0,
        crit: true,
        kind: 'slash',
        skillId: 'skl_adv_starfall_charged_shot',
        x: Math.round(hero.x),
        y: Math.round(hero.y),
        dirX: hero.facingX,
        dirY: hero.facingY,
        length: 360,
      });
      return;
    }

    if (skill.projectile?.type && skill.projectile.type !== 'none') {
      const count = (1 + hero.panel.multishot);
      this.spawnSpreadProjectiles(ctx, hero, Math.atan2(hero.facingY, hero.facingX), count, charged ? .48 : .34, skill);
    } else {
      const range = hero.panel.range * rangeMult;
      const angleDeg = (Number(skill.range.angleDeg ?? 100) + (charged ? 30 : 0)) / 2;
      const targets = this.sectorTargets(ctx, hero, hero.facingX, hero.facingY, range, angleDeg)
        .sort((a, b) => dist(a.x, a.y, hero.x, hero.y) - dist(b.x, b.y, hero.x, hero.y));
      const [primary, ...secondary] = targets;
      ctx.room.emitCombat({sourceId: hero.id, targetId: primary?.id ?? '', amount: 0, crit: charged || isAssassin, charged, kind: 'slash', skillId: skill.id,
        x: Math.round(hero.x), y: Math.round(hero.y), dirX: hero.facingX, dirY: hero.facingY, length: range, heroType: hero.typeId, promoted: isPromoted});

      if (isAssassin && charged) {
        // Assassin Heavy: Shadow Execution Step
        hero.x = Math.max(40, Math.min(2520, hero.x + hero.facingX * 120));
        hero.y = Math.max(40, Math.min(1560, hero.y + hero.facingY * 120));
      }

      if (primary) {
        const isEliteOrBoss = primary.stateData.isBoss || primary.typeId.includes('champion') || primary.typeId.includes('shieldguard') || primary.typeId.includes('juggernaut');

        // Super AI: Reactive Dodge against heavy/charged strikes or skills
        const aiDodgeCd = Number(primary.cooldowns.get('ai_dodge') ?? 0);
        if (isEliteOrBoss && (charged || ctx.world.rng.next() < 0.35) && aiDodgeCd <= 0 && ctx.world.rng.next() < 0.40) {
          primary.cooldowns.set('ai_dodge', 3.5);
          const perpX = -hero.facingY;
          const perpY = hero.facingX;
          const side = ctx.world.rng.next() < 0.5 ? 1 : -1;
          primary.x = Math.max(40, Math.min(2520, primary.x + perpX * side * 140));
          primary.y = Math.max(40, Math.min(1560, primary.y + perpY * side * 140));
          primary.stateData.invulnerableUntil = ctx.tick + 5;
          ctx.room.emitCombat({
            kind: "vfx_burst",
            skillId: "vfx_boss_dodge",
            sourceId: primary.id,
            targetId: hero.id,
            amount: 0,
            crit: true,
            x: primary.x,
            y: primary.y,
          });
          return;
        }

        // Regular Monster Tactical AI: sidestep dash (100px) to dodge!
        const aiSidestepCd = Number(primary.cooldowns.get('ai_sidestep') ?? 0);
        if (!isEliteOrBoss && !primary.stateData.isBoss && aiSidestepCd <= 0 && ctx.world.rng.next() < 0.30) {
          this.executeMonsterSidestepDash(ctx, primary, hero, 100);
          primary.stateData.invulnerableUntil = ctx.tick + Math.ceil(0.2 / ctx.dtSec);
          return;
        }

        // Super AI: Smart Guard against frontal melee
        const aiGuardCd = Number(primary.cooldowns.get('ai_guard') ?? 0);
        if (isEliteOrBoss && aiGuardCd <= 0 && ctx.world.rng.next() < 0.45) {
          primary.cooldowns.set('ai_guard', 4.0);
          primary.stateData.isGuarding = true;
          primary.stateData.guardUntil = ctx.tick + 24;
          ctx.room.emitCombat({
            kind: "vfx_burst",
            skillId: "vfx_shield_block",
            sourceId: primary.id,
            targetId: hero.id,
            amount: 0,
            crit: false,
            x: primary.x,
            y: primary.y,
          });
        }

        const toHeroX = hero.x - primary.x;
        const toHeroY = hero.y - primary.y;
        const facingX = Number(primary.facingX ?? 1);
        const facingY = Number(primary.facingY ?? 0);
        const isFrontal = angleDegDiff(facingX, facingY, toHeroX, toHeroY) <= 80;

        if (primary.stateData.isGuarding && isFrontal) {
          // Frontal block by monster!
          hero.buffs.push({ type: 'stun', value: 1.0, durationSec: 0.65, sourceId: primary.id });
          hero.stateData.lockedUntil = ctx.tick + Math.ceil(0.65 / ctx.dtSec);
          hero.x = Math.max(40, Math.min(2520, hero.x - hero.facingX * 35));
          hero.y = Math.max(40, Math.min(1560, hero.y - hero.facingY * 35));
          ctx.room.emitCombat({
            kind: "vfx_burst",
            skillId: "vfx_shield_block",
            sourceId: primary.id,
            targetId: hero.id,
            amount: 0,
            crit: true,
            x: primary.x,
            y: primary.y,
          });
          return;
        }

        const hits = isAssassin ? 2 : 1;
        for (let h = 0; h < hits; h++) {
          this.damageEntity(ctx, hero.id, primary, (Number(skill.damage?.primaryCoef ?? 1) / hits) * dmgMult, skill);
        }
        this.applyOnHitEffects(ctx, hero, [primary], skill);
        if (charged) {
          const knockDist = isWarrior ? 180 : 75;
          primary.x = Math.max(40, Math.min(2520, primary.x + hero.facingX * knockDist));
          primary.y = Math.max(40, Math.min(1560, primary.y + hero.facingY * knockDist));
          primary.stateData.moveX = hero.facingX * 3;
          primary.stateData.moveY = hero.facingY * 3;
          primary.stateData.lockedUntil = ctx.tick + Math.ceil((isWarrior ? 1.0 : 0.4) / ctx.dtSec);
        }
      }
      for (const s of secondary) {
        this.damageEntity(ctx, hero.id, s, Number(skill.damage?.secondaryCoef ?? .4) * dmgMult, skill);
        if (charged) {
          const knockDist = isWarrior ? 140 : 50;
          s.x = Math.max(40, Math.min(2520, s.x + hero.facingX * knockDist));
          s.y = Math.max(40, Math.min(1560, s.y + hero.facingY * knockDist));
          s.stateData.moveX = hero.facingX * 2;
          s.stateData.moveY = hero.facingY * 2;
          s.stateData.lockedUntil = ctx.tick + Math.ceil((isWarrior ? 0.8 : 0.3) / ctx.dtSec);
        }
      }
    }
    const speedBuff = hero.buffs.reduce((acc, b) => b.type === 'atkSpeedMul' ? acc * b.value : acc, 1);
    hero.attackCooldown = (0.50 / (hero.panel.atkSpeed * speedBuff)) * (charged ? 1.25 : 1.0);
  }

  // ----------------------------------------------------- monster AI

  private monsterAI(ctx: TickContext): void {
    const bucket = ctx.tick % 3;
    for (const m of ctx.world.monsterEntities()) {
      if (m.state === "dead") continue;
      if (hashId(m.id) % 3 !== bucket) continue;
      const target = this.nearestHero(ctx, m);
      if (!target || target.buffs.some(b => b.type === 'stealth')) {
        m.stateData.moveX = 0;
        m.stateData.moveY = 0;
        continue;
      }
      const bossCfg = ctx.config.boss(m.typeId);
      if (bossCfg) {
        this.runBossAi(ctx, m, target);
        continue;
      }

      // Regular monster tactical AI: random sprint boost (+60% speed for 1.5s) and sidestep dash (100px) to surround
      this.updateRegularMonsterTacticalAi(ctx, m, target);

      const cfg = ctx.config.monster(m.typeId);
      const ai = cfg?.aiType ?? "melee-chase";
      this.runAi(ctx, m, target, ai);
    }
  }

  private updateRegularMonsterTacticalAi(ctx: TickContext, m: RuntimeEntity, target: RuntimeEntity): void {
    const isBoss = Boolean(m.stateData.isBoss) || Boolean(ctx.config.boss(m.typeId));
    if (isBoss) return;
    if (m.state === "dead" || ctx.tick <= Number(m.stateData.lockedUntil ?? -1)) return;
    if (m.buffs.some((b) => b.type === "stun" || b.type === "immobilize")) return;

    const d = dist(m.x, m.y, target.x, target.y);

    // 1. Tactical Sprint Boost (+60% speed for 1.5s) when pursuing target at distance
    const sprintCd = Number(m.cooldowns.get("ai_sprint") ?? 0);
    const isSprinting = ctx.tick < Number(m.stateData.sprintUntil ?? 0);
    if (!isSprinting && sprintCd <= 0 && d > m.panel.range + 20 && d <= 420) {
      if (ctx.world.rng.next() < 0.22) {
        m.cooldowns.set("ai_sprint", 4.5);
        m.stateData.sprintUntil = ctx.tick + Math.ceil(1.5 / ctx.dtSec);
        m.buffs.push({ type: "sprint", value: 1.6, durationSec: 1.5, sourceId: m.id });
        ctx.room.emitCombat({
          kind: "vfx_burst",
          skillId: "vfx_monster_sprint",
          sourceId: m.id,
          targetId: target.id,
          amount: 0,
          crit: false,
          x: m.x,
          y: m.y,
        });
      }
    }

    // 2. Tactical Sidestep Dash (100px) to dodge and surround when in combat/approach range
    const sidestepCd = Number(m.cooldowns.get("ai_sidestep") ?? 0);
    if (sidestepCd <= 0 && d >= 70 && d <= 220) {
      if (ctx.world.rng.next() < 0.20) {
        this.executeMonsterSidestepDash(ctx, m, target, 100);
      }
    }
  }

  executeMonsterSidestepDash(ctx: TickContext, m: RuntimeEntity, target: RuntimeEntity, dashDist = 100): void {
    const dx = target.x - m.x;
    const dy = target.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    const side = ctx.world.rng.next() < 0.5 ? 1 : -1;
    // Perpendicular sidestep direction to flank and surround
    const dirX = -ny * side;
    const dirY = nx * side;

    let travelled = 0;
    for (let step = 10; step <= dashDist; step += 10) {
      const nxPos = m.x + dirX * step;
      const nyPos = m.y + dirY * step;
      if (nxPos < 40 || nxPos > 2520 || nyPos < 40 || nyPos > 1560) break;
      if (ctx.world.obstacles.some((o) => dist(o.x, o.y, nxPos, nyPos) < o.r + m.radius)) break;
      travelled = step;
    }
    m.x += dirX * travelled;
    m.y += dirY * travelled;
    const newDx = target.x - m.x;
    const newDy = target.y - m.y;
    const newD = Math.hypot(newDx, newDy) || 1;
    m.facingX = newDx / newD;
    m.facingY = newDy / newD;
    m.cooldowns.set("ai_sidestep", 3.5);
    ctx.room.emitCombat({
      kind: "dash_flash",
      sourceId: m.id,
      targetId: target.id,
      amount: 0,
      crit: false,
      x: m.x,
      y: m.y,
      dirX,
      dirY,
      length: travelled,
    });
  }

  private runBossAi(ctx: TickContext, m: RuntimeEntity, target: RuntimeEntity): void {
    const dx = target.x - m.x;
    const dy = target.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    m.facingX = nx;
    m.facingY = ny;

    if(m.typeId === 'boss_bone_emperor') {
      if(ctx.tick <= Number(m.stateData.lockedUntil ?? -1)) { m.stateData.moveX=0; m.stateData.moveY=0; return; }
      m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
      const step = Math.floor(m.aiTimer * 2) % 5;
      if (m.aiTimer >= 3.2) {
        m.aiTimer = 0;
        if (step === 0) {
          // 1. Sovereign 8-Arm Rotating Spiral
          const spiral = spawnSpiral8Arm({ x: m.x, y: m.y }, ctx.tick * 0.12, 280, 18);
          for (const b of spiral) this.emitBullet(ctx, m.id, b);
        } else if (step === 1) {
          // 2. Dimensional Cross Beam
          const cross = spawnCrossBeam({ x: m.x, y: m.y }, ctx.tick * 0.15, 340, 20);
          for (const b of cross) this.emitBullet(ctx, m.id, b);
        } else if (step === 2) {
          // 3. 24-Way Imperial Death Nova
          const ring = spawnRingNova24Way({ x: m.x, y: m.y }, 300, 18, (ctx.tick * 0.2) % Math.PI);
          for (const b of ring) this.emitBullet(ctx, m.id, b);
        } else if (step === 3) {
          // 4. Swarm Homing Missiles (Curving rocket missiles)
          const missiles = spawnSwarmHomingMissiles({ x: m.x, y: m.y }, { x: target.x, y: target.y }, 4, 280, 18);
          for (const b of missiles) this.emitBullet(ctx, m.id, b);
        } else {
          // 5. Imperial Vanguard Minion Summon (8 swordsmen + 2 shieldguards)
          this.summonMinions(ctx, m, 8, "enemy_skeleton_swordsman");
          this.summonMinions(ctx, m, 2, "enemy_bone_shieldguard");
        }
      }
      // 6. Imperial Siphon Cleave at close range
      if (d <= 140 && m.attackCooldown <= 0) {
        this.monsterAttack(ctx, m, target, ctx.config.skill('skl_boss_king_of_bones_sweep'));
        return;
      }
      m.stateData.moveX = d > 100 ? nx : 0;
      m.stateData.moveY = d > 100 ? ny : 0;
      return;
    }
    if(m.typeId === 'boss_king_of_bones') {
      if(ctx.tick <= Number(m.stateData.lockedUntil ?? -1)) { m.stateData.moveX=0; m.stateData.moveY=0; return; }
      m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
      const due=Number(m.stateData.nextSpear ?? (ctx.tick+Math.ceil(1.6/ctx.dtSec)));
      m.stateData.nextSpear=due;
      if(ctx.tick>=due && d<420) {
        // 1. Triple Spear Wall Barrage
        const spear=ctx.config.skill('skl_boss_king_of_bones_spear_wall');
        this.telegraphLine(ctx,m,nx,ny,420,34,spear); m.stateData.lockedUntil=ctx.tick+Math.ceil(1.0/ctx.dtSec);
        m.stateData.nextSpear=ctx.tick+Math.ceil((m.bossPhase==='P3'?3.8:4.8)/ctx.dtSec);m.stateData.moveX=0;m.stateData.moveY=0;return;
      }
      if(m.aiTimer >= 3.6) {
        m.aiTimer = 0;
        // 2. 16-Way Radial Bone Nova
        const ring = spawnRingNova16Way({ x: m.x, y: m.y }, 260, 14);
        for (const b of ring) this.emitBullet(ctx, m.id, b);
        // 3. Summon Minions
        this.summonMinions(ctx, m, 6, "enemy_skeleton_swordsman");
      }
      if(m.bossPhase==='P3'&&d<460&&ctx.tick>=Number(m.stateData.nextCollapse??0)){
        // 4. Ground Collapse
        const collapse=ctx.config.skill('skl_boss_king_of_bones_collapse');
        for(const offset of [-114,0,114])this.telegraphCircle(ctx,m,target.x+ny*offset,target.y-nx*offset,78,collapse,1.0);
        m.stateData.nextCollapse=ctx.tick+Math.ceil(6.5/ctx.dtSec);
        m.stateData.lockedUntil=ctx.tick+Math.ceil(1.0/ctx.dtSec);
        m.stateData.moveX=0;m.stateData.moveY=0;return;
      }
      // 5. Royal Scythe Cleave
      if(d<=130&&m.attackCooldown<=0){
        this.monsterAttack(ctx,m,target,ctx.config.skill('skl_boss_king_of_bones_sweep'));
        return;
      }
      m.stateData.moveX=d>96?nx:0;m.stateData.moveY=d>96?ny:0;
      return;
    }
    if(m.typeId === 'boss_dark_fairy') {
      m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
      if (m.aiTimer >= 2.8) {
        m.aiTimer = 0;
        const shotgun = spawnShotgunSpread({ x: m.x, y: m.y }, { x: target.x, y: target.y }, 6, 320, 14);
        for (const b of shotgun) this.emitBullet(ctx, m.id, b);
        const wisps = spawnSeekingWisps({ x: m.x, y: m.y }, { x: target.x, y: target.y }, 3, 220, 12);
        for (const b of wisps) this.emitBullet(ctx, m.id, b);
        this.summonMinions(ctx, m, 5, "enemy_burst_spore_bug");
      }
      m.stateData.moveX = d > 140 ? nx : (d < 100 ? -nx : 0);
      m.stateData.moveY = d > 140 ? ny : (d < 100 ? -ny : 0);
      return;
    }
    if(m.typeId === 'boss_abyssal_colossus') {
      m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
      if (m.aiTimer >= 3.5) {
        m.aiTimer = 0;
        const shatter = ctx.config.skill('skl_boss_abyssal_colossus_earthshatter');
        this.telegraphCircle(ctx, m, m.x + nx * 80, m.y + ny * 80, 120, shatter, 0.9);
        this.summonMinions(ctx, m, 4, "enemy_molten_forgeling");
      }
      if (d <= 120 && m.attackCooldown <= 0) {
        this.monsterAttack(ctx, m, target, ctx.config.skill('skl_boss_king_of_bones_sweep'));
        return;
      }
      m.stateData.moveX = d > 80 ? nx : 0;
      m.stateData.moveY = d > 80 ? ny : 0;
      return;
    }
    if(m.typeId === 'boss_cinder_overlord') {
      m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
      if (m.aiTimer >= 3.0) {
        m.aiTimer = 0;
        const spiral = spawnSpiral8Arm({ x: m.x, y: m.y }, ctx.tick * 0.18, 300, 16);
        for (const b of spiral) this.emitBullet(ctx, m.id, b);
        const stream = spawnMachineGunStream({ x: m.x, y: m.y }, { x: target.x, y: target.y }, 5, 450, 12);
        for (const b of stream) this.emitBullet(ctx, m.id, b);
        this.summonMinions(ctx, m, 6, "enemy_cinder_imp");
      }
      m.stateData.moveX = d > 90 ? nx : 0;
      m.stateData.moveY = d > 90 ? ny : 0;
      return;
    }
    if(m.typeId === 'boss_echo_matriarch') {
      m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
      if (m.aiTimer >= 2.9) {
        m.aiTimer = 0;
        const cross = spawnCrossBeam({ x: m.x, y: m.y }, ctx.tick * 0.12, 350, 18);
        for (const b of cross) this.emitBullet(ctx, m.id, b);
        this.summonMinions(ctx, m, 5, "enemy_shadow_lurker");
      }
      m.stateData.moveX = d > 120 ? nx : 0;
      m.stateData.moveY = d > 120 ? ny : 0;
      return;
    }
    if (d > m.panel.range * 0.85) {
      m.stateData.moveX = nx;
      m.stateData.moveY = ny;
    } else {
      m.stateData.moveX = 0;
      m.stateData.moveY = 0;
    }

    m.aiTimer += ctx.dtSec;
    const skill = monsterSkill(ctx, m);
    const interval = m.bossPhase && m.bossPhase !== "P1" ? 3.5 : 5.0;
    if (m.aiTimer >= interval) {
      m.aiTimer = 0;
      this.telegraphCircle(ctx, m, target.x, target.y, 130, skill);
    } else if (d <= m.panel.range + target.radius) {
      this.monsterAttack(ctx, m, target, skill);
    }
  }

  private emitBullet(ctx: TickContext, sourceId: string, b: BulletDef): void {
    const id = `proj-${++projCounter}`;
    const source = ctx.world.entities.get(sourceId);
    const team = source ? source.team : "enemy";
    const isHoming = Boolean(b.homing);
    const isMissile = b.kind === "missile";
    const isSupersonic = b.kind === "supersonic_bolt";
    const kind = b.kind ?? (isHoming ? "wisp" : "orb");
    const speed = b.speed ?? Math.hypot(b.vx, b.vy);
    const hitRadius = b.hitRadius ?? (isMissile ? 14 : isSupersonic ? 10 : isHoming ? 12 : 8);
    const turnSpeed = b.turnSpeed ?? (isMissile ? 7.2 : isHoming ? 3.8 : 0);

    ctx.world.projectiles.push({
      id,
      kind,
      sourceId,
      team,
      x: b.x,
      y: b.y,
      vx: b.vx,
      vy: b.vy,
      speed,
      pierce: b.pierce ?? (isSupersonic ? 1 : 0),
      hitRadius,
      lifeSec: b.lifeSec,
      coef: b.damage / Math.max(1, source?.panel.atk ?? 10),
      skillId: b.skillId,
      bounced: 0,
      hitIds: new Set(),
      extra: {
        homing: isHoming,
        isMissile,
        isSupersonic,
        turnSpeed,
        ...(b.extra ?? {}),
      },
    });
    ctx.room.emitCombat({
      kind: "projectile",
      sourceId,
      targetId: "",
      amount: b.damage,
      crit: isSupersonic,
      skillId: b.skillId,
      x: Math.round(b.x),
      y: Math.round(b.y),
      vx: Math.round(b.vx),
      vy: Math.round(b.vy),
      lifeSec: b.lifeSec,
      extra: {
        kind,
        isMissile,
        isSupersonic,
        homing: isHoming,
      },
    });
  }

  private runAi(ctx: TickContext, m: RuntimeEntity, target: RuntimeEntity, ai: string): void {
    if(ctx.tick<Number(m.stateData.lockedUntil??-1)){
      m.stateData.moveX=0;m.stateData.moveY=0;
      m.stateData.windupUntil = 0;
      m.stateData.windupTimer = 0;
      m.stateData.isLeaping = false;
      return;
    }
    const dx = target.x - m.x;
    const dy = target.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = dx / d;
    const ny = dy / d;
    m.facingX = nx;
    m.facingY = ny;
    const skill = monsterSkill(ctx, m);

    switch (ai) {
      case "leap-hunter": {
        const leapState = String(m.stateData.leapState ?? "stalk");

        if (leapState === "windup") {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          m.facingX = nx;
          m.facingY = ny;
          const curW = Number(m.stateData.windupUntil ?? 0);
          if (curW > 0 && ctx.tick < curW) {
            m.stateData.windupTimer = Math.max(0, (curW - ctx.tick) * ctx.dtSec);
            break;
          }
          // Windup complete -> launch 720 px/s leaping bite!
          m.stateData.windupUntil = 0;
          m.stateData.windupTimer = 0;
          m.stateData.leapState = "leap";
          m.stateData.isLeaping = true;
          m.stateData.leapSpeed = 720;
          m.stateData.leapUntil = ctx.tick + Math.ceil(0.34 / ctx.dtSec);
          m.stateData.leapDirX = nx;
          m.stateData.leapDirY = ny;
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
          ctx.room.emitCombat({
            kind: "vfx_burst",
            skillId: "vfx_leap_bite",
            sourceId: m.id,
            targetId: target.id,
            amount: 0,
            crit: true,
            x: m.x,
            y: m.y,
            dirX: nx,
            dirY: ny,
            length: 240,
          });
          break;
        }

        if (leapState === "leap") {
          const ldx = Number(m.stateData.leapDirX ?? nx);
          const ldy = Number(m.stateData.leapDirY ?? ny);
          m.stateData.moveX = ldx;
          m.stateData.moveY = ldy;
          m.facingX = ldx;
          m.facingY = ldy;
          const leapUntil = Number(m.stateData.leapUntil ?? 0);
          const hitTarget = dist(m.x, m.y, target.x, target.y) <= (m.radius + target.radius + 18);
          if (hitTarget || ctx.tick >= leapUntil) {
            m.stateData.isLeaping = false;
            m.stateData.leapState = "stalk";
            m.stateData.moveX = 0;
            m.stateData.moveY = 0;
            m.attackCooldown = 2.0;
            if (hitTarget || dist(m.x, m.y, target.x, target.y) <= m.panel.range + 24) {
              this.monsterAttack(ctx, m, target, skill);
            }
          }
          break;
        }

        // Stalk phase:
        m.stateData.isLeaping = false;
        if (d > 260) {
          // Sprint pursuit at 420 px/s
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
          m.stateData.windupUntil = 0;
          m.stateData.windupTimer = 0;
        } else if (d > 60 && m.attackCooldown <= 0) {
          // Leap range: windup 0.70s with distinct red line telegraph
          m.stateData.leapState = "windup";
          const windupSec = 0.70;
          m.stateData.windupUntil = ctx.tick + Math.ceil(windupSec / ctx.dtSec);
          m.stateData.windupTimer = windupSec;
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          m.facingX = nx;
          m.facingY = ny;
          ctx.room.emitCombat({
            kind: "telegraph",
            sourceId: m.id,
            targetId: target.id,
            skillId: "monster_windup",
            durationSec: windupSec,
            shape: "line",
            length: Math.min(260, Math.max(140, d + 30)),
            width: 38,
            x: m.x,
            y: m.y,
            dirX: nx,
            dirY: ny,
          });
        } else if (d <= 60 && m.attackCooldown <= 0) {
          // Close melee bite: 0.65s windup with distinct red circle telegraph
          const windupSec = 0.65;
          const curW = Number(m.stateData.windupUntil ?? 0);
          if (curW <= 0) {
            m.stateData.windupUntil = ctx.tick + Math.ceil(windupSec / ctx.dtSec);
            m.stateData.windupTimer = windupSec;
            m.stateData.moveX = 0;
            m.stateData.moveY = 0;
            ctx.room.emitCombat({
              kind: "telegraph",
              sourceId: m.id,
              targetId: target.id,
              skillId: "monster_windup",
              durationSec: windupSec,
              shape: "circle",
              radius: m.panel.range + 16,
              x: m.x,
              y: m.y,
              dirX: nx,
              dirY: ny,
            });
          } else if (ctx.tick >= curW) {
            m.stateData.windupUntil = 0;
            m.stateData.windupTimer = 0;
            this.monsterAttack(ctx, m, target, skill);
            m.attackCooldown = 1.8;
          } else {
            m.stateData.windupTimer = Math.max(0, (curW - ctx.tick) * ctx.dtSec);
          }
        } else {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
        }
        break;
      }
      case "juggernaut-advance": {
        m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
        if (m.aiTimer >= 4.2) {
          m.aiTimer = 0;
          this.telegraphCircle(ctx, m, m.x + nx * 70, m.y + ny * 70, 160, ctx.config.skill("skl_boss_abyssal_colossus_earthshatter"), 0.85);
          m.stateData.lockedUntil = ctx.tick + Math.ceil(0.85 / ctx.dtSec);
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          return;
        }
        if (d <= 95 && m.attackCooldown <= 0) {
          this.monsterAttack(ctx, m, target, skill);
          return;
        }
        m.stateData.moveX = d > 75 ? nx : 0;
        m.stateData.moveY = d > 75 ? ny : 0;
        break;
      }
      case "champion-artillery": {
        m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
        if (m.aiTimer >= 2.2) {
          m.aiTimer = 0;
          const stream = spawnMachineGunStream({ x: m.x, y: m.y }, { x: target.x, y: target.y }, 5, 420, 12);
          for (const b of stream) this.emitBullet(ctx, m.id, b);
          if (ctx.world.rng.next() < 0.35) {
            const missiles = spawnSwarmHomingMissiles({ x: m.x, y: m.y }, { x: target.x, y: target.y }, 2, 260, 14);
            for (const b of missiles) this.emitBullet(ctx, m.id, b);
          }
        }
        m.stateData.moveX = d > 240 ? nx : (d < 160 ? -nx : 0);
        m.stateData.moveY = d > 240 ? ny : (d < 160 ? -ny : 0);
        break;
      }
      case "melee-chase":
      case "pack-melee":
      case "shielded-advance":
      case "melee-aos":
      case "drift-pulse":
      case "shielded-entangler": {
        if (d > m.panel.range) {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
          m.stateData.windupUntil = 0;
          m.stateData.windupTimer = 0;
        } else {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          if (m.attackCooldown <= 0) {
            this.monsterAttack(ctx, m, target, skill);
            m.attackCooldown = 1.05;
          }
        }
        break;
      }
      case "ranged-kite": {
        if (d < 160) {
          m.stateData.moveX = -nx;
          m.stateData.moveY = -ny;
        } else if (d > 460) {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
        } else {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
        }
        if (d <= 460 && m.attackCooldown <= 0) {
          this.monsterAttack(ctx, m, target, skill);
          m.attackCooldown = 1.35;
        }
        break;
      }
      case "summoner-cast": {
        m.stateData.moveX = 0;
        m.stateData.moveY = 0;
        m.aiTimer = Number(m.aiTimer ?? 0) + ctx.dtSec;
        if (m.aiTimer >= 4.5) {
          m.aiTimer = 0;
          this.summonMinions(ctx, m, 2, "enemy_skeleton_swordsman");
          ctx.room.emitCombat({ kind: "vfx_burst", skillId: "vfx_summon", sourceId: m.id, targetId: "", amount: 0, x: m.x, y: m.y, radius: 100 });
        }
        break;
      }
      case 'charger': {
        if(d<=320&&m.attackCooldown<=0){
          m.stateData.moveX=0;m.stateData.moveY=0;
          m.attackCooldown=3.4;
          const prep=skill?.telegraphSec??.9;
          m.stateData.lockedUntil=ctx.tick+Math.ceil(prep/ctx.dtSec);
          this.telegraphLine(ctx,m,nx,ny,345,52,skill);
        } else {m.stateData.moveX=nx;m.stateData.moveY=ny;}
        break;
      }
      case "suicide-bomber": {
        if (d <= 80) {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          m.aiTimer += ctx.dtSec;
          if (m.aiTimer >= 1.2) this.burst(ctx, m, skill);
        } else {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
        }
        break;
      }
      case 'splitter': {
        if (d >= 68) {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
          m.stateData.windupUntil = 0;
          m.stateData.windupTimer = 0;
        } else {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          if (m.attackCooldown <= 0) {
            const windupSec = 0.75;
            const curW = Number(m.stateData.windupUntil ?? 0);
            if (curW <= 0) {
              m.stateData.windupUntil = ctx.tick + Math.ceil(windupSec / ctx.dtSec);
              m.stateData.windupTimer = windupSec;
              ctx.room.emitCombat({
                kind: "telegraph",
                sourceId: m.id,
                targetId: target.id,
                skillId: "monster_windup",
                durationSec: windupSec,
                shape: "circle",
                radius: 68,
                x: m.x,
                y: m.y,
                dirX: nx,
                dirY: ny,
              });
            } else if (ctx.tick >= curW) {
              m.stateData.windupUntil = 0;
              m.stateData.windupTimer = 0;
              const bite = ctx.config.skill('skl_enemy_mire_bite');
              this.monsterAttack(ctx, m, target, bite);
            } else {
              m.stateData.windupTimer = Math.max(0, (curW - ctx.tick) * ctx.dtSec);
            }
          }
        }
        break;
      }
      case "healer-rear": {
        if (d < 120) {
          m.stateData.moveX = -nx;
          m.stateData.moveY = -ny;
        } else if (d > 180) {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
        } else {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
        }
        this.healAura(ctx,m);
        if(d<275&&m.attackCooldown<=0){
          const hex=ctx.config.skill('skl_enemy_bone_mage_hex');
          if(hex){m.attackCooldown=hex.cooldownSec;this.telegraphCircle(ctx,m,target.x,target.y,69,hex,.82);}
        }
        break;
      }
      case "stealth-sniper": {
        const sniperMaxRange = 480;
        if (d > sniperMaxRange) {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
          m.visibleAlpha = 0.25;
          if (m.aiTimer > 0) m.aiTimer = 0;
          m.stateData.sniperAimAngle = undefined;
          m.stateData.hasEmittedAimTelegraph = false;
          m.stateData.hasEmittedLockTelegraph = false;
          m.stateData.lastSightTelegraphTick = undefined;
          break;
        }

        // Inside sniper range: anchor position and begin/continue infrared tracking
        m.stateData.moveX = 0;
        m.stateData.moveY = 0;

        // Waiting on stealth reload cooldown (re-cloaked)
        if (m.aiTimer < 0) {
          m.visibleAlpha = 0.25;
          m.aiTimer += ctx.dtSec;
          m.stateData.sniperAimAngle = undefined;
          m.stateData.hasEmittedAimTelegraph = false;
          m.stateData.hasEmittedLockTelegraph = false;
          m.stateData.lastSightTelegraphTick = undefined;
          break;
        }

        // Active infrared sight ray tracing sequence
        const aimSec = m.aiTimer;
        const currentAngle = Number(m.stateData.sniperAimAngle ?? Math.atan2(target.y - m.y, target.x - m.x));
        const aimResult = calculateSniperAim(
          { x: m.x, y: m.y },
          { x: target.x, y: target.y },
          currentAngle,
          aimSec,
          4.5, // 4.5 rad/s active tracking speed
          ctx.dtSec
        );
        m.stateData.sniperAimAngle = aimResult.angle;
        m.facingX = aimResult.dirX;
        m.facingY = aimResult.dirY;

        const sightState = aimResult.sightState;
        const beamLength = Math.min(620, Math.max(220, d + 70));

        // Emit initial 1.5s lifecycle telegraph on enter
        if (!m.stateData.hasEmittedAimTelegraph) {
          m.stateData.hasEmittedAimTelegraph = true;
          ctx.room.emitCombat({
            kind: "telegraph",
            sourceId: m.id,
            targetId: target.id,
            skillId: "skl_enemy_sniping_wraith_snipe",
            durationSec: 1.5,
            shape: "line",
            length: beamLength,
            width: 6,
            x: m.x,
            y: m.y,
            dirX: aimResult.dirX,
            dirY: aimResult.dirY,
            extra: {
              sniperSight: true,
              phase1Ratio: 1.0 / 1.5,
              phase2Ratio: 1.0,
              duration: 1.5,
            },
          });
        }

        if (sightState.phase === 'tracking') {
          // Phase 1 (0.0s - 1.0s): Dotted amber laser ray tracing straight to hero
          m.visibleAlpha = 0.65;
          const lastTick = Number(m.stateData.lastSightTelegraphTick ?? -999);
          if (ctx.tick - lastTick >= 5 || aimSec < ctx.dtSec * 1.5) {
            m.stateData.lastSightTelegraphTick = ctx.tick;
            ctx.room.emitCombat({
              kind: "telegraph",
              sourceId: m.id,
              targetId: target.id,
              skillId: "skl_enemy_sniping_wraith_snipe",
              durationSec: 0.12,
              shape: "line",
              length: beamLength,
              width: 3,
              x: m.x,
              y: m.y,
              dirX: aimResult.dirX,
              dirY: aimResult.dirY,
              extra: {
                sniperSight: true,
                phase: "tracking",
                color: "amber",
                isDotted: true,
                isSolid: false,
                aimSec,
              },
            });
          }
        } else if (sightState.phase === 'locked') {
          // Phase 2 (1.0s - 1.5s): Solid bright red laser beam, angle locked (0.5s reaction window for hero!)
          m.visibleAlpha = 1.0;
          if (!m.stateData.hasEmittedLockTelegraph) {
            m.stateData.hasEmittedLockTelegraph = true;
            ctx.room.emitCombat({
              kind: "telegraph",
              sourceId: m.id,
              targetId: target.id,
              skillId: "skl_enemy_sniping_wraith_snipe",
              durationSec: 0.52,
              shape: "line",
              length: beamLength,
              width: 8,
              x: m.x,
              y: m.y,
              dirX: aimResult.dirX,
              dirY: aimResult.dirY,
              extra: {
                sniperSight: true,
                phase: "locked",
                color: "red",
                isDotted: false,
                isSolid: true,
                aimSec,
              },
            });
          }
        } else {
          // Phase 3 (>= 1.5s): Supersonic bolt discharge!
          const bolt = spawnSupersonicSniperBolt(
            { x: m.x, y: m.y },
            aimResult.dirX,
            aimResult.dirY,
            2100, // 2100 px/s supersonic velocity
            Math.round((m.panel.atk ?? 14) * 2.2),
            "skl_enemy_sniping_wraith_snipe"
          );
          this.emitBullet(ctx, m.id, bolt);

          // Emit sonic boom shockwave muzzle burst
          ctx.room.emitCombat({
            kind: "vfx_burst",
            skillId: "vfx_sniper_sonic_boom",
            sourceId: m.id,
            targetId: "",
            amount: 0,
            crit: true,
            x: m.x,
            y: m.y,
            dirX: aimResult.dirX,
            dirY: aimResult.dirY,
            length: beamLength,
          });

          // Reset to 3.8s stealth repositioning cooldown
          m.aiTimer = -3.8;
          m.visibleAlpha = 0.25;
          m.stateData.sniperAimAngle = undefined;
          m.stateData.hasEmittedAimTelegraph = false;
          m.stateData.hasEmittedLockTelegraph = false;
          m.stateData.lastSightTelegraphTick = undefined;
          break;
        }

        m.aiTimer += ctx.dtSec;
        break;
      }
      case "ambush-backstab": {
        if (d > 100) {
          m.stateData.moveX = nx;
          m.stateData.moveY = ny;
          m.stateData.windupUntil = 0;
          m.stateData.windupTimer = 0;
        } else {
          m.stateData.moveX = 0;
          m.stateData.moveY = 0;
          if (m.attackCooldown <= 0) {
            const windupSec = 0.70;
            const curW = Number(m.stateData.windupUntil ?? 0);
            if (curW <= 0) {
              m.stateData.windupUntil = ctx.tick + Math.ceil(windupSec / ctx.dtSec);
              m.stateData.windupTimer = windupSec;
              ctx.room.emitCombat({
                kind: "telegraph",
                sourceId: m.id,
                targetId: target.id,
                skillId: skill?.id ?? "monster_windup",
                durationSec: windupSec,
                shape: "circle",
                radius: 100,
                x: m.x,
                y: m.y,
                dirX: nx,
                dirY: ny,
              });
            } else if (ctx.tick >= curW) {
              m.stateData.windupUntil = 0;
              m.stateData.windupTimer = 0;
              this.monsterAttack(ctx, m, target, skill);
            } else {
              m.stateData.windupTimer = Math.max(0, (curW - ctx.tick) * ctx.dtSec);
            }
          }
        }
        break;
      }
      default:
        break;
    }
  }

  private monsterAttack(ctx: TickContext, m: RuntimeEntity, target: RuntimeEntity, skill: SkillCfg | undefined): void {
    if (m.attackCooldown > 0 || !skill) return;
    if (skill.projectile?.type && skill.projectile.type !== "none") {
      this.spawnProjectile(ctx, m, target, skill);
    } else if ((skill.range as Record<string, unknown>)?.shape === "circle") {
      const windup = Math.max(0.65, Math.min(0.85, Number(skill.windupSec) || 0.75));
      m.stateData.moveX = 0; m.stateData.moveY = 0;
      m.stateData.lockedUntil = ctx.tick + Math.ceil(windup / ctx.dtSec);
      this.telegraphCircle(ctx, m, m.x, m.y, Number(skill.range.radius) || 80, skill, windup);
    } else {
      const dx=target.x-m.x,dy=target.y-m.y,n=Math.hypot(dx,dy)||1;
      ctx.room.emitCombat({kind:'slash',sourceId:m.id,targetId:target.id,skillId:skill.id,amount:0,crit:false,x:m.x,y:m.y,dirX:dx/n,dirY:dy/n,length:m.panel.range});
      this.damageTargets(ctx,m,[target],skill,false);
    }
    m.attackCooldown = Math.max(0.65, skill.cooldownSec || 0.85);
  }

  private burst(ctx: TickContext, m: RuntimeEntity, skill: SkillCfg | undefined): void {
    const targets = this.circleTargets(ctx, "hero", 90, m.x, m.y);
    this.damageTargets(ctx, m, targets, skill, false);
    m.hp = 0;
    ctx.room.emitCombat({ sourceId: m.id, targetId: "", amount: 0, crit: false, kind: "death", skillId: skill?.id ?? "" });
  }

  private healAura(ctx: TickContext, m: RuntimeEntity): void {
    for (const ally of ctx.world.byTeam(m.team)) {
      if (ally.id === m.id || ally.state === "dead") continue;
      if (dist(m.x, m.y, ally.x, ally.y) <= 150) {
        ally.hp = Math.min(ally.maxHp, ally.hp + 8 * ctx.dtSec);
      }
    }
  }

  private summonMinions(ctx: TickContext, m: RuntimeEntity, count: number, typeId: string): void {
    if (ctx.world.monsterCount() >= 140) return;
    for (let i = 0; i < count; i++) {
      const minion = ctx.room.spawnMonster(typeId, m.x + ctx.world.rng.int(-30, 30), m.y + ctx.world.rng.int(-30, 30));
      if (minion) minion.lifeSec = 20;
    }
  }

  // ----------------------------------------------------- projectiles

  private spawnProjectile(ctx: TickContext, source: RuntimeEntity, target: RuntimeEntity, skill: SkillCfg | undefined): void {
    const p = (skill?.projectile ?? {}) as Record<string, unknown>;
    const mag = Math.hypot(target.x - source.x, target.y - source.y) || 1;
    const speed = Number(p.speedPxPerSec ?? 560);
    const vx = ((target.x - source.x) / mag) * speed;
    const vy = ((target.y - source.y) / mag) * speed;
    this.createProjectile(ctx, source, vx, vy, speed, target.id, skill);
  }

  private spawnSpreadProjectiles(
    ctx: TickContext,
    source: RuntimeEntity,
    baseAngle: number,
    count: number,
    totalArcRad: number,
    skill: SkillCfg,
  ): void {
    const p = (skill.projectile ?? {}) as Record<string, unknown>;
    const speed = Number(p.speedPxPerSec ?? 640);
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i / (count - 1) - 0.5) * totalArcRad;
      const ang = baseAngle + offset;
      this.createProjectile(ctx, source, Math.cos(ang) * speed, Math.sin(ang) * speed, speed, "", skill);
    }
  }

  private spawnBoomerang(ctx: TickContext, source: RuntimeEntity, dx: number, dy: number, skill: SkillCfg): void {
    const p = (skill.projectile ?? {}) as Record<string, unknown>;
    const mag = Math.hypot(dx, dy) || 1;
    const speed = Number(p.speedPxPerSecOut ?? 520);
    const vx = (dx / mag) * speed;
    const vy = (dy / mag) * speed;
    const id = `proj-${++projCounter}`;
    ctx.world.projectiles.push({
      id,
      kind: "boomerang",
      sourceId: source.id,
      team: source.team,
      x: source.x,
      y: source.y,
      vx,
      vy,
      speed,
      pierce: 99,
      hitRadius: Number(p.hitRadius ?? 14),
      lifeSec: Number(p.lifeSec ?? 1.5),
      coef: Number(skill.damage?.coef ?? 1.2),
      skillId: skill.id,
      bounced: 0,
      hitIds: new Set(),
      extra: { boomerang: true, outLeftSec: 0.65, speedBack: Number(p.speedPxPerSecBack ?? 640) },
    });
    ctx.room.emitCombat({
      sourceId: source.id,
      targetId: "",
      amount: 0,
      crit: false,
      kind: "projectile",
      skillId: skill.id,
      x: Math.round(source.x),
      y: Math.round(source.y),
      vx: Math.round(vx),
      vy: Math.round(vy),
      lifeSec: 0.65,
    });
  }

  private createProjectile(
    ctx: TickContext,
    source: RuntimeEntity,
    vx: number,
    vy: number,
    speed: number,
    targetId: string,
    skill: SkillCfg | undefined,
  ): void {
    const p = (skill?.projectile ?? {}) as Record<string, unknown>;
    const id = `proj-${++projCounter}`;
    const bounceCap = source.kind === "hero" ? source.panel.bounce : 0;
    const pierceCap = Number(p.pierce ?? 0) + (source.kind === "hero" ? source.panel.pierceAdd : 0);
    ctx.world.projectiles.push({
      id,
      kind: String(p.type ?? "orb"),
      sourceId: source.id,
      team: source.team,
      x: source.x,
      y: source.y,
      vx,
      vy,
      speed,
      pierce: pierceCap,
      hitRadius: Number(p.hitRadius ?? 8),
      lifeSec: Number(p.lifeSec ?? 1),
      coef: Number(skill?.damage?.coef ?? 1),
      skillId: skill?.id ?? "",
      bounced: 0,
      hitIds: new Set(),
      extra: { bounceLeft: bounceCap },
    });
    ctx.room.emitCombat({
      sourceId: source.id,
      targetId,
      amount: 0,
      crit: false,
      kind: "projectile",
      skillId: skill?.id ?? "",
      x: Math.round(source.x),
      y: Math.round(source.y),
      vx: Math.round(vx),
      vy: Math.round(vy),
      lifeSec: Number(p.lifeSec ?? 1),
    });
  }

  private updateProjectiles(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    const survivors: typeof world.projectiles = [];
    for (const proj of world.projectiles) {
      proj.lifeSec -= dtSec;
      if (proj.extra.boomerang) {
        const outLeft = Number(proj.extra.outLeftSec ?? 0) - dtSec;
        proj.extra.outLeftSec = outLeft;
        if (outLeft <= 0 && !proj.extra.returning) {
          proj.extra.returning = true;
          proj.hitIds.clear();
          const owner = world.entities.get(proj.sourceId);
          const rx = owner ? owner.x - proj.x : -proj.vx;
          const ry = owner ? owner.y - proj.y : -proj.vy;
          const rm = Math.hypot(rx, ry) || 1;
          const spdBack = Number(proj.extra.speedBack ?? 640);
          proj.vx = (rx / rm) * spdBack;
          proj.vy = (ry / rm) * spdBack;
          ctx.room.emitCombat({
            sourceId: proj.sourceId,
            targetId: "",
            amount: 0,
            crit: false,
            kind: "projectile",
            skillId: proj.skillId,
            x: Math.round(proj.x),
            y: Math.round(proj.y),
            vx: Math.round(proj.vx),
            vy: Math.round(proj.vy),
            lifeSec: Math.max(0.2, proj.lifeSec),
          });
        }
      }
      if (proj.extra.homing) {
        const oppTeam = proj.team === "hero" ? "enemy" : "hero";
        const opp = this.nearestFrom(ctx, oppTeam, proj.x, proj.y);
        if (opp) {
          const turnSpeed = Number(proj.extra.turnSpeed ?? (proj.extra.isMissile ? 7.2 : 3.8));
          const steered = steerVelocityTowards(
            { x: proj.vx, y: proj.vy },
            { x: proj.x, y: proj.y },
            { x: opp.x, y: opp.y },
            proj.speed,
            turnSpeed,
            dtSec
          );
          proj.vx = steered.vx;
          proj.vy = steered.vy;
        }
      }
      proj.x += proj.vx * dtSec;
      proj.y += proj.vy * dtSec;
      if (proj.lifeSec <= 0 || outOfWorld(proj.x, proj.y)) continue;

      const targets = ctx.room?.state?.mode === "pvp"
        ? ctx.world.heroEntities().filter((h) => h.id !== proj.sourceId)
        : world.byTeam(proj.team === "hero" ? "enemy" : "hero");
      let consumed = false;
      for (const t of targets) {
        if (proj.hitIds.has(t.id)) continue;
        if (dist(proj.x, proj.y, t.x, t.y) <= proj.hitRadius + t.radius) {
          if (proj.team === "enemy" && t.kind === "hero" && t.stateData.isGuarding) {
            const startTick = Number(t.stateData.guardStartTick ?? 0);
            const parryWindow = Math.ceil(0.35 / ctx.dtSec);
            const inParry = ctx.tick - startTick <= parryWindow && ctx.tick >= startTick;
            if (inParry) {
              this.handleSuccessfulParry(ctx, t);
              proj.team = "hero";
              proj.sourceId = t.id;
              proj.hitIds.clear();
              proj.hitIds.add(t.id);
              proj.vx = -proj.vx * 1.6;
              proj.vy = -proj.vy * 1.6;
              proj.speed *= 1.6;
              proj.coef *= 2.2;
              proj.lifeSec = Math.max(4.2, proj.lifeSec);
              if (proj.extra.homing) {
                // Boost maneuverability so deflected missiles carve aggressive return curves into monsters
                proj.extra.turnSpeed = Math.max(8.5, Number(proj.extra.turnSpeed ?? 3.8) * 1.35);
              }
              ctx.room.emitCombat({
                kind: "vfx_burst",
                skillId: "vfx_crown_parry",
                sourceId: t.id,
                targetId: proj.sourceId,
                amount: 0,
                crit: true,
                x: proj.x,
                y: proj.y,
              });
              ctx.room.emitCombat({
                sourceId: t.id,
                targetId: "",
                amount: 0,
                crit: true,
                kind: "projectile",
                skillId: proj.skillId,
                x: Math.round(proj.x),
                y: Math.round(proj.y),
                vx: Math.round(proj.vx),
                vy: Math.round(proj.vy),
                lifeSec: proj.lifeSec,
                extra: { parried: true, team: "hero" },
              });
              break;
            } else {
              const toProjX = proj.x - t.x;
              const toProjY = proj.y - t.y;
              const isFrontal = angleDegDiff(Number(t.facingX ?? 1), Number(t.facingY ?? 0), toProjX, toProjY) <= 100;
              if (isFrontal) {
                // Frontal guard absorbs projectile without draining stamina or giving shield
                proj.lifeSec = 0;
                ctx.room.emitCombat({
                  kind: "vfx_burst",
                  skillId: "vfx_shield_block",
                  sourceId: proj.sourceId,
                  targetId: t.id,
                  amount: 0,
                  crit: false,
                  x: proj.x,
                  y: proj.y,
                });
                break;
              }
            }
          }
          const skill = ctx.config.skill(proj.skillId);
          this.damageEntity(ctx, proj.sourceId, t, proj.coef, skill);
          proj.hitIds.add(t.id);
          const bounceLeft = Number(proj.extra.bounceLeft ?? 0);
          if (bounceLeft > 0) {
            const nextT = targets.find((cand) => !proj.hitIds.has(cand.id) && cand.state !== "dead" && dist(proj.x, proj.y, cand.x, cand.y) <= 260);
            if (nextT) {
              proj.extra.bounceLeft = bounceLeft - 1;
              proj.coef *= 0.65;
              const nm = Math.hypot(nextT.x - proj.x, nextT.y - proj.y) || 1;
              proj.vx = ((nextT.x - proj.x) / nm) * proj.speed;
              proj.vy = ((nextT.y - proj.y) / nm) * proj.speed;
              ctx.room.emitCombat({
                sourceId: proj.sourceId,
                targetId: nextT.id,
                amount: 0,
                crit: false,
                kind: "projectile",
                skillId: proj.skillId,
                x: Math.round(proj.x),
                y: Math.round(proj.y),
                vx: Math.round(proj.vx),
                vy: Math.round(proj.vy),
                lifeSec: Math.max(0.2, proj.lifeSec),
              });
              break;
            }
          }
          if (proj.pierce > 0) proj.pierce -= 1;
          else consumed = true;
          break;
        }
      }
      if (!consumed) survivors.push(proj);
    }
    world.projectiles = survivors;
  }

  private castAscension(ctx: TickContext, source: RuntimeEntity, skill: SkillCfg, tx: number, ty: number): void {
    const id=skill.id, radius=Number(skill.range.radius), width=Number(skill.range.width??0);
    const aim=dist(source.x,source.y,tx,ty), dx=aim>.01?(tx-source.x)/aim:source.facingX, dy=aim>.01?(ty-source.y)/aim:source.facingY;
    const startX=source.x, startY=source.y;
    const reach=skill.targeting==='point'?Math.min(aim,Number(skill.range.castRange)):0;
    let x=startX+dx*reach, y=startY+dy*reach, duration=1.1, length=radius;
    const enemies=()=>this.circleTargets(ctx,'enemy',radius,x,y);
    const allies=()=>this.circleTargets(ctx,'hero',radius,x,y);
    const heal=(ally:RuntimeEntity,amount:number)=>{const value=Math.min(ally.maxHp-ally.hp,Math.round(amount));if(value<=0)return;ally.hp+=value;ctx.room.emitCombat({kind:'heal',sourceId:source.id,targetId:ally.id,skillId:id,amount:value,crit:false});};
    const zone=(kind:string,dps:number,delaySec=0,pulseSec=1)=>ctx.world.zones.push({id:`zone-${++projCounter}`,x,y,radius,dps,durationSec:duration,kind,team:source.team,sourceId:source.id,skillId:id,delaySec,pulseSec});
    switch(id){
      case 'skl_ult_paladin_bastion':
        duration=2.75;
        for(const a of allies())a.shield=Math.max(a.shield,Math.round(a.maxHp*.28));
        this.damageTargets(ctx,source,enemies(),skill,false);break;
      case 'skl_ult_berserker_stampede': {
        duration=1.15;const travel=this.clearCharge(ctx,source,dx,dy,radius);
        this.damageTargets(ctx,source,this.lineTargets(ctx,source,dx,dy,travel,width),skill,false);
        source.x+=dx*travel;source.y+=dy*travel;length=travel;break;
      }
      case 'skl_ult_windwalker_gale':
        duration=2.05;
        for(const t of this.lineTargets(ctx,source,dx,dy,length,width)){
          this.damageTargets(ctx,source,[t],skill,false);
          t.buffs.push({type:'slow',value:.48,durationSec:3,sourceId:source.id});
        }break;
      case 'skl_ult_starfall_comet': duration=1.65;zone('nova_comet',0,.72);break;
      case 'skl_ult_lunar_refuge':
        duration=5;for(const a of allies())heal(a,a.maxHp*.14);zone('nova_refuge',0,.8);break;
      case 'skl_ult_abyssal_rift':
        duration=4;this.damageTargets(ctx,source,enemies(),skill,false);zone('nova_rift',source.panel.atk*.9,.55,.5);break;
      case 'skl_ult_jade_procession':
        duration=3.6;
        for(const a of allies()){
          a.buffs=a.buffs.filter(b=>!['slow','entangle','immobilize','stun'].includes(b.type));heal(a,a.maxHp*.12);
        }zone('nova_jade',0,.85,1.05);break;
      case 'skl_ult_night_verdict':
        duration=.95;
        for(const t of this.lineTargets(ctx,source,dx,dy,length,width))
          this.damageEntity(ctx,source.id,t,Number(skill.damage.coef)*(t.hp/t.maxHp<.25?(t.stateData.isBoss?1.15:2.05):1),skill);
        break;
      case 'skl_ult_ember_furnace':
        duration=4.6;this.damageTargets(ctx,source,enemies(),skill,false);zone('nova_furnace',source.panel.atk*1.25,.35,.55);break;
      default:return;
    }
    ctx.room.emitCombat({kind:'ult_cast',skillId:id,sourceId:source.id,targetId:'',amount:0,crit:false,x,y,radius,durationSec:duration,dirX:dx,dirY:dy,length,width});
  }

  private clearCharge(ctx:TickContext,source:RuntimeEntity,dx:number,dy:number,distance:number):number {
    let travelled=0;
    for(let next=8;next<=distance;next+=8){
      const x=source.x+dx*next,y=source.y+dy*next;
      if(x<40||x>2520||y<40||y>1560||ctx.world.obstacles.some(o=>dist(o.x,o.y,x,y)<o.r+source.radius))break;
      travelled=next;
    }
    return travelled;
  }

  private updateZones(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    const keep: typeof world.zones = [];
    for (const z of world.zones) {
      z.durationSec -= dtSec;
      if(z.kind.startsWith('nova_')){
        if(z.durationSec<=0)continue;
        z.delaySec=(z.delaySec??0)-dtSec;
        if(z.delaySec>0){keep.push(z);continue;}
        const owner=world.entities.get(z.sourceId);
        if(!owner || owner.state==='dead')continue;
        z.delaySec+=z.pulseSec??1;
        const skill=ctx.config.skill(z.skillId??'');
        if(z.kind==='nova_comet'){
          this.damageTargets(ctx,owner,this.circleTargets(ctx,'enemy',z.radius,z.x,z.y),skill,false);continue;
        }
        if(z.kind==='nova_furnace'){z.x=owner.x;z.y=owner.y;}
        if(z.kind==='nova_refuge'||z.kind==='nova_jade'){
          for(const a of this.circleTargets(ctx,'hero',z.radius,z.x,z.y)){
            const gain=Math.min(a.maxHp-a.hp,Math.ceil(a.maxHp*(z.kind==='nova_refuge'?.055:.04)));
            if(gain>0){a.hp+=gain;ctx.room.emitCombat({kind:'heal',sourceId:owner.id,targetId:a.id,skillId:z.skillId??'',amount:gain,crit:false});}
          }
        } else {
          const targets=this.circleTargets(ctx,'enemy',z.radius,z.x,z.y);
          for(const t of targets){
            this.applyHit(ctx,owner.id,t,Math.max(1,Math.round(z.dps*(z.pulseSec??1))),false,skill);
            if(z.kind==='nova_rift'&&!t.stateData.isBoss)t.buffs.push({type:'slow',value:.62,durationSec:.65,sourceId:owner.id});
          }
          if(z.kind==='nova_furnace'&&targets.length)owner.hp=Math.min(owner.maxHp,owner.hp+Math.min(5,targets.length));
        }
        keep.push(z);continue;
      }
      const targets = world.byTeam(z.team === "hero" ? "enemy" : "hero");
      for (const t of targets) {
        if (dist(z.x, z.y, t.x, t.y) <= z.radius + t.radius) {
          this.damageRaw(ctx, z.sourceId, t, z.dps * dtSec, z.kind);
        }
      }
      if (z.durationSec > 0) keep.push(z);
    }
    world.zones = keep;
  }

  private updateTraps(ctx: TickContext): void {
    const { world, dtSec } = ctx;
    const keep: typeof world.traps = [];
    for (const trap of world.traps) {
      trap.lifeSec -= dtSec;
      if (trap.lifeSec <= 0) continue;
      if (trap.kind === "totem") {
        for (const a of world.byTeam("hero")) {
          if (a.state !== "dead" && dist(trap.x, trap.y, a.x, a.y) <= 135) {
            a.hp = Math.min(a.maxHp, a.hp + (5 + 0.02 * a.maxHp) * dtSec);
          }
        }
      } else if (trap.kind === "mine") {
        const enemies = world.byTeam("enemy");
        for (const e of enemies) {
          if (e.state !== "dead" && dist(trap.x, trap.y, e.x, e.y) <= trap.triggerRadius) {
            const skill = ctx.config.skill(trap.skillId);
            const src = world.entities.get(trap.sourceId) ?? ({ id: trap.sourceId, team: "hero", panel: { atk: 12, critChance: 0.1 } } as RuntimeEntity);
            const targets = this.circleTargets(ctx, "enemy", 90, trap.x, trap.y);
            this.damageTargets(ctx, src, targets, skill, false);
            this.applyOnHitEffects(ctx, src, targets, skill!);
            ctx.room.emitCombat({ sourceId: trap.id, targetId: "", amount: 0, crit: true, kind: "vfx_burst", skillId: trap.skillId, x: Math.round(trap.x), y: Math.round(trap.y), radius: 95 });
            trap.lifeSec = 0;
            break;
          }
        }
      } else if (trap.kind === "briar_trap") {
        for (const e of world.byTeam("enemy")) {
          if (e.state !== "dead" && dist(trap.x, trap.y, e.x, e.y) <= trap.triggerRadius) {
            e.buffs.push({ type: "immobilize", value: 0.4, durationSec: 1.2, sourceId: trap.sourceId });
          }
        }
      } else if (trap.kind === "turret") {
        const cd = Math.max(0, Number(trap.state.cd ?? 0) - dtSec);
        if (cd <= 0) {
          const target = this.nearestFrom(ctx, "enemy", trap.x, trap.y);
          const owner = world.entities.get(trap.sourceId);
          if (target && owner && dist(trap.x, trap.y, target.x, target.y) <= 420) {
            const mag = Math.hypot(target.x - trap.x, target.y - trap.y) || 1;
            const speed = 720;
            const vx = ((target.x - trap.x) / mag) * speed;
            const vy = ((target.y - trap.y) / mag) * speed;
            ctx.world.projectiles.push({
              id: `proj-${++projCounter}`,
              kind: "arrow",
              sourceId: owner.id,
              team: "hero",
              x: trap.x,
              y: trap.y,
              vx,
              vy,
              speed,
              pierce: 0,
              hitRadius: 8,
              lifeSec: 0.7,
              coef: 0.85,
              skillId: trap.skillId,
              bounced: 0,
              hitIds: new Set(),
              extra: {},
            });
            ctx.room.emitCombat({ sourceId: trap.id, targetId: target.id, amount: 0, crit: false, kind: "projectile", skillId: trap.skillId, x: Math.round(trap.x), y: Math.round(trap.y), vx: Math.round(vx), vy: Math.round(vy), lifeSec: 0.7 });
            trap.state.cd = 0.45;
          } else {
            trap.state.cd = 0.1;
          }
        } else {
          trap.state.cd = cd;
        }
      }
      if (trap.lifeSec > 0) keep.push(trap);
    }
    world.traps = keep;
  }

  private resolveTelegraphs(ctx: TickContext): void {
    const { world, tick } = ctx;
    const pending: typeof world.telegraphs = [];
    for (const t of world.telegraphs) {
      if (tick < t.resolveTick) {
        pending.push(t);
        continue;
      }
      const skill = ctx.config.skill(t.skillId);
      if (t.shape === "line") {
        const source = world.entities.get(t.sourceId);
        if (source && source.hp>0 && t.skillId==='skl_boss_king_of_bones_spear_wall') {
          const x=Number(t.params.x), y=Number(t.params.y), dx=Number(t.params.dirX), dy=Number(t.params.dirY), len=Number(t.params.length);
          const targets=this.circleTargets(ctx,'hero',len,x,y).filter(h=>pointToSegment(h.x,h.y,x,y,x+dx*len,y+dy*len)<=Number(t.params.width)/2+h.radius);
          const guard=targets.find(h=>Number(h.stateData.parryUntil ?? -1)>=tick || (h.stateData.isGuarding && (tick - Number(h.stateData.guardStartTick ?? 0) <= Math.ceil(0.35/ctx.dtSec))));
          if(guard) {
            this.handleSuccessfulParry(ctx, guard);
            source.stateData.lockedUntil=tick+Math.ceil(1.8/ctx.dtSec);
            source.stateData.brokenUntil=source.stateData.lockedUntil;
          }
          else this.damageTargets(ctx,source,targets,skill,false);
          ctx.room.emitCombat({kind:'vfx_burst',sourceId:source.id,targetId:guard?.id??'',skillId:guard?'vfx_crown_parry':'vfx_bone_lance',amount:0,crit:false,x,y,dirX:dx,dirY:dy,length:len});
        } else if (source&&source.hp>0){
          const dx=Number(t.params.dirX),dy=Number(t.params.dirY),len=Number(t.params.length);
          this.damageLine(ctx,source,dx,dy,len,Number(t.params.width),skill);
          if(t.skillId==='skl_enemy_charger_brute_charge') {
            ctx.room.emitCombat({kind:'vfx_burst',skillId:'vfx_monster_charge',sourceId:source.id,targetId:'',amount:0,crit:false,x:source.x,y:source.y,dirX:dx,dirY:dy,length:len});
            const run=this.clearCharge(ctx,source,dx,dy,145);source.x+=dx*run;source.y+=dy*run;
          }
        }
      } else if (t.shape === "circle") {
        const targets = this.circleTargets(ctx, t.team === "hero" ? "enemy" : "hero", Number(t.params.radius), Number(t.params.x), Number(t.params.y));
        const source = world.entities.get(t.sourceId);
        if (source&&source.hp>0){
          this.damageTargets(ctx,source,targets,skill,false);
          if(t.team==='enemy')ctx.room.emitCombat({kind:'vfx_burst',sourceId:source.id,targetId:'',skillId:t.skillId,amount:0,crit:false,x:Number(t.params.x),y:Number(t.params.y),radius:Number(t.params.radius)});
        }
      }
    }
    world.telegraphs = pending;
  }

  // ----------------------------------------------------- deaths

  private processDeaths(ctx: TickContext): void {
    const { world } = ctx;
    for (const e of [...world.entities.values()]) {
      if (e.state !== "dead" && e.hp <= 0) {
        e.state = "dead";
        this.onDeath(ctx, e);
      }
      if (e.state === "dead" && e.kind !== "hero") world.entities.delete(e.id);
    }
  }

  private onDeath(ctx: TickContext, e: RuntimeEntity): void {
    if (e.kind === "monster") {
      const mCfg = ctx.config.monster(e.typeId);
      const bCfg = ctx.config.boss(e.typeId);
      const gold = mCfg?.drops.gold ?? bCfg?.drops.goldBase ?? 5;
      const exp = mCfg?.drops.exp ?? bCfg?.drops.expBase ?? 5;
      const ember = bCfg?.drops.ember ?? 0;
      ctx.room.addKillReward(e.team, gold, exp, e.id, ember);
      const killerId = String(e.stateData.lastHitBy ?? "");
      if (killerId) {
        ctx.room.recordKill(killerId);
        const killer = ctx.world.entities.get(killerId);
        if (killer && killer.panel.killExplode > 0) {
          const near = this.circleTargets(ctx, "enemy", 110, e.x, e.y);
          for (const t of near) {
            this.damageRaw(ctx, killer.id, t, Math.max(4, killer.panel.atk * killer.panel.killExplode), "ember_explode");
          }
          ctx.room.emitCombat({ sourceId: killer.id, targetId: "", amount: 0, crit: false, kind: "vfx_burst", skillId: "passive_ember_explosion", x: Math.round(e.x), y: Math.round(e.y), radius: 110 });
        }
      }
      if (e.typeId === "enemy_proliferate_slime" && e.canSplit) {
        for (let i = 0; i < 2; i++) {
          const minion = ctx.room.spawnMonster("enemy_proliferate_slime", e.x + ctx.world.rng.int(-20, 20), e.y + ctx.world.rng.int(-20, 20));
          if (minion) {
            minion.canSplit = false;
            minion.panel.maxHp = 10;
            minion.hp = 10;
            minion.panel.atk = 2;
          }
        }
      }
      ctx.room.emitCombat({ sourceId: e.id, targetId: "", amount: 0, crit: false, kind: "death", skillId: "" });
    } else if (e.kind === "hero") {
      ctx.room.onHeroDowned(e);
    }
  }

  // ----------------------------------------------------- targeting

  private nearestEnemy(ctx: TickContext, source: RuntimeEntity): RuntimeEntity | undefined {
    return this.nearestFrom(ctx, source.team === "hero" ? "enemy" : "hero", source.x, source.y);
  }

  private nearestHero(ctx: TickContext, m: RuntimeEntity): RuntimeEntity | undefined {
    return this.nearestFrom(ctx, "hero", m.x, m.y);
  }

  private nearestFrom(ctx: TickContext, team: "hero" | "enemy", fromX: number, fromY: number): RuntimeEntity | undefined {
    let best: RuntimeEntity | undefined;
    let bestD = Infinity;
    for (const t of ctx.world.byTeam(team)) {
      if (t.state === "dead") continue;
      const d = dist(fromX, fromY, t.x, t.y);
      if (!best || d < bestD) {
        best = t;
        bestD = d;
      }
    }
    return best;
  }

  private sectorTargets(ctx: TickContext, source: RuntimeEntity, dirX: number, dirY: number, radius: number, halfArc: number): RuntimeEntity[] {
    const team = source.team === "hero" ? "enemy" : "hero";
    return this.circleTargets(ctx, team, radius, source.x, source.y).filter(
      (t) => t.id !== source.id && angleDegDiff(dirX, dirY, t.x - source.x, t.y - source.y) <= halfArc,
    );
  }

  private lineTargets(ctx: TickContext, source: RuntimeEntity, dirX: number, dirY: number, length: number, width: number): RuntimeEntity[] {
    const team = source.team === "hero" ? "enemy" : "hero";
    const ex = source.x + dirX * length;
    const ey = source.y + dirY * length;
    return this.circleTargets(ctx, team, length, source.x, source.y).filter(
      (t) => t.id !== source.id && pointToSegment(t.x, t.y, source.x, source.y, ex, ey) <= width / 2 + t.radius,
    );
  }

  private circleTargets(ctx: TickContext, team: "hero" | "enemy", radius: number, x: number, y: number): RuntimeEntity[] {
    if (ctx.room?.state?.mode === "pvp") {
      return [...ctx.world.entities.values()].filter((t) => t.state !== "dead" && dist(x, y, t.x, t.y) <= radius + t.radius);
    }
    return ctx.world.byTeam(team).filter((t) => t.state !== "dead" && dist(x, y, t.x, t.y) <= radius + t.radius);
  }

  private damageLine(ctx: TickContext, source: RuntimeEntity, dirX: number, dirY: number, length: number, width: number, skill: SkillCfg | undefined): void {
    const targets = this.lineTargets(ctx, source, dirX, dirY, length, width);
    this.damageTargets(ctx, source, targets, skill, false);
  }

  private dash(source: RuntimeEntity, nx: number, ny: number, length: number): void {
    source.x = Math.max(40, Math.min(2520, source.x + nx * length));
    source.y = Math.max(40, Math.min(1560, source.y + ny * length));
  }

  // ----------------------------------------------------- damage pipeline

  private damageTargets(ctx: TickContext, source: RuntimeEntity, targets: RuntimeEntity[], skill: SkillCfg | undefined, secondary: boolean, secondaryCoef = 0.4): void {
    const coef = secondary ? secondaryCoef : Number(skill?.damage?.coef ?? 1);
    for (const t of targets) this.damageEntity(ctx, source.id, t, coef, skill);
  }

  private damageEntity(ctx: TickContext, sourceId: string, target: RuntimeEntity, coef: number, skill: SkillCfg | undefined): void {
    const source = ctx.world.entities.get(sourceId);
    const srcAtk = source?.panel.atk ?? 1;
    const crit = source ? ctx.world.rng.next() < source.panel.critChance : false;
    const critMult = source?.panel.critDamage ?? 2.0;
    let damage = computeDamage({ srcAtk, coef, crit, targetArmor: target.panel.armor, critMult });
    if (source && source.panel.executeBonus > 0 && target.hp / Math.max(1, target.maxHp) <= 0.4) {
      damage = Math.max(1, roundHalfUp(damage * (1 + source.panel.executeBonus)));
    }
    this.applyHit(ctx, sourceId, target, damage, crit, skill);
  }

  private damageRaw(ctx: TickContext, sourceId: string, target: RuntimeEntity, raw: number, kind: string): void {
    void kind;
    this.applyHit(ctx, sourceId, target, Math.max(1, roundHalfUp(raw)), false, undefined);
  }

  private applyHit(ctx: TickContext, sourceId: string, target: RuntimeEntity, damage: number, crit: boolean, skill: SkillCfg | undefined): void {
    if (target.kind === "monster" && target.stateData.isGuarding) {
      if (ctx.tick > Number(target.stateData.guardUntil ?? 0)) {
        target.stateData.isGuarding = false;
      } else {
        const attacker = ctx.world.entities.get(sourceId);
        const toAttackerX = attacker ? attacker.x - target.x : 0;
        const toAttackerY = attacker ? attacker.y - target.y : 0;
        const isFrontal = attacker ? angleDegDiff(Number(target.facingX ?? 1), Number(target.facingY ?? 0), toAttackerX, toAttackerY) <= 80 : true;

        if (isFrontal) {
          damage = Math.max(1, Math.round(damage * 0.40));
        } else {
          // Attacking from behind or flank: NO GUARD MITIGATION! Full damage + 1.4x backstab bonus!
          damage = Math.round(damage * 1.4);
        }
      }
    }
    if (target.kind === "hero" && ctx.tick <= Number(target.stateData.invulnerableUntil ?? -1)) {
      return;
    }
    if (target.kind === "hero" && target.stateData.isGuarding) {
      const startTick = Number(target.stateData.guardStartTick ?? 0);
      const parryWindow = Math.ceil(0.35 / ctx.dtSec);
      const inParry = (ctx.tick - startTick <= parryWindow && ctx.tick >= startTick) || ctx.tick <= Number(target.stateData.parryUntil ?? -1);
      const attacker = ctx.world.entities.get(sourceId);
      const toAttackerX = attacker ? attacker.x - target.x : 0;
      const toAttackerY = attacker ? attacker.y - target.y : 0;
      const facingX = Number(target.facingX ?? 1);
      const facingY = Number(target.facingY ?? 0);
      const isFrontal = attacker
        ? angleDegDiff(facingX, facingY, toAttackerX, toAttackerY) <= 80
        : true;

      if (inParry && isFrontal) {
        damage = 0;
        this.handleSuccessfulParry(ctx, target);
        if (attacker && attacker.team !== target.team) {
          attacker.stateData.lockedUntil = ctx.tick + Math.ceil(1.5 / ctx.dtSec);
          attacker.stateData.brokenUntil = attacker.stateData.lockedUntil;
        }
        ctx.room.emitCombat({
          kind: "vfx_burst",
          skillId: "vfx_crown_parry",
          sourceId: target.id,
          targetId: sourceId,
          amount: 0,
          crit: true,
          x: target.x,
          y: target.y,
        });
        return;
      } else if (isFrontal) {
        // Standard frontal guard: 50% damage reduction
        damage = Math.max(1, Math.round(damage * 0.5));
        ctx.room.emitCombat({
          kind: "vfx_burst",
          skillId: "vfx_shield_block",
          sourceId,
          targetId: target.id,
          amount: damage,
          crit: false,
          x: target.x,
          y: target.y,
        });
      } else {
        // Flank / Back: NO GUARD MITIGATION! Full damage!
      }
    }
    if(Number(target.stateData.brokenUntil ?? -1)>=ctx.tick) damage=Math.round(damage*1.5);
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, damage);
      target.shield -= absorbed;
      damage -= absorbed;
    }
    target.hp -= damage;
    target.lastDamageTick = ctx.tick;
    target.stateData.lastHitBy = sourceId;
    if (target.kind === "hero" && damage > 0) {
      target.stateData.invulnerableUntil = ctx.tick + Math.ceil(0.45 / ctx.dtSec);
    }

    ctx.room.emitCombat({ sourceId, targetId: target.id, amount: damage, crit, kind: "attack", skillId: skill?.id ?? "" });

    const source = ctx.world.entities.get(sourceId);
    if (source?.kind === "hero") {
      ctx.room.recordDamage(source.sessionId, damage);
      if (source.panel.frostSlow > 0 && target.team === "enemy") {
        target.buffs.push({ type: "slow", value: source.panel.frostSlow, durationSec: 1.8, sourceId: source.id });
      }
      if (source.panel.chainChance > 0 && skill?.id !== "passive_chain_lightning" && ctx.world.rng.next() < source.panel.chainChance) {
        this.triggerChainLightning(ctx, source, target, source.panel.chainTargets, source.panel.chainCoef, source.panel.chainSearchRadius);
      }
    }
    if (source && source.panel.lifesteal > 0) {
      source.hp = Math.min(source.maxHp, source.hp + computeHeal(source.panel.atk, source.panel.lifesteal));
    }
    if (target.panel.thornsFlat > 0 || target.panel.thornsRatio > 0) {
      const reflect = Math.max(1, roundHalfUp(target.panel.thornsFlat + target.panel.thornsRatio * damage));
      if (source) source.hp -= reflect;
    }
  }

  private triggerChainLightning(
    ctx: TickContext,
    source: RuntimeEntity,
    originTarget: RuntimeEntity,
    maxTargets: number,
    coef: number,
    searchRadius: number,
  ): void {
    const pts: { x: number; y: number }[] = [{ x: Math.round(originTarget.x), y: Math.round(originTarget.y) }];
    const visited = new Set<string>([originTarget.id]);
    let cur = originTarget;
    for (let i = 0; i < maxTargets; i++) {
      const next = ctx.world
        .byTeam("enemy")
        .filter((e) => e.state !== "dead" && !visited.has(e.id) && dist(cur.x, cur.y, e.x, e.y) <= searchRadius)
        .sort((a, b) => dist(cur.x, cur.y, a.x, a.y) - dist(cur.x, cur.y, b.x, b.y))[0];
      if (!next) break;
      visited.add(next.id);
      pts.push({ x: Math.round(next.x), y: Math.round(next.y) });
      const dmg = computeDamage({ srcAtk: source.panel.atk, coef, crit: false, targetArmor: next.panel.armor });
      next.hp -= dmg;
      next.stateData.lastHitBy = source.id;
      ctx.room.recordDamage(source.sessionId, dmg);
      ctx.room.emitCombat({ sourceId: source.id, targetId: next.id, amount: dmg, crit: false, kind: "attack", skillId: "passive_chain_lightning" });
      cur = next;
    }
    if (pts.length > 1) {
      ctx.room.emitCombat({ sourceId: source.id, targetId: originTarget.id, amount: 0, crit: false, kind: "chain_lightning", skillId: "passive_chain_lightning", points: pts });
    }
  }

  private applySelfEffects(ctx: TickContext, source: RuntimeEntity, skill: SkillCfg): void {
    for (const eff of skill.effects ?? []) this.applyEffect(ctx, source, source, eff);
  }

  private applyOnHitEffects(ctx: TickContext, source: RuntimeEntity, targets: RuntimeEntity[], skill: SkillCfg): void {
    for (const eff of skill.effects ?? []) {
      const tType = String(eff.type ?? "");
      if (tType === "chainBolt" && targets.length > 0) {
        this.triggerChainLightning(ctx, source, targets[0], Number(eff.targets ?? 5), Number(eff.coef ?? 0.9), Number(eff.searchRadius ?? 300));
        continue;
      }
      if (tType === "fireZone") {
        const t = targets[0] ?? source;
        ctx.world.zones.push({
          id: `zone-${++projCounter}`,
          x: t.x,
          y: t.y,
          radius: Number(eff.radius ?? 125),
          dps: Math.max(4, source.panel.atk * 0.65),
          durationSec: Number(eff.durationSec ?? 5),
          kind: "fire",
          team: source.team,
          sourceId: source.id,
        });
        ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "zone_placed", skillId: skill.id, x: Math.round(t.x), y: Math.round(t.y), radius: Number(eff.radius ?? 125), durationSec: Number(eff.durationSec ?? 5) });
        continue;
      }
      for (const t of targets) this.applyEffect(ctx, source, t, eff);
    }
  }

  private applyEffect(ctx: TickContext, source: RuntimeEntity, target: RuntimeEntity, eff: Record<string, unknown>): void {
    switch (eff.type) {
      case "stun":
        target.buffs.push({ type: "stun", value: Number(eff.value ?? 0), durationSec: Number(eff.durationSec ?? 1), sourceId: source.id });
        break;
      case "knockback": {
        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const mag = Math.hypot(dx, dy) || 1;
        target.x = Math.max(40, Math.min(2520, target.x + (dx / mag) * Number(eff.value ?? 60) * 0.25));
        target.y = Math.max(40, Math.min(1560, target.y + (dy / mag) * Number(eff.value ?? 60) * 0.25));
        break;
      }
      case "shield": {
        let amt = Number(eff.value ?? 0);
        if (!Number.isFinite(amt) && typeof eff.value === "string") {
          const match = /([\d.]+)\s*\*\s*ATK/i.exec(eff.value);
          amt = match ? Math.round(Number(match[1]) * source.panel.atk) : Math.round(source.panel.atk * 2);
        }
        target.shield += Math.max(0, amt || 0);
        break;
      }
      case "slow":
        target.buffs.push({ type: "slow", value: Number(eff.value ?? 0.3), durationSec: Number(eff.durationSec ?? 2), sourceId: source.id });
        break;
      case "immobilize":
        target.buffs.push({ type: "immobilize", value: Number(eff.value ?? 0.4), durationSec: Number(eff.durationSec ?? 1.2), sourceId: source.id });
        break;
      case "heal":
        target.hp = Math.min(target.maxHp, target.hp + computeHeal(source.panel.atk, Number(eff.value ?? 0)));
        break;
      case "healPercent": {
        const healAmt = Math.max(10, Math.round(target.maxHp * Number(eff.value ?? 0.3)));
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        target.buffs = target.buffs.filter((b) => b.type !== "slow" && b.type !== "immobilize" && b.type !== "entangle");
        ctx.room.emitCombat({ sourceId: source.id, targetId: target.id, amount: healAmt, crit: false, kind: "heal", skillId: "skl_item_holy_potion" });
        break;
      }
      case "timeSlow": {
        const dur = Number(eff.durationSec ?? 4);
        const slowAmt = 1 - Number(eff.enemyTimeScale ?? 0.45);
        for (const e of ctx.world.byTeam("enemy")) {
          if (e.state === "dead") continue;
          e.buffs.push({ type: "slow", value: slowAmt, durationSec: dur, sourceId: source.id });
          e.attackCooldown += dur * 0.4;
        }
        ctx.room.emitCombat({ sourceId: source.id, targetId: "", amount: 0, crit: false, kind: "vfx_global", skillId: "skl_item_hourglass", durationSec: dur });
        break;
      }
      case "entangle":
        target.buffs.push({ type: "entangle", value: Number(eff.slowValue ?? 0.4), durationSec: Number(eff.durationSec ?? 2), sourceId: source.id });
        break;
      case "armorDown":
        target.buffs.push({ type: "armorDown", value: Number(eff.value ?? 0), durationSec: Number(eff.durationSec ?? 4), sourceId: source.id });
        break;
      case "atkSpeedMul":
        target.buffs.push({ type: "atkSpeedMul", value: Number(eff.value ?? 1), durationSec: Number(eff.durationSec ?? 8), sourceId: source.id });
        break;
      case "damageTakenMul":
        target.buffs.push({ type: "damageTakenMul", value: Number(eff.value ?? 1), durationSec: Number(eff.durationSec ?? 4), sourceId: source.id });
        break;
      case "summon":
        break;
      default:
        break;
    }
  }

  private telegraphLine(ctx: TickContext, source: RuntimeEntity, dirX: number, dirY: number, length: number, width: number, skill: SkillCfg | undefined): void {
    const durationSec = skill?.telegraphSec ?? 0.9;
    ctx.world.telegraphs.push({
      id: `tel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      skillId: skill?.id ?? "",
      sourceId: source.id,
      team: source.team,
      shape: "line",
      params: { x:source.x, y:source.y, dirX, dirY, length, width },
      resolveTick: ctx.tick + Math.max(1, Math.round(durationSec / ctx.dtSec)),
    });
    ctx.room.emitCombat({
      sourceId: source.id,
      targetId: "",
      amount: 0,
      crit: false,
      kind: "telegraph",
      skillId: skill?.id ?? "",
      shape: "line",
      x: Math.round(source.x),
      y: Math.round(source.y),
      dirX,
      dirY,
      length,
      width,
      durationSec,
    });
  }

  private telegraphCircle(ctx:TickContext,source:RuntimeEntity,x:number,y:number,radius:number,skill:SkillCfg|undefined,windup?:number):void {
    const durationSec=windup??skill?.telegraphSec??1.0;
    ctx.world.telegraphs.push({
      id: `tel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      skillId: skill?.id ?? "",
      sourceId: source.id,
      team: source.team,
      shape: "circle",
      params: { x, y, radius },
      resolveTick: ctx.tick + Math.max(1, Math.round(durationSec / ctx.dtSec)),
    });
    ctx.room.emitCombat({
      sourceId: source.id,
      targetId: "",
      amount: 0,
      crit: false,
      kind: "telegraph",
      skillId: skill?.id ?? "",
      shape: "circle",
      x: Math.round(x),
      y: Math.round(y),
      radius,
      durationSec,
    });
  }
}

function worldHeroBySession(ctx: TickContext, sessionId: string): RuntimeEntity | undefined {
  return ctx.world.heroEntities().find((h) => h.sessionId === sessionId);
}

function monsterSkill(ctx: TickContext, m: RuntimeEntity): SkillCfg | undefined {
  const cfg = ctx.config.monster(m.typeId) ?? ctx.config.boss(m.typeId);
  const id = cfg?.skills?.[0];
  return id ? ctx.config.skill(id) : undefined;
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function outOfWorld(x: number, y: number): boolean {
  return x < 20 || x > 2540 || y < 20 || y > 1580;
}
