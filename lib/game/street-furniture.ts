import source from '../../data/toronto/street-furniture.json';
import type {GeoPoint,StreetSign} from './real-toronto';
export type Lamp={point:GeoPoint;yaw:number};
export type SignalHead={point:GeoPoint;yaw:number;group:number};
export type Junction={centre:GeoPoint;roads:string[];widths:number[];heads:SignalHead[];offset:number};
type Fixtures={signs:StreetSign[];lamps:Lamp[];signals:Junction[]};
const data=source as unknown as Record<string,Fixtures>;
const empty:Fixtures={signs:[],lamps:[],signals:[]};
export const streetFurniture=(area:string)=>data[area]||empty;
export function streetPoles(area:string){
 const f=streetFurniture(area);
 return [...f.signs.map(s=>({point:s.point,radius:.048})),...f.lamps.map(s=>({point:s.point,radius:.13})),...f.signals.flatMap(s=>s.heads.map(h=>({point:h.point,radius:.15})))];
}
export type SignalColour='green'|'amber'|'red';
/** Two non-conflicting phases, with amber and all-red clearance. The timing
 * is simulated, not a live Toronto controller schedule. */
export function signalColour(j:Junction,group:number,seconds:number):SignalColour{
 const t=((seconds+j.offset)%48+48)%48;
 const phase=group===0?t:(t+24)%48;
 return phase<18?'green':phase<21?'amber':'red';
}
