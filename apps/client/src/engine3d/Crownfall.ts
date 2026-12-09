import * as T from 'three';

// A ridged, double-edged ceremonial blade. Core and edge use different
// materials so the silhouette stays legible against the molten ground.
const blade=new T.BufferGeometry();
blade.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.105,.33,0,0,.39,.045,.105,.33,0,0,.39,-.045,-.085,.86,0,0,.92,.045,.085,.86,0,0,.92,-.045],3));
blade.setIndex([0,2,1,0,3,2,0,4,3,0,1,4,1,2,5,5,2,6,2,3,7,2,7,6,3,4,7,7,4,8,4,1,5,4,5,8]);blade.computeVertexNormals();
const steel=new T.MeshStandardMaterial({color:0xffddad,metalness:.82,roughness:.19,emissive:0xdd570c,emissiveIntensity:.65,side:T.DoubleSide});
const bronze=new T.MeshStandardMaterial({color:0xd59339,roughness:.28,metalness:.8});
const guard=new T.BoxGeometry(.47,.055,.075), handle=new T.CylinderGeometry(.027,.034,.21,8);
const ground = new T.PlaneGeometry(2,2);
const frag=`varying vec2 v; uniform float time;
void main(){vec2 p=v*2.-1.;float r=length(p);float a=atan(p.y,p.x);float glow=0.;
 for(int i=0;i<7;i++){float t=float(i)*6.2831853/7.;float q=time-.32-float(i)*.09;vec2 d=vec2(cos(t),sin(t));float along=dot(p,d);float across=dot(p,vec2(-d.y,d.x));float jag=.018*sin(along*52.+t)*sin(along*16.)+.008*sin(along*105.);
 float path=abs(across-jag);float hot=exp(-path*175.)+.34*exp(-path*46.);glow+=hot*smoothstep(0.,.15,along)*(1.-smoothstep(.68,.97,along))*smoothstep(-.04,.08,q-max(0.,.7-along)*.26);}
 float wave=exp(-abs(r-(time-.36)*1.65)*50.)*(1.-smoothstep(.8,1.,r));
 float rim=exp(-abs(r-.88)*110.)*(.45+.55*pow(abs(cos(7.*a)),6.));float fade=(1.-smoothstep(2.3,4.5,time))*smoothstep(0.,.18,time);
 vec3 fire=mix(vec3(1.,.13,.008),vec3(1.,.81,.32),clamp(glow,0.,1.));gl_FragColor=vec4(fire*2.1,clamp((glow+wave*.8+rim*.48)*fade,0.,1.));}`;
const vertex='varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
export class Crownfall {
  root=new T.Group(); elapsed=0; private blades:T.Group[]=[];
  private ashMat=new T.ShaderMaterial({uniforms:{clock:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`uniform float clock;attribute vec3 velocity;varying float life;
    void main(){float t=max(0.,clock-position.y);life=smoothstep(0.,.08,t)*(1.-smoothstep(.4,1.15,t)); vec3 p=vec3(position.x,3.,position.z)+velocity*t;p.y-=62.*t*t;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(1800./-mv.z,1.,9.);}`,fragmentShader:`varying float life;void main(){vec2 xy=(gl_PointCoord-.5)*2.;gl_FragColor=vec4(2.,.61,.09,life*max(0.,1.-dot(xy,xy)));}`});
  private ashGeo=new T.BufferGeometry();
  private seal=new T.ShaderMaterial({uniforms:{time:{value:0}},vertexShader:vertex,fragmentShader:frag,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  constructor(x:number,z:number,private radius:number){
    this.root.position.set(x,0,z);const scar=new T.Mesh(ground,this.seal);scar.rotation.x=-Math.PI/2;scar.scale.setScalar(radius);scar.position.y=2.3;this.root.add(scar);
    const pos=[],vel=[];for(let i=0;i<196;i++){const a=(i%7)*Math.PI*2/7,t=(i*.618034)%1,r=radius*(.12+.68*t);pos.push(Math.cos(a)*r,.32+(i%7)*.09+t*.24,Math.sin(a)*r);vel.push(15*Math.sin(i),65+70*t,15*Math.cos(i));}this.ashGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));this.ashGeo.setAttribute('velocity',new T.Float32BufferAttribute(vel,3));const ash=new T.Points(this.ashGeo,this.ashMat);ash.frustumCulled=false;this.root.add(ash);
    for(let i=0;i<7;i++){const a=i*Math.PI*2/7;const g=new T.Group();const edge=new T.Mesh(blade,steel),hilt=new T.Mesh(guard,bronze),grip=new T.Mesh(handle,bronze);hilt.position.y=.88;grip.position.y=1;g.add(edge,hilt,grip);g.rotation.set(.16*Math.cos(a),a+.5,-.16*Math.sin(a));g.position.set(Math.cos(a)*radius*.73,145,Math.sin(a)*radius*.73);this.root.add(g);this.blades.push(g);}this.update(0);
  }
  update(dt:number){this.elapsed+=dt;this.seal.uniforms.time.value=this.elapsed;this.ashMat.uniforms.clock.value=this.elapsed;
    this.blades.forEach((g,i)=>{const t=this.elapsed-i*.09;const fall=T.MathUtils.clamp((t-.13)/.25,0,1);const shrink=1-T.MathUtils.smoothstep(t,1.25,1.78);g.visible=t>=0&&shrink>0;g.position.y=(1-fall*fall)*this.radius*.67-5;g.scale.setScalar(75*T.MathUtils.smoothstep(t,0,.12)*shrink);});return this.elapsed<4.5;
  }
  dispose(){this.root.removeFromParent();this.seal.dispose();this.ashGeo.dispose();this.ashMat.dispose();}
}
