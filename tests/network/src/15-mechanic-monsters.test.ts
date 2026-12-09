import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigDatabase } from '@echoes/server';

test('1. Guillotine Executioner: exact stats, contracting reticle (1.2s), parry/dodge windows, and skill configs', () => {
  const config = new ConfigDatabase('config');
  const monster = config.monster('enemy_guillotine_executioner');
  assert.ok(monster, 'Guillotine Executioner must be registered in config/monsters.json');
  assert.equal(monster.id, 'enemy_guillotine_executioner');
  assert.equal(monster.aiType, 'delayed-executioner');
  assert.equal(monster.stats.baseHp, 160);
  assert.equal(monster.stats.atk, 28);
  assert.equal(monster.stats.speed, 85);
  assert.equal(monster.stats.armor, 4);
  assert.equal(monster.stats.range, 95);
  assert.equal(monster.stats.radius, 18);
  assert.equal(monster.stats.poise, 100);

  // Behavior windows
  assert.equal(monster.behavior.reticleShrinkSec, 1.2);
  assert.equal(monster.behavior.lockSnapSec, 1.0);
  assert.equal(monster.behavior.parryWindowSec, 0.35);
  assert.equal(monster.behavior.dodgeWindowSec, 0.18);
  assert.equal(monster.behavior.parryPoiseBreakStunSec, 2.5);
  assert.equal(monster.behavior.perfectDodgeConfuseSec, 2.2);

  // Skill definition
  const skill = config.skill('skl_enemy_executioner_guillotine_strike');
  assert.ok(skill, 'Guillotine strike skill must be registered');
  assert.equal(skill.ownerId, 'enemy_guillotine_executioner');
  assert.equal(skill.telegraphSec, 1.20);
  assert.equal(skill.damage.coef, 2.8);
  assert.equal(skill.range.shape, 'circle');
  assert.equal(skill.range.radius, 64);
});

test('2. Sniper Wraith: exact stats, 1.5s lock (1.0s amber + 0.5s red), supersonic bolt (2100 px/s), and reflect kill specs', () => {
  const config = new ConfigDatabase('config');
  const monster = config.monster('enemy_sniping_wraith');
  assert.ok(monster, 'Sniper Wraith must be registered in config/monsters.json');
  assert.equal(monster.id, 'enemy_sniping_wraith');
  assert.equal(monster.aiType, 'stealth-sniper');
  assert.equal(monster.stats.baseHp, 26);
  assert.equal(monster.stats.atk, 16);
  assert.equal(monster.stats.range, 550);
  assert.equal(monster.behavior.stealthAlpha, 0.25);
  assert.equal(monster.behavior.trackSec, 1.0);
  assert.equal(monster.behavior.lockSec, 0.5);
  assert.equal(monster.behavior.aimSec, 1.5);

  const bolt = monster.behavior.supersonicBolt as Record<string, unknown>;
  assert.equal(bolt.speedPxPerSec, 2100);
  assert.equal(bolt.damageMul, 2.25);
  assert.equal(bolt.reflectable, true);
  assert.equal(bolt.parryKillSelf, true);

  // Skill definition
  const skill = config.skill('skl_enemy_sniping_wraith_snipe');
  assert.ok(skill, 'Sniper snipe skill must be registered');
  assert.equal(skill.telegraphSec, 1.50);
  assert.equal(skill.range.shape, 'line');
  assert.equal(skill.range.length, 550);
  assert.equal(skill.projectile.type, 'supersonic_bolt');
  assert.equal(skill.projectile.speedPxPerSec, 2100);
  assert.equal(skill.projectile.reflectable, true);
});

test('3. Armored Shock Trooper: exact stats, 600 px/s charge speed, 0.8s stomp windup, parry poise break, and skill configs', () => {
  const config = new ConfigDatabase('config');
  const monster = config.monster('enemy_armored_shock_trooper');
  assert.ok(monster, 'Shock Trooper must be registered in config/monsters.json');
  assert.equal(monster.id, 'enemy_armored_shock_trooper');
  assert.equal(monster.aiType, 'shock-charger');
  assert.equal(monster.stats.baseHp, 115);
  assert.equal(monster.stats.atk, 26);
  assert.equal(monster.stats.speed, 85);
  assert.equal(monster.stats.chargeSpeed, 600);
  assert.equal(monster.stats.armor, 5);
  assert.equal(monster.stats.range, 480);
  assert.equal(monster.stats.radius, 18);
  assert.equal(monster.stats.poise, 120);

  // Behavior
  assert.equal(monster.behavior.stompWindupSec, 0.80);
  assert.equal(monster.behavior.chargeLen, 480);
  assert.equal(monster.behavior.chargeWidth, 52);
  assert.equal(monster.behavior.chargeSpeed, 600);
  assert.equal(monster.behavior.parryWindowSec, 0.35);
  assert.equal(monster.behavior.parryPoiseBreakStunSec, 3.0);
  assert.equal(monster.behavior.wallCrashStunSec, 1.8);

  // Skill definition
  const skill = config.skill('skl_enemy_shock_trooper_ram');
  assert.ok(skill, 'Shock Ram skill must be registered');
  assert.equal(skill.ownerId, 'enemy_armored_shock_trooper');
  assert.equal(skill.telegraphSec, 0.80);
  assert.equal(skill.range.shape, 'line');
  assert.equal(skill.range.length, 480);
  assert.equal(skill.range.width, 52);
  assert.equal(skill.projectile.type, 'charge');
  assert.equal(skill.projectile.speedPxPerSec, 600);
});

