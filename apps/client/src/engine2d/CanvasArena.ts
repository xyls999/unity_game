import {firstActStage,WORLD_SIZE} from '@echoes/shared';
import {GameClient,type CombatEvent} from '../net/ColyseusClient';
import type {ArenaView} from './ArenaView';
import {
 drawAssassinStealthAura,
 drawAssassinDaggerXSlits,
 drawRangerBriarExplosiveTrap,
 drawRangerSniperBoltSonicBoom,
 drawMageChanneledContinuousBeam,
 drawMageMagicCircleAndRunes,
 drawMageArcaneFireSphere,
 drawMageApocalypticExplosion,
 drawWarriorCrescentSlashWave,
 drawWarriorSeismicHammerCrack,
 drawWarriorShieldBarrier,
 drawBulletTimeScreenDesaturation,
 drawStunnedQuestionMark,
 drawStaminaChargeUIPips,
 drawClassDodgeEffect,
 drawPerfectDodgeFeedback,
 drawLockOnExecutionReticle,
 type LockOnReticleOptions,
 drawSniperTrackingLaserSight,
 type SniperLaserSightOptions,
 drawCollapsingSpikePit,
 type SpikePitOptions,
 drawMagneticVortex,
 type MagneticVortexOptions,
 drawShockTrooperChargingTrail,
 type ShockTrooperTrailOptions,
 drawMonsterSprintDustTrail,
 drawMonsterRedEyeGlow,
 drawGuardBreakShatterFX,
 getStaminaCap,
 type HeroArchetype,
 type PhantomGhost
} from './CanvasArenaVFX';

const FRAMES='/assets/sprites/0x72_dungeontileset-ii/frames';
const ACT='/sprites/act-one';
const PVFX='/vfx/pixel';
const TAU=Math.PI*2;
const px=(s:number)=>Math.round(s);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const imageCache=new Map<string,HTMLImageElement>();
const tintCache=new Map<string,HTMLCanvasElement>();
const character:Record<string,string>={
 hero_warrior:'knight_m',adv_paladin:'knight_m',adv_berserker:'dwarf_m',
 hero_mage:'wizzard_m',adv_pyro_archon:'wizzard_m',adv_frost_weaver:'wizzard_f',
 hero_taoist:'doc',adv_jade_oracle:'doc',
 hero_assassin:'lizard_m',adv_nightblade:'lizard_m',
 hero_ranger:'elf_f',adv_windwalker:'elf_f',adv_starfall:'elf_f',
 hero_reaver:'dwarf_m',adv_ember_marshal:'dwarf_m',
 enemy_skeleton_swordsman:'skelet',enemy_priest_healer:'wizzard_m',enemy_putrid_archer:'skelet',enemy_bone_shieldguard:'skelet',
 enemy_burst_spore_bug:'pumpkin_dude',enemy_charger_brute:'orc_warrior',enemy_berserk_wolf:'wogol',enemy_frenzy_stalker:'wogol',enemy_frenzy_hound:'wogol',enemy_shadow_lurker:'tiny_zombie',
 enemy_molten_forgeling:'chort',enemy_summon_weaver:'orc_shaman',enemy_briar_maiden:'elf_f',enemy_sniping_wraith:'wizzard_f',
 enemy_cinder_imp:'imp',enemy_frost_zombie:'ice_zombie',enemy_void_crawler:'tiny_zombie',enemy_gargoyle:'chort',
 boss_dark_fairy:'angel',boss_echo_matriarch:'wizzard_f',boss_abyssal_colossus:'big_demon',boss_cinder_overlord:'big_demon',
 boss_bone_emperor:'bone-king',boss_king_of_bones:'bone-king',
};
const classWeapons:Record<string,string>={
 hero_warrior:'weapon_knight_sword',adv_paladin:'weapon_golden_sword',adv_berserker:'weapon_waraxe',
 hero_mage:'weapon_red_magic_staff',adv_pyro_archon:'weapon_red_magic_staff',adv_frost_weaver:'weapon_green_magic_staff',
 hero_taoist:'weapon_green_magic_staff',adv_jade_oracle:'weapon_lavish_sword',
 hero_assassin:'weapon_knife',adv_nightblade:'weapon_katana',
 hero_ranger:'weapon_bow',adv_windwalker:'weapon_bow_2',adv_starfall:'weapon_bow_2',
 hero_reaver:'weapon_double_axe',adv_ember_marshal:'weapon_cleaver',
};
const props:Record<string,string>={grave:'column_wall',crypt:'wall_hole_2','briar-tree':'wall_goo','briar-stump':'crate','forge-stove':'wall_fountain_basin_red_anim_f1','forge-pile':'column','echo-pier':'column','tidal-reef':'wall_fountain_mid_blue_anim_f2','spire-shard':'wall_fountain_top_2','scan:gothic_statue':'column','scan:stone_fire_pit':'wall_fountain_basin_red_anim_f1','scan:dead_tree_trunk_02':'wall_goo','scan:rock_moss_set_01':'wall_hole_1'};
const drops:Record<string,string>={drop_gold:'coin_anim_f1',drop_exp:'flask_big_blue',drop_heal:'flask_big_red',drop_crate:'crate',drop_chest:'chest_full_open_anim_f0',drop_ember:'flask_big_yellow'};
const palettes:Record<string,{ground:number[];wall:number[];ink:string;edge:string}>= {
 biome_drowned_necropolis:{ground:[76,84,93],wall:[58,69,83],ink:'#121821',edge:'#827565'},
 biome_tidal_caverns:{ground:[57,86,72],wall:[39,67,61],ink:'#162620',edge:'#6b8f78'},
 biome_briar_wilds:{ground:[69,77,49],wall:[45,61,40],ink:'#1d2217',edge:'#7e8960'},
 biome_bone_forge:{ground:[96,69,58],wall:[76,46,37],ink:'#281c1b',edge:'#b77844'},
 biome_spire_ruins:{ground:[71,64,82],wall:[59,47,73],ink:'#211b2a',edge:'#a28a75'},
 biome_camp_sanctuary:{ground:[72,68,64],wall:[54,50,46],ink:'#181412',edge:'#f59e0b'},
};
function picture(url:string){let i=imageCache.get(url);if(!i){i=new Image();i.src=url;imageCache.set(url,i);}return i;}
function ready(i:HTMLImageElement){return i.complete&&i.naturalWidth>0;}
function hash(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;}
function raster(frame:string,tone:number[]){
 const key=frame+tone.join(',');let cache=tintCache.get(key);if(cache)return cache;
 const source=picture(`${FRAMES}/${frame}.png`);if(!ready(source))return;
 cache=document.createElement('canvas');cache.width=source.naturalWidth;cache.height=source.naturalHeight;
 const ctx=cache.getContext('2d',{willReadFrequently:true})!;ctx.drawImage(source,0,0);const data=ctx.getImageData(0,0,cache.width,cache.height);
 for(let i=0;i<data.data.length;i+=4){const light=(data.data[i]+data.data[i+1]*2+data.data[i+2])*.25;for(let c=0;c<3;c++)data.data[i+c]=tone[c]*(.38+light*.011);}
 ctx.putImageData(data,0,0);tintCache.set(key,cache);return cache;
}
interface Motion {x:number;y:number;face:number;hit:number;swing:number}
interface Effect {evt:CombatEvent;age:number;life:number;area:string}

export class CanvasArena implements ArenaView {
 private readonly surface=document.createElement('canvas');
 private readonly ctx=this.surface.getContext('2d',{alpha:false})!;
 private width=1280;private height=720;private scale=1;private t=0;
 private mode:'menu'|'combat'='menu';private hero='hero_warrior';
 private left=0;private top=0;
 private shake=0;
 private bulletTimeAge=1;
 private bulletTimeLife=0.35;
 private staminaCharges=2;
 private staminaRechargeRatio=0.6;
 private staminaSurgeTimer=0;
 private guardBreakTimer=0;
 private readonly stunnedMonsters=new Map<string,number>();
 private readonly monsterWindups=new Map<string,number>();
 private readonly assassinGhosts:PhantomGhost[]=[];
 private readonly entities=new Map<string,Motion>();
 private effects:Effect[]=[];
 public viewMode: 'iso25d' | 'fpv' = 'iso25d';
 private fpvFacingAngle = 0;
 private mouseClientX = 640;
 private mouseClientY = 360;

 toggleViewMode(): 'iso25d' | 'fpv' {
  this.viewMode = this.viewMode === 'iso25d' ? 'fpv' : 'iso25d';
  if (this.viewMode === 'fpv') {
   const e = GameClient.room?.state.entities.get(`hero-${GameClient.room?.sessionId}`);
   if (e) this.fpvFacingAngle = Math.atan2(e.facingY || 0, e.facingX || 1);
  }
  return this.viewMode;
 }

 getViewMode(): 'iso25d' | 'fpv' {
  return this.viewMode;
 }

