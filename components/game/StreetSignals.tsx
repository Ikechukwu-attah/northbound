'use client';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import {streetFurniture,signalColour,type SignalColour} from '@/lib/game/street-furniture';
const colours:SignalColour[]=['red','amber','green'];
const lit=['#ff2920','#ffc22a','#35ef6c'],dark=['#3a100e','#403019','#102d19'];
// Instanced assemblies: galvanised post, yellow metal head, black visors and
// three separately animated lenses. At street height, no floating indicators.
export default function StreetSignals({area}:{area:string}){
 const heads=useMemo(()=>streetFurniture(area).signals.flatMap(j=>j.heads.map(h=>({j,h}))),[area]);
 const pole=useRef<THREE.InstancedMesh>(null),housing=useRef<THREE.InstancedMesh>(null),visors=useRef<THREE.InstancedMesh>(null),lenses=useRef<THREE.InstancedMesh>(null),last=useRef('');
 useEffect(()=>{
  const p=pole.current,h=housing.current,v=visors.current,l=lenses.current;if(!p||!h||!v||!l)return;
  const dummy=new THREE.Object3D(),colour=new THREE.Color();
  heads.forEach(({h:head},i)=>{
   const [x,z]=head.point,dx=Math.sin(head.yaw),dz=Math.cos(head.yaw);dummy.rotation.set(0,head.yaw,0);
   dummy.position.set(x,2.28,z);dummy.updateMatrix();p.setMatrixAt(i,dummy.matrix);
   dummy.position.set(x+dx*.22,3.78,z+dz*.22);dummy.updateMatrix();h.setMatrixAt(i,dummy.matrix);
   for(let n=0;n<3;n++){const y=4.13-n*.35;
    dummy.position.set(x+dx*.40,y,z+dz*.40);dummy.updateMatrix();v.setMatrixAt(i*3+n,dummy.matrix);
    dummy.position.set(x+dx*.501,y,z+dz*.501);dummy.updateMatrix();l.setMatrixAt(i*3+n,dummy.matrix);l.setColorAt(i*3+n,colour.set(dark[n]));
   }
  });
  for(const mesh of [p,h,v,l]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}
  if(l.instanceColor)l.instanceColor.needsUpdate=true;last.current='';
 },[heads]);
 useFrame(({clock})=>{
  const l=lenses.current;if(!l)return;const states=heads.map(({j,h})=>signalColour(j,h.group,clock.elapsedTime));const key=states.join(',');if(key===last.current)return;last.current=key;
  const colour=new THREE.Color();states.forEach((state,i)=>colours.forEach((c,n)=>l.setColorAt(i*3+n,colour.set(state===c?lit[n]:dark[n]))));if(l.instanceColor)l.instanceColor.needsUpdate=true;
 });
 if(!heads.length)return null;
 return <group><instancedMesh ref={pole} args={[undefined,undefined,heads.length]}><cylinderGeometry args={[.095,.15,4.4,12]}/><meshStandardMaterial color="#737c80" metalness={.55} roughness={.45}/></instancedMesh>
 <instancedMesh ref={housing} args={[undefined,undefined,heads.length]}><boxGeometry args={[.44,1.16,.30]}/><meshStandardMaterial color="#dca321" roughness={.62} metalness={.23}/></instancedMesh>
 <instancedMesh ref={visors} args={[undefined,undefined,heads.length*3]}><boxGeometry args={[.34,.31,.18]}/><meshStandardMaterial color="#202223" roughness={.7}/></instancedMesh>
 <instancedMesh ref={lenses} args={[undefined,undefined,heads.length*3]}><circleGeometry args={[.129,20]}/><meshBasicMaterial toneMapped={false} side={THREE.DoubleSide}/></instancedMesh></group>;
}
