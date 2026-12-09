import * as T from 'three';

// Palette UVs provide the authored colours. Layer patina in bind-pose space so
// pores and hairline fractures stay on the skin while bones animate.
export function weatherBone(m:T.MeshStandardMaterial) {
  m.roughness=.82;
  m.onBeforeCompile = s=>{
    s.vertexShader='varying vec3 vIvory;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvIvory=position;');
    s.fragmentShader='varying vec3 vIvory;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=vIvory*22.; float vein=abs(sin(p.y*1.5+p.x*.75+1.2*sin(p.x+p.z)+.35*sin(p.x*3.)));
      float fissure=1.-smoothstep(.035,.13+fwidth(vein),vein);
      float age=.5+.5*sin(p.y*.37+p.z*.8)*cos(p.x*.52-p.z*.6);
      diffuseColor.rgb *= mix(vec3(.59,.46,.34),vec3(1.14,1.06,.9),age)*(1.-.34*fissure);
    `);
  };
}
const crownGeo = (()=>{
  const p:number[]=[], idx:number[]=[]; const count=36;
  for(let i=0;i<count;i++){
    const a=i*Math.PI*2/count, tooth=i%3===1;
    const top=tooth ? (i===7?.19:.44+Math.sin(a*3)*.10) : .11;
    for(const [r,h] of [[1,0],[1.03,.1],[tooth?1.09:1.02,top+.1],[.91,top+.1],[.92,0]])p.push(Math.cos(a)*r,h,Math.sin(a)*r);
    for(let j=0;j<4;j++){const l=i*5+j,r=(i+1)%count*5+j;idx.push(l,l+1,r,r,l+1,r+1);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
})();
const brass = new T.MeshStandardMaterial({color:0xc99142,metalness:.74,roughness:.32,side:T.DoubleSide});
const ruby = new T.MeshStandardMaterial({color:0x7e1013,emissive:0xf3290e,emissiveIntensity:1.4,metalness:.3,roughness:.2});
const gemGeo=new T.OctahedronGeometry(.145);
export function crownKing(root:T.Object3D, bounds:T.Box3){
  const h=bounds.max.y-bounds.min.y, crown=new T.Group();
  const band=new T.Mesh(crownGeo,brass);band.castShadow=true;crown.add(band);
  for(let i=0;i<6;i++){const a=i*Math.PI/3;const gem=new T.Mesh(gemGeo,ruby);gem.position.set(Math.sin(a)*1.02,.14,Math.cos(a)*1.02);crown.add(gem);}
  crown.position.set(0,bounds.max.y-h*.07,0);crown.scale.set(h*.19,h*.31,h*.18);root.add(crown);
  root.updateMatrixWorld(true);root.getObjectByName('head')?.attach(crown);
}
