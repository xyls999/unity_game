// Live Chrome proof of the 2D Act One. No foreground window is activated.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const cdp=`http://127.0.0.1:${process.env.CHROME_CDP_PORT??9237}`;
const tab=await(await fetch(cdp+'/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(ok=>ws.onopen=ok);
let seq=0;const pending=new Map();
ws.onmessage=({data})=>{const m=JSON.parse(data);if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(p)(m.error?p[1]:p[0])(m.error??m.result);};
const call=(method,params={})=>new Promise((ok,bad)=>{pending.set(++seq,[ok,bad]);ws.send(JSON.stringify({id:seq,method,params}));});
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
async function js(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;}
async function wait(expr){for(let i=0;i<110;i++){const v=await js(expr);if(v)return v;await sleep(90);}throw Error('Missing '+expr+'; '+await js('document.body.innerText'));}
const root='art/verification/act-one';
async function screenshot(id){const p=await call('Page.captureScreenshot',{format:'png'});await fs.writeFile(`${root}/${id}.png`,Buffer.from(p.data,'base64'));}
const base='http://127.0.0.1:5173/';
try{
 await fs.mkdir(root,{recursive:true});
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:840,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:base});
 await wait(`document.querySelector('.act-route')?.innerText.includes('万骨王庭') && document.querySelector('[data-renderer="act-one-2d"]')?.width`);
 await sleep(420);await screenshot('menu');
 assert.equal(await js(`document.querySelectorAll('#select-demo-hero,[data-pick-hero]').length`),0);
 const names=['墓牢','黏沼','血棘古林','熔骨工坊','万骨王庭'];
 const music=new Set();
 for(let wave=1;wave<=5;wave++){
  await call('Page.navigate',{url:base+`?autoMode=solo&autoReady=1&debugWave=${wave}&bonusLevel=5${wave===5?'&demo=1':''}`});
  const area=JSON.stringify(names[wave-1]);
  await wait(`document.querySelector('[data-renderer="act-one-2d"]')?.dataset.area===${area} && document.body.innerText.includes('暂停')`);
  await js(`(async()=>{
    const lookup=k=>performance.getEntriesByType('resource').find(r=>r.name.includes(k))?.name;
    window.game=(await import(lookup('/net/ColyseusClient.ts'))).GameClient;
    window.audio=(await import(lookup('/audio/AudioManager.ts'))).AudioManager;
    return true;
  })()`);
  const result=await wait(`(()=>{const state=game.room.state;const monster=Array.from(state.entities.values()).find(e=>e.kind==='monster'); if(!monster||!audio.currentBgmKey.startsWith('bgm_act_'))return false;return {title:${area},bgm:audio.currentBgmKey,monster:monster.typeId,obstacles:game.obstacles.length};})()`).catch(async err=>{console.log('Browser diagnostic',await js(`({track:audio?.currentBgmKey,actEntries:[...audio.entries.keys()].filter(k=>k.startsWith('bgm_act')),entities:[...game.room.state.entities.values()].map(e=>e.typeId)})`));throw err;});
  music.add(result.bgm);assert.ok(result.obstacles>=4);
  if(wave===5)await js(`(()=>{window.sawLance=false;window.parried=false;game.on('combat',e=>{
   if(e.kind==='telegraph'&&e.skillId==='skl_boss_king_of_bones_spear_wall'){
    window.sawLance=true;setTimeout(()=>document.querySelector('[data-cast-slot="1"]')?.click(),1000*e.durationSec-200);
   }
   if(e.skillId==='vfx_crown_parry')window.parried=true;
  });return true})()`);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:8,y:8});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:8,y:8});
  await wait(`audio.currentBgm?.readyState>=2&&!audio.currentBgm.paused&&audio.currentBgm.currentTime>.13`);
  console.log(`Wave ${wave}`,JSON.stringify({...result,audioPlaying:true}));
  await sleep(wave===5?130:1550);await screenshot(`wave-${wave}`);
  if(wave===5){
   await wait('sawLance');await screenshot('lance');
   await wait('parried');await screenshot('parry');
   await js(`document.querySelector('[data-cast-slot="2"]').click();true`);
   await wait(`document.querySelector('[data-cast-slot="2"]').innerText.match(/[0-9.]s/)?.[0]`);
   await sleep(720);await screenshot('crownfall');
  }
 }
 assert.equal(music.size,5);
 console.log('Five live 2D areas, five tracks playing, authoritative E parry and R crownfall captured.');
}finally{ws.close();await fetch(cdp+'/json/close/'+tab.id);}
