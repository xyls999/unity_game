import * as T from 'three';
const maps=new Map<string,T.Texture>();
function scan(name:string){let m=maps.get(name);if(!m){m=new T.TextureLoader().load(`/models/scans/steel-${name}.jpg`);m.wrapS=m.wrapT=T.RepeatWrapping;m.anisotropy=4;if(name==='Diffuse')m.colorSpace=T.SRGBColorSpace;maps.set(name,m);}return m;}
// Bind-space triplanar detail: no stretched atlas pixels or crawling noise when animated.
export function engraved(m:T.MeshStandardMaterial,strength:number,scale:number){
 const grain=scan('Diffuse'),rough=scan('Rough'),normal=scan('nor_gl');
 m.onBeforeCompile=s=>{s.uniforms.grainMap={value:grain};s.uniforms.rMap={value:rough};s.uniforms.nMap={value:normal};
 s.vertexShader='varying vec3 relicP; varying vec3 relicN;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nrelicP=position*${scale.toFixed(3)};relicN=normal;`);
 s.fragmentShader=`varying vec3 relicP; varying vec3 relicN;uniform sampler2D grainMap,rMap,nMap;vec4 relief(sampler2D t){vec3 w=pow(abs(relicN)+.001,vec3(4.));w/=dot(w,vec3(1.));return texture2D(t,relicP.yz)*w.x+texture2D(t,relicP.xz)*w.y+texture2D(t,relicP.xy)*w.z;}\n`+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat grain=dot(relief(grainMap).rgb,vec3(.3,.55,.15));
float oxidation=smoothstep(.13,.36,grain);
float groove=1.-smoothstep(.035,.10,abs(sin(relicP.x*145.+relicP.y*17.+sin(relicP.z*22.)*.51)));
diffuseColor.rgb*=mix(vec3(.64,.59,.54),vec3(1.07,1.05,1.01),oxidation*${strength.toFixed(2)}+.37)*(1.-.11*groove);`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.72+.81*relief(rMap).g)+groove*.09,.24,.93);`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\nnormal=normalize(normal+vec3((relief(nMap).xy-.5)*.23,0.));`);};
 m.customProgramCacheKey=()=>`relic-${scale}-${strength}`;
}
