import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { vaultGate } from './VaultGate';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { cathedralTime, filmFinish, scan, wetStone } from './Cathedral';
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { MAP_BOUNDS, WORLD_SIZE } from "@echoes/shared";
import { CatalogCache, spriteForEntity } from "../data/CatalogCache";
import { GameClient, type CombatEvent } from "../net/ColyseusClient";
import { pixelPortraitFor } from "../theme/pixelUi";
import { BIOME_VISUALS, HEX, PALETTE } from "../theme/tokens";
import { getVoxelGeometry, VOXEL_SHARED_MAT } from "./VoxelMeshBuilder";
import { Vfx3DEngine } from "./Vfx3DEngine";
import { FpvIsoCamera } from "./FpvIsoCamera";
import { WeaponViewmodel } from "./WeaponViewmodel";
import { FpvCrosshair } from "./FpvCrosshair";
import { DepthSortedBillboardSystem } from "./DepthSortedBillboard";

import { OssuarySplats } from './OssuarySplats';
import { actorRig, attachLoot, cemeteryProp, hasRig, type ActorRig } from './ActorRig';

const FRAME_DIR = "/assets/sprites/0x72_dungeontileset-ii/frames";

interface Entity3D {
  id: string;
  kind: string;
  typeId: string;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  rig?: ActorRig;
  loot?: THREE.Group;
  weaponMesh?: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  ringMesh?: THREE.Mesh;
  haloLight?: THREE.PointLight;
  mat: THREE.MeshStandardMaterial;
  idleGeo?: THREE.BufferGeometry;
  runGeo?: THREE.BufferGeometry;
  targetX: number;
  targetZ: number;
  lastX: number;
  lastZ: number;
  facingX: number;
  facingZ: number;
  lastImpact?:number;
  hitFlashUntil: number;
  hitstopUntil: number;
  swingUntil: number;
  baseScale: number;
  hudEl?: HTMLDivElement;
  hpBarEl?: HTMLDivElement;
  shBarEl?: HTMLDivElement;
}

interface Proj3D {
  mesh: THREE.Object3D;
  vx: number;
  vz: number;
  life: number;
  trailTimer: number;
  trailColor: number;
  spin: boolean;
}

interface Telegraph3D {
  mesh: THREE.Mesh;
  fillMesh?: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  skillId: string;
  shape: string;
}

export class Dungeon3DScene {
  private container: HTMLElement;
  private overlayLayer: HTMLElement;
  private ultFlashEl: HTMLDivElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private dirLight: THREE.DirectionalLight;
  private heroLight: THREE.PointLight;

  private sky?: THREE.Texture;
  private disposed=false;
  private floorMesh!: THREE.Mesh;
  private floorMat!: THREE.MeshStandardMaterial;
  private readonly floorSets=new Map<string,[THREE.Texture,THREE.Texture,THREE.Texture]>();
  private drawnObstacles?:typeof GameClient.obstacles;
  private readonly gaussianScenery: OssuarySplats;
  private arenaGroup = new THREE.Group();
  private pillarGroup = new THREE.Group();
  private dioramaGroup = new THREE.Group();
  private torchLights: { light: THREE.PointLight; flame: THREE.Mesh; baseY: number; phase: number }[] = [];

  private vfx: Vfx3DEngine;
  private fpvCamera: FpvIsoCamera;
  private weaponViewmodel: WeaponViewmodel;
  private crosshair: FpvCrosshair;
  private billboardSystem: DepthSortedBillboardSystem;
  private entities = new Map<string, Entity3D>();
  private projectiles: Proj3D[] = [];
  private telegraphs: Telegraph3D[] = [];

  private mode: "menu" | "combat" = "menu";
  private preview?: ActorRig;
  private previewTicket = 0;
  private menuHeroId = "hero_warrior";
  private dioramaHeroGroup = new THREE.Group();
  private currentBiomeId = "";
  private camFocus = new THREE.Vector3(1280, 0, 800);
  private width = 1280;
  private height = 720;

  constructor(container: HTMLElement) {
    this.container = container;
    this.width = container.clientWidth || 1280;
    this.height = container.clientHeight || 720;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e14);
    this.scene.fog = new THREE.FogExp2(0x0b0e14, 0.00052);

    this.camera = new THREE.PerspectiveCamera(44, this.width / this.height, 10, 4200);
    this.camera.position.set(1280, 470, 1180);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setSize(this.width, this.height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.prepend(this.renderer.domElement);

    // Sub-layers inside container for crisp 3D->2D floating combat numbers & Ult flash
    this.overlayLayer = document.createElement("div");
    this.overlayLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2;";
    container.appendChild(this.overlayLayer);

    this.ultFlashEl = document.createElement("div");
    this.ultFlashEl.style.cssText =
      "position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle,transparent 35%,rgba(246,179,86,0.55) 100%);opacity:0;z-index:3;";
    container.appendChild(this.ultFlashEl);

    // FPV & 2.5D Isometric Tilt Camera System, Viewmodel, Crosshair, and Billboard System
    this.fpvCamera = new FpvIsoCamera(this.camera, this.renderer.domElement);
    this.weaponViewmodel = new WeaponViewmodel(this.camera);
    this.crosshair = new FpvCrosshair(this.overlayLayer);
    this.billboardSystem = new DepthSortedBillboardSystem();

    // Post-processing bloom (safe fallback if driver limits EffectComposer)
    try {
      const comp = new EffectComposer(this.renderer);
      comp.addPass(new RenderPass(this.scene, this.camera));
      if(!new URLSearchParams(location.search).has('lite')){
        const ao=new GTAOPass(this.scene,this.camera,this.width,this.height);ao.blendIntensity=.62;ao.updateGtaoMaterial({radius:9,distanceExponent:1.15,thickness:4,samples:8});
        const resize=ao.setSize.bind(ao);ao.setSize=(w,h)=>resize(Math.max(1,Math.round(w*.5)),Math.max(1,Math.round(h*.5)));comp.addPass(ao);
      }
      const bloom = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.26, 0.25, 0.91);
      comp.addPass(bloom);
      comp.addPass(new OutputPass());
      if(!new URLSearchParams(location.search).has('lite'))comp.addPass(new SMAAPass());
      comp.addPass(filmFinish());
      this.composer = comp;
    } catch {
      this.composer = null;
    }

