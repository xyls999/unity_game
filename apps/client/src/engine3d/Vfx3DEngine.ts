import * as THREE from "three";
import { getVoxelGeometry, VOXEL_SHARED_MAT } from "./VoxelMeshBuilder";

import { SpellTheatre, ultimateProfile, type UltimateAim } from './SpellTheatre';
import { Crownfall } from './Crownfall';

interface RingFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  startScale: number;
  endScale: number;
  life: number;
  maxLife: number;
}

interface SlashFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  startRot: number;
  sweep: number;
  life: number;
  maxLife: number;
}

interface ParticleFx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  spin: number;
}

interface FallingWeaponFx {
  mesh: THREE.Mesh;
  targetY: number;
  vy: number;
  life: number;
  spinY: number;
}

interface ZoneFx {
  group: THREE.Group;
  ring: THREE.Mesh;
  inner: THREE.Mesh;
  emitterTimer: number;
  kind: string;
  x: number;
  z: number;
  radius: number;
  color: number;
  life: number;
}

interface FlashLightFx {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  maxIntensity: number;
}

interface FloatingNum {
  el: HTMLDivElement;
  wx: number;
  wy: number;
  wz: number;
  vy: number;
  life: number;
  maxLife: number;
}

const FRAME_DIR = "/assets/sprites/0x72_dungeontileset-ii/frames";
const SPARK_GEO = new THREE.OctahedronGeometry(.6);

