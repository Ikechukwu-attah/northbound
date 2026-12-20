'use client';
import {useMemo,useEffect,useRef,useState,type RefObject} from 'react';
import {useFrame} from '@react-three/fiber';
import * as THREE from 'three';
import type {RealArea,GeoPoint} from '@/lib/game/real-toronto';
import {mappedTraffic,movingTrafficPose,signalStops,startTraffic,stepTraffic,trafficProgressPose,type TrafficVehicle,type MovingPose} from '@/lib/game/mapped-traffic';
import MappedPedestrians from './MappedPedestrians';
import {geographicArea} from '@/lib/game/geographic-navigation';
import trees from '@/data/toronto/trees.json';
import {DetailFallback,DetailInstances,useDetail} from './PhotorealAssets';
export const segmentDistance=(p:GeoPoint,a:GeoPoint,b:GeoPoint)=>{const dx=b[0]-a[0],dz=b[1]-a[1],s=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-dx*s,p[1]-a[1]-dz*s)};
function Plants({area,focus}:{area:RealArea;focus:GeoPoint}){
 const plants=useMemo(()=>{
  const nav=geographicArea(area.id),edges=nav?.edges.map(([a,b])=>[nav.nodes[a],nav.nodes[b]] as const)||[];
  const source=(trees as Record<string,number[][]>)[area.id]||[];
  return source.filter(([x,z])=>edges.every(([a,b])=>segmentDistance([x,z],a,b)>.72)).map(([x,z],i)=>({x,z,yaw:(i*1.723)%6.28,scale:.85+(i%7)*.09}));
 },[area]);
 const near=useMemo(()=>{const d=(p:{x:number;z:number})=>Math.hypot(p.x-focus[0],p.z-focus[1]);return plants.filter(p=>d(p)<125).sort((a,b)=>d(a)-d(b)).slice(0,32)},[plants,focus[0],focus[1]]);
 return <DetailInstances name="detail-tree" poses={near}/>;
}
type Poses=RefObject<MovingPose[]>;
type Template={geometry:THREE.BufferGeometry;material:THREE.Material|THREE.Material[];matrix:THREE.Matrix4};
function MovingVehicleBatch({template,indices,poses}:{template:Template;indices:number[];poses:Poses}){
 const mesh=useRef<THREE.InstancedMesh>(null);
 const {dummy,matrix}=useMemo(()=>({dummy:new THREE.Object3D(),matrix:new THREE.Matrix4()}),[]);
 useFrame(()=>{
  if(!mesh.current)return;
  indices.forEach((index,i)=>{
   const p=poses.current[index];if(!p)return;
   dummy.position.set(p.x,.04,p.z);dummy.rotation.y=p.yaw;dummy.scale.setScalar(p.visible?p.scale:0);dummy.updateMatrix();
   mesh.current!.setMatrixAt(i,matrix.multiplyMatrices(dummy.matrix,template.matrix));
  });
  mesh.current.instanceMatrix.needsUpdate=true;
 });
 return <instancedMesh ref={mesh} args={[template.geometry,template.material,indices.length]} frustumCulled={false} castShadow receiveShadow dispose={null}/>;
}
function MovingVehicles({fleet,poses,focus}:{fleet:TrafficVehicle[];poses:Poses;focus:GeoPoint}){
 const scene=useDetail('vehicles');const cx=Math.round(focus[0]/55)*55,cz=Math.round(focus[1]/55)*55;
 const batches=useMemo(()=>{
  scene.updateMatrixWorld(true);
  return ['car-white','car-slate','car-red-suv','ttc-bus','ttc-streetcar'].flatMap(model=>{
   const indices=fleet.flatMap((v,i)=>v.model===model&&v.path.points.slice(1).some((b,j)=>segmentDistance([cx,cz],v.path.points[j],b)<165)?[i]:[]);if(!indices.length)return [];
   const src=scene.getObjectByName(model),templates:Template[]=[];
   src?.traverse(o=>{if(o instanceof THREE.Mesh)templates.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone()})});
   return templates.map((template,i)=>({key:model+'-'+i,template,indices}));
  })
 },[scene,fleet,cx,cz]);
 return <group dispose={null}>{batches.map(({key,template,indices})=><MovingVehicleBatch key={key} template={template} indices={indices} poses={poses}/>)}</group>
}
function Traffic({area,focus}:{area:RealArea;focus:GeoPoint}){
 const fleet=useMemo(()=>mappedTraffic(area),[area]);
 const elapsed=useRef(0),poses=useRef<MovingPose[]>(fleet.map(v=>movingTrafficPose(v,0)));
 const stops=useMemo(()=>fleet.map(v=>signalStops(area.id,v)),[fleet,area.id]);const drive=useRef(fleet.map(startTraffic));
 useEffect(()=>{elapsed.current=0;drive.current=fleet.map(startTraffic);poses.current=fleet.map(v=>movingTrafficPose(v,0))},[fleet]);
 useFrame((_,delta)=>{elapsed.current+=Math.min(.1,Math.max(0,delta));const dt=Math.min(.1,Math.max(0,delta));if(dt>0){drive.current=stepTraffic(fleet,drive.current,stops,_.clock.elapsedTime,dt);poses.current=fleet.map((v,i)=>trafficProgressPose(v,drive.current[i].progress))}},-1);
 return <><MovingVehicles fleet={fleet} poses={poses} focus={focus}/>{fleet.map((v,i)=>v.kind==='streetcar'?<StreetcarHeadsign key={v.id} route={v.route} poses={poses} index={i}/>:null)}</>
}
export default function TorontoStreetDetails({area,focus,quality=true,minutes=540}:{area:RealArea;focus:GeoPoint;quality?:boolean;minutes?:number}){
 const [viewFocus,setViewFocus]=useState<GeoPoint>(focus);const current=useRef<GeoPoint>(focus);
 useFrame(({camera})=>{const [x,z]=current.current;if(Math.hypot(camera.position.x-x,camera.position.z-z)>22){current.current=[camera.position.x,camera.position.z];setViewFocus(current.current);}});
 return <>{quality&&<DetailFallback><Plants area={area} focus={viewFocus}/></DetailFallback>}<DetailFallback><Traffic key={area.id} area={area} focus={viewFocus}/></DetailFallback><MappedPedestrians area={area.id} focus={viewFocus} minutes={minutes} quality={quality}/></>
}
function StreetcarHeadsign({route,poses,index}:{route?:string;poses:Poses;index:number}){
 const group=useRef<THREE.Group>(null);
 const map=useMemo(()=>{const c=document.createElement('canvas');c.width=512;c.height=80;const ctx=c.getContext('2d')!;ctx.fillStyle='#101416';ctx.fillRect(0,0,512,80);ctx.fillStyle='#ffbd41';ctx.font='bold 43px monospace';ctx.textAlign='center';ctx.textBaseline='middle';const names:Record<string,string>={'501':'QUEEN','504':'KING','505':'DUNDAS','506':'CARLTON','509':'HARBOURFRONT','510':'SPADINA','511':'BATHURST','512':'ST CLAIR'};const code=route||'501';ctx.fillText(code+' '+(names[code]||'TTC'),256,40,490);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;},[route]);
 useEffect(()=>()=>map.dispose(),[map]);
 useFrame(()=>{const p=poses.current[index];if(!group.current||!p)return;group.current.position.set(p.x,.04,p.z);group.current.rotation.y=p.yaw;group.current.visible=p.visible});
 return <group ref={group}><mesh position={[0,2.81,15.104]}><planeGeometry args={[1.72,.23]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh></group>
}
