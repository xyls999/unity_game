import {
  bossHpMulForWave,
  countBudget,
  concurrentCap,
  goldBudget,
  spawnInterval,
  waveClearGold,
} from "./formulas";
import type { TickContext } from "./types";
import type { MatchRoom } from "../rooms/MatchRoom";
import {firstActStage} from '@echoes/shared';

interface SpawnEntry {
  typeId: string;
  lane: number;
  boss: boolean;
}

/**
 * Wave director: biome rotation, budgeted composition, spawn schedule,
 * boss waves with phase tracking, intermission camp timing and victory /
 * defeat checks. Driven by the fixed 20 Hz tick.
 */
export class WaveDirector {
  private queue: SpawnEntry[] = [];
  private spawnTimer = 0;
  private campTimer = 0;
  private bossTypeId = "";

  update(ctx: TickContext): void {
    const room = ctx.room;
    if (ctx.state.paused) return;

    if (ctx.state.phase === "playing") {
      this.spawnTimer -= ctx.dtSec;
      const alive = ctx.world.monsterCount();
      const cap = concurrentCap(ctx.world.wave, this.countFactor(room));
      if (this.queue.length > 0 && this.spawnTimer <= 0 && alive < cap) {
        const headroom = cap - alive;
        const batchSize = Math.min(this.queue.length, headroom, ctx.world.wave >= 10 ? 5 : (ctx.world.wave >= 4 ? 3 : 2));
        for (let b = 0; b < batchSize; b++) {
          const entry = this.queue.shift()!;
          const point = room.spawnPointForLane(entry.lane);
          room.spawnMonster(entry.typeId, point.x, point.y, 'enemy', entry.boss);
        }
        this.spawnTimer = spawnInterval(ctx.world.wave);
      }
      if(this.queue.length===0&&ctx.world.monsterCount()===0){
        if(room.firstActOnly&&ctx.world.wave>=100)room.finishGame('heroes','DEEP THRONE CONQUERED · 100 WAVES CLEARED');
        else this.enterCamp(room);
      }
      this.trackBossPhase(ctx);
    } else if (ctx.state.phase === "shop") {
      this.campTimer -= ctx.dtSec;
      room.state.waveTimer = Math.max(0, Math.ceil(this.campTimer));
      if (this.campTimer <= 0) {
        this.startNextWave(room);
      }
    }
  }

  startMatch(room: MatchRoom, startWave = 1): void {
    this.startWave(room, Math.max(1, startWave));
  }

  startNextWave(room: MatchRoom): void {
    this.startWave(room, room.state.wave + 1);
  }

