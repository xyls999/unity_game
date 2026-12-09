import * as T from 'three';
import {actorRig,type ActorRig} from './ActorRig';

const TAU=Math.PI*2;
const ease=(t:number)=>T.MathUtils.smoothstep(t,0,1);
const orbit=(r:number,a:number,y=0)=>new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);
const up=new T.Vector3(0,1,0);
const profiles={
  skl_ult_ranger_star_barrage: {hue:0x8ed7ff,seconds:4.5,kind:'arrow-rain',title:'星陨万箭狱'},
  skl_ult_mage_arcane_nova: {hue:0xb677ff,seconds:5,kind:'prism',title:'大招·奥术超新星'},
  skl_ult_tao_guardian: {hue:0x61efbd,seconds:7,kind:'guardian',title:'敕令·镇魂使'},
  skl_ult_assassin_eclipse: {hue:0xfc7ec3,seconds:1.35,kind:'eclipse',title:'残月·无间斩'},
  skl_ult_reaver_pyre: {hue:0xff562c,seconds:5,kind:'cracks',title:'赤狱·焚城'},
  skl_ult_paladin_bastion: {hue:0xffcb7e,seconds:2.75,kind:'bastion',title:'圣誓·降盾'},
  skl_ult_berserker_stampede: {hue:0xff553d,seconds:1.15,kind:'stampede',title:'荒血·三重裂阵'},
  skl_ult_windwalker_gale: {hue:0x9efcc9,seconds:2.05,kind:'gale',title:'岚矢·贯风走廊'},
  skl_ult_starfall_comet: {hue:0x71b6ff,seconds:1.65,kind:'comet',title:'星坠·彗核'},
  skl_ult_lunar_refuge: {hue:0xc9f1ff,seconds:5,kind:'refuge',title:'月祷·静海'},
  skl_ult_abyssal_rift: {hue:0xab64de,seconds:4,kind:'rift',title:'渊触·噬界'},
  skl_ult_jade_procession: {hue:0x98ffc5,seconds:3.6,kind:'jade',title:'玉箓·三坛渡厄'},
  skl_ult_night_verdict: {hue:0xd69cff,seconds:.95,kind:'verdict',title:'夜判·一线封喉'},
  skl_ult_ember_furnace: {hue:0xffa839,seconds:4.6,kind:'furnace',title:'焚天·炼狱熔冠'},
} as const;
export const ultimateProfile=(id:string)=>profiles[id as keyof typeof profiles];
export interface UltimateAim {dirX?:number;dirY?:number;length?:number;width?:number;durationSec?:number}

