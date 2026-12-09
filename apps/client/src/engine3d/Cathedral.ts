import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
const gltf=new GLTFLoader(), models=new Map<string,Promise<T.Group>>();
const time={value:0};
export function cathedralTime(t:number){time.value=t;}
const plane=new T.PlaneGeometry(1,1);
const flame=new T.ShaderMaterial({uniforms:{time},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:`varying vec2 v;void main(){v=uv;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);center.xy+=position.xy*vec2(39.,49.);gl_Position=projectionMatrix*center;}`,fragmentShader:`varying vec2 v;uniform float time;void main(){float h=v.y;float x=(v.x-.5)*2.+.19*sin(10.*h-4.*time)+.09*sin(20.*h+3.*time);float f=(1.-h)*(1.-h)-abs(x);float g=smoothstep(-.18,.16,f)*smoothstep(0.,.1,h);g*=.77+.23*sin(v.y*26.-time*7.+sin(v.x*21.+time*3.)*1.7);vec3 c=mix(vec3(1.,.09,.008),vec3(1.,.84,.33),smoothstep(.0,.45,f));gl_FragColor=vec4(c*1.9,g);}`});
export function scan(parent:T.Object3D,id:string,x:number,z:number,width:number,yaw=0,y=0){
 const a=new T.Group();a.name='scan:'+id;a.position.set(x,y,z);a.rotation.y=yaw;parent.add(a);
 let pending=models.get(id);if(!pending){pending=gltf.loadAsync(`/models/scans/${id}/${id}.gltf`).then(g=>g.scene);models.set(id,pending);}
 void pending.then(src=>{const mesh=src.clone();const box=new T.Box3().setFromObject(mesh);const s=width/Math.max(box.max.x-box.min.x,box.max.z-box.min.z);mesh.scale.setScalar(s);mesh.position.set(-(box.max.x+box.min.x)*s*.5,-box.min.y*s,-(box.max.z+box.min.z)*s*.5);mesh.traverse(n=>{if(n instanceof T.Mesh){n.castShadow=true;n.receiveShadow=true;}});a.add(mesh);}).catch(console.warn);
 if(id==='stone_fire_pit'){const f=new T.Mesh(plane,flame);f.frustumCulled=false;f.position.y=23;a.add(f);const l=new T.PointLight(0xff682a,1250,230,1.65);l.position.y=28;a.add(l);}
}
export function wetStone(mat:T.MeshStandardMaterial){
 mat.onBeforeCompile=s=>{s.uniforms.rainTime=time;s.vertexShader='varying vec3 wStone;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nwStone=(modelMatrix*vec4(transformed,1.)).xyz;');
 s.fragmentShader=`varying vec3 wStone; uniform float rainTime; float wet(){vec2 p=wStone.xz*.014;return smoothstep(-.45,.4,sin(p.x+.85*sin(p.y))*cos(p.y*.8)+.36*sin(p.x*.37+p.y*1.4));}\n`+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.91,.95,1.),vec3(.39,.48,.55),wet());').replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,wet()*.74);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal),wet()*.63));');};
}
export function filmFinish(){return new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform sampler2D tDiffuse;void main(){vec3 c=texture2D(tDiffuse,v).rgb;float y=dot(c,vec3(.2126,.7152,.0722));float edge=smoothstep(.18,.76,length((v-.5)*vec2(.98,1.)));c=mix(vec3(y),c,1.09)*mix(vec3(.93,1.02,1.075),vec3(1.06,1.01,.95),smoothstep(.14,.78,y));gl_FragColor=vec4(c*(1.-.23*edge),1.);}`});}
