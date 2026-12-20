'use client';
import {useMemo,useEffect} from 'react';
import * as THREE from 'three';
import {inferredRailSegments,pointOnRail,TTC_GAUGE,TRACK_OFFSET} from '@/lib/game/mapped-transit';
import type {RealArea} from '@/lib/game/real-toronto';
export default function MappedStreetRails({area}:{area:RealArea}){
 const {rails,wires}=useMemo(()=>{
  const r:number[]=[],w:number[]=[];
  for(const s of inferredRailSegments(area)){
   for(const track of [-TRACK_OFFSET,TRACK_OFFSET]){
    for(const side of [-1,1]){
     const a=pointOnRail(s,0,track+side*TTC_GAUGE/2),b=pointOnRail(s,s.length,track+side*TTC_GAUGE/2),dx=s.tz*.037,dz=-s.tx*.037;
     r.push(a[0]-dx,.103,a[1]-dz,b[0]-dx,.103,b[1]-dz,a[0]+dx,.103,a[1]+dz,a[0]+dx,.103,a[1]+dz,b[0]-dx,.103,b[1]-dz,b[0]+dx,.103,b[1]+dz);
    }
    const a=pointOnRail(s,0,track),b=pointOnRail(s,s.length,track);w.push(a[0],4.75,a[1],b[0],4.75,b[1]);
   }
  }
  const rails=new THREE.BufferGeometry(),wires=new THREE.BufferGeometry();rails.setAttribute('position',new THREE.Float32BufferAttribute(r,3));rails.computeVertexNormals();wires.setAttribute('position',new THREE.Float32BufferAttribute(w,3));return {rails,wires};
 },[area]);
 useEffect(()=>()=>{rails.dispose();wires.dispose()},[rails,wires]);
 return <><mesh geometry={rails}><meshStandardMaterial color="#747b80" roughness={.34} metalness={.7} side={THREE.DoubleSide}/></mesh><lineSegments geometry={wires}><lineBasicMaterial color="#333a3b" transparent opacity={.77}/></lineSegments></>;
}