  private startWave(room: MatchRoom, wave: number): void {
    room.state.wave = wave;
    room.world.wave = wave;
    room.state.phase = "playing";
    room.state.bossId = "";
    this.bossTypeId = "";
    room.state.banner = `第 ${wave} 波`;
    this.queue = [];
    this.spawnTimer = 0.5;
    const biome = this.biomeForWave(room, wave);
    room.state.biome = biome;
    room.world.biome = biome;
    room.configureArena(biome,wave);

    // Reposition heroes safely to the combat staging ground (except in crownShowcase)
    const heroes = room.world.heroEntities();
    if (!room.crownShowcase) {
      heroes.forEach((h, idx) => {
        h.state = "idle";
        h.stateData.moveX = 0;
        h.stateData.moveY = 0;
        h.x = 260 + idx * 140;
        h.y = 700 + idx * 70;
        h.facingX = 1;
        h.facingY = 0;
      });
    }
    room.onWaveStarted();

    const act = firstActStage(wave);
    const isBoss = Boolean(act?.boss) || (!act && wave % 5 === 0);
    if (act) {
      room.state.banner = `WAVE ${wave} / 100 · ${act.title}`;
    } else if (isBoss) {
      // boss banner set below
    } else if (wave % 4 === 0) {
      room.state.banner = `WAVE ${wave} / 100 · ELITE HORDE`;
    } else {
      room.state.banner = `WAVE ${wave} / 100`;
    }
    if (isBoss) {
      const bossId = this.bossForWave(room, wave);
      this.bossTypeId = bossId;
      const showcase = room.crownShowcase && wave === 5;
      const bossX = showcase ? 1320 : (room.firstActOnly && wave >= 5 ? 780 : 0);
      const bossY = showcase ? 766 : (room.firstActOnly && wave >= 5 ? 720 : 0);
      const boss = room.spawnMonster(bossId, bossX, bossY, 'enemy', true);
      if (boss) room.state.bossId = boss.id;
      const bossCfg = room.config.boss(bossId);
      // Boss waves receive themed escort horde:
      const minions = Math.min(35, countBudget(wave, this.countFactor(room)));
      for (let i = 0; i < minions; i++) {
        this.queue.push({
          typeId: act ? act.enemies[i % act.enemies.length] : this.pickNormal(room),
          lane: i % 3,
          boss: false
        });
      }
      if (!act && !room.crownShowcase) {
        const bossStalkers = Math.min(10, 2 + Math.floor(wave / 2));
        for (let s = 0; s < bossStalkers; s++) this.queue.push({ typeId: "enemy_frenzy_stalker", lane: (s + 1) % 3, boss: false });
        const bossChamps = Math.min(4, 1 + Math.floor(wave / 3));
        for (let c = 0; c < bossChamps; c++) this.queue.push({ typeId: "enemy_elite_champion", lane: 1, boss: false });
      }
      room.state.banner = `BOSS FIGHT · ${bossCfg?.name_en ?? bossCfg?.name_zh ?? bossId}`;
    } else {
      const count = countBudget(wave, this.countFactor(room));
      if (act) {
        // Authored Chapter Wave: strictly cycle through the rich biome-themed monsters!
        for (let i = 0; i < count; i++) {
          this.queue.push({
            typeId: act.enemies[i % act.enemies.length],
            lane: i % 3,
            boss: false
          });
        }
        // Insert the featured Chapter Elite at the midpoint of the wave!
        if (act.elite) {
          const midPoint = Math.floor(this.queue.length * 0.55);
          this.queue.splice(midPoint, 0, { typeId: act.elite, lane: 1, boss: false });
          if (wave >= 3) {
            const latePoint = Math.floor(this.queue.length * 0.85);
            this.queue.splice(latePoint, 0, { typeId: act.elite, lane: 2, boss: false });
          }
        }
      } else {
        // Endless / non-act wave: normal pool with escalating affix monsters
        for (let i = 0; i < count; i++) {
          this.queue.push({ typeId: this.pickNormal(room), lane: i % 3, boss: false });
        }
        const stalkers = Math.min(12, 2 + Math.floor(wave * 1.2));
        for (let s = 0; s < stalkers; s++) {
          this.queue.push({ typeId: "enemy_frenzy_stalker", lane: (s + 1) % 3, boss: false });
        }
        if (wave >= 12) {
          const champs = Math.min(5, 1 + Math.floor(wave / 4));
          for (let c = 0; c < champs; c++) {
            this.queue.push({ typeId: "enemy_elite_champion", lane: 1, boss: false });
          }
        }
        if (wave >= 16) {
          const juggs = Math.min(3, 1 + Math.floor(wave / 6));
          for (let j = 0; j < juggs; j++) {
            this.queue.push({ typeId: "enemy_iron_juggernaut", lane: 0, boss: false });
          }
        }
        if (wave % 4 === 0) {
          const elite = this.pickElite(room);
          if (elite) this.queue.push({ typeId: elite, lane: 2, boss: false });
        }
      }
    }

    // Dynamic Environmental Hazard Mechanisms (机关) - only in late waves (wave >= 4) with forge/cinder biomes
    if (wave >= 4 && (biome.includes('forge') || biome.includes('cinder')) && !room.crownShowcase) {
      room.world.zones = [];
      const hazardKind = 'nova_furnace';
      const hazardDps = 10 + wave * 1.5;
      const hazards = [
        [820, 520], [1480, 520], [820, 1020], [1480, 1020]
      ];
      hazards.forEach(([hx, hy], idx) => {
        room.world.zones.push({
          id: `hazard-${wave}-${idx}`,
          x: hx,
          y: hy,
          radius: 65,
          dps: hazardDps,
          durationSec: 180,
          kind: hazardKind,
          team: 'enemy',
          sourceId: 'world',
        });
      });
    } else {
      room.world.zones = [];
    }
    room.emitPhase('playing',{wave,biome,boss:this.bossTypeId,obstacles:room.world.obstacles,title:act?.title,subtitle:act?.subtitle});
  }

