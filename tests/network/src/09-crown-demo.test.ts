import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONTRACT_VERSION,RoomState,C2S,S2C} from '@echoes/shared';
import {bootServer,makeClient,sendReady,sendSelectHero,sendSelectRole,waitFor,waitMessage,serverStateOf,type RoomJoinedPayload} from './helpers';

test('showcase: bone king telegraphs a lance and a timed bulwark breaks the attack',async()=>{
  const server=await bootServer();let cast:ReturnType<typeof setInterval>|undefined;
  try {
    const room=await makeClient(server.port).create<RoomState>('match',{mode:'solo',name:'guard',contractVersion:CONTRACT_VERSION,debug:{demoVfx:true,startWave:5,bonusLevel:5,seed:42}},RoomState);
    const joined=await waitMessage<RoomJoinedPayload>(room,S2C.ROOM_JOINED);let parried=false;
    const state=serverStateOf(server,joined.roomCode);
    room.onMessage<{kind:string;skillId:string;durationSec?:number;targetId?:string}>(S2C.EVENT_COMBAT,e=>{
      if(e.kind==='telegraph'&&e.skillId==='skl_boss_king_of_bones_spear_wall'){
        const at=state.tick+Math.round((e.durationSec??.9)*20)-4;
        cast=setInterval(()=>{if(state.tick<at)return;clearInterval(cast);room.send(C2S.ACTIVATE_SKILL,{skillId:'skl_hero_warrior_bulwark',targetX:0,targetY:0});},8);
      }
      if(e.skillId==='vfx_crown_parry'&&e.targetId===`hero-${room.sessionId}`)parried=true;
    });
    sendSelectRole(room,'hero');sendSelectHero(room,'hero_warrior');sendReady(room,true);
    await waitFor(room,s=>!!s.bossId);assert.equal(room.state.entities.get(room.state.bossId)?.typeId,'boss_king_of_bones');
    await waitFor(room,()=>parried,6500);
  }finally{clearInterval(cast);await server.close();}
});
