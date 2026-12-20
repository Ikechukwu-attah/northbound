'use client';
import {useMemo,useRef,useState} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {geographicArea} from '@/lib/game/geographic-navigation';
import {pedestrianPose,pedestrianRoutes,type PedestrianRoute} from '@/lib/game/mapped-pedestrians';
import {npcAppearance} from '@/lib/game/characters';
import type {GeoPoint} from '@/lib/game/real-toronto';
import RealisticHuman from './RealisticHuman';
import Human from './Human';
type Walker={route:PedestrianRoute;progress:number;direction:number;point:GeoPoint;yaw:number;moving:boolean;blocked:number};
function Actor({walker,minutes,detailed}:{walker:Walker;minutes:number;detailed:boolean}){
 const ref=useRef<THREE.Group>(null);const appearance=useMemo(()=>npcAppearance(walker.route.seed),[walker.route.seed]);
 const [moving,setMoving]=useState(true),prior=useRef(true);
 useFrame(()=>{const o=ref.current;if(!o)return;o.position.set(walker.point[0],.09,walker.point[1]);o.rotation.y=walker.yaw;if(prior.current!==walker.moving){prior.current=walker.moving;setMoving(walker.moving);}});
 return <group ref={ref} position={[walker.point[0],.09,walker.point[1]]} rotation={[0,walker.yaw,0]}>{detailed?<RealisticHuman appearance={appearance} minutes={minutes} scale={1} action={moving?'walk':'idle'} shadows={false}/>:<Human appearance={appearance} minutes={minutes} scale={1} action={moving?'walk':'idle'}/>}</group>;
}
export default function MappedPedestrians({area,focus,minutes,quality}:{area:string;focus:GeoPoint;minutes:number;quality:boolean}){
 const {size}=useThree();const low=size.width<700||!quality;
 // Keep actors stable while walking across a block; replenish on a new block.
 const cx=Math.round(focus[0]/40)*40,cz=Math.round(focus[1]/40)*40,period=minutes%1440<360||minutes%1440>=1380?0:1;
 const walkers=useMemo(()=>{const nav=geographicArea(area);if(!nav)return [];return pedestrianRoutes(nav,[cx,cz],period?720:120,low).map(r=>({route:r,progress:0,direction:1,point:r.points[0],yaw:pedestrianPose(r,0,1).yaw,moving:true,blocked:0}));},[area,cx,cz,low,period]);
 useFrame((_,delta)=>{
  const dt=Math.max(0,Math.min(.1,delta));
  for(const w of walkers){
   let next=w.progress+w.direction*w.route.speed*dt;
   if(next<0||next>w.route.length){w.direction*=-1;next=Math.max(0,Math.min(w.route.length,next));}
   const pose=pedestrianPose(w.route,next,w.direction);
   const blocked=Math.hypot(pose.point[0]-focus[0],pose.point[1]-focus[1])<.9||walkers.some(other=>other!==w&&Math.hypot(other.point[0]-pose.point[0],other.point[1]-pose.point[1])<.62);
   if(blocked){w.moving=false;w.blocked+=dt;if(w.blocked>1.3){w.direction*=-1;w.blocked=0;}continue;}
   w.progress=next;w.point=pose.point;w.yaw=pose.yaw;w.moving=true;w.blocked=0;
  }
 },-1);
 return <>{walkers.map((w,i)=><Actor key={w.route.id} walker={w} minutes={minutes} detailed={quality&&i<(low?5:12)}/>)}</>;
}