 getFpvMovementDir(inputX: number, inputZ: number): { x: number; z: number } {
  const forward = -inputZ;
  const strafe = inputX;
  const ang = this.fpvFacingAngle;
  const wx = forward * Math.cos(ang) - strafe * Math.sin(ang);
  const wz = forward * Math.sin(ang) + strafe * Math.cos(ang);
  return { x: wx, z: wz };
 }
 constructor(private readonly host:HTMLElement){
  this.surface.dataset.renderer='act-one-2d';
  host.prepend(this.surface);this.resize();
  window.addEventListener('mousemove', (e) => {
   if (this.viewMode === 'fpv') {
    const deltaX = typeof e.movementX === 'number' && e.movementX !== 0 ? e.movementX : (e.clientX - this.mouseClientX);
    this.fpvFacingAngle += deltaX * 0.0035;
    while (this.fpvFacingAngle < -Math.PI) this.fpvFacingAngle += TAU;
    while (this.fpvFacingAngle > Math.PI) this.fpvFacingAngle -= TAU;
   }
   this.mouseClientX = e.clientX;
   this.mouseClientY = e.clientY;
  }, { passive: true });
  for(let i=1;i<=8;i++)picture(`${FRAMES}/floor_${i}.png`);
  for(let i=0;i<4;i++)picture(`${ACT}/slash_wave_${i}.png`);
  for(let i=0;i<6;i++)picture(`${PVFX}/spark_${i}.png`);
  for(let i=0;i<5;i++)picture(`${PVFX}/electric_${i}.png`);
  for(let i=0;i<6;i++)picture(`${PVFX}/fire_${i}.png`);
  for(let i=0;i<6;i++)picture(`${PVFX}/splatter_${i}.png`);
  for(const s of ['slime','jelly','bone-king','bone-emperor','floor-mire','floor-briar','floor-forge','floor-crown'])picture(`${ACT}/${s}.png`);
 }
 resize(){this.width=this.host.clientWidth||1280;this.height=this.host.clientHeight||720;this.surface.width=this.width;this.surface.height=this.height;this.scale=Math.min(this.width/760,this.height/475);}
 async refreshDioramaHero(id:string){this.hero=id;}
 setMode(mode:'menu'|'combat'){this.mode=mode;this.clearCombatVisuals();}
 clearCombatVisuals(){this.effects=[];this.entities.clear();this.stunnedMonsters.clear();this.monsterWindups.clear();this.assassinGhosts.length=0;this.left=0;this.top=0;}
 groundPointForClick(e:MouseEvent){
  const b=this.surface.getBoundingClientRect();if(!b.width||!b.height)return;
  if (this.viewMode === 'fpv') {
   const me = this.myHeroPosition() ?? { x: 1280, y: 800 };
   const aimAng = this.fpvFacingAngle;
   return { x: Math.round(me.x + Math.cos(aimAng) * 220), y: Math.round(me.y + Math.sin(aimAng) * 220) };
  }
  return {x:Math.round(this.left+(e.clientX-b.left)*this.width/b.width/this.scale),y:Math.round(this.top+(e.clientY-b.top)*this.height/b.height/this.scale)};
 }
 myHeroPosition(): { x: number; y: number } | undefined {
  const room = GameClient.room;
  if (!room) return undefined;
  let me = room.state.entities.get(`hero-${room.sessionId}`);
  if (!me) {
    for (const [id, ent] of room.state.entities) {
      if (ent.kind === 'hero' && id.includes(room.sessionId)) { me = ent; break; }
    }
    if (!me) {
      const pList = [...room.state.players.keys()];
      const myIdx = pList.indexOf(room.sessionId);
      const heroList = [...room.state.entities.values()].filter(e => e.kind === 'hero');
      if (myIdx >= 0 && heroList[myIdx]) { me = heroList[myIdx]; }
    }
  }
  return me ? { x: me.x, y: me.y } : undefined;
 }
 handleCombatEvent(evt:CombatEvent){
  const s=this.entities.get(evt.sourceId),victim=this.entities.get(evt.targetId);
  if(evt.skillId==='monster_windup'||(evt.kind==='telegraph'&&(evt.sourceId?.startsWith('mob')||evt.sourceId?.startsWith('boss')))){
   this.monsterWindups.set(evt.sourceId, evt.durationSec??0.72);
  }
  if(evt.kind==='attack'&&evt.sourceId){
   this.monsterWindups.delete(evt.sourceId);
  }
  if(evt.kind==='attack'&&evt.amount>0&&victim){victim.hit=.20;if(s)s.swing=.25;}
  if(evt.kind==='slash'&&s)s.swing=.29;
  if(evt.skillId==='vfx_crown_parry')this.shake=16;
  if(evt.kind==='guard_break'){
   this.shake=18;
   this.guardBreakTimer=0.65;
  }
  if(evt.charged)this.shake=10;
  if(evt.skillId==='vfx_perfect_dodge'||(evt.skillId?.includes('dodge')&&evt.crit)){
   this.bulletTimeAge=0;this.bulletTimeLife=0.45;this.staminaSurgeTimer=0.55;this.shake=10;
   const arch: HeroArchetype = this.hero.includes('mage')?'mage':this.hero.includes('ranger')?'ranger':this.hero.includes('assassin')?'assassin':'warrior';
   this.staminaCharges=Math.min(getStaminaCap(arch), this.staminaCharges+1);
   if(evt.targetId)this.stunnedMonsters.set(evt.targetId, 0);
  }
  const pt=s??victim;
  if(evt.x==null&&pt)evt={...evt,x:pt.x,y:pt.y};
  if(evt.x==null||evt.y==null)return;
  const life = evt.durationSec ?? evt.lifeSec ?? (
    evt.kind==='telegraph' ? (evt.durationSec??.9) :
    evt.kind==='ult_cast' ? 2.7 :
    evt.kind==='projectile' ? (evt.lifeSec??.8) :
    evt.kind==='slash' ? .31 :
    evt.kind==='vfx_burst' ? .58 :
    evt.kind==='lock_on' ? 1.0 :
    evt.kind==='laser_sight' ? 1.2 :
    evt.kind==='hazard_spike' ? 1.4 :
    evt.kind==='vortex' ? 2.0 :
    evt.kind==='charge_trail' ? 0.8 :
    evt.kind==='guard_break' ? 0.65 :
    evt.kind==='attack'&&evt.amount>0 ? .36 : 0
  );
  if(life)this.effects.push({evt,age:0,life,area:GameClient.room?.state.biome??''});
  if(this.effects.length>160)this.effects.splice(0,this.effects.length-160);
 }
 private draw(url:string,x:number,y:number,w:number,h:number,flip=false){
  const im=picture(url);if(!ready(im))return;
  const c=this.ctx;if(flip){c.save();c.translate(px(x+w),0);c.scale(-1,1);x=0;}
  c.drawImage(im,px(x),px(y),px(w),px(h));if(flip)c.restore();
 }
 private terrain(biome:string,wave:number){
  const p=palettes[biome]??palettes.biome_drowned_necropolis;
  const c=this.ctx,wx=this.width/this.scale,wy=this.height/this.scale;
  const key=['','','mire','briar','forge','crown'][wave];
  const surface=key?picture(`${ACT}/floor-${key}.png`):null;
  if(surface&&ready(surface)){
   const tile=192;
   for(let y=Math.max(0,Math.floor(this.top/tile));y*tile<Math.min(this.top+wy,WORLD_SIZE.height);y++)
    for(let x=Math.max(0,Math.floor(this.left/tile));x*tile<Math.min(this.left+wx,WORLD_SIZE.width);x++){
     c.save();c.translate((x+(x%2))*tile,(y+(y%2))*tile);c.scale(x%2?-1:1,y%2?-1:1);
     c.drawImage(surface,0,0,tile,tile);c.restore();
    }
  }else{
  const tile=32;
  for(let y=Math.floor(this.top/tile);y*tile<this.top+wy+tile;y++)for(let x=Math.floor(this.left/tile);x*tile<this.left+wx+tile;x++){
   if(x<0||y<0||x*tile>=WORLD_SIZE.width||y*tile>=WORLD_SIZE.height)continue;
   const n=hash(x*24193+y*76931+wave*4107);const stone=1+(n%8);
   const im=raster(`floor_${stone}`,p.ground);
   if(im)c.drawImage(im,x*tile,y*tile,tile,tile);
   else {c.fillStyle=`rgb(${p.ground.join(',')})`;c.fillRect(x*tile,y*tile,tile,tile);}
   if(n%29===0){c.fillStyle=p.ink;c.globalAlpha=.35;c.fillRect(x*tile+1,y*tile+12,29,2);c.globalAlpha=1;}
   if(n%73===0)this.draw(`${FRAMES}/${wave===2?'wall_goo_base':wave===4?'skull':'floor_8'}.png`,x*tile+10,y*tile+8,13,13);
  }
  }
  c.strokeStyle=p.edge;c.lineWidth=2;c.strokeRect(4,4,WORLD_SIZE.width-8,WORLD_SIZE.height-8);
 }
 private feature(biome:string,x:number,y:number){
  const c=this.ctx;const p=palettes[biome]??palettes.biome_drowned_necropolis;
  if(biome==='biome_camp_sanctuary'){
   // 1. Paved stone roads connecting campfire to all 4 town stations
   // Outer curb
   c.strokeStyle='#141c24';c.lineWidth=54;c.lineCap='round';
   c.beginPath();
   c.moveTo(1280,780);c.lineTo(820,620); // to Forge (W)
   c.moveTo(1280,780);c.lineTo(1280,480); // to Mentor (N)
   c.moveTo(1280,780);c.lineTo(1740,620); // to Merchant (E)
   c.moveTo(1280,780);c.lineTo(1280,1040); // to Portal (S)
   c.stroke();

   // Main cobblestone avenue
   c.strokeStyle='#24313f';c.lineWidth=42;c.lineCap='round';
   c.beginPath();
   c.moveTo(1280,780);c.lineTo(820,620);
   c.moveTo(1280,780);c.lineTo(1280,480);
   c.moveTo(1280,780);c.lineTo(1740,620);
   c.moveTo(1280,780);c.lineTo(1280,1040);
   c.stroke();

   // Center flagstone pavers
   c.strokeStyle='#334354';c.lineWidth=24;c.lineCap='round';
   c.beginPath();
   c.moveTo(1280,780);c.lineTo(820,620);
   c.moveTo(1280,780);c.lineTo(1280,480);
   c.moveTo(1280,780);c.lineTo(1740,620);
   c.moveTo(1280,780);c.lineTo(1280,1040);
   c.stroke();

   // 2. Station Stone Plazas & Radial Ambient Lighting
   // Central Hearthfire Plaza (1280, 780)
   c.fillStyle='#18222d';c.strokeStyle='#2e3c4a';c.lineWidth=3;
   c.beginPath();c.arc(1280,780,130,0,TAU);c.fill();c.stroke();
   const campGlow=c.createRadialGradient(1280,780,15,1280,780,240);
   campGlow.addColorStop(0,'rgba(245, 175, 75, 0.45)');
   campGlow.addColorStop(0.5,'rgba(230, 115, 40, 0.20)');
   campGlow.addColorStop(1,'rgba(0, 0, 0, 0)');
   c.fillStyle=campGlow;
   c.beginPath();c.arc(1280,780,240,0,TAU);c.fill();

   // West Forge Plaza (820, 620)
   c.fillStyle='#1b1311';c.strokeStyle='#78350f';c.lineWidth=2.5;
   c.beginPath();c.arc(820,620,90,0,TAU);c.fill();c.stroke();
   const forgeGlow=c.createRadialGradient(820,620,10,820,620,190);
   forgeGlow.addColorStop(0,'rgba(245, 158, 11, 0.35)');
   forgeGlow.addColorStop(0.55,'rgba(185, 28, 28, 0.12)');
   forgeGlow.addColorStop(1,'rgba(0, 0, 0, 0)');
   c.fillStyle=forgeGlow;
   c.beginPath();c.arc(820,620,190,0,TAU);c.fill();

   // North Mentor Plaza (1280, 480)
   c.fillStyle='#091823';c.strokeStyle='#0284c7';c.lineWidth=2.5;
   c.beginPath();c.arc(1280,480,90,0,TAU);c.fill();c.stroke();
   const mentorGlow=c.createRadialGradient(1280,480,10,1280,480,190);
   mentorGlow.addColorStop(0,'rgba(56, 189, 248, 0.32)');
   mentorGlow.addColorStop(0.55,'rgba(14, 116, 144, 0.12)');
   mentorGlow.addColorStop(1,'rgba(0, 0, 0, 0)');
   c.fillStyle=mentorGlow;
   c.beginPath();c.arc(1280,480,190,0,TAU);c.fill();

   // East Merchant Plaza (1740, 620)
   c.fillStyle='#160b22';c.strokeStyle='#7e22ce';c.lineWidth=2.5;
   c.beginPath();c.arc(1740,620,90,0,TAU);c.fill();c.stroke();
   const merchantGlow=c.createRadialGradient(1740,620,10,1740,620,190);
   merchantGlow.addColorStop(0,'rgba(168, 85, 247, 0.32)');
   merchantGlow.addColorStop(0.55,'rgba(126, 34, 206, 0.12)');
   merchantGlow.addColorStop(1,'rgba(0, 0, 0, 0)');
   c.fillStyle=merchantGlow;
   c.beginPath();c.arc(1740,620,190,0,TAU);c.fill();

   // South Portal Plaza (1280, 1040)
   c.fillStyle='#051a14';c.strokeStyle='#059669';c.lineWidth=3;
   c.beginPath();c.arc(1280,1040,100,0,TAU);c.fill();c.stroke();
   const portalGlow=c.createRadialGradient(1280,1040,10,1280,1040,210);
   portalGlow.addColorStop(0,'rgba(16, 185, 129, 0.35)');
   portalGlow.addColorStop(0.55,'rgba(14, 165, 233, 0.15)');
   portalGlow.addColorStop(1,'rgba(0, 0, 0, 0)');
   c.fillStyle=portalGlow;
   c.beginPath();c.arc(1280,1040,210,0,TAU);c.fill();

   // 3. Ground Proximity Trigger Rings
   const myHeroPos=this.myHeroPosition();
   const campStations=[
    {id:'forge',x:820,y:620,color:'#f59e0b',label:'[E] 铁匠铺'},
    {id:'mentor',x:1280,y:480,color:'#38bdf8',label:'[E] 导师亭'},
    {id:'merchant',x:1740,y:620,color:'#a855f7',label:'[E] 行脚商'},
    {id:'portal',x:1280,y:1040,color:'#10b981',label:'[E] 传送阵'},
   ];
   for(const cs of campStations){
    const dist=myHeroPos?Math.hypot(myHeroPos.x-cs.x,myHeroPos.y-cs.y):999;
    const isNear=dist<160;
    c.save();
    c.strokeStyle=isNear?cs.color:cs.color+'44';
    c.lineWidth=isNear?2.5:1.5;
    if(isNear){
     c.setLineDash([8,6]);
     c.lineDashOffset=-this.t*24;
    }
    c.beginPath();c.arc(cs.x,cs.y,125,0,TAU);c.stroke();
    c.setLineDash([]);
    if(isNear){
     c.fillStyle=cs.color+'18';
     c.beginPath();c.arc(cs.x,cs.y,125,0,TAU);c.fill();
    }
    c.restore();
   }
   return;
  }
  if(biome==='biome_tidal_caverns'){
   for(const [ox,oy] of [[29,-61],[174,137],[376,-44]]){
    c.fillStyle='#263f38';c.strokeStyle='#58766b';c.lineWidth=2;c.beginPath();c.ellipse(x+ox,y+oy,50,29,0,0,TAU);c.fill();c.stroke();
    c.fillStyle='#446359';c.fillRect(x+ox-24,y+oy-6,31,2);
   }
  }else if(biome==='biome_bone_forge'){
   for(const oy of [-135,142]){c.fillStyle='#4b2a25';c.fillRect(x-230,y+oy,715,16);c.fillStyle='#a74c2f';c.fillRect(x-230,y+oy+5,715,2);}
  }else if(biome==='biome_briar_wilds'){
   for(let i=0;i<12;i++){
    const ox=(i%6)*96-172,oy=i<6?-114:146;
    const size=29+(i%3)*6;
    this.draw(`${ACT}/briar-tree.png`,x+ox-size*.5,y+oy-size,size,size*1.18,i%2===0);
   }
  }else if(biome==='biome_spire_ruins'){
   c.strokeStyle=p.edge;c.lineWidth=2;for(const r of [97,109]){c.beginPath();c.arc(x+220,y,r,0,TAU);c.stroke();}
   for(let i=0;i<8;i++){const a=i*TAU/8;this.draw(`${FRAMES}/skull.png`,x+211+105*Math.cos(a),y-8+105*Math.sin(a),17,16);}
  }
 }
 private actor(id:string,type:string,x:number,y:number,face:number,moving:boolean,lit:boolean,hpPct:number){
  const c=this.ctx;
  const isEmperor=type==='boss_bone_emperor';
  const isKing=type==='boss_king_of_bones';
  const boss=type.startsWith('boss_');
  const slime=type==='enemy_proliferate_slime';const jelly=type==='enemy_sting_jelly';
  const h=id==='menu'?96:isEmperor?135:isKing?116:boss?110:slime?29:jelly?36:type==='enemy_charger_brute'?60:(type.startsWith('hero')||type.startsWith('adv_'))?49:43;
  const w=isEmperor?108:isKing?92:boss?90:slime?50:jelly?46:h*.72;
  const b=slime?Math.sin(this.t*10)*3:jelly?4+Math.sin(this.t*6)*4:moving?Math.sin(this.t*19)*2:0;

  // Soft natural ambient ground drop shadow
  c.fillStyle='#070b10a8';c.beginPath();c.ellipse(x,y-1,w*.44,h*.10,0,0,TAU);c.fill();

  const phase=Math.floor(this.t*(moving?11:5)+(hash(id.length*13)%4))%4;
  const frame=`${character[type]??'skelet'}_${moving?'run':'idle'}_anim_f${phase}`;
  const custom=isEmperor?'bone-emperor':isKing?'bone-king':slime?'slime':jelly?'jelly':'';
  let url=custom?`${ACT}/${custom}.png`:`${FRAMES}/${frame}.png`;
  if(!custom&&type.startsWith('hero')&&!character[type])url=`${FRAMES}/knight_m_idle_anim_f0.png`;
  const entState = GameClient.room?.state.entities.get(id);
  const isStealthed = Boolean(entState && entState.visibleAlpha < 0.95);
  if (isStealthed) {
    c.save();
    c.globalAlpha = 0.38;
    c.strokeStyle = '#c084fc';
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(x, y - h * 0.5, w * 0.52, h * 0.52, 0, 0, TAU);
    c.stroke();
    for (let p = 0; p < 3; p++) {
      const px = x + Math.sin(this.t * 8 + p * 2) * (w * 0.4);
      const py = y - h * 0.5 - ((this.t * 30 + p * 12) % (h * 0.6));
      c.fillStyle = '#a855f7';
      c.fillRect(px, py, 2.5, 2.5);
    }
  }
  const hit=this.entities.get(id)?.hit??0;
  if(hit)c.filter='brightness(1.55)';
  this.draw(url,x-w*.5,y-h-b,w,h+b*.42,face<0);
  if (isStealthed) {
    c.restore();
    c.fillStyle = '#c084fc';
    c.font = 'bold 11px EchoesSans';
    c.textAlign = 'center';
    c.fillText('✦ 隐匿中 · 3.0× 伏击', x, y - h - 14);
  }
  if(type.startsWith('hero')||type.startsWith('adv_')){
   const scale=h/49;
   const mot=this.entities.get(id);
   const sw=mot?.swing??0;
   const isGuard=id===`hero-${GameClient.room?.sessionId}` && Boolean((window as unknown as { __guardHeld?: boolean }).__guardHeld);
   const weaponName = classWeapons[type] ?? 'weapon_knight_sword';
   if(sw>0){
    const progress=1-(sw/0.29);
    const ang=(face>0?1:-1)*(-0.8+progress*2.1);
    c.save();
    c.translate(x+face*8*scale, y-h*0.48);
    c.rotate(ang);
    this.draw(`${FRAMES}/${weaponName}.png`,-8*scale,-32*scale,20*scale,37*scale,face<0);
    c.restore();
   }else if(isGuard){
    this.draw(`${FRAMES}/${weaponName}.png`,x-face*10*scale,y-h*0.75,18*scale,32*scale,face<0);
    c.fillStyle='#4c5b6c';c.strokeStyle='#dfaa53';c.lineWidth=2;
    c.beginPath();c.roundRect(x+face*10*scale-7,y-h*0.62-12,14,24,3);c.fill();c.stroke();
    c.fillStyle='#8ca3b8';c.fillRect(x+face*10*scale-2,y-h*0.62-7,4,14);
   }else{
    this.draw(`${FRAMES}/${weaponName}.png`,x+(face*13-8)*scale,y-h,20*scale,37*scale,face<0);
   }
  }
  const windupLeft = this.monsterWindups.get(id) ?? 0;
  const isWindingUp = windupLeft > 0;

  if (type === 'enemy_bone_shieldguard') {
    c.fillStyle = '#2c3e50'; c.strokeStyle = '#bdc3c7'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(x + face * 12 - 8, y - 38, 16, 28, 3); c.fill(); c.stroke();
    c.fillStyle = '#7f8c8d'; c.fillRect(x + face * 12 - 3, y - 32, 6, 16);
    if (isWindingUp) {
      c.save();
      c.translate(x - face * 8, y - 36);
      c.rotate((face > 0 ? 1 : -1) * -1.25);
      this.draw(`${FRAMES}/weapon_big_hammer.png`, -8, -26, 20, 26, face < 0);
      c.restore();
    } else {
      this.draw(`${FRAMES}/weapon_big_hammer.png`, x - face * 8 - 8, y - 34, 18, 24, face < 0);
    }
  } else if (type === 'enemy_putrid_archer') {
    if (isWindingUp) {
      c.save();
      c.translate(x + face * 12, y - 34);
      c.rotate((face > 0 ? 1 : -1) * -0.5);
      this.draw(`${FRAMES}/weapon_bow.png`, -8, -26, 20, 28, face < 0);
      c.restore();
    } else {
      this.draw(`${FRAMES}/weapon_bow.png`, x + face * 10 - 8, y - 34, 18, 26, face < 0);
    }
  } else if (type === 'enemy_skeleton_swordsman') {
    if (isWindingUp) {
      c.save();
      c.translate(x + face * 10, y - 36);
      c.rotate((face > 0 ? 1 : -1) * -1.35);
      this.draw(`${FRAMES}/weapon_rusty_sword.png`, -8, -26, 18, 26, face < 0);
      c.restore();
    } else {
      this.draw(`${FRAMES}/weapon_rusty_sword.png`, x + face * 10 - 8, y - 32, 16, 24, face < 0);
    }
  } else if (type === 'enemy_elite_champion') {
    if (isWindingUp) {
      c.save();
      c.translate(x + face * 12, y - 40);
      c.rotate((face > 0 ? 1 : -1) * -1.3);
      this.draw(`${FRAMES}/weapon_cleaver.png`, -8, -28, 20, 30, face < 0);
      c.restore();
    } else {
      this.draw(`${FRAMES}/weapon_cleaver.png`, x + face * 12 - 8, y - 38, 18, 28, face < 0);
    }
    c.fillStyle = '#f1c40f'; c.strokeStyle = '#e67e22'; c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x - 8, y - h - 14); c.lineTo(x - 8, y - h - 6); c.lineTo(x + 8, y - h - 6);
    c.lineTo(x + 8, y - h - 14); c.lineTo(x + 4, y - h - 10); c.lineTo(x, y - h - 15);
    c.lineTo(x - 4, y - h - 10); c.closePath(); c.fill(); c.stroke();
  } else if (type === 'enemy_iron_juggernaut') {
    if (isWindingUp) {
      c.save();
      c.translate(x + face * 16, y - 50);
      c.rotate((face > 0 ? 1 : -1) * -1.4);
      this.draw(`${FRAMES}/weapon_big_hammer.png`, -14, -42, 32, 42, face < 0);
      c.restore();
    } else {
      this.draw(`${FRAMES}/weapon_big_hammer.png`, x + face * 16 - 12, y - 48, 28, 36, face < 0);
    }
  }

