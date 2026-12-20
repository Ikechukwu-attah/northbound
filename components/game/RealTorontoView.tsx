'use client';
import {useThree,type ThreeEvent} from '@react-three/fiber';
import {useFixedStreetCamera} from './FixedStreetCamera';
import {useCallback,useEffect,useMemo,useRef,useState,Component,type ReactNode} from 'react';
import * as THREE from 'three';
import {BrowserCanvas} from './BrowserRenderer';
import {SceneEnvironment,usePbr} from './PhotorealAssets';
import TorontoStreetDetails from './TorontoStreetDetails';
import MappedStreetRails from './MappedStreetRails';
import {mappedStreetcars} from '@/lib/game/mapped-transit';
import {daylightAt} from '@/lib/game/solar';
import {MAPPED_STATION} from '@/lib/game/station-profiles';
import {STOPS} from '@/lib/game/transit';
import GeographicWalker,{type GeographicPlay} from './GeographicWalker';
import type {GameState,Command} from '@/lib/game/engine';
import {availableGeographicEntries,accessibleDoor,geographicArea,geoAtNode,geoWalkMetres} from '@/lib/game/geographic-navigation';
import {createTorontoMaterials,facadeStyle} from './toronto-materials';
import {buildingAtTriangle,loadRealArea,streetSignPositions,streetCamera,validateManifest,type AreaSummary,type RealArea,type RealBuilding,type RealManifest} from '@/lib/game/real-toronto';

