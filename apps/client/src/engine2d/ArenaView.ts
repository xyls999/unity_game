import type {CombatEvent} from '../net/ColyseusClient';

export interface ArenaView {
  resize():void;
  update(dt:number):void;
  setMode(mode:'menu'|'combat'):void;
  refreshDioramaHero(id:string):Promise<void>;
  clearCombatVisuals():void;
  groundPointForClick(event:MouseEvent):{x:number;y:number}|undefined;
  myHeroPosition():{x:number;y:number}|undefined;
  handleCombatEvent(event:CombatEvent):void;
}
