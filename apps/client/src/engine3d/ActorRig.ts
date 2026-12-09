import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {engraved} from './RelicMaterials';
import {lodgeShield} from './Heraldry';
import {weatherBone} from './Ossuary';
const models:Record<string,string>={
 hero_warrior:'plate-armour-knight',adv_paladin:'knight-commander',adv_berserker:'ronin',hero_ranger:'samurai-archer',adv_starfall:'samurai-archer',adv_windwalker:'kunoichi',hero_mage:'storm-sorcerer',adv_abyssal_warlock:'shadow-warlock',adv_lunar_priest:'frost-mage',hero_taoist:'archmage',adv_jade_oracle:'crystal-seer',hero_assassin:'ninja',adv_nightblade:'shadow-ninja',hero_reaver:'samurai-warrior',adv_ember_marshal:'samurai-general',
 enemy_skeleton_swordsman:'skeleton-warrior',enemy_putrid_archer:'skeleton-archer',enemy_bone_shieldguard:'skeleton-knight',enemy_charger_brute:'cave-troll',enemy_burst_spore_bug:'beasts/bat',enemy_proliferate_slime:'beasts/ghost',enemy_priest_healer:'skeleton-mage',enemy_summon_weaver:'goblin-shaman',enemy_sniping_wraith:'hooded-spectre',enemy_berserk_wolf:'beasts/wolf',enemy_frenzy_stalker:'beasts/wolf',enemy_frenzy_hound:'beasts/wolf',enemy_molten_forgeling:'lava-demon',enemy_sting_jelly:'beasts/ghost',enemy_briar_maiden:'ghost-lady',enemy_shadow_lurker:'shadow-demon',boss_dark_fairy:'bat-winged-fiend',boss_abyssal_colossus:'demon-warlord',boss_king_of_bones:'skeleton-king',boss_echo_matriarch:'ghost-lady'};
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),cache=new Map<string,Promise<GLTF>>();
function asset(path:string){let p=cache.get(path);if(!p){p=loader.loadAsync(`/models/${path}`).catch(err=>{cache.delete(path);throw err;});cache.set(path,p);}return p;}
const filePath=(file:string)=>(file.includes('/')?file:'knights/'+file)+'.glb';
export const hasRig=(id:string)=>Object.prototype.hasOwnProperty.call(models,id);
const swordRigs=new Set(['plate-armour-knight','knight-commander','ninja','shadow-ninja','samurai-warrior','samurai-general','ronin']);
export function warmActors(ids:string[]){
 const files=ids.filter(hasRig).map(id=>models[id]);
 return Promise.allSettled([...new Set(files)].map(file=>asset(filePath(file))).concat(files.some(file=>swordRigs.has(file))?[asset('loot/longsword.glb')]:[]));
}
// The anatomical rigs contain individually modelled ribs, vertebrae and fingers.
// Bake immobile descendants into their nearest animated joint once, not per spawn.
const rigidTemplates=new WeakMap<T.Object3D,T.Group>();
function rigidTemplate(scene:T.Group){const cached=rigidTemplates.get(scene);if(cached)return cached;
 scene.updateMatrixWorld(true);const out=new T.Group();const groups=new Map<T.Object3D,Map<T.Material,T.BufferGeometry[]>>();
 function visit(n:T.Object3D,parent:T.Object3D,ownerWorld:T.Matrix4){
  if(/^(Pelvis|Chest|Skull|(?:Left|Right)_(?:Upper_Arm|Forearm|Thigh|Shin))$/.test(n.name)){
   const g=new T.Group();g.name=n.name;new T.Matrix4().copy(ownerWorld).invert().multiply(n.matrixWorld).decompose(g.position,g.quaternion,g.scale);parent.add(g);parent=g;ownerWorld=n.matrixWorld;
  }
  if(n instanceof T.Mesh){const geom=n.geometry.clone().applyMatrix4(ownerWorld.clone().invert().multiply(n.matrixWorld));const bin=groups.get(parent)??new Map<T.Material,T.BufferGeometry[]>();const list=bin.get(n.material)??[];list.push(geom);bin.set(n.material,list);groups.set(parent,bin);}
  n.children.forEach(c=>visit(c,parent,ownerWorld));
 }
 visit(scene,out,new T.Matrix4());for(const [owner,bin] of groups)for(const [mat,parts] of bin){const g=mergeGeometries(parts);if(g)owner.add(new T.Mesh(g,mat));parts.forEach(p=>p.dispose());}rigidTemplates.set(scene,out);return out;
}
export async function actorRig(id:string,height:number){
 const file=models[id],src=await asset(filePath(file)),rigid=file.startsWith('skeleton-');const root=rigid?rigidTemplate(src.scene).clone():clone(src.scene);
 if(swordRigs.has(file)){
  // A missing accessory must not replace the whole hero with a fallback.
  const weapon=await asset('loot/longsword.glb').catch(()=>undefined);
  if(weapon){const sword=weapon.scene.clone();sword.scale.setScalar(file.includes('ninja')?.62:1.04);sword.rotation.set(1.05,0,-.38);sword.position.y=-.045;root.getObjectByName('Hand_R')?.add(sword);}
 }
 if(id==='hero_warrior'||id==='adv_paladin')lodgeShield(root,id==='adv_paladin');
 const materials=new Map<T.Material,T.Material>(),flash=new T.Color(0xc67045);
 const emissive=new Map<T.MeshStandardMaterial,T.Color>();
 function style(orig:T.Material):T.Material{
  const cached=materials.get(orig);if(cached)return cached;
  const m=orig.clone();materials.set(orig,m);
  m.onBeforeCompile=orig.onBeforeCompile;m.customProgramCacheKey=orig.customProgramCacheKey;
  if(m.opacity===0){m.opacity=1;m.transparent=false;}
  if(m instanceof T.MeshStandardMaterial){
   if(/plate|mail|iron|gilt|gold|steel/i.test(m.name)){
    m.roughness=T.MathUtils.clamp(m.roughness,.34,.68);
    engraved(m,.70,/mail/i.test(m.name)?8.9:4.7);
   }
   if(rigid&&/^(Bone|Teeth|Cartilage)$/.test(m.name))weatherBone(m);
   if(/cloth|fur/i.test(m.name)){m.roughness=Math.max(.69,m.roughness);m.metalness=Math.min(.09,m.metalness);m.color.multiplyScalar(.83);}
   if(id==='adv_starfall')m.color.lerp(new T.Color(0xaecaf9),.25);
   emissive.set(m,m.emissive.clone());
  }
  return m;
 }
 root.traverse(n=>{if(!(n instanceof T.Mesh))return;n.castShadow=true;n.receiveShadow=true;n.material=Array.isArray(n.material)?n.material.map(style):style(n.material);});
 const box=new T.Box3().setFromObject(root);const size=height/Math.max(.1,box.max.y-box.min.y);root.scale.setScalar(size);root.position.y=-box.min.y*size;
 const mixer=new T.AnimationMixer(root);const clips=new Map(src.animations.map(c=>[c.name.split('|').pop()!,c]));let action:T.AnimationAction|undefined;
 const joint=(...names:string[])=>{const node=names.map(n=>root.getObjectByName(n)).find(Boolean);return node?{node,rest:node.quaternion.clone()}:null;};
 const chest=joint('Chest'),right=joint('Right_Upper_Arm','UpperArm_R'),left=joint('Left_Upper_Arm','UpperArm_L'),hips=joint('Pelvis','Hips'),head=joint('Skull','Head'),legL=joint('Left_Thigh'),legR=joint('Right_Thigh');
 const rot=new T.Quaternion(),euler=new T.Euler();function tilt(j:ReturnType<typeof joint>,x:number,y=0,z=0){if(j)j.node.quaternion.copy(j.rest).multiply(rot.setFromEuler(euler.set(x,y,z)));}
 let clock=0,attackT=0,wasSwing=false,fall=0;
 function update(dt:number,moving=false,swing=false,dead=false,hit=false){clock+=dt;fall=T.MathUtils.damp(fall,dead?1:0,8,dt);if(swing&&!wasSwing)attackT=.34;attackT=Math.max(0,attackT-dt);wasSwing=swing;
  const gait=Math.sin(clock*9.5),strike=Math.sin(Math.PI*(1-attackT/.34));
  if(!rigid){const names=dead?['Death','Survey']:moving?['Run','Fast_Flying','Bat_Flying']:['Idle','Flying_Idle','Bat_Flying','Survey'];const clip=names.map(n=>clips.get(n)).find(Boolean)??src.animations[0];if(clip){const next=mixer.clipAction(clip);if(next!==action){action?.fadeOut(.12);next.reset().fadeIn(.12).play();action=next;}mixer.update(dt);}}
  if(rigid){tilt(legL,moving?gait*.5:0);tilt(legR,moving?-gait*.5:0);tilt(left,moving?-gait*.22:-.08);tilt(head,Math.sin(clock*1.5)*.025);tilt(chest,.04*Math.sin(clock*2.4),moving?.065*gait:0);}
  if(rigid||attackT>0){tilt(right,-.16-strike*1.1,0,-strike*.36);if(attackT>0)tilt(chest,-.12*strike,.52*strike);}
  if(dead)tilt(hips,-fall*1.4);if(rigid&&hips&&!dead)tilt(hips,0,0,moving?gait*.045:0);
  for(const [mat,base] of emissive){mat.emissive.copy(base);if(hit)mat.emissive.lerp(flash,.38);}
 }
 update(0);return {root,update,dispose(){mixer.stopAllAction();mixer.uncacheRoot(root);root.removeFromParent();const skins=new Set<T.Skeleton>();root.traverse(n=>{if(n instanceof T.SkinnedMesh)skins.add(n.skeleton);});skins.forEach(s=>s.dispose());materials.forEach(m=>m.dispose());}};
}
const lootFiles:Record<string,[string,number]>={drop_gold:['gold-coin-pile',14],drop_exp:['gem-set',16],drop_ember:['elixir-vial',14],drop_heal:['health-potion',17],drop_chest:['treasure-chest',38],drop_crate:['treasure-chest',27]};
export function attachLoot(id:string,group:T.Group){const item=lootFiles[id];if(!item)return;return asset('loot/'+item[0]+'.glb').then(src=>{const mesh=src.scene.clone(),box=new T.Box3().setFromObject(mesh),size=box.getSize(new T.Vector3());const s=item[1]/Math.max(size.x,size.y,size.z);mesh.scale.setScalar(s);mesh.position.set(-(box.max.x+box.min.x)*s*.5,-box.min.y*s,-(box.max.z+box.min.z)*s*.5);const pivot=new T.Group();pivot.add(mesh);mesh.traverse(n=>{if(n instanceof T.Mesh)n.castShadow=true;});group.add(pivot);return pivot;});}
export type ActorRig=Awaited<ReturnType<typeof actorRig>>;
export function cemeteryProp(parent:T.Object3D,name:string,width:number,x:number,z:number,yaw:number,y=0){const anchor=new T.Group();anchor.position.set(x,y,z);anchor.rotation.y=yaw;parent.add(anchor);void asset(`necropolis/${name}.gltf`).then(src=>{const prop=src.scene.clone();const box=new T.Box3().setFromObject(prop),s=width/Math.max(box.max.x-box.min.x,box.max.z-box.min.z);prop.scale.setScalar(s);prop.position.set(-(box.max.x+box.min.x)*s/2,-box.min.y*s,-(box.max.z+box.min.z)*s/2);prop.traverse(n=>{if(n instanceof T.Mesh){n.castShadow=true;n.receiveShadow=true;}});anchor.add(prop);}).catch(console.warn);}