function BuildingMeshes({area,onBuilding,quality}:{area:RealArea;onBuilding:(b:RealBuilding)=>void;quality:boolean}){
 const {invalidate}=useThree();const materials=useMemo(()=>quality?createTorontoMaterials(invalidate):null,[quality,invalidate]);
 useEffect(()=>()=>materials?.dispose(),[materials]);
 const {geometry,faceMap}=useMemo(()=>{
  const geo=new THREE.BufferGeometry();const points=area.vertices,values=area.indices,positions=new Float32Array(values.length*3),colors=new Float32Array(values.length*3),uv=new Float32Array(values.length*2),kinds=new Uint8Array(values.length/3),counts=[0,0,0,0];
  const color=new THREE.Color(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),n=new THREE.Vector3(),t=new THREE.Vector3();
  const low=['#9c8778','#a69381','#9a7f6e','#b4a28f','#a18f80','#aeaba0'],tall=['#9caeb7','#9aa5a7','#b1b7b8','#879ca7','#a2b2b3'];
  let record=0;
  for(let i=0;i<values.length;i+=3){
   const face=i/3;while(record<area.buildings.length-1&&face>=area.buildings[record][5]+area.buildings[record][6])record++;
   const building=area.buildings[record],id=building[0],height=building[1],palette=height>35?tall:low;
   for(let j=0;j<3;j++){const vertex=values[i+j]*3,offset=(i+j)*3;positions[offset]=points[vertex]*area.unit;positions[offset+1]=Math.max(.01,points[vertex+1]*area.unit);positions[offset+2]=points[vertex+2]*area.unit;}
   a.fromArray(positions,i*3);b.fromArray(positions,(i+1)*3);c.fromArray(positions,(i+2)*3);
   n.subVectors(b,a).cross(t.subVectors(c,a)).normalize();
   const roof=Math.abs(n.y)>.48,style=quality?facadeStyle(building,n.y):0;kinds[face]=style;counts[style]++;
   color.set(id===2612?'#c1c0b9':roof?(height>35?'#777d7d':'#77716a'):quality&&style?(style===1?['#fff2e6','#dfd2bf','#eedacb','#f1f0e9'][Math.abs(id)%4]:style===2?['#e7eef4','#e7e3db','#dce4e8','#dce8eb'][Math.abs(id)%4]:'#eee8df'):palette[Math.abs(id)%palette.length]);
   color.multiplyScalar(.94+((Math.abs(id)%7)/7)*.12);
   for(let j=0;j<3;j++){const offset=(i+j)*3,k=(i+j)*2;color.toArray(colors,offset);
    uv[k]=(Math.abs(n.x)>Math.abs(n.z)?positions[offset+2]-building[4]:positions[offset]-building[3])/(style===2?3.0:2.85);
    uv[k+1]=positions[offset+1]/(style===2?3.45:3.1);
   }
  }
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geo.computeVertexNormals();
  // Reorder only the index buffer, never source vertices; preserve raycast
  // building IDs via the original municipal face-index lookup.
  const faceMap=new Uint32Array(values.length/3),indices=new Uint32Array(values.length),offsets=[0,counts[0],counts[0]+counts[1],counts[0]+counts[1]+counts[2]],next=offsets.slice();
  for(let i=0;i<kinds.length;i++){const slot=next[kinds[i]]++;faceMap[slot]=i;indices[3*slot]=3*i;indices[3*slot+1]=3*i+1;indices[3*slot+2]=3*i+2;}
  geo.setIndex(new THREE.BufferAttribute(indices,1));if(quality)counts.forEach((c,i)=>{if(c)geo.addGroup(offsets[i]*3,c*3,i)});geo.computeBoundingSphere();return {geometry:geo,faceMap};
 },[area,quality]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return <mesh geometry={geometry} material={materials?.materials} castShadow receiveShadow onClick={(e:ThreeEvent<MouseEvent>)=>{if(e.delta>5||e.faceIndex==null)return;const found=buildingAtTriangle(area.buildings,faceMap[e.faceIndex]);if(found){e.stopPropagation();onBuilding(found);}}}>{!materials&&<meshStandardMaterial vertexColors roughness={.77} metalness={.04} side={THREE.DoubleSide}/>}</mesh>;
}
function RoadSurface({area,quality}:{area:RealArea;quality:boolean}){
 const geometry=useMemo(()=>{
  const pos:number[][]=[[],[],[]],colors:number[][]=[[],[],[]];const c=new THREE.Color();
  const triangle=(kind:number,col:string,pts:number[][])=>{c.set(col);for(const p of pts){pos[kind].push(...p);colors[kind].push(c.r,c.g,c.b)}};
  const quad=(ax:number,az:number,bx:number,bz:number,width:number,y:number,col:string,kind:number)=>{
   const len=Math.hypot(bx-ax,bz-az);if(len<.01)return;const dx=(bz-az)/len*width/2,dz=-(bx-ax)/len*width/2;const pts=[[ax+dx,y,az+dz],[bx+dx,y,bz+dz],[bx-dx,y,bz-dz],[ax-dx,y,az-dz]];
   triangle(kind,col,[pts[0],pts[2],pts[1],pts[0],pts[3],pts[2]]);
  };
  const line=(width:number,y:number,points:RealArea['roads'][number]['points'],col:string,kind:number)=>{
   for(let i=1;i<points.length;i++)quad(...points[i-1],...points[i],width,y,col,kind);
   for(const [x,z] of points)for(let j=0;j<16;j++){const a=j*Math.PI/8,b=(j+1)*Math.PI/8,r=width/2;triangle(kind,col,[[x,y,z],[x+Math.cos(a)*r,y,z+Math.sin(a)*r],[x+Math.cos(b)*r,y,z+Math.sin(b)*r]])}
  };
  for(const r of area.roads){
   const rail=r.code===202001||r.code===202002,trail=r.code===204001||r.code===204002;
   const walk=!rail&&!trail&&r.code!==201100&&r.code!==201101&&r.code!==201700;
   if(walk)line(r.width+3.3,.075,r.points,'#d0cdca',1);
   line(r.width,.081,r.points,rail?'#635f59':trail?'#a7a69b':'#b9b9b9',0);
   if(r.code>=201200&&r.code<=201400){for(let i=1;i<r.points.length;i++){
    const [ax,az]=r.points[i-1],[bx,bz]=r.points[i],d=Math.hypot(bx-ax,bz-az);if(d<8)continue;
    for(let t=2;t<d-2;t+=10){const start=t/d,end=Math.min(t+4,d-2)/d;quad(ax+(bx-ax)*start,az+(bz-az)*start,ax+(bx-ax)*end,az+(bz-az)*end,.13,.091,'#dfcb8d',2);}
   }}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos.flat(),3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors.flat(),3));const uv=[];for(let j=0;j<pos.length;j++)for(let k=0;k<pos[j].length;k+=3)uv.push(pos[j][k]/(j===1?3.2:5),pos[j][k+2]/(j===1?3.2:5));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));let current=0;pos.forEach((p,j)=>{g.addGroup(current,p.length/3,j);current+=p.length/3});g.computeVertexNormals();return g;
 },[area]);useEffect(()=>()=>geometry.dispose(),[geometry]);
 const asphalt=usePbr('asphalt_02',[1,1],quality),concrete=usePbr('concrete_pavement_02',[1,1],quality);
 return <mesh geometry={geometry} receiveShadow><meshStandardMaterial attach="material-0" {...asphalt} color={quality?'#d1d1d1':'#4e5357'} roughness={.94} normalScale={new THREE.Vector2(.4,.4)} vertexColors side={THREE.DoubleSide}/><meshStandardMaterial attach="material-1" {...concrete} color="#e0dedb" roughness={.94} normalScale={new THREE.Vector2(.4,.4)} vertexColors side={THREE.DoubleSide}/><meshStandardMaterial attach="material-2" vertexColors roughness={.92} side={THREE.DoubleSide}/></mesh>;
}
function StreetLamps({area}:{area:RealArea}){
 const positions=useMemo(()=>{
  // Municipal source footprints are used as a conservative exclusion zone.
  // Lamp placement is illustrative, not a surveyed street-furniture inventory.
  const bounds=area.buildings.map(b=>{let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;for(let k=b[5]*3;k<(b[5]+b[6])*3;k++){const index=area.indices[k]*3,x=area.vertices[index]*area.unit,z=area.vertices[index+2]*area.unit;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}return {minX,minZ,maxX,maxZ}});
  const segments=area.roads.filter(r=>r.code>=201200&&r.code<=201500&&r.name).flatMap(r=>r.points.slice(1).map((b,i)=>({a:r.points[i],b,width:r.width})));
  const result:{x:number;z:number;yaw:number}[]=[];
  const nearest=(x:number,z:number,a:number[],b:number[])=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=THREE.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)};
  for(const s of segments){const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],length=Math.hypot(dx,dz);if(length<18)continue;
   for(let along=10;along<length-6;along+=32)for(const sign of [-1,1]){
    const offset=s.width/2+1.05,x=s.a[0]+dx*along/length+sign*dz*offset/length,z=s.a[1]+dz*along/length-sign*dx*offset/length;
    if(Math.abs(x)>area.radius-3||Math.abs(z)>area.radius-3||bounds.some(b=>x>b.minX-.65&&x<b.maxX+.65&&z>b.minZ-.65&&z<b.maxZ+.65)||segments.some(t=>t!==s&&nearest(x,z,t.a,t.b)<t.width/2+.5)||result.some(p=>Math.hypot(x-p.x,z-p.z)<23))continue;
    result.push({x,z,yaw:Math.atan2(sign*dx/length,-sign*dz/length)});
   }if(result.length>=180)break;
  }return result;
 },[area]);
 const poles=useRef<THREE.InstancedMesh>(null),arms=useRef<THREE.InstancedMesh>(null),heads=useRef<THREE.InstancedMesh>(null);
 const {invalidate}=useThree();
 useEffect(()=>{if(!poles.current||!arms.current||!heads.current)return;const dummy=new THREE.Object3D();positions.forEach((p,k)=>{dummy.position.set(p.x,4.0,p.z);dummy.rotation.set(0,0,0);dummy.updateMatrix();poles.current!.setMatrixAt(k,dummy.matrix);const x=Math.sin(p.yaw),z=Math.cos(p.yaw);dummy.rotation.y=p.yaw;dummy.position.set(p.x+z*.55,7.98,p.z-x*.55);dummy.updateMatrix();arms.current!.setMatrixAt(k,dummy.matrix);dummy.position.set(p.x+z*1.16,7.94,p.z-x*1.16);dummy.updateMatrix();heads.current!.setMatrixAt(k,dummy.matrix);});for(const mesh of [poles.current,arms.current,heads.current]){mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}invalidate();},[positions,invalidate]);
 if(!positions.length)return null;
 return <><instancedMesh ref={poles} args={[undefined,undefined,positions.length]}><cylinderGeometry args={[.065,.13,8,10]}/><meshStandardMaterial color="#656d73" roughness={.5} metalness={.4}/></instancedMesh><instancedMesh ref={arms} args={[undefined,undefined,positions.length]}><boxGeometry args={[1.1,.10,.10]}/><meshStandardMaterial color="#656d73" roughness={.5} metalness={.4}/></instancedMesh><instancedMesh ref={heads} args={[undefined,undefined,positions.length]}><boxGeometry args={[.38,.12,.25]}/><meshStandardMaterial color="#9da6a8" emissive="#a5adb1" emissiveIntensity={.12} roughness={.48}/></instancedMesh></>
}
function StreetNameplate({name,width}:{name:string;width:number}){
 const map=useMemo(()=>{const c=document.createElement('canvas');c.width=1024;c.height=200;const g=c.getContext('2d')!;g.fillStyle='#185184';g.fillRect(0,0,1024,200);g.strokeStyle='#e1eaf1';g.lineWidth=15;g.strokeRect(12,12,1000,176);g.fillStyle='#fff';g.font='bold 112px Arial, sans-serif';g.textBaseline='middle';g.textAlign='center';g.fillText(name,512,104,970);const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;return texture},[name]);
 useEffect(()=>()=>map.dispose(),[map]);
 return <><mesh position={[0,2.72,0]}><boxGeometry args={[width,.36,.065]}/><meshStandardMaterial color="#185184" metalness={.18} roughness={.43}/></mesh>{[-1,1].map(side=><mesh key={side} position={[0,2.72,side*.035]} rotation={[0,side===1?0:Math.PI,0]}><planeGeometry args={[width-.03,.34]}/><meshBasicMaterial map={map} toneMapped={false}/></mesh>)}</>;
}
function StreetNameSigns({area}:{area:RealArea}){
 const signs=useMemo(()=>streetSignPositions(area),[area]);
 return <group>{signs.map(s=><group key={s.roadId+':'+s.point.join(',')} position={[s.point[0],.08,s.point[1]]} rotation={[0,s.yaw,0]}><mesh position={[0,1.35,0]}><cylinderGeometry args={[.035,.048,2.7,10]}/><meshStandardMaterial color="#777f83" metalness={.52} roughness={.45}/></mesh><StreetNameplate name={s.name} width={s.width}/></group>)}</group>;
}
function UrbanGround({area,quality}:{area:RealArea;quality:boolean}){
 const size=Math.max(9000,area.radius*8),texture=usePbr('concrete_pavement_02',[size/4.6,size/4.6],quality);
 return <mesh rotation={[-Math.PI/2,0,0]} position={[0,0,0]} receiveShadow><planeGeometry args={[size,size]}/><meshStandardMaterial {...texture} color={quality?'#b9b9b0':area.id==='harbourfront'?'#9c9e96':'#a0a99a'} normalScale={new THREE.Vector2(.20,.20)} roughness={.99}/></mesh>;
}
function RealScene({area,labels,quality,onBuilding,play,welcome=false,reset=0}:{area:RealArea;play?:GeographicPlay;welcome?:boolean;reset?:number;labels:boolean;quality:boolean;onBuilding:(b:RealBuilding)=>void}){
 const {camera,invalidate}=useThree();const controls=useFixedStreetCamera(!welcome);
 const street=useMemo(()=>{if(welcome){const tram=mappedStreetcars(area).find(p=>p.route==='501');if(tram){const dx=Math.sin(tram.yaw),dz=Math.cos(tram.yaw);return {position:[tram.x+dx*23+dz*6,2.2,tram.z+dz*23-dx*6] as [number,number,number],target:[tram.x-dx*6,2.2,tram.z-dz*6] as [number,number,number]};}}return streetCamera(area.roads,area.radius,welcome?/^queen (st|street)/i:undefined)},[area,welcome]);
 useEffect(()=>{
  if(play)return;camera.position.set(...street.position);controls.target.set(...street.target);
  camera.updateProjectionMatrix();controls.reset();invalidate();
 },[area,camera,street,!!play,controls,invalidate,reset]);
 const light=play?daylightAt(play.game.minutes).light:1;
 const rawFocus=play?(play.game.geo!.point||play.nav.nodes[play.game.geo!.node]):[street.position[0],street.position[2]];const focus=play?rawFocus.map(n=>Math.round(n/6)*6):rawFocus;const sun=useRef<THREE.DirectionalLight>(null);useEffect(()=>{if(!sun.current)return;sun.current.target.position.set(focus[0],0,focus[1]);sun.current.target.updateMatrixWorld();},[focus[0],focus[1]]);
 return <><color attach="background" args={['#c9dbe4']}/><fog attach="fog" args={['#c9dbe4',area.radius*.65,area.radius*1.25]}/>
 {quality&&<SceneEnvironment outdoor day={light}/>}<hemisphereLight args={['#dcecff','#807765',quality?.78:1.9]}/><ambientLight intensity={quality?.16:.25}/>
 <directionalLight ref={sun} position={[focus[0]-40,70,focus[1]+35]} color="#fff0db" intensity={quality?2.25*light+.10:2.7} castShadow={quality} shadow-mapSize={[2048,2048]} shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={60} shadow-camera-bottom={-60} shadow-camera-far={220} shadow-normalBias={.035} shadow-bias={-.0003}/>
 <UrbanGround area={area} quality={quality}/>
 <RoadSurface area={area} quality={quality}/><MappedStreetRails area={area}/><TorontoStreetDetails area={area} focus={focus as [number,number]} quality={quality}/>{quality&&<StreetLamps area={area}/>}<BuildingMeshes area={area} quality={quality} onBuilding={onBuilding}/>
 {labels&&<StreetNameSigns area={area}/>}
 {play&&<GeographicWalker play={play} controls={controls} area={area} reset={reset}/>}
 </>;
}
class GeoBoundary extends Component<{children:ReactNode;onFail:()=>void},{failed:boolean}>{state={failed:false};static getDerivedStateFromError(){return {failed:true}}componentDidCatch(){this.props.onFail()}render(){return this.state.failed?null:this.props.children}}
export default function RealTorontoView({initialDistrict,onClose,quality,game,busy=false,send,reset=0,movementEnabled=true}:{initialDistrict:string;onClose:()=>void;quality:boolean;game:GameState|null;busy?:boolean;reset?:number;movementEnabled?:boolean;send:(c:Command)=>Promise<boolean>}){
 const [manifest,setManifest]=useState<RealManifest|null>(null),[selected,setSelected]=useState(''),[area,setArea]=useState<RealArea|null>(null),[error,setError]=useState(''),[labels,setLabels]=useState(true),[building,setBuilding]=useState<RealBuilding|null>(null),[retry,setRetry]=useState(0);
 const [viewReset,setViewReset]=useState(0);const touchKeys=useRef(new Set<string>());const active=game?.geo,nav=active?geographicArea(active.area):undefined,entries=game?availableGeographicEntries(game):[];const [actionError,setActionError]=useState('');
 const command=useCallback(async(c:Command)=>{if(c.type!=='geo_move')setActionError('');const ok=await send(c);if(!ok&&c.type!=='geo_move')setActionError('Action not available. Check your location, needs or building opening hours.');return ok;},[send]);
 const [ttcDestination,setTtcDestination]=useState('bloor');
 const publicDoor=geographicArea(selected)?.doors.find(d=>d.kind==='cafe'||d.kind==='bank');
 const travelDoor=active&&nav?(nav.doors.find(d=>geoAtNode(nav,active,d.node))||nav.doors.find(d=>d.kind==='gateway')||nav.doors[0]):undefined;
 const play=game&&nav&&active&&area?.id===active.area?{game,nav,send:command,busy,movementEnabled,touchKeys}:undefined;
 const dialog=useRef<HTMLDivElement>(null);
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;dialog.current?.focus();const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!active){e.preventDefault();onClose();}if(e.key==='Tab'){const controls=dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),a[href]');if(controls?.length){const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===dialog.current)){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}};document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);previous?.focus();};},[onClose,!!active]);
 useEffect(()=>{const controller=new AbortController();setError('');fetch('/toronto/manifest.json',{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Toronto map index unavailable.');return r.json()}).then(validateManifest).then(m=>{if(controller.signal.aborted)return;setManifest(m);setSelected(active?.area||entries[0]?.area||m.areas.find(a=>a.district===initialDistrict)?.id||m.areas[0].id);}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Toronto map unavailable.');});return()=>controller.abort();},[initialDistrict,retry]);
 useEffect(()=>{const summary=manifest?.areas.find(a=>a.id===selected);if(!summary)return;const c=new AbortController();setArea(null);setBuilding(null);setError('');loadRealArea(summary,c.signal).then(a=>{if(!c.signal.aborted)setArea(a)}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Toronto area unavailable.');});return()=>c.abort();},[manifest,selected,retry]);
 useEffect(()=>{if(active){setSelected(active.area);}},[active?.area]);
 const choose=useCallback((b:RealBuilding)=>setBuilding(b),[]);
 return <div className="real-toronto" ref={dialog} role="dialog" aria-modal="true" aria-label={active?"Playable Toronto streets":"Real Toronto geographic preview"} tabIndex={-1}>
  <header className="real-toronto-header"><div><h2>{active?manifest?.areas.find(a=>a.id===active.area)?.name||"Toronto streets":"Real Toronto"}</h2><p>{active&&game?game.name+" · "+String(Math.floor(game.minutes%1440/60)).padStart(2,"0")+":"+String(game.minutes%60).padStart(2,"0")+" · Energy "+Math.round(game.needs.energy)+"% · $"+(game.cash/100).toFixed(2):"Official building geometry and street centrelines"}</p></div>{!active?<button type="button" className="real-toronto-close" onClick={onClose}>Back to game</button>:<div className="mapped-header-actions">{travelDoor&&<button type="button" className="real-toronto-close" disabled={busy||!!active.walk} onClick={()=>command({type:!!nav&&geoAtNode(nav,active,travelDoor.node)?"geo_leave":"geo_walk",id:travelDoor.place})}>{!!nav&&geoAtNode(nav,active,travelDoor.node)?"Travel map · work, home & TTC":"Walk to travel gateway"}</button>}<button type="button" disabled={busy||!!active.walk} onClick={()=>command({type:"geo_rest"})}>Rest · 1 hour</button></div>}</header>
  <div className="real-toronto-controls"><label>Neighbourhood <select aria-label="Neighbourhood" value={selected} onChange={e=>setSelected(e.target.value)} disabled={!manifest||!!active}>{manifest?.areas.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label><div role="group" aria-label="Camera view"><span className="street-only-label">Street level</span><button onClick={()=>setLabels(v=>!v)} aria-pressed={labels}>Street names</button><button onClick={()=>setViewReset(v=>v+1)}>Reset view</button></div></div>
  <div className="real-toronto-canvas" aria-label="Interactive 3D geographic model">
   {area&&!error?<GeoBoundary key={area.id} onFail={()=>setError('The 3D renderer could not open on this device.')}><BrowserCanvas frameloop="always" shadows={quality} camera={{position:[0,2.2,10],fov:54,near:.15,far:2200}} dpr={[1,quality?1.5:1]} quality={quality} exposure={1.12} fallback={<p className="real-toronto-loading">WebGPU or WebGL 2 is required for the 3D geographic view.</p>}><RealScene area={area} labels={labels} quality={quality} onBuilding={choose} play={play} reset={reset+viewReset}/></BrowserCanvas></GeoBoundary>:<div role="status" className="real-toronto-loading">{error?<><p>{error}</p><button onClick={()=>setRetry(v=>v+1)}>Retry</button></>:'Loading municipal building meshes…'}</div>}
   {play&&<div className="street-movement-pad" role="group" aria-label="Walking controls">{([["w","↑","Forward"],["a","←","Left"],["s","↓","Back"],["d","→","Right"]] as const).map(([key,label,name])=><button key={key} type="button" aria-label={name} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);touchKeys.current.add(key)}} onPointerUp={()=>touchKeys.current.delete(key)} onPointerCancel={()=>touchKeys.current.delete(key)} onLostPointerCapture={()=>touchKeys.current.delete(key)}>{label}</button>)}</div>}
   {area&&building&&!active&&<aside className="real-toronto-building"><button onClick={()=>setBuilding(null)} aria-label="Close building details">×</button><strong>Municipal building {building[0]}</strong><span>{building[1].toLocaleString(undefined,{maximumFractionDigits:1})} m source model height</span>{building[2]!==null&&<span>Recorded height: {building[2].toLocaleString(undefined,{maximumFractionDigits:1})} m</span>}<small>City of Toronto 3D Massing · 2026</small></aside>}
  </div>
  {active&&nav&&game?<div className="geo-actions"><div>{active.walk?<><strong>Walking {Math.round(geoWalkMetres(nav,active.walk))} m</strong><button disabled={busy} onClick={()=>command({type:"geo_cancel"})}>Stop walk</button></>:<strong>Hold WASD or arrow keys to move freely. Tap open ground to walk. Green markers are entrances.</strong>}</div><div>{nav.doors.map(d=><div key={d.place}><span>{d.label}</span>{geoAtNode(nav,active,d.node)?<>{accessibleDoor(game,d)&&<button disabled={busy||!!active.walk} onClick={()=>command({type:"geo_building",id:d.place})}>Enter building</button>}<button disabled={busy||!!active.walk} onClick={()=>command({type:"geo_leave",id:d.place})}>Return to city map</button></>:<button disabled={busy||!!active.walk} onClick={()=>command({type:"geo_walk",id:d.place})}>Walk to door</button>}</div>)}{nav.id===MAPPED_STATION.area&&<div><span>Coxwell TTC station approach</span>{geoAtNode(nav,active,MAPPED_STATION.node)?<><select aria-label="TTC destination" value={ttcDestination} onChange={e=>setTtcDestination(e.target.value)}>{STOPS.filter(s=>s.id!==MAPPED_STATION.stop).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select><button disabled={busy||!!active.walk} onClick={()=>command({type:'geo_transit',id:ttcDestination})}>Visit station & ride TTC</button></>:<button disabled={busy||!!active.walk} onClick={()=>command({type:'geo_walk',id:'station:coxwell'})}>Walk to station</button>}</div>}</div>{actionError&&<p role="alert">{actionError}</p>}</div>:<div className="geo-actions">{entries.filter(e=>e.area===selected).map(e=><button key={e.door.place} disabled={busy||!area} className="real-toronto-close" onClick={()=>command({type:"geo_enter",id:e.door.place})}>Walk real streets from {e.door.label}</button>)}{!entries.some(e=>e.area===selected)&&<>{game&&publicDoor?<button className="real-toronto-close" disabled={busy||!!game.journey||!!game.transit||!!game.interior} onClick={async()=>{if(await send({type:"walk",id:publicDoor.place}))onClose();else setActionError("Travel is not available right now. Check your needs or use TTC from the city map.");}}>Walk to {publicDoor.label}</button>:<span>Start a game to visit this neighbourhood.</span>}{game&&publicDoor&&<span>Travel uses the city map and game time. At the entrance, select Walk mapped streets.</span>}</>}{actionError&&<p role="alert">{actionError}</p>}</div>}
  <footer className="real-toronto-footer"><div>{area?<strong>{area.buildings.length.toLocaleString()} source buildings · {area.roads.length} road/rail/path segments</strong>:<strong>Geographic preview</strong>}<p>Actual source meshes and road positions; architectural material and street-furniture approximations, estimated road widths and flattened terrain. Traffic follows simulated road lanes. {active?"Free walking uses source building collision bounds; automated entrance routes use the sidewalk graph. Interiors are fictional.":"All ten sampled neighbourhoods have playable sidewalks and at least one working interior. Travel between samples on the city map."}</p></div><a href="https://open.toronto.ca/open-data-licence/" target="_blank" rel="noreferrer">Contains information licensed under the Open Government Licence – Toronto.</a></footer>
 </div>;
}

/** First impression is the mapped Queen/Spadina street, never the old toy grid. */
export function MappedWelcomeScene({quality,reset=0}:{quality:boolean;reset?:number}){
 const [area,setArea]=useState<RealArea|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{const c=new AbortController();setError('');fetch('/toronto/manifest.json',{signal:c.signal}).then(r=>{if(!r.ok)throw Error('Toronto map unavailable');return r.json()}).then(validateManifest).then(m=>{const a=m.areas.find(v=>v.id==='queen-cafe');if(!a)throw Error('Queen Street map unavailable');return loadRealArea(a,c.signal)}).then(a=>{if(!c.signal.aborted)setArea(a)}).catch(e=>{if(!c.signal.aborted)setError(e instanceof Error?e.message:'Toronto scene unavailable')});return()=>c.abort()},[retry]);
 const noop=useCallback((_b:RealBuilding)=>{},[]);
 return <div className="mapped-welcome-scene"><div className="mapped-welcome-caption">Queen Street West · Toronto</div>{area&&!error?<GeoBoundary key={retry} onFail={()=>setError('Your device could not open this 3D scene.')}><BrowserCanvas frameloop="always" shadows={quality} camera={{position:[0,3,10],fov:52,near:.2,far:2200}} dpr={[1,quality?1.5:1]} quality={quality} exposure={1.1} fallback={<div className="world-loading">A WebGPU or WebGL 2 renderer is needed.</div>}><RealScene area={area} labels={false} quality={quality} welcome reset={reset} onBuilding={noop}/></BrowserCanvas></GeoBoundary>:<div role="status" className="world-loading">{error?<><span>{error}</span><button onClick={()=>setRetry(x=>x+1)}>Retry mapped scene</button></>:<span>Loading real Toronto buildings…</span>}</div>}</div>
}
