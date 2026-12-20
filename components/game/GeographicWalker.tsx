'use client';
import {MAPPED_STATION} from '@/lib/game/station-profiles';
import Html from './ProjectedHtml';
import {useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {useThree,useFrame} from '@react-three/fiber';

import * as THREE from 'three';
import type {FixedStreetControl} from './FixedStreetCamera';
import RealisticHuman from './RealisticHuman';
import type {GameState,Command} from '@/lib/game/engine';
import type {RealArea} from '@/lib/game/real-toronto';
import {accessibleDoor,geographicPosition,geoAtNode,type GeographicArea} from '@/lib/game/geographic-navigation';
import {FREE_MOVE_LIMIT,FREE_WALK_SPEED,freeStreetSegment,slideStreetStep,streetDistance,validFreeStreetPoint} from '@/lib/game/geographic-roam';
import type {Point} from '@/lib/game/world';
export type GeographicPlay={game:GameState;nav:GeographicArea;send:(c:Command)=>Promise<boolean>;busy:boolean;movementEnabled:boolean;touchKeys:RefObject<Set<string>>};
const directions:Record<string,[number,number]>={w:[0,1],a:[-1,0],s:[0,-1],d:[1,0],arrowup:[0,1],arrowleft:[-1,0],arrowdown:[0,-1],arrowright:[1,0]};
const samePoint=(a:Point,b:Point)=>streetDistance(a,b)<.005;

export default function GeographicWalker({play,controls,area,reset=0}:{play:GeographicPlay;controls:FixedStreetControl;area:RealArea;reset?:number}){
 const {nav,game,send,busy,movementEnabled,touchKeys}=play,g=game.geo!;const avatar=useRef<THREE.Group>(null),last=useRef<THREE.Vector3|null>(null),yaw=useRef(0),{camera,invalidate,gl}=useThree();
 // Render a simulated facade door only where a source wall actually intersects
 // a short ray from the approach. Never show a free-standing fabricated doorway.
 const facadeDoors=useMemo(()=>{const result=new Map<string,{point:THREE.Vector3;yaw:number}>();const v=(i:number)=>new THREE.Vector3(...area.vertices.slice(i*3,i*3+3).map(x=>x*area.unit) as [number,number,number]);for(const d of nav.doors){if(d.building===null)continue;const b=area.buildings.find(b=>b[0]===d.building);if(!b)continue;const p=nav.nodes[d.node],origin=new THREE.Vector3(p[0],1.12,p[1]);let best=2.0;for(let i=b[5]*3;i<(b[5]+b[6])*3;i+=3){const a=v(area.indices[i]),c=v(area.indices[i+1]),e=v(area.indices[i+2]);if(Math.min(a.y,c.y,e.y)>1.12||Math.max(a.y,c.y,e.y)<1.12)continue;const normal=c.clone().sub(a).cross(e.clone().sub(a)).normalize();if(Math.abs(normal.y)>.2)continue;const dir=normal.clone().setY(0).normalize();if(dir.dot(origin.clone().sub(a))>0)dir.negate();const hit=new THREE.Ray(origin,dir).intersectTriangle(a,c,e,false,new THREE.Vector3());if(hit){const dist=origin.distanceTo(hit);if(dist<best){best=dist;const outward=dir.clone().negate();result.set(d.place,{point:hit.addScaledVector(outward,.09),yaw:Math.atan2(outward.x,outward.z)});}}}}return result},[nav,area]);
 const start=geographicPosition(nav,g).point;
 const roam=useRef<{point:Point;saved:Point;pending:Point|null;lastSync:number;destination:Point|null;guided:boolean;cancelPending:boolean}>({point:start,saved:start,pending:null,lastSync:0,destination:null,guided:!!g.walk,cancelPending:false});
 const keys=useRef(new Set<string>()),[moving,setMoving]=useState(false),movingRef=useRef(false);
 const current=useRef({g,busy,send,movementEnabled,energy:game.needs.energy});current.current={g,busy,send,movementEnabled,energy:game.needs.energy};
 const cameraOffset=useRef(new THREE.Vector3(0,.8,5.3));
 const motor=useMemo(()=>({forward:new THREE.Vector3(),right:new THREE.Vector3(),p:new THREE.Vector3(),target:new THREE.Vector3(),desired:new THREE.Vector3()}),[]);
 useEffect(()=>{const p=geographicPosition(nav,g).point;last.current=new THREE.Vector3(p[0],0,p[1]);const target=new THREE.Vector3(p[0],1.4,p[1]);controls.target.copy(target);
   // Orient the camera along the actual nearest street, rather than along
   // an entrance approach that may face directly into a building wall.
   let near={distance:Infinity,x:0,z:1,offset:0};
   for(const road of area.roads){if(!road.name||road.code<201200||road.code>201500)continue;for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<4)continue;
    const f=THREE.MathUtils.clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(len*len),0,1),x=a[0]+dx*f,z=a[1]+dz*f,distance=Math.hypot(p[0]-x,p[1]-z);
    if(distance<near.distance)near={distance,x:dx/len,z:dz/len,offset:((p[0]-x)*(-dz/len)+(p[1]-z)*(dx/len))};
   }}
   const bounds=area.buildings.map(b=>{let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;for(let k=b[5]*3;k<(b[5]+b[6])*3;k++){const i=area.indices[k]*3,x=area.vertices[i]*area.unit,z=area.vertices[i+2]*area.unit;x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}return [x0,z0,x1,z1];});
   const towardRoad=near.offset>0?-1:1,side=new THREE.Vector3(-near.z,0,near.x).multiplyScalar(towardRoad*.6),dir=new THREE.Vector3(near.x,0,near.z);
   let candidate=target.clone().addScaledVector(dir,-5.3).add(side).add(new THREE.Vector3(0,.8,0));
   const blocked=(q:THREE.Vector3)=>bounds.some(b=>q.x>b[0]-.18&&q.x<b[2]+.18&&q.z>b[1]-.18&&q.z<b[3]+.18);
   if(blocked(candidate)){dir.negate();candidate=target.clone().addScaledVector(dir,-4.0).add(side).add(new THREE.Vector3(0,.8,0));}
   if(blocked(candidate))candidate=target.clone().addScaledVector(side,3).add(new THREE.Vector3(0,1.2,0));
   camera.position.copy(candidate);cameraOffset.current.copy(candidate).sub(target);yaw.current=Math.atan2(dir.x,dir.z);if(avatar.current)avatar.current.rotation.y=yaw.current;
  controls.reset();invalidate();
 },[nav,camera,controls,area,reset,invalidate]);
 // An acknowledged local save is the source of truth. A short prediction
 // buffer keeps input responsive even during the browser's save transaction.
 useEffect(()=>{
  const r=roam.current;if(g.walk)return;
  const actual=g.point||nav.nodes[g.node];
  if(r.guided){r.guided=false;r.point=r.saved=[...actual];r.pending=null;r.destination=null;}
  else if(!samePoint(actual,r.saved)&&(!r.pending||!samePoint(actual,r.pending))){
   r.point=r.saved=[...actual];r.pending=null;r.destination=null;
  }
 },[g.point,g.node,g.walk,nav]);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{const key=e.key.toLowerCase();if(!directions[key]||e.ctrlKey||e.metaKey||e.altKey||!current.current.movementEnabled||['INPUT','SELECT','TEXTAREA'].includes((e.target as HTMLElement)?.tagName)||(e.target as HTMLElement)?.isContentEditable)return;e.preventDefault();keys.current.add(key);roam.current.destination=null};
  const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase());
  const clear=()=>{keys.current.clear();touchKeys.current.clear();roam.current.destination=null;};
  const visibility=()=>{if(document.hidden)clear()};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);document.addEventListener('visibilitychange',visibility);
  return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',visibility);clear()};
 },[nav,touchKeys]);
 // Raycast directly from the real canvas, not through other interactive
 // scene meshes: pavement taps must work even when a facade or marker has
 // its own pointer handlers. A drag remains a look gesture, not a walk.
 useEffect(()=>{
  const canvas=gl.domElement,ray=new THREE.Raycaster(),screen=new THREE.Vector2(),floor=new THREE.Plane(new THREE.Vector3(0,1,0),-.108),hit=new THREE.Vector3();
  let start:{id:number;x:number;y:number}|null=null;
  const down=(e:PointerEvent)=>{if(e.isPrimary&&e.button===0)start={id:e.pointerId,x:e.clientX,y:e.clientY};};
  const up=(e:PointerEvent)=>{
   const before=start;start=null;
   if(!before||before.id!==e.pointerId||Math.hypot(e.clientX-before.x,e.clientY-before.y)>5||!current.current.movementEnabled||current.current.g.walk)return;
   const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
   screen.set((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);camera.updateMatrixWorld();ray.setFromCamera(screen,camera);
   if(!ray.ray.intersectPlane(floor,hit))return;const target:Point=[hit.x,hit.z];
   if(!validFreeStreetPoint(nav.id,target))return;
   roam.current.destination=target;keys.current.clear();touchKeys.current.clear();
  };
  const cancel=()=>{start=null};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);window.addEventListener('blur',cancel);
  return()=>{canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',cancel);window.removeEventListener('blur',cancel)};
 },[gl,camera,nav,touchKeys]);
 useFrame((_,dt)=>{
  if(!avatar.current)return;
  const state=current.current,r=roam.current,t=performance.now();
  const input=new Set([...keys.current,...touchKeys.current]);
  let p:Point,walking=false;
  if(state.g.walk){
   r.guided=true;const q=geographicPosition(nav,state.g);p=q.point;walking=true;yaw.current=q.yaw;
   if(input.size&&state.movementEnabled&&!state.busy&&!r.cancelPending){r.cancelPending=true;void state.send({type:'geo_cancel'}).finally(()=>{r.cancelPending=false})}
  }else{
   if(r.guided){r.guided=false;r.point=r.saved=[...(state.g.point||nav.nodes[state.g.node])];r.pending=null;}
   p=r.point;
   let mx=0,mz=0;
   if(state.movementEnabled&&state.energy>0&&(!state.busy||!!r.pending)){
    if(input.size){
     r.destination=null;let side=0,front=0;for(const k of input){const d=directions[k];if(d){side+=d[0];front+=d[1]}}
     camera.getWorldDirection(motor.forward);motor.forward.y=0;motor.forward.normalize();motor.right.set(-motor.forward.z,0,motor.forward.x);
     mx=motor.forward.x*front+motor.right.x*side;mz=motor.forward.z*front+motor.right.z*side;
    }else if(r.destination){mx=r.destination[0]-p[0];mz=r.destination[1]-p[1];if(Math.hypot(mx,mz)<.08){r.destination=null;mx=mz=0}}
    const len=Math.hypot(mx,mz);
    if(len>1e-6){
     const step=Math.min(FREE_WALK_SPEED*(state.energy<20?.5:1)*Math.min(dt,.25),r.destination?len:Infinity),next=slideStreetStep(nav.id,p,mx/len*step,mz/len*step);
     const anchor=r.pending||r.saved;
     // The server also sweeps this exact segment. If a corner prevents a
     // straight save, flush the current point before moving past the corner.
     if(streetDistance(anchor,next)<=FREE_MOVE_LIMIT-.05&&freeStreetSegment(nav.id,anchor,next)){
      walking=streetDistance(p,next)>.0001;
      if(walking){yaw.current=Math.atan2(next[0]-p[0],next[1]-p[1]);p=r.point=next;}
      else if(r.destination)r.destination=null;
     }
    }
   }else if(!state.movementEnabled){keys.current.clear();touchKeys.current.clear();r.destination=null;}
   const dirty=streetDistance(r.saved,r.point)>.015;
   if(dirty&&!r.pending&&!state.busy&&(t-r.lastSync>180||!walking)){
    const target:Point=[...r.point];r.pending=target;r.lastSync=t;
    void state.send({type:'geo_move',point:target}).then(ok=>{
     if(ok)r.saved=target;
     else{r.point=[...r.saved];r.destination=null;keys.current.clear();touchKeys.current.clear();}
    }).finally(()=>{r.pending=null});
   }
  }
  if(movingRef.current!==walking){movingRef.current=walking;setMoving(walking);}
  motor.p.set(p[0],.09,p[1]);avatar.current.position.copy(motor.p);avatar.current.rotation.y=yaw.current;
  // Follow above the sidewalk at a fixed height. Shorten the camera boom if
  // a building would otherwise obstruct it; never orbit or expose the city underside.
  motor.target.set(p[0],1.4,p[1]);motor.desired.copy(motor.target).add(cameraOffset.current);
  const base:Point=[p[0],p[1]],desired:Point=[motor.desired.x,motor.desired.z];
  if(!freeStreetSegment(nav.id,base,desired,.08)){
   let lo=0,hi=1;for(let i=0;i<8;i++){const f=(lo+hi)/2,q:Point=[base[0]+(desired[0]-base[0])*f,base[1]+(desired[1]-base[1])*f];if(freeStreetSegment(nav.id,base,q,.08))lo=f;else hi=f}
   motor.desired.copy(motor.target).addScaledVector(cameraOffset.current,Math.max(.035,lo-.015));motor.desired.y=Math.max(1.8,motor.desired.y);
  }
  camera.position.copy(motor.desired);controls.target.copy(motor.target);controls.update();last.current=motor.p;
 });
 return <>
 <group ref={avatar}><RealisticHuman appearance={game.life.appearance} minutes={game.minutes} scale={1} action={g.walk||moving?'walk':'idle'}/></group>
 {nav.id===MAPPED_STATION.area&&<group position={[nav.nodes[MAPPED_STATION.node][0],.1,nav.nodes[MAPPED_STATION.node][1]]}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.45,.68,24]}/><meshBasicMaterial color="#d62930" side={THREE.DoubleSide}/></mesh><Html position={[0,2.5,0]} center><button className="geo-door-marker" disabled={busy||!!g.walk||geoAtNode(nav,g,MAPPED_STATION.node)} onClick={()=>send({type:'geo_walk',id:'station:coxwell'})}>Coxwell TTC</button></Html></group>}{nav.doors.map(d=>{const p=nav.nodes[d.node],facade=facadeDoors.get(d.place),glass=d.kind!=='home';return <group key={d.place} position={[p[0],.1,p[1]]}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.4,.62,24]}/><meshBasicMaterial color={geoAtNode(nav,g,d.node)?'#d4ec90':'#467c6a'} side={THREE.DoubleSide}/></mesh>{facade&&<group position={[facade.point.x-p[0],facade.point.y-.1,facade.point.z-p[1]]} rotation={[0,facade.yaw,0]}><mesh><boxGeometry args={[1.27,2.24,.14]}/><meshStandardMaterial color={glass?"#c6cbd0":"#f1efeb"} metalness={.16} roughness={.55}/></mesh><mesh position={[0,0,.081]}><boxGeometry args={[1.08,2.07,.035]}/><meshStandardMaterial color={glass?"#526b79":"#344047"} metalness={glass?.4:.06} roughness={glass?.28:.6}/></mesh><mesh position={[.4,-.01,.13]}><boxGeometry args={[.05,.32,.055]}/><meshStandardMaterial color="#e5e8e7" metalness={.6} roughness={.3}/></mesh></group>}<Html position={[0,2.6,0]} center zIndexRange={[8,3]}><button className="geo-door-marker" disabled={busy||!!g.walk||geoAtNode(nav,g,d.node)&&d.kind!=='gateway'&&!accessibleDoor(game,d)} onClick={()=>send(geoAtNode(nav,g,d.node)?(d.kind==='gateway'?{type:'geo_leave',id:d.place}:{type:'geo_building',id:d.place}):{type:'geo_walk',id:d.place})}>{geoAtNode(nav,g,d.node)?(d.kind==='gateway'?'Return to city map':accessibleDoor(game,d)?'Enter '+d.label:'Restricted entrance'):d.label}</button></Html></group>})}</>;
}
