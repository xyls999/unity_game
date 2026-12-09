// Capture the real server-authoritative parry and ultimate from Chrome's compositor.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const cdp='http://127.0.0.1:'+(process.env.CHROME_CDP_PORT??'9236');
const tab=await(await fetch(`${cdp}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(resolve=>ws.onopen=resolve);
const pending=new Map(), frames=[], errors=[];
let serial=0;
const cmd=(method,params={})=>new Promise((resolve,reject)=>{
  pending.set(++serial,[resolve,reject]);
  ws.send(JSON.stringify({id:serial,method,params}));
});
ws.onmessage=({data})=>{
  const m=JSON.parse(data);
  if(m.id){const pair=pending.get(m.id);pending.delete(m.id);if(pair)(m.error?pair[1]:pair[0])(m.error??m.result);}
  if(m.method==='Page.screencastFrame'){
    frames.push([m.params.metadata.timestamp,m.params.data]);
    void cmd('Page.screencastFrameAck',{sessionId:m.params.sessionId});
  }
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);
};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function js(expression){
  const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
  return r.result.value;
}
async function wait(expr,ms){
  const end=Date.now()+ms;
  while(Date.now()<end){const v=await js(expr);if(v)return v;await sleep(155);}
  throw Error(`Missing condition: ${expr}; events = ${JSON.stringify(await js('window.checkEvents'))}; HUD = ${await js('document.body.innerText')}; frames = ${frames.length}`);
}
const out=path.resolve('art/verification');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'echoes-crown-'));
try{
  await cmd('Runtime.enable');
  await cmd('Emulation.setDeviceMetricsOverride',{width:1366,height:840,deviceScaleFactor:1,mobile:false});
  const off=process.env.CROWN_NO_SPLATS==='1';
  await cmd('Page.navigate',{url:`http://127.0.0.1:5173/${off?'?splats=0':''}`});
  await wait("document.body.innerText.includes('在线联机就绪') && !!document.querySelector('#btn-demo-vfx')",15000);
  await js(`(async()=>{
    const url=performance.getEntriesByType('resource').find(r=>r.name.includes('/net/ColyseusClient.ts')).name;
    const {GameClient}=await import(url);
    window.checkEvents=[];
    let parryAt, expiresAt;
    function mark(label){window.checkEvents.push(label+' @'+GameClient.room?.state.tick);}
    GameClient.on('stateChange',()=>{
      const tick=GameClient.room?.state.tick;
      if(parryAt===undefined||tick<parryAt)return;
      parryAt=undefined;
      if(tick<expiresAt){mark('E input');key('KeyE');}
    });
    function key(code){window.dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true}));window.dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true}));}
    GameClient.on('combat',e=>{
      if(e.kind==='telegraph'&&e.skillId==='skl_boss_king_of_bones_spear_wall'){
        mark('telegraph');const ticks=(e.durationSec??.9)*20;
        parryAt=GameClient.room.state.tick+Math.round(ticks)-5;
        expiresAt=parryAt+3;
      }
      if(e.skillId==='vfx_bone_lance'){parryAt=undefined;mark('lance resolved');}
      if(e.skillId==='vfx_crown_parry'){
        window.checkEvents.push('confirmed parry');setTimeout(()=>key('KeyR'),160);
      }
      if(e.kind==='ult_cast'&&e.skillId==='skl_ult_warrior_sword_tempest')window.checkEvents.push('confirmed ultimate');
    });
    return true;
  })()`);
  await cmd('Page.startScreencast',{format:'jpeg',quality:85,maxWidth:1280,maxHeight:720,everyNthFrame:1});
  await js("document.querySelector('#btn-demo-vfx').click()");
  const events=await wait("window.checkEvents.includes('confirmed ultimate') && window.checkEvents",22000);
  await sleep(2800);
  await cmd('Page.stopScreencast');
  if(errors.length)throw Error(errors.join('\n'));
  const timed=frames.filter(f=>Number.isFinite(f[0]));
  if(timed.length<20)throw Error(`Too few captured frames: ${timed.length}`);
  await fs.mkdir(out,{recursive:true});
  const concat=[];
  for(let i=0;i<timed.length;i++){
    const name=`frame-${i}.jpg`;
    await fs.writeFile(path.join(temp,name),Buffer.from(timed[i][1],'base64'));
    concat.push(`file ${name}`,`duration ${Math.max(.01,(timed[i+1]?.[0]??(timed[i][0]+.033))-timed[i][0])}`);
  }
  concat.push(`file frame-${timed.length-1}.jpg`);
  await fs.writeFile(path.join(temp,'frames.ffconcat'),concat.join('\n')+'\n');
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-i','frames.ffconcat','-vf','fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2','-c:v','libx264','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',path.resolve(process.env.CROWN_VIDEO??path.join(out,'crown-parry.mp4'))],{cwd:temp,stdio:'inherit'});
  console.log(events.join(' → '),`(${timed.length} captured frames)`);
}finally{
  ws.close();
  await fetch(`${cdp}/json/close/${tab.id}`);
  await fs.rm(temp,{recursive:true,force:true});
}
