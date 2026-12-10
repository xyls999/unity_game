/**
 * WeaponViewmodel.ts
 * First-Person Perspective (FPV) weapon viewmodel.
 * Handles class-specific 3D weapons, gauntlets, idle breathing sway,
 * walking/running bob, mouse-look inertia lag, attack slash/thrust animations,
 * and guard/parry stances.
 */

import * as THREE from "three";

export class WeaponViewmodel {
  readonly group = new THREE.Group();
  private swayGroup = new THREE.Group();
  private animGroup = new THREE.Group();
  private weaponMeshGroup = new THREE.Group();

  private currentClassId = "hero_warrior";
  private visible = false;

  // Rest transforms (relative to camera in meters/units)
  private readonly restPos = new THREE.Vector3(0.24, -0.21, -0.46);
  private readonly restRot = new THREE.Euler(0.04, -0.12, 0.06);

  // Mouse lag sway states
  private lagPos = new THREE.Vector3();
  private targetLagPos = new THREE.Vector3();
  private lagRot = new THREE.Euler();
  private targetLagRot = new THREE.Euler();

  // Attack animation state
  private isAttacking = false;
  private attackStartTime = 0;
  private attackDuration = 0.26;
  private isChargedAttack = false;

  // Guard state
  private isGuarding = false;
  private guardProgress = 0;

  // Walking cycle state
  private walkPhase = 0;
  private walkIntensity = 0;

  // Emissive highlight on attack/hit
  private bladeMaterial?: THREE.MeshStandardMaterial;
  private orbLight?: THREE.PointLight;

  constructor(private camera: THREE.PerspectiveCamera) {
    this.group.name = "FPV_Weapon_Viewmodel";
    this.group.visible = false;

    this.group.add(this.swayGroup);
    this.swayGroup.add(this.animGroup);
    this.animGroup.add(this.weaponMeshGroup);

    this.camera.add(this.group);

    // Initial weapon build
    this.buildWeaponForClass(this.currentClassId);
  }

  setVisible(show: boolean): void {
    this.visible = show;
    this.group.visible = show;
    if (show) {
      this.resetTransforms();
    }
  }

  isVisible(): boolean {
    return this.visible;
  }

  setHeroClass(heroId: string): void {
    if (this.currentClassId === heroId) return;
    this.currentClassId = heroId;
    this.buildWeaponForClass(heroId);
  }

  private resetTransforms(): void {
    this.lagPos.set(0, 0, 0);
    this.targetLagPos.set(0, 0, 0);
    this.lagRot.set(0, 0, 0);
    this.targetLagRot.set(0, 0, 0);
    this.walkPhase = 0;
    this.isAttacking = false;
    this.guardProgress = 0;
  }

  private buildWeaponForClass(heroId: string): void {
    // Clear existing weapon children
    while (this.weaponMeshGroup.children.length > 0) {
      const child = this.weaponMeshGroup.children[0];
      this.weaponMeshGroup.remove(child);
      if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
    }

    const isMage = heroId.includes("mage") || heroId.includes("pyro") || heroId.includes("frost");
    const isRanger = heroId.includes("ranger");
    const isAssassin = heroId.includes("assassin");

    // Standard knightly arm & gauntlet
    const armGroup = this.createArmAndGauntlet();
    this.weaponMeshGroup.add(armGroup);

    if (isMage) {
      this.buildMageStaff();
    } else if (isRanger) {
      this.buildRangerBow();
    } else if (isAssassin) {
      this.buildAssassinDaggers();
    } else {
      this.buildWarriorBlade();
    }
  }

  private createArmAndGauntlet(): THREE.Group {
    const arm = new THREE.Group();

    // Forearm plate vambrace (dark steel with brass trim)
    const vambraceGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.28, 8);
    const vambraceMat = new THREE.MeshStandardMaterial({
      color: 0x222a35,
      metalness: 0.88,
      roughness: 0.28,
    });
    const vambrace = new THREE.Mesh(vambraceGeo, vambraceMat);
    vambrace.position.set(0.06, -0.16, 0.12);
    vambrace.rotation.set(0.4, 0.1, -0.2);
    vambrace.renderOrder = 999;
    arm.add(vambrace);

