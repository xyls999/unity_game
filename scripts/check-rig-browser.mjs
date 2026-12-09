// Start the client/server, then Chrome with --remote-debugging-port=9236.
import fs from 'node:fs';
import {bindStage, liveRigIds} from './browser-stage.mjs';
const url = 'http://127.0.0.1:5173';
const cdp='http://127.0.0.1:'+(process.env.CHROME_CDP_PORT??'9236');
const tab = await (await fetch(cdp+'/json/new?about:blank',{method:'PUT'})).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen=r);
let seq=0; const pending=new Map(), errors=[];
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){pending.get(m.id)?.(m.result);pending.delete(m.id);} if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);};
const call=(method,params={})=>new Promise(resolve=>{pending.set(++seq,resolve);ws.send(JSON.stringify({id:seq,method,params}));});
await call('Runtime.enable'); await call('Page.enable');
for (const [name,query] of [['menu',''],['combat','?autoMode=solo&autoReady=1']]) {
 await call('Page.navigate',{url:url+'/'+query});
 let models=[], text='';
 for (let i=0;i<40;i++) {
  await new Promise(r=>setTimeout(r,350));
  const r=await call('Runtime.evaluate',{expression:`[document.body.innerText,performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.glb')&&e.responseStatus===200).map(e=>e.name.split('/').pop())]`,returnByValue:true});
  [text,models]=r?.result?.value??['',[]];
  if(models.includes('plate-armour-knight.glb') && (name==='menu'||/暂停/.test(text)))break;
 }
 await bindStage(call);
 const active = name === 'menu' ? 'Boolean(window.__testStage?.preview?.root.parent)' : `${liveRigIds}.includes('hero_warrior')`;
 let mounted = false;for(let i=0;i<60&&!mounted;i++){const r=await call('Runtime.evaluate',{expression:active,returnByValue:true});mounted=r?.result?.value===true;if(!mounted)await new Promise(r=>setTimeout(r,200));}
 if(!mounted)throw Error(`Model did not mount in ${name}`);
 console.log(`${name}: live sword guard model mounted`);
 console.log(name,models,text.slice(0,200),errors);
 const img=await call('Page.captureScreenshot',{format:'png'});fs.mkdirSync('art/verification',{recursive:true}); fs.writeFileSync(`art/verification/${name}-2.5d.png`,Buffer.from(img.data,'base64'));
 if(errors.length||!models.includes('plate-armour-knight.glb')||(name==='combat'&&!text.includes('暂停')))process.exitCode=1;
}
ws.close();await fetch(`${cdp}/json/close/${tab.id}`);
