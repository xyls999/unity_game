// Uses real Chrome WebGL, game UI and Colyseus casts. Start both services first.
import fs from 'node:fs/promises';
import {bindStage,liveRigIds} from './browser-stage.mjs';

const host=`http://127.0.0.1:${process.env.CHROME_CDP_PORT??9236}`;
const base='http://127.0.0.1:5173';
const out='art/verification/nova';
const roster=JSON.parse(await fs.readFile('config/heroes.json','utf8'));
const tab=await(await fetch(`${host}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(resolve=>ws.onopen=resolve);
let serial=0;
const pending=new Map(),errors=[];
ws.onmessage=({data})=>{
  const m=JSON.parse(data);
  if(m.id){const pair=pending.get(m.id);pending.delete(m.id);if(pair)(m.error?pair[1]:pair[0])(m.error??m.result);}
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);
  if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value??a.description).join(' '));
};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cmd=(method,params={})=>new Promise((resolve,reject)=>{pending.set(++serial,[resolve,reject]);ws.send(JSON.stringify({id:serial,method,params}));});
async function js(expression){
  const res=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description??res.exceptionDetails.text);
  return res.result.value;
}
async function wait(expression,ms=14000){
  const end=Date.now()+ms;
  while(Date.now()<end){const r=await js(expression);if(r)return r;await sleep(80);}
  throw Error(`Missing ${expression}. Browser errors: ${errors.join('; ')}. HUD: ${await js('document.body.innerText')}`);
}
async function nav(query){await cmd('Page.navigate',{url:base+'/'+query});await wait(`document.readyState==='complete'&&performance.getEntriesByType('resource').some(e=>e.name.includes('/Dungeon3DScene.ts'))`);}
async function screenshot(name){const image=await cmd('Page.captureScreenshot',{format:'png'});await fs.writeFile(`${out}/${name}.png`,Buffer.from(image.data,'base64'));}
const points=`window.__testStage?.gaussianScenery?.splats?.reduce((n,s)=>n+(s.numSplats??0),0)`;
try{
  await fs.mkdir(out,{recursive:true});
  await cmd('Runtime.enable');await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride',{width:1366,height:840,deviceScaleFactor:1,mobile:false});
  const choice=process.env.NOVA_HERO;
  const galleries=[...roster.base,...roster.advanced].filter(h=>!choice||h.id===choice);
  const names=[];
  for(const h of galleries){
    await nav(`?autoMode=solo&autoReady=1&demo=1&hero=${h.id}`);
    await wait(`document.querySelector('[data-cast-slot="2"]')?.textContent.includes('就绪')`);
    await bindStage(cmd);
    await wait(`${liveRigIds}.includes('${h.id}') && ${liveRigIds}.includes('boss_king_of_bones')`);
    if(!names.length){
      const n=await wait(`(${points})>40000&&${points}`,16000);
      const dis=await js(`window.__testStage.gaussianScenery.fallback.visible === false && window.__testStage.gaussianScenery.spark.parent !== null`);
      if(!dis)throw Error('Gaussian layer is not active');
      await screenshot('scenery-gaussian');
      const frames=await js(`new Promise(ok=>{const d=[];let prev=performance.now();function f(now){d.push(now-prev);prev=now;if(d.length>=85){const a=d.slice(5).sort((a,b)=>a-b);ok({p50:a[40],p95:a[75]});}else requestAnimationFrame(f);}requestAnimationFrame(f);})`);
      console.log('Spark rendered layer:',n,'3D Gaussian splats, frame intervals (single Chrome run, ms):',frames);
    }
    await js(`document.querySelector('[data-cast-slot="2"]').click()`);
    const name=await wait(`window.__testStage.vfx.crownfalls.find(f=>f.root.visible)?.root.name`,3000);
    if(names.includes(name))throw Error(`Duplicate visual: ${name}`);
    names.push(name);
    const delay=name.endsWith('crownfall')?790:name.endsWith('comet')?590:name.endsWith('arrow-rain')?790:360;
    await sleep(delay);
    await screenshot(h.id);
    console.log(`${h.id} → ${h.activeSkills[2]} → ${name}`);
  }
  const firstHero=galleries[0]?.id??'hero_warrior';
  await nav(`?autoMode=solo&autoReady=1&demo=1&splats=0&hero=${firstHero}`);
  await wait(`document.querySelector('[data-cast-slot="2"]')?.dataset.castSlot`);
  await bindStage(cmd);
  await wait(`${liveRigIds}.includes('${firstHero}') && ${liveRigIds}.includes('boss_king_of_bones')`);
  await sleep(370);
  if(!await js(`window.__testStage.gaussianScenery.fallback.visible && window.__testStage.gaussianScenery.splats.length===0`))throw Error('Mesh fallback not active');
  await screenshot('scenery-mesh');
  if(errors.length)throw Error(errors.join('\n'));
  console.log(`${names.length} distinct visible ultimates; mesh fallback active with splats=0.`);
}finally{ws.close();await fetch(`${host}/json/close/${tab.id}`);}