  // Monster sprint/dash visual effects (dust trail, red eye glow)
  const isMonster = type.startsWith('enemy_') || type.startsWith('boss_');
  const ent = GameClient.room?.state.entities.get(id);
  const mSpeed = moving ? (type === 'enemy_charger_brute' ? 260 : type.includes('wolf') || type.includes('hound') ? 230 : 170) : 0;
  const isSprint = isMonster && moving && (
    ent?.state === 'charge' || ent?.state === 'dash' || ent?.state === 'sprint' ||
    type === 'enemy_charger_brute' || type === 'enemy_berserk_wolf' || type === 'enemy_frenzy_stalker' ||
    type === 'enemy_frenzy_hound' || type === 'boss_abyssal_colossus' || isWindingUp
  );

  if (isMonster && isSprint && moving) {
    drawMonsterSprintDustTrail(c, x, y - 1, face, mSpeed, this.t, this.t, GameClient.room?.state.biome ?? 'biome_drowned_necropolis');
  }

  if (isMonster && (isSprint || isWindingUp)) {
    const eyeX = x + face * (w * 0.18);
    const eyeY = y - h * 0.72 - b;
    drawMonsterRedEyeGlow(c, eyeX, eyeY, face, moving ? mSpeed : 0, this.t, isWindingUp);
  }

