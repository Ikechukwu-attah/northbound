// Server and client share the same immutable offline pedestrian graph.
// Compressed legacy map units are NEVER used as geographic metres.
import source from '../../data/toronto/geographic-navigation.json';
import facadeSource from '../../data/toronto/facade-entrances.json';
import {MAPPED_STATION} from './station-profiles';
import {stopById} from './transit';
import {transitInteriorCommand} from './transit-interiors';
import type {GameState,Command} from './engine';
import {entrance,placeById,distance,type Point} from './world';
import {advanceLife,homePlace,lifeAction,requireNeeds} from './life';
import {interiorCommand,officeWorkplace} from './interiors';
import {closestReachableNode,finiteStreetPoint,freeStreetSegment,validFreeStreetPoint,streetDistance,FREE_MOVE_LIMIT,FREE_MINUTE_METRES} from './geographic-roam';
export type GeographicDoor={place:string;kind:'home'|'office'|'cafe'|'bank'|'gateway';label:string;node:number;building:number|null;facade?:{wall:Point;yaw:number};legacyNode?:number};
export type GeographicArea={id:string;nodes:Point[];edges:[number,number][];doors:GeographicDoor[]};
export type GeographicWalk={path:number[];approach?:Point;startedAt:number;seconds:number;minutes:number};
export type GeographicDeparture={id:string;mode:'street-arrival'|'street-bike'|'walk-stop'|'fast';gate:string};
export type GeographicState={version:1;area:string;node:number;originPlace:string;point?:Point;freeMetres?:number;walk?:GeographicWalk;departure?:GeographicDeparture};
type EntranceRecord=Omit<GeographicDoor,'node'|'facade'>&{wall:Point;yaw:number;approach:Point;link:number};
const facadeData=facadeSource as unknown as Record<string,EntranceRecord[]>;
/** Append new facade approaches without reordering original graph indices. */
export const geographicAreas:GeographicArea[]=(source.areas as GeographicArea[]).map(a=>{
 const nodes=[...a.nodes],edges=[...a.edges],records=facadeData[a.id]||[],doors=a.doors.filter(d=>!records.some(r=>r.place===d.place));
 for(const record of records){
  const node=nodes.length;nodes.push(record.approach);edges.push([record.link,node]);
  doors.push({place:record.place,kind:record.kind,label:record.label,building:record.building,node,legacyNode:record.legacyNode,facade:{wall:record.wall,yaw:record.yaw}});
 }
 return {...a,nodes,edges,doors};
});
export const mappedBuilding=(place:string)=>geographicAreas.some(a=>a.doors.some(d=>d.place===place&&d.kind!=='gateway'));
export const geographicArea=(id:string)=>geographicAreas.find(a=>a.id===id);
const adjacency=new Map<string,number[][]>();
function neighbours(a:GeographicArea){let v=adjacency.get(a.id);if(!v){v=a.nodes.map(()=>[]);for(const [i,j] of a.edges){v[i].push(j);v[j].push(i);}adjacency.set(a.id,v);}return v;}
const validNode=(a:GeographicArea,n:unknown):n is number=>Number.isInteger(n)&&Number(n)>=0&&Number(n)<a.nodes.length;
export function accessibleDoor(s:GameState,d:GeographicDoor){return d.kind==='home'?homePlace(s)===d.place:d.kind==='office'?officeWorkplace(s)===d.place:d.kind!=='gateway';}
export function availableGeographicEntries(s:GameState){if(s.geo||s.journey||s.transit||s.interior)return [];return geographicAreas.flatMap(a=>a.doors.filter(d=>{const p=placeById(d.place);return p&&distance(s.position,entrance(p))<=.65&&(d.kind==='gateway'||accessibleDoor(s,d));}).map(door=>({area:a.id,door})));}
export function geoNearest(a:GeographicArea,p:Point,max=4){let best=-1,limit=max;for(let i=0;i<a.nodes.length;i++){const d=distance(a.nodes[i],p);if(d<=limit){limit=d;best=i;}}return best;}
export function geographicPath(a:GeographicArea,start:number,end:number){if(!validNode(a,start)||!validNode(a,end))throw new Error('Invalid pedestrian route.');const next=neighbours(a),cost=new Float64Array(a.nodes.length).fill(Infinity),parent=new Int32Array(a.nodes.length).fill(-1),open=new Set<number>([start]);cost[start]=0;while(open.size){let i=-1,score=Infinity;for(const n of open){const f=cost[n]+distance(a.nodes[n],a.nodes[end]);if(f<score){score=f;i=n;}}if(i===end){const path=[i];while(i!==start){i=parent[i];path.push(i);}return path.reverse();}open.delete(i);for(const j of next[i]){const d=cost[i]+distance(a.nodes[i],a.nodes[j]);if(d+1e-8<cost[j]){cost[j]=d;parent[j]=i;open.add(j);}}}throw new Error('No connected sidewalk route to that point.');}
export const geoLength=(a:GeographicArea,path:number[])=>path.slice(1).reduce((n,j,i)=>n+distance(a.nodes[path[i]],a.nodes[j]),0);
export function geographicProgress(w:GeographicWalk,now=Date.now()){return Math.max(0,Math.min(1,(now-w.startedAt)/(w.seconds*1000)));}
export const geoWalkMetres=(a:GeographicArea,w:GeographicWalk)=>geoLength(a,w.path)+(w.approach?distance(w.approach,a.nodes[w.path[0]]):0);
export function geographicPosition(a:GeographicArea,g:GeographicState,now=Date.now()):{point:Point;node:number;yaw:number}{
 if(!g.walk)return {point:g.point||a.nodes[g.node],node:g.node,yaw:0};
 const w=g.walk,path=w.path,f=geographicProgress(w,now);
 if(f>=1)return {point:a.nodes[path[path.length-1]],node:path[path.length-1],yaw:0};
 let remain=geoWalkMetres(a,w)*f;
 const points=w.approach?[w.approach,...path.map(n=>a.nodes[n])]:path.map(n=>a.nodes[n]);
 for(let i=1;i<points.length;i++){const from=points[i-1],to=points[i],d=distance(from,to);if(remain<d){const f=remain/d;return {point:[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f],node:path[Math.max(0,i-1-(w.approach?1:0))],yaw:Math.atan2(to[0]-from[0],to[1]-from[1])};}remain-=d;}
 return {point:a.nodes[path[path.length-1]],node:path[path.length-1],yaw:0};
}
/** Green markers are interaction zones, not movement boundaries. */
export function geoAtNode(a:GeographicArea,g:GeographicState,node:number){
 if(!validNode(a,node)||g.walk)return false;
 const point=g.point||a.nodes[g.node];return distance(point,a.nodes[node])<=1.15&&freeStreetSegment(a.id,point,a.nodes[node]);
}
export function geoStep(a:GeographicArea,node:number,dir:Point){let best=-1,score=.25;for(const j of neighbours(a)[node]||[]){const p=a.nodes[node],q=a.nodes[j],d=distance(p,q),s=((q[0]-p[0])*dir[0]+(q[1]-p[1])*dir[1])/(d||1);if(s>score){best=j;score=s;}}return best;}
export function migrateGeographic(s:GameState){
 const g=s.geo;if(!g)return;const a=geographicArea(g.area);
 if(g.version!==1||!a||!validNode(a,g.node)||!a.doors.some(d=>d.place===g.originPlace)||s.journey||s.transit){delete s.geo;return;}
 if(s.interior){const door=a.doors.find(d=>d.place===s.interior!.place&&(d.node===g.node||d.legacyNode===g.node));if(!door){delete s.geo;return;}g.node=door.node;}
 // Existing saves at the old approach remain valid and can walk to the new door.
 if(g.point&&(!finiteStreetPoint(g.point)||!validFreeStreetPoint(a.id,g.point)||s.interior))delete g.point;
 if(g.freeMetres!==undefined&&(!Number.isFinite(g.freeMetres)||g.freeMetres<0||g.freeMetres>=FREE_MINUTE_METRES))delete g.freeMetres;
 const w=g.walk;
 if(w&&(!Array.isArray(w.path)||w.path.length<1||w.path.length>a.nodes.length||w.path[0]!==g.node||w.path.some((n,i)=>!validNode(a,n)||i>0&&!neighbours(a)[w.path[i-1]].includes(n))||
  w.approach&&(!finiteStreetPoint(w.approach)||!g.point||distance(w.approach,g.point)>.01||!freeStreetSegment(a.id,w.approach,a.nodes[g.node]))||
  (!w.approach&&w.path.length<2)||!Number.isFinite(w.startedAt)||!Number.isFinite(w.seconds)||w.seconds<=0||!Number.isInteger(w.minutes)||w.minutes<1||s.interior))delete g.walk;
 if(g.departure&&(!g.walk||!a.doors.some(d=>d.place===g.departure!.gate&&d.node===g.walk!.path.at(-1))||!['street-arrival','street-bike','walk-stop','fast'].includes(g.departure.mode)||!(placeById(g.departure.id)||g.departure.id.startsWith('stop:')&&stopById(g.departure.id.slice(5)))))delete g.departure;
}
export function geographicCommand(s:GameState,c:Command,now:number):string|null{
 if(c.type==='geo_enter'){const entry=availableGeographicEntries(s).find(e=>e.door.place===c.id);if(!entry)throw new Error('Reach a supported building or neighbourhood gateway on the city map first.');delete s.life.restSeat;s.geo={version:1,area:entry.area,node:entry.door.node,originPlace:entry.door.place};return 'Now walking on Toronto’s mapped streets.';}
 const g=s.geo;
 if(!g||s.interior){if(c.type.startsWith('geo_'))throw new Error('Use the current street or building exit first.');return null;}
 const a=geographicArea(g.area)!;
 if(c.type==='geo_arrive'||c.type==='geo_cancel'){
  const w=g.walk;if(!w)throw new Error('No active geographic walk.');const f=geographicProgress(w,now);
  if(c.type==='geo_arrive'&&f<1)throw new Error('Finish walking to the destination first.');
  const position=geographicPosition(a,g,now);g.node=position.node;delete g.walk;
  if(c.type==='geo_cancel'&&f<1&&validFreeStreetPoint(a.id,position.point))g.point=position.point;else delete g.point;
  const elapsed=c.type==='geo_arrive'?w.minutes:Math.ceil(w.minutes*f);if(elapsed)advanceLife(s,elapsed);
  return c.type==='geo_cancel'?'Stopped at your current position.':'Arrived at the entrance.';
 }
 if(g.walk)throw new Error('Finish or stop your street walk first.');
 if(c.type==='geo_move'){
  requireNeeds(s,{type:'walk'});const from=g.point||a.nodes[g.node],to=c.point;
  if(!finiteStreetPoint(to))throw new Error('Choose a valid walking direction.');
  const metres=streetDistance(from,to);
  if(metres>FREE_MOVE_LIMIT+.001||!freeStreetSegment(a.id,from,to))throw new Error('A building or the mapped-area boundary blocks that path.');
  g.point=to;const total=(g.freeMetres||0)+metres*(s.needs.energy<20?2:1),elapsed=Math.floor(total/FREE_MINUTE_METRES);
  g.freeMetres=total-elapsed*FREE_MINUTE_METRES;if(elapsed)advanceLife(s,elapsed);
  return 'Walking.';
 }
 if(c.type==='geo_transit'){
  if(a.id!==MAPPED_STATION.area||!geoAtNode(a,g,MAPPED_STATION.node))throw new Error('Walk to the Coxwell station approach first.');
  if(!c.id||c.id===MAPPED_STATION.stop||!stopById(c.id))throw new Error('Choose a different TTC stop.');
  g.node=MAPPED_STATION.node;if(g.freeMetres)advanceLife(s,1);s.position=stopById(MAPPED_STATION.stop)!.point;delete s.geo;
  const result=transitInteriorCommand(s,{type:'transit',mode:'playable',origin:MAPPED_STATION.stop,id:c.id},now);
  if(s.transit)s.transit.mappedOrigin={area:a.id,node:g.node,originPlace:g.originPlace};return result;
 }
 if(c.type==='geo_walk'){
  requireNeeds(s,{type:'walk'});const target=c.id==='station:coxwell'&&a.id===MAPPED_STATION.area?MAPPED_STATION.node:c.id?a.doors.find(d=>d.place===c.id)?.node:finiteStreetPoint(c.point)?geoNearest(a,c.point):undefined;
  if(target===undefined||target<0)throw new Error('Select a connected sidewalk or building doorway.');
  const from=g.point||a.nodes[g.node],start=g.point?closestReachableNode(a.id,from,a.nodes):g.node;
  if(start<0)throw new Error('Walk towards a nearby sidewalk before using automatic doorway navigation.');
  if(streetDistance(from,a.nodes[target])<.04)throw new Error('You are already here.');
  const path=geographicPath(a,start,target),approach=g.point&&distance(from,a.nodes[start])>.01?from:undefined;
  const metres=geoLength(a,path)+(approach?distance(approach,a.nodes[start]):0),slow=s.needs.energy<20?2:1;
  if(metres<.01)throw new Error('You are already here.');
  g.node=start;g.walk={path,approach,startedAt:now,seconds:Math.max(.3,metres/3.4*slow),minutes:Math.max(1,Math.ceil(metres/80)*slow)};
  if(!approach)delete g.point;
  return 'Walking along connected sidewalks.';
 }
 if(c.type==='geo_building'||c.type==='geo_leave'){const d=a.doors.find(d=>d.place===c.id&&geoAtNode(a,g,d.node));if(!d)throw new Error('Walk to the marked entrance first.');const p=placeById(d.place);if(!p)throw new Error('Unknown building.');if(c.type==='geo_building'&&!accessibleDoor(s,d))throw new Error('This building is not available to your character.');g.node=d.node;delete g.point;if(g.freeMetres){advanceLife(s,1);delete g.freeMetres;}s.position=entrance(p);s.location=p.id;s.district=p.district;if(!s.visitedPlaces.includes(p.id))s.visitedPlaces.push(p.id);if(c.type==='geo_leave'){delete s.geo;return 'Returned to the city map at '+p.name+'.';}return interiorCommand(s,{type:'enter_'+d.kind,id:d.place},now)!;}
 if(c.type==='geo_rest'){advanceLife(s,60);s.needs.energy=Math.min(100,s.needs.energy+30);s.needs.fun=Math.min(100,s.needs.fun+10);return 'Rested safely off the road for one game hour.';}
 if(c.type==='appearance'||c.type==='wait'){requireNeeds(s,c);return lifeAction(s,c);}
 throw new Error('Walk to a mapped entrance, enter a building, or return to the city map to do that.');
}
