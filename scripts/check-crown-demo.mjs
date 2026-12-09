// Uses the existing local Chrome CDP endpoint and the normal solo entry point.
import fs from 'node:fs/promises';
const cdp='http://127.0.0.1:'+(process.env.CHROME_CDP_PORT??'9236'), tab=await(await fetch(cdp+'/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(ok=>ws.onopen=ok);
const pending=new Map(),errors=[];let serial=0;
ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.id){pending.get(m.id)?.(m.result);pending.delete(m.id);}if(m.method==='Runtime.exceptionThrown'||(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'))errors.push(m.params.exceptionDetails?.text??m.params.args?.map(a=>a.value).join(' '));};
const cmd=(method,params={})=>new Promise(ok=>{pending.set(++serial,ok);ws.send(JSON.stringify({id:serial,method,params}));});
const js=async expression=>(await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result.value;
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
try {
 await cmd('Runtime.enable');await cmd('Page.enable');await cmd('Page.navigate',{url:'http://127.0.0.1:5173/?autoMode=solo&autoReady=1&demo=1'});
 let ready=false;for(let i=0;i<80;i++){ready=await js(`document.body.innerText.includes('万骨之王') && performance.getEntriesByType('resource').some(e=>e.name.endsWith('/skeleton-king.glb') && e.responseStatus===200)`);if(ready)break;await sleep(175);}
 if(!ready)throw Error(await js('document.body.innerText'));
 if(errors.length)throw Error(errors.join('\n'));await sleep(200);console.log('HUD:',await js('document.body.innerText.slice(0,320)'));
 await cmd('Input.dispatchKeyEvent',{type:'keyDown',key:'r',code:'KeyR',windowsVirtualKeyCode:82});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'r',code:'KeyR'});
 await js(`new Promise(ok=>{let i=0;function frame(){if(++i>=8)ok(true);else requestAnimationFrame(frame);}requestAnimationFrame(frame);})`);const img=await cmd('Page.captureScreenshot',{format:'png'});await fs.mkdir('art/verification',{recursive:true});await fs.writeFile('art/verification/crownfall.png',Buffer.from(img.data,'base64'));
 const post=await js('document.body.innerText.slice(-600)');console.log('Post-cast HUD:',post);if(errors.length)throw Error(errors.join('\n'));if(!post.includes('碎冠')||!post.match(/碎冠·七曜镇狱\s+[\d.]+s/)) throw Error('Missing cast cooldown'); if(errors.length)throw Error(errors.join('\n'));
}finally{ws.close();await fetch(cdp+'/json/close/'+tab.id);}