  c.filter='none';
  const stunAge=this.stunnedMonsters.get(id);
  if(stunAge!=null&&stunAge<0.85){
   drawStunnedQuestionMark(c, x, y, h, stunAge, 0.85);
  }
  if(hpPct<.99||boss){c.fillStyle='#151a20';c.fillRect(x-w*.40,y-h-b-10,w*.80,4);c.fillStyle=boss?'#db7d59':'#af5953';c.fillRect(x-w*.40,y-h-b-10,w*.80*clamp(hpPct,0,1),3);}
 }
 private fx(s:Effect){
  const {evt:e,age,life}=s;const c=this.ctx,x=e.x!,y=e.y!,k=age/life;
  const radius=e.radius??68,dir=Math.atan2(e.dirY??0,e.dirX??1);
  c.save();c.translate(x,y);

  if (e.kind === 'dash_flash') {
    drawClassDodgeEffect(c, e.heroType ?? 'hero_warrior', e.dirX ?? 1, e.dirY ?? 0, e.length ?? 180, age, life);
    c.restore();
    return;
  }
  if (e.kind === 'perfect_dodge') {
    drawPerfectDodgeFeedback(c, 0, 0, age, life);
    c.restore();
    return;
  }
  if (e.kind === 'guard_break') {
    drawGuardBreakShatterFX(c, 0, 0, age, life);
    c.restore();
    return;
  }
  if (e.kind === 'lock_on' || e.skillId?.includes('lock_on') || e.skillId?.includes('execution_reticle')) {
    drawLockOnExecutionReticle(c, 0, 0, radius, age, life, {
      isLocked: age >= life * 0.82,
      criticalExecution: Boolean(e.crit),
    });
    c.restore();
    return;
  }
  if (e.kind === 'laser_sight' || e.skillId?.includes('laser_sight') || e.skillId?.includes('sniper_tracking')) {
    const tgt = e.targetId ? this.entities.get(e.targetId) : null;
    const tgtX = tgt ? (tgt.x - x) : (Math.cos(dir) * (e.length ?? 420));
    const tgtY = tgt ? (tgt.y - y) : (Math.sin(dir) * (e.length ?? 420));
    drawSniperTrackingLaserSight(c, 0, 0, tgtX, tgtY, age, life);
    c.restore();
    return;
  }
  if (e.kind === 'hazard_spike' || e.skillId?.includes('spike_pit') || e.skillId?.includes('sinkhole') || e.skillId?.includes('collapsing_floor')) {
    drawCollapsingSpikePit(c, 0, 0, radius, age, life);
    c.restore();
    return;
  }
  if (e.kind === 'vortex' || e.skillId?.includes('vortex') || e.skillId?.includes('graviton')) {
    drawMagneticVortex(c, 0, 0, radius, age, life, this.t);
    c.restore();
    return;
  }
  if (e.kind === 'charge_trail' || e.skillId === 'vfx_monster_charge' || e.skillId?.includes('charger_brute') || e.skillId?.includes('shock_trooper')) {
    const chLen = e.length ?? 280;
    drawShockTrooperChargingTrail(c, -Math.cos(dir) * chLen, -Math.sin(dir) * chLen, 0, 0, dir, chLen, age, life);
    c.restore();
    return;
  }
  if(e.kind==='telegraph'){
   c.restore();
   return; // ZERO RED CIRCLES ON GROUND! Clean, pure retro action!
  }else if(e.kind==='slash'){
   const len = (e.length ?? 70);
   const isMonster = e.sourceId?.startsWith('mob') || e.sourceId?.startsWith('boss');
   const isCharged = Boolean(e.charged);

   if (isMonster) {
     c.rotate(dir);
     c.globalAlpha = Math.max(0, 1 - k * 1.3);
     c.strokeStyle = '#c0392b';
     c.lineWidth = 4 * (1 - k);
     c.beginPath();
     c.arc(0, 0, len * (0.6 + 0.3 * k), -0.7, 0.7);
     c.stroke();
     c.fillStyle = '#e74c3c';
     for (let i = 0; i < 3; i++) {
       const a = -0.5 + i * 0.4;
       c.fillRect(Math.cos(a) * len * 0.8, Math.sin(a) * len * 0.8, 3, 3);
     }
   } else {
     const sid = e.skillId ?? '';
     const ht = e.heroType ?? '';
     if (sid.includes('assassin') || ht.includes('assassin') || ht.includes('nightblade')) {
       drawAssassinDaggerXSlits(c, 0, 0, dir, len, age, life);
     } else if (sid.includes('mage') || ht.includes('mage') || ht.includes('archmage')) {
       if (sid.includes('echo_blast')) {
         c.rotate(dir);
         c.globalAlpha = Math.max(0, 1 - k * 1.1);
         const fIdx = Math.min(5, Math.floor(k * 6));
         c.filter = 'hue-rotate(210deg) saturate(2.2)';
         this.draw(`${PVFX}/fire_${fIdx}.png`, 0, -len * 0.45, len, len * 0.9);
         c.filter = 'none';
       } else {
         drawMageArcaneFireSphere(c, len * 0.4 * (1 + k), 0, dir, 20 * (1 - k * 0.3), age, this.t);
       }
     } else if (ht.includes('paladin')) {
       const frameIdx = Math.min(3, Math.floor(k * 4));
       c.rotate(dir);
       c.globalAlpha = Math.max(0, 1 - k * 1.15);
       const mult = isCharged ? 1.75 : 1.0;
       const waveW = len * 1.45 * mult;
       const waveH = len * 0.98 * mult;
       c.filter = 'brightness(1.4) drop-shadow(0 0 4px #f5c368)';
       this.draw(`${ACT}/slash_wave_${frameIdx}.png`, 6, -waveH * 0.5, waveW, waveH);
       c.filter = 'none';
       c.fillStyle = '#fff1a8';
       for (let i = 0; i < (isCharged ? 8 : 4); i++) {
         const spDist = len * (0.6 + k * 0.45);
         const spA = -0.38 + i * (isCharged ? 0.12 : 0.25);
         c.fillRect(Math.cos(spA) * spDist, Math.sin(spA) * spDist, isCharged ? 4 : 3, isCharged ? 4 : 3);
       }
     } else if (ht.includes('berserker') || sid.includes('reaver')) {
       const frameIdx = Math.min(3, Math.floor(k * 4));
       c.rotate(dir);
       c.globalAlpha = Math.max(0, 1 - k * 1.15);
       const mult = isCharged ? 1.75 : 1.0;
       const waveW = len * 1.45 * mult;
       const waveH = len * 0.98 * mult;
       c.filter = 'hue-rotate(330deg) saturate(2.5)';
       this.draw(`${ACT}/slash_wave_${frameIdx}.png`, 6, -waveH * 0.5, waveW, waveH);
       c.filter = 'none';
       c.fillStyle = '#ef4444';
       for (let i = 0; i < (isCharged ? 8 : 4); i++) {
         const spDist = len * (0.6 + k * 0.45);
         const spA = -0.38 + i * (isCharged ? 0.12 : 0.25);
         c.fillRect(Math.cos(spA) * spDist, Math.sin(spA) * spDist, isCharged ? 4 : 3, isCharged ? 4 : 3);
       }
     } else {
       // Original Warrior: authentic crisp 4-frame retro crescent slash wave
       const frameIdx = Math.min(3, Math.floor(k * 4));
       c.rotate(dir);
       c.globalAlpha = Math.max(0, 1 - k * 1.15);
       const mult = isCharged ? 1.75 : 1.0;
       const waveW = len * 1.45 * mult;
       const waveH = len * 0.98 * mult;
       if (isCharged) c.filter = 'brightness(1.3) saturate(1.4)';
       this.draw(`${ACT}/slash_wave_${frameIdx}.png`, 6, -waveH * 0.5, waveW, waveH);
       c.filter = 'none';
       c.fillStyle = isCharged ? '#ffffff' : '#ffecb3';
       for (let i = 0; i < (isCharged ? 8 : 4); i++) {
         const spDist = len * (0.6 + k * 0.45);
         const spA = -0.38 + i * (isCharged ? 0.12 : 0.25);
         c.fillRect(Math.cos(spA) * spDist, Math.sin(spA) * spDist, isCharged ? 4 : 3, isCharged ? 4 : 3);
       }
     }
   }
  }else if(e.kind==='projectile'){
   const sid = e.skillId ?? '';
   if(sid.includes('sniper') || sid.includes('charged_shot') || sid.includes('gale') || sid.includes('supersonic')){
    // Piercing supersonic sniper bolt with concentric sonic boom rings and wind cavitation lines
    drawRangerSniperBoltSonicBoom(c, 0, 0, dir, e.length ?? 620, age, life);
   }else if(sid.includes('missile') || (e.extra as Record<string, unknown>)?.isMissile){
    // 1. 跟踪导弹: Curving rocket missile with exhaust flame, aerodynamic fuselage and directional fins
    c.translate((e.vx??0)*age,(e.vy??0)*age);
    c.rotate(Math.atan2(e.vy??0,e.vx??1));
    const isHeroMissile = e.sourceId?.startsWith('hero') || (e.extra as Record<string, unknown>)?.team === 'hero' || (e.extra as Record<string, unknown>)?.parried;
    // Fiery rocket exhaust flame
    const flameLen = 12 + 6 * Math.sin(age * 45);
    c.fillStyle = isHeroMissile ? '#60a5fa' : '#f97316';
    c.beginPath();
    c.moveTo(-12, -3);
    c.lineTo(-12 - flameLen, 0);
    c.lineTo(-12, 3);
    c.closePath();
    c.fill();
    // Inner white-hot flame core
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-12, -1.5);
    c.lineTo(-12 - flameLen * 0.5, 0);
    c.lineTo(-12, 1.5);
    c.closePath();
    c.fill();
    // Missile fuselage
    c.fillStyle = isHeroMissile ? '#93c5fd' : '#cbd5e1';
    c.fillRect(-12, -3, 16, 6);
    // Warhead nose cone
    c.fillStyle = isHeroMissile ? '#2563eb' : '#dc2626';
    c.beginPath();
    c.moveTo(4, -3);
    c.lineTo(11, 0);
    c.lineTo(4, 3);
    c.closePath();
    c.fill();
    // Delta stabilizer fins
    c.fillStyle = isHeroMissile ? '#1d4ed8' : '#991b1b';
    c.fillRect(-12, -6, 4, 3);
    c.fillRect(-12, 3, 4, 3);
   }else if(sid.includes('fire') || sid.includes('flame') || sid.includes('mage') || sid.includes('echo_blast') || sid.includes('comet') || sid.includes('bolt')){
    // Mage: Blazing arcane fire sphere with trailing embers
    const curX = (e.vx ?? Math.cos(dir) * 440) * age;
    const curY = (e.vy ?? Math.sin(dir) * 440) * age;
    drawMageArcaneFireSphere(c, curX, curY, dir, 18, age, this.t);
   }else{
    c.translate((e.vx??0)*age,(e.vy??0)*age);c.rotate(Math.atan2(e.vy??0,e.vx??1));
    c.fillStyle=e.skillId.includes('arrow')?'#d9c8a0':'#a3c6d0';c.fillRect(-18,-1,20,2);c.fillRect(-2,-3,6,6);
   }
  }else if(e.kind==='ult_cast'){
   const sid = e.skillId ?? '';
   if (sid.includes('paladin')) {
     // Paladin Bastion: Holy golden cross & rotating sacred shields
     c.globalAlpha = Math.max(0, 1 - k * 0.9);
     c.strokeStyle = '#f5c368'; c.lineWidth = 4 * (1 - k);
     c.beginPath(); c.arc(0, 0, radius * (0.3 + 0.7 * k), 0, TAU); c.stroke();
     c.strokeStyle = '#ffffff'; c.lineWidth = 6 * (1 - k);
     c.beginPath();
     c.moveTo(-radius * 0.7, 0); c.lineTo(radius * 0.7, 0);
     c.moveTo(0, -radius * 0.7); c.lineTo(0, radius * 0.7);
     c.stroke();
     const spIdx = Math.min(5, Math.floor(k * 6));
     this.draw(`${PVFX}/spark_${spIdx}.png`, -40, -40, 80, 80);
   } else if (sid.includes('berserker') || sid.includes('stampede')) {
     // Berserker Stampede: Crimson blood rupture & fire
     c.rotate(dir);
     c.globalAlpha = Math.max(0, 1 - k * 1.1);
     const fIdx = Math.min(5, Math.floor(k * 6));
     this.draw(`${PVFX}/fire_${fIdx}.png`, 0, -40, (e.length ?? 160), 80);
     c.strokeStyle = '#e74c3c'; c.lineWidth = 8 * (1 - k);
     c.beginPath(); c.moveTo(0, 0); c.lineTo(e.length ?? 160, 0); c.stroke();
   } else if (sid.includes('comet') || sid.includes('furnace') || sid.includes('pyre') || sid.includes('arcane') || sid.includes('nova')) {
     // Mage: Giant Apocalyptic Plasma Fireball Explosion!
     drawMageApocalypticExplosion(c, 0, 0, radius * 1.3, age, life, this.t);
   } else if (sid.includes('jade') || sid.includes('lunar') || sid.includes('guardian')) {
     // Jade / Lunar / Guardian: Celestial emerald sacred seal
     c.globalAlpha = Math.max(0, 1 - k * 0.85);
     c.strokeStyle = '#8be4a1'; c.lineWidth = 3;
     c.beginPath(); c.arc(0, 0, radius * (0.4 + 0.6 * k), 0, TAU); c.stroke();
     const elIdx = Math.min(4, Math.floor(k * 5));
     this.draw(`${PVFX}/electric_${elIdx}.png`, -40, -40, 80, 80);
   } else if (sid.includes('ranger') || sid.includes('star_barrage') || sid.includes('windwalker') || sid.includes('arrow')) {
     // Ranger: Celestial Starfall Arrow Volley (NO SWORDS!)
     c.globalAlpha = Math.max(0, 1 - k * 0.9);
     c.strokeStyle = '#10b981'; c.lineWidth = 3;
     c.beginPath(); c.arc(0, 0, radius * (0.3 + 0.7 * k), 0, TAU); c.stroke();
     for (let arrow = 0; arrow < 14; arrow++) {
       const delay = 0.035 * arrow;
       if (age < delay) continue;
       const a = arrow * TAU / 14 + age * 2.2;
       const d = radius * (0.25 + (arrow % 4) * 0.22);
       const ax = Math.cos(a) * d, ay = Math.sin(a) * d;
       const fall = 1 - clamp((age - delay) / 0.22, 0, 1);
       c.save();
       c.translate(ax, ay - fall * 180);
       c.rotate(Math.PI / 2);
       this.draw(`${FRAMES}/weapon_arrow.png`, -8, -16, 16, 32);
       c.restore();
       if (fall < 0.05) {
         c.fillStyle = '#6ee7b7';
         c.fillRect(ax - 2, ay - 2, 4, 4);
       }
     }
   } else if (sid.includes('night') || sid.includes('eclipse')) {
     // Nightblade Verdict: Triple dark violet execution slices
     drawAssassinDaggerXSlits(c, 0, 0, dir, radius * 1.5, age, life);
   } else {
     // Warrior Sword Tempest: 7 Falling Golden Greatswords
     for(let blade=0;blade<7;blade++){
      const delay=.105*blade;
      if(age<delay)continue;
      const a=blade*TAU/7,d=radius*.69,ax=Math.cos(a)*d,ay=Math.sin(a)*d;
      const fall=1-clamp((age-delay)/.31,0,1);
      c.globalAlpha=clamp((2.6-age)*1.7,0,1);
      c.strokeStyle='#b97347';c.lineWidth=3;c.beginPath();c.moveTo(0,0);c.lineTo(ax*.25+6,ay*.25-4);c.lineTo(ax*.45-9,ay*.45+5);c.lineTo(ax,ay);c.stroke();
      this.draw(`${FRAMES}/weapon_golden_sword.png`,ax-12,ay-59-fall*185,24,60);
      if(fall<.02&&age-delay<.68){c.fillStyle='#f5bf6c';for(let j=0;j<5;j++){const u=(age-delay-.31)*78;c.fillRect(px(ax+Math.cos(j*2.39)*u),px(ay+Math.sin(j*2.39)*u),3,3);}}
     }
   }
  }else{
   const sid = e.skillId ?? '';
   if(e.kind==='trap_placed'||sid.includes('briar_trap')||sid.includes('mine')){
    const isExp = sid.includes('mine');
    const isTrig = age >= (life - 0.5);
    drawRangerBriarExplosiveTrap(c, 0, 0, radius, isExp, isTrig, isTrig ? (age - (life - 0.5)) : age, isTrig ? 0.5 : life, this.t);
    c.restore();
    return;
   }
   if(sid.includes('laser')||sid.includes('beam')||sid.includes('corruption_torrent')){
    const blen = e.length ?? 340;
    drawMageChanneledContinuousBeam(c, 0, 0, Math.cos(dir)*blen, Math.sin(dir)*blen, this.t, 1 - k * 0.25);
    c.restore();
    return;
   }
   if(sid.includes('sigil')||sid.includes('arcane_nova')||sid.includes('magic_circle')){
    drawMageMagicCircleAndRunes(c, 0, 0, radius, this.t, age, life);
    c.restore();
    return;
   }
   if(sid.includes('earthshatter')||sid.includes('seismic')){
    // Heavy Hammer Ground Shockwave reserved for giant boss/golem
    drawWarriorSeismicHammerCrack(c, 0, 0, dir, e.length ?? 240, age, life);
    c.restore();
    return;
   }
   if(e.skillId==='vfx_shield_block'||sid.includes('bulwark')){
    drawWarriorShieldBarrier(c, 0, 0, dir, radius * 0.75, age, life, age < 0.22);
    c.restore();
    return;
   }
   if(e.skillId==='vfx_boss_dodge'){
    c.globalAlpha = Math.max(0, 1 - k * 1.3);
    c.fillStyle = '#c084fc';
    c.font = 'bold 15px "Impact", "Courier New", sans-serif';
    c.textAlign = 'center';
    c.fillText('DODGE!', 0, -32 - k * 20);
    c.restore();
    return;
   }
   if(sid.includes('ember_explosion')){
    // Subtle, compact retro pixel spark pop (radius 14px, never fills the screen!)
    const spIdx = Math.min(3, Math.floor(k * 4));
    this.draw(`${PVFX}/spark_${spIdx}.png`, -14, -14, 28, 28);
    c.restore();
    return;
   }
   if(e.kind==='vfx_burst'&&(sid.includes('collapse')||sid.includes('meteor'))){
    drawMageApocalypticExplosion(c, 0, 0, radius, age, life, this.t);
    c.restore();
    return;
   }
   const good=e.skillId==='vfx_crown_parry';
   const hazard=e.skillId==='vfx_bone_lance';
   if(e.skillId==='vfx_crown_parry'){
    c.strokeStyle='#ffe89c';c.lineWidth=3.5*(1-k);
    c.beginPath();c.arc(0,0,radius*(0.25+1.2*k),0,TAU);c.stroke();
    const spIdx=Math.min(5,Math.floor(k*6));
    this.draw(`${PVFX}/spark_${spIdx}.png`,-32,-32,64,64);
    c.globalAlpha=1-k;c.fillStyle='#ffeaa7';c.font='bold 16px Courier New,monospace';c.textAlign='center';
    c.fillText('PARRY!',0,-44-k*18);
   }else if(e.skillId==='vfx_shield_block'){
    c.strokeStyle='#91c7f2';c.lineWidth=2.5*(1-k);
    c.beginPath();c.arc(0,0,radius*0.5*(0.8+0.4*k),-1.1,1.1);c.stroke();
    const spIdx=Math.min(4,Math.floor(k*5));
    this.draw(`${PVFX}/electric_${spIdx}.png`,-24,-24,48,48);
   }else if(e.skillId?.includes('mire')||e.skillId?.includes('splat')){
    const spIdx=Math.min(5,Math.floor(k*6));
    this.draw(`${PVFX}/splatter_${spIdx}.png`,-36,-36,72,72);
   }else if(e.skillId?.includes('smash')||e.skillId?.includes('fire')||e.skillId?.includes('collapse')){
    const fIdx=Math.min(5,Math.floor(k*6));
    this.draw(`${PVFX}/fire_${fIdx}.png`,-40,-40,80,80);
   }else if(e.skillId==='vfx_monster_charge'||e.skillId?.includes('charger_brute')||e.skillId?.includes('shock_trooper')){
    const chLen = e.length ?? 280;
    drawShockTrooperChargingTrail(c, -Math.cos(dir) * chLen, -Math.sin(dir) * chLen, 0, 0, dir, chLen, age, life);
   }else if(hazard){
    c.rotate(dir);c.globalAlpha=1-k;c.fillStyle='#ddd0a7';
    for(let i=0;i<18;i++){const p=i*(e.length??400)/18;c.beginPath();c.moveTo(p-8,10);c.lineTo(p+6,-14-((i*17)%13));c.lineTo(p+13,8);c.fill();}
   }else{
    c.globalAlpha=1-k;c.fillStyle=good?'#ffe1a1':s.area==='biome_tidal_caverns'?'#9acd8b':s.area==='biome_bone_forge'?'#ff905a':'#d9b384';
    const special=e.kind==='vfx_burst'&&(e.skillId?.includes('mage_hex')||e.skillId?.includes('smash')||e.skillId?.includes('mire')||e.skillId?.includes('jelly'));
    if(special){
     c.strokeStyle=c.fillStyle;c.lineWidth=2;c.beginPath();c.arc(0,0,(e.radius??68)*(.35+.62*k),0,TAU);c.stroke();
     c.globalAlpha=(1-k)*.38;
     this.draw('/vfx/kenney/spark_01.webp',-radius*.46,-radius*.46,radius*.92,radius*.92);
     c.globalAlpha=1-k;
    }
    for(let i=0;i<(good||special?14:7);i++){const a=i*2.39;const d=6+k*(good||special?63:30);c.fillRect(px(Math.cos(a)*d),px(Math.sin(a)*d),good?4:3,good?4:3);}
    if(good){c.globalAlpha=1-k;c.fillStyle='#ffe1a1';c.textAlign='center';c.font='bold 15px EchoesSans';c.fillText('破甲',0,-64-k*16);}
   }
  }
  c.restore();
 }
 update(dt:number){
  this.t+=dt;const c=this.ctx;const room=GameClient.room;
  if(this.bulletTimeAge<this.bulletTimeLife)this.bulletTimeAge+=dt;
  this.staminaSurgeTimer=Math.max(0, this.staminaSurgeTimer-dt);
  if(this.guardBreakTimer > 0) this.guardBreakTimer = Math.max(0, this.guardBreakTimer - dt);

  if(room){
   const mePlayer = room.state.players.get(room.sessionId);
   if(mePlayer){
    this.staminaCharges = mePlayer.staminaCharges;
    this.staminaRechargeRatio = Math.max(0, Math.min(1, (mePlayer.staminaRechargeTimer ?? 0) / 10.0));
   }
  }
  for(const [mid, mage] of this.stunnedMonsters){
   if(mage+dt>=0.85)this.stunnedMonsters.delete(mid);
   else this.stunnedMonsters.set(mid, mage+dt);
  }
  for(const [mid, time] of this.monsterWindups){
   if(time-dt<=0)this.monsterWindups.delete(mid);
   else this.monsterWindups.set(mid, time-dt);
  }
  for(let i=this.assassinGhosts.length-1;i>=0;i--){
   this.assassinGhosts[i].age+=dt;
   if(this.assassinGhosts[i].age>=this.assassinGhosts[i].maxAge)this.assassinGhosts.splice(i,1);
  }
  let biome='biome_drowned_necropolis',wave=1;
  let localX=1280,localY=800;
  if(this.mode==='combat'&&room){
   wave=room.state.wave||1;biome=room.state.biome||biome;
   let me = room.state.entities.get(`hero-${room.sessionId}`);
   if (!me) {
     for (const [id, ent] of room.state.entities) {
       if (ent.kind === 'hero' && id.includes(room.sessionId)) { me = ent; break; }
     }
     if (!me) {
       const pList = [...room.state.players.keys()];
       const myIdx = pList.indexOf(room.sessionId);
       const heroList = [...room.state.entities.values()].filter(e => e.kind === 'hero');
       if (myIdx >= 0 && heroList[myIdx]) { me = heroList[myIdx]; }
     }
   }
   if(me){localX=me.x;localY=me.y;}
  }

  // Update entity interpolations, swing, hit and effects FIRST so FPV and 2.5D both stay updated!
  if (room) {
   const alive = new Set<string>();
   for (const [id, e] of room.state.entities) {
    alive.add(id);
    if (e.state === 'dead') continue;
    const a = this.entities.get(id) ?? { x: e.x, y: e.y, face: 1, hit: 0, swing: 0 };
    this.entities.set(id, a);
    a.x = mix(a.x, e.x, Math.min(1, dt * 17));
    a.y = mix(a.y, e.y, Math.min(1, dt * 17));
    if (Math.abs(e.facingX) > .07) a.face = e.facingX;
    a.hit = Math.max(0, a.hit - dt);
    a.swing = Math.max(0, a.swing - dt);
   }
   for (const id of this.entities.keys()) if (!alive.has(id)) this.entities.delete(id);
  }
  this.effects = this.effects.filter(f => (f.age += dt) < f.life);

  if (this.mode === 'combat' && this.viewMode === 'fpv' && room) {
   this.renderFirstPersonView(room, localX, localY, dt, biome, wave);
   return;
  }
  const w=this.width/this.scale,h=this.height/this.scale;
  const wantX=clamp(localX-w*.5,0,Math.max(0,WORLD_SIZE.width-w));
  const wantY=clamp(localY-h*.54,0,Math.max(0,WORLD_SIZE.height-h));
  if (this.left === 0 && this.top === 0) {
    this.left = wantX;
    this.top = wantY;
  } else {
    this.left = mix(this.left, wantX, Math.min(1, dt * 11));
    this.top = mix(this.top, wantY, Math.min(1, dt * 11));
  }
  c.fillStyle=(palettes[biome]??palettes.biome_drowned_necropolis).ink;c.fillRect(0,0,this.width,this.height);
  if(this.shake>0){
   this.shake=Math.max(0,this.shake-dt*28);
   c.translate((Math.random()-.5)*this.shake,(Math.random()-.5)*this.shake);
  }
  c.save();c.scale(this.scale,this.scale);c.translate(-px(this.left),-px(this.top));c.imageSmoothingEnabled=false;
  this.terrain(biome,wave);
  this.feature(biome,this.mode==='combat'?400:1180,this.mode==='combat'?760:800);
  if(this.mode==='menu'){
    const cx = 1280, cy = 800;
    c.save();
    c.translate(cx, cy);
    c.fillStyle = '#080d12cc';
    c.beginPath(); c.ellipse(0, 8, 120, 36, 0, 0, TAU); c.fill();
    c.fillStyle = '#18222e';
    c.strokeStyle = '#dfaa53';
    c.lineWidth = 3;
    c.beginPath(); c.ellipse(0, -6, 100, 28, 0, 0, TAU); c.fill(); c.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 3.5);
    c.strokeStyle = `rgba(245, 195, 104, ${0.35 + 0.35 * pulse})`;
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(0, -6, 80, 22, 0, 0, TAU); c.stroke();
    for (let p = 0; p < 8; p++) {
      const pAng = p * TAU / 8 + this.t * 0.4;
      const pDist = 70 + Math.sin(this.t * 2 + p) * 15;
      const px_m = Math.cos(pAng) * pDist;
      const py_m = Math.sin(pAng) * pDist * 0.28 - 25 - ((this.t * 22 + p * 15) % 45);
      c.fillStyle = '#f5c368';
      c.fillRect(px_m, py_m, 2.5, 2.5);
    }
    c.restore();
    this.actor('menu', this.hero, cx, cy - 6, 1, false, false, 1);
  }
  else if(room){
   const isHeroCharging = Boolean((window as unknown as { __attackCharging?: boolean }).__attackCharging);
   if (isHeroCharging && localX && localY) {
    c.strokeStyle = '#f5c368';
    c.lineWidth = 2;
    const rPulse = 28 + Math.sin(this.t * 12) * 6;
    c.beginPath(); c.ellipse(localX, localY - 2, rPulse, rPulse * 0.45, 0, 0, TAU); c.stroke();
    for (let i = 0; i < 4; i++) {
     const ang = i * (TAU / 4) + this.t * 8;
     const px_c = localX + Math.cos(ang) * (rPulse + 6);
     const py_c = localY - 2 + Math.sin(ang) * (rPulse * 0.45 + 3);
     c.fillStyle = '#ffffff';
     c.fillRect(px_c - 1.5, py_c - 1.5, 3, 3);
    }
   }
   this.effects=this.effects.filter(f=>(f.age+=dt)<f.life);
   for(const f of this.effects)if(f.evt.kind==='telegraph')this.fx(f);

   const meP = room?.state.players.get(room.sessionId);
   const hasAura = Boolean(meP?.stackCounts.get('passive_holy_aura') || meP?.ownedItems.includes('item_holy_bible'));
   if (hasAura) {
    // Vampire Survivors Walking Blender: Garlic Holy Field Aura
    const auraRadius = 92 + Math.sin(this.t * 5.5) * 8;
    c.save();
    c.strokeStyle = 'rgba(245, 195, 104, 0.45)';
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(localX, localY - 2, auraRadius, auraRadius * 0.48, 0, 0, TAU);
    c.stroke();
    c.fillStyle = 'rgba(245, 195, 104, 0.08)';
    c.fill();
    c.restore();

    // Orbiting Holy Runes / King Bible
    const runeCount = 3;
    for (let i = 0; i < runeCount; i++) {
     const ang = this.t * 3.4 + i * (TAU / runeCount);
     const rx = 82, ry = 44;
     const bx = localX + Math.cos(ang) * rx;
     const by = localY - 14 + Math.sin(ang) * ry;
     c.save();
     c.translate(bx, by);
     c.rotate(ang + this.t * 2);
     c.fillStyle = '#f5c368';
     c.strokeStyle = '#dfaa53';
     c.lineWidth = 1.5;
     c.fillRect(-8, -12, 16, 24);
     c.strokeRect(-8, -12, 16, 24);
     c.fillStyle = '#ffffff';
     c.font = 'bold 10px EchoesSans';
     c.textAlign = 'center';
     c.fillText('✦', 0, 3);
     c.restore();
    }
   }
   const nodes:Array<{y:number;draw:()=>void}>=[];
   for(const o of GameClient.obstacles)nodes.push({y:o.y,draw:()=>{
    c.fillStyle='#0d111ba3';c.beginPath();c.ellipse(o.x,o.y,o.r*.73,o.r*.23,0,0,TAU);c.fill();
    const size=Math.max(28,Math.min(125,o.r*1.5));
    if(o.kind==='camp-fire'){
     c.save();
     c.fillStyle='#1e293b';c.beginPath();c.arc(o.x,o.y,30,0,TAU);c.fill();
     c.fillStyle='#0f172a';c.beginPath();c.arc(o.x,o.y,22,0,TAU);c.fill();
     for(let s=0;s<12;s++){
      const sang=s*TAU/12;
      const sx=o.x+Math.cos(sang)*25, sy=o.y+Math.sin(sang)*25;
      c.fillStyle=s%2===0?'#475569':'#334155';
      c.beginPath();c.ellipse(sx,sy,7,5,sang,0,TAU);c.fill();
     }
     c.strokeStyle='#78350f';c.lineWidth=7;c.lineCap='round';
     c.beginPath();
     c.moveTo(o.x-16,o.y-12);c.lineTo(o.x+16,o.y+12);
     c.moveTo(o.x+16,o.y-12);c.lineTo(o.x-16,o.y+12);
     c.moveTo(o.x,o.y-18);c.lineTo(o.x,o.y+18);
     c.stroke();
     const fPhase=Math.sin(this.t*14)*4;
     const fPhase2=Math.cos(this.t*18)*3;
     c.fillStyle='#c2410c';
     c.beginPath();c.ellipse(o.x,o.y-8,16,28+fPhase,0,0,TAU);c.fill();
     c.fillStyle='#ea580c';
     c.beginPath();c.ellipse(o.x,o.y-6,11,20+fPhase*0.8,0,0,TAU);c.fill();
     c.fillStyle='#fde047';
     c.beginPath();c.ellipse(o.x,o.y-4,7,13+fPhase2*0.6,0,0,TAU);c.fill();
     for(let sp=0;sp<8;sp++){
      const sa=sp*0.78+this.t*2.2;
      const sr=8+Math.sin(this.t*5+sp)*12;
      const sy=o.y-15-((this.t*42+sp*22)%55);
      c.fillStyle=sp%2===0?'#fde047':'#f97316';
      c.fillRect(o.x+Math.cos(sa)*sr,sy,2.5,2.5);
     }
     c.restore();
     return;
    }
    if(o.kind==='camp-forge'){
     c.save();
     c.fillStyle='#1e293b';c.strokeStyle='#475569';c.lineWidth=2;
     c.beginPath();c.roundRect(o.x-38,o.y-58,76,42,4);c.fill();c.stroke();
     c.fillStyle='#7c2d12';
     c.beginPath();c.roundRect(o.x-22,o.y-42,44,24,3);c.fill();
     const forgeFlicker=Math.sin(this.t*12)*3;
     c.fillStyle='#ea580c';
     c.beginPath();c.ellipse(o.x,o.y-30,16,10+forgeFlicker,0,0,TAU);c.fill();
     c.fillStyle='#fef08a';
     c.beginPath();c.ellipse(o.x,o.y-29,10,6+forgeFlicker*0.5,0,0,TAU);c.fill();
     c.fillStyle='#334155';c.fillRect(o.x-10,o.y-72,20,16);
     c.fillStyle='#451a03';c.strokeStyle='#78350f';c.lineWidth=1.5;
     c.beginPath();c.ellipse(o.x+12,o.y-8,18,12,0,0,TAU);c.fill();c.stroke();
     c.fillStyle='#64748b';c.strokeStyle='#94a3b8';c.lineWidth=1.5;
     c.beginPath();c.roundRect(o.x-2,o.y-20,28,14,2);c.fill();c.stroke();
     c.fillStyle='#475569';c.fillRect(o.x+2,o.y-12,20,8);
     c.fillStyle='#f59e0b';c.fillRect(o.x+4,o.y-18,18,3);
     c.fillStyle='#fef08a';c.fillRect(o.x+12,o.y-18,8,3);
     c.fillStyle='#78350f';c.fillRect(o.x+18,o.y-28,4,14);
     c.fillStyle='#334155';c.fillRect(o.x+14,o.y-28,12,5);
     c.fillStyle='#1e293b';c.strokeStyle='#3b82f6';c.lineWidth=1.5;
     c.beginPath();c.roundRect(o.x-42,o.y-18,22,16,2);c.fill();c.stroke();
     c.fillStyle='#0284c7';c.fillRect(o.x-40,o.y-14,18,10);
     c.strokeStyle='#78350f';c.lineWidth=2.5;
     c.beginPath();c.moveTo(o.x+36,o.y-42);c.lineTo(o.x+36,o.y-4);c.stroke();
     c.beginPath();c.moveTo(o.x+48,o.y-42);c.lineTo(o.x+48,o.y-4);c.stroke();
     c.beginPath();c.moveTo(o.x+32,o.y-34);c.lineTo(o.x+52,o.y-34);c.stroke();
     c.fillStyle='#94a3b8';c.fillRect(o.x+38,o.y-40,3,24);c.fillRect(o.x+44,o.y-38,3,20);
     for(let sp=0;sp<5;sp++){
      const sx=o.x+12+Math.sin(this.t*8+sp)*14;
      const sy=o.y-22-((this.t*40+sp*15)%30);
      c.fillStyle='#f59e0b';c.fillRect(sx,sy,2,2);
     }
     c.restore();
     return;
    }
    if(o.kind==='camp-mentor'){
     c.save();
     c.fillStyle='#1e293b';c.strokeStyle='#0284c7';c.lineWidth=2;
     c.beginPath();c.roundRect(o.x-36,o.y-56,12,48,2);c.fill();c.stroke();
     c.beginPath();c.roundRect(o.x+24,o.y-56,12,48,2);c.fill();c.stroke();
     c.beginPath();c.roundRect(o.x-42,o.y-64,84,12,3);c.fill();c.stroke();
     c.fillStyle='#0369a1';
     c.beginPath();c.moveTo(o.x-34,o.y-42);c.lineTo(o.x-26,o.y-42);c.lineTo(o.x-26,o.y-16);c.lineTo(o.x-30,o.y-12);c.lineTo(o.x-34,o.y-16);c.closePath();c.fill();
     c.beginPath();c.moveTo(o.x+26,o.y-42);c.lineTo(o.x+34,o.y-42);c.lineTo(o.x+34,o.y-16);c.lineTo(o.x+30,o.y-12);c.lineTo(o.x+26,o.y-16);c.closePath();c.fill();
     c.fillStyle='#334155';c.strokeStyle='#38bdf8';c.lineWidth=1.5;
     c.beginPath();c.roundRect(o.x-18,o.y-22,36,22,3);c.fill();c.stroke();
     const bookY=o.y-42+Math.sin(this.t*3.5)*4;
     c.fillStyle='#1e1b4b';c.strokeStyle='#f59e0b';c.lineWidth=1.5;
     c.beginPath();
     c.moveTo(o.x,bookY+4);c.lineTo(o.x-18,bookY-4);c.lineTo(o.x-16,bookY-18);c.lineTo(o.x,bookY-12);c.closePath();c.fill();c.stroke();
     c.beginPath();
     c.moveTo(o.x,bookY+4);c.lineTo(o.x+18,bookY-4);c.lineTo(o.x+16,bookY-18);c.lineTo(o.x,bookY-12);c.closePath();c.fill();c.stroke();
     c.fillStyle='#e0f2fe';
     c.beginPath();
     c.moveTo(o.x,bookY+2);c.lineTo(o.x-16,bookY-5);c.lineTo(o.x-14,bookY-16);c.lineTo(o.x,bookY-11);c.closePath();c.fill();
     c.beginPath();
     c.moveTo(o.x,bookY+2);c.lineTo(o.x+16,bookY-5);c.lineTo(o.x+14,bookY-16);c.lineTo(o.x,bookY-11);c.closePath();c.fill();
     c.strokeStyle='#38bdf8';c.lineWidth=1.5;
     c.beginPath();c.ellipse(o.x,bookY-6,22,8,this.t*1.8,0,TAU);c.stroke();
     for(let g=0;g<4;g++){
      const gx=o.x+Math.cos(this.t*2+g*1.5)*18;
      const gy=bookY-12-((this.t*25+g*14)%28);
      c.fillStyle='#38bdf8';c.fillRect(gx,gy,2.5,2.5);
     }
     c.restore();
     return;
    }
    if(o.kind==='camp-merchant'){
     c.save();
     c.fillStyle='#451a03';c.fillRect(o.x-42,o.y-34,84,16);
     c.strokeStyle='#78350f';c.lineWidth=3;
     c.beginPath();c.arc(o.x-30,o.y-14,14,0,TAU);c.stroke();
     c.beginPath();c.arc(o.x+30,o.y-14,14,0,TAU);c.stroke();
     c.fillStyle='#581c87';
     c.beginPath();c.roundRect(o.x-46,o.y-58,92,26,4);c.fill();
     c.fillStyle='#d97706';
     for(let st=0;st<5;st++) c.fillRect(o.x-42+st*18,o.y-58,8,26);
     c.fillStyle='#f59e0b';c.beginPath();c.arc(o.x+38,o.y-42,4,0,TAU);c.fill();
     c.fillStyle='#78350f';c.strokeStyle='#f59e0b';c.lineWidth=1.5;
     c.beginPath();c.roundRect(o.x-38,o.y-18,28,18,2);c.fill();c.stroke();
     c.beginPath();c.roundRect(o.x-40,o.y-28,32,10,2);c.fill();c.stroke();
     c.fillStyle='#facc15';c.fillRect(o.x-34,o.y-16,20,6);
     c.fillStyle='#ef4444';c.fillRect(o.x-30,o.y-14,4,4);
     c.fillStyle='#3b82f6';c.fillRect(o.x-20,o.y-14,4,4);
     c.fillStyle='#78350f';c.strokeStyle='#92400e';c.lineWidth=1.5;
     c.beginPath();c.rect(o.x-4,o.y-22,20,20);c.fill();c.stroke();
     c.beginPath();c.rect(o.x+18,o.y-18,18,18);c.fill();c.stroke();
     c.fillStyle='#27272a';c.fillRect(o.x-2,o.y-26,24,4);
     c.fillStyle='#ef4444';c.fillRect(o.x+2,o.y-34,4,8);
     c.fillStyle='#3b82f6';c.fillRect(o.x+8,o.y-34,4,8);
     c.fillStyle='#22c55e';c.fillRect(o.x+14,o.y-34,4,8);
     for(let sp=0;sp<4;sp++){
      const sx=o.x-24+Math.sin(this.t*6+sp)*12;
      const sy=o.y-18-((this.t*22+sp*12)%20);
      c.fillStyle='#fef08a';c.fillRect(sx,sy,2,2);
     }
     c.restore();
     return;
    }
    if(o.kind==='camp-portal'){
     c.save();
     const isReady = Boolean(GameClient.room?.state.players.get(GameClient.room.sessionId)?.ready);
     c.translate(o.x,o.y);
     c.fillStyle='#0f172a';c.strokeStyle='#334155';c.lineWidth=2.5;
     c.beginPath();c.ellipse(0,0,o.r,o.r*0.48,0,0,TAU);c.fill();c.stroke();
     c.strokeStyle='#10b981';c.lineWidth=3;
     c.beginPath();c.ellipse(0,0,o.r*0.82,o.r*0.38,this.t*1.6,0,TAU);c.stroke();
     c.strokeStyle='#38bdf8';c.lineWidth=2.5;
     c.beginPath();c.ellipse(0,0,o.r*0.55,o.r*0.26,-this.t*2.4,0,TAU);c.stroke();
     c.fillStyle='rgba(56, 189, 248, 0.28)';
     c.beginPath();c.ellipse(0,0,o.r*0.4,o.r*0.2,0,0,TAU);c.fill();
     for(let p=0;p<4;p++){
      const pang=p*TAU/4;
      const px=Math.cos(pang)*(o.r+8), py=Math.sin(pang)*(o.r*0.48+6);
      c.fillStyle='#1e293b';c.strokeStyle='#38bdf8';c.lineWidth=1.5;
      c.beginPath();c.rect(px-6,py-22,12,22);c.fill();c.stroke();
      c.fillStyle=isReady?'#10b981':'#38bdf8';
      c.beginPath();c.arc(px,py-26,4,0,TAU);c.fill();
     }
     if(isReady){
      const beamGrad=c.createLinearGradient(0,0,0,-120);
      beamGrad.addColorStop(0,'rgba(16, 185, 129, 0.55)');
      beamGrad.addColorStop(0.7,'rgba(56, 189, 248, 0.35)');
      beamGrad.addColorStop(1,'rgba(56, 189, 248, 0)');
      c.fillStyle=beamGrad;
      c.beginPath();c.rect(-o.r*0.45,-120,o.r*0.9,120);c.fill();
      for(let sp=0;sp<6;sp++){
       const sx=(Math.sin(this.t*10+sp)*0.3)*o.r;
       const sy=-((this.t*60+sp*20)%110);
       c.fillStyle='#a7f3d0';c.fillRect(sx,sy,3,3);
      }
     }
     c.restore();
     return;
    }
    if(o.kind==='tent'){
     c.save();
     c.fillStyle='#1c1917';c.beginPath();c.ellipse(o.x,o.y,o.r*0.9,o.r*0.35,0,0,TAU);c.fill();
     c.fillStyle='#44403c';c.strokeStyle='#78716c';c.lineWidth=2;
     c.beginPath();
     c.moveTo(o.x-o.r*0.8,o.y);c.lineTo(o.x,o.y-o.r*1.1);c.lineTo(o.x+o.r*0.8,o.y);c.closePath();
     c.fill();c.stroke();
     c.fillStyle='#1c1917';
     c.beginPath();
     c.moveTo(o.x-o.r*0.25,o.y);c.lineTo(o.x,o.y-o.r*0.7);c.lineTo(o.x+o.r*0.25,o.y);c.closePath();
     c.fill();
     c.fillStyle='#f59e0b';c.beginPath();c.arc(o.x+o.r*0.7,o.y-12,4,0,TAU);c.fill();
     c.restore();
     return;
    }
    if(o.kind==='barrel-pile'){
     c.save();
     c.fillStyle='#451a03';c.strokeStyle='#78350f';c.lineWidth=1.5;
     c.beginPath();c.roundRect(o.x-18,o.y-18,16,20,3);c.fill();c.stroke();
     c.beginPath();c.roundRect(o.x+2,o.y-18,16,20,3);c.fill();c.stroke();
     c.beginPath();c.roundRect(o.x-8,o.y-34,16,18,3);c.fill();c.stroke();
     c.fillStyle='#64748b';
     c.fillRect(o.x-18,o.y-14,16,2);c.fillRect(o.x-18,o.y-4,16,2);
     c.fillRect(o.x+2,o.y-14,16,2);c.fillRect(o.x+2,o.y-4,16,2);
     c.fillRect(o.x-8,o.y-30,16,2);c.fillRect(o.x-8,o.y-22,16,2);
     c.restore();
     return;
    }
    const sprite=o.kind==='briar-tree'?`${ACT}/briar-tree.png`:o.kind==='tidal-reef'?`${ACT}/mire-reef.png`:`${FRAMES}/${props[o.kind]??'column'}.png`;
    this.draw(sprite,o.x-size*.5,o.y-size,size,size*1.09);
   }});
   for(const [id,e] of room.state.entities){
    if(e.state==='dead')continue;
    if(e.kind==='drop'){
     nodes.push({y:e.y,draw:()=>this.draw(`${FRAMES}/${drops[e.typeId]??'coin_anim_f1'}.png`,e.x-10,e.y-14,20,20)});continue;
    }
    const a=this.entities.get(id);
    if(!a)continue;
    const moving=e.state==='move'||Math.hypot(e.x-a.x,e.y-a.y)>2;
    nodes.push({y:a.y,draw:()=>this.actor(id,e.typeId,a.x,a.y,a.face,moving,e.kind==='hero',e.hp/Math.max(1,e.maxHp))});
   }
   nodes.sort((a,b)=>a.y-b.y).forEach(n=>n.draw());

   // Floating Town Station Proximity Banners above landmarks
   if(biome==='biome_camp_sanctuary'){
    const myPos=this.myHeroPosition();
    const stations=[
     {id:'forge',name:'神兵铁匠铺',desc:'属性淬炼炉',color:'#f59e0b',x:820,y:520,icon:'🔨'},
     {id:'mentor',name:'战技导师亭',desc:'极意专职与战技',color:'#38bdf8',x:1280,y:380,icon:'📜'},
     {id:'merchant',name:'深渊行脚商',desc:'神兵遗物集市',color:'#a855f7',x:1740,y:520,icon:'🎒'},
     {id:'portal',name:'出征传送阵',desc:'开启下一波挑战',color:'#10b981',x:1280,y:940,icon:'🌀'},
    ];
    const isPlayerReady=Boolean(room.state.players.get(room.sessionId)?.ready);
    for(const st of stations){
     const dist=myPos?Math.hypot(myPos.x-st.x,myPos.y-(st.y+100)):999;
     const near=dist<160;
     const bob=Math.sin(this.t*3.5+st.x)*3;
     c.save();
     c.translate(st.x,st.y+bob);
     const padW=near?180:146;
     const padH=near?34:26;
     c.fillStyle=near?'#0a111ce8':'#0c121bd0';
     c.strokeStyle=near?st.color:st.color+'88';
     c.lineWidth=near?2.5:1.5;
     if(near){
      c.shadowColor=st.color;c.shadowBlur=12;
     }
     c.beginPath();c.roundRect(-padW*0.5,-padH*0.5,padW,padH,5);c.fill();c.stroke();
     c.shadowBlur=0;
     c.fillStyle=st.color;c.font=near?'bold 12px EchoesSans':'bold 11px EchoesSans';c.textAlign='center';
     if(st.id==='portal'&&isPlayerReady){
      c.fillText('🌀 [已就绪] 等待传送出征',0,4);
     }else if(near){
      c.fillText(`${st.icon} [E] ${st.name} (按E打开)`,0,st.id==='portal'?4:1);
      if(st.id!=='portal'){
       c.fillStyle='#94a3b8';c.font='9.5px EchoesSans';
       c.fillText(st.desc,0,13);
      }
     }else{
      c.fillText(`${st.icon} ${st.name} [E]`,0,4);
     }
     c.restore();
    }
   }
   for(const f of this.effects)if(f.evt.kind!=='telegraph')this.fx(f);
  }
  c.restore();

  // Screen-space Bullet Time Desaturation Overlay
  if(this.bulletTimeAge<this.bulletTimeLife){
   const hx=(localX-this.left)*this.scale, hy=(localY-this.top)*this.scale;
   drawBulletTimeScreenDesaturation(c, this.width, this.height, hx, hy, this.bulletTimeAge, this.bulletTimeLife);
  }

  // Mode badge in top corner for 2.5D Isometric Mode
  c.save();
  c.fillStyle = '#0c121bd0';
  c.strokeStyle = '#f5c368';
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(16, 16, 180, 28, 4);
  c.fill();
  c.stroke();
  c.fillStyle = '#f5c368';
  c.font = 'bold 12px EchoesSans';
  c.fillText('2.5D 俯视角 [V 切换FPV]', 24, 35);
  c.restore();

  this.surface.dataset.area=firstActStage(wave)?.title??biome;
 }

 private renderFirstPersonView(room: NonNullable<typeof GameClient.room>, localX: number, localY: number, dt: number, biome: string, wave: number): void {
  const c = this.ctx;
  const w = this.width;
  const h = this.height;

  // 1. Mouse aiming & sync facing
  const camX = localX + Math.cos(this.fpvFacingAngle) * 45;
  const camY = localY + Math.sin(this.fpvFacingAngle) * 45;

  const meEntity = room?.state.entities.get(`hero-${room.sessionId}`);
  if (meEntity) {
   meEntity.facingX = Math.cos(this.fpvFacingAngle);
   meEntity.facingY = Math.sin(this.fpvFacingAngle);
  }

  // 2. Ceiling / Vault gradient
  const horizonY = h * 0.5;
  const ceilGrad = c.createLinearGradient(0, 0, 0, horizonY);
  ceilGrad.addColorStop(0, '#06080d');
  ceilGrad.addColorStop(1, '#111722');
  c.fillStyle = ceilGrad;
  c.fillRect(0, 0, w, horizonY);

  c.strokeStyle = '#1b2434';
  c.lineWidth = 2;
  for (let arch = 1; arch <= 8; arch++) {
   const depthScale = Math.pow(arch / 8, 1.8);
   const archW = w * depthScale;
   const archH = horizonY * (1 - depthScale * 0.6);
   c.strokeRect((w - archW) * 0.5, archH, archW, horizonY - archH);
  }

  // 3. True Textured Stone Floor with Perspective Depth & Real Floor Sprites
  const floorGrad = c.createLinearGradient(0, horizonY, 0, h);
  floorGrad.addColorStop(0, '#06080d');
  floorGrad.addColorStop(0.3, '#0f1722');
  floorGrad.addColorStop(1, '#1b2432');
  c.fillStyle = floorGrad;
  c.fillRect(0, horizonY, w, horizonY);

  const numSlabs = 14;
  for (let s = 1; s <= numSlabs; s++) {
   const slabProgress = s / numSlabs;
   const slabY = horizonY + horizonY * Math.pow(slabProgress, 2.2);
   const slabH = Math.max(3, horizonY * Math.pow(slabProgress, 1.9) * 0.22);
   const depthAlpha = Math.pow(slabProgress, 1.2);

   const cols = Math.floor(6 + slabProgress * 10);
   const slabTileW = w * 0.08 * (1 + slabProgress * 1.5);
   const stoneTex = picture(`${FRAMES}/floor_${(s % 8) + 1}.png`);

   for (let col = -cols; col <= cols; col++) {
    const slabX = w * 0.5 + col * slabTileW;
    if (slabX >= -slabTileW && slabX <= w) {
     if (ready(stoneTex)) {
      c.save();
      c.globalAlpha = Math.min(1.0, 0.25 + 0.75 * depthAlpha);
      c.drawImage(stoneTex, slabX, slabY, slabTileW, slabH);
      c.strokeStyle = 'rgba(10, 14, 20, 0.65)';
      c.lineWidth = 1;
      c.strokeRect(slabX, slabY, slabTileW, slabH);
      c.restore();
     } else {
      c.fillStyle = (col + s) % 2 === 0 ? `rgba(30, 42, 56, ${depthAlpha})` : `rgba(20, 30, 42, ${depthAlpha})`;
      c.fillRect(slabX, slabY, slabTileW, slabH);
     }
    }
   }
  }

  // 4. Collect & Project 3D Billboard Objects
  interface ProjItem {
   depth: number;
   draw: () => void;
  }
  const projItems: ProjItem[] = [];
  const fov = 1.32;
  const focal = w * 0.62;

  // Obstacles
  for (const o of GameClient.obstacles) {
   const dx = o.x - camX, dy = o.y - camY;
   const dist = Math.hypot(dx, dy);
   if (dist < 15 || dist > 1700) continue;
   let diff = Math.atan2(dy, dx) - this.fpvFacingAngle;
   while (diff < -Math.PI) diff += TAU;
   while (diff > Math.PI) diff -= TAU;
   if (Math.abs(diff) > fov * 0.55) continue;
   const depth = dist * Math.cos(diff);
   if (depth <= 12) continue;

   const sx = w * 0.5 + Math.tan(diff) * focal;
   const baseSize = o.r * 2.2;
   const projH = (baseSize / depth) * (h * 0.82);
   const projW = projH * 0.85;
   const sy = horizonY + (32 / depth) * (h * 0.45);

   projItems.push({
    depth,
    draw: () => {
     c.save();
     c.globalAlpha = Math.max(0.2, 1 - depth / 1500);
     const sprite = o.kind === 'briar-tree' ? `${ACT}/briar-tree.png` : o.kind === 'tidal-reef' ? `${ACT}/mire-reef.png` : `${FRAMES}/${props[o.kind] ?? 'column'}.png`;
     this.draw(sprite, sx - projW * 0.5, sy - projH, projW, projH);
     c.restore();
    }
   });
  }

  // Drops & XP Gems
  for (const [id, e] of room.state.entities) {
   if (e.state === 'dead') continue;
   if (e.kind === 'drop') {
    const dx = e.x - camX, dy = e.y - camY;
    const dist = Math.hypot(dx, dy);
    if (dist < 15 || dist > 1600) continue;
    let diff = Math.atan2(dy, dx) - this.fpvFacingAngle;
    while (diff < -Math.PI) diff += TAU;
    while (diff > Math.PI) diff -= TAU;
    if (Math.abs(diff) > fov * 0.55) continue;
    const depth = dist * Math.cos(diff);
    if (depth <= 10) continue;

    const sx = w * 0.5 + Math.tan(diff) * focal;
    const dropSize = 28;
    const projH = (dropSize / depth) * (h * 0.75);
    const projW = projH;
    const sy = horizonY + (16 / depth) * (h * 0.42);

    projItems.push({
     depth,
     draw: () => {
      c.save();
      const bobY = Math.sin(this.t * 8 + e.x * 0.05) * (projH * 0.15);
      c.globalAlpha = Math.max(0.3, 1 - depth / 1400);
      this.draw(`${FRAMES}/${drops[e.typeId] ?? 'coin_anim_f1'}.png`, sx - projW * 0.5, sy - projH + bobY, projW, projH);
      c.strokeStyle = '#38bdf8';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(sx, sy + bobY, projW * 0.4, projW * 0.15, 0, 0, TAU);
      c.stroke();
      c.restore();
     }
    });
   } else if (e.kind === 'monster' || (e.kind === 'hero' && id !== `hero-${room.sessionId}`)) {
    const dx = e.x - camX, dy = e.y - camY;
    const dist = Math.hypot(dx, dy);
    if (dist < 10 || dist > 1800) continue;
    let diff = Math.atan2(dy, dx) - this.fpvFacingAngle;
    while (diff < -Math.PI) diff += TAU;
    while (diff > Math.PI) diff -= TAU;
    if (Math.abs(diff) > fov * 0.55) continue;
    const depth = dist * Math.cos(diff);
    if (depth <= 12) continue;

    const sx = w * 0.5 + Math.tan(diff) * focal;
    const isEmperor = e.typeId === 'boss_bone_emperor';
    const isKing = e.typeId === 'boss_king_of_bones';
    const isBoss = e.typeId.startsWith('boss_');
    const baseH = isEmperor ? 150 : isKing ? 130 : isBoss ? 120 : e.typeId === 'enemy_charger_brute' ? 70 : 52;
    const baseW = isEmperor ? 120 : isKing ? 104 : isBoss ? 100 : baseH * 0.72;

    const projH = (baseH / depth) * (h * 0.88);
    const projW = (baseW / depth) * (h * 0.88);
    const sy = horizonY + (36 / depth) * (h * 0.45);

    projItems.push({
     depth,
     draw: () => {
      c.save();
      c.globalAlpha = Math.max(0.25, 1 - depth / 1600);
      const isStealthed = Boolean((e as unknown as { buffs?: { type: string }[] })?.buffs?.some(b => b.type === 'stealth'));
      if (isStealthed) c.globalAlpha = 0.35;

      const custom = isEmperor ? 'bone-emperor' : isKing ? 'bone-king' : e.typeId === 'enemy_proliferate_slime' ? 'slime' : e.typeId === 'enemy_sting_jelly' ? 'jelly' : '';
      const phase = Math.floor(this.t * 8) % 4;
      const frame = `${character[e.typeId] ?? 'skelet'}_run_anim_f${phase}`;
      const url = custom ? `${ACT}/${custom}.png` : `${FRAMES}/${frame}.png`;

      c.fillStyle = '#080d14b0';
      c.beginPath();
      c.ellipse(sx, sy, projW * 0.45, projH * 0.08, 0, 0, TAU);
      c.fill();

      this.draw(url, sx - projW * 0.5, sy - projH, projW, projH);

      if (e.kind === 'monster' && depth <= 850) {
       c.fillStyle = '#ff2222';
       const eyeY = sy - projH * 0.72;
       const eyeW = Math.max(2, projW * 0.08);
       c.fillRect(sx - projW * 0.12, eyeY, eyeW, eyeW);
       c.fillRect(sx + projW * 0.08, eyeY, eyeW, eyeW);
      }

      if (e.maxHp > 0 && depth <= 950) {
       const barW = Math.max(24, Math.min(110, projW * 0.9));
       const barH = 5;
       const barX = sx - barW * 0.5;
       const barY = sy - projH - 12;
       c.fillStyle = '#0a0d12';
       c.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
       const hpR = Math.max(0, Math.min(1, e.hp / e.maxHp));
       c.fillStyle = isBoss ? '#e8833a' : '#ef4444';
       c.fillRect(barX, barY, barW * hpR, barH);
      }
      c.restore();
     }
    });
   }
  }

  // Active Projectiles and Combat VFX in 3D FPV Perspective
  for (const f of this.effects) {
   const evt = f.evt;
   if (evt.kind === 'projectile') {
    const curX = (evt.x ?? localX) + (evt.vx || 0) * f.age;
    const curY = (evt.y ?? localY) + (evt.vy || 0) * f.age;
    const dx = curX - camX, dy = curY - camY;
    const dist = Math.hypot(dx, dy);
    if (dist < 5 || dist > 1800) continue;
    let diff = Math.atan2(dy, dx) - this.fpvFacingAngle;
    while (diff < -Math.PI) diff += TAU;
    while (diff > Math.PI) diff -= TAU;
    if (Math.abs(diff) > fov * 0.6) continue;
    const depth = dist * Math.cos(diff);
    if (depth <= 6) continue;

    const sx = w * 0.5 + Math.tan(diff) * focal;
    const projSize = Math.max(16, (36 / depth) * (h * 0.72));
    const sy = horizonY + (18 / depth) * (h * 0.45);

    projItems.push({
     depth,
     draw: () => {
      c.save();
      c.translate(sx, sy);
      const isSword = evt.skillId?.includes('sword') || evt.skillId?.includes('pierce');
      const isLightning = evt.skillId?.includes('lightning') || evt.skillId?.includes('thunder');
      const isShuriken = evt.skillId?.includes('shuriken') || evt.skillId?.includes('knife');
      const isFire = evt.skillId?.includes('fire') || evt.skillId?.includes('ember') || evt.skillId?.includes('pyro');

      if (isSword) {
       c.rotate(Math.atan2(evt.vy || 0, evt.vx || 1) - this.fpvFacingAngle + Math.PI / 2);
       c.fillStyle = '#fde047';
       c.fillRect(-projSize * 0.25, -projSize * 0.9, projSize * 0.5, projSize * 1.8);
       c.fillStyle = '#ffffff';
       c.fillRect(-projSize * 0.1, -projSize * 0.8, projSize * 0.2, projSize * 1.6);
       c.shadowColor = '#facc15'; c.shadowBlur = 12;
      } else if (isLightning) {
       c.fillStyle = '#38bdf8';
       c.beginPath(); c.arc(0, 0, projSize * 0.5, 0, TAU); c.fill();
       c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
       c.shadowColor = '#38bdf8'; c.shadowBlur = 14;
      } else if (isShuriken) {
       c.rotate(f.age * 18);
       this.draw(`${FRAMES}/weapon_knife.png`, -projSize * 0.5, -projSize * 0.5, projSize, projSize);
      } else {
       c.fillStyle = isFire ? '#ef4444' : '#f59e0b';
       c.beginPath(); c.arc(0, 0, projSize * 0.45, 0, TAU); c.fill();
       c.fillStyle = '#fde047';
       c.beginPath(); c.arc(0, 0, projSize * 0.25, 0, TAU); c.fill();
       c.shadowColor = '#ea580c'; c.shadowBlur = 10;
      }
      c.restore();
     }
    });
   } else if (evt.kind === 'slash') {
    // 3D Crescent Slash Blade Wave in FPV!
    const slashDist = 45 + f.age * 550;
    const slashProgress = f.age / Math.max(0.01, f.life);
    const waveSize = (1 - slashProgress * 0.3) * (h * 0.35);
    projItems.push({
     depth: slashDist,
     draw: () => {
      c.save();
      c.translate(w * 0.5, horizonY + (h * 0.1) * (1 - slashProgress));
      c.globalAlpha = Math.max(0, 1 - slashProgress);
      const isAssassin = (evt.heroType ?? '').includes('assassin') || (evt.heroType ?? '').includes('nightblade');
      const waveColor = isAssassin ? '#c084fc' : '#f5c368';
      c.strokeStyle = waveColor;
      c.lineWidth = 6 * (1 - slashProgress);
      c.beginPath();
      c.ellipse(0, 0, waveSize * 1.4, waveSize * 0.45, 0, -1.8, 1.8);
      c.stroke();
      c.fillStyle = waveColor + '44';
      c.fill();
      c.shadowColor = waveColor; c.shadowBlur = 18;
      c.restore();
     }
    });
   } else if (evt.kind === 'vfx_burst' && (evt.x !== undefined && evt.y !== undefined)) {
    const dx = evt.x - camX, dy = evt.y - camY;
    const dist = Math.hypot(dx, dy);
    if (dist < 5 || dist > 1800) continue;
    let diff = Math.atan2(dy, dx) - this.fpvFacingAngle;
    while (diff < -Math.PI) diff += TAU;
    while (diff > Math.PI) diff -= TAU;
    if (Math.abs(diff) > fov * 0.6) continue;
    const depth = dist * Math.cos(diff);
    if (depth <= 6) continue;

    const sx = w * 0.5 + Math.tan(diff) * focal;
    const burstSize = Math.max(22, ((evt.radius ?? 60) * 1.8 / depth) * (h * 0.65));
    const sy = horizonY + (18 / depth) * (h * 0.45);
    const k = f.age / Math.max(0.01, f.life);

    projItems.push({
     depth,
     draw: () => {
      c.save();
      c.translate(sx, sy);
      c.globalAlpha = Math.max(0, 1 - k);
      if (evt.skillId?.includes('chain_lightning') || evt.skillId?.includes('thunder')) {
       c.strokeStyle = '#38bdf8'; c.lineWidth = Math.max(2, burstSize * 0.08);
       c.beginPath(); c.arc(0, 0, burstSize * (0.3 + 0.7 * k), 0, TAU); c.stroke();
       const spIdx = Math.min(4, Math.floor(k * 5));
       this.draw(`${PVFX}/electric_${spIdx}.png`, -burstSize * 0.5, -burstSize * 0.5, burstSize, burstSize);
      } else {
       const spIdx = Math.min(5, Math.floor(k * 6));
       this.draw(`${PVFX}/spark_${spIdx}.png`, -burstSize * 0.5, -burstSize * 0.5, burstSize, burstSize);
      }
      c.restore();
     }
    });
   }
  }

  // Draw sorted 3D billboards
  projItems.sort((a, b) => b.depth - a.depth);
  for (const item of projItems) item.draw();

  // 5. Vampire Survivors Orbiting Runes in FPV
  const runeCount = 3;
  for (let i = 0; i < runeCount; i++) {
   const ang = this.t * 3.4 + i * (TAU / runeCount);
   const rx = w * 0.5 + Math.cos(ang) * (w * 0.28);
   const ry = h * 0.62 + Math.sin(ang) * (h * 0.12);
   const runeScale = 0.8 + Math.sin(ang) * 0.25;
   c.save();
   c.translate(rx, ry);
   c.rotate(ang + this.t * 2);
   c.fillStyle = '#f5c368';
   c.strokeStyle = '#dfaa53';
   c.lineWidth = 2;
   c.fillRect(-12 * runeScale, -16 * runeScale, 24 * runeScale, 32 * runeScale);
   c.strokeRect(-12 * runeScale, -16 * runeScale, 24 * runeScale, 32 * runeScale);
   c.fillStyle = '#ffffff';
   c.font = `bold ${Math.round(12 * runeScale)}px EchoesSans`;
   c.textAlign = 'center';
   c.fillText('✦', 0, 4 * runeScale);
   c.restore();
  }

  // 6. First-Person Weapon Viewmodel
  const mot = this.entities.get(`hero-${room?.sessionId}`);
  const meP = room?.state.players.get(room.sessionId);
  const heroClass = meP?.heroClass || 'hero_warrior';
  const isAssassin = heroClass.includes('assassin') || heroClass.includes('nightblade');
  const isRanger = heroClass.includes('ranger') || heroClass.includes('windwalker') || heroClass.includes('starfall');
  const isMage = heroClass.includes('mage') || heroClass.includes('priest') || heroClass.includes('warlock');

  const isGuarding = Boolean((window as unknown as { __guardHeld?: boolean }).__guardHeld);
  const isCharging = Boolean((window as unknown as { __attackCharging?: boolean }).__attackCharging);
  const isSwinging = (mot?.swing ?? 0) > 0;
  const walkBobX = Math.sin(this.t * 11) * 6;
  const walkBobY = Math.abs(Math.sin(this.t * 11)) * 9;

  c.save();
  if (isGuarding) {
   // Heavy Tower Greatshield raised in front
   c.translate(w * 0.5, h * 0.70 + walkBobY * 0.3);
   c.fillStyle = '#1e293b';
   c.strokeStyle = '#f5c368';
   c.lineWidth = 4;
   c.beginPath();
   c.roundRect(-75, -95, 150, 160, 12);
   c.fill();
   c.stroke();
   c.fillStyle = '#334155';
   c.fillRect(-55, -70, 110, 10);
   c.fillRect(-5, -70, 10, 110);
   c.fillStyle = '#f5c368';
   c.font = 'bold 16px EchoesSans';
   c.textAlign = 'center';
   c.fillText('🛡️ [RMB] 格挡防线', 0, -20);
  } else if (isAssassin) {
   // Dual Shadow Daggers
   const swingProg = isSwinging ? 1 - ((mot?.swing ?? 0) / 0.29) : 0;
   const sw1 = isSwinging ? Math.sin(swingProg * Math.PI) * 70 : 0;
   const sw2 = isSwinging ? Math.sin((swingProg + 0.2) * Math.PI) * 70 : 0;

   // Left Dagger
   c.save();
   c.translate(w * 0.32 - walkBobX + sw1, h * 0.82 + walkBobY - sw1 * 0.4);
   c.rotate(-0.35 + (isSwinging ? swingProg * 0.8 : 0));
   this.draw(`${FRAMES}/weapon_knife.png`, -18, -110, 36, 110, true);
   c.restore();

   // Right Dagger
   c.save();
   c.translate(w * 0.68 + walkBobX - sw2, h * 0.82 + walkBobY - sw2 * 0.4);
   c.rotate(0.35 - (isSwinging ? swingProg * 0.8 : 0));
   this.draw(`${FRAMES}/weapon_knife.png`, -18, -110, 36, 110, false);
   c.restore();
  } else if (isRanger) {
   // Elven Longbow
   const drawAmt = isCharging ? Math.min(1, 0.4 + Math.sin(this.t * 8) * 0.2) : (isSwinging ? 0.9 : 0.2);
   c.save();
   c.translate(w * 0.58 + walkBobX, h * 0.78 + walkBobY);
   c.rotate(0.18);
   // Bow frame
   c.strokeStyle = '#78350f'; c.lineWidth = 6;
   c.beginPath(); c.arc(0, -60, 90, 0.8, 2.4); c.stroke();
   // Bowstring
   c.strokeStyle = '#e2e8f0'; c.lineWidth = 2;
   c.beginPath();
   c.moveTo(-75, -15);
   c.lineTo(-10 * drawAmt, 30 * drawAmt);
   c.lineTo(55, -75);
   c.stroke();
   // Nocked Ethereal Blade Arrow
   c.fillStyle = '#fde047';
   c.fillRect(-15 * drawAmt, -100 + 40 * drawAmt, 6, 120);
   c.restore();
  } else if (isMage) {
   // Arcane Lightning Staff
   c.save();
   c.translate(w * 0.68 + walkBobX, h * 0.74 + walkBobY);
   c.rotate(0.24);
   c.fillStyle = '#78350f';
   c.fillRect(-6, -120, 12, 140);
   // Glowing Crystal Orb
   const pulse = 0.5 + 0.5 * Math.sin(this.t * 12);
   c.fillStyle = '#38bdf8';
   c.beginPath(); c.arc(0, -135, 18 + pulse * 4, 0, TAU); c.fill();
   c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
   c.shadowColor = '#38bdf8'; c.shadowBlur = 18;

   if (isCharging || isSwinging) {
    // Channeling Lightning Arcs from staff to center crosshair!
    c.restore();
    c.save();
    c.strokeStyle = '#38bdf8'; c.lineWidth = 3;
    const startX = w * 0.68 + walkBobX - 10, startY = h * 0.74 + walkBobY - 130;
    const endX = w * 0.5, endY = horizonY;
    c.beginPath();
    c.moveTo(startX, startY);
    const segs = 6;
    for (let s = 1; s < segs; s++) {
     const t = s / segs;
     const jx = (Math.random() - 0.5) * 28;
     const jy = (Math.random() - 0.5) * 28;
     c.lineTo(startX + (endX - startX) * t + jx, startY + (endY - startY) * t + jy);
    }
    c.lineTo(endX, endY);
    c.stroke();
   }
   c.restore();
  } else {
   // Warrior Claymore Blade
   const swingProg = isSwinging ? 1 - ((mot?.swing ?? 0) / 0.29) : 0;
   const swingAng = isSwinging ? -0.8 + swingProg * 1.6 : 0;
   const wx = w * 0.72 + walkBobX - (isSwinging ? swingProg * 90 : 0);
   const wy = h * 0.78 + walkBobY - (isSwinging ? Math.sin(swingProg * Math.PI) * 70 : 0);

   c.translate(wx, wy);
   c.rotate(0.35 + swingAng);
   c.fillStyle = '#d4af37';
   c.fillRect(-10, -140, 20, 140);
   c.fillStyle = '#fff4cc';
   c.fillRect(-3, -135, 6, 130);
   c.fillStyle = '#4a3718';
   c.fillRect(-28, 0, 56, 12);
   c.fillRect(-8, 12, 16, 28);
   c.fillStyle = '#c59b27';
   c.beginPath();
   c.arc(0, 44, 9, 0, TAU);
   c.fill();
  }
  c.restore();

  // 7. Center Crosshair Reticle
  c.save();
  c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  c.lineWidth = 1.5;
  const cx = w * 0.5, cy = horizonY;
  c.beginPath();
  c.moveTo(cx - 9, cy); c.lineTo(cx - 3, cy);
  c.moveTo(cx + 3, cy); c.lineTo(cx + 9, cy);
  c.moveTo(cx, cy - 9); c.lineTo(cx, cy - 3);
  c.moveTo(cx, cy + 3); c.lineTo(cx, cy + 9);
  c.stroke();
  c.fillStyle = '#f5c368';
  c.fillRect(cx - 1, cy - 1, 2, 2);
  c.restore();

  // 8. Top-Right Tactical Radar Minimap
  c.save();
  const mapR = 52;
  const mapX = w - mapR - 18, mapY = mapR + 18;
  c.fillStyle = '#080d14cc';
  c.strokeStyle = '#dfaa53';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(mapX, mapY, mapR, 0, TAU);
  c.fill();
  c.stroke();

  c.fillStyle = 'rgba(245, 195, 104, 0.16)';
  c.beginPath();
  c.moveTo(mapX, mapY);
  c.arc(mapX, mapY, mapR, this.fpvFacingAngle - 0.65, this.fpvFacingAngle + 0.65);
  c.closePath();
  c.fill();

  for (const e of room.state.entities.values()) {
   if (e.state === 'dead') continue;
   const rdx = (e.x - localX) * 0.055;
   const rdy = (e.y - localY) * 0.055;
   if (Math.hypot(rdx, rdy) <= mapR - 4) {
    c.fillStyle = e.kind === 'hero' ? '#38bdf8' : e.typeId.startsWith('boss_') ? '#f59e0b' : '#ef4444';
    c.fillRect(mapX + rdx - 1.5, mapY + rdy - 1.5, 3, 3);
   }
  }
  c.fillStyle = '#22c55e';
  c.beginPath();
  c.arc(mapX, mapY, 3, 0, TAU);
  c.fill();
  c.restore();

  // Mode badge in top corner
  c.save();
  c.fillStyle = '#0c121bd0';
  c.strokeStyle = '#38bdf8';
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(16, 16, 180, 28, 4);
  c.fill();
  c.stroke();
  c.fillStyle = '#38bdf8';
  c.font = 'bold 12px EchoesSans';
  c.fillText('第一人称视角 · FPV [V]', 24, 35);
  c.restore();
 }

 drawLockOnReticle(cx:number,cy:number,radius:number,age:number,duration=1.0,options?:LockOnReticleOptions):void{
  drawLockOnExecutionReticle(this.ctx,cx,cy,radius,age,duration,options);
 }

 drawSniperLaserSight(sourceX:number,sourceY:number,targetX:number,targetY:number,age:number,duration=1.2,options?:SniperLaserSightOptions):void{
  drawSniperTrackingLaserSight(this.ctx,sourceX,sourceY,targetX,targetY,age,duration,options);
 }

 drawFloorSpikePit(cx:number,cy:number,radius:number,age:number,duration=1.4,options?:SpikePitOptions):void{
  drawCollapsingSpikePit(this.ctx,cx,cy,radius,age,duration,options);
 }

 drawMagneticVortexField(cx:number,cy:number,radius:number,age:number,duration=2.0,options?:MagneticVortexOptions):void{
  drawMagneticVortex(this.ctx,cx,cy,radius,age,duration,this.t,options);
 }

 drawShockTrooperTrail(startX:number,startY:number,curX:number,curY:number,dir:number,trailLength:number,age:number,life=0.8,options?:ShockTrooperTrailOptions):void{
  drawShockTrooperChargingTrail(this.ctx,startX,startY,curX,curY,dir,trailLength,age,life,options);
 }
}
