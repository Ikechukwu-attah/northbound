import type {RealArea,GeoPoint,RealRoad} from './real-toronto';
import {signalColour,streetFurniture,type Junction} from './street-furniture';
import {FLEXITY_LENGTH,TRACK_OFFSET,mappedStreetcars,streetcarRoute} from './mapped-transit';
export type TrafficPath={id:string;name:string;width:number;points:GeoPoint[];distances:number[];length:number};
export type TrafficVehicle={id:string;kind:'car'|'bus'|'streetcar';model:string;path:TrafficPath;direction:1|-1;offset:number;length:number;speed:number;phase:number;route?:string};
export type MovingPose={x:number;z:number;yaw:number;scale:number;visible:boolean;route?:string};
const distance=(a:GeoPoint,b:GeoPoint)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const same=(a:GeoPoint,b:GeoPoint)=>distance(a,b)<.12;
const aligned=(a:GeoPoint,b:GeoPoint,c:GeoPoint)=>{const x=b[0]-a[0],z=b[1]-a[1],u=c[0]-b[0],v=c[1]-b[1];return (x*u+z*v)/(Math.hypot(x,z)*Math.hypot(u,v)||1)>.92};
const roadKey=(r:RealRoad)=>r.name.trim().toLowerCase()+'|'+r.width;
/** Join compatible source centrelines at shared endpoints, not fictional
 * shortcuts. Keep bends gentle enough for the current rigid vehicle shells. */
export function trafficPaths(area:RealArea):TrafficPath[]{
 const groups=new Map<string,RealRoad[]>();
 for(const r of area.roads){if(r.code<201200||r.code>201500||!r.name||r.width<7)continue;const k=roadKey(r),g=groups.get(k)||[];g.push(r);groups.set(k,g)}
 const result:TrafficPath[]=[];
 for(const roads of groups.values()){
  const pending=roads.flatMap(r=>r.points.slice(1).flatMap((b,i)=>distance(r.points[i],b)>.1?[{a:r.points[i],b,id:r.id+':'+i}]:[]));
  while(pending.length){
   const first=pending.shift()!,points=[first.a,first.b];let changed=true;
   while(changed){changed=false;
    for(let i=0;i<pending.length;i++){const s=pending[i],end=points[points.length-1],prev=points[points.length-2],start=points[0],next=points[1];
     const append=same(end,s.a)?s.b:same(end,s.b)?s.a:null,prepend=same(start,s.a)?s.b:same(start,s.b)?s.a:null;
     if(append&&aligned(prev,end,append)&&!points.some(p=>same(p,append))){points.push(append);pending.splice(i,1);changed=true;break}
     if(prepend&&aligned(prepend,start,next)&&!points.some(p=>same(p,prepend))){points.unshift(prepend);pending.splice(i,1);changed=true;break}
    }
   }
   const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+distance(points[i-1],points[i]));
   const length=distances[distances.length-1];if(length>=55)result.push({id:first.id,name:roads[0].name,width:roads[0].width,points,distances,length});
  }
 }
 return result.sort((a,b)=>b.length-a.length);
}
function at(path:TrafficPath,s:number):{point:GeoPoint;dx:number;dz:number}{
 s=Math.max(0,Math.min(path.length,s));let i=1;while(i<path.distances.length-1&&path.distances[i]<s)i++;
 const a=path.points[i-1],b=path.points[i],length=path.distances[i]-path.distances[i-1],dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length,t=s-path.distances[i-1];
 return {point:[a[0]+dx*t,a[1]+dz*t],dx,dz};
}
function nearest(path:TrafficPath,x:number,z:number){
 let best={distance:Infinity,s:0,side:0,dx:0,dz:1};
 for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i],len=distance(a,b),dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,t=Math.max(0,Math.min(len,(x-a[0])*dx+(z-a[1])*dz)),px=a[0]+dx*t,pz=a[1]+dz*t,d=Math.hypot(x-px,z-pz);if(d<best.distance)best={distance:d,s:path.distances[i-1]+t,side:(x-px)*dz-(z-pz)*dx,dx,dz};}
 return best;
}
const modulo=(x:number,n:number)=>((x%n)+n)%n;
/** Traffic travels in a lane at metres per second. At the end of a sampled
 * corridor it leaves the simulated area before another vehicle is spawned. */
