import {MAPPED_STATION,centerPlatform} from './station-profiles';
import {transitSeats,TRANSIT_POLES,surfaceBoarding} from './transit-kit';
import {metricMode,metricObject,metricObstacles} from './metric-cabin';
import type {GameState,Command} from './engine';
import {fareFor} from './engine';
import {advanceLife} from './life';
import {FARE,LINES,nearestStop,stopById,transitRoute,serviceOpen,fareMonth,type Leg} from './transit';
import {distance,pathLength,pointAlong,districtAt,nearbyPlace,placeById,type Point} from './world';
import {interiorPath,interiorSegment,insideWalkable,type HomeLayout} from './interiors';
export type TransitState={layoutVersion?:number;origin:string;destination:string;legs:Leg[];index:number;mappedOrigin?:{area:string;node:number;originPlace:string};outsideExit?:boolean;exitIntent?:'home'|'street'|'destination';exitDestination?:string;stage:'outside'|'entrance'|'platform'|'boarding'|'riding'|'arrival'|'exit';mode:'subway'|'bus'|'streetcar';night:boolean;paid:boolean;validated?:boolean;requested:boolean;paidArea?:boolean;departAt?:number;readyAt:number;position:Point;seat?:string;movement?:{path:Point[];startedAt:number;seconds:number;object?:string}};
export type TransitObject={id:string;label:string;point:Point;use:Point};
// The simulated station facade and collision graph share these door dimensions.
export const STATION_DOOR_Z=-2;
export const STATION_DOOR_HALF_WIDTH=1.1;
export const STATION_ENTRANCE:Point=[0,-2.8];
export const atStationThreshold=(p:Point)=>Math.abs(p[0])<=.55&&p[1]<=-2.35&&p[1]>=-3.15;
export const inVehicle=(t:TransitState)=>['boarding','riding','arrival'].includes(t.stage);
export const transitStop=(t:TransitState)=>stopById((t.stage==='exit'||t.outsideExit)?t.legs[t.index].to:t.legs[t.index].from)!;
const modeFor=(t:TransitState)=>t.night?'bus':LINES.find(l=>l.id===t.legs[t.index].line)!.mode;
/** Car sign / platform label: the current station while stopped, the next while moving. */
export const boardSign=(t:TransitState)=>({label:t.stage==='riding'?'NEXT STOP':'AT STOP',name:stopById((['riding','arrival','exit'].includes(t.stage)||t.outsideExit)?t.legs[t.index].to:t.legs[t.index].from)!.name});
/** This arrival is the rider's own stop (destination or line transfer), not a brief pass-through. */
const isHoldStop=(t:TransitState)=>!!t.exitIntent||t.index===t.legs.length-1||t.legs[t.index+1]?.line!==t.legs[t.index].line||(t.mode!=='subway'&&t.requested);
/** A subway station is a fare-paid area: buses there can be boarded without re-tapping. */
const isSubwayStop=(id:string)=>LINES.some(l=>l.mode==='subway'&&l.stops.includes(id));
export function transitObjects(t:TransitState):TransitObject[]{
 if(t.stage==='outside')return [...(!t.outsideExit?[{id:'enter',label:'Enter station',point:[0,STATION_DOOR_Z] as Point,use:STATION_ENTRANCE}]:[]),{id:'street',label:'Leave station',point:[0,6.5],use:[0,5.5]}];
 if(t.stage==='entrance')return [{id:'gate',label:'Tap PRESTO · Enter platform',point:[0,-2],use:[0,0]},{id:'street',label:'Return to street',point:[0,6.5],use:[0,5.5]}];
 if(t.stage==='platform')return [{id:'board',label:'Board '+(t.mode==='subway'?'train':t.mode),point:t.mode==='subway'?[3,-2]:surfaceBoarding(t.mode).door,use:t.mode==='subway'?[1.5,-2]:surfaceBoarding(t.mode).landing},{id:'street',label:'Exit to street',point:[0,6.5],use:[0,5.5]}];
 if(t.stage==='exit')return [{id:'street',label:'Walk out of station',point:[0,6.5],use:[0,5.5]}];
 const sub=t.mode==='subway';
 const targets:TransitObject[]=[...(!t.validated?[{id:'reader',label:'Tap card · Fare $'+(FARE.adult/100).toFixed(2),point:[1.8,6.6] as Point,use:[.3,6] as Point}]:[]),
 ...[-3,0,3].map((z,n)=>({id:'seat-'+n,label:'Sit here',point:[-2,z] as Point,use:[-.6,z] as Point})),
 {id:'stand',label:'Stand · Hold rail',point:[1,1] as Point,use:[0,1] as Point},
 ...(sub?[]:[{id:'request',label:t.requested?'Stop requested':'Request stop / exit',point:[1.8,-4.5] as Point,use:[.4,-4.5] as Point}]),
 {id:'door',label:t.stage==='boarding'?'Step back off at '+stopById(t.legs[t.index].from)!.name:t.stage==='arrival'?'Exit at '+stopById(t.legs[t.index].to)!.name:sub?'Exit door · opens at the stop':'Exit door · wait for stop',point:[2.8,5] as Point,use:[.7,5] as Point}];
 return metricMode(t.mode)?targets.map(o=>({...o,...metricObject(t.mode,o.id,t.legs[t.index].line,t.stage)})):targets;
}
export function transitLayout(t:TransitState):HomeLayout{
 const vehicle=inVehicle(t),metric=vehicle&&metricMode(t.mode),objects=vehicle?(metric?metricObstacles(t.mode,t.legs[t.index].line):transitSeats(t.mode)).map((seat,n)=>({...seat,id:'chair'+n,kind:'chair' as const})):t.stage==='outside'||t.stage==='entrance'?[]:[{id:'platform-bench',kind:'chair' as const,x:-4,z:0,width:1.4,depth:3}];
 return {tier:'room',width:vehicle?6:12,depth:vehicle?18:14,door:[0,5.5],doors:[],objects,walls:vehicle?metric?[]:[...TRANSIT_POLES.map(([x,z])=>({x,z,width:.08,depth:.08})),...(t.mode==='bus'?[{x:-1.75,z:8,width:2.7,depth:1.8}]:t.mode==='streetcar'?[{x:-1.5,z:7.7,width:1.1,depth:1.1}]:[])]:t.stage==='outside'?[...[-1,1].map(side=>({x:side*(6+STATION_DOOR_HALF_WIDTH)/2,z:STATION_DOOR_Z,width:6-STATION_DOOR_HALF_WIDTH,depth:.3})),...[-1,1].map(side=>({x:side*STATION_DOOR_HALF_WIDTH,z:-2.95,width:.12,depth:1.6})),{x:0,z:-3.85,width:2.4,depth:.18}]:t.stage==='entrance'?[{x:0,z:-2,width:12,depth:.7}]:t.mode==='subway'?[{x:4.4,z:0,width:.3,depth:14},...(centerPlatform(transitStop(t).id,t.legs[t.index].line)?[{x:-4.4,z:0,width:.3,depth:14}]:[])]:[{x:5.2,z:0,width:1.9,depth:14}],bathroom:{x:0,z:0,width:0,depth:0},palette:{floor:'#aaa99e',wall:'#e4e2d7',accent:'#da291c'}};
}
export function transitPosition(t:TransitState,now=Date.now()):Point{return t.movement?pointAlong(t.movement.path,Math.max(0,Math.min(1,(now-t.movement.startedAt)/(t.movement.seconds*1000)))):t.position;}
export function transitStatus(t:TransitState,now=Date.now()){
 if(t.movement)return 'Walking to '+(transitObjects(t).find(o=>o.id===t.movement?.object)?.label||'your spot')+'…';
 if(t.exitIntent&&t.stage==='riding')return 'Leaving at the next stop'+(t.exitIntent==='home'?' · then walking home':'');
 if(t.stage==='outside')return t.outsideExit?'Outside the station · Walk to the street':'Walk to the station entrance';
 if(t.stage==='entrance')return 'Walk to the fare gate and tap your card';
 if(t.stage==='platform')return now<t.readyAt?(t.mode==='subway'?'Wait behind the yellow line · Train arriving…':'Wait on the sidewalk · '+(t.mode==='bus'?'Bus':'Streetcar')+' arriving…'):(t.mode==='subway'?'Doors open · Walk over to board':t.mode==='bus'?'Front door open · Tap the door to board the bus':'Vehicle ready · Tap the boarding marker');
 if(t.stage==='boarding')return 'At '+stopById(t.legs[t.index].from)!.name+' · '+(t.validated?'Choose a seat or stand at the rail':'Tap your card at the reader');
 if(t.stage==='exit')return 'Off the train · Walk through the exit to the street';
 if(t.stage==='arrival'){const name=stopById(t.legs[t.index].to)!.name;if(t.departAt!=null)return 'At '+name+' · Doors open';return t.mode==='subway'||t.requested?'At '+name+' · Doors open · Walk to exit':'At '+name+' · Press the request strip to open the doors';}
 return 'Next stop: '+stopById(t.legs[t.index].to)!.name+(t.requested?' · Stop requested':t.seat?' · Seated':' · Standing');
}
/** Charges at most one fare per journey; returns the rider-facing fare line. */
function tap(s:GameState,t:TransitState){if(t.paid)return 'Transfer · $0';const cost=fareFor(s);if(cost>s.cash&&cost>0)throw new Error('Not enough money to tap. Exit to the street or use an active transfer.');s.cash-=cost;if(s.fareMonth!==fareMonth(s.minutes)){s.fareMonth=fareMonth(s.minutes);s.paidFares=0;}if(cost){s.paidFares++;s.transferUntil=s.minutes+FARE.transferMinutes;}t.paid=true;return cost>0?'Fare · $'+(cost/100).toFixed(2):'Transfer · $0';}
/** Preview the fare the next tap will charge, for the walk-over toast. */
const farePreview=(s:GameState,t:TransitState)=>t.paid?'Transfer · $0':fareFor(s)>0?'Fare · $'+(fareFor(s)/100).toFixed(2):'Transfer · $0';
function leave(s:GameState,at:string){const stop=stopById(at)!;s.position=stop.point;s.district=districtAt(stop.point);s.location=nearbyPlace(stop.point)?.id||'';if(!s.visited.includes(s.district))s.visited.push(s.district);s.bike=s.bike||s.visited.length>=3;const mapped=s.transit?.mappedOrigin;delete s.transit;if(mapped&&at===MAPPED_STATION.stop)s.geo={version:1,area:mapped.area,node:mapped.node,originPlace:mapped.originPlace};return 'Outside '+stop.name+'.';}
function operate(s:GameState,id:string,now:number){
 const t=s.transit!,o=transitObjects(t).find(o=>o.id===id);if(!o||distance(t.position,o.use)>.65&&!(id==='enter'&&atStationThreshold(t.position)))throw new Error('Walk to the transit object first.');
 if(id==='enter'&&t.stage==='outside'){t.stage='entrance';t.position=[0,5.5];return 'Inside '+transitStop(t).name+' · Follow signs to the fare gates.';}
 if(id==='street'){if(t.stage!=='outside'&&t.mode==='subway'){t.outsideExit=t.stage==='exit';t.stage='outside';t.position=[0,0];return 'Through the station doors.';}return leave(s,transitStop(t).id);}
 if(id==='gate'){const fare=tap(s,t);t.validated=true;t.stage='platform';t.position=[0,4];t.readyAt=now+2500;return fare+' · Card accepted. Follow the platform to the train.';}
 if(id==='board'){
  if(now<t.readyAt)throw new Error('Wait behind the yellow line until the vehicle doors open.');
  t.stage='boarding';t.validated=t.mode==='subway'||!!t.paidArea;t.position=[.5,6];delete t.seat;return t.validated?(t.paidArea&&t.mode!=='subway'?'Boarded in the fare-paid area — no tap needed. ':'Boarded. ')+'Choose a seat or the standing rail.':'Boarded. Tap at the green reader by the door.';
 }
 if(id==='reader'){const fare=tap(s,t);t.validated=true;return fare+' · Choose a seat or stand at the rail.';}
 if(id.startsWith('seat-')||id==='stand'){
  if(!t.validated)throw new Error('Tap your card at the reader first.');
  t.seat=id==='stand'?undefined:id;
  if(t.stage==='boarding'){t.stage='riding';t.readyAt=now+6000;s.tripCount++;}
  return (t.seat?'Seated. ':'Holding the rail. ')+transitStatus(t,now);
 }
 if(id==='request'){if(t.stage==='boarding')throw new Error('Choose a seat or stand before departure.');t.requested=true;return t.stage==='arrival'?'Exit requested. Doors are open.':'Stop requested for '+stopById(t.legs[t.index].to)!.name+'.';}
 if(id==='door'){
  if(t.stage==='boarding'){t.stage='platform';t.position=t.mode==='subway'?[1.5,-2]:surfaceBoarding(t.mode).landing;delete t.seat;return 'Back at the stop. Board again or return to the street.';}
  if(t.stage!=='arrival')throw new Error('The doors stay closed until the stop.');if(t.departAt!=null)throw new Error('This isn’t your stop — the train continues shortly.');if(t.mode!=='subway'&&!t.requested)throw new Error('Press the stop request button first.');
  const at=t.legs[t.index].to,final=!!t.exitIntent||t.index===t.legs.length-1,oldMode=t.mode;delete t.seat;delete t.movement;t.requested=false;
  if(final){if(t.mode!=='subway')return leave(s,at);t.stage='exit';t.position=[1.5,-2];return 'On the arrival platform. Walk to the station exit.';}
  const paidArea=isSubwayStop(at);t.index++;t.mode=modeFor(t);t.paidArea=paidArea;
  // Surface → subway: walk into the station and tap at the gate (a transfer is $0), rather than teleporting onto the platform.
  if(t.mode==='subway'&&oldMode!=='subway'){t.validated=false;t.stage='outside';t.position=[0,5.5];return 'Transfer at '+stopById(at)!.name+'. Enter the station and tap at the gate — your transfer is $0 — for '+LINES.find(l=>l.id===t.legs[t.index].line)!.name+'.';}
  t.stage='platform';t.position=[0,4];t.readyAt=now+2500;return 'Transfer at '+stopById(at)!.name+'. Board '+LINES.find(l=>l.id===t.legs[t.index].line)!.name+(paidArea&&t.mode!=='subway'?' · same fare-paid area, no tap needed':'')+'.';
 }
 throw new Error('Choose a transit object.');
}
/** An exit request is persisted with the passenger. Complete the existing
 * physical door/sidewalk route rather than clearing a journey or teleporting. */
