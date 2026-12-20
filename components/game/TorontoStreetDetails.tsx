'use client';
import {useMemo,useEffect} from 'react';
import * as THREE from 'three';
import type {RealArea,GeoPoint} from '@/lib/game/real-toronto';
import {mappedStreetcars,FLEXITY_LENGTH} from '@/lib/game/mapped-transit';
import {geographicArea} from '@/lib/game/geographic-navigation';
import trees from '@/data/toronto/trees.json';
import {DetailFallback,DetailInstances} from './PhotorealAssets';
export const segmentDistance=(p:GeoPoint,a:GeoPoint,b:GeoPoint)=>{const dx=b[0]-a[0],dz=b[1]-a[1],s=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*s,p[1]-a[1]-dz*s)};
function Details({area,focus}:{area:RealArea;focus:GeoPoint}){
 const props=useMemo(()=>{
  const nav=geographicArea(area.id),edges=nav?.edges.map(([a,b])=>[nav.nodes[a],nav.nodes[b]] as const)||[];
  const clear=(p:GeoPoint,margin:number)=>edges.every(([a,b])=>segmentDistance(p,a,b)>margin);
  const source=(trees as Record<string,number[][]>)[area.id]||[];
  const plants=source.filter(([x,z])=>clear([x,z],.72)).map(([x,z],i)=>({x,z,yaw:(i*1.723)%6.28,scale:.85+(i%7)*.09}));
  const transit:{x:number;z:number;yaw:number;scale:number;kind:'bus'|'streetcar';route?:string}[]=mappedStreetcars(area).map(p=>({...p,kind:'streetcar'}));
  const cars:{x:number;z:number;yaw:number;scale:number}[]=[];
  const roads=area.roads.filter(r=>r.code>=201200&&r.code<=201500&&r.name).flatMap(r=>r.points.slice(1).map((b,i)=>({a:r.points[i],b,w:r.width,name:r.name})));
  for(const s of roads){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],len=Math.hypot(dx,dz);if(len<32||s.w<7.2)continue;
   const kind=/^coxwell (ave|avenue)\b/i.test(s.name||'')?'bus':null;
   if(kind&&!transit.some(p=>p.kind==='bus')&&len>26&&s.w>=9){const d=len/2,x=s.a[0]+dx*d/len+dz*1.9/len,z=s.a[1]+dz*d/len-dx*1.9/len;if(clear([x,z],2.8))transit.push({x,z,yaw:Math.atan2(dx,dz),scale:1,kind});}
   for(let d=13;d<len-10;d+=19){const sign=1,x=s.a[0]+dx*d/len+sign*dz*(s.w/2-1.25)/len,z=s.a[1]+dz*d/len-sign*dx*(s.w/2-1.25)/len,p:[number,number]=[x,z];
    if(Math.max(Math.abs(x),Math.abs(z))>area.radius-5||!clear(p,2.8)||roads.some(r=>r!==s&&segmentDistance(p,r.a,r.b)<r.w/2+1.6)||cars.some(c=>Math.hypot(c.x-x,c.z-z)<8)||transit.some(c=>Math.hypot(c.x-x,c.z-z)<(c.kind==='streetcar'?FLEXITY_LENGTH/2+4:8)))continue;
    cars.push({x,z,yaw:Math.atan2(dx,dz),scale:1});
   }if(cars.length>=65)break;
  }
  return {plants,cars,transit};
 },[area]);
 const near=useMemo(()=>{const d=(p:{x:number;z:number})=>Math.hypot(p.x-focus[0],p.z-focus[1]);return {plants:props.plants.filter(p=>d(p)<125).sort((a,b)=>d(a)-d(b)).slice(0,32),cars:props.cars.filter(p=>d(p)<140).sort((a,b)=>d(a)-d(b)).slice(0,20)}},[props,focus[0],focus[1]]);
 return <><DetailInstances name="detail-tree" poses={near.plants}/>{['car-white','car-slate','car-red-suv'].map((name,i)=><DetailInstances key={name} asset="vehicles" name={name} poses={near.cars.filter((_,j)=>j%3===i)}/>)}{['bus','streetcar'].map(kind=><DetailInstances key={kind} asset="vehicles" name={'ttc-'+kind} poses={props.transit.filter(p=>p.kind===kind)}/>)}{props.transit.filter(p=>p.kind==='streetcar').map(p=><StreetcarHeadsign key={p.route} pose={p}/>)}</>;
}
export default function TorontoStreetDetails({area,focus}:{area:RealArea;focus:GeoPoint}){return <DetailFallback><Details area={area} focus={focus}/></DetailFallback>}

function StreetcarHeadsign({pose}:{pose:{x:number;z:number;yaw:number;route?:string}}){
 const map=useMemo(()=>{const c=document.createElement('canvas');c.width=512;c.height=80;const ctx=c.getContext('2d')!;ctx.fillStyle='#101416';ctx.fillRect(0,0,512,80);ctx.fillStyle='#ffbd41';ctx.font='bold 43px monospace';ctx.textAlign='center';ctx.textBaseline='middle';const names:Record<string,string>={'501':'QUEEN','504':'KING','505':'DUNDAS','506':'CARLTON','509':'HARBOURFRONT','510':'SPADINA','511':'BATHURST','512':'ST CLAIR'};const route=pose.route||'501';ctx.fillText(route+' '+(names[route]||'TTC'),256,40,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;},[pose.route]);
 useEffect(()=>()=>map.dispose(),[map]);
 return <group position={[pose.x,.04,pose.z]} rotation={[0,pose.yaw,0]}><mesh position={[0,2.81,15.104]}><planeGeometry args={[1.72,.23]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh></group>
}
