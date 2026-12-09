import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {CONTRACT_VERSION,RoomState,C2S,S2C} from '@echoes/shared';
import {bootServer,makeClient,sendReady,sendSelectHero,sendSelectRole,waitMessage,waitFor,serverStateOf,type RoomJoinedPayload} from './helpers';

const heroDoc=JSON.parse(readFileSync('config/heroes.json','utf8'));
const roster=[...heroDoc.base,...heroDoc.advanced] as {id:string;activeSkills:string[]}[];

test('each base and ascended profession has a unique, catalogued ultimate in slot R', () => {
  const {heroBase,heroAdvanced}=JSON.parse(readFileSync('config/skills.json','utf8'));
  const skills=[...heroBase,...heroAdvanced];
  const all=roster;
  const ultimates=all.map(hero=>hero.activeSkills[2]);
  assert.equal(all.length,11);
  assert.equal(new Set(ultimates).size,all.length,'advancements may not reuse their base ultimate');
  for(const hero of all){
    const skill=skills.find((s:{id:string})=>s.id===hero.activeSkills[2]);
    assert.equal(skill?.category,'hero-ult',hero.id);
    assert.equal(skill?.ownerId,hero.id,hero.id);
  }
});

test('all 11 ultimates are castable by their owner and broadcast a distinct event',async()=>{
  const server=await bootServer();
  try {
    for(const entry of roster){
      const room=await makeClient(server.port).create<RoomState>('match',{
        mode:'solo',name:'ultcheck',contractVersion:CONTRACT_VERSION,debug:{demoVfx:true,startWave:5,bonusLevel:5,seed:42},
      },RoomState);
      const joined=await waitMessage<RoomJoinedPayload>(room,S2C.ROOM_JOINED);
      const state=serverStateOf(server,joined.roomCode);
      const skillId=entry.activeSkills[2];
      let event:{id:string;x:number;y:number;length?:number}|undefined;
      let rejected=false;
      room.onMessage<{kind:string;skillId:string;x:number;y:number;length?:number}>(S2C.EVENT_COMBAT,e=>{
        if(e.kind==='ult_cast')event={id:e.skillId,x:e.x,y:e.y,length:e.length};
      });
      room.onMessage<{code:string}>(S2C.ERROR,e=>{if(e.code==='INVALID_TARGET')rejected=true;});
      sendSelectRole(room,'hero');sendSelectHero(room,entry.id);sendReady(room,true);
      const heroId=`hero-${room.sessionId}`;
      await waitFor(room,s=>s.phase==='playing'&&s.entities.get(heroId)?.typeId===entry.id);
      const hero=state.entities.get(heroId)!;
      const before=hero.x;
      if(entry.id==='adv_paladin'){
        room.send(C2S.ACTIVATE_SKILL,{skillId:'skl_ult_warrior_sword_tempest',targetX:1330,targetY:815});
        await waitFor(room,()=>rejected,1500);
      }
      room.send(C2S.ACTIVATE_SKILL,{skillId,targetX:1340,targetY:815});
      await waitFor(room,()=>event?.id===skillId,2200);
      assert.ok(Number.isFinite(event?.x)&&Number.isFinite(event?.y),entry.id);
      if(entry.id==='adv_paladin')assert.ok(hero.shield>0);
      if(entry.id==='adv_berserker'){await waitFor(room,()=>hero.x>before,1000);assert.ok((event?.length??0)>0);}
      await room.leave();
    }
  }finally{await server.close();}
});
