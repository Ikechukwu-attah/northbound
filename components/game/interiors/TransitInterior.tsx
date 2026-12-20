'use client';
import {useFrame,useThree,type ThreeEvent} from '@react-three/fiber';
import {OrbitControls,PerspectiveCamera} from '@react-three/drei';
import {useEffect,useMemo,useRef,useState,Suspense} from 'react';
import * as THREE from 'three';
import type {GameState,Command} from '@/lib/game/engine';
import {inVehicle,transitObjects,transitPosition,transitLayout,boardSign,type TransitState} from '@/lib/game/transit-interiors';
import {interiorPath} from '@/lib/game/interiors';
import {LINES} from '@/lib/game/transit';
import {distance,type Point} from '@/lib/game/world';
import {movementKey,blocksMovement,directionVector,type Direction} from '@/lib/game/ui';
import RealisticHuman from '../RealisticHuman';
import {VehicleCabin,StationEnvironment} from './TransitKit';
import {BrowserCanvas} from '../BrowserRenderer';
import {stationCameraPose} from '@/lib/game/station-camera';
import StationArchitecture from './StationArchitecture';
import {metricMode,metricCabin,cabinActorPoint,cabinSeat,cabinSeatedPosition,cabinPoint,logicalPoint} from '@/lib/game/metric-cabin';
import {transitSeats,seatedPassengerPosition,TTC_SEAT_HEIGHT} from '@/lib/game/transit-kit';
type Props={game:GameState;send:(c:Command)=>Promise<boolean>;busy:boolean;movementEnabled:boolean;reset:number;quality:boolean};
const lineOf=(t:TransitState)=>LINES.find(l=>l.id===t.legs[t.index].line);
const lineColorOf=(t:TransitState)=>t.mode==='subway'?(lineOf(t)?.color||'#da291c'):'#da291c';
// Colour key for the tappable rings: each action type has one fixed colour, mirrored by the on-screen legend.
const RING:Record<string,{color:string;label:string}>={enter:{color:'#bfe3a0',label:'Enter station'},seat:{color:'#7fd4ff',label:'Seat'},reader:{color:'#46c76a',label:'Tap card'},gate:{color:'#46c76a',label:'Fare gate'},request:{color:'#f2c230',label:'Stop request'},door:{color:'#ff7a5e',label:'Exit door'},board:{color:'#ffd166',label:'Board'},stand:{color:'#c7b8ff',label:'Stand'},street:{color:'#bfe3a0',label:'To street'}};
const ringKey=(id:string)=>id.startsWith('seat')?'seat':id;
const ringColor=(id:string)=>RING[ringKey(id)]?.color||'#8fe0ff';
const activeRings=(t:TransitState)=>{const boardable=Date.now()>=t.readyAt;return transitObjects(t).filter(o=>o.id.startsWith('seat')?t.seat!==o.id:o.id==='board'?boardable:o.id==='door'?(t.stage==='boarding'||t.stage==='arrival'&&t.departAt==null):o.id==='reader'?!t.validated:true);};
// Camera-facing name plate above the player (canvas texture — renders reliably in the transit Canvas, unlike drei Html).
function NamePlate({name,y,width=2.6}:{name:string;y:number;width?:number}){
 const ref=useRef<THREE.Group>(null);const {camera}=useThree();
 const texture=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;const x=canvas.getContext('2d')!;x.font='700 54px Arial';const tw=x.measureText(name).width,w=Math.min(500,tw+72),h=96,ox=(512-w)/2,oy=32;x.fillStyle='#294f49';x.beginPath();x.roundRect(ox,oy,w,h,20);x.fill();x.strokeStyle='#8bd9d5';x.lineWidth=3;x.stroke();x.fillStyle='#fffce8';x.textAlign='center';x.textBaseline='middle';x.fillText(name,256,oy+h/2,w-36);const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t},[name]);
 useEffect(()=>()=>texture.dispose(),[texture]);
 useFrame(()=>{if(ref.current)ref.current.quaternion.copy(camera.quaternion)});
 return <group ref={ref} position={[0,y,0]}><mesh renderOrder={999}><planeGeometry args={[width,width*.3077]}/><meshBasicMaterial map={texture} transparent depthTest={false}/></mesh></group>;
}
function Scene({game,send,busy,movementEnabled,reset,quality,cabinView}:Props&{cabinView:boolean}){
 const t=game.transit!,vehicle=inVehicle(t),detailed=!vehicle&&t.mode==='subway',{camera,size}=useThree(),controls=useRef<any>(null),actor=useRef<THREE.Group>(null),previous=useRef(t.position),keys=useRef(new Set<Direction>()),last=useRef(0),transitioned=useRef(0),stationYaw=useRef(0);
 const line=t.legs[t.index].line,metric=vehicle&&metricMode(t.mode),m=metric?metricCabin(t.mode,line):null;
 const world=(p:Point):[number,number,number]=>metric?cabinActorPoint(t.mode,p,line):[p[0],0,p[1]];
 const [position,setPosition]=useState<Point>(t.position);const objects=transitObjects(t),seat=objects.find(o=>o.id===t.seat),boardable=Date.now()>=t.readyAt;
 // The station camera follows the avatar at a raised third-person angle. Vehicle cabin controls remain separate.
 useEffect(()=>{
  if(!vehicle){stationYaw.current=t.stage==='exit'?Math.PI:0;const pose=stationCameraPose(t,t.position,stationYaw.current);camera.position.set(...pose.position);camera.lookAt(...pose.target);camera.updateMatrixWorld();if(actor.current)actor.current.rotation.y=stationYaw.current+Math.PI;previous.current=t.position;return;}
  const pos: [number,number,number]=cabinView?(vehicle?(m?[0,1.64,m.length/2-.55]:[0,2,8.6]):t.stage==='outside'?[3.0,2.4,12.5]:t.stage==='entrance'?[1.5,1.95,9.4]:[1.8,2.0,10.7]):m?(t.mode==='bus'?[8,10,12]:[11,17,23]):!vehicle&&t.mode!=='subway'?[-16,20,22]:[16,20,22];
  camera.position.set(...pos);if(camera instanceof THREE.OrthographicCamera){const phone=size.width<620;camera.zoom=vehicle?(m?Math.min(size.width/(m.length*.75),size.height/(m.length*.94)):Math.min(size.width/15,size.height/17)):Math.min(size.width/(phone?22:16),size.height/(phone?21:19));camera.updateProjectionMatrix();}
  controls.current?.target.set(0,cabinView?(m?1.39:t.stage==='outside'?2.4:1.8):0,cabinView?(m?(t.mode==='bus'?-2.3:-3.0):-2.5):0);controls.current?.update()
 },[camera,size.width,size.height,reset,vehicle,cabinView,t.stage,t.mode,line,m]);
 useEffect(()=>{transitioned.current=Date.now()},[t.stage]);// swallow the tap that changed the scene
 useEffect(()=>{const down=(e:KeyboardEvent)=>{if(!movementEnabled||blocksMovement(e.target as HTMLElement))return;const key=movementKey(e);if(key){keys.current.add(key);e.preventDefault()}},up=(e:KeyboardEvent)=>{const k=movementKey(e);if(k)keys.current.delete(k)},clear=()=>keys.current.clear();window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',clear);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',clear)}});
 useFrame((_,dt)=>{const p=transitPosition(t);if(distance(position,p)>.1)setPosition(p);
  if(actor.current){const sit=seat&&(metric?cabinSeat(t.mode,seat.id,line):transitSeats(t.mode).find(s=>s.x===seat.point[0]&&s.z===seat.point[1]));
   const at=sit?('floor' in sit?cabinSeatedPosition(sit):seatedPassengerPosition(sit)):world(p);
   actor.current.position.set(...at);const old=world(previous.current),next=world(p),dx=next[0]-old[0],dz=next[2]-old[2];
   if(sit)actor.current.rotation.y=sit.rotation;else if(Math.hypot(dx,dz)>.001)actor.current.rotation.y=Math.atan2(dx,dz);
   if(!vehicle&&t.movement?.object&&Math.hypot(dx,dz)>.001){const desired=Math.atan2(-dx,-dz),delta=Math.atan2(Math.sin(desired-stationYaw.current),Math.cos(desired-stationYaw.current));stationYaw.current+=delta*(1-Math.exp(-Math.min(dt,.2)*8));}
   previous.current=p;
  }
  if(!vehicle){const pose=stationCameraPose(t,p,stationYaw.current);camera.position.set(...pose.position);camera.lookAt(...pose.target);camera.updateMatrixWorld();}
  if(busy||!movementEnabled||t.exitIntent||t.movement||!keys.current.size||Date.now()-last.current<350)return;const v=directionVector(keys.current),right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),forward=new THREE.Vector3();camera.getWorldDirection(forward);right.y=forward.y=0;right.normalize();forward.normalize();
  const inWorld=world(p),next:Point=[inWorld[0]+(right.x*v.x+forward.x*v.y)*(metric?.38:.8),inWorld[2]+(right.z*v.x+forward.z*v.y)*(metric?.38:.8)],to=metric?logicalPoint(t.mode,next,line):next;
  try{interiorPath(p,to,transitLayout(t));last.current=Date.now();void send({type:'transit_walk',point:to})}catch{}
 });
 const Actor=RealisticHuman;
 const locked=busy||!!t.exitIntent||!!t.movement||!movementEnabled,guard=()=>Date.now()-transitioned.current>350;
 const floor=(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();if(e.delta<5&&!locked&&guard())void send({type:'transit_walk',point:metric?logicalPoint(t.mode,[e.point.x,e.point.z],line):[e.point.x,e.point.z]})};
 // One tap on a hotspot: walk there and use it, no popup in between.
 const onTap=(id:string)=>(e:ThreeEvent<MouseEvent>)=>{e.stopPropagation();if(e.delta<5&&!locked&&guard())void send({type:'transit_use',id})};
 const activeOf=(o:typeof objects[number])=>o.id.startsWith('seat')?t.seat!==o.id:o.id==='board'?boardable:o.id==='door'?(t.stage==='boarding'||t.stage==='arrival'&&t.departAt==null):o.id==='reader'?!t.validated:true;
 return <><color attach="background" args={['#d9e2db']}/><ambientLight intensity={m?.64:detailed?.85:1.35}/><directionalLight position={[6,14,8]} intensity={m?.55:detailed&&t.stage!=='outside'?.65:2.2}/>{vehicle?<VehicleCabin t={t} minutes={game.minutes} cabinView={cabinView} quality={quality}/>:detailed?<StationArchitecture t={t} eye onEnter={t.stage==='outside'&&!t.outsideExit?onTap('enter'):undefined}/>:<StationEnvironment t={t} minutes={game.minutes}/>}
 <mesh position={[0,.02,0]} rotation={[-Math.PI/2,0,0]} onClick={floor}><planeGeometry args={[m?m.width-.04:vehicle?5.8:11.8,m?m.length-.04:vehicle?17.8:13.8]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
 {/* Every hotspot is a visible, tappable ring sitting on the object itself; colour keyed by action (see legend). */}
 {objects.map(o=>{if(!activeOf(o))return null;const color=ringColor(o.id),p=world(o.point),s=metric&&cabinSeat(t.mode,o.id,line),y=s?s.floor+.515:p[1]+.07;
  return <group key={o.id} onClick={onTap(o.id)}>
   {o.id==='board'&&<group position={p}>{!cabinView&&<NamePlate name={t.mode==='subway'?'Board train':'Board '+t.mode} y={3}/>}</group>}
   <mesh rotation={[-Math.PI/2,0,0]} position={[p[0],y,p[2]]}><ringGeometry args={metric?[.105,.139,28]:[.42,.6,28]}/><meshBasicMaterial color={color} transparent opacity={metric?.76:.92} depthTest={metric}/></mesh>
   <mesh position={[p[0],p[1]+.75,p[2]]}><cylinderGeometry args={metric?[.19,.19,.80,12]:[.85,.85,1.7,18]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/></mesh>
  </group>})}
 <group ref={actor} position={world(t.position)}>{!cabinView&&<NamePlate name={game.name} width={1.6} y={seat?1.55:2.1}/>}<Actor sheltered={t.stage!=='outside'} scale={1} seatHeight={TTC_SEAT_HEIGHT} appearance={game.life.appearance} minutes={game.minutes} action={t.movement?'walk':seat?'sit':t.stage==='riding'?'wait':'idle'}/>{(!metric||!cabinView)&&<mesh rotation={[-Math.PI/2,0,0]} position={[0,.035,0]}><ringGeometry args={metric?[.18,.22,24]:[.35,.45,24]}/><meshBasicMaterial color="#baff65" depthTest={!metric?false:true}/></mesh>}</group>
 {vehicle&&<OrbitControls key={cabinView?'inside':'cutaway'} ref={controls} makeDefault enablePan={false} enableDamping minZoom={8} maxZoom={65} minDistance={cabinView?(metric?2:5):0} maxDistance={cabinView?(metric?(t.mode==='bus'?7.35:13.4):t.stage==='outside'?22:vehicle?11.3:16):Infinity} minPolarAngle={cabinView?(metric?1.48:1.42):.9} maxPolarAngle={cabinView?(metric?1.565:1.52):.9} minAzimuthAngle={cabinView?(metric?-.08:-.5):-Infinity} maxAzimuthAngle={cabinView?(metric?.08:.5):Infinity}/>}</>;
}
function StationBanner({t}:{t:TransitState}){const sign=boardSign(t),line=lineOf(t);return <div className="transit-station-banner"><span>{sign.label}</span><strong>{sign.name}</strong>{line&&<em style={{background:line.color}}>{line.name.replace(/ ·.*$/,'')}</em>}</div>;}
function HotspotLegend({t}:{t:TransitState}){const items=[...new Map(activeRings(t).map(o=>{const k=ringKey(o.id);return [k,RING[k]] as const})).values()].filter(Boolean);if(!items.length)return null;return <div className="transit-ring-legend" aria-label="Tap-ring colour key">{items.map(i=><span key={i.label}><i style={{background:i.color}}/>{i.label}</span>)}</div>;}
export default function TransitInterior(props:Props){
 const [cabinView,setCabinView]=useState(true);const vehicle=inVehicle(props.game.transit!),eye=vehicle&&cabinView;
 return <><StationBanner t={props.game.transit!}/><HotspotLegend t={props.game.transit!}/><BrowserCanvas quality={props.quality} exposure={1.06} orthographic dpr={[1,props.quality?1.5:1]} camera={{position:[16,20,22],zoom:25,near:.1,far:150}}>
 {(!vehicle||eye)&&<PerspectiveCamera makeDefault position={[0,3,10]} fov={vehicle?67:62} near={.08} far={150}/>}
 <Suspense fallback={null}><Scene {...props} cabinView={eye}/></Suspense></BrowserCanvas>
 {vehicle&&<div className="transit-view-switch" role="group" aria-label="Transit camera"><button aria-pressed={!eye} onClick={()=>setCabinView(false)}>Overview</button><button aria-pressed={eye} onClick={()=>setCabinView(true)}>Eye level</button></div>}</>;
}
