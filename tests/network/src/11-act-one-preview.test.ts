import { test } from 'node:test';
import assert from 'node:assert/strict';
import {ACT_ONE,CONTRACT_VERSION,RoomState,S2C} from '@echoes/shared';
import {bootServer,makeClient,sendReady,sendSelectHero,sendSelectRole,waitFor,waitMessage,type RoomJoinedPayload} from './helpers';

test('ten chapter rooms have themed enemies, distinct layouts, warrior progression and bosses from wave 5 onwards',async()=>{
 const game=await bootServer(), layouts=new Set<string>();
 try{
  for(const stage of ACT_ONE){
   const room=await makeClient(game.port).create<RoomState>('match',{mode:'solo',name:'warden',contractVersion:CONTRACT_VERSION,debug:{firstActOnly:true,startWave:stage.wave,seed:42,bonusLevel:5}},RoomState);
   await waitMessage<RoomJoinedPayload>(room,S2C.ROOM_JOINED);
   let rejected=false;room.onMessage(S2C.ERROR,()=>{rejected=true;});
   const ready=waitMessage<{obstacles?:unknown}>(room,S2C.PHASE_CHANGED);
   sendSelectRole(room,'hero');sendSelectHero(room,'hero_invalid_unknown');
   await waitFor(room,()=>rejected);
   sendSelectHero(room,'hero_warrior');sendReady(room,true);
   const {obstacles}=await ready;assert.ok(Array.isArray(obstacles)&&obstacles.length>=4);
   layouts.add(JSON.stringify(obstacles));
   await waitFor(room,s=>s.biome===stage.biome&&s.entities.get('hero-'+room.sessionId)?.typeId==='hero_warrior');
   await waitFor(room,s=>Array.from(s.entities.values()).some(e=>e.typeId===stage.enemies[0]));
   if(stage.boss){
    await waitFor(room,s=>Boolean(s.bossId));
    assert.equal(room.state.entities.get(room.state.bossId)?.typeId, stage.boss);
   } else {
    assert.equal(room.state.bossId,'');
   }
   await room.leave();
  }
  assert.ok(layouts.size>=5);
 }finally{await game.close();}
});
