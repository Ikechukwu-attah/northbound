'use client';
import {MAPPED_STATION} from '@/lib/game/station-profiles';
import Html from './ProjectedHtml';
import {useEffect,useMemo,useRef,type RefObject} from 'react';
import {useThree,useFrame,type ThreeEvent} from '@react-three/fiber';

import * as THREE from 'three';
import RealisticHuman from './RealisticHuman';
import type {GameState,Command} from '@/lib/game/engine';
import type {RealArea} from '@/lib/game/real-toronto';
import {accessibleDoor,geographicPosition,geoNearest,geoStep,type GeographicArea} from '@/lib/game/geographic-navigation';
export type GeographicPlay={game:GameState;nav:GeographicArea;send:(c:Command)=>void;busy:boolean};
export default function GeographicWalker({play,controls,view,area}:{play:GeographicPlay;controls:RefObject<any>;view:'aerial'|'street';area:RealArea}){
 const {nav,game,send,busy}=play,g=game.geo!;const avatar=useRef<THREE.Group>(null),last=useRef<THREE.Vector3|null>(null),yaw=useRef(0),{camera}=useThree();
 // Render a simulated facade door only where a source wall actually intersects
 // a short ray from the approach. Never show a free-standing fabricated doorway.
 const facadeDoors=useMemo(()=>{const result=new Map<string,{point:THREE.Vector3;yaw:number}>();const v=(i:number)=>new THREE.Vector3(...area.vertices.slice(i*3,i*3+3).map(x=>x*area.unit) as [number,number,number]);for(const d of nav.doors){if(d.building===null)continue;const b=area.buildings.find(b=>b[0]===d.building);if(!b)continue;const p=nav.nodes[d.node],origin=new THREE.Vector3(p[0],1.12,p[1]);let best=2.0;for(let i=b[5]*3;i<(b[5]+b[6])*3;i+=3){const a=v(area.indices[i]),c=v(area.indices[i+1]),e=v(area.indices[i+2]);if(Math.min(a.y,c.y,e.y)>1.12||Math.max(a.y,c.y,e.y)<1.12)continue;const normal=c.clone().sub(a).cross(e.clone().sub(a)).normalize();if(Math.abs(normal.y)>.2)continue;const dir=normal.clone().setY(0).normalize();if(dir.dot(origin.clone().sub(a))>0)dir.negate();const hit=new THREE.Ray(origin,dir).intersectTriangle(a,c,e,false,new THREE.Vector3());if(hit){const dist=origin.distanceTo(hit);if(dist<best){best=dist;const outward=dir.clone().negate();result.set(d.place,{point:hit.addScaledVector(outward,.09),yaw:Math.atan2(outward.x,outward.z)});}}}}return result},[nav,area]);
 const pavement=useMemo(()=>{const vertices:number[]=[];for(const [i,j] of nav.edges){const a=nav.nodes[i],b=nav.nodes[j],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.01)continue;const x=dz/l*.63,z=-dx/l*.63;vertices.push(a[0]+x,.09,a[1]+z,a[0]-x,.09,a[1]-z,b[0]+x,.09,b[1]+z,a[0]-x,.09,a[1]-z,b[0]-x,.09,b[1]-z,b[0]+x,.09,b[1]+z);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();return geo;},[nav]);
 useEffect(()=>()=>pavement.dispose(),[pavement]);
 useEffect(()=>{const p=geographicPosition(nav,g).point;last.current=new THREE.Vector3(p[0],0,p[1]);const target=new THREE.Vector3(p[0],1.4,p[1]);controls.current?.target.copy(target);
  if(view==='street'){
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
   camera.position.copy(candidate);yaw.current=Math.atan2(dir.x,dir.z);if(avatar.current)avatar.current.rotation.y=yaw.current;
  }else camera.position.copy(target).add(new THREE.Vector3(30,62,44));controls.current?.update();
 },[nav,view,camera,controls,area]);
 useFrame(()=>{if(!avatar.current)return;const q=geographicPosition(nav,g),p=new THREE.Vector3(q.point[0],0.09,q.point[1]);avatar.current.position.copy(p);if(g.walk){yaw.current=q.yaw;avatar.current.rotation.y=yaw.current;}if(last.current){const delta=p.clone().sub(last.current);delta.y=0;camera.position.add(delta);controls.current?.target.add(delta);}last.current=p;});
 useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.repeat||busy||g.walk||['INPUT','SELECT','TEXTAREA','BUTTON'].includes((e.target as HTMLElement)?.tagName))return;const directions:Record<string,[number,number]>={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]};const dir=directions[e.key]||directions[e.key.toLowerCase()];if(!dir)return;e.preventDefault();const f=new THREE.Vector3();camera.getWorldDirection(f);f.y=0;f.normalize();const right=new THREE.Vector3(-f.z,0,f.x),move=f.multiplyScalar(-dir[1]).addScaledVector(right,dir[0]);const n=geoStep(nav,g.node,[move.x,move.z]);if(n>=0)send({type:'geo_walk',point:nav.nodes[n]});};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[nav,g,busy,send,camera]);
 const walk=(event:ThreeEvent<MouseEvent>)=>{if(busy||g.walk)return;event.stopPropagation();const n=geoNearest(nav,[event.point.x,event.point.z],2.1);if(n>=0&&n!==g.node)send({type:'geo_walk',point:nav.nodes[n]});};
 return <><mesh geometry={pavement} receiveShadow onClick={walk}><meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide}/></mesh>
 <group ref={avatar}><RealisticHuman appearance={game.life.appearance} minutes={game.minutes} scale={1} action={g.walk?'walk':'idle'}/></group>
 {nav.id===MAPPED_STATION.area&&<group position={[nav.nodes[MAPPED_STATION.node][0],.1,nav.nodes[MAPPED_STATION.node][1]]}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.45,.68,24]}/><meshBasicMaterial color="#d62930" side={THREE.DoubleSide}/></mesh><Html position={[0,2.5,0]} center><button className="geo-door-marker" disabled={busy||!!g.walk||g.node===MAPPED_STATION.node} onClick={()=>send({type:'geo_walk',id:'station:coxwell'})}>Coxwell TTC</button></Html></group>}{nav.doors.map(d=>{const p=nav.nodes[d.node],facade=facadeDoors.get(d.place),glass=d.kind!=='home';return <group key={d.place} position={[p[0],.1,p[1]]}><mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.4,.62,24]}/><meshBasicMaterial color={g.node===d.node?'#d4ec90':'#467c6a'} side={THREE.DoubleSide}/></mesh>{facade&&<group position={[facade.point.x-p[0],facade.point.y-.1,facade.point.z-p[1]]} rotation={[0,facade.yaw,0]}><mesh><boxGeometry args={[1.27,2.24,.14]}/><meshStandardMaterial color={glass?"#c6cbd0":"#f1efeb"} metalness={.16} roughness={.55}/></mesh><mesh position={[0,0,.081]}><boxGeometry args={[1.08,2.07,.035]}/><meshStandardMaterial color={glass?"#526b79":"#344047"} metalness={glass?.4:.06} roughness={glass?.28:.6}/></mesh><mesh position={[.4,-.01,.13]}><boxGeometry args={[.05,.32,.055]}/><meshStandardMaterial color="#e5e8e7" metalness={.6} roughness={.3}/></mesh></group>}<Html position={[0,2.6,0]} center zIndexRange={[8,3]}><button className="geo-door-marker" disabled={busy||!!g.walk||g.node===d.node&&d.kind!=='gateway'&&!accessibleDoor(game,d)} onClick={()=>send(g.node===d.node?(d.kind==='gateway'?{type:'geo_leave',id:d.place}:{type:'geo_building',id:d.place}):{type:'geo_walk',id:d.place})}>{g.node===d.node?(d.kind==='gateway'?'Return to city map':accessibleDoor(game,d)?'Enter '+d.label:'Restricted entrance'):d.label}</button></Html></group>})}</>;
}
