import source from '../../data/toronto/geographic-collision.json';
import type {Point} from './world';
import {streetPoles} from './street-furniture';
type Box=[number,number,number,number];
type Collision={radius:number;boxes:Box[]};
const areas=source as unknown as Record<string,Collision>;
const CELL=12,PERSON_RADIUS=.21;
const cache=new Map<string, Map<string,Box[]>>();
export const FREE_WALK_SPEED=2.8;
export const FREE_MOVE_LIMIT=1.3;
export const FREE_MINUTE_METRES=80;
export const finiteStreetPoint=(v:unknown):v is Point=>Array.isArray(v)&&v.length===2&&v.every(n=>typeof n==='number'&&Number.isFinite(n));
export const streetDistance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function buckets(id:string){
 let result=cache.get(id);if(result)return result;
 result=new Map();for(const b of [...(areas[id]?.boxes||[]),...streetPoles(id).map(({point:[x,z],radius:r}):Box=>[x-r,z-r,x+r,z+r])]){for(let x=Math.floor((b[0]-1)/CELL);x<=Math.floor((b[2]+1)/CELL);x++)for(let z=Math.floor((b[1]-1)/CELL);z<=Math.floor((b[3]+1)/CELL);z++){const k=x+','+z,list=result.get(k)||[];list.push(b);result.set(k,list)}}cache.set(id,result);return result;
}
function within(id:string,p:Point,margin=PERSON_RADIUS){const a=areas[id];return !!a&&finiteStreetPoint(p)&&Math.max(Math.abs(p[0]),Math.abs(p[1]))<=a.radius;}
function segmentHitsBox(a:Point,b:Point,box:Box,margin:number){
 let enter=0,exit=1;
 for(let k=0;k<2;k++){
  const low=box[k]-margin,high=box[k+2]+margin,d=b[k]-a[k];
  if(Math.abs(d)<1e-10){if(a[k]<=low||a[k]>=high)return false;continue;}
  const t0=(low-a[k])/d,t1=(high-a[k])/d;enter=Math.max(enter,Math.min(t0,t1));exit=Math.min(exit,Math.max(t0,t1));if(enter>=exit)return false;
 }
 return enter<1&&exit>0;
}
/** Both endpoints and the entire swept path must stay outside solid buildings and the rendered street fixtures.
 * Conservative source bounds are shared by client prediction and the save engine. */
export function freeStreetSegment(id:string,from:Point,to:Point,margin=PERSON_RADIUS){
 if(!within(id,from,margin)||!within(id,to,margin))return false;
 const grid=buckets(id);const checked=new Set<Box>();
 // Relative to a sampled map, very long tests are needed only for click/door paths.
 for(let x=Math.floor(Math.min(from[0],to[0])/CELL);x<=Math.floor(Math.max(from[0],to[0])/CELL);x++)for(let z=Math.floor(Math.min(from[1],to[1])/CELL);z<=Math.floor(Math.max(from[1],to[1])/CELL);z++)for(const box of grid.get(x+','+z)||[]){
  if(checked.has(box))continue;checked.add(box);
  if(segmentHitsBox(from,to,box,margin)||from[0]>box[0]-margin&&from[0]<box[2]+margin&&from[1]>box[1]-margin&&from[1]<box[3]+margin)return false;
 }
 return true;
}
export const validFreeStreetPoint=(id:string,p:Point)=>freeStreetSegment(id,p,p);
/** Prevent tunnelling and allow comfortable wall sliding instead of sticky edges. */
export function slideStreetStep(id:string,from:Point,dx:number,dz:number):Point{
 const target:Point=[from[0]+dx,from[1]+dz];if(freeStreetSegment(id,from,target))return target;
 // Clamp to the first obstruction, then slide along one free axis.
 const x:Point=[from[0]+dx,from[1]],z:Point=[from[0],from[1]+dz];
 const canX=freeStreetSegment(id,from,x),canZ=freeStreetSegment(id,from,z);
 if(canX||canZ)return canX&&(!canZ||Math.abs(dx)>=Math.abs(dz))?x:z;
 let lo=0,hi=1;for(let i=0;i<8;i++){const mid=(lo+hi)/2,p:Point=[from[0]+dx*mid,from[1]+dz*mid];if(freeStreetSegment(id,from,p))lo=mid;else hi=mid;}
 return lo>.01?[from[0]+dx*lo,from[1]+dz*lo]:from;
}
export function closestReachableNode(id:string,point:Point,nodes:Point[]){
 const candidates=nodes.map((p,i)=>({i,d:streetDistance(point,p)})).sort((a,b)=>a.d-b.d);
 for(const item of candidates)if(freeStreetSegment(id,point,nodes[item.i]))return item.i;
 return -1;
}