export class Vfx3DEngine {
  readonly group = new THREE.Group();
  private scene: THREE.Scene;
  private textLayer: HTMLElement;
  private crownfalls: (Crownfall | SpellTheatre)[] = [];
  private rings: RingFx[] = [];
  private slashes: SlashFx[] = [];
  private particles: ParticleFx[] = [];
  private beams: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; maxLife: number }[] = [];
  private fallingWeapons: FallingWeaponFx[] = [];
  private zones: ZoneFx[] = [];
  private lights: FlashLightFx[] = [];
  private floats: FloatingNum[] = [];
  private ultFlashUntil = 0;

  trauma = 0;
  fovPunch = 0;

  constructor(scene: THREE.Scene, textLayer: HTMLElement) {
    this.scene = scene;
    this.textLayer = textLayer;
    this.scene.add(this.group);
    for(let i=0;i<3;i++){const light=new THREE.PointLight(0xffffff,0,350,1.4);this.group.add(light);this.lights.push({light,life:0,maxLife:1,maxIntensity:0});}
  }

  clear(): void {
    this.crownfalls.forEach(f=>f.dispose());this.crownfalls=[];
    for (const r of this.rings) { r.mesh.geometry.dispose(); r.mat.dispose(); this.group.remove(r.mesh); }
    for (const s of this.slashes) { s.mesh.geometry.dispose(); s.mat.dispose(); this.group.remove(s.mesh); }
    for (const p of this.particles) { p.mat.dispose(); this.group.remove(p.mesh); }
    for (const b of this.beams) { b.mesh.geometry.dispose(); b.mat.dispose(); this.group.remove(b.mesh); }
    for (const f of this.fallingWeapons) { this.group.remove(f.mesh); }
    for (const z of this.zones) { this.group.remove(z.group); }
    for (const l of this.lights){l.life=0;l.light.intensity=0;}
    for (const fl of this.floats) fl.el.remove();
    this.rings = [];
    this.slashes = [];
    this.particles = [];
    this.beams = [];
    this.fallingWeapons = [];
    this.zones = [];
    this.floats = [];
    this.trauma = 0;
    this.fovPunch = 0;
  }

  update(dt: number, camera: THREE.PerspectiveCamera, width: number, height: number): void {
    for(let i=this.crownfalls.length-1;i>=0;i--) if(!this.crownfalls[i].update(dt)){this.crownfalls[i].dispose();this.crownfalls.splice(i,1);}
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.fovPunch = Math.max(0, this.fovPunch - dt * 16);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.geometry.dispose();
        r.mat.dispose();
        this.group.remove(r.mesh);
        this.rings.splice(i, 1);
      } else {
        const t = 1 - r.life / r.maxLife;
        const sc = r.startScale + (r.endScale - r.startScale) * (1 - Math.pow(1 - t, 3));
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = Math.max(0, (1 - t) * 0.92);
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.geometry.dispose();
        s.mat.dispose();
        this.group.remove(s.mesh);
        this.slashes.splice(i, 1);
      } else {
        const t = 1 - s.life / s.maxLife;
        s.mesh.rotation.y = s.startRot + s.sweep * t;
        s.mat.opacity = Math.max(0, (1 - t) * 0.95);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mat.dispose();
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(2, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        if (p.mesh.position.y <= 2.1 && p.vy < 0) p.vy = -p.vy * 0.4;
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt;
        const frac = p.life / p.maxLife;
        p.mat.opacity = Math.min(1, frac * 1.4);
      }
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.geometry.dispose();
        b.mat.dispose();
        this.group.remove(b.mesh);
        this.beams.splice(i, 1);
      } else {
        const t = b.life / b.maxLife;
        b.mat.opacity = t * 0.85;
        b.mesh.scale.x = 0.7 + t * 0.4;
        b.mesh.scale.z = 0.7 + t * 0.4;
      }
    }

    for (let i = this.fallingWeapons.length - 1; i >= 0; i--) {
      const f = this.fallingWeapons[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.group.remove(f.mesh);
        this.fallingWeapons.splice(i, 1);
      } else if (f.mesh.position.y > f.targetY) {
        f.mesh.position.y = Math.max(f.targetY, f.mesh.position.y - f.vy * dt);
        if (f.mesh.position.y <= f.targetY + 0.5) {
          this.spawnRing(f.mesh.position.x, f.mesh.position.z, 46, 0xf6b356, 0.28);
        }
      } else {
        f.mesh.rotation.y += f.spinY * dt;
      }
    }

    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.group.remove(z.group);
        this.zones.splice(i, 1);
      } else {
        z.ring.rotation.z += dt * (z.kind.startsWith("ult") ? 2.4 : 1.1);
        z.inner.rotation.z -= dt * 1.6;
        z.emitterTimer -= dt;
        if (z.emitterTimer <= 0) {
          z.emitterTimer = z.kind.startsWith("ult") ? 0.06 : 0.14;
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * z.radius * 0.88;
          this.spawnSpark(
            z.x + Math.cos(ang) * dist,
            4,
            z.z + Math.sin(ang) * dist,
            (Math.random() - 0.5) * 35,
            95 + Math.random() * 80,
            (Math.random() - 0.5) * 35,
            0,
            z.color,
            z.kind.startsWith("ult") ? 6.5 : 4.5,
            0.55,
          );
        }
      }
    }

    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      l.life = Math.max(0,l.life-dt);
      l.light.intensity = l.maxIntensity * (l.life / l.maxLife);
    }

    // Project 3D damage/heal text onto viewport overlay
    const vec = new THREE.Vector3();
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const fl = this.floats[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        fl.el.remove();
        this.floats.splice(i, 1);
        continue;
      }
      fl.wy += fl.vy * dt;
      vec.set(fl.wx, fl.wy, fl.wz).project(camera);
      if (vec.z > 1) {
        fl.el.style.display = "none";
      } else {
        const sx = (vec.x * 0.5 + 0.5) * width;
        const sy = (-vec.y * 0.5 + 0.5) * height;
        fl.el.style.display = "block";
        fl.el.style.left = `${Math.round(sx)}px`;
        fl.el.style.top = `${Math.round(sy)}px`;
        fl.el.style.opacity = String(Math.min(1, (fl.life / fl.maxLife) * 1.4));
      }
    }
  }

  getUltFlashAlpha(): number {
    const left = this.ultFlashUntil - performance.now();
    return left > 0 ? Math.min(.13,(left / 480)*.13) : 0;
  }

  spawnFlashLight(x: number, y: number, z: number, color: number, intensity: number, distance: number, duration: number): void {
    const slot=this.lights.reduce((a,b)=>a.light.intensity<b.light.intensity?a:b);if(slot.light.intensity>intensity*5)return;
    slot.light.color.setHex(color);slot.light.distance=distance;slot.life=slot.maxLife=duration;slot.maxIntensity=Math.min(1100,intensity*5);slot.light.intensity=slot.maxIntensity;slot.light.position.set(x,y,z);
  }

  spawnRing(x: number, z: number, radius: number, color: number, duration = 0.32): void {
    const geo = new THREE.RingGeometry(.96, 1, 64);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 3.5, z);
    mesh.rotation.x = -Math.PI / 2;
    this.group.add(mesh);
    this.rings.push({ mesh, mat, startScale: 8, endScale: Math.max(16, radius), life: duration, maxLife: duration });
  }

  spawnSlashArc(x: number, z: number, dirX: number, dirZ: number, radius = 84, skillId = ""): void {
    const color = skillId.includes("blink") ? 0x9d7bd8 : skillId.includes("shield") ? 0x7fb6bf : 0xf6b356;
    const geo = new THREE.RingGeometry(radius * 0.94, radius * 1.02, 36, 1, -0.95, 1.9);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 18, z);
    mesh.rotation.x = -Math.PI / 2 + 0.22;
    const aim = Math.atan2(-dirZ, dirX);
    mesh.rotation.z = aim - 0.55;
    this.group.add(mesh);
    this.slashes.push({ mesh, mat, startRot: mesh.rotation.y - 0.35, sweep: 1.1, life: 0.28, maxLife: 0.28 });
    // The curved blade trail already conveys melee reach.
    this.spawnFlashLight(x + dirX * 26, 28, z + dirZ * 26, color, 5.5, 220, 0.18);
  }

  spawnMuzzleFlash(x: number, z: number, color = 0xf6b356): void {
    this.spawnSpark(x,20,z,0,80,0,130,color,6,.16);
    this.spawnFlashLight(x, 22, z, color, 4.2, 160, 0.14);
  }

  spawnTrailMote(x: number, y: number, z: number, color = 0x7fb6bf): void {
    this.spawnSpark(x, y, z, (Math.random() - 0.5) * 18, 18, (Math.random() - 0.5) * 18, 0, color, 4.2, 0.22);
  }

  spawnHitImpact(x: number, z: number, crit: boolean): void {
    const color = crit ? 0xf6b356 : 0xf3ecdd;
    // Ordinary hits shed sparks, not another floor telegraph.
    if (crit) {
      this.spawnRing(x, z, 82, 0xe8833a, 0.34);
      this.trauma = Math.min(1, this.trauma + 0.38);
      this.fovPunch = Math.min(5, this.fovPunch + 2.2);
      this.spawnFlashLight(x, 30, z, 0xf6b356, 7.0, 260, 0.22);
    }
    const count = crit ? 14 : 6;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (crit ? 180 : 110) + Math.random() * 110;
      this.spawnSpark(
        x,
        18,
        z,
        Math.cos(ang) * spd,
        90 + Math.random() * 120,
        Math.sin(ang) * spd,
        420,
        color,
        crit ? 5.5 : 3.5,
        0.38,
      );
    }
  }

  spawnChainLightning(points: { x: number; y: number }[]): void {
    if (points.length < 2) return;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const segs = 5;
      let prev = new THREE.Vector3(a.x, 26, a.y);
      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const jx = s === segs ? 0 : (Math.random() - 0.5) * 34;
        const jy = s === segs ? 26 : 18 + Math.random() * 26;
        const jz = s === segs ? 0 : (Math.random() - 0.5) * 34;
        const next = new THREE.Vector3(a.x + (b.x - a.x) * t + jx, jy, a.y + (b.y - a.y) * t + jz);
        this.spawnBeamSegment(prev, next, 3.2, 0x9bf4ff, 0.42);
        this.spawnBeamSegment(prev, next, 7.5, 0x45b8ff, 0.42);
        prev = next;
      }
    }
    for (const pt of points) {
      this.spawnRing(pt.x, pt.y, 44, 0x9bf4ff, 0.36);
      this.spawnFlashLight(pt.x, 34, pt.y, 0x7fd8ff, 6.5, 250, 0.3);
    }
  }

  spawnBurst(x: number, z: number, radius: number, skillId: string): void {
    const isFrost = skillId.includes("frost");
    const isElectric = skillId.includes("thunder") || skillId.includes("mage");
    const isEmerald = skillId.includes("ranger");
    const color = isFrost ? 0x7fb6bf : isElectric ? 0x9b82ff : isEmerald ? 0x6ea77e : 0xf6b356;

    this.spawnRing(x, z, radius, color, 0.42);
    this.spawnRing(x, z, radius * 0.65, 0xffffff, 0.28);
    this.spawnFlashLight(x, 42, z, color, 9.0, radius * 2.4, 0.35);
    this.trauma = Math.min(1, this.trauma + 0.48);

    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * 210;
      this.spawnSpark(
        x,
        14,
        z,
        Math.cos(ang) * spd,
        120 + Math.random() * 190,
        Math.sin(ang) * spd,
        460,
        i % 3 === 0 ? 0xffffff : color,
        4.5 + Math.random() * 3.5,
        0.55,
      );
    }
  }

  spawnUltCast(x:number,z:number,radius:number,skillId:string,aim:UltimateAim,follow:()=>THREE.Vector3|undefined):void {
    if (skillId==='skl_ult_warrior_sword_tempest') {
      this.ultFlashUntil=performance.now()+300;this.trauma=.65;this.fovPunch=3.5;
      const seal = new Crownfall(x,z,radius); seal.root.name='ultimate:crownfall'; this.group.add(seal.root); this.crownfalls.push(seal);
      this.spawnFlashLight(x, 85, z, 0xf6b356, 14, 520, 0.85);
      this.spawnFloatingText(x, 114, z, "碎冠 · 七曜镇狱", "#ffdc94", true);
      return; // Crownfall emits its own tapered embers instead of cube particles.
    }
    const profile=ultimateProfile(skillId);
    if(!profile)return;
    const theatre=new SpellTheatre(x,z,radius,skillId,aim,follow);this.group.add(theatre.root);this.crownfalls.push(theatre);
    const impulse=profile.kind==='verdict'||profile.kind==='stampede'?.52:profile.kind==='comet'?.37:.20;
    this.trauma=Math.max(this.trauma,impulse);
    this.spawnFlashLight(x,60,z,profile.hue,22,250,.6);
    this.spawnFloatingText(x,112,z,profile.title,`#${profile.hue.toString(16).padStart(6,'0')}`,true);
  }

  private async spawnSwordStorm(cx: number, cz: number, rad: number): Promise<void> {
    const geo = await getVoxelGeometry(`${FRAME_DIR}/weapon_red_gem_sword.png`, 0xffe4a8, 4);
    for (let i = 0; i < 10; i++) {
      const ang = (Math.PI * 2 * i) / 10;
      const r = i < 2 ? 32 : rad * (0.45 + (i % 2) * 0.42);
      const mesh = new THREE.Mesh(geo, VOXEL_SHARED_MAT);
      mesh.scale.set(2.8, 2.8, 2.8);
      mesh.position.set(cx + Math.cos(ang) * r, 240 + i * 24, cz + Math.sin(ang) * r);
      mesh.rotation.z = Math.PI; // point down!
      mesh.castShadow = true;
      this.group.add(mesh);
      this.fallingWeapons.push({ mesh, targetY: 22, vy: 760, life: 3.4, spinY: 2.5 });
    }
  }

  private async spawnArrowStorm(cx: number, cz: number, rad: number): Promise<void> {
    const geo = await getVoxelGeometry(`${FRAME_DIR}/weapon_arrow.png`, 0xa4ffd0, 3);
    for (let i = 0; i < 22; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * rad;
      const mesh = new THREE.Mesh(geo, VOXEL_SHARED_MAT);
      mesh.scale.set(2.3, 2.3, 2.3);
      mesh.position.set(cx + Math.cos(ang) * r, 210 + Math.random() * 140, cz + Math.sin(ang) * r);
      mesh.rotation.z = Math.PI * 0.92;
      this.group.add(mesh);
      this.fallingWeapons.push({ mesh, targetY: 10, vy: 820, life: 2.0, spinY: 0 });
    }
  }

  private spawnSkyPillar(x: number, z: number, radius: number, color: number, duration: number): void {
    const geo = new THREE.CylinderGeometry(radius * 0.75, radius, 420, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 210, z);
    this.group.add(mesh);
    this.beams.push({ mesh, mat, life: duration, maxLife: duration });
  }

  boneLance(x:number,z:number,dx:number,dz:number,len:number):void {
    // One draw call for the full ridge; warm roots, ivory tips.
    const geo=new THREE.ConeGeometry(1,1,5), pos=geo.getAttribute('position');
    const colors:number[]=[];for(let i=0;i<pos.count;i++) colors.push(...(pos.getY(i)>0?[1,.88,.66]:[.33,.12,.08]));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true});const mesh=new THREE.InstancedMesh(geo,mat,18);const o=new THREE.Object3D();
    for(let i=0;i<18;i++){const t=(i+.5)/18,w=Math.sin(i*2.3)*7,h=30+48*Math.sin(Math.PI*t);o.position.set(dx*len*t-dz*w,h*.42,dz*len*t+dx*w);o.rotation.set(dz*.45,i,-dx*.45);o.scale.set(7,h,8);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}
    mesh.position.set(x,0,z);this.group.add(mesh);mesh.addEventListener('removed',()=>mesh.dispose());this.beams.push({mesh,mat,life:.65,maxLife:.65});
  }

  spawnTimeRipple(x: number, z: number): void {
    this.spawnRing(x, z, 420, 0x7fb6bf, 0.75);
    this.spawnRing(x, z, 280, 0xffffff, 0.55);
    this.spawnFlashLight(x, 60, z, 0x7fb6bf, 10, 460, 0.65);
    this.spawnFloatingText(x, 56, z, "时间迟滞！", "#7fb6bf", true);
  }

  spawnCrateBreak(x: number, z: number, isChest: boolean): void {
    const col = isChest ? 0xf6b356 : 0xb58552;
    this.spawnRing(x, z, isChest ? 68 : 42, col, 0.34);
    if (isChest) this.spawnFlashLight(x, 30, z, 0xf6b356, 7, 240, 0.3);
    for (let i = 0; i < (isChest ? 18 : 10); i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      this.spawnSpark(x, 12, z, Math.cos(ang) * spd, 120 + Math.random() * 120, Math.sin(ang) * spd, 460, i % 3 === 0 ? 0xf6b356 : col, 5.2, 0.55);
    }
    this.spawnFloatingText(x, 36, z, isChest ? "宝箱开启!" : "补给掉落", isChest ? "#f6b356" : "#f3ecdd", isChest);
  }

  spawnTrapOrZone(x: number, z: number, radius: number, durationSec: number, skillId: string): void {
    let kind = "mine";
    let color = 0xe8833a;
    if (skillId.includes("totem")) { kind = "totem"; color = 0x6ea77e; }
    else if (skillId.includes("turret")) { kind = "turret"; color = 0x7fb6bf; }
    else if (skillId.includes("briar")) { kind = "briar"; color = 0x5c8e58; }
    else if (skillId.includes("flame")) { kind = "fire"; color = 0xf6b356; }
    else if (skillId.includes("ult_warrior")) { kind = "ult_warrior"; color = 0xf6b356; }
    else if (skillId.includes("ult_ranger")) { kind = "ult_ranger"; color = 0x6ea77e; }
    else if (skillId.includes("ult_mage")) { kind = "ult_mage"; color = 0xb68cf2; }

    const grp = new THREE.Group();
    grp.position.set(x, 2.5, z);

    const outerGeo = new THREE.RingGeometry(radius * 0.88, radius, 32);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(outerGeo, outerMat);
    ring.rotation.x = -Math.PI / 2;
    grp.add(ring);

    const innerGeo = new THREE.RingGeometry(radius * 0.35, radius * 0.45, 6);
    const innerMat = outerMat.clone();
    innerMat.opacity = 0.45;
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    grp.add(inner);

    if (kind === "turret") {
      void getVoxelGeometry(`${FRAME_DIR}/weapon_bow_2.png`, 0x7fb6bf, 4).then((geo) => {
        const turretMesh = new THREE.Mesh(geo, VOXEL_SHARED_MAT);
        turretMesh.scale.set(2.2, 2.2, 2.2);
        turretMesh.position.y = 14;
        turretMesh.castShadow = true;
        grp.add(turretMesh);
      });
    } else if (kind === "totem") {
      void getVoxelGeometry(`${FRAME_DIR}/flask_big_green.png`, 0x86e095, 4).then((geo) => {
        const totemMesh = new THREE.Mesh(geo, VOXEL_SHARED_MAT);
        totemMesh.scale.set(2.0, 2.0, 2.0);
        totemMesh.position.y = 12;
        grp.add(totemMesh);
      });
    } else if (kind === "mine") {
      void getVoxelGeometry(`${FRAME_DIR}/bomb_f0.png`, 0xe8833a, 4).then((geo) => {
        const mineMesh = new THREE.Mesh(geo, VOXEL_SHARED_MAT);
        mineMesh.scale.set(1.9, 1.9, 1.9);
        mineMesh.position.y = 8;
        grp.add(mineMesh);
      });
    }

    this.group.add(grp);
    this.zones.push({ group: grp, ring, inner, emitterTimer: 0, kind, x, z, radius, color, life: durationSec });
  }

  spawnFloatingText(wx: number, wy: number, wz: number, text: string, color: string, bold = false): void {
    if (this.floats.length > 26) {
      const oldest = this.floats.shift();
      oldest?.el.remove();
    }
    const el = document.createElement("div");
    el.textContent = text;
    el.style.cssText = `
      position:absolute;
      transform:translate(-50%,-50%);
      pointer-events:none;
      font-family:"EchoesSans",sans-serif;
      font-size:${bold ? "20px" : "14px"};
      font-weight:${bold ? "900" : "700"};
      color:${color};
      text-shadow:2px 2px 0 #090c11,-1px -1px 0 #090c11,1px -1px 0 #090c11,-1px 1px 0 #090c11;
      white-space:nowrap;
      z-index:12;
    `;
    this.textLayer.appendChild(el);
    this.floats.push({ el, wx: wx + (Math.random() - 0.5) * 20, wy, wz, vy: bold ? 52 : 34, life: bold ? 0.85 : 0.62, maxLife: bold ? 0.85 : 0.62 });
  }

  private spawnBeamSegment(a: THREE.Vector3, b: THREE.Vector3, thickness: number, color: number, duration: number): void {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.5) return;
    const geo = new THREE.CylinderGeometry(thickness * 0.5, thickness * 0.5, len, 6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this.group.add(mesh);
    this.beams.push({ mesh, mat, life: duration, maxLife: duration });
  }

  private spawnSpark(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    color: number,
    size: number,
    duration: number,
  ): void {
    if (this.particles.length > 220) return;
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(SPARK_GEO, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(size*.39,size*1.7,size*.39);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(vx,vy,vz).normalize());
    this.group.add(mesh);
    this.particles.push({ mesh, mat, vx, vy, vz, gravity, life: duration, maxLife: duration, spin: 5 });
  }
}