export class SpellTheatre {
  readonly root=new T.Group();
  private readonly stage=new T.Group();
  private readonly shapes:T.BufferGeometry[]=[];
  private readonly paints:T.Material[]=[];
  private readonly animation:((age:number)=>void)[]=[];
  private spirit?:ActorRig;
  private finished=false;
  private age=0;
  private readonly duration:number;
  private readonly hue:T.Color;
  private readonly metal:T.MeshStandardMaterial;
  private readonly glow:T.MeshBasicMaterial;
  private readonly follow?:()=>T.Vector3|undefined;
  constructor(x:number,z:number,r:number,id:string,aim:UltimateAim,follow:()=>T.Vector3|undefined){
    const profile=ultimateProfile(id);
    this.duration=aim.durationSec??profile.seconds;
    this.hue=new T.Color(profile.hue);
    this.root.position.set(x,0,z);
    this.root.name=`ultimate:${profile.kind}`;
    this.stage.rotation.y=Math.atan2(-(aim.dirY??0),aim.dirX??1);
    this.root.add(this.stage);
    this.metal=new T.MeshStandardMaterial({color:this.hue.clone().lerp(new T.Color(0xeaddc9),.35),metalness:.62,roughness:.27,emissive:this.hue,emissiveIntensity:.55,flatShading:true});
    this.glow=this.paint(.79);
    this.paints.push(this.metal);
    const scale=Math.min(320,r);
    switch(profile.kind){
      case 'arrow-rain': this.arrowRain(scale);break;
      case 'prism': this.prism(scale);break;
      case 'guardian': this.guardian(scale);break;
      case 'eclipse': this.eclipse(scale);break;
      case 'cracks': this.cracks(scale);break;
      case 'bastion': this.bastion(scale);break;
      case 'stampede': this.stampede(aim.length??r);break;
      case 'gale': this.gale(aim.length??r,aim.width??108);break;
      case 'comet': this.comet(scale);break;
      case 'refuge': this.refuge(scale);break;
      case 'rift': this.rift(scale);break;
      case 'jade': this.jade(scale);break;
      case 'verdict': this.verdict(aim.length??r);break;
      case 'furnace': this.follow=follow;this.furnace(scale);break;
    }
    this.update(0);
  }
  private paint(opacity:number){const m=new T.MeshBasicMaterial({color:this.hue.clone().multiplyScalar(1.55),transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});this.paints.push(m);return m;}
  private mesh(g:T.BufferGeometry,m:T.Material=this.metal){this.shapes.push(g);const obj=new T.Mesh(g,m);this.stage.add(obj);return obj;}
  private arc(r:number,tube:number,span=TAU,material=this.glow){return this.mesh(new T.TorusGeometry(r,tube,6,Math.ceil(16+span*8),span),material);}
  private floor(r:number,thick=1.2){const m=this.arc(r,thick);m.rotation.x=-Math.PI/2;m.position.y=3;return m;}
  private beam(a:T.Vector3,b:T.Vector3,width:number,mat:T.Material=this.glow){const d=b.clone().sub(a);const mesh=this.mesh(new T.CylinderGeometry(width*.16,width,d.length(),5),mat);mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(up,d.normalize());return mesh;}
  private shock(r:number,at:number,life:number,thick=2){const p=this.paint(0);const wave=this.arc(r,thick,TAU,p);wave.position.y=4;wave.rotation.x=-Math.PI/2;this.animation.push(t=>{const k=(t-at)/life;wave.visible=k>0&&k<1;wave.scale.setScalar(.08+ease(k)*.92);p.opacity=(1-ease(k))*.77;});}
  private runes(count:number,r:number,height:number){for(let i=0;i<count;i++){const a=i*TAU/count;const mark=this.mesh(new T.OctahedronGeometry(4.2),this.glow);mark.position.copy(orbit(r,a,height));mark.scale.set(.55,1.95,.55);this.animation.push(t=>{mark.position.y=height+Math.sin(t*3.5+i)*4;mark.rotation.y=t*.7+a;});}}
  private arrowRain(r:number){
    for(let i=0;i<22;i++){const a=i*2.39996;const p=orbit(r*(.15+.81*Math.sqrt(i/22)),a);const shaft=this.beam(new T.Vector3(0,0,0),new T.Vector3(19,61,4),1.9);shaft.material=this.metal;const tail=this.beam(new T.Vector3(20,61,4),new T.Vector3(34,104,7),2.7);
      this.animation.push(t=>{const k=t-i*.072;const h=Math.max(0,204-820*k);for(const [m,offset] of [[shaft,0],[tail,64]] as const){m.visible=k>0&&k<2.8;m.position.set(p.x+h*.28+offset*.31,h+30+offset,p.z);m.scale.setScalar(1-ease((k-1.95)/.85));}});
    }
    this.shock(r,.48,.75);this.shock(r,1.35,.8,1);
  }
  private prism(r:number){
    const heart=this.mesh(new T.IcosahedronGeometry(23,0));const cage=this.mesh(new T.IcosahedronGeometry(41,1),new T.MeshBasicMaterial({wireframe:true,transparent:true,opacity:.75,color:this.hue,blending:T.AdditiveBlending,depthWrite:false}));this.paints.push(cage.material);
    const nodes=Array.from({length:6},()=>this.mesh(new T.OctahedronGeometry(9)));
    const p=this.floor(r*.98,.75);p.visible=false;
    this.animation.push(t=>{heart.position.y=65+8*Math.sin(t*3);heart.rotation.set(t*.9,t*1.7,t*.4);heart.scale.setScalar(.70+.30*Math.sin(t*4)**2);cage.position.copy(heart.position);cage.rotation.set(-t*.9,t*.45,t*.6);nodes.forEach((n,i)=>{n.position.copy(orbit(r*.58,i*TAU/6+t*.63,17+i%2*26));n.rotation.y=-t*2;});p.visible=t>.5;});
    for (const at of [.2,1.65,3.15])this.shock(r,at,.85);
  }
  private guardian(r:number){
    this.floor(r,1.7);this.runes(8,r*.85,12);
    for(let i=0;i<4;i++){const m=this.mesh(new T.BoxGeometry(8,29,2));m.position.copy(orbit(r*.68,i*TAU/4,20));this.animation.push(t=>{m.rotation.y=t*1.7;m.position.y=20+Math.sin(t*2.3+i)*7;});}
    void actorRig('enemy_berserk_wolf',70).then(rig=>{if(this.finished){rig.dispose();return;}this.spirit=rig;rig.root.traverse(n=>{if(n instanceof T.Mesh&&n.material instanceof T.MeshStandardMaterial){n.material.color.copy(this.hue);n.material.emissive.copy(this.hue);n.material.emissiveIntensity=.37;}});this.stage.add(rig.root);}).catch(console.warn);
    this.animation.push(t=>{if(this.spirit){this.spirit.root.rotation.y=Math.sin(t*1.35)*.85;this.spirit.update(.025,false,Math.sin(t*7)>.69);}});
    this.shock(r,.2,.6);
  }
  private eclipse(r:number){
    for(let i=0;i<3;i++){const blade=this.arc(r*(.60+i*.11),3.7,Math.PI*1.12);blade.position.y=20+i*7;this.animation.push(t=>{const k=(t-i*.13)/.65;blade.visible=k>0&&k<1;blade.rotation.set(-1.35+i*.36,t*.7,i*2.1+ease(k)*2.8);blade.scale.setScalar(.65+.45*ease(k));});}
    const moon=this.mesh(new T.CircleGeometry(24,40),this.paint(.37));moon.position.set(0,51,0);this.animation.push(t=>moon.scale.setScalar(1+ease(t/.22)-ease((t-.45)/.55)));
  }
  private cracks(r:number){
    const p=this.paint(.81);for(let i=0;i<6;i++){const a=i*TAU/6+.15;let old=orbit(0,a,3);for(let k=1;k<=5;k++){const next=orbit(r*k/5,a+Math.sin(i*3+k*5)*.12,3);this.beam(old,next,2.9,p);old=next;}
      const jet=this.mesh(new T.ConeGeometry(8,44,6),this.glow);jet.position.copy(orbit(r*.71,a,24));this.animation.push(t=>jet.scale.set(.7+Math.sin(t*11+i)*.21,.47+Math.sin(t*7+i)*.43,.7));}
    this.scheduler(p);this.shock(r,.12,.65,3);
  }
  private scheduler(m:T.MeshBasicMaterial){this.animation.push(t=>m.opacity=.43+.30*Math.sin(t*9)**2);}
  private bastion(r:number){
    const enamel=new T.MeshStandardMaterial({color:0x233749,emissive:0x3b2717,emissiveIntensity:.25,roughness:.42,metalness:.63});
    this.paints.push(enamel);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      const shield=new T.Shape();shield.moveTo(-18,24);shield.quadraticCurveTo(0,19,18,24);shield.lineTo(16,-6);shield.quadraticCurveTo(14,-17,0,-26);shield.quadraticCurveTo(-14,-17,-16,-6);shield.closePath();
      const id=new T.Group();this.stage.add(id);
      const brass=this.mesh(new T.ExtrudeGeometry(shield,{depth:2,bevelSize:1.65,bevelThickness:1.25,bevelSegments:2}));
      const face=this.mesh(new T.ExtrudeGeometry(shield,{depth:1,bevelSize:.7,bevelThickness:.55,bevelSegments:1}),enamel);face.scale.set(.84,.84,1);face.position.z=2.2;
      const stem=this.mesh(new T.BoxGeometry(3,25,1.4),this.metal);stem.position.z=4.2;
      const arm=this.mesh(new T.BoxGeometry(19,3,1.4),this.metal);arm.position.set(0,4,4.3);
      const stud=this.mesh(new T.OctahedronGeometry(3.25),this.glow);stud.position.set(0,4,5.5);
      id.add(brass,face,stem,arm,stud);id.rotation.y=Math.PI/2-a;id.position.copy(orbit(r*.83,a,32));
      this.animation.push(t=>{id.position.y=31+175*(1-ease((t-i*.08)/.36));id.visible=t>=i*.08;});
    }
    this.shock(r,.39,.7,3);this.floor(r,1.3);
  }
  private stampede(length:number){
    for(let i=0;i<3;i++){const m=this.arc(42+i*5,4.4,Math.PI*.78);m.rotation.z=-Math.PI*.39;this.animation.push(t=>{const k=(t-i*.145)/.43;m.visible=k>0&&k<1;m.position.set(length*ease(k),36,-8+i*8);m.rotation.y=.68-i*.62;m.scale.setScalar(.78+ease(k)*.22);});}
    for(const sign of [-1,1]){const m=this.beam(new T.Vector3(0,6,sign*21),new T.Vector3(length,6,sign*27),2.9);this.animation.push(t=>m.scale.x=(1-ease((t-.45)/.66)));}
  }
  private gale(length:number,width:number){
    for(let i=0;i<7;i++){const points=Array.from({length:38},(_,k)=>new T.Vector3(length*k/37,9+i*2+Math.sin(k*.26+i)*7,(i-3)*width/8+Math.sin(k*.38+i)*8));const m=this.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),42,1.2,4),this.glow);this.animation.push(t=>{m.position.z=Math.sin(t*7+i)*6;m.scale.x=ease(t/.28);});}
    for(let i=0;i<6;i++){const arrow=this.mesh(new T.ConeGeometry(5,37,5));arrow.rotation.z=-Math.PI/2;this.animation.push(t=>arrow.position.set(((t*.95+i*.15)%1)*length,18+i*3,(i-2.5)*width/8));}
  }
  private comet(r:number){
    const body=this.mesh(new T.DodecahedronGeometry(24,0));const halo=this.arc(31,3);const tail=this.mesh(new T.ConeGeometry(18,132,10,1,true),this.paint(.65));tail.rotation.z=-.63;
    this.animation.push(t=>{const k=ease(t/.72);body.position.set(-136*(1-k),245*(1-k)+12,0);body.rotation.set(t*3,t*6,t*3.2);halo.position.copy(body.position);halo.rotation.x=t*5;tail.position.copy(body.position).add(new T.Vector3(-37,58,0));tail.visible=t<.72;body.visible=t<.93;halo.visible=t<.8;});
    this.floor(r,1.1);this.shock(r,.72,.72,4.3);
  }
  private refuge(r:number){
    const veil=this.mesh(new T.SphereGeometry(r*.72,38,14,0,TAU,0,Math.PI/2),this.paint(.057));veil.position.y=3;
    const crown=this.arc(r*.57,1.6,Math.PI*1.16);crown.rotation.z=-.24;crown.position.y=r*.62;
    this.runes(13,r*.66,17);this.floor(r,1.2);
    this.animation.push(t=>{veil.scale.setScalar(.96+Math.sin(t*2.8)*.035);crown.rotation.y=t*.35;});
    for(const t of [.4,1.25,2.25,3.25,4.25])this.shock(r,t,.65,1.1);
  }
  private rift(r:number){
    const mouth=this.mesh(new T.CircleGeometry(r*.40,44),new T.MeshBasicMaterial({color:0x13091e,transparent:true,opacity:.88,depthWrite:false}));this.paints.push(mouth.material);mouth.rotation.x=-Math.PI/2;mouth.position.y=4;
    for(let i=0;i<6;i++){const a=i*TAU/6;const curve=new T.CatmullRomCurve3(Array.from({length:18},(_,k)=>{const u=k/17;return orbit(r*(.12+u*.79),a+u*2.35,5+80*Math.sin(u*Math.PI)**2);}));const m=this.mesh(new T.TubeGeometry(curve,31,2.2,5),this.glow);this.animation.push(t=>{m.rotation.y=-t*1.7;m.scale.setScalar(.85+.14*Math.sin(t*4.1+i*.4));});}
    this.shock(r,.15,1,.95);
  }
  private jade(r:number){
    for(let i=0;i<3;i++){const a=i*TAU/3, center=orbit(r*.56,a,8);const altar=this.mesh(new T.CylinderGeometry(12,21,16,6));altar.position.copy(center);const scroll=this.mesh(new T.BoxGeometry(11,20,1.8),this.glow);const c=this.arc(23,1.3);c.rotation.x=-Math.PI/2;c.position.copy(center).setY(22);this.animation.push(t=>{scroll.position.copy(center).setY(30+5*Math.sin(t*4+i));scroll.rotation.y=t*1.9+i;c.scale.setScalar(1+.2*Math.sin(t*7-i));});this.beam(center.clone().setY(10),orbit(r*.56,a+TAU/3,10),1.15);}
    for(const at of [.23,.84,1.90,2.95])this.shock(r,at,.55,1.35);
  }
  private verdict(length:number){
    const after=this.paint(.31);this.beam(new T.Vector3(0,12,0),new T.Vector3(length,12,0),6,after);
    const cut=this.beam(new T.Vector3(0,17,0),new T.Vector3(length,32,0),2.2);
    const flash=this.mesh(new T.OctahedronGeometry(9),this.glow);
    this.animation.push(t=>{const k=ease(t/.16);cut.scale.y=k;cut.position.x=k*length*.5;flash.position.set(k*length,17+k*15,0);flash.visible=t<.27;after.opacity=.52*(1-ease((t-.14)/.72));});
  }
  private furnace(r:number){
    this.floor(r,2.1);
    const crown=this.arc(r*.68,2.85,TAU);crown.rotation.x=-Math.PI/2;crown.position.y=34;
    for(let i=0;i<9;i++){const point=this.mesh(new T.ConeGeometry(6,24,5));this.animation.push(t=>{const a=i*TAU/9+t*2.25;point.position.copy(orbit(r*.68,a,44+Math.sin(t*5+i)*4));point.rotation.z=Math.sin(a)*.32;point.rotation.x=Math.cos(a)*.32;});}
    for(const at of [.22,1.23,2.24,3.25])this.shock(r,at,.63,2.8);
  }
  update(dt:number):boolean{
    this.age+=dt;
    const position=this.follow?.();if(position){this.root.position.x=position.x;this.root.position.z=position.z;}
    for(const animate of this.animation)animate(this.age);
    this.root.visible=this.age<this.duration;
    return this.root.visible;
  }
  dispose():void{this.finished=true;this.spirit?.dispose();this.root.removeFromParent();this.shapes.forEach(g=>g.dispose());this.paints.forEach(m=>m.dispose());}
}