test('4. Magnetic Geomancer: exact stats, polarity vortex (220 px/s pull, 240 px/s repel), and lodestone dispel', () => {
  const config = new ConfigDatabase('config');
  const monster = config.monster('enemy_magnetic_geomancer');
  assert.ok(monster, 'Magnetic Geomancer must be registered in config/monsters.json');
  assert.equal(monster.id, 'enemy_magnetic_geomancer');
  assert.equal(monster.aiType, 'geomancer-vortex');
  assert.equal(monster.stats.baseHp, 52);
  assert.equal(monster.stats.atk, 14);
  assert.equal(monster.stats.speed, 75);
  assert.equal(monster.stats.range, 280);

  // Behavior
  assert.equal(monster.behavior.vortexRadius, 180);
  assert.equal(monster.behavior.vortexDurationSec, 5.0);
  assert.equal(monster.behavior.pullSpeed, 220);
  assert.equal(monster.behavior.repelSpeed, 240);
  assert.equal(monster.behavior.coreDps, 8);
  assert.equal(monster.behavior.dispelOnLodestoneReflect, true);

  // Primary Vortex Skill
  const vortexSkill = config.skill('skl_enemy_geomancer_magnetic_vortex');
  assert.ok(vortexSkill, 'Vortex skill must be registered');
  assert.equal(vortexSkill.telegraphSec, 0.90);
  assert.equal(vortexSkill.range.shape, 'circle');
  assert.equal(vortexSkill.range.radius, 180);

  // Secondary Lodestone Skill
  const lodestoneSkill = config.skill('skl_enemy_geomancer_lodestone_bolt');
  assert.ok(lodestoneSkill, 'Lodestone bolt skill must be registered');
  assert.equal(lodestoneSkill.projectile.type, 'orb');
  assert.equal(lodestoneSkill.projectile.speedPxPerSec, 280);
  assert.equal(lodestoneSkill.projectile.reflectable, true);
});

test('5. Archmage Evoker: exact stats, multi-phase channeled barrage (rotating cross beams, homing plasma, comet cascade)', () => {
  const config = new ConfigDatabase('config');
  const monster = config.monster('enemy_archmage_evoker');
  assert.ok(monster, 'Archmage Evoker must be registered in config/monsters.json');
  assert.equal(monster.id, 'enemy_archmage_evoker');
  assert.equal(monster.aiType, 'evoker-barrage');
  assert.equal(monster.stats.baseHp, 450);
  assert.equal(monster.stats.atk, 22);
  assert.equal(monster.stats.speed, 60);
  assert.equal(monster.stats.armor, 3);
  assert.equal(monster.stats.range, 450);
  assert.equal(monster.stats.poise, 200);

  // Behavior
  assert.equal(monster.behavior.barrageCycleSec, 8.8);
  assert.equal(monster.behavior.crossBeamDurationSec, 3.2);
  assert.equal(monster.behavior.crossBeamRotationRadPerSec, 0.65);
  assert.equal(monster.behavior.homingPlasmaCount, 3);
  assert.equal(monster.behavior.homingTurnRate, 7.2);
  assert.equal(monster.behavior.cometStrikesCount, 3);
  assert.equal(monster.behavior.exhaustionDowntimeSec, 2.8);

  // Skills
  const crossBeams = config.skill('skl_enemy_evoker_cross_beams');
  assert.ok(crossBeams, 'Cross Beams skill must be registered');
  assert.equal(crossBeams.range.shape, 'cross');
  assert.equal(crossBeams.range.length, 450);
  assert.equal(crossBeams.range.rotationSpeedRadPerSec, 0.65);

  const plasma = config.skill('skl_enemy_evoker_homing_plasma');
  assert.ok(plasma, 'Homing Plasma skill must be registered');
  assert.equal(plasma.projectile.type, 'missile');
  assert.equal(plasma.projectile.speedPxPerSec, 290);
  assert.equal(plasma.projectile.homing, true);
  assert.equal(plasma.projectile.turnSpeed, 7.2);
  assert.equal(plasma.projectile.reflectable, true);

  const comets = config.skill('skl_enemy_evoker_comet_cascade');
  assert.ok(comets, 'Comet Cascade skill must be registered');
  assert.equal(comets.range.shape, 'circle');
  assert.equal(comets.range.radius, 85);
  assert.equal(comets.telegraphSec, 0.80);
});
