'use client';
import {useEffect,useMemo,useState} from 'react';
import * as THREE from 'three';
import {loadRealArea,validateManifest,type RealArea} from '@/lib/game/real-toronto';
import {geographicArea} from '@/lib/game/geographic-navigation';
import type {GameState} from '@/lib/game/engine';
import type {HomeLayout} from '@/lib/game/interiors';
/** Approximate view from a fictional room in its real neighbourhood. Excludes
 * buildings intersecting the authored room and the host mass; no measured floor
 * elevation or window/orientation claim. Does not affect the game collision map. */
export function WindowCity({game,layout,onReady}:{game:GameState;layout:HomeLayout;onReady:(ready:boolean)=>void}){
 const g=game.geo;
 const [area,setArea]=useState<RealArea|null>(null);
 useEffect(()=>{const c=new AbortController();setArea(null);onReady(false);if(!g)return;fetch('/toronto/manifest.json',{signal:c.signal}).then(r=>r.json()).then(validateManifest).then(m=>{const a=m.areas.find(x=>x.id===g.area);if(a)return loadRealArea(a,c.signal);}).then(a=>{if(a&&!c.signal.aborted){setArea(a);onReady(true);}}).catch(()=>{});return()=>c.abort();},[g?.area,onReady]);
 const geometry=useMemo(()=>{
  if(!area||!g)return null;const nav=geographicArea(g.area);if(!nav)return null;
  const origin=nav.nodes[g.node],host=nav.doors.find(d=>d.node===g.node)?.building,level=layout.tier==='office'?9:0;
  const p:number[]=[],colors:number[]=[],c=new THREE.Color(),v=area.vertices,indices=area.indices;
  for(const b of area.buildings){if(b[0]===host||Math.hypot(b[3]-origin[0],b[4]-origin[1])>170)continue;
   let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(let j=b[5]*3;j<(b[5]+b[6])*3;j++){const k=indices[j]*3,x=v[k]*area.unit-origin[0],z=v[k+2]*area.unit-origin[1]+layout.depth/2;minX=Math.min(x,minX);maxX=Math.max(x,maxX);minZ=Math.min(z,minZ);maxZ=Math.max(z,maxZ);}
   if(minX<layout.width/2+1&&maxX>-layout.width/2-1&&minZ<layout.depth/2+1&&maxZ>-layout.depth/2-1)continue;
   c.set(b[1]>32?'#8095a5':b[0]%3===0?'#a29b8d':'#9a7766');
   for(let j=b[5]*3;j<(b[5]+b[6])*3;j++){const k=indices[j]*3;p.push(v[k]*area.unit-origin[0],v[k+1]*area.unit-level,v[k+2]*area.unit-origin[1]+layout.depth/2);colors.push(c.r,c.g,c.b);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo;
 },[area,g?.area,g?.node,layout]);
 useEffect(()=>()=>geometry?.dispose(),[geometry]);
 if(!geometry)return null;
 return <group><mesh geometry={geometry}><meshStandardMaterial vertexColors roughness={.68} metalness={.12} side={THREE.DoubleSide}/></mesh><mesh position={[0,layout.tier==='office'?-9.1:-.12,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[400,400]}/><meshStandardMaterial color="#a3a7a3" roughness={.95}/></mesh></group>;
}
