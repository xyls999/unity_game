// Real mouse input against the running browser build and authoritative game server.
import assert from 'node:assert/strict';
import {bindStage} from './browser-stage.mjs';

const host=`http://127.0.0.1:${process.env.CHROME_CDP_PORT??9236}`;
const tab=await(await fetch(`${host}/json/new?about:blank`,{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(resolve=>ws.onopen=resolve);
const pending=new Map();let seq=0;
ws.onmessage=({data})=>{
  const m=JSON.parse(data);
  if(!m.id)return;
  const p=pending.get(m.id);pending.delete(m.id);
  if(p)(m.error?p[1]:p[0])(m.error??m.result);
};
const cmd=(method,params={})=>new Promise((resolve,reject)=>{
  pending.set(++seq,[resolve,reject]);ws.send(JSON.stringify({id:seq,method,params}));
});
const js=async expression=>{
  const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
  return r.result.value;
};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function wait(expr){
  for(let i=0;i<120;i++){const result=await js(expr);if(result)return result;await sleep(100);}
  throw Error(`Could not verify ${expr}: ${await js('document.body.innerText')}`);
}
async function click(x,y){
  await cmd('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x,y});
  await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x,y});
}
try{
  await cmd('Page.navigate',{url:'http://127.0.0.1:5173/?autoMode=solo&autoReady=1&demo=1'});
  await wait(`document.body.innerText.includes('鼠标左键') && !!document.querySelector('[data-cast-slot="2"]')`);
  await bindStage(cmd);
  await js(`(async()=>{
    const net=performance.getEntriesByType('resource').find(r=>r.name.includes('/net/ColyseusClient.ts'));
    const {GameClient}=await import(net.name);
    window.manualEvents=[];
    window.manualRoom=GameClient.room;
    GameClient.on('combat',e=>{
      if(e.sourceId==='hero-'+GameClient.room.sessionId&&e.kind==='slash'&&e.skillId==='skl_hero_warrior_auto')window.manualEvents.push({dx:e.dirX,dy:e.dirY});
    });
  })()`);
  await sleep(550);
  assert.equal(await js('window.manualEvents.length'),0,'idle hero swung without input');
  const [x,y]=await wait(`(()=>{const a=window.__testStage;const r=a.renderer.domElement.getBoundingClientRect();const x=r.left+r.width*.69,y=r.top+r.height*.59;return document.elementFromPoint(x,y)===a.renderer.domElement&&[x,y];})()`);
  const [ux,uy]=await js(`(()=>{const r=document.querySelector('[data-cast-slot="2"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);
  await click(ux,uy);
  await sleep(140);
  assert.equal(await js('window.manualEvents.length'),0,'HUD click also triggered a basic attack');
  await click(x,y);
  const swing=await wait('window.manualEvents[0]');
  assert.ok(swing.dx>.5,'swung away from the cursor');
  await sleep(480);
  assert.equal(await js('window.manualEvents.length'),1,'one click produced more than one swing');
  console.log('Real left click: one server-confirmed aimed swing; idle and skill HUD produced no basic attack.',swing);
}finally{ws.close();await fetch(`${host}/json/close/${tab.id}`);}