    // Gauntlet hand holding weapon
    const handGeo = new THREE.BoxGeometry(0.065, 0.07, 0.075);
    const handMat = new THREE.MeshStandardMaterial({
      color: 0x3d4856,
      metalness: 0.85,
      roughness: 0.35,
    });
    const hand = new THREE.Mesh(handGeo, handMat);
    hand.position.set(0.01, -0.05, -0.04);
    hand.renderOrder = 999;
    arm.add(hand);

    return arm;
  }

  private buildWarriorBlade(): void {
    // Steel broadsword / greatsword
    const bladeGeo = new THREE.BoxGeometry(0.048, 0.58, 0.012);
    this.bladeMaterial = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.18,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const blade = new THREE.Mesh(bladeGeo, this.bladeMaterial);
    blade.position.set(0, 0.26, -0.06);
    blade.renderOrder = 999;

    // Fuller (central groove)
    const fullerGeo = new THREE.BoxGeometry(0.012, 0.44, 0.014);
    const fullerMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.7,
      roughness: 0.4,
    });
    const fuller = new THREE.Mesh(fullerGeo, fullerMat);
    fuller.position.set(0, 0.24, -0.06);
    fuller.renderOrder = 999;

    // Crossguard (old brass gothic guard)
    const guardGeo = new THREE.BoxGeometry(0.18, 0.032, 0.04);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc4a372,
      metalness: 0.9,
      roughness: 0.3,
    });
    const guard = new THREE.Mesh(guardGeo, brassMat);
    guard.position.set(0, -0.015, -0.06);
    guard.renderOrder = 999;

    // Grip (wrapped dark leather)
    const gripGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8);
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x1f1917,
      roughness: 0.85,
    });
    const grip = new THREE.Mesh(gripGeo, gripMat);
    grip.position.set(0, -0.09, -0.06);
    grip.renderOrder = 999;

    // Pommel (ruby embedded brass orb)
    const pommelGeo = new THREE.DodecahedronGeometry(0.032);
    const pommel = new THREE.Mesh(pommelGeo, brassMat);
    pommel.position.set(0, -0.17, -0.06);
    pommel.renderOrder = 999;

    this.weaponMeshGroup.add(blade, fuller, guard, grip, pommel);
  }

  private buildMageStaff(): void {
    // Ancient gnarled runic catalyst staff
    const shaftGeo = new THREE.CylinderGeometry(0.022, 0.028, 0.72, 8);
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x2e231c,
      roughness: 0.75,
    });
    const shaft = new THREE.Mesh(shaftGeo, woodMat);
    shaft.position.set(0, 0.18, -0.06);
    shaft.renderOrder = 999;

    // Staff head / prong crown
    const crownGeo = new THREE.TorusGeometry(0.075, 0.018, 8, 16);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xc4a372,
      metalness: 0.9,
      roughness: 0.25,
    });
    const crown = new THREE.Mesh(crownGeo, goldMat);
    crown.position.set(0, 0.52, -0.06);
    crown.rotation.x = Math.PI / 2;
    crown.renderOrder = 999;

    // Glowing Arcane Core Orb
    const orbGeo = new THREE.SphereGeometry(0.046, 16, 16);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x60a5fa,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.set(0, 0.52, -0.06);
    orb.renderOrder = 999;

    this.orbLight = new THREE.PointLight(0x60a5fa, 1.5, 3.5);
    this.orbLight.position.set(0, 0.52, -0.06);

    this.weaponMeshGroup.add(shaft, crown, orb, this.orbLight);
  }

  private buildRangerBow(): void {
    // Recurve hunting bow held diagonally
    const bowCurve = new THREE.TorusGeometry(0.32, 0.02, 8, 24, Math.PI * 0.7);
    const bowMat = new THREE.MeshStandardMaterial({
      color: 0x3b2a20,
      roughness: 0.6,
    });
    const bow = new THREE.Mesh(bowCurve, bowMat);
    bow.position.set(-0.06, 0.12, -0.08);
    bow.rotation.set(0.2, 0.4, -0.8);
    bow.renderOrder = 999;

    // Nocked arrow
    const arrowShaftGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.52, 6);
    const arrowShaftMat = new THREE.MeshStandardMaterial({ color: 0x854d0e });
    const arrow = new THREE.Mesh(arrowShaftGeo, arrowShaftMat);
    arrow.position.set(0.02, 0.14, -0.08);
    arrow.rotation.set(1.4, 0, 0);
    arrow.renderOrder = 999;

    // Arrowhead (steely tip)
    const tipGeo = new THREE.ConeGeometry(0.022, 0.06, 4);
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9 });
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.set(0.02, 0.14, -0.34);
    tip.rotation.x = -Math.PI / 2;
    tip.renderOrder = 999;

    this.weaponMeshGroup.add(bow, arrow, tip);
  }

  private buildAssassinDaggers(): void {
    // Twin serrated shadow daggers
    const daggerGeo = new THREE.BoxGeometry(0.034, 0.38, 0.008);
    this.bladeMaterial = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.95,
      roughness: 0.15,
      emissive: 0x10b981,
      emissiveIntensity: 0.3,
    });
    const daggerMain = new THREE.Mesh(daggerGeo, this.bladeMaterial);
    daggerMain.position.set(0.04, 0.12, -0.08);
    daggerMain.rotation.set(0.1, 0.1, -0.3);
    daggerMain.renderOrder = 999;

    this.weaponMeshGroup.add(daggerMain);
  }

  /**
   * Called on mouse move to apply inertial sway lagging.
   */
  applyMouseDelta(deltaX: number, deltaY: number): void {
    if (!this.visible) return;

    // Lag position target (horizontal and vertical lag)
    this.targetLagPos.x = THREE.MathUtils.clamp(-deltaX * 0.00065, -0.045, 0.045);
    this.targetLagPos.y = THREE.MathUtils.clamp(deltaY * 0.00055, -0.038, 0.038);

    // Lag rotation target (slight tilt in the direction of turn)
    this.targetLagRot.z = THREE.MathUtils.clamp(-deltaX * 0.00095, -0.06, 0.06);
    this.targetLagRot.y = THREE.MathUtils.clamp(deltaX * 0.0008, -0.05, 0.05);
    this.targetLagRot.x = THREE.MathUtils.clamp(-deltaY * 0.0007, -0.045, 0.045);
  }

  /**
   * Trigger primary slash or charged thrust animation.
   */
  triggerAttack(charged = false): void {
    this.isAttacking = true;
    this.attackStartTime = performance.now();
    this.isChargedAttack = charged;
    this.attackDuration = charged ? 0.38 : 0.24;

    // Pulse blade emissive flash
    if (this.bladeMaterial) {
      this.bladeMaterial.emissive.setHex(charged ? 0xf6b356 : 0xffffff);
      this.bladeMaterial.emissiveIntensity = charged ? 0.9 : 0.55;
    }
  }

  setGuarding(guarding: boolean): void {
    this.isGuarding = guarding;
  }

  /**
   * Per-frame update for all sway, walking, attack, and guard mechanics.
   */
  update(dtSec: number, tSec: number, isMoving: boolean, moveSpeed = 1.0): void {
    if (!this.visible) return;

    // 1. Idle breathing sway (subtle organic sine-wave motion)
    const breathX = Math.sin(tSec * 1.7) * 0.005;
    const breathY = Math.cos(tSec * 3.4) * 0.004;
    const breathRotZ = Math.sin(tSec * 1.7) * 0.012;

    // 2. Walking / Running bobbing
    const targetIntensity = isMoving ? Math.min(1.5, moveSpeed) : 0;
    this.walkIntensity += (targetIntensity - this.walkIntensity) * Math.min(1, dtSec * 10);

    if (this.walkIntensity > 0.01) {
      this.walkPhase += dtSec * 11 * this.walkIntensity;
    }
    const walkBobX = Math.sin(this.walkPhase) * 0.02 * this.walkIntensity;
    const walkBobY = Math.abs(Math.cos(this.walkPhase * 2)) * 0.016 * this.walkIntensity;
    const walkRotZ = Math.sin(this.walkPhase) * 0.028 * this.walkIntensity;

    // 3. Mouse inertia spring-damped return
    this.lagPos.lerp(this.targetLagPos, Math.min(1, dtSec * 18));
    this.targetLagPos.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dtSec * 12));

    this.lagRot.x += (this.targetLagRot.x - this.lagRot.x) * Math.min(1, dtSec * 18);
    this.lagRot.y += (this.targetLagRot.y - this.lagRot.y) * Math.min(1, dtSec * 18);
    this.lagRot.z += (this.targetLagRot.z - this.lagRot.z) * Math.min(1, dtSec * 18);
    this.targetLagRot.set(
      this.targetLagRot.x * (1 - Math.min(1, dtSec * 12)),
      this.targetLagRot.y * (1 - Math.min(1, dtSec * 12)),
      this.targetLagRot.z * (1 - Math.min(1, dtSec * 12))
    );

    // Combine into sway group
    this.swayGroup.position.set(
      this.restPos.x + breathX + walkBobX + this.lagPos.x,
      this.restPos.y + breathY - walkBobY + this.lagPos.y,
      this.restPos.z + this.lagPos.z
    );
    this.swayGroup.rotation.set(
      this.restRot.x + this.lagRot.x,
      this.restRot.y + this.lagRot.y,
      this.restRot.z + breathRotZ + walkRotZ + this.lagRot.z
    );

    // 4. Attack Animation (slash or thrust)
    let animPosX = 0;
    let animPosY = 0;
    let animPosZ = 0;
    let animRotX = 0;
    let animRotY = 0;
    let animRotZ = 0;

    if (this.isAttacking) {
      const elapsed = (performance.now() - this.attackStartTime) / 1000;
      const progress = Math.min(1, elapsed / this.attackDuration);

      if (progress < 0.22) {
        // Windup phase: pull back and raise
        const t = progress / 0.22;
        animPosX = t * -0.04;
        animPosY = t * 0.08;
        animPosZ = t * 0.06;
        animRotX = t * 0.35;
        animRotZ = t * -0.25;
      } else if (progress < 0.65) {
        // Active slash / thrust: rapid diagonal slash forward
        const t = (progress - 0.22) / 0.43;
        const thrust = Math.sin(t * Math.PI);
        animPosX = -0.04 + t * 0.14;
        animPosY = 0.08 - t * 0.22;
        animPosZ = 0.06 - thrust * 0.16; // Deep forward reach
        animRotX = 0.35 - t * 0.85;
        animRotZ = -0.25 + t * 0.8;
      } else {
        // Recovery phase: return smoothly to ready stance
        const t = (progress - 0.65) / 0.35;
        const ease = 1 - Math.pow(1 - t, 3);
        animPosX = (1 - ease) * 0.1;
        animPosY = (1 - ease) * -0.14;
        animPosZ = (1 - ease) * -0.04;
        animRotX = (1 - ease) * -0.5;
        animRotZ = (1 - ease) * 0.55;
      }

      if (progress >= 1) {
        this.isAttacking = false;
        if (this.bladeMaterial) {
          this.bladeMaterial.emissiveIntensity = 0;
        }
      }
    }

    // 5. Guard Stance (brings weapon up diagonally across chest)
    const targetGuard = this.isGuarding ? 1 : 0;
    this.guardProgress += (targetGuard - this.guardProgress) * Math.min(1, dtSec * 14);

    if (this.guardProgress > 0.001) {
      animPosX = THREE.MathUtils.lerp(animPosX, -0.16, this.guardProgress);
      animPosY = THREE.MathUtils.lerp(animPosY, 0.07, this.guardProgress);
      animPosZ = THREE.MathUtils.lerp(animPosZ, 0.04, this.guardProgress);
      animRotX = THREE.MathUtils.lerp(animRotX, 0.35, this.guardProgress);
      animRotY = THREE.MathUtils.lerp(animRotY, 0.85, this.guardProgress);
      animRotZ = THREE.MathUtils.lerp(animRotZ, -0.65, this.guardProgress);
    }

    // Apply animation transforms to animGroup
    this.animGroup.position.set(animPosX, animPosY, animPosZ);
    this.animGroup.rotation.set(animRotX, animRotY, animRotZ);

    // Subtle orb pulsation for mage staff
    if (this.orbLight) {
      this.orbLight.intensity = 1.4 + Math.sin(tSec * 4.2) * 0.4;
    }
  }

  destroy(): void {
    this.camera.remove(this.group);
  }
}
