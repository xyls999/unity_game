// Chrome CDP regression: blur must clear held keys even when keyup never reaches the game.
import assert from 'node:assert/strict';
const cdp=`http://127.0.0.1:${process.env.CHROME_CDP_PORT??9237}`;
const tab=await(await fetch(cdp+'/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(ok=>ws.onopen=ok);
let seq=0;const pending=new Map();
ws.onmessage=({data})=>{const m=JSON.parse(data);if(!m.id)return;const [ok,bad]=pending.get(m.id)??[];pending.delete(m.id);if(m.error)bad?.(m.error);else ok?.(m.result);};
const call=(method,params={})=>new Promise((ok,bad)=>{pending.set(++seq,[ok,bad]);ws.send(JSON.stringify({id:seq,method,params}));});
const evaluate=(expression,returnByValue=true)=>call('Runtime.evaluate',{expression,returnByValue,awaitPromise:true});
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
try{
 await call('Page.navigate',{url:'http://127.0.0.1:5173/?autoMode=solo&autoReady=1&demo=1'});
 for(let i=0;i<90;i++){if((await evaluate('Boolean(document.querySelector("[data-cast-slot]"))')).result.value)break;await sleep(150);}
 const ref=await evaluate(`(async()=>{const e=performance.getEntriesByType('resource').find(e=>e.name.includes('/screens/GameScreen.ts'));return (await import(e.name)).GameScreen.prototype})()`,false);
 const objects=await call('Runtime.queryObjects',{prototypeObjectId:ref.result.objectId});
 const result=await call('Runtime.callFunctionOn',{objectId:objects.objects.objectId,returnByValue:true,functionDeclaration:`function(){const game=this.find(x=>x.active);window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));const held=game.pressedKeys.has('KeyW');window.dispatchEvent(new Event('blur'));return {held,after:game.pressedKeys.size};}`});
 assert.deepEqual(result.result.value,{held:true,after:0});
 console.log('GameScreen focused-key regression: W held, blur released all movement keys.');
}finally{ws.close();await fetch(cdp+'/json/close/'+tab.id);}