  enterCamp(room: MatchRoom): void {
    const restSec = 25;
    this.campTimer = restSec;
    room.state.phase = "shop";
    room.state.waveTimer = restSec;
    room.state.bossId = "";
    room.state.biome = "biome_camp_sanctuary";
    room.configureArena('biome_camp_sanctuary', 0);
    const heroes = room.world.heroEntities();
    heroes.forEach((h, i) => {
      h.state = "idle";
      h.hp = h.maxHp;
      h.x = 1200 + i * 80;
      h.y = 860;
    });
    const nextWave = room.state.wave + 1;
    const nextBossId = nextWave % 5 === 0 ? this.bossForWave(room, nextWave) : "";
    const nextBossName = nextBossId ? room.config.boss(nextBossId)?.name_zh ?? nextBossId : "";
    room.state.banner = nextBossId ? `营地避难所 · 下一波 Boss 预警：${nextBossName}` : "营地避难所 · 走访各摊位休整准备";
    room.onWaveCleared();
    room.emitPhase("shop", { restSec, nextWave, nextBossId, nextBossName, biome: 'biome_camp_sanctuary', obstacles: room.world.obstacles });
  }

  private trackBossPhase(ctx: TickContext): void {
    if (!this.bossTypeId) return;
    const boss = [...ctx.world.monsterEntities()].find((m) => m.typeId === this.bossTypeId || m.id === ctx.state.bossId);
    if (!boss) return;
    const cfg = ctx.config.boss(boss.typeId);
    if (!cfg) return;
    const ratio = boss.hp / boss.maxHp;
    let phaseId = cfg.phases[0]?.id ?? "P1";
    for (const ph of cfg.phases) {
      if(ph.hpRatioRange&&ratio<=Math.max(...ph.hpRatioRange)&&ratio>Math.min(...ph.hpRatioRange))phaseId=ph.id;
      if (ph.hpRatioAtMost !== undefined && ratio <= ph.hpRatioAtMost) phaseId = ph.id;
      if (ph.hpRatioAbove !== undefined && ratio > ph.hpRatioAbove) {
        phaseId = ph.id;
        break;
      }
    }
    if (boss.bossPhase !== phaseId) {
      boss.bossPhase = phaseId;
      ctx.room.emitWave({ action: "boss-phase", wave: ctx.world.wave, phase: phaseId, bossId: boss.id });
    }
  }

  private biomeForWave(room: MatchRoom, wave: number): string {
    const list = [...room.config.biomes.keys()];
    if (list.length === 0) return "biome_drowned_necropolis";
    const firstAct=firstActStage(wave);
    return firstAct?.biome??list[Math.floor((wave-1)/5)%list.length];
  }

  private bossForWave(room: MatchRoom, wave: number): string {
    const act = firstActStage(wave);
    if (act?.boss) return act.boss;
    const bosses = ['boss_king_of_bones', 'boss_bone_emperor', 'boss_dark_fairy', 'boss_abyssal_colossus', 'boss_echo_matriarch', 'boss_cinder_overlord'];
    const idx = Math.max(0, Math.floor((wave - 5) / 5)) % bosses.length;
    return bosses[idx];
  }

  private pickNormal(room: MatchRoom): string {
    const pool = [...room.config.monsters.keys()];
    return pool[room.world.rng.int(0, pool.length - 1)];
  }

  private pickElite(room: MatchRoom): string | undefined {
    const pool = [...room.config.monsters.keys()].filter((id) => {
      const cfg = room.config.monster(id);
      return cfg?.behavior?.elite === true || (cfg?.stats?.baseHp ?? 0) > 200;
    });
    return pool.length ? pool[room.world.rng.int(0, pool.length - 1)] : undefined;
  }

  private countFactor(room: MatchRoom): number {
    return this.modeFactors(room.state.mode).countFactor;
  }

  private modeFactors(mode: string): { countFactor: number; goldFactor: number } {
    if (mode === "trio") return { countFactor: 3.0, goldFactor: 2.4 };
    if (mode === "duo") return { countFactor: 2.0, goldFactor: 1.6 };
    return { countFactor: 1.0, goldFactor: 1.0 };
  }

  /** Wave-clear bonus gold split among alive heroes. */
  static waveClearBonus(wave: number): number {
    return waveClearGold(wave);
  }

  static bossHpMul(wave: number): number {
    return bossHpMulForWave(wave);
  }

  static goldBudget(wave: number, goldFactor: number): number {
    return goldBudget(wave, goldFactor);
  }
}
