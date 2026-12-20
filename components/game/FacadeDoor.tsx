'use client';
import {useRef} from 'react';
import {useFrame,type ThreeEvent} from '@react-three/fiber';
import * as THREE from 'three';
import Html from './ProjectedHtml';
import type {GeographicDoor} from '@/lib/game/geographic-navigation';
import type {Point} from '@/lib/game/world';

/** Source-wall-aligned simulated entrance. The recessed dark portal masks the
 * uncut municipal mass; interiors remain a separately loaded playable scene. */
export default function FacadeDoor({door,approach,near,allowed,opening,busy,onAction}:{door:GeographicDoor;approach:Point;near:boolean;allowed:boolean;opening:boolean;busy:boolean;onAction:()=>void}){
 const hinge=useRef<THREE.Group>(null),f=door.facade!;
 const [x,z]=f.wall,glass=door.kind!=='home',width=glass?1.48:1.14,depth=.12;
 const click=(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();if(!busy&&e.delta<5&&(!near||allowed))onAction();};
 useFrame((_,dt)=>{if(hinge.current)hinge.current.rotation.y=THREE.MathUtils.damp(hinge.current.rotation.y,opening?-Math.PI*.49:0,9,dt);});
 const len=Math.hypot(approach[0]-x,approach[1]-z),nx=Math.sin(f.yaw),nz=Math.cos(f.yaw);
 return <group>
  <mesh position={[x+nx*len/2,.098,z+nz*len/2]} rotation={[-Math.PI/2,0,-f.yaw]} receiveShadow><planeGeometry args={[width+.30,len]}/><meshStandardMaterial color="#aaa7a1" roughness={.96}/></mesh>
  <group position={[x+nx*.095,.09,z+nz*.095]} rotation={[0,f.yaw,0]} onClick={click}>
   <mesh position={[0,1.13,0]}><boxGeometry args={[width,2.26,.11]}/><meshStandardMaterial color="#222b30" roughness={.9}/></mesh>
   {[-1,1].map(side=><mesh key={side} position={[side*(width/2+.035),1.16,.10]}><boxGeometry args={[.12,2.32,.18]}/><meshStandardMaterial color={glass?'#b4b8b8':'#e4e0d7'} metalness={glass?.48:.05} roughness={.44}/></mesh>)}
   <mesh position={[0,2.32,.10]}><boxGeometry args={[width+.18,.12,.18]}/><meshStandardMaterial color={glass?'#b4b8b8':'#e4e0d7'} roughness={.5}/></mesh>
   <mesh position={[0,.025,.19]} receiveShadow><boxGeometry args={[width+.26,.05,.45]}/><meshStandardMaterial color="#aaa8a1" roughness={.78}/></mesh>
   <group ref={hinge} position={[-width/2+.035,0,.13]}>
    <mesh position={[width/2-.035,1.12,0]}><boxGeometry args={[width-.07,2.23,depth]}/><meshStandardMaterial color={glass?'#60696d':'#39474e'} roughness={.52} metalness={glass?.48:.08}/></mesh>
    {glass?<>{[-.27,.27].map((offset,i)=><mesh key={i} position={[width/2-.035+offset,1.29,.071]}><boxGeometry args={[width*.33,1.68,.018]}/><meshStandardMaterial color="#8babb9" metalness={.42} roughness={.25}/></mesh>)}</>:<><mesh position={[width/2-.035,1.72,.072]}><boxGeometry args={[width*.66,.54,.021]}/><meshStandardMaterial color="#8799a5" metalness={.24} roughness={.3}/></mesh><mesh position={[width/2-.035,.72,.072]}><boxGeometry args={[width*.68,.80,.023]}/><meshStandardMaterial color="#34434b" roughness={.6}/></mesh></>}
    <mesh position={[width-.20,1.08,.13]}><boxGeometry args={[.045,.30,.07]}/><meshStandardMaterial color="#d5dcdd" metalness={.82} roughness={.32}/></mesh>
   </group>
   <mesh position={[0,2.49,.13]}><boxGeometry args={[width+.12,.20,.14]}/><meshStandardMaterial color="#3e4d54" roughness={.65}/></mesh>
   <Html position={[0,2.73,.22]} center zIndexRange={[8,3]}><button className="geo-door-marker" disabled={busy||near&&!allowed} onClick={onAction}>{opening?'Opening door…':near?allowed?'Open '+door.label:'Restricted entrance':'Walk to '+door.label}</button></Html>
  </group>
 </group>;
}