const trafficSpan=(v:TrafficVehicle)=>v.path.length-v.length-2;
const trafficCycle=(v:TrafficVehicle)=>trafficSpan(v)+Math.max(12,v.length);
export function movingTrafficPose(v:TrafficVehicle,seconds:number):MovingPose{
 return trafficProgressPose(v,modulo(v.phase+seconds*v.speed,trafficCycle(v)));
}
export function trafficProgressPose(v:TrafficVehicle,progress:number):MovingPose{
 const margin=v.length/2+1,span=trafficSpan(v);
 const visible=progress<=span;
 const along=v.direction===1?margin+Math.min(span,progress):v.path.length-margin-Math.min(span,progress);
 const {point,dx,dz}=at(v.path,along),tx=dx*v.direction,tz=dz*v.direction;
 return {x:point[0]+tz*v.offset,z:point[1]-tx*v.offset,yaw:Math.atan2(tx,tz)+(v.kind==='car'?Math.PI:0),scale:1,visible,route:v.route};
}
export function mappedTraffic(area:RealArea):TrafficVehicle[]{
 const paths=trafficPaths(area),fleet:TrafficVehicle[]=[];
 const focus=paths.slice().sort((a,b)=>Math.min(...a.points.map(p=>Math.hypot(...p)))-Math.min(...b.points.map(p=>Math.hypot(...p))));
 // Preserve the existing hero streetcar pose on the welcome shot, then advance it on its actual corridor.
 for(const p of mappedStreetcars(area)){
  const candidates=paths.filter(a=>streetcarRoute(a.name)===p.route&&a.length>FLEXITY_LENGTH+18).map(path=>({path,near:nearest(path,p.x,p.z)})).sort((a,b)=>a.near.distance-b.near.distance);
  const match=candidates[0];if(!match||match.near.distance>TRACK_OFFSET+.6)continue;
  const {path,near}=match,direction:1|-1=Math.sin(p.yaw)*near.dx+Math.cos(p.yaw)*near.dz>=0?1:-1;
  const phase=(direction===1?near.s:path.length-near.s)-FLEXITY_LENGTH/2-1;
  fleet.push({id:'ttc-'+p.route,kind:'streetcar',model:'ttc-streetcar',path,direction,offset:TRACK_OFFSET,length:FLEXITY_LENGTH,speed:6.2,phase:Math.max(0,phase),route:p.route});
 }
 const busPath=focus.find(p=>/^coxwell (ave|avenue)\b/i.test(p.name)&&p.width>=9&&p.length>65);
 if(busPath)fleet.push({id:'ttc-bus',kind:'bus',model:'ttc-bus',path:busPath,direction:1,offset:Math.max(2,busPath.width/2-1.6),length:12.1,speed:7,phase:busPath.length*.37});
 let carCount=0;
 for(const path of focus.slice(0,30)){
  if(streetcarRoute(path.name)&&path.width<11)continue; // no fictitious driving lane next to narrow track
  for(const direction of [1,-1] as const){
   if(fleet.some(v=>v.kind==='bus'&&v.path===path&&v.direction===direction))continue;
   const count=Math.min(5,Math.max(1,Math.floor(path.length/65)));
   const spacing=(path.length-6.8+12)/count,speed=8+(carCount%3)*.6;
   for(let j=0;j<count&&carCount<100;j++){
    // Parallel lanes use a shared speed and spacing; never park or reverse on the road.
    fleet.push({id:'car-'+carCount,kind:'car',model:['car-white','car-slate','car-red-suv'][carCount%3],path,direction,offset:Math.max(1.75,path.width/2-1.55),length:4.8,speed,phase:(j+(direction===1?.25:.65))*spacing});carCount++;
   }
  }
  if(carCount>=100)break;
 }
 return fleet;
}

export type SignalStop={progress:number;junction:Junction;group:number};
export function signalStops(area:string,v:TrafficVehicle):SignalStop[]{
 const stops:SignalStop[]=[];
 for(const junction of streetFurniture(area).signals){
  const group=junction.roads.findIndex(name=>name===v.path.name);if(group<0)continue;
  const near=nearest(v.path,...junction.centre);if(near.distance>1.3)continue;
  const margin=v.length/2+1,fromStart=v.direction===1?near.s:v.path.length-near.s;
  // Stop the vehicle's front before the intersecting roadway and leave a crossing.
  const progress=fromStart-margin-junction.widths[1-group]/2-2-v.length/2;
  if(progress>=0&&progress<trafficSpan(v))stops.push({progress,junction,group});
 }
 return stops.sort((a,b)=>a.progress-b.progress);
}
type Drive={progress:number;speed:number};
export function startTraffic(v:TrafficVehicle):Drive{return {progress:modulo(v.phase,trafficCycle(v)),speed:v.speed};}
/** Advance along source lanes. Red/amber signals constrain progress; following
 * distance is enforced on each simulated lane without changing its centreline. */
export function stepTraffic(fleet:TrafficVehicle[],states:Drive[],stops:SignalStop[][],seconds:number,dt:number):Drive[]{
 const order=fleet.map((v,i)=>({v,i})).sort((a,b)=>states[b.i].progress-states[a.i].progress);
 const next=states.map(s=>({...s}));
 for(const {v,i} of order){
  const state=states[i],span=trafficSpan(v),cycle=trafficCycle(v);let limit=Infinity;
  if(state.progress<=span){
   for(const stop of stops[i]){
    if(stop.progress<state.progress-.001)continue;
    const colour=signalColour(stop.junction,stop.group,seconds),distance=stop.progress-state.progress;
    // On amber, proceed only if normal braking would be unsafe.
    if(colour==='red'||colour==='amber'&&distance>=state.speed*state.speed/7)limit=Math.min(limit,Math.max(0,distance));
   }
   for(let k=0;k<fleet.length;k++){
    const w=fleet[k];if(k===i||w.path!==v.path||w.direction!==v.direction||Math.abs(w.offset-v.offset)>.7)continue;
    const lead=states[k].progress+(w.length-v.length)/2;
    if(lead>state.progress&&states[k].progress<=trafficSpan(w))limit=Math.min(limit,Math.max(0,next[k].progress+(w.length-v.length)/2-state.progress-(w.length+v.length)/2-2.5));
   }
  }else{
   // Do not re-enter the sampled road directly on a waiting car.
   for(let k=0;k<fleet.length;k++){const w=fleet[k];if(k!==i&&w.path===v.path&&w.direction===v.direction&&Math.abs(w.offset-v.offset)<.7&&states[k].progress<Math.max(w.length,v.length)+2.5&&state.progress+v.speed*dt>=cycle)limit=0;}
  }
  const target=Math.min(v.speed,Math.sqrt(2*3.5*limit)),speed=Math.min(target,state.speed+2.4*dt);
  const travel=Math.min(limit,speed*dt);
  next[i]={progress:modulo(state.progress+travel,cycle),speed:travel/dt||0};
 }
 return next;
}