function continueTransitExit(s:GameState,now:number):string{
 for(let transitions=0;transitions<5;transitions++){
  const t=s.transit;if(!t)return 'Outside the TTC.';
  if(t.stage==='riding'){t.requested=true;return transitStatus(t,now);}
  if(t.movement)return transitStatus(t,now);
  const id=inVehicle(t)?'door':'street';
  if(t.stage==='arrival'){delete t.departAt;t.requested=true;}
  const target=transitObjects(t).find(o=>o.id===id)!;
  const path=interiorPath(t.position,target.use,transitLayout(t));
  if(pathLength(path)>=.1){delete t.seat;t.movement={path,startedAt:now,seconds:Math.max(.2,pathLength(path)/2.8),object:id};return 'Walking to '+target.label+'…';}
  const message=operate(s,id,now);
  if(!s.transit)return message;
 }
 return 'Continue to the street exit.';
}
/** Authoritative physical journey; normal fast travel and old in-flight saves remain compatible. */
export function transitInteriorCommand(s:GameState,c:Command,now:number):string|null{
 if(c.type==='transit'&&(c.mode==='playable'||c.mode==='playable-bus')){
  if(s.interior)throw new Error('Exit your home or café first.');if(s.journey||s.transit)throw new Error('Finish your journey first.');const from=c.origin?stopById(c.origin):nearestStop(s.position),to=stopById(c.id||'');if(!from)throw new Error('Choose a boarding stop.');if(distance(s.position,from.point)>3)throw new Error('Walk to '+from.name+' first.');if(!to)throw new Error('Choose an exit stop.');const route=transitRoute(from.id,to.id,c.mode==='playable-bus'?'bus':undefined),night=!serviceOpen(s.minutes);delete s.life.restSeat;
  const t:TransitState={layoutVersion:5,origin:from.id,destination:to.id,legs:route.legs,index:0,stage:'entrance',mode:'subway',night,paid:false,requested:false,readyAt:now+2500,position:[0,5.5]};t.mode=modeFor(t);if(t.mode!=='subway')t.stage='platform';else t.stage='outside';s.transit=t;return transitStatus(t,now);
 }
 const t=s.transit;if(!t){if(c.type.startsWith('transit_'))throw new Error('Enter a station or board at a stop first.');return null;}
 if(c.type==='transit_home'||c.type==='transit_leave'||c.type==='transit_travel'){
  if(c.type==='transit_travel'&&!placeById(c.id||''))throw new Error('Choose a valid destination.');
  t.exitIntent=c.type==='transit_home'?'home':c.type==='transit_travel'?'destination':'street';
  t.exitDestination=c.type==='transit_travel'?c.id:undefined;
  if(t.movement){t.position=transitPosition(t,now);delete t.movement;}
  return continueTransitExit(s,now);
 }
 if(c.type==='transit_tick'){
  // Pull into every station: riding → brief arrival (doors open). Pass-through stops depart on the next tick; the rider's own stop (destination/transfer) holds for them to get off.
  if(t.stage==='riding'){
   if(now<t.readyAt)throw new Error('Still travelling to the next stop.');
   advanceLife(s,t.legs[t.index].minutes+(t.night&&t.index===0?20:0));
   t.stage='arrival';if(isHoldStop(t))delete t.departAt;else t.departAt=now+2200;
   return t.exitIntent?continueTransitExit(s,now):transitStatus(t,now);
  }
  if(t.stage==='arrival'){
   if(t.departAt==null||now<t.departAt)throw new Error('Doors are open at this stop.');
   delete t.departAt;t.index++;t.stage='riding';t.readyAt=now+6000;return transitStatus(t,now);
  }
  throw new Error('Still travelling to the next stop.');
 }
 if(c.type==='transit_arrive'){
  const m=t.movement;if(!m)throw new Error('There is no transit walk.');if(now<m.startedAt+m.seconds*1000)throw new Error('Still walking inside.');t.position=m.path[m.path.length-1];delete t.movement;
  if(m.object){try{const message=operate(s,m.object,now);return s.transit?.exitIntent?continueTransitExit(s,now):message;}catch(e){return e instanceof Error?e.message:'Choose the object again.';}}
  // Manual walking through the automatic double doors is also an entrance.
  if(t.exitIntent)return continueTransitExit(s,now);
  if(t.stage==='outside'&&!t.outsideExit&&atStationThreshold(t.position))return operate(s,'enter',now);
  return transitStatus(t,now);
 }
 if(c.type==='transit_use'||c.type==='transit_walk'){
  if(t.exitIntent)throw new Error('Your exit is already planned. Follow your character to the street.');
  if(t.movement)throw new Error('Finish walking inside first.');const o=transitObjects(t).find(o=>o.id===c.id);if(c.type==='transit_use'&&!o)throw new Error('Choose a transit object.');const target=o?.use||c.point;if(!target||!Array.isArray(target)||target.length!==2)throw new Error('Choose clear floor space.');
  const path=interiorPath(t.position,target,transitLayout(t));if(pathLength(path)<.1&&o)return operate(s,o.id,now);delete t.seat;t.movement={path,startedAt:now,seconds:Math.max(.2,pathLength(path)/2.8),object:o?.id};
  return o?.id==='gate'||o?.id==='reader'?farePreview(s,t):o?'Walking to '+o.label.replace(/ ·.*$/,'')+'…':'Walking to that spot…';
 }
 if(c.type==='appearance')return null;
 throw new Error('Use the transit objects, then exit at a stop before doing that.');
}

/** Added seat rows must not leave an older save inside furniture or following an obsolete route. */
export function migrateTransitInterior(s:GameState){const t=s.transit;if(!t||t.layoutVersion===5)return;
 if(t.layoutVersion===4){if(t.stage==='outside'&&t.movement?.object==='enter'){delete t.movement;}t.layoutVersion=5;return;}
 const layout=transitLayout(t),path=t.movement?.path;const savedSeat=inVehicle(t)&&t.seat&&metricMode(t.mode)?metricObject(t.mode,t.seat,t.legs[t.index].line,t.stage):undefined;if(savedSeat&&!t.movement){t.position=savedSeat.use;t.layoutVersion=5;return;}const blocked=!insideWalkable(t.position,layout)||path?.some((p,n)=>n>0&&!interiorSegment(path[n-1],p,layout));if(blocked){t.position=inVehicle(t)?[.5,6]:t.stage==='outside'||t.stage==='entrance'?[0,5.5]:[0,4];delete t.movement;delete t.seat;}t.layoutVersion=5;}
