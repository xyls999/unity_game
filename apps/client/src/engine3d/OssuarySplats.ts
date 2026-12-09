import * as T from 'three';
import {scan} from './Cathedral';
import type {SparkRenderer, SplatMesh} from '@sparkjsdev/spark';

type Item = { file: string; fallback: string; x: number; z: number; scale: number; yaw: number; width: number };

/** Static decoration only. The server and mesh depth buffer still own the playable space. */
export class OssuarySplats {
  readonly root = new T.Group();
  private readonly fallback = new T.Group();
  private readonly haze = new T.Mesh(new T.PlaneGeometry(460,110),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`varying vec2 st;uniform float clock;
      float n(vec2 p){return sin(p.x+.5*sin(p.y))*cos(p.y)+.27*sin(p.x*2.7+p.y*2.3);}
      void main(){vec2 p=st*2.-1.;float t=clock*.19;
        float drift=n(vec2(p.x*5.+t,p.y*6.-t*.6))+.35*n(vec2(p.x*13.-t*.75,p.y*12.+t));
        float offset=(p.y+.48+.13*drift)*3.1;
        float band=exp(-offset*offset);
        float opacity=band*(1.-smoothstep(.28,1.,abs(p.x)))*(.055+.063*smoothstep(-.18,.85,drift));
        gl_FragColor=vec4(.19,.31,.46,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  private splats: SplatMesh[] = [];
  private spark?: SparkRenderer;
  private disposed = false;
  private ticket = 0;
  readonly enabled: boolean;
  constructor(private scene: T.Scene, private renderer: T.WebGLRenderer) {
    const flags = new URLSearchParams(location.search);
    this.enabled = !flags.has('lite') && flags.get('splats') !== '0';
    this.root.name = 'Ossuary Gaussian scenery';
    this.haze.visible=false;
    this.root.add(this.fallback,this.haze);
    scene.add(this.root);
  }

  show(menu: boolean, showcase = false): void {
    const ticket = ++this.ticket;
    this.clearAssets();
    this.haze.visible=menu||showcase;
    this.haze.position.set(menu?1280:1244,48,menu?655:657);
    if (!menu && !showcase) return;
    const items: Item[] = menu ? [
      {file:'weathered-effigy',fallback:'gothic_statue',x:1194,z:682,scale:31,yaw:.22,width:56},
      {file:'weathered-effigy',fallback:'gothic_statue',x:1374,z:675,scale:31,yaw:-.21,width:56},
      {file:'moss-boulder',fallback:'rock_moss_set_01',x:1212,z:711,scale:13,yaw:.35,width:42},
      {file:'buried-timber',fallback:'dead_tree_trunk_02',x:1368,z:699,scale:13,yaw:.12,width:66},
    ] : [
      {file:'weathered-effigy',fallback:'gothic_statue',x:1120,z:672,scale:39,yaw:.26,width:69},
      {file:'weathered-effigy',fallback:'gothic_statue',x:1382,z:684,scale:41,yaw:-.18,width:72},
      {file:'moss-boulder',fallback:'rock_moss_set_01',x:1082,z:700,scale:19,yaw:-.38,width:76},
      {file:'buried-timber',fallback:'dead_tree_trunk_02',x:1427,z:690,scale:25,yaw:.45,width:112},
    ];
    for (const item of items) scan(this.fallback,item.fallback,item.x,item.z,item.width,item.yaw);
    if (this.enabled) void this.load(items,ticket);
  }

  private async load(items: Item[], ticket: number): Promise<void> {
    const pending: SplatMesh[] = [];
    try {
      const {SparkRenderer,SplatMesh} = await import('@sparkjsdev/spark');
      if (this.disposed || ticket !== this.ticket) return;
      this.spark ??= new SparkRenderer({renderer:this.renderer,enableLod:false,maxStdDev:2.8,minAlpha:.012});
      if (!this.spark.parent) this.scene.add(this.spark);
      // Fetch each file once even when multiple placements share the same scan.
      const blobs = new Map<string,Promise<Uint8Array>>();
      const loaded=await Promise.allSettled(items.map(async item=>{
        const bytes = blobs.get(item.file) ?? fetch(`/models/splats/${item.file}.splat`).then(async res=>{
          if(!res.ok)throw Error(`${item.file}: HTTP ${res.status}`);
          return new Uint8Array(await res.arrayBuffer());
        });
        blobs.set(item.file,bytes);
        const data=await bytes;
        if(this.disposed||ticket!==this.ticket)return;
        const splat = new SplatMesh({fileBytes:data.slice(),fileName:`${item.file}.splat`});
        pending.push(splat);
        splat.name = item.file;
        splat.position.set(item.x,1,item.z);
        splat.scale.setScalar(item.scale);
        splat.rotation.y = item.yaw;
        await splat.initialized;
      }));
      const failure=loaded.find(result=>result.status==='rejected');
      if(failure)throw failure.reason;
      if (this.disposed || ticket !== this.ticket) { pending.forEach(s=>s.dispose()); return; }
      this.splats = pending;
      this.root.add(...pending);
      this.fallback.visible = false;
    } catch (error) {
      pending.forEach(s=>s.dispose());
      if (!this.disposed && ticket===this.ticket) console.warn('Gaussian scenery unavailable; keeping scan meshes.',error);
    }
  }

  private clearAssets(): void {
    this.splats.forEach(s=>{s.removeFromParent();s.dispose();});
    this.splats=[];
    this.spark?.removeFromParent();
    this.fallback.clear();
    this.fallback.visible=true;
  }
  update(time:number):void { this.haze.material.uniforms.clock.value=time; }

  dispose(): void {
    this.disposed=true;
    ++this.ticket;
    this.clearAssets();
    this.spark?.removeFromParent();
    this.spark?.dispose();
    this.haze.geometry.dispose();
    this.haze.material.dispose();
    this.root.removeFromParent();
  }
}
