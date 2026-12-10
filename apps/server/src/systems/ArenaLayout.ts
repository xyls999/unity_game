import type {Obstacle} from '../state/World';

type Placement=readonly [x:number,y:number,r:number,kind:string];
type SafePoint={x:number;y:number;radius:number};

// Readable patterns first, seeded movement of each piece second. Negative space is
// intentional: the centre stays open for boss telegraphs and lateral dodge routes.
const layouts:Record<string,readonly Placement[]>={
 biome_drowned_necropolis:[
  [510,499,43,'grave'],[510,1030,43,'grave'],[650,394,39,'grave'],[700,1150,42,'grave'],
  [1210,442,48,'grave'],[1220,1090,48,'grave'],[1550,560,57,'crypt'],[1550,952,57,'crypt'],[1890,401,44,'grave'],[1900,1100,43,'grave'],
 ],
 biome_briar_wilds:[
  [515,492,65,'briar-tree'],[642,1002,55,'briar-stump'],[750,400,70,'briar-tree'],[978,1125,64,'briar-stump'],
  [1250,454,66,'briar-tree'],[1450,864,80,'briar-tree'],[1740,528,48,'briar-stump'],[2010,1050,70,'briar-tree'],[2070,390,62,'briar-stump'],
 ],
 biome_bone_forge:[
  [530,487,51,'forge-stove'],[530,1021,51,'forge-stove'],[750,330,58,'forge-pile'],[750,1202,58,'forge-pile'],
  [1330,471,49,'forge-stove'],[1330,1040,49,'forge-stove'],[1610,740,64,'forge-pile'],[1840,472,56,'forge-stove'],[1840,1060,56,'forge-stove'],
 ],
 biome_echo_corridor:[
  [510,521,38,'echo-pier'],[510,988,38,'echo-pier'],[745,510,41,'echo-pier'],[750,995,41,'echo-pier'],
  [1115,502,42,'echo-pier'],[1120,1005,42,'echo-pier'],[1430,518,45,'echo-pier'],[1430,1003,45,'echo-pier'],[1720,508,45,'echo-pier'],[1720,1002,45,'echo-pier'],
 ],
 biome_tidal_caverns:[
  [480,430,72,'tidal-reef'],[648,1090,78,'tidal-reef'],[782,320,71,'tidal-reef'],[930,1220,78,'tidal-reef'],
  [1260,521,80,'tidal-reef'],[1490,1030,86,'tidal-reef'],[1780,530,82,'tidal-reef'],[2010,884,81,'tidal-reef'],
 ],
 biome_spire_ruins:[
  [525,509,50,'spire-shard'],[590,1021,56,'spire-shard'],[833,348,67,'spire-shard'],[1012,1150,65,'spire-shard'],
  [1320,555,55,'spire-shard'],[1390,995,65,'spire-shard'],[1690,779,74,'spire-shard'],[1960,451,54,'spire-shard'],[2050,1060,64,'spire-shard'],
 ],
 biome_pvp_colosseum:[
  [920,540,55,'colosseum-pillar'],[920,1020,55,'colosseum-pillar'],
  [1640,540,55,'colosseum-pillar'],[1640,1020,55,'colosseum-pillar'],
  [1280,510,48,'crypt'],[1280,1050,48,'crypt'],
  [1280,780,42,'altar'],
  [650,450,40,'barricade'],[650,1110,40,'barricade'],
  [1910,450,40,'barricade'],[1910,1110,40,'barricade'],
 ],
 biome_camp_sanctuary:[
  [820,620,52,'camp-forge'],
  [1280,480,52,'camp-mentor'],
  [1740,620,52,'camp-merchant'],
  [1280,1040,65,'camp-portal'],
  [1280,780,36,'camp-fire'],
  [650,450,42,'tent'],[1910,450,42,'tent'],
  [650,950,38,'barrel-pile'],[1910,950,38,'barrel-pile'],
 ],
 biome_steampunk_fortress:[
  [520,510,54,'steam-boiler'],[520,1030,54,'steam-boiler'],
  [850,420,48,'gear-column'],[850,1120,48,'gear-column'],
  [1280,520,58,'steam-pipe'],[1280,1040,58,'steam-pipe'],
  [1710,420,48,'gear-column'],[1710,1120,48,'gear-column'],
  [2040,510,54,'steam-boiler'],[2040,1030,54,'steam-boiler'],
 ],
 biome_demon_realm:[
  [510,480,56,'demon-obelisk'],[510,1060,56,'demon-obelisk'],
  [880,380,50,'void-altar'],[880,1160,50,'void-altar'],
  [1280,540,62,'abyssal-rift'],[1280,1020,62,'abyssal-rift'],
  [1680,380,50,'void-altar'],[1680,1160,50,'void-altar'],
  [2050,480,56,'demon-obelisk'],[2050,1060,56,'demon-obelisk'],
 ],
};

function unit(seed:number,n:number):number {
 let mixed=Math.imul(seed ^ n,0x45d9f3b);
 mixed=Math.imul(mixed ^ (mixed>>>16),0x45d9f3b);
 return ((mixed ^ (mixed>>>16))>>>0)/4294967296;
}

export function buildArenaLayout(biome:string,wave:number,seed:number,players:readonly SafePoint[]):Obstacle[] {
 if (biome === 'biome_camp_sanctuary') {
  return layouts.biome_camp_sanctuary.map(([x,y,r,kind]) => ({x,y,r,kind}));
 }
 const shape=layouts[biome]??layouts.biome_drowned_necropolis;
 const variant=(wave-1)%5;
 const safe=[...players,{x:820,y:740,radius:115},{x:340,y:740,radius:142}];
 const out:Obstacle[]=[];
 for(let i=0;i<shape.length;i++){
  const [baseX,baseY,r,kind]=shape[i];
  const t=i*7+wave*79;
  const rake=(variant-2)*(i%2?1:-1)*17;
  const x=Math.round(baseX+unit(seed,t)*66-33+rake);
  const y=Math.round(baseY+unit(seed,t+3)*52-26+(i%2?1:-1)*variant*9);
  const fits=safe.every(p=>Math.hypot(x-p.x,y-p.y)>p.radius+r+54)&&out.every(o=>Math.hypot(x-o.x,y-o.y)>o.r+r+34);
  if(fits)out.push({x,y,r,kind});
 }
 return out;
}
