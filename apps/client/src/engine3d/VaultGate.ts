import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
let master:T.Group|undefined;
function makeGate(){
 const root=new T.Group(),loader=new T.TextureLoader();const tex=(k:string)=>{const t=loader.load(`/models/scans/vault-${k}.jpg`);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(k==='Diffuse')t.colorSpace=T.SRGBColorSpace;return t;};
 const stone=new T.MeshStandardMaterial({map:tex('Diffuse'),normalMap:tex('nor_gl'),roughnessMap:tex('Rough'),color:0xa3a8a5,roughness:.88});
 const iron=new T.MeshStandardMaterial({color:0x6e6660,metalness:.76,roughness:.38});const bronze=new T.MeshStandardMaterial({color:0xaa8652,metalness:.74,roughness:.31});
 const buckets=new Map<T.Material,T.BufferGeometry[]>();const add=(g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,rz=0)=>{let geom=g.index?g.toNonIndexed():g;geom.rotateZ(rz);geom.translate(x,y,z);
 if(m===stone){const p=geom.getAttribute('position'),n=geom.getAttribute('normal'),uv=geom.getAttribute('uv');for(let i=0;i<p.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));uv.setXY(i,(a>c?p.getZ(i):p.getX(i))/66,(b>Math.max(a,c)?p.getZ(i):p.getY(i))/66);}}
 const list=buckets.get(m)??[];list.push(geom);buckets.set(m,list);if(geom!==g)g.dispose();};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,m=stone)=>add(new T.BoxGeometry(w,h,d),m,x,y,z);
 const shaft=(x:number,y:number,z:number,r:number,h:number,rt=r,m=stone)=>add(new T.CylinderGeometry(rt,r,h,10),m,x,y+h*.5,z);
 for(const x of [-140,-63,63,140]){
 const outer=Math.abs(x)>100;const h=outer?118:86;
 box(x,5,0,41,10,44);box(x,13,0,35,7,39);box(x,h*.5+14,0,27,h,31);
 for(const dx of [-13,13])for(const dz of [-12,14])shaft(x+dx,12,dz,4.2,h+5,3.5);
 for(const yy of [22,h*.6,h+10,h+18])box(x,yy,0,34,4,38);shaft(x,h+19,0,17,18,10);shaft(x,h+37,0,10,32,1.4);shaft(x,h+65,0,2,9,0,bronze);
 }
 // Segmented lancet arches: two offset circular arcs meet at a pointed apex.
 for(const [cx,rad,spring] of [[0,62,87],[-102,36,70],[102,36,70]])for(const sign of [-1,1]){
 for(let i=0;i<12;i++){
 const lo=i*Math.PI/36+.003,hi=(i+1)*Math.PI/36-.003; const sh=new T.Shape();
 const point=(angle:number,d:number)=>new T.Vector2(cx+sign*(Math.cos(angle)*(2*rad+d)-rad),spring+Math.sin(angle)*(2*rad+d));
 const a=point(lo,0),b=point(hi,0),c=point(hi,9),d=point(lo,9);sh.moveTo(a.x,a.y);sh.lineTo(b.x,b.y);sh.lineTo(c.x,c.y);sh.lineTo(d.x,d.y);sh.closePath();
 add(new T.ExtrudeGeometry(sh,{depth:25,bevelEnabled:true,bevelSize:.65,bevelThickness:.55,bevelSegments:1}),stone,0,0,-12.5);
 }
 }
 // Wrought iron gates hang in the side bays only, leaving the center aisle clear.
 for(const x of [-102,102]){for(let k=-3;k<=3;k++){const h=62+(3-Math.abs(k))*9;box(x+k*8,h/2,-2,1.3,h,2,iron);shaft(x+k*8,h,-2,2.2,6,0,bronze);}box(x,30,-1,61,2.1,3,iron);box(x,53,-1,61,1.8,3,iron);}
 const cloth=new T.MeshStandardMaterial({color:0x732321,side:T.DoubleSide,roughness:.96});
 for(const x of [-138,138]){const g=new T.PlaneGeometry(21,49,10,18),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const u=p.getX(i)/21,v=p.getY(i);p.setZ(i,2.4*Math.sin(u*14)+.9*Math.sin(v*.15+u*4));p.setY(i,v+Math.max(0,-v-16)*Math.abs(u)*1.8);}g.computeVertexNormals();add(g,cloth,x,87,18);box(x,114,19,31,2,3,bronze);add(new T.TorusGeometry(4.2,.8,5,18),bronze,x,99,21);}
 for(const [m,gs] of buckets){const geom=mergeGeometries(gs);const mesh=new T.Mesh(geom,m);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);gs.forEach(g=>g.dispose());}return root;
}
export function vaultGate(parent:T.Object3D,x:number,z:number,scale=1){master??=makeGate();const g=master.clone();g.position.set(x,0,z);g.scale.setScalar(scale);parent.add(g);}