    new HDRLoader().load('/models/scans/kloppenheim_06_puresky.hdr', tex=>{
      if(this.disposed){tex.dispose();return;} tex.mapping=THREE.EquirectangularReflectionMapping;
      this.sky=tex;this.scene.environment=tex;this.scene.environmentIntensity=.25;
      this.scene.environmentRotation.y=1.68;
    });
    // Lighting
    const hemi = new THREE.HemisphereLight(0xa3cced, 0x3f251f, .64);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xc3d7ff, 1.75);
    this.dirLight.position.set(420, 720, 320);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    const sc = 520;
    this.dirLight.shadow.camera.left = -sc;
    this.dirLight.shadow.camera.right = sc;
    this.dirLight.shadow.camera.top = sc;
    this.dirLight.shadow.camera.bottom = -sc;
    this.dirLight.shadow.camera.near = 100;
    this.dirLight.shadow.camera.far = 2200;
    this.dirLight.shadow.bias = -0.001;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
    const rim = new THREE.DirectionalLight(0x92b9ff,.63);
    rim.position.set(-450,450,-740);
    this.scene.add(rim);
    this.dirLight.position.set(1460, 420, 1080);
    this.dirLight.target.position.set(1280, 30, 800);

    this.heroLight = new THREE.PointLight(0xffcf9f, 430, 165, 1.35);
    this.heroLight.position.set(1280, 95, 800);
    this.scene.add(this.heroLight);

    this.scene.add(this.arenaGroup);
    this.scene.add(this.pillarGroup);
    this.scene.add(this.dioramaGroup);

    this.gaussianScenery = new OssuarySplats(this.scene, this.renderer);
    this.vfx = new Vfx3DEngine(this.scene, this.overlayLayer);

    this.buildBaseFloorAndWalls();
    this.buildMenuDiorama();
  }

  resize(): void {
    const w = this.container.clientWidth || 1280;
    const h = this.container.clientHeight || 720;
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  private loadPixelTexture(url: string, repX = 1, repY = 1): THREE.Texture {
    const tex = new THREE.TextureLoader().load(url);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    return tex;
  }

  private buildBaseFloorAndWalls(): void {
    const pbr = (kind:string) => this.loadPixelTexture(`/models/necropolis/cobbles-${kind}.jpg`, 12, 8);
    const floorTex = pbr('Diffuse'), normal = pbr('nor_gl'), arm = pbr('arm');
    arm.colorSpace = THREE.NoColorSpace;
    normal.colorSpace = THREE.NoColorSpace;
    this.floorSets.set('cobbles',[floorTex,normal,arm]);
    for (const tex of [floorTex,normal,arm]) { tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 4; }
    this.floorMat = new THREE.MeshStandardMaterial({
      map: floorTex, normalMap: normal, normalScale: new THREE.Vector2(.65,.65),
      color: 0x6c7a88,
      aoMap: arm, aoMapIntensity: .72, roughnessMap: arm,
      roughness: 0.71,
      metalness: 0.08,
    });
    wetStone(this.floorMat);
    this.floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE.width + 400, WORLD_SIZE.height + 400), this.floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.set(WORLD_SIZE.width / 2, 0, WORLD_SIZE.height / 2);
    this.floorMesh.receiveShadow = true;
    this.arenaGroup.add(this.floorMesh);

    // Raised 3D Dungeon Stone Perimeter Walls with flickering Torches
    const wallTex = this.loadPixelTexture(`${FRAME_DIR}/wall_mid.png`, 52, 2);
    const wallSideTex = this.loadPixelTexture(`${FRAME_DIR}/wall_mid.png`, 34, 2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: 0x5c6672, roughness: 0.85 });
    const wallSideMat = new THREE.MeshStandardMaterial({ map: wallSideTex, color: 0x4d5662, roughness: 0.85 });

    const wallH = 88;
    const thick = 48;
    const north = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE.width + thick * 2, wallH, thick), wallMat);
    north.position.set(WORLD_SIZE.width / 2, wallH / 2, -thick / 2 + 12);
    north.castShadow = true;
    north.receiveShadow = true;

    const south = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE.width + thick * 2, wallH * 0.55, thick), wallMat);
    south.position.set(WORLD_SIZE.width / 2, wallH * 0.275, WORLD_SIZE.height + thick / 2 - 12);

    const west = new THREE.Mesh(new THREE.BoxGeometry(thick, wallH, WORLD_SIZE.height), wallSideMat);
    west.position.set(-thick / 2 + 12, wallH / 2, WORLD_SIZE.height / 2);
    west.castShadow = true;

    const east = new THREE.Mesh(new THREE.BoxGeometry(thick, wallH, WORLD_SIZE.height), wallSideMat);
    east.position.set(WORLD_SIZE.width + thick / 2 - 12, wallH / 2, WORLD_SIZE.height / 2);
    east.castShadow = true;

    this.arenaGroup.add(north, south, west, east);

    // Wall Torches along the north dungeon wall
    for (let x = 240; x <= WORLD_SIZE.width - 240; x += 360) {
      this.spawnTorch(x, 42, 20, this.arenaGroup);
    }
  }

  private spawnTorch(x: number, y: number, z: number, parent: THREE.Group): void {
    const sconce = new THREE.Mesh(
      new THREE.BoxGeometry(8, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.8 }),
    );
    sconce.position.set(x, y - 6, z);
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(10, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xf6b356 }),
    );
    flame.position.set(x, y + 6, z);
    const light = new THREE.PointLight(0xff9b42, 4.5, 420, 1.35);
    light.position.set(x, y + 18, z + 26);
    parent.add(sconce, flame);
    if(this.torchLights.length===0)parent.add(light);
    this.torchLights.push({ light, flame, baseY: y + 6, phase: x * 0.013 });
  }

  private buildMenuDiorama(): void {
    this.dioramaGroup.clear();
    const cx = 1280;
    const cz = 800;

    // Raised octagonal pixel altar platform
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(165, 185, 16, 8),
      new THREE.MeshStandardMaterial({ map:this.floorMat.map, normalMap:this.floorMat.normalMap, roughnessMap:this.floorMat.roughnessMap, color:0x667b86, roughness:.59, metalness:.09 }),
    );
    plinth.position.set(cx, 8, cz);
    plinth.receiveShadow = true;
    this.dioramaGroup.add(plinth);

    const runeRing = new THREE.Mesh(
      new THREE.RingGeometry(121, 124, 80),
      new THREE.MeshStandardMaterial({ color: 0xb59458, side: THREE.DoubleSide,metalness:.73,roughness:.39 }),
    );
    runeRing.rotation.x = -Math.PI / 2;
    runeRing.position.set(cx, 17, cz);
    this.dioramaGroup.add(runeRing);

    vaultGate(this.dioramaGroup,cx,cz-143,.76);

    scan(this.dioramaGroup,'stone_fire_pit',cx-90,cz+39,50,.4,12);
    scan(this.dioramaGroup,'stone_fire_pit',cx+92,cz+20,46,-.3,12);
    scan(this.dioramaGroup,'dead_tree_trunk_02',cx-177,cz-128,90,.8);
    // Four glowing shrine pillars around the menu showcase
    const colMat = this.floorMat;
    for (const [ox, oz] of [[-205, -155], [205, -155]]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(34, 108, 34), colMat);
      col.position.set(cx + ox, 54, cz + oz);
      col.castShadow = true;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(42, 12, 42),
        new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.8 }),
      );
      cap.position.set(cx + ox, 110, cz + oz);
      const brazier = new THREE.Mesh(
        new THREE.BoxGeometry(12, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xf6b356 }),
      );
      brazier.position.set(cx + ox, 122, cz + oz);
      this.dioramaGroup.add(col, cap, brazier);
    }

    this.dioramaHeroGroup.position.set(cx, 16, cz);
    this.dioramaGroup.add(this.dioramaHeroGroup);
    void this.refreshDioramaHero(this.menuHeroId);
  }

  async refreshDioramaHero(heroId: string): Promise<void> {
    this.menuHeroId = heroId;
    const ticket = ++this.previewTicket;
    if (hasRig(heroId)) {
      try {
        const rig = await actorRig(heroId, 108);
        if (ticket !== this.previewTicket) { rig.dispose(); return; }
        this.preview?.dispose(); this.dioramaHeroGroup.clear(); this.preview = rig;
        this.dioramaHeroGroup.add(rig.root); return;
      } catch (err) { console.warn('Character preview fallback', err); }
    }
    this.preview?.dispose(); this.preview = undefined; this.dioramaHeroGroup.clear();
    const meta = pixelPortraitFor(heroId);
    const bodyGeo = await getVoxelGeometry(meta.idleFrame, 0xffffff, 5);
    if (ticket !== this.previewTicket) return;
    const body = new THREE.Mesh(bodyGeo, VOXEL_SHARED_MAT);
    body.scale.set(4.5, 4.5, 4.5);
    body.castShadow = true;
    this.dioramaHeroGroup.add(body);

    if (meta.weaponFrame) {
      const wpnGeo = await getVoxelGeometry(meta.weaponFrame, 0xffffff, 3);
      if (ticket !== this.previewTicket) return;
      const wpn = new THREE.Mesh(wpnGeo, VOXEL_SHARED_MAT);
      wpn.scale.set(4.0, 4.0, 4.0);
      wpn.position.set(36, 22, 16);
      wpn.rotation.z = -0.35;
      wpn.castShadow = true;
      this.dioramaHeroGroup.add(wpn);
    }
  }

  groundPointForClick(event: MouseEvent): {x:number; y:number} | undefined {
    const canvas = this.renderer.domElement;
    const bounds = canvas.getBoundingClientRect();
    if(bounds.width <= 0 || bounds.height <= 0) return;

    if (this.fpvCamera.isFpv()) {
      const entityList = Array.from(this.entities.values()).map((e) => ({
        id: e.id,
        x: e.targetX,
        z: e.targetZ,
        radius: (e.shadowMesh.geometry as THREE.CircleGeometry)?.parameters?.radius ?? 20,
        kind: e.kind,
      }));

      const isLocked = document.pointerLockElement === canvas;
      const cursor = isLocked
        ? new THREE.Vector2(0, 0)
        : new THREE.Vector2(
            ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
            1 - ((event.clientY - bounds.top) / bounds.height) * 2
          );

      const aim = this.fpvCamera.projectAimPoint(cursor, entityList);

      // Trigger first-person viewmodel attack animation & crosshair recoil
      const isCharged = Boolean(
        (window as unknown as { __attackCharging?: boolean }).__attackCharging
      );
      this.weaponViewmodel.triggerAttack(isCharged);
      this.crosshair.triggerRecoil(isCharged ? 1.6 : 1.0);

      return { x: aim.x, y: aim.y };
    }

    // 2.5D Isometric Tilt View raycast to ground plane y=0
    const cursor = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(cursor, this.camera);
    const point = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3());
    if(point) return {x:Math.round(point.x),y:Math.round(point.z)};
  }

  toggleViewMode(): string {
    const next = this.fpvCamera.toggleMode();
    const isFpv = next === "fpv";
    this.crosshair.setVisible(isFpv);
    this.weaponViewmodel.setVisible(isFpv);

    // Sync camera yaw to hero facing direction upon entering FPV
    const room = GameClient.room;
    if (isFpv && room) {
      const hero = room.state.entities.get(`hero-${room.sessionId}`);
      if (hero) this.fpvCamera.setFacing(hero.facingX, hero.facingY);
    }
    return next;
  }

  getViewMode(): string {
    return this.fpvCamera.getMode();
  }

  getFpvMovementDir(inputX: number, inputZ: number): { x: number; z: number } {
    return this.fpvCamera.getMovementVector(inputX, inputZ);
  }

  myHeroPosition(): { x: number; y: number } | undefined {
    const room = GameClient.room;
    if (!room) return undefined;
    const hero = room.state.entities.get(`hero-${room.sessionId}`);
    return hero ? { x: hero.x, y: hero.y } : undefined;
  }

  setMode(mode: "menu" | "combat"): void {
    this.mode = mode;
    if(mode==='menu'){
      this.camera.position.set(1305,104,1000);
      this.camera.lookAt(1280,62,800);
      this.fpvCamera.setMode("isometric");
      this.crosshair.setVisible(false);
      this.weaponViewmodel.setVisible(false);
    }
    this.dioramaGroup.visible = mode === "menu";
    this.pillarGroup.visible = mode === "combat";
    if (mode === "menu") {
      this.clearCombatVisuals();
      this.gaussianScenery.show(true);
      this.applyBiomeTheme("biome_drowned_necropolis");
    } else {
      this.buildObstacles();
    }
  }

  applyBiomeTheme(biomeId: string): void {
    if (this.currentBiomeId === biomeId) return;
    this.currentBiomeId = biomeId;
    const vis = BIOME_VISUALS[biomeId] ?? BIOME_VISUALS.biome_drowned_necropolis;
    const surfaces:Record<string,string>={biome_camp_sanctuary:'monastery_stone_floor',biome_briar_wilds:'forest_floor',biome_bone_forge:'volcanic_rock_tiles',biome_echo_corridor:'monastery_stone_floor',biome_tidal_caverns:'seaworn_stone_tiles',biome_spire_ruins:'mixed_stone_tiles'};
    const key=surfaces[biomeId]??'cobbles';
    let set=this.floorSets.get(key);
    if(!set){
      const maps=['Diffuse','nor_gl','arm'].map(channel=>{
        const t=this.loadPixelTexture(`/models/terrain/${key}/${channel}.jpg`,12,8);
        t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;
        if(channel!=='Diffuse')t.colorSpace=THREE.NoColorSpace;
        return t;
      });
      set=[maps[0],maps[1],maps[2]];this.floorSets.set(key,set);
    }
    this.floorMat.map=set[0];this.floorMat.normalMap=set[1];this.floorMat.aoMap=this.floorMat.roughnessMap=set[2];this.floorMat.needsUpdate=true;
    this.floorMat.color.setHex(vis.floorTint).lerp(new THREE.Color(0xa7afb3), key==='cobbles'?.66:.78);
    const fogCol = vis.fogColor ?? 0x0b0e14;
    this.scene.background = new THREE.Color(fogCol);
    this.scene.fog = new THREE.FogExp2(fogCol, 0.00045);
  }

  buildObstacles(): void {
    this.pillarGroup.clear();
    this.drawnObstacles=GameClient.obstacles;
    const colTex = this.loadPixelTexture(`${FRAME_DIR}/column.png`, 1, 2);
    const mat = new THREE.MeshStandardMaterial({ map: colTex, color: 0x708090, roughness: 0.78 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x2e3744, roughness: 0.85 });

    if(this.currentBiomeId==='biome_drowned_necropolis') {
      cemeteryProp(this.pillarGroup,'arch_gate',146,46,680,Math.PI/2);
      cemeteryProp(this.pillarGroup,'post_lantern',26,48,604,Math.PI/2);
      cemeteryProp(this.pillarGroup,'post_lantern',26,48,756,Math.PI/2);
    }
    if(this.currentBiomeId==='biome_camp_sanctuary') {
      cemeteryProp(this.pillarGroup,'post_lantern',26,1050,700,0);
      cemeteryProp(this.pillarGroup,'post_lantern',26,1510,700,0);
      cemeteryProp(this.pillarGroup,'post_lantern',26,1280,620,0);
      cemeteryProp(this.pillarGroup,'post_lantern',26,1280,920,0);
    }
    const showcase=GameClient.obstacles.some(o=>o.kind==='scan:gothic_statue');
    if(showcase) vaultGate(this.pillarGroup,1244,650,.96);
    this.gaussianScenery.show(false,showcase);
    if(this.currentBiomeId==='biome_echo_corridor')scan(this.pillarGroup,'large_iron_gate',215,102,780,Math.PI*.5);
    const authored:Record<string,string>={'camp-fire':'stone_fire_pit',grave:'gothic_statue',crypt:'rock_moss_set_01','briar-tree':'dead_tree_trunk_02','briar-stump':'tree_stump_01','forge-stove':'barrel_stove','forge-pile':'moon_rock_03','echo-pier':'gothic_statue','tidal-reef':'coast_rocks_02','spire-shard':'moon_rock_03'};
    let propIndex = 0;
    for (const obs of GameClient.obstacles) {
      if (obs.kind === 'camp-forge') {
        scan(this.pillarGroup, 'barrel_stove', obs.x, obs.y, 80, 0);
        const fLight = new THREE.PointLight(0xf59e0b, 1000, 180, 1.6);
        fLight.position.set(obs.x, 32, obs.y);
        this.pillarGroup.add(fLight);
        continue;
      }
      if (obs.kind === 'camp-mentor') {
        scan(this.pillarGroup, 'gothic_statue', obs.x, obs.y, 65, 0);
        const mLight = new THREE.PointLight(0x38bdf8, 800, 160, 1.7);
        mLight.position.set(obs.x, 36, obs.y);
        this.pillarGroup.add(mLight);
        continue;
      }
      if (obs.kind === 'camp-merchant') {
        const stallGroup = new THREE.Group();
        stallGroup.position.set(obs.x, 0, obs.y);
        const rug = new THREE.Mesh(
          new THREE.BoxGeometry(obs.r * 1.8, 2, obs.r * 1.5),
          new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.9 })
        );
        rug.position.y = 1;
        const chest = new THREE.Mesh(
          new THREE.BoxGeometry(32, 22, 22),
          new THREE.MeshStandardMaterial({ color: 0x78350f, metalness: 0.3, roughness: 0.6 })
        );
        chest.position.set(0, 12, 0);
        chest.castShadow = true;
        const chestTrim = new THREE.Mesh(
          new THREE.BoxGeometry(34, 4, 24),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.3 })
        );
        chestTrim.position.set(0, 18, 0);
        const mLight = new THREE.PointLight(0xa855f7, 600, 140, 1.8);
        mLight.position.y = 28;
        stallGroup.add(rug, chest, chestTrim, mLight);
        this.pillarGroup.add(stallGroup);
        continue;
      }
      if (obs.kind === 'camp-portal') {
        const portalGroup = new THREE.Group();
        portalGroup.position.set(obs.x, 0, obs.y);
        const dais = new THREE.Mesh(
          new THREE.CylinderGeometry(obs.r, obs.r * 1.08, 12, 32),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
        );
        dais.position.y = 6;
        dais.receiveShadow = true;
        const outerRing = new THREE.Mesh(
          new THREE.RingGeometry(obs.r * 0.75, obs.r * 0.95, 32),
          new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
        );
        outerRing.rotation.x = -Math.PI / 2;
        outerRing.position.y = 12.5;
        const innerRing = new THREE.Mesh(
          new THREE.RingGeometry(obs.r * 0.35, obs.r * 0.65, 32),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
        );
        innerRing.rotation.x = -Math.PI / 2;
        innerRing.position.y = 12.8;
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2;
          const px = Math.cos(ang) * (obs.r + 12);
          const pz = Math.sin(ang) * (obs.r + 12);
          const pylon = new THREE.Mesh(
            new THREE.BoxGeometry(14, 48, 14),
            new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
          );
          pylon.position.set(px, 24, pz);
          pylon.castShadow = true;
          const gem = new THREE.Mesh(
            new THREE.OctahedronGeometry(6),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
          );
          gem.position.set(px, 54, pz);
          portalGroup.add(pylon, gem);
        }
        const pLight = new THREE.PointLight(0x38bdf8, 800, 180, 1.8);
        pLight.position.y = 35;
        portalGroup.add(dais, outerRing, innerRing, pLight);
        this.pillarGroup.add(portalGroup);
        continue;
      }
      const model=authored[obs.kind];
      if(model){scan(this.pillarGroup,model,obs.x,obs.y,Math.min(150,obs.r*1.8),Math.sin(obs.x+obs.y)*.68);continue;}
      if (this.currentBiomeId === 'biome_drowned_necropolis' || obs.kind.startsWith('scan:')) {
        const props = ['rock_moss_set_01','dead_tree_trunk_02','gothic_statue'];
        const prop = obs.kind.startsWith('scan:')?obs.kind.slice(5):props[propIndex++ % props.length];
        scan(this.pillarGroup, prop, obs.x,obs.y,Math.min(prop==='gothic_statue'?54:105,obs.r*1.9), Math.sin(obs.x)*.55);
        continue;
      }
      const w = obs.r * 1.45;
      const h = obs.r * 2.55;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w * 1.22, 14, w * 1.22), plinthMat);
      base.position.set(obs.x, 7, obs.y);
      base.receiveShadow = true;
      base.castShadow = true;

      const col = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
      col.position.set(obs.x, 14 + h * 0.5, obs.y);
      col.castShadow = true;
      col.receiveShadow = true;

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.18, 12, w * 1.18), plinthMat);
      cap.position.set(obs.x, 14 + h + 6, obs.y);
      cap.castShadow = true;

      const crystal = new THREE.Mesh(
        new THREE.BoxGeometry(10, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x7fb6bf }),
      );
      crystal.position.set(obs.x, 14 + h + 17, obs.y);

      this.pillarGroup.add(base, col, cap, crystal);
    }
  }

  private removeEntityVisual(e:Entity3D):void {
    this.billboardSystem.unregister(e.id);
    e.rig?.dispose();
    e.hudEl?.remove();
    if(e.bodyMesh.geometry!==e.idleGeo&&e.bodyMesh.geometry!==e.runGeo)e.bodyMesh.geometry.dispose();
    e.mat.dispose();
    e.shadowMesh.geometry.dispose();
    (e.shadowMesh.material as THREE.Material).dispose();
    if(e.ringMesh){e.ringMesh.geometry.dispose();(e.ringMesh.material as THREE.Material).dispose();}
    if(e.weaponMesh?.geometry.type==='BoxGeometry')e.weaponMesh.geometry.dispose();
    e.group.removeFromParent();
  }

  clearCombatVisuals(): void {
    this.billboardSystem.clear();
    for (const e of this.entities.values()) this.removeEntityVisual(e);
    this.entities.clear();
    for (const p of this.projectiles) this.arenaGroup.remove(p.mesh);
    this.projectiles = [];
    for (const t of this.telegraphs) {
      this.arenaGroup.remove(t.mesh);
      if (t.fillMesh) this.arenaGroup.remove(t.fillMesh);
      t.mat.dispose();
    }
    this.telegraphs = [];
    this.vfx.clear();
  }

  handleCombatEvent(evt: CombatEvent): void {
    const now = performance.now();
    const myHeroId = `hero-${GameClient.room?.sessionId}`;

    if (evt.kind === "attack" && evt.amount > 0) {
      const attacker = this.entities.get(evt.sourceId);
      const victim = this.entities.get(evt.targetId);
      if(victim && now-(victim.lastImpact??-1000)<(evt.crit?120:230)) return;
      if(victim)victim.lastImpact=now;
      if(evt.amount<=1&&!evt.skillId)return; // sustained floor damage does not retrigger a melee swing each tick
      if (attacker) {
        attacker.swingUntil = now + 220;
        if (evt.sourceId === myHeroId) {
          this.crosshair.triggerHit(Boolean(evt.crit));
          this.weaponViewmodel.triggerAttack(Boolean(evt.crit));
        }
        if (victim && attacker.kind === "hero") {
          const dx = victim.group.position.x - attacker.group.position.x;
          const dz = victim.group.position.z - attacker.group.position.z;
          const dist = Math.hypot(dx, dz) || 1;
          if (dist < 140) {
            this.vfx.spawnSlashArc(attacker.group.position.x, attacker.group.position.z, dx / dist, dz / dist, 74, evt.skillId);
          }
        }
      }
      if (victim) {
        victim.hitFlashUntil = now + 100;
        victim.hitstopUntil = now + (evt.crit ? 55 : 25);
        victim.mat.emissive.setHex(evt.crit ? 0xf6b356 : 0xffffff);
        victim.mat.emissiveIntensity = 0.85;
        if (attacker) {
          const dx = victim.group.position.x - attacker.group.position.x;
          const dz = victim.group.position.z - attacker.group.position.z;
          const d = Math.hypot(dx, dz) || 1;
          victim.group.position.x += (dx / d) * (evt.crit ? 11 : 4.5);
          victim.group.position.z += (dz / d) * (evt.crit ? 11 : 4.5);
        }
        this.vfx.spawnHitImpact(victim.group.position.x, victim.group.position.z, Boolean(evt.crit));
        this.vfx.spawnFloatingText(
          victim.group.position.x,
          44,
          victim.group.position.z,
          evt.crit ? `暴击 ${evt.amount}!` : `${evt.amount}`,
          evt.crit ? PALETTE.emberHighlight : PALETTE.ghostPale,
          Boolean(evt.crit),
        );
      }
      return;
    }

    if (evt.kind === "slash" && evt.x !== undefined && evt.y !== undefined) {
      const attacker = this.entities.get(evt.sourceId);
      if (attacker) attacker.swingUntil = now + 260;
      if (evt.sourceId === myHeroId) {
        this.weaponViewmodel.triggerAttack(false);
        this.crosshair.triggerRecoil(1.2);
      }
      this.vfx.spawnSlashArc(evt.x, evt.y, evt.dirX ?? 1, evt.dirY ?? 0, evt.length ?? 96, evt.skillId);
      if (evt.sourceId === myHeroId) this.vfx.trauma = Math.min(1, this.vfx.trauma + 0.25);
      return;
    }

    if (evt.kind === "projectile" && evt.x !== undefined && evt.y !== undefined) {
      const vx = evt.vx ?? 400;
      const vz = evt.vy ?? 0;
      const isBoomerang = evt.skillId.includes("boomerang");
      const isArrow = evt.skillId.includes("arrow") || evt.skillId.includes("shotgun") || evt.skillId.includes("ranger");
      let trailColor = 0xf6b356;
      if (evt.skillId.includes("frost")) trailColor = 0x7fb6bf;
      else if (evt.skillId.includes("thunder")) trailColor = 0x9bf4ff;
      else if (evt.skillId.includes("ult")) trailColor = 0x6ea77e;

      const holder = new THREE.Group();
      holder.position.set(evt.x, 18, evt.y);
      const coreColor = isBoomerang ? 0xe8833a : isArrow ? 0xb4ffcf : trailColor;
      const orb = new THREE.Mesh(
        new THREE.BoxGeometry(isArrow ? 14 : 10, 6, isArrow ? 6 : 10),
        new THREE.MeshBasicMaterial({ color: coreColor }),
      );
      holder.add(orb);
      holder.rotation.y = Math.atan2(-vz, vx);

      const frameUrl = isBoomerang
        ? `${FRAME_DIR}/weapon_throwing_axe.png`
        : isArrow
          ? `${FRAME_DIR}/weapon_arrow.png`
          : "";
      if (frameUrl) {
        void getVoxelGeometry(frameUrl, coreColor, 3).then((geo) => {
          orb.visible = false;
          const m = new THREE.Mesh(geo, VOXEL_SHARED_MAT);
          m.scale.set(2.0, 2.0, 2.0);
          m.rotation.x = Math.PI / 2;
          holder.add(m);
        });
      }

      this.arenaGroup.add(holder);
      this.vfx.spawnMuzzleFlash(evt.x, evt.y, trailColor);
      this.projectiles.push({
        mesh: holder,
        vx,
        vz,
        life: evt.lifeSec ?? 0.9,
        trailTimer: 0,
        trailColor,
        spin: isBoomerang,
      });
      return;
    }

    if (evt.kind === "chain_lightning" && evt.points && evt.points.length >= 2) {
      this.vfx.spawnChainLightning(evt.points);
      return;
    }

    if ((evt.kind === "trap_placed" || evt.kind === "zone_placed") && evt.x !== undefined && evt.y !== undefined) {
      this.vfx.spawnTrapOrZone(evt.x, evt.y, evt.radius ?? 60, evt.durationSec ?? evt.lifeSec ?? 6, evt.skillId);
      return;
    }

    if (evt.kind === "ult_cast" && evt.x !== undefined && evt.y !== undefined) {
      this.vfx.spawnUltCast(evt.x, evt.y, evt.radius ?? 260, evt.skillId, evt, () => this.entities.get(evt.sourceId)?.group.position);
      return;
    }

    if (evt.kind === "vfx_burst" && evt.x !== undefined && evt.y !== undefined) {
      if(evt.skillId==='vfx_bone_lance') this.vfx.boneLance(evt.x,evt.y,evt.dirX??1,evt.dirY??0,evt.length??400);
      else if(evt.skillId==='vfx_crown_parry') {
        this.vfx.spawnFloatingText(evt.x,84,evt.y,'破甲 · 反击！','#ffd48b',true);this.vfx.spawnHitImpact(evt.x,evt.y,true);
      } else if (!evt.skillId.includes('skl_ult_')) this.vfx.spawnBurst(evt.x, evt.y, evt.radius ?? 100, evt.skillId);
      return;
    }

    if (evt.kind === "vfx_global") {
      if (evt.skillId.includes("hourglass") || evt.skillId.includes("time")) {
        this.vfx.spawnTimeRipple(this.camFocus.x, this.camFocus.z);
      }
      return;
    }

    if (evt.kind === "heal" && evt.amount > 0) {
      const target = this.entities.get(evt.targetId);
      if (target) {
        this.vfx.spawnRing(target.group.position.x, target.group.position.z, 40, 0x6ea77e, 0.3);
        this.vfx.spawnFloatingText(target.group.position.x, 48, target.group.position.z, `+${evt.amount} HP`, PALETTE.mossLight, true);
      }
      return;
    }

    if (evt.kind === "crate_break" && evt.x !== undefined && evt.y !== undefined) {
      this.vfx.spawnCrateBreak(evt.x, evt.y, evt.skillId === "drop_chest");
      return;
    }

    if (evt.kind === "telegraph" && evt.x !== undefined && evt.y !== undefined) {
      const dur = Math.max(0.3, evt.durationSec ?? 0.9);
      const shape = evt.shape ?? "circle";
      if (shape === "line") {
        const len = evt.length ?? 460;
        const w = evt.width ?? 44;
        const mat = new THREE.MeshBasicMaterial({ color: 0xff4d42, transparent: true, opacity: 0.29, depthWrite:false, side: THREE.DoubleSide });
        mat.onBeforeCompile = shader => {
          shader.vertexShader = 'varying vec2 warningUv;\n' + shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nwarningUv=uv;');
          shader.fragmentShader = 'varying vec2 warningUv;\n' + shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            float dist=min(warningUv.y,1.-warningUv.y);
            float border=1.-smoothstep(.045,.096,dist);
            diffuseColor.a=mix(diffuseColor.a,.86,border);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.10,.045),border);`);
        };
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
        mesh.renderOrder = 15;
        mesh.rotation.x = -Math.PI / 2;
        mesh.rotation.z = -Math.atan2(evt.dirY ?? 0, evt.dirX ?? 1);
        const dirX = evt.dirX ?? 1;
        const dirY = evt.dirY ?? 0;
        mesh.position.set(evt.x + dirX * (len * 0.5), 3, evt.y + dirY * (len * 0.5));
        this.arenaGroup.add(mesh);
        this.telegraphs.push({ mesh, mat, x: evt.x, z: evt.y, radius: len * 0.5, life: dur, maxLife: dur, skillId: evt.skillId, shape: "line" });
      } else {
        const r = evt.radius ?? 120;
        const mat = new THREE.MeshBasicMaterial({ color: 0xe85a3a, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 32), mat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(evt.x, 3, evt.y);
        const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: 0xd9483b, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
        fill.rotation.x = -Math.PI / 2;
        fill.scale.set(0.05, 0.05, 1);
        fill.position.set(evt.x, 3.2, evt.y);
        this.arenaGroup.add(ring, fill);
        this.telegraphs.push({ mesh: ring, fillMesh: fill, mat, x: evt.x, z: evt.y, radius: r, life: dur, maxLife: dur, skillId: evt.skillId, shape: "circle" });
      }
      return;
    }

    if (evt.kind === "death") {
      const mob = this.entities.get(evt.sourceId);
      if (mob) this.vfx.spawnBurst(mob.group.position.x, mob.group.position.z, 54, "vfx_death");
    }
  }

  private createEntity3D(id: string, kind: string, typeId: string, x: number, z: number, radius: number): Entity3D {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.14 });
    const shadowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(Math.max(13, radius * 0.9), 18),
      new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.55 }),
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 1.2;
    group.add(shadowMesh);

    const fallbackMesh = new THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>(kind==='drop'?new THREE.OctahedronGeometry(7):new THREE.CapsuleGeometry(7.5,14,5,10), mat);
    fallbackMesh.position.y = 13;
    fallbackMesh.castShadow = true;
    group.add(fallbackMesh);

    const isBoss = CatalogCache.isBoss(typeId);
    const isCrate = typeId === "drop_crate" || typeId === "drop_chest";
    const meta = pixelPortraitFor(typeId);
    const spr = spriteForEntity(typeId);
    const scale = kind === "drop" ? (typeId === "drop_chest" ? 2.5 : isCrate ? 2.2 : 1.7) : spr.scale * 1.15;

    let idleUrl = meta.idleFrame;
    let runUrl = meta.runFrame;
    let tint = spr.tint;
    if (kind === "drop") {
      if (typeId === "drop_gold") { idleUrl = `${FRAME_DIR}/coin_anim_f0.png`; runUrl = `${FRAME_DIR}/coin_anim_f2.png`; tint = 0xffffff; }
      else if (typeId === "drop_exp") { idleUrl = `${FRAME_DIR}/flask_big_blue.png`; runUrl = idleUrl; tint = 0xffffff; }
      else if (typeId === "drop_ember") { idleUrl = `${FRAME_DIR}/flask_big_yellow.png`; runUrl = idleUrl; tint = 0xffffff; }
      else if (typeId === "drop_heal") { idleUrl = `${FRAME_DIR}/flask_big_red.png`; runUrl = idleUrl; tint = 0xffffff; }
      else if (typeId === "drop_crate") { idleUrl = `${FRAME_DIR}/crate.png`; runUrl = idleUrl; tint = 0xffffff; }
      else if (typeId === "drop_chest") { idleUrl = `${FRAME_DIR}/chest_full_open_anim_f0.png`; runUrl = idleUrl; tint = 0xffffff; }
    }

    const ent: Entity3D = {
      id,
      kind,
      typeId,
      group,
      bodyMesh: fallbackMesh,
      shadowMesh,
      mat,
      targetX: x,
      targetZ: z,
      lastX: x,
      lastZ: z,
      facingX: 1,
      facingZ: 0,
      hitFlashUntil: 0,
      hitstopUntil: 0,
      swingUntil: 0,
      baseScale: scale,
    };

    const loadFallback = async () => {
      const [iGeo,rGeo]=await Promise.all([getVoxelGeometry(idleUrl,tint,isCrate?8:5),getVoxelGeometry(runUrl,tint,isCrate?8:5)]);
      if (!group.parent) return;
      ent.idleGeo=iGeo;
      ent.runGeo=rGeo;
      fallbackMesh.geometry.dispose();
      fallbackMesh.geometry=iGeo;
      fallbackMesh.position.y=kind==='drop'&&!isCrate?8:0;
      fallbackMesh.scale.setScalar(scale);
    };
    const loot=kind==='drop'?attachLoot(typeId,group):undefined;
    if(loot)void loot.then(mesh=>{
      if(!group.parent){mesh.removeFromParent();return;}
      ent.loot=mesh;fallbackMesh.visible=false;
      this.billboardSystem.register(ent.id, mesh, "cylindrical", 40);
    }).catch(loadFallback);
    else if(hasRig(typeId))void actorRig(typeId,isBoss?98:kind==='hero'?63:46).then(rig=>{
      if(!group.parent){rig.dispose();return;}
      ent.rig=rig;group.add(rig.root);fallbackMesh.visible=false;
    }).catch(loadFallback);
    else {
      void loadFallback();
      this.billboardSystem.register(ent.id, fallbackMesh, "cylindrical", 10);
    }

    if (kind === "hero") {
      const isMe = id === `hero-${GameClient.room?.sessionId}`;
      const col = isMe ? HEX.emberHighlight : HEX.echoCyan;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(18, 23, 24),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.0;
      group.add(ring);
      ent.ringMesh = ring;

      if (meta.weaponFrame && !hasRig(typeId)) {
        const wpn: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(
          new THREE.BoxGeometry(6, 14, 4) as THREE.BufferGeometry,
          VOXEL_SHARED_MAT,
        );
        wpn.scale.set(scale * 0.9, scale * 0.9, scale * 0.9);
        wpn.position.set(16, 14, 6);
        wpn.castShadow = true;
        group.add(wpn);
        ent.weaponMesh = wpn;
        void getVoxelGeometry(meta.weaponFrame, 0xffffff, 3).then((wGeo) => {
          if(!group.parent)return;
          wpn.geometry.dispose();
          wpn.geometry = wGeo;
        });
      }
    } else if (isBoss || typeId === "drop_chest") {
      const col = isBoss ? 0xe85a3a : 0xf6b356;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(isBoss ? 36 : 18, isBoss ? 38 : 20, 40),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.0;
      group.add(ring);
      ent.ringMesh = ring;
      const pLight = new THREE.PointLight(col, isBoss ? 5.0 : 3.2, isBoss ? 260 : 140, 1.4);
      pLight.position.y = 32;
      group.add(pLight);
      ent.haloLight = pLight;
    }

    // Crisp Pixel Projected Overhead Bar (only heroes/enemies/bosses)
    if (kind !== "drop") {
      const barW = isBoss ? 86 : kind === "hero" ? 50 : 38;
      const hud = document.createElement("div");
      hud.style.cssText = `position:absolute;transform:translate(-50%,-100%);pointer-events:none;z-index:10;display:flex;flex-direction:column;align-items:center;gap:2px;`;
      if (kind === "hero" || isBoss) {
        const lbl = document.createElement("div");
        lbl.textContent = kind === "hero" ? CatalogCache.heroName(typeId) : CatalogCache.monsterName(typeId);
        lbl.style.cssText = `font-size:${isBoss ? 12 : 10}px;font-weight:800;color:${isBoss ? "#f6b356" : "#f3ecdd"};text-shadow:1px 1px 0 #090c11,-1px -1px 0 #090c11;white-space:nowrap;`;
        hud.appendChild(lbl);
      }
      const frame = document.createElement("div");
      frame.style.cssText = `position:relative;width:${barW}px;height:6px;background:#0c1016;border:1px solid #090c11;box-shadow:0 0 0 1px #4d5d6d;`;
      const fill = document.createElement("div");
      fill.style.cssText = `width:100%;height:100%;background:${kind === "hero" ? "#f3ecdd" : isBoss ? "#e8833a" : "#d9483b"};`;
      const sh = document.createElement("div");
      sh.style.cssText = `position:absolute;top:0;left:0;width:0%;height:100%;background:rgba(127,182,191,0.75);`;
      frame.append(fill, sh);
      hud.appendChild(frame);
      this.overlayLayer.appendChild(hud);
      ent.hudEl = hud;
      ent.hpBarEl = fill;
      ent.shBarEl = sh;
    }

    this.arenaGroup.add(group);
    return ent;
  }

  update(dtSec: number): void {
    const now = performance.now();
    const tSec = now * 0.001;
    cathedralTime(tSec);
    this.gaussianScenery.update(tSec);

    // Animate torches
    for (const torch of this.torchLights) {
      const f = Math.sin(tSec * 9.5 + torch.phase) * 0.4 + Math.cos(tSec * 14 + torch.phase) * 0.25;
      torch.light.intensity = 4.4 + f * 1.4;
      torch.flame.position.y = torch.baseY + f * 1.8;
      torch.flame.scale.y = 1 + f * 0.2;
    }

    if (this.mode === "menu") {
      this.preview?.update(dtSec);
      this.dioramaHeroGroup.rotation.y = Math.sin(tSec * 0.85) * 0.35;
      this.dioramaHeroGroup.position.y = 16 + Math.abs(Math.sin(tSec * 3.1)) * 4;
      const cx = 1280 + Math.sin(tSec * 0.18) * 36;
      const cz = 800 + 204 + Math.cos(tSec * 0.14) * 8;
      this.camera.position.lerp(new THREE.Vector3(cx, 105, cz), Math.min(1, dtSec * 3));
      this.camera.lookAt(1280, 62, 800);
      this.renderFrame();
      return;
    }

    // Combat Mode
    const room = GameClient.room;
    if (room) {
      if ((room.state.biome && room.state.biome !== this.currentBiomeId) || this.drawnObstacles!==GameClient.obstacles) {
        if(room.state.biome)this.applyBiomeTheme(room.state.biome);
        this.buildObstacles();
      }

      const myHeroId = `hero-${room.sessionId}`;
      const seen = new Set<string>();

      room.state.entities.forEach((entity, id) => {
        seen.add(id);
        let ent = this.entities.get(id);
        if (ent && ent.typeId !== entity.typeId) {
          this.removeEntityVisual(ent); ent = undefined;
        }
        if (!ent) {
          ent = this.createEntity3D(id, entity.kind, entity.typeId, entity.x, entity.y, entity.radius);
          this.entities.set(id, ent);
        }


        ent.targetX = entity.x;
        ent.targetZ = entity.y;
        if (now >= ent.hitstopUntil) {
          const lerp = entity.kind === "drop" ? 0.36 : 0.3;
          ent.group.position.x = THREE.MathUtils.lerp(ent.group.position.x, ent.targetX, lerp);
          ent.group.position.z = THREE.MathUtils.lerp(ent.group.position.z, ent.targetZ, lerp);
        }

        const moved = Math.hypot(ent.targetX - ent.lastX, ent.targetZ - ent.lastZ);
        const moving = entity.state === "move" || moved > 0.6;
        ent.lastX = ent.targetX;
        ent.lastZ = ent.targetZ;
        if (Math.hypot(entity.facingX, entity.facingY) > 0.08) {
          ent.facingX = entity.facingX;
          ent.facingZ = entity.facingY;
        }

        if (now > ent.hitFlashUntil) {
          ent.mat.emissive.setHex(0x000000);
          ent.mat.emissiveIntensity = 0;
        }

        if(ent.loot){if(!['drop_chest','drop_crate'].includes(ent.typeId)){ent.loot.rotation.y+=dtSec*1.8;ent.loot.position.y=3+Math.sin(tSec*3+ent.lastX)*2;}}
        else if (ent.rig) {
          if (ent.weaponMesh) ent.weaponMesh.visible = false;
          const yaw = Math.atan2(ent.facingX,ent.facingZ);
          const delta = yaw-ent.rig.root.rotation.y;
          ent.rig.root.rotation.y += Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-18*dtSec));
          ent.rig.update(now < ent.hitstopUntil ? 0 : dtSec, moving, now < ent.swingUntil, entity.state === 'dead', now < ent.hitFlashUntil);
        } else if (entity.state === "dead") {
          ent.bodyMesh.rotation.z = Math.PI * 0.45;
          ent.mat.transparent = true;
          ent.mat.opacity = 0.35;
          if (ent.weaponMesh) ent.weaponMesh.visible = false;
        } else {
          ent.bodyMesh.rotation.z = 0;
          ent.mat.transparent = false;
          ent.mat.opacity = 1;
          if (ent.weaponMesh) ent.weaponMesh.visible = true;

          if (ent.kind === "drop") {
            const isStatic = ent.typeId === "drop_crate" || ent.typeId === "drop_chest";
            if (!isStatic) {
              ent.bodyMesh.rotation.y += dtSec * 3.2;
              ent.bodyMesh.position.y = 8 + Math.sin(tSec * 4.5 + ent.targetX * 0.05) * 4;
            }
          } else {
            const stridePhase = tSec * (moving ? 14 : 4);
            const hop = moving ? Math.abs(Math.sin(stridePhase)) * 5.5 : 0;
            ent.bodyMesh.position.y = hop;
            ent.bodyMesh.rotation.z = moving ? Math.sin(stridePhase) * 0.08 : 0;
            const flipSign = ent.facingX < -0.05 ? -1 : 1;
            ent.bodyMesh.scale.set(ent.baseScale * flipSign, ent.baseScale, ent.baseScale);
            if (ent.runGeo && ent.idleGeo) {
              const wantGeo = moving && Math.floor(tSec * 8) % 2 === 1 ? ent.runGeo : ent.idleGeo;
              if (ent.bodyMesh.geometry !== wantGeo) ent.bodyMesh.geometry = wantGeo;
            }
          }
        }

        if (ent.weaponMesh) {
          const aim = Math.atan2(-ent.facingZ, ent.facingX);
          const swinging = now < ent.swingUntil;
          const swingOff = swinging ? Math.sin(((ent.swingUntil - now) / 260) * Math.PI) * 1.25 : 0;
          ent.weaponMesh.position.set(Math.cos(aim) * 20, 14, -Math.sin(aim) * 16);
          ent.weaponMesh.rotation.set(0, aim + swingOff, -0.35);
        }

        if (id === myHeroId) {
          this.camFocus.x = THREE.MathUtils.lerp(this.camFocus.x, ent.group.position.x, 0.14);
          this.camFocus.z = THREE.MathUtils.lerp(this.camFocus.z, ent.group.position.z, 0.14);
          this.heroLight.position.set(this.camFocus.x + 32, 83, this.camFocus.z + 44);

          // Hide hero's own 3D body in FPV so the camera is not blocked by own head
          ent.group.visible = !this.fpvCamera.isFpv();
          this.weaponViewmodel.setHeroClass(entity.typeId);

          if (this.fpvCamera.isFpv()) {
            const yaw = this.fpvCamera.getYaw();
            ent.facingX = Math.sin(yaw);
            ent.facingZ = -Math.cos(yaw);
          }
        }

        // Overhead 3D->2D HUD bar
        if (ent.hudEl && ent.hpBarEl && entity.maxHp > 0) {
          const p = new THREE.Vector3(ent.group.position.x, CatalogCache.isBoss(entity.typeId) ? 100 : ent.kind==='hero'?66:50, ent.group.position.z);
          p.project(this.camera);

          const camFwd = this.fpvCamera.getForwardVector();
          const toEnt = new THREE.Vector3(ent.group.position.x - this.camera.position.x, 0, ent.group.position.z - this.camera.position.z);
          const isBehind = this.fpvCamera.isFpv() && toEnt.dot(camFwd) <= 0;

          if (p.z > 1 || p.z < 0 || isBehind || entity.state === "dead" || (id === myHeroId && this.fpvCamera.isFpv())) {
            ent.hudEl.style.display = "none";
          } else {
            ent.hudEl.style.display = "flex";
            ent.hudEl.style.left = `${Math.round((p.x * 0.5 + 0.5) * this.width)}px`;
            ent.hudEl.style.top = `${Math.round((-p.y * 0.5 + 0.5) * this.height)}px`;
            const pct = Math.max(0, Math.min(100, (entity.hp / entity.maxHp) * 100));
            ent.hpBarEl.style.width = `${pct}%`;
            if (ent.shBarEl) {
              const shPct = Math.max(0, Math.min(100, (entity.shield / entity.maxHp) * 100));
              ent.shBarEl.style.width = `${shPct}%`;
            }
          }
        }
      });

      for (const [id, ent] of this.entities) {
        if (!seen.has(id)) {
          this.removeEntityVisual(ent);
          ent.hudEl?.remove();
          this.entities.delete(id);
        }
      }
    }

    // Update projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dtSec;
      p.mesh.position.x += p.vx * dtSec;
      p.mesh.position.z += p.vz * dtSec;
      if (p.spin) p.mesh.rotation.y += dtSec * 16;
      p.trailTimer -= dtSec;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.035;
        this.vfx.spawnTrailMote(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, p.trailColor);
      }
      if (p.life <= 0) {
        this.arenaGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.life -= dtSec;
      if (t.life <= 0) {
        this.arenaGroup.remove(t.mesh);
        if (t.fillMesh) this.arenaGroup.remove(t.fillMesh);
        t.mat.dispose();
        if (t.shape === "circle") this.vfx.spawnBurst(t.x, t.z, t.radius, t.skillId || "meteor");
        this.telegraphs.splice(i, 1);
      } else if (t.fillMesh) {
        const prog = Math.max(0.05, 1 - t.life / t.maxLife);
        t.fillMesh.scale.set(prog, prog, 1);
      }
    }

    this.vfx.update(dtSec, this.camera, this.width, this.height);

    // Apply mouse inertia delta to weapon viewmodel
    const mDelta = this.fpvCamera.consumeMouseDelta();
    this.weaponViewmodel.applyMouseDelta(mDelta.dx, mDelta.dy);

    const isGuarding = Boolean((window as unknown as { __guardHeld?: boolean }).__guardHeld);
    this.weaponViewmodel.setGuarding(isGuarding);

    const myHeroEnt = room ? room.state.entities.get(myHeroId) : undefined;
    const heroMoving = myHeroEnt ? (myHeroEnt.state === "move" || Math.hypot(myHeroEnt.facingX, myHeroEnt.facingY) > 0.1) : false;
    const heroSpeed = heroMoving ? 1.0 : 0.0;

    // FPV Target detection for crosshair reticle
    if (this.fpvCamera.isFpv()) {
      const entityList = Array.from(this.entities.values()).map(e => ({
        id: e.id,
        x: e.targetX,
        z: e.targetZ,
        radius: (e.shadowMesh.geometry as THREE.CircleGeometry)?.parameters?.radius ?? 20,
        kind: e.kind
      }));
      const aimTarget = this.fpvCamera.projectAimPoint(null, entityList, 320);
      const isBoss = Boolean(aimTarget.hitEntityId && CatalogCache.isBoss(aimTarget.hitEntityId));
      this.crosshair.setTargeting(Boolean(aimTarget.hitEntityId), isBoss);
    }

    // Camera update (handles isometric tilt or FPV, lerp, trauma shake, FOV punch)
    this.fpvCamera.update(
      dtSec,
      tSec,
      { x: this.camFocus.x, z: this.camFocus.z },
      heroMoving,
      heroSpeed,
      this.vfx.trauma,
      this.vfx.fovPunch
    );

    // Viewmodel & Crosshair & Billboard updates
    this.weaponViewmodel.update(dtSec, tSec, heroMoving, heroSpeed);
    this.crosshair.update(dtSec, heroMoving, false);
    this.billboardSystem.update(this.camera);

    this.dirLight.position.set(this.camFocus.x - 355, 460, this.camFocus.z - 225);
    this.dirLight.target.position.set(this.camFocus.x, 0, this.camFocus.z);

    this.ultFlashEl.style.opacity = String(this.vfx.getUltFlashAlpha());

    this.renderFrame();
  }

  private renderFrame(): void {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  destroy(): void {
    this.clearCombatVisuals();
    this.fpvCamera.destroy();
    this.weaponViewmodel.destroy();
    this.crosshair.destroy();
    this.disposed=true;this.gaussianScenery.dispose();this.sky?.dispose(); ++this.previewTicket; this.preview?.dispose(); this.renderer.dispose();
  }
}
